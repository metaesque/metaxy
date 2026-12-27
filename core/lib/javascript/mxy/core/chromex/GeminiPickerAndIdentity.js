import { FlightEventRingBuffer } from "./FlightEventRingBuffer.js";
import {
  GeminiAccountIdentity,
  extractVerifiedAccountIdentity,
  buildAccountScopedGeminiUrl,
} from "./GeminiAccountIdentity.js";
import {
  GeminiUiAnomalySerializer,
  serializeUiAnomalySnapshot,
} from "./GeminiUiAnomalySerializer.js";
import { GemMenuPopoverAdapter } from "./GemMenuPopoverAdapter.js";
import { AlternatePickerAdapter } from "./AlternatePickerAdapter.js";

export {
  GemMenuPopoverAdapter,
  AlternatePickerAdapter,
  FlightEventRingBuffer,
  serializeUiAnomalySnapshot,
  extractVerifiedAccountIdentity,
  buildAccountScopedGeminiUrl,
};

const _NATIVE_FN_TO_STRING = Function.prototype.toString;

const _installPickerSleepStage = function installMainWorldPickerSleepStage(targetKernel) {
  const win = typeof window !== "undefined" ? window : null;
  const host = targetKernel || (win ? (win.__WMC_GEMINI_PICKER_IDENTITY__ = win.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  const bindHost = (fn, recv) => {
    if (typeof fn !== "function") return null;
    const r = recv && (typeof recv === "object" || typeof recv === "function") ? recv : globalThis;
    return (...args) => Reflect.apply(fn, r, args);
  };
  const ensureSleepBridge = (w) => {
    const setFn = bindHost(w?.setTimeout, w) || bindHost(globalThis?.setTimeout, globalThis);
    const clrFn = bindHost(w?.clearTimeout, w) || bindHost(globalThis?.clearTimeout, globalThis);
    if (!w || typeof setFn !== "function") return null;
    let st = w.__WMC_HIDDEN_SLEEP_STATE__;
    if (st?.disarmed) {
      if (w.__WMC_GEMINI_RUNTIME__) Object.assign(w.__WMC_GEMINI_RUNTIME__, { _sleep: st.bridgeSleep, sleep: st.bridgeSleep, teardownSleepBridge: st.disarm });
      return st;
    }
    if (!st || !st.__v3visRaf) {
      const pending = st?.pending instanceof Map ? st.pending : new Map();
      const activeRafs = st?.activeRafs instanceof Set ? st.activeRafs : new Set();
      let seq = 0, rafSeq = 200000;
      const getDoc = () => w.document || (typeof document !== "undefined" ? document : null);
      const getEvt = () => w.CustomEvent || (typeof CustomEvent === "function" ? CustomEvent : null);
      const isDocHidden = (d) => Boolean(d && (d.hidden === true || d.visibilityState === "hidden"));
      const stateObj = { disarmed: false, pending, activeRafs };
      const needsRafBridge = () => !stateObj.disarmed && isDocHidden(getDoc());
      const canBridge = (ms) => Boolean(!stateObj.disarmed && isDocHidden(getDoc()) && Number(ms) >= 5 && getDoc()?.documentElement?.getAttribute?.("data-wmc-gemx-sleep-bridge") === "1" && typeof getEvt() === "function");
      const rawWinRaf = w.requestAnimationFrame !== st?.bridgedRaf ? w.requestAnimationFrame : null;
      const rawWinCaf = w.cancelAnimationFrame !== st?.bridgedCaf ? w.cancelAnimationFrame : null;
      const rawOrigRaf = st?.rawOrigRaf || st?.origRaf || rawWinRaf || null;
      const rawOrigCaf = st?.rawOrigCaf || st?.origCaf || rawWinCaf || null;
      const origRaf = bindHost(rawOrigRaf, w), origCaf = bindHost(rawOrigCaf, w);
      const disarm = () => {
        if (stateObj.disarmed) return;
        stateObj.disarmed = true;
        if (typeof w.removeEventListener === "function" && stateObj.onSleepDone) w.removeEventListener("wmc:gemx-sleep-done", stateObj.onSleepDone);
        w.__WMC_SLEEP_DONE_LISTENER__ = false; w.__WMC_SLEEP_DONE_V3_LISTENER__ = false; w.__WMC_RAF_UNTHROTTLED__ = false;
        if (w.requestAnimationFrame === stateObj.bridgedRaf) { if (rawOrigRaf) w.requestAnimationFrame = rawOrigRaf; else delete w.requestAnimationFrame; }
        if (w.cancelAnimationFrame === stateObj.bridgedCaf) { if (rawOrigCaf) w.cancelAnimationFrame = rawOrigCaf; else delete w.cancelAnimationFrame; }
        for (const [k, item] of Array.from(pending.entries())) {
          pending.delete(k);
          if (typeof clrFn === "function") clrFn(item.fb);
          setFn(item.cb, Math.max(0, (item.dueAt || 0) - Date.now()));
        }
      };
      const onSleepDone = (ev) => {
        let det = ev?.detail && typeof ev.detail === "object" ? ev.detail : null;
        if (!det && typeof ev?.detail === "string") { try { det = JSON.parse(ev.detail); } catch (_) {} }
        const key = (det && det.reqId) || getDoc()?.documentElement?.getAttribute?.("data-wmc-sleep-done") || "";
        const entry = key ? pending.get(key) : null;
        if (entry) { pending.delete(entry.id || key); if (typeof clrFn === "function") clrFn(entry.fb); entry.cb(); }
        if (det && (det.contextInvalidated === true || det.teardown === true)) disarm();
      };
      if (typeof w.addEventListener === "function") {
        if (st?.onSleepDone && typeof w.removeEventListener === "function") w.removeEventListener("wmc:gemx-sleep-done", st.onSleepDone);
        if (!w.__WMC_SLEEP_DONE_V3_LISTENER__ || st?.onSleepDone) {
          w.__WMC_SLEEP_DONE_LISTENER__ = true; w.__WMC_SLEEP_DONE_V3_LISTENER__ = true;
          w.addEventListener("wmc:gemx-sleep-done", onSleepDone);
        }
      }
      const bridgeSleep = (ms) => {
        const delay = Math.max(0, Number(ms) || 0);
        if (stateObj.disarmed || !canBridge(delay)) return new Promise((r) => setFn(r, delay));
        return new Promise((onDone) => {
          const d = getDoc(), Evt = getEvt(), id = "slp-pk-" + (++seq) + "-" + Date.now(), payload = JSON.stringify({ reqId: id, ms: delay });
          pending.set(id, { id, cb: onDone, fb: setFn(() => pending.delete(id) && onDone(), delay + 5000), dueAt: Date.now() + delay });
          d?.documentElement?.setAttribute?.("data-wmc-sleep-req", payload);
          (typeof d?.dispatchEvent === "function" ? d : w)?.dispatchEvent?.(new Evt("wmc:gemx-sleep-req", { bubbles: true, detail: payload }));
        });
      };
      const nowTs = () => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());
      const bridgedRaf = (cb) => {
        if (typeof cb !== "function") return 0;
        if (!needsRafBridge()) return origRaf ? origRaf(cb) : setFn(() => cb(nowTs()), 16);
        const id = ++rafSeq, fire = () => activeRafs.delete(id) && cb(nowTs()); activeRafs.add(id);
        if (canBridge(5)) bridgeSleep(5).then(fire); else setFn(fire, 0); return id;
      };
      const bridgedCaf = (id) => { if (!activeRafs.delete(id) && origCaf) origCaf(id); };
      st = Object.assign(stateObj, {
        bridgeSleep, origRaf, origCaf, rawOrigRaf, rawOrigCaf, bridgedRaf, bridgedCaf,
        needsRafBridge, disarm, onSleepDone, __v2dr5ms: true, __v2cr5ms: true, __v3visRaf: true,
      });
      w.__WMC_HIDDEN_SLEEP_STATE__ = st; w.__WMC_SLEEP_BRIDGE_FN__ = bridgeSleep;
    }
    if (!st.disarmed && st.bridgedRaf && w.requestAnimationFrame !== st.bridgedRaf) { w.requestAnimationFrame = st.bridgedRaf; w.cancelAnimationFrame = st.bridgedCaf; }
    if (w.__WMC_GEMINI_RUNTIME__) Object.assign(w.__WMC_GEMINI_RUNTIME__, { _sleep: st.bridgeSleep, sleep: st.bridgeSleep, teardownSleepBridge: st.disarm, __hiddenSleepPatchedV2C1: true, __hiddenSleepPatchedV2DR: true, __hiddenSleepPatchedV2CR: true, __hiddenSleepPatchedV3VisRaf: true });
    return st;
  };
  host.ensureSleepBridge = ensureSleepBridge;
  if (win) { win.__WMC_GEMINI_PICKER_IDENTITY__ = host; ensureSleepBridge(win); }
  return host;
};

const _installPickerFacadeEntry = function installMainWorldPickerFacadeEntry(targetKernel) {
  const ADDON_VERSION = "1.0.1", MAX_SNAPSHOT_BYTES = 8192, MAX_LABEL_CHARS = 80, DEFAULT_RING_CAPACITY = 50;
  const win = typeof window !== "undefined" ? window : null;
  const mkFallbackRing = (cap = DEFAULT_RING_CAPACITY) => {
    const items = [], maxCap = Math.max(1, Number(cap) || DEFAULT_RING_CAPACITY); let seq = 1;
    return {
      capacity: maxCap, getSize: () => items.length, clear: () => { items.length = 0; }, snapshot: () => items.map((e) => Object.assign({}, e)),
      record(ev = {}) { const e = { seq: seq++, ts: Number.isFinite(ev.ts) ? Number(ev.ts) : Date.now(), kind: String(ev.kind || "event"), from: ev.from ?? null, to: ev.to ?? null, status: ev.status ?? null, detail: String(ev.detail || "").slice(0, 120) }; items.push(e); if (items.length > maxCap) items.splice(0, items.length - maxCap); return e; },
      recordStateTransition(f, t, d) { return String(f || "IDLE") === String(t || "IDLE") ? null : this.record({ kind: "state_transition", from: String(f || "IDLE"), to: String(t || "IDLE"), detail: d || "" }); },
    };
  };
  const host = targetKernel || (win ? (win.__WMC_GEMINI_PICKER_IDENTITY__ = win.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  Object.assign(host, { version: ADDON_VERSION, MAX_SNAPSHOT_BYTES, MAX_LABEL_CHARS, DEFAULT_RING_CAPACITY });
  if (!host.createFlightRingBuffer) host.createFlightRingBuffer = mkFallbackRing;
  if (win) {
    win.__WMC_GEMINI_PICKER_IDENTITY__ = host;
    host.ensureSleepBridge?.(win);
    const rt = win.__WMC_GEMINI_RUNTIME__;
    if (rt && rt.__pickerAndIdentityVersion !== ADDON_VERSION) {
      const ring = rt._flightRingBuffer || host.createFlightRingBuffer(DEFAULT_RING_CAPACITY);
      rt._flightRingBuffer = ring;
      let lastState = typeof rt.getPageState === "function" ? rt.getPageState() : "IDLE";
      const syncState = (detail) => { if (typeof rt.getPageState === "function") { const cur = rt.getPageState(); if (cur !== lastState) { ring.recordStateTransition(lastState, cur, detail || ""); lastState = cur; } } };
      if (typeof rt.pollTurnStreamState === "function" && !rt._origPollTurnStreamState) {
        rt._origPollTurnStreamState = rt.pollTurnStreamState;
        rt.pollTurnStreamState = function (b) { const res = rt._origPollTurnStreamState(b); if (res?.pageState && res.pageState !== lastState) { ring.recordStateTransition(lastState, res.pageState, "pollTurnStreamState"); lastState = res.pageState; } return res; };
      }
      if (typeof rt.captureTurnBaseline === "function" && !rt._origCaptureTurnBaseline) {
        rt._origCaptureTurnBaseline = rt.captureTurnBaseline;
        rt.captureTurnBaseline = function () { const base = rt._origCaptureTurnBaseline(); syncState("captureTurnBaseline"); ring.record({ kind: "capture_baseline", status: lastState, detail: "u=" + String(base?.userCount || 0) + ",m=" + String(base?.modelCount || 0) }); return base; };
      }
      if (typeof rt.ensureThinkingLevelOnly === "function" && !rt._origEnsureThinkingLevelOnly) {
        rt._origEnsureThinkingLevelOnly = rt.ensureThinkingLevelOnly;
        rt.ensureThinkingLevelOnly = async function (targetLevel, opts) {
          host.ensureSleepBridge?.(win); syncState("pre_picker_sync");
          const docRef = typeof document !== "undefined" ? document : null;
          let pRes = null;
          try { pRes = await rt._origEnsureThinkingLevelOnly(targetLevel, opts || {}); } catch (e) { pRes = { verified: false, adapter: "gem_menu", statusCode: "UNVERIFIED_PICKER_UI", quotaDowngraded: false, pageState: typeof rt.getPageState === "function" ? rt.getPageState() : "IDLE", activeSummary: "", logMsg: String(e?.message || e) }; }
          if (pRes && (pRes.verified || pRes.statusCode === "EDITOR_BUSY" || pRes.statusCode === "QUOTA_DOWNGRADED" || pRes.quotaDowngraded === true)) { ring.record({ kind: "picker_sync", status: pRes.statusCode || (pRes.verified ? "VERIFIED" : "FAILED"), detail: "gem_menu:" + String(targetLevel || "") }); return Object.assign({ adapter: "gem_menu" }, pRes); }
          if (typeof host.runAlternatePickerSync !== "function") return pRes;
          const aRes = await host.runAlternatePickerSync(docRef, targetLevel, opts || {}, rt);
          ring.record({ kind: "picker_sync_fallback", status: aRes.statusCode, detail: String(aRes.adapter || "alternate") + ":" + String(targetLevel || "") });
          if (aRes.verified || aRes.quotaDowngraded || aRes.statusCode === "EDITOR_BUSY") return aRes;
          const uiSnapshot = aRes.uiSnapshot || host.serializeUiAnomalySnapshot?.(docRef, { reason: "unverified_picker_ui", pageState: pRes?.pageState || aRes.pageState || "IDLE" });
          return Object.assign({}, pRes, { adapter: aRes.adapter || "gem_menu+alternate", uiSnapshot, logMsg: (pRes?.logMsg ? pRes.logMsg + " | " : "") + (aRes.logMsg || "") });
        };
      }
      rt.recordFlightEvent = (ev) => ring.record(ev); rt.getFlightEvents = () => ring.snapshot(); rt.clearFlightEvents = () => ring.clear();
      if (typeof host.serializeUiAnomalySnapshot === "function") rt.serializeUiAnomalySnapshot = (opts) => host.serializeUiAnomalySnapshot(typeof document !== "undefined" ? document : null, Object.assign({ pageState: typeof rt.getPageState === "function" ? rt.getPageState() : "IDLE" }, opts || {}));
      if (typeof host.extractVerifiedAccountIdentity === "function") rt.extractVerifiedAccountIdentity = (u) => host.extractVerifiedAccountIdentity(typeof document !== "undefined" ? document : null, win, u || win.location?.href || "");
      if (typeof host.buildAccountScopedGeminiUrl === "function") rt.buildAccountScopedGeminiUrl = (t, id, fb) => host.buildAccountScopedGeminiUrl(t, id, fb);
      rt.__pickerAndIdentityVersion = ADDON_VERSION;
    }
  }
  return host;
};

function _collectPickerStageFunctions() {
  return [
    FlightEventRingBuffer.getMainWorldBootstrap(),
    GeminiAccountIdentity.getMainWorldBootstrap(),
    GeminiUiAnomalySerializer.getMainWorldBootstrap(),
    _installPickerSleepStage,
    ...GemMenuPopoverAdapter.getMainWorldBootstraps(),
    ...AlternatePickerAdapter.getMainWorldBootstraps(),
    _installPickerFacadeEntry,
  ];
}

function _buildSerializedPickerBootstrapSource() {
  const stages = _collectPickerStageFunctions();
  const calls = stages.map((fn) => "  k = (" + _NATIVE_FN_TO_STRING.call(fn) + ")(k);");
  return "function installMainWorldPickerAndIdentity() {\n  let k = (typeof window !== 'undefined' && window && window.__WMC_GEMINI_PICKER_IDENTITY__) || {};\n" + calls.join("\n") + "\n  return k;\n}";
}

Object.defineProperty(_installPickerFacadeEntry, "toString", {
  configurable: true,
  value: _buildSerializedPickerBootstrapSource,
});

/** Static bootstrapper and backward-compatible facade for MAIN-world picker adapters and identity. */
export class GeminiPickerAndIdentity {
  static VERSION = "1.0.1";
  static MAX_SNAPSHOT_BYTES = GeminiUiAnomalySerializer.MAX_SNAPSHOT_BYTES;
  static DEFAULT_RING_CAPACITY = FlightEventRingBuffer.DEFAULT_CAPACITY;

  /** Returns the self-contained MAIN-world bootstrap function with zero ES6 module closures. */
  static getMainWorldBootstrap() {
    return _installPickerFacadeEntry;
  }

  /** Returns the ordered array of native zero-closure MAIN-world stage bootstrap functions. */
  static getMainWorldBootstraps() {
    return _collectPickerStageFunctions();
  }

  /** Installs picker fallback adapters, flight ring buffer, snapshot, and identity in current context. */
  static installInCurrentContext() {
    let kernel =
      typeof globalThis.window !== "undefined" && globalThis.window
        ? (globalThis.window.__WMC_GEMINI_PICKER_IDENTITY__ =
            globalThis.window.__WMC_GEMINI_PICKER_IDENTITY__ || {})
        : {};
    for (const stageFn of _collectPickerStageFunctions()) {
      kernel = stageFn(kernel) || kernel;
    }
    return kernel;
  }
}

if (typeof globalThis.window !== "undefined" && globalThis.window) {
  GeminiPickerAndIdentity.installInCurrentContext();
}
