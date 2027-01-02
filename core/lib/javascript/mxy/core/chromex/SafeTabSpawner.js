import { WorkerTimer } from "./WorkerTimer.js";

/** Enforces single-flight locks, sliding-window rate limits, same-window pinning, and /sorry WAF halts for Gemini tab creation. */

const SORRY_URL_RE = /^https?:\/\/(?:[^/?#]+\.)?google\.com\/sorry\b|\/sorry\/index\b/i;
const UNUSUAL_TRAFFIC_RE =
  /google\.com\/sorry|\/sorry\/index\b|detected unusual traffic from your computer network|unusual traffic from your computer/i;
const SESSION_STORAGE_KEY = "wmc_safe_tab_spawner_state_v1";

const _STATE_BY_CHROME = new WeakMap();
const _FALLBACK_STATE = {
  globalInFlight: false,
  inFlightScopes: new Set(),
  spawnTimestamps: [],
  wafBlockedUntil: 0,
  wafReason: "",
  loadedSession: false,
  fifoTail: Promise.resolve(),
  claimedTabs: new Map(),
};

function _getRuntimeSlot(chromeApi) {
  if (!chromeApi || typeof chromeApi !== "object") return _FALLBACK_STATE;
  let slot = _STATE_BY_CHROME.get(chromeApi);
  if (!slot) {
    slot = {
      globalInFlight: false,
      inFlightScopes: new Set(),
      spawnTimestamps: [],
      wafBlockedUntil: 0,
      wafReason: "",
      loadedSession: false,
      fifoTail: Promise.resolve(),
      claimedTabs: new Map(),
    };
    _STATE_BY_CHROME.set(chromeApi, slot);
  }
  return slot;
}

/** Coordinates rate-limited, same-window, WAF-aware Gemini tab creation across Chrome MV3 extensions. */
export class SafeTabSpawner {
  static DEFAULT_MIN_INTERVAL_MS = 8000;
  static DEFAULT_MAX_PER_MINUTE = 2;
  static DEFAULT_MAX_PER_TEN_MINUTES = 5;
  static DEFAULT_WAF_COOLDOWN_MS = 30 * 60 * 1000;
  static DEFAULT_MAX_QUEUE_WAIT_MS = 75000;
  static DEFAULT_RIGHT_WINDOW_BOUNDS = Object.freeze({ left: 1128, top: 0, width: 582 });

  /** Initialize rate-limit windows, bound sleep, WAF cooldown, and clock. */
  constructor(opts = {}) {
    this.minIntervalMs = Number.isFinite(Number(opts.minIntervalMs))
      ? Math.max(0, Number(opts.minIntervalMs))
      : SafeTabSpawner.DEFAULT_MIN_INTERVAL_MS;
    this.maxPerMinute = Math.max(1, Number(opts.maxPerMinute) || SafeTabSpawner.DEFAULT_MAX_PER_MINUTE);
    this.maxPerTenMinutes = Math.max(1, Number(opts.maxPerTenMinutes) || SafeTabSpawner.DEFAULT_MAX_PER_TEN_MINUTES);
    this.wafCooldownMs = Number.isFinite(Number(opts.wafCooldownMs))
      ? Math.max(1000, Number(opts.wafCooldownMs))
      : SafeTabSpawner.DEFAULT_WAF_COOLDOWN_MS;
    this.maxQueueWaitMs = Number.isFinite(Number(opts.maxQueueWaitMs))
      ? Math.max(0, Number(opts.maxQueueWaitMs))
      : SafeTabSpawner.DEFAULT_MAX_QUEUE_WAIT_MS;
    this.nowFn = typeof opts.nowFn === "function" ? WorkerTimer.bindHostFn(opts.nowFn, globalThis) : () => Date.now();
    const boundSetTimeout = WorkerTimer.bindHostFn(opts.setTimeoutFn || globalThis.setTimeout, globalThis);
    this.sleepFn =
      typeof opts.sleepFn === "function"
        ? WorkerTimer.bindHostFn(opts.sleepFn, globalThis)
        : (ms) => new Promise((r) => boundSetTimeout(r, Math.max(0, Number(ms) || 0)));
    this.onWafTripped = typeof opts.onWafTripped === "function" ? opts.onWafTripped : null;
  }

  /** Returns true when urlStr points to Google's /sorry rate-limit challenge endpoint. */
  static isSorryOrWafUrl(urlStr = "") {
    return SORRY_URL_RE.test(String(urlStr || "").trim());
  }

  /** Returns true when an error message or page text indicates a Google /sorry unusual-traffic block. */
  static isUnusualTrafficError(errOrText = "") {
    const raw = typeof errOrText === "string" ? errOrText : String(errOrText?.message || errOrText || "");
    return UNUSUAL_TRAFFIC_RE.test(raw);
  }

  /** Formats an operator-facing diagnostic message when Google's /sorry block trips the circuit breaker. */
  static formatWafBlockMessage(detail = "", remainingMs = 0) {
    const mins = remainingMs > 0 ? Math.max(1, Math.ceil(remainingMs / 60000)) : 30;
    const suffix = detail ? ` (${String(detail).slice(0, 140)})` : "";
    return `GOOGLE_WAF_SORRY_BLOCK: Google rate-limited this network (/sorry/ unusual traffic). All background sprints and heartbeats were paused automatically — wait ~${mins} min before opening new Gemini tabs${suffix}.`;
  }

  /** Formats a millisecond retry cooldown into compact human-readable minutes and seconds (e.g. '3m 42s'). */
  static formatRetryWait(waitMs = 0) {
    const totalSec = Math.max(1, Math.ceil((Number(waitMs) || 0) / 1000));
    if (totalSec < 60) return `${totalSec}s`;
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }

  /** Sanitizes optional Chrome window bounds into integer {left, top, width, height} fields. */
  static sanitizeWindowBounds(rawBounds = null) {
    if (!rawBounds || typeof rawBounds !== "object") return null;
    const out = {};
    for (const axis of ["left", "top"]) {
      if (rawBounds[axis] !== undefined && rawBounds[axis] !== null && rawBounds[axis] !== "") {
        const v = Number(rawBounds[axis]);
        if (Number.isFinite(v)) out[axis] = Math.round(v);
      }
    }
    const minDims = { width: 320, height: 300 };
    for (const dim of ["width", "height"]) {
      if (rawBounds[dim] !== undefined && rawBounds[dim] !== null && rawBounds[dim] !== "") {
        const v = Number(rawBounds[dim]);
        if (Number.isFinite(v) && v > 0) out[dim] = Math.max(minDims[dim], Math.round(v));
      }
    }
    return Object.keys(out).length > 0 ? out : null;
  }

  /** Latches the browser-wide WAF cooldown circuit breaker and invokes onWafTripped to halt background activity. */
  recordWafBlock(reason = "google_sorry_redirect", chromeApi = globalThis.chrome) {
    const slot = _getRuntimeSlot(chromeApi);
    const now = this.nowFn();
    slot.wafBlockedUntil = Math.max(slot.wafBlockedUntil, now + this.wafCooldownMs);
    slot.wafReason = String(reason || "google_sorry_redirect").slice(0, 200);
    this._persistSessionState(slot, chromeApi);
    if (this.onWafTripped) {
      try { this.onWafTripped({ reason: slot.wafReason, blockedUntil: slot.wafBlockedUntil, chromeApi }); } catch (_) {}
    }
    return this.getWafStatus(chromeApi);
  }

  /** Clears any active WAF cooldown latch and resets persisted session block timestamps. */
  clearWafBlock(chromeApi = globalThis.chrome) {
    const slot = _getRuntimeSlot(chromeApi);
    slot.wafBlockedUntil = 0;
    slot.wafReason = "";
    this._persistSessionState(slot, chromeApi);
    return { blocked: false, remainingMs: 0, reason: "" };
  }

  /** Returns current WAF cooldown status and remaining milliseconds for chromeApi. */
  getWafStatus(chromeApi = globalThis.chrome) {
    const slot = _getRuntimeSlot(chromeApi);
    const now = this.nowFn();
    if (slot.wafBlockedUntil > now) {
      return { blocked: true, remainingMs: slot.wafBlockedUntil - now, blockedUntil: slot.wafBlockedUntil, reason: slot.wafReason };
    }
    return { blocked: false, remainingMs: 0, blockedUntil: 0, reason: "" };
  }

  /** Inspects tabId URL after navigation and trips the WAF circuit breaker if redirected to google.com/sorry. */
  async inspectTabForWaf(tabId, chromeApi = globalThis.chrome) {
    if (!tabId || typeof chromeApi?.tabs?.get !== "function") return { wafBlocked: false, url: "" };
    try {
      const tab = await chromeApi.tabs.get(tabId);
      const liveUrl = String(tab?.url || tab?.pendingUrl || "");
      if (SafeTabSpawner.isSorryOrWafUrl(liveUrl)) {
        const waf = this.recordWafBlock(liveUrl, chromeApi);
        return { wafBlocked: true, url: liveUrl, error: SafeTabSpawner.formatWafBlockMessage("redirected to /sorry/", waf.remainingMs) };
      }
      return { wafBlocked: false, url: liveUrl };
    } catch (_) {
      return { wafBlocked: false, url: "" };
    }
  }

  /** Exclusively claim tabId for claimOwner; return false if taken. */
  claimTab(tabId, claimOwner = "claimed", chromeApi = globalThis.chrome) {
    const normId = Number(tabId);
    if (!Number.isInteger(normId) || normId <= 0) return false;
    const slot = _getRuntimeSlot(chromeApi);
    const ownerKey = String(claimOwner || "claimed").trim() || "claimed";
    if (slot.claimedTabs.has(normId)) {
      return Boolean(claimOwner && slot.claimedTabs.get(normId) === ownerKey);
    }
    slot.claimedTabs.set(normId, ownerKey);
    return true;
  }

  /** Return true when tabId has already been exclusively claimed. */
  isTabClaimed(tabId, chromeApi = globalThis.chrome) {
    const normId = Number(tabId);
    if (!Number.isInteger(normId) || normId <= 0) return false;
    return _getRuntimeSlot(chromeApi).claimedTabs.has(normId);
  }

  /** Open a Gemini tab or right-docked window with optional FIFO queuing and tab claim. */
  async openGeminiTab(opts = {}) {
    const chromeApi = opts.chromeApi || globalThis.chrome;
    const wantWindow = this._wantsDedicatedWindow(opts);
    const hasWinCreate = typeof chromeApi?.windows?.create === "function";
    const hasTabCreate = typeof chromeApi?.tabs?.create === "function";
    if (!hasTabCreate && !(wantWindow && hasWinCreate)) {
      return { ok: false, error: "chrome.tabs.create is unavailable." };
    }
    const slot = _getRuntimeSlot(chromeApi);
    if (opts.queueAcrossBurstWindow === true) {
      return await this._enqueueFifoSpawn(slot, opts, chromeApi);
    }
    return await this._executeSingleFlightSpawn(slot, opts, chromeApi);
  }

  _enqueueFifoSpawn(slot, opts, chromeApi) {
    const run = (slot.fifoTail || Promise.resolve())
      .catch(() => {})
      .then(() => this._runQueuedSpawn(slot, opts, chromeApi));
    slot.fifoTail = run.then(
      () => {},
      () => {}
    );
    return run;
  }

  async _runQueuedSpawn(slot, opts, chromeApi) {
    const effSleep =
      typeof opts.sleepFn === "function"
        ? WorkerTimer.bindHostFn(opts.sleepFn, globalThis)
        : this.sleepFn;
    const maxBudgetMs = Number.isFinite(Number(opts.maxQueueWaitMs))
      ? Math.max(0, Number(opts.maxQueueWaitMs))
      : this.maxQueueWaitMs;
    let waitedTotalMs = 0;
    while (slot.globalInFlight && waitedTotalMs < maxBudgetMs) {
      await effSleep(25);
      waitedTotalMs += 25;
    }
    await this._hydrateSessionStateOnce(slot, chromeApi);
    const enforce = this._shouldEnforceRateLimit(opts, chromeApi);
    for (let step = 0; enforce && step < 8; step++) {
      const waf = this.getWafStatus(chromeApi);
      if (waf.blocked) break;
      const limitErr = this._checkSlidingWindow(slot);
      if (!limitErr) break;
      const waitMs = Math.max(1, Number(limitErr.cooldownMs) || 0);
      if (waitedTotalMs + waitMs > maxBudgetMs) return limitErr;
      await effSleep(waitMs);
      waitedTotalMs += waitMs;
    }
    const out = await this._executeSingleFlightSpawn(slot, opts, chromeApi);
    return out?.ok && waitedTotalMs > 0 ? { ...out, queuedWaitMs: waitedTotalMs } : out;
  }

  _wantsDedicatedWindow(opts = {}) {
    const t = String(opts?.target || "").trim().toLowerCase();
    const m = String(opts?.spawnMode || "").trim().toLowerCase();
    return t === "window" || m === "right_docked_window";
  }

  _isAutonomousSpawn(opts = {}) {
    return Boolean(opts?.autonomous || opts?.isAutonomous || opts?.autoAttach || opts?.yolo);
  }

  _shouldEnforceRateLimit(opts = {}, chromeApi = globalThis.chrome) {
    const isAuto = this._isAutonomousSpawn(opts);
    const allowOverride = Boolean(opts?.humanOverride === true && !isAuto);
    if (allowOverride) return false;
    if (opts?.enforceRateLimit !== undefined) return Boolean(opts.enforceRateLimit);
    return chromeApi === globalThis.chrome || this._wantsDedicatedWindow(opts) || isAuto;
  }

  _finalizeCreatedTab(slot, created, opts, allowOverride, chromeApi) {
    const createdTab = created.tab;
    if (!createdTab || !createdTab.id) {
      return {
        ok: false,
        error: created.spawnedWindow ? "Failed to open new Gemini window." : "Failed to open new Gemini tab.",
      };
    }
    const wantClaim = Boolean(opts.exclusiveClaim || opts.claimId);
    const claimKey = String(opts.claimId || `claim:${createdTab.id}:${this.nowFn()}`);
    if (wantClaim && !this.claimTab(createdTab.id, claimKey, chromeApi)) {
      return {
        ok: false,
        statusCode: "TAB_ALREADY_CLAIMED",
        error: `TAB_ALREADY_CLAIMED: Gemini tab ${createdTab.id} is already claimed by another workflow.`,
      };
    }
    const now = this.nowFn();
    slot.spawnTimestamps.push(now);
    slot.spawnTimestamps = slot.spawnTimestamps.filter((ts) => now - ts < 600000);
    this._persistSessionState(slot, chromeApi);
    const initialUrl = String(createdTab.url || createdTab.pendingUrl || "");
    if (SafeTabSpawner.isSorryOrWafUrl(initialUrl)) {
      const tripped = this.recordWafBlock(initialUrl, chromeApi);
      return {
        ok: false,
        tabId: createdTab.id,
        wafBlocked: true,
        statusCode: "GOOGLE_WAF_SORRY_BLOCK",
        error: SafeTabSpawner.formatWafBlockMessage("redirected to /sorry/", tripped.remainingMs),
      };
    }
    return {
      ok: true,
      tab: createdTab,
      tabId: createdTab.id,
      windowId: created.windowId,
      spawnedWindow: created.spawnedWindow,
      ...(created.windowBounds ? { windowBounds: created.windowBounds } : {}),
      ...(wantClaim ? { claimed: true, claimId: claimKey } : {}),
      ...(allowOverride ? { humanOverride: true } : {}),
    };
  }

  async _createWindowOrTab(opts, chromeApi) {
    const url = String(opts.url || "https://gemini.google.com/app");
    const active = opts.active !== undefined ? Boolean(opts.active) : true;
    const wantWindow = this._wantsDedicatedWindow(opts);
    const bounds = wantWindow
      ? SafeTabSpawner.sanitizeWindowBounds(opts.windowBounds) || { ...SafeTabSpawner.DEFAULT_RIGHT_WINDOW_BOUNDS }
      : null;
    if (wantWindow && typeof chromeApi?.windows?.create === "function") {
      const winProps = { url, focused: active, type: "normal", ...bounds };
      const createdWin = await chromeApi.windows.create(winProps);
      const winId = createdWin?.id ?? null;
      if (Number.isInteger(winId) && winId >= 0 && typeof chromeApi?.windows?.update === "function") {
        const updateProps = {
          state: "normal",
          ...(bounds.left !== undefined ? { left: bounds.left } : {}),
          ...(bounds.top !== undefined ? { top: bounds.top } : {}),
          ...(bounds.width !== undefined ? { width: bounds.width } : {}),
          ...(bounds.height !== undefined ? { height: bounds.height } : {}),
        };
        try {
          await chromeApi.windows.update(winId, updateProps);
        } catch (_) {}
      }
      const firstTab = Array.isArray(createdWin?.tabs) && createdWin.tabs.length > 0 ? createdWin.tabs[0] : null;
      const tab = firstTab
        ? { ...firstTab, windowId: firstTab.windowId ?? winId }
        : createdWin?.tabId
        ? { id: createdWin.tabId, windowId: winId, url }
        : null;
      return {
        tab,
        windowId: tab?.windowId ?? winId,
        spawnedWindow: true,
        windowBounds: bounds,
      };
    }
    const winId = await this._resolveTargetWindowId(opts.explicitWindowId, opts.senderTab, chromeApi);
    const createProps = { url, active };
    if (Number.isInteger(winId) && winId >= 0) createProps.windowId = winId;
    const tab = await chromeApi.tabs.create(createProps);
    return { tab, windowId: tab?.windowId ?? winId ?? null, spawnedWindow: false, windowBounds: null };
  }

  async _executeSingleFlightSpawn(slot, opts, chromeApi) {
    const scopeKey = String(opts.scopeKey || "global").trim() || "global";
    if (slot.globalInFlight || slot.inFlightScopes.has(scopeKey)) {
      return {
        ok: false,
        rateLimited: true,
        statusCode: "SPAWN_ALREADY_IN_FLIGHT",
        error: `SPAWN_ALREADY_IN_FLIGHT: Concurrent Gemini tab spawn blocked (${scopeKey}).`,
      };
    }
    slot.globalInFlight = true;
    slot.inFlightScopes.add(scopeKey);
    try {
      await this._hydrateSessionStateOnce(slot, chromeApi);
      const waf = this.getWafStatus(chromeApi);
      if (waf.blocked) {
        return {
          ok: false,
          wafBlocked: true,
          statusCode: "GOOGLE_WAF_SORRY_BLOCK",
          cooldownMs: waf.remainingMs,
          error: SafeTabSpawner.formatWafBlockMessage(waf.reason, waf.remainingMs),
        };
      }
      const allowOverride = Boolean(opts.humanOverride === true && !this._isAutonomousSpawn(opts));
      if (this._shouldEnforceRateLimit(opts, chromeApi)) {
        const limitErr = this._checkSlidingWindow(slot);
        if (limitErr) return limitErr;
      }
      const created = await this._createWindowOrTab(opts, chromeApi);
      return this._finalizeCreatedTab(slot, created, opts, allowOverride, chromeApi);
    } finally {
      slot.inFlightScopes.delete(scopeKey);
      slot.globalInFlight = false;
    }
  }

  _checkSlidingWindow(slot) {
    const now = this.nowFn();
    slot.spawnTimestamps = slot.spawnTimestamps.filter((ts) => now - ts < 600000);
    let bestErr = null;
    const consider = (waitMs, message) => {
      if (!bestErr || waitMs > bestErr.cooldownMs) {
        bestErr = {
          ok: false,
          rateLimited: true,
          statusCode: "TAB_SPAWN_RATE_LIMITED",
          cooldownMs: waitMs,
          error: message,
        };
      }
    };
    const lastTs =
      slot.spawnTimestamps.length > 0
        ? slot.spawnTimestamps[slot.spawnTimestamps.length - 1]
        : 0;
    if (lastTs > 0 && now - lastTs < this.minIntervalMs) {
      const waitMs = this.minIntervalMs - (now - lastTs);
      consider(
        waitMs,
        `TAB_SPAWN_RATE_LIMITED: Wait ${Math.ceil(waitMs / 1000)}s before opening another automated Gemini tab.`
      );
    }
    const lastMinute = slot.spawnTimestamps.filter((ts) => now - ts < 60000);
    if (lastMinute.length >= this.maxPerMinute) {
      const waitMs = Math.max(1000, 60000 - (now - lastMinute[0]));
      consider(
        waitMs,
        `TAB_SPAWN_RATE_LIMITED: Max ${this.maxPerMinute} automated Gemini tabs per 60s reached (retry in ${Math.ceil(waitMs / 1000)}s).`
      );
    }
    if (slot.spawnTimestamps.length >= this.maxPerTenMinutes) {
      const waitMs = Math.max(1000, 600000 - (now - slot.spawnTimestamps[0]));
      const waitLabel = SafeTabSpawner.formatRetryWait(waitMs);
      consider(
        waitMs,
        `TAB_SPAWN_RATE_LIMITED: Max ${this.maxPerTenMinutes} automated Gemini tabs per 10 min reached (retry in ${waitLabel}).`
      );
    }
    return bestErr;
  }

  async _resolveTargetWindowId(explicitWindowId, senderTab, chromeApi) {
    if (Number.isInteger(explicitWindowId) && explicitWindowId >= 0) return explicitWindowId;
    if (Number.isInteger(senderTab?.windowId) && senderTab.windowId >= 0) return senderTab.windowId;
    if (typeof chromeApi?.windows?.getLastFocused === "function") {
      try {
        const win = await chromeApi.windows.getLastFocused({ windowTypes: ["normal"] });
        if (Number.isInteger(win?.id) && win.id >= 0) return win.id;
      } catch (_) {}
    }
    return null;
  }

  async _hydrateSessionStateOnce(slot, chromeApi) {
    if (slot.loadedSession) return;
    slot.loadedSession = true;
    const sess = chromeApi?.storage?.session;
    if (!sess || typeof sess.get !== "function") return;
    try {
      const raw = await new Promise((resolve) => {
        const maybe = sess.get([SESSION_STORAGE_KEY], (res) => resolve(res));
        if (maybe && typeof maybe.then === "function") maybe.then(resolve, () => resolve(null));
      });
      const saved = raw?.[SESSION_STORAGE_KEY];
      if (!saved || typeof saved !== "object") return;
      if (Array.isArray(saved.spawnTimestamps)) {
        const merged = new Set([...slot.spawnTimestamps, ...saved.spawnTimestamps.map(Number).filter(Number.isFinite)]);
        slot.spawnTimestamps = Array.from(merged).sort((a, b) => a - b);
      }
      if (Number(saved.wafBlockedUntil) > slot.wafBlockedUntil) {
        slot.wafBlockedUntil = Number(saved.wafBlockedUntil);
        slot.wafReason = String(saved.wafReason || "");
      }
    } catch (_) {}
  }

  _persistSessionState(slot, chromeApi) {
    const sess = chromeApi?.storage?.session;
    if (!sess || typeof sess.set !== "function") return;
    try {
      sess.set({
        [SESSION_STORAGE_KEY]: {
          spawnTimestamps: slot.spawnTimestamps.slice(-16),
          wafBlockedUntil: slot.wafBlockedUntil,
          wafReason: slot.wafReason,
        },
      });
    } catch (_) {}
  }
}
