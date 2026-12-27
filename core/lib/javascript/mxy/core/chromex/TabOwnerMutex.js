/** Coordinates exclusive tab ownership across competing WMC MV3 extensions via documentElement.dataset.wmcOwner. */

const OWNER_SLUG_RE = /^[a-z][a-z0-9_-]{0,31}$/;

/** Zero-closure MAIN-world operator safe for chrome.scripting.executeScript serialization. */
function _mainWorldOperate(req, docOverride) {
  const r = req && typeof req === "object" ? req : {};
  const docRef = docOverride || (typeof document !== "undefined" ? document : null);
  const ds = docRef && docRef.documentElement ? docRef.documentElement.dataset : null;
  if (!ds) return { ok: false, reason: "NO_DOCUMENT_ROOT" };
  const now = Number.isFinite(Number(r.nowMs)) ? Number(r.nowMs) : Date.now();
  const ttl = Number(r.ttlMs) > 0 ? Math.round(Number(r.ttlMs)) : 60000;
  const norm = (v) => {
    const s = String(v || "").trim().toLowerCase();
    return /^[a-z][a-z0-9_-]{0,31}$/.test(s) ? s : "";
  };
  const curOwner = norm(ds.wmcOwner);
  const curToken = String(ds.wmcOwnerToken || "").trim();
  const curSince = Number(ds.wmcOwnerSince || 0) || 0;
  const curBeat = Number(ds.wmcOwnerHeartbeat || 0) || curSince;
  const curTtl = Number(ds.wmcOwnerTtlMs || 0) || ttl;
  const ageMs = curOwner && curBeat > 0 ? Math.max(0, now - curBeat) : 0;
  const stale = !curOwner || (curBeat > 0 && ageMs > curTtl);
  const lease = {
    owner: curOwner, token: curToken, sinceMs: curSince,
    heartbeatMs: curBeat, ttlMs: curTtl, stale, ageMs,
  };
  const action = String(r.action || "read");
  if (action === "read") return { ok: true, lease };
  const wantOwner = norm(r.owner);
  const wantToken = String(r.token || "").trim() || `${wantOwner}:${now}`;
  if (!wantOwner) return { ok: false, reason: "INVALID_OWNER", lease };
  if (action === "canMountHud") {
    const same = !stale && curOwner === wantOwner;
    const tokOk = !r.requireTokenMatch || !curToken || curToken === wantToken;
    const allowed = !curOwner || stale || (same && tokOk);
    const reason = !allowed ? "OWNED_BY_OTHER" : same ? "HELD_BY_SELF" : curOwner ? "STALE_LEASE" : "UNOWNED";
    return { ok: true, allowed, reason, owner: wantOwner, holder: lease };
  }
  if (action === "release") {
    if (!curOwner) return { ok: false, released: false, reason: "ALREADY_FREE", holder: lease };
    if (curOwner !== wantOwner) return { ok: false, released: false, reason: "NOT_OWNER", holder: lease };
    if (!r.ignoreToken && curToken && r.token && curToken !== String(r.token).trim()) {
      return { ok: false, released: false, reason: "TOKEN_MISMATCH", holder: lease };
    }
    for (const k of ["wmcOwner", "wmcOwnerToken", "wmcOwnerSince", "wmcOwnerHeartbeat", "wmcOwnerTtlMs"]) {
      delete ds[k];
    }
    return { ok: true, released: true, previousOwner: curOwner };
  }
  if (action === "heartbeat") {
    if (!curOwner || curOwner !== wantOwner) return { ok: false, renewed: false, reason: "NOT_OWNER", holder: lease };
    if (stale) return { ok: false, renewed: false, reason: "LEASE_STALE", holder: lease };
    if (r.requireTokenMatch !== false && curToken && r.token && curToken !== String(r.token).trim()) {
      return { ok: false, renewed: false, reason: "TOKEN_MISMATCH", holder: lease };
    }
    ds.wmcOwnerHeartbeat = String(now);
    ds.wmcOwnerTtlMs = String(ttl);
    return { ok: true, renewed: true, lease: { ...lease, heartbeatMs: now, ttlMs: ttl, stale: false, ageMs: 0 } };
  }
  const forced = action === "forceTakeover" || Boolean(r.force);
  const sameActive = !stale && curOwner === wantOwner;
  const reentrantOk = sameActive && (r.allowSameOwnerReentrant !== false || curToken === wantToken);
  if (!forced && !stale && !reentrantOk) {
    return { ok: false, acquired: false, reason: "OWNED_BY_OTHER", owner: curOwner, holder: lease };
  }
  const since = reentrantOk && !forced && curSince > 0 ? curSince : now;
  ds.wmcOwner = wantOwner;
  ds.wmcOwnerToken = wantToken;
  ds.wmcOwnerSince = String(since);
  ds.wmcOwnerHeartbeat = String(now);
  ds.wmcOwnerTtlMs = String(ttl);
  const next = { owner: wantOwner, token: wantToken, sinceMs: since, heartbeatMs: now, ttlMs: ttl, stale: false, ageMs: 0 };
  return {
    ok: true, acquired: true, renewed: Boolean(reentrantOk && !forced), forced,
    takenOverStale: Boolean(!forced && curOwner && stale),
    previousOwner: curOwner || null, previousToken: curToken || null,
    owner: wantOwner, token: wantToken, lease: next,
  };
}

/** Manages DOM dataset tab-ownership leases, heartbeats, stale expiry, and MAIN-world execution. */
export class TabOwnerMutex {
  static DEFAULT_TTL_MS = 60000;
  static OWNER_CHELAX = "chelax";
  static OWNER_METALEARN = "metalearn";
  static DATASET_KEYS = Object.freeze({
    owner: "wmcOwner",
    token: "wmcOwnerToken",
    since: "wmcOwnerSince",
    heartbeat: "wmcOwnerHeartbeat",
    ttlMs: "wmcOwnerTtlMs",
  });
  static mainWorldOperate = _mainWorldOperate;

  /** Initialize a tab mutex bound to an owner slug, lease token, TTL, clock, and optional document. */
  constructor(opts = {}) {
    const rawOwner = opts.owner !== undefined ? opts.owner : TabOwnerMutex.OWNER_CHELAX;
    const normOwner = TabOwnerMutex.normalizeOwner(rawOwner);
    if (!normOwner) {
      throw new Error(`Invalid TabOwnerMutex owner slug: ${String(rawOwner)}`);
    }
    this.owner = normOwner;
    this.nowFn = typeof opts.nowFn === "function" ? opts.nowFn : () => Date.now();
    this.ttlMs =
      Number.isFinite(Number(opts.ttlMs)) && Number(opts.ttlMs) > 0
        ? Math.round(Number(opts.ttlMs))
        : TabOwnerMutex.DEFAULT_TTL_MS;
    this.token =
      String(opts.token || "").trim() ||
      TabOwnerMutex.generateToken(this.owner, this.nowFn());
    this.doc = opts.doc || null;
  }

  /** Normalize an extension owner slug to lowercase ASCII or return empty string if invalid. */
  static normalizeOwner(rawOwner) {
    const slug = String(rawOwner || "").trim().toLowerCase();
    return OWNER_SLUG_RE.test(slug) ? slug : "";
  }

  /** Generate a unique per-instance lease token tagged with owner and timestamp. */
  static generateToken(owner = "wmc", nowMs = Date.now()) {
    const slug = TabOwnerMutex.normalizeOwner(owner) || "wmc";
    const ts = Number.isFinite(Number(nowMs)) ? Math.round(Number(nowMs)) : Date.now();
    const rand = Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, "0");
    return `${slug}:${ts}:${rand}`;
  }

  /** Return true when a lease is unowned or its heartbeat exceeded its TTL. */
  static isLeaseStale(lease, nowMs = Date.now(), fallbackTtlMs = TabOwnerMutex.DEFAULT_TTL_MS) {
    if (!lease || !TabOwnerMutex.normalizeOwner(lease.owner)) return true;
    const beat = Number(lease.heartbeatMs || lease.sinceMs || 0);
    if (!Number.isFinite(beat) || beat <= 0) return false;
    const ttl =
      Number.isFinite(Number(lease.ttlMs)) && Number(lease.ttlMs) > 0
        ? Number(lease.ttlMs)
        : fallbackTtlMs;
    const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    return Math.max(0, now - beat) > ttl;
  }

  _buildReq(action, opts = {}) {
    return {
      action,
      owner: opts.owner !== undefined ? opts.owner : this.owner,
      token: opts.token !== undefined ? opts.token : this.token,
      ttlMs: opts.ttlMs !== undefined ? opts.ttlMs : this.ttlMs,
      nowMs: opts.nowMs !== undefined ? opts.nowMs : this.nowFn(),
      force: Boolean(opts.force),
      ignoreToken: Boolean(opts.ignoreToken),
      requireTokenMatch: opts.requireTokenMatch,
      allowSameOwnerReentrant: opts.allowSameOwnerReentrant,
    };
  }

  _resolveDoc(opts = {}) {
    if (opts && opts.doc) return opts.doc;
    if (this.doc) return this.doc;
    return typeof document !== "undefined" ? document : null;
  }

  /** Read and decode the current tab ownership lease from documentElement.dataset. */
  readLease(opts = {}) {
    const targetDoc = opts && opts.documentElement ? opts : this._resolveDoc(opts);
    const res = TabOwnerMutex.mainWorldOperate(
      { action: "read", nowMs: this.nowFn(), ttlMs: this.ttlMs },
      targetDoc
    );
    return res.ok ? res.lease : null;
  }

  /** Acquire or re-entrantly renew exclusive tab ownership if unowned or stale. */
  acquire(opts = {}) {
    const req = this._buildReq("acquire", opts);
    return TabOwnerMutex.mainWorldOperate(req, this._resolveDoc(opts));
  }

  /** Refresh the active lease heartbeat when held by this owner and token. */
  heartbeat(opts = {}) {
    const req = this._buildReq("heartbeat", opts);
    return TabOwnerMutex.mainWorldOperate(req, this._resolveDoc(opts));
  }

  /** Release tab ownership and clear dataset keys when verified as current holder. */
  release(opts = {}) {
    const req = this._buildReq("release", opts);
    return TabOwnerMutex.mainWorldOperate(req, this._resolveDoc(opts));
  }

  /** Forcibly claim tab ownership regardless of the existing holder. */
  forceTakeover(opts = {}) {
    const req = this._buildReq("forceTakeover", { ...opts, force: true });
    return TabOwnerMutex.mainWorldOperate(req, this._resolveDoc(opts));
  }

  /** Check without mutating DOM whether this extension may mount a HUD on the tab. */
  canMountHud(opts = {}) {
    const req = this._buildReq("canMountHud", opts);
    return TabOwnerMutex.mainWorldOperate(req, this._resolveDoc(opts));
  }

  /** Execute a zero-closure TabOwnerMutex operation in a browser tab via chrome.scripting. */
  async runInTab(tabId, action = "read", opts = {}) {
    const normId = Number(tabId);
    if (!Number.isInteger(normId) || normId <= 0) {
      return { ok: false, reason: "INVALID_TAB_ID" };
    }
    const chromeApi = opts.chromeApi || globalThis.chrome;
    if (typeof chromeApi?.scripting?.executeScript !== "function") {
      return { ok: false, reason: "SCRIPTING_UNAVAILABLE" };
    }
    const req = this._buildReq(action, opts);
    try {
      const frames = await chromeApi.scripting.executeScript({
        target: { tabId: normId },
        world: opts.world || "MAIN",
        func: TabOwnerMutex.mainWorldOperate,
        args: [req],
      });
      const first = Array.isArray(frames) && frames.length > 0 ? frames[0] : null;
      if (!first || !first.result || typeof first.result !== "object") {
        return { ok: false, reason: "EMPTY_SCRIPT_RESULT" };
      }
      return first.result;
    } catch (err) {
      return {
        ok: false,
        reason: "EXEC_FAILED",
        error: String(err?.message || err),
      };
    }
  }
}
