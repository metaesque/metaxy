/**
 * Unthrottled Web Worker timer (sleep) for Chrome MV3 extension pages
 * (skipping blob: Workers on http:/https: web origins to respect host
 * worker-src CSP, with bound setTimeout fallback) plus Web Lock helpers.
 */

const WORKER_SCRIPT_SRC =
  "self.onmessage = function(e) { setTimeout(function() { self.postMessage(e.data); }, e.data.ms); };";

const EXTENSION_PROTOCOLS = new Set([
  "chrome-extension:",
  "moz-extension:",
  "safari-web-extension:",
]);

/** Unthrottled MV3 Blob Worker timer with bound host fallbacks & Web Locks. */
export class WorkerTimer {
  static _sharedInstance = null;

  /** Bind a host function to its receiver to avoid Illegal invocation. */
  static bindHostFn(fn, receiver = globalThis) {
    if (typeof fn !== "function") return null;
    if (fn._wmcBoundHost === true) return fn;
    const target = receiver ?? globalThis;
    const wrapped = (...args) => Reflect.apply(fn, target, args);
    Object.defineProperty(wrapped, "_wmcBoundHost", { value: true });
    return wrapped;
  }

  /** Return true when Blob Workers are available and CSP-safe. */
  static canUseBlobWorker(opts = {}) {
    if (opts && opts.preferWorker === false) return false;
    const env = (opts && opts.globalObj) || globalThis;
    if (
      typeof env.Worker !== "function" ||
      typeof env.Blob !== "function" ||
      typeof env.URL === "undefined" ||
      typeof env.URL.createObjectURL !== "function"
    ) {
      return false;
    }
    if (opts && opts.allowWebOriginWorker === true) return true;
    const protocol = String(env.location?.protocol || "").trim().toLowerCase();
    if (!protocol) return true;
    return EXTENSION_PROTOCOLS.has(protocol);
  }

  /** Initialize an extension Blob Worker timer or setTimeout fallback. */
  constructor(opts = {}) {
    this._env = (opts && opts.globalObj) || globalThis;
    const rawSetTimeout =
      typeof this._env.setTimeout === "function"
        ? this._env.setTimeout
        : globalThis.setTimeout;
    const timerReceiver =
      typeof this._env.setTimeout === "function" ? this._env : globalThis;
    this._setTimeout = WorkerTimer.bindHostFn(rawSetTimeout, timerReceiver);
    this._seqId = 0;
    this._pending = new Map();
    this._worker = null;
    this._blobUrl = null;

    if (WorkerTimer.canUseBlobWorker(opts)) {
      let createdUrl = null;
      const createObjUrl = WorkerTimer.bindHostFn(
        this._env.URL?.createObjectURL,
        this._env.URL
      );
      try {
        const blob = new this._env.Blob([WORKER_SCRIPT_SRC], {
          type: "application/javascript",
        });
        createdUrl = createObjUrl ? createObjUrl(blob) : null;
        if (!createdUrl) throw new Error("URL.createObjectURL unavailable");
        const worker = new this._env.Worker(createdUrl);
        this._blobUrl = createdUrl;
        this._worker = worker;
        worker.onmessage = (e) => {
          const id = e && e.data ? e.data.id : null;
          const entry = this._pending.get(id);
          if (entry) {
            this._pending.delete(id);
            entry.resolve();
          }
        };
        worker.onerror = (ev) => {
          if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
          this._fallbackFromBrokenWorker();
        };
      } catch (_) {
        this._worker = null;
        this._blobUrl = createdUrl;
        this._revokeBlobUrl();
      }
    }
  }

  _revokeBlobUrl() {
    const revokeObjUrl = WorkerTimer.bindHostFn(
      this._env.URL?.revokeObjectURL,
      this._env.URL
    );
    if (this._blobUrl && revokeObjUrl) {
      try {
        revokeObjUrl(this._blobUrl);
      } catch (_) {}
    }
    this._blobUrl = null;
  }

  _fallbackFromBrokenWorker() {
    if (this._worker) {
      try {
        this._worker.terminate();
      } catch (_) {}
      this._worker = null;
    }
    this._revokeBlobUrl();
    const now = Date.now();
    const entries = Array.from(this._pending.values());
    this._pending.clear();
    for (const entry of entries) {
      const remMs = Math.max(0, entry.deadlineMs - now);
      this._setTimeout(entry.resolve, remMs);
    }
  }

  /** Resolve after ms via the Blob Worker or bound setTimeout. */
  sleep(ms) {
    const safeMs = Math.max(0, Number(ms) || 0);
    if (this._worker) {
      return new Promise((resolve) => {
        const id = ++this._seqId;
        this._pending.set(id, { resolve, deadlineMs: Date.now() + safeMs });
        try {
          this._worker.postMessage({ id, ms: safeMs });
        } catch (_) {
          this._pending.delete(id);
          this._fallbackFromBrokenWorker();
          this._setTimeout(resolve, safeMs);
        }
      });
    }
    return new Promise((resolve) => this._setTimeout(resolve, safeMs));
  }

  /** Terminate active Blob Worker, revoke URL, and resolve sleeps. */
  dispose() {
    if (this._worker) {
      try {
        this._worker.terminate();
      } catch (_) {}
      this._worker = null;
    }
    this._revokeBlobUrl();
    for (const entry of this._pending.values()) {
      entry.resolve();
    }
    this._pending.clear();
  }

  /** Sleep for ms using the shared process-wide WorkerTimer. */
  static sleep(ms) {
    if (!WorkerTimer._sharedInstance) {
      WorkerTimer._sharedInstance = new WorkerTimer();
    }
    return WorkerTimer._sharedInstance.sleep(ms);
  }

  /** Dispose and clear the shared WorkerTimer instance. */
  static resetSharedInstance() {
    if (WorkerTimer._sharedInstance) {
      WorkerTimer._sharedInstance.dispose();
      WorkerTimer._sharedInstance = null;
    }
  }

  /** Format a Web Lock name scoped to tabId or unpinned. */
  static formatTabLockName(lockPrefix, tabId = null) {
    const base = String(lockPrefix || "wmc_pipeline_lock").replace(/_+$/, "");
    const parsedTab = Number(tabId);
    const suffix =
      Number.isFinite(parsedTab) && parsedTab > 0
        ? String(parsedTab)
        : "unpinned";
    return `${base}_${suffix}`;
  }

  /** Run asyncTaskFn inside a bound navigator.locks.request lease. */
  static async runWithWakeLock(
    lockName,
    asyncTaskFn,
    locksApi = globalThis.navigator?.locks
  ) {
    const reqLock = locksApi
      ? WorkerTimer.bindHostFn(locksApi.request, locksApi)
      : null;
    if (reqLock) {
      return await reqLock(lockName, async () => {
        return await asyncTaskFn();
      });
    }
    return await asyncTaskFn();
  }

  /** Run asyncTaskFn inside a tab-scoped Web Lock lease. */
  static async runWithTabWakeLock(
    lockPrefix,
    tabId,
    asyncTaskFn,
    locksApi = globalThis.navigator?.locks
  ) {
    const scopedLock = WorkerTimer.formatTabLockName(lockPrefix, tabId);
    return await WorkerTimer.runWithWakeLock(scopedLock, asyncTaskFn, locksApi);
  }
}
