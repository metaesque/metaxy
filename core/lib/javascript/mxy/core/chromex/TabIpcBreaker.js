import { WorkerTimer } from "./WorkerTimer.js";

/** Per-tab 1-in-flight 4s IPC timeout circuit breaker for MV3 sendMessage and executeScript. */
export class TabIpcBreaker {
  static DEFAULT_TIMEOUT_MS = 4000;

  /** Initializes per-tab in-flight locks, hung-tab pause map, and injectable timer seams. */
  constructor(opts = {}) {
    this.chromeApi = opts.chromeApi || globalThis.chrome || null;
    this.keepAwake = opts.keepAwake || null;
    this.timeoutMs = TabIpcBreaker._normTimeout(opts.timeoutMs, TabIpcBreaker.DEFAULT_TIMEOUT_MS);
    this.onTabHung = typeof opts.onTabHung === "function" ? opts.onTabHung : null;
    this.nowFn = typeof opts.nowFn === "function" ? WorkerTimer.bindHostFn(opts.nowFn, globalThis) : () => Date.now();
    this.setTimeoutFn = typeof opts.setTimeoutFn === "function"
      ? WorkerTimer.bindHostFn(opts.setTimeoutFn, globalThis)
      : WorkerTimer.bindHostFn(globalThis.setTimeout, globalThis);
    this.clearTimeoutFn = typeof opts.clearTimeoutFn === "function"
      ? WorkerTimer.bindHostFn(opts.clearTimeoutFn, globalThis)
      : WorkerTimer.bindHostFn(globalThis.clearTimeout, globalThis);
    this.inFlight = new Map();
    this.hungTabs = new Map();
    this._seq = 0;
  }

  /** Returns true when tabId currently has an in-flight IPC call. */
  isInFlight(tabId) {
    const id = TabIpcBreaker._normTabId(tabId);
    return id !== null && this.inFlight.has(id);
  }

  /** Returns true when tabId tripped the timeout circuit breaker and is paused. */
  isTabHung(tabId) {
    const id = TabIpcBreaker._normTabId(tabId);
    return id !== null && this.hungTabs.has(id);
  }

  /** Returns true when periodic ticks for tabId must pause due to in-flight or hung state. */
  shouldSkipTick(tabId) {
    const id = TabIpcBreaker._normTabId(tabId);
    return id !== null && (this.inFlight.has(id) || this.hungTabs.has(id));
  }

  /** Returns a shallow diagnostic snapshot of in-flight and hung state for tabId. */
  getTabState(tabId) {
    const id = TabIpcBreaker._normTabId(tabId);
    const active = id !== null ? this.inFlight.get(id) || null : null;
    const hung = id !== null ? this.hungTabs.get(id) || null : null;
    return {
      tabId: id,
      inFlight: Boolean(active),
      inFlightOp: active?.op || "",
      inFlightSince: active?.startedAt ?? null,
      hung: Boolean(hung),
      hungAt: hung?.hungAt ?? null,
      hungOp: hung?.op || "",
      timeoutCount: Number(hung?.timeoutCount) || 0,
      ticksPaused: Boolean(active || hung),
    };
  }

  /** Clears the hung-tab pause latch for tabId so ticks and IPC resume. */
  resetTab(tabId) {
    const id = TabIpcBreaker._normTabId(tabId);
    return id !== null ? this.hungTabs.delete(id) : false;
  }

  /** Removes all in-flight and hung tracking state for tabId on tab removal. */
  clearTab(tabId) {
    const id = TabIpcBreaker._normTabId(tabId);
    if (id === null) return false;
    const had = this.inFlight.has(id) || this.hungTabs.has(id);
    this.inFlight.delete(id);
    this.hungTabs.delete(id);
    return had;
  }

  /** Enforces 1-in-flight concurrency and a 4s timeout circuit breaker around invokeFn. */
  async runWithGuard(tabId, opName, invokeFn, opts = {}) {
    const id = TabIpcBreaker._normTabId(tabId);
    const op = String(opName || "ipc");
    if (id === null) {
      return { ok: false, tabId: null, value: null, skipped: true, inFlight: false, timedOut: false, hung: false, reason: "invalid_tab_id", error: "Invalid tabId." };
    }
    if (opts.force === true) this.hungTabs.delete(id);
    if (this.hungTabs.has(id) && opts.allowWhenHung !== true) {
      return { ok: false, tabId: id, value: null, skipped: true, inFlight: false, timedOut: false, hung: true, reason: "tab_hung_paused", error: `Tab ${id} IPC paused after timeout.` };
    }
    if (this.inFlight.has(id)) {
      return { ok: false, tabId: id, value: null, skipped: true, inFlight: true, timedOut: false, hung: false, reason: "ipc_in_flight", error: `Tab ${id} IPC already in flight.` };
    }
    const timeoutMs = TabIpcBreaker._normTimeout(opts.timeoutMs, this.timeoutMs);
    const token = ++this._seq;
    this.inFlight.set(id, { token, op, startedAt: this.nowFn() });
    return await new Promise((resolve) => {
      let settled = false;
      const timer = this.setTimeoutFn(async () => {
        if (settled) return;
        settled = true;
        if (this.inFlight.get(id)?.token === token) this.inFlight.delete(id);
        const prev = this.hungTabs.get(id);
        const info = { tabId: id, op, reason: "ipc_timeout", timeoutMs, hungAt: this.nowFn(), timeoutCount: (Number(prev?.timeoutCount) || 0) + 1 };
        this.hungTabs.set(id, info);
        await this._notifyTabHung(id, info, opts);
        resolve({ ok: false, tabId: id, value: null, skipped: false, inFlight: false, timedOut: true, hung: true, reason: "ipc_timeout", error: `IPC ${op} timed out after ${timeoutMs}ms on tab ${id}.` });
      }, timeoutMs);
      if (timer && typeof timer.unref === "function") timer.unref();
      Promise.resolve().then(() => invokeFn()).then(
        (value) => {
          if (settled) return;
          settled = true;
          this.clearTimeoutFn(timer);
          if (this.inFlight.get(id)?.token === token) this.inFlight.delete(id);
          resolve({ ok: true, tabId: id, value, skipped: false, inFlight: false, timedOut: false, hung: false, reason: "ok", error: "" });
        },
        (err) => {
          if (settled) return;
          settled = true;
          this.clearTimeoutFn(timer);
          if (this.inFlight.get(id)?.token === token) this.inFlight.delete(id);
          resolve({ ok: false, tabId: id, value: null, skipped: false, inFlight: false, timedOut: false, hung: false, reason: "ipc_error", error: String(err?.message || err || "") });
        }
      );
    });
  }

  /** Sends a 1-in-flight 4s timeout-guarded chrome.tabs.sendMessage call to tabId. */
  async sendMessage(tabId, payload, opts = {}) {
    const id = TabIpcBreaker._normTabId(tabId);
    const effChrome = opts.chromeApi || this.chromeApi;
    if (!effChrome?.tabs || typeof effChrome.tabs.sendMessage !== "function") {
      return { ok: false, tabId: id, result: null, skipped: true, inFlight: false, timedOut: false, hung: false, reason: "tabs_send_unavailable", error: "chrome.tabs.sendMessage unavailable." };
    }
    const out = await this.runWithGuard(id, "sendMessage", () => TabIpcBreaker._invokeSendMessage(effChrome, id, payload), opts);
    return { ...out, result: out.ok ? out.value : null };
  }

  /** Runs a 1-in-flight 4s timeout-guarded chrome.scripting.executeScript call on tabId. */
  async executeScript(tabId, injectSpec, opts = {}) {
    const id = TabIpcBreaker._normTabId(tabId);
    const effChrome = opts.chromeApi || this.chromeApi;
    const scripting = opts.scriptingApi || effChrome?.scripting || null;
    if (!scripting || typeof scripting.executeScript !== "function") {
      return { ok: false, tabId: id, results: null, skipped: true, inFlight: false, timedOut: false, hung: false, reason: "scripting_unavailable", error: "chrome.scripting.executeScript unavailable." };
    }
    const spec = injectSpec && typeof injectSpec === "object"
      ? { ...injectSpec, target: injectSpec.target || { tabId: id } }
      : { target: { tabId: id } };
    const out = await this.runWithGuard(id, "executeScript", () => TabIpcBreaker._invokeExecuteScript(scripting, spec, effChrome), opts);
    return { ...out, results: out.ok ? out.value : null };
  }

  /** Clears all tracked in-flight and hung tab states on teardown. */
  dispose() {
    this.inFlight.clear();
    this.hungTabs.clear();
  }

  async _notifyTabHung(tabId, info, opts = {}) {
    const effKeepAwake = opts.keepAwake || this.keepAwake;
    const effChrome = opts.chromeApi || this.chromeApi;
    if (effKeepAwake && typeof effKeepAwake.release === "function") {
      await Promise.resolve(effKeepAwake.release(tabId, "ipc_timeout_hung_tab", { chromeApi: effChrome })).catch(() => {});
    }
    const hook = typeof opts.onTabHung === "function" ? opts.onTabHung : this.onTabHung;
    if (typeof hook === "function") await Promise.resolve(hook(tabId, info)).catch(() => {});
  }

  static _invokeSendMessage(chromeApi, tabId, payload) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (err, val) => {
        if (settled) return;
        settled = true;
        if (err) reject(err); else resolve(val);
      };
      try {
        const maybe = chromeApi.tabs.sendMessage(tabId, payload, (res) => {
          const lastErr = chromeApi?.runtime?.lastError;
          done(lastErr ? new Error(lastErr.message || String(lastErr)) : null, res);
        });
        if (maybe && typeof maybe.then === "function") maybe.then((v) => done(null, v), (e) => done(e));
      } catch (err) {
        done(err);
      }
    });
  }

  static _invokeExecuteScript(scripting, spec, chromeApi) {
    if (scripting.executeScript.length < 2) return Promise.resolve(scripting.executeScript(spec));
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (err, val) => {
        if (settled) return;
        settled = true;
        if (err) reject(err); else resolve(val);
      };
      try {
        const maybe = scripting.executeScript(spec, (res) => {
          const lastErr = chromeApi?.runtime?.lastError;
          done(lastErr ? new Error(lastErr.message || String(lastErr)) : null, res);
        });
        if (maybe && typeof maybe.then === "function") maybe.then((v) => done(null, v), (e) => done(e));
      } catch (err) {
        done(err);
      }
    });
  }

  static _normTabId(rawTabId) {
    const num = Number(rawTabId);
    return Number.isInteger(num) && num > 0 ? num : null;
  }

  static _normTimeout(rawMs, fallback = TabIpcBreaker.DEFAULT_TIMEOUT_MS) {
    const num = Number(rawMs);
    return Number.isFinite(num) && num > 0 ? Math.max(1, Math.round(num)) : fallback;
  }
}
