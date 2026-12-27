/** Self-contained Chrome MV3 MAIN-world Stage-1 state, sleep/rAF, and DOM geometry kernel. */

const _NATIVE_FN_TO_STRING = Function.prototype.toString;

const _installKernelCoreStage = function installMainWorldKernelCoreStage(targetRt) {
  const RUNTIME_VERSION = "1.5.0";
  const END = String.fromCharCode(36), LBR = String.fromCharCode(91), RBR = String.fromCharCode(93);
  const ESC_RE = new RegExp(LBR + ".*+?^" + END + "{}()|\\" + LBR + "\\" + RBR + "\\\\" + RBR, "g");
  const TELEMETRY_RE = /(?:(?:^|\n)\s*(?:\uD83D\uDCCA\s*)?Context\s+Telemetry\s*\||\bContext\s+Telemetry\s*\|\s*Turn\s*:)/i;
  const PAGE_STATES = Object.freeze({
    IDLE: "IDLE", UPLOADING: "UPLOADING", SUBMITTED_PRE_MOUNT: "SUBMITTED_PRE_MOUNT", THINKING: "THINKING",
    STREAMING: "STREAMING", COMPLETE: "COMPLETE", ERROR_QUOTA: "ERROR_QUOTA", ERROR_STREAM: "ERROR_STREAM",
  });
  const PICKER_STATUS = Object.freeze({
    VERIFIED: "VERIFIED", QUOTA_DOWNGRADED: "QUOTA_DOWNGRADED",
    UNVERIFIED_PICKER_UI: "UNVERIFIED_PICKER_UI", EDITOR_BUSY: "EDITOR_BUSY",
  });
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const bindHostCallable = (fn, receiver) => {
    if (typeof fn !== "function") return null;
    const recv = receiver && (typeof receiver === "object" || typeof receiver === "function") ? receiver : globalThis;
    return (...args) => Reflect.apply(fn, recv, args);
  };
  const uidMap = rt._nodeUidWeakMap || (typeof WeakMap === "function" ? new WeakMap() : null);
  const mon = rt.stateMonitor || {
    currentState: PAGE_STATES.IDLE, lastUpdatedAt: 0, activeSubmissionBaseline: null, _activeBaseline: null,
    charVelocityWindowMs: 2500, staleStreamAutoHealMs: 6000, transitions: [],
  };
  const nowTs = () => (typeof mon.nowFn === "function" ? mon.nowFn() : Date.now());
  const setBase = (v) => Object.assign(mon, { activeSubmissionBaseline: v || null, _activeBaseline: v || null });
  const resetVel = () => Object.assign(mon, { _velKey: "", _velVis: null, _velTh: null, _velZeroAt: null, _velAdvAt: null });
  if (mon._velVis === undefined) resetVel();

  mon.recordTransition = function recordTransition(nextState) {
    const now = nowTs();
    this.lastUpdatedAt = now;
    if (nextState !== this.currentState) {
      this.transitions.push({ from: this.currentState, to: nextState, ts: now });
      this.currentState = nextState;
      if (this.transitions.length > 32) this.transitions.splice(0, this.transitions.length - 32);
    }
    if (nextState === PAGE_STATES.COMPLETE || nextState === PAGE_STATES.ERROR_QUOTA || nextState === PAGE_STATES.ERROR_STREAM) setBase(null);
    return this.currentState;
  };
  mon.markSubmissionStarted = function markSubmissionStarted(baseline) {
    setBase(baseline && typeof baseline === "object" ? Object.assign({}, baseline) : {});
    resetVel();
    return this.recordTransition(PAGE_STATES.SUBMITTED_PRE_MOUNT);
  };
  mon.clearActiveSubmission = function clearActiveSubmission() {
    setBase(null); resetVel();
    if (this.currentState === PAGE_STATES.SUBMITTED_PRE_MOUNT) this.recordTransition(PAGE_STATES.IDLE);
  };
  mon.evalVelocityAndAutoHeal = function evalVelocityAndAutoHeal(sig = {}) {
    const now = nowTs(), latched = this.activeSubmissionBaseline || this._activeBaseline || null;
    const vis = Math.max(0, Number(sig.vis) || 0), th = Math.max(0, Number(sig.th) || 0);
    setBase(latched);
    if (sig.turnKey && this._velKey && sig.turnKey !== this._velKey) resetVel();
    if (sig.turnKey) this._velKey = sig.turnKey;
    if (vis === 0 && th === 0 && !sig.hasNewModel && !sig.stopVis && !sig.thinkAct) this._velAdvAt = null;
    if (this._velVis === null || this._velTh === null) {
      Object.assign(this, { _velVis: vis, _velTh: th, _velZeroAt: now });
      if ((sig.prior === PAGE_STATES.THINKING || sig.prior === PAGE_STATES.STREAMING || (sig.prior === PAGE_STATES.SUBMITTED_PRE_MOUNT && sig.hasNewModel && (sig.stopVis || sig.thinkAct))) && (vis > 0 || th > 0)) this._velAdvAt = now;
    } else if (vis !== this._velVis || th !== this._velTh) {
      if (vis > this._velVis || th > this._velTh) this._velAdvAt = now; else if (vis === 0 && th === 0) this._velAdvAt = null;
      Object.assign(this, { _velVis: vis, _velTh: th, _velZeroAt: now });
    } else if (this._velZeroAt === null) this._velZeroAt = now;
    const velWin = Math.max(0, Number(this.charVelocityWindowMs) ?? 2500), healWin = Math.max(0, Number(this.staleStreamAutoHealMs) ?? 6000);
    let velActive = Boolean(!sig.hasErr && velWin > 0 && this._velAdvAt !== null && (vis > 0 || th > 0) && now - this._velAdvAt < velWin);
    const zeroDeltaMs = this._velZeroAt !== null ? Math.max(0, now - this._velZeroAt) : 0;
    const explicitAbort = Boolean(sig.stoppedBannerDetected || sig.abortBannerDetected || sig.explicitStopBanner);
    const hasDoneMarker = Boolean(sig.hasBottomActionBar || sig.hasActionBar || sig.hasTelemetryFooter || sig.hasTurnTelemetry || sig.hasTelemetry || TELEMETRY_RE.test(String(sig.cleanTurnText || sig.turnText || "")));
    const phantomStop = Boolean(sig.stopVis && !sig.wedgedStopDetected && hasDoneMarker && !sig.thinkAct && !sig.uploadAct && !sig.replayAct && zeroDeltaMs >= Math.max(6000, healWin));
    const healed = Boolean((!sig.stopVis || explicitAbort || phantomStop) && !sig.thinkAct && !sig.uploadAct && !sig.replayAct && (vis > 0 || sig.hasNewModel || phantomStop || (sig.stopVis && explicitAbort)) && zeroDeltaMs >= healWin && (latched || velActive || phantomStop || sig.prior === PAGE_STATES.STREAMING || sig.prior === PAGE_STATES.SUBMITTED_PRE_MOUNT));
    if (healed) { setBase(null); this._velAdvAt = null; velActive = false; }
    return { velActive, healed, phantomStopCleared: Boolean(healed && phantomStop) };
  };

  const ensureNodeTurnUid = (node, prefix = "t") => {
    if (!node || typeof node !== "object") return "";
    const existing = typeof node.getAttribute === "function" ? node.getAttribute("data-wmc-turn-uid") : "";
    if (existing) return String(existing);
    if (uidMap?.has(node)) return uidMap.get(node);
    if (typeof node.__wmcTurnUid === "string" && node.__wmcTurnUid) return node.__wmcTurnUid;
    const seq = Number(win?.__WMC_TURN_UID_SEQ__ || rt._uidSeq) || 1;
    if (win) win.__WMC_TURN_UID_SEQ__ = seq + 1; else rt._uidSeq = seq + 1;
    const uid = String(prefix || "t") + "-" + String(seq);
    try { node.setAttribute?.("data-wmc-turn-uid", uid); } catch (_) {}
    if (uidMap) { try { uidMap.set(node, uid); } catch (_) {} } else { try { node.__wmcTurnUid = uid; } catch (_) {} }
    return uid;
  };
  const extractNodeMessageId = (node) => {
    if (!node || typeof node !== "object") return "";
    for (const a of ["data-message-id", "data-turn-id", "data-response-id", "data-query-id", "id"]) {
      const v = String(node.getAttribute?.(a) || "").trim(); if (v) return v;
    }
    try {
      const sub = node.querySelector?.("\x5bdata-message-id\x5d, \x5bdata-turn-id\x5d, \x5bdata-response-id\x5d");
      for (const a of ["data-message-id", "data-turn-id", "data-response-id"]) { const v = String(sub?.getAttribute?.(a) || "").trim(); if (v) return v; }
    } catch (_) {}
    return "";
  };
  const isReplaySendFlagActive = () => Boolean(win?.__WMC_GEMX_REPLAYING_SEND__ || (typeof document !== "undefined" && document?.documentElement?.getAttribute?.("data-wmc-gemx-replaying-send") === "1"));
  const setReplaySendFlag = (active) => {
    if (win) win.__WMC_GEMX_REPLAYING_SEND__ = Boolean(active);
    const rootEl = typeof document !== "undefined" ? document?.documentElement : null;
    if (rootEl) { if (active) rootEl.setAttribute?.("data-wmc-gemx-replaying-send", "1"); else rootEl.removeAttribute?.("data-wmc-gemx-replaying-send"); }
  };

  Object.defineProperty(rt, "_activeBaseline", { configurable: true, get: () => mon.activeSubmissionBaseline || mon._activeBaseline || null, set: (v) => setBase(v) });
  return Object.assign(rt, {
    version: RUNTIME_VERSION, PAGE_STATES, PICKER_STATUS, stateMonitor: mon, _nodeUidWeakMap: uidMap, bindHostCallable,
    ensureNodeTurnUid, extractNodeMessageId, escapeRegExp: (s) => String(s || "").replace(ESC_RE, (m) => "\\" + m),
    isReplaySendFlagActive, setReplaySendFlag,
  });
};

const _installKernelDomStage = function installMainWorldKernelDomStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const GEMX_ANCESTOR_SEL = "#wmc-gemx-root, \x5bdata-gemx-injected\x5d";
  const CHILD_RECT_SEL =
    'gem-menu-item-content, .label-container, .label, .sublabel, .picker-primary-text, .picker-secondary-text, mat-icon, button, \x5brole="button"\x5d, span, div';
  const ICON_ONLY_TAGS = new Set(["MAT-ICON", "GEM-ICON", "SVG", "SCRIPT", "STYLE"]);
  const bindHost = (fn, recv) => (typeof fn === "function" ? (...a) => Reflect.apply(fn, recv && (typeof recv === "object" || typeof recv === "function") ? recv : globalThis, a) : null);

  const isHiddenFlag = (n) => Boolean(!n || n.hidden || n.visible === false || n.getAttribute?.("aria-hidden") === "true");
  const isZeroRectWrapper = (el) => {
    const tag = String(el?.tagName || "").toUpperCase();
    if (el?.displayContents || (tag.includes("-") && !ICON_ONLY_TAGS.has(tag))) return true;
    const cls = String((el?.getAttribute && el.getAttribute("class")) || el?.className || "");
    return /\b(?:side-nav-menu-button|with-pill-ui|mode-picker-in-header)\b/i.test(cls);
  };
  const isGemxInjectedElement = (el) => Boolean(el && (el.id === "wmc-gemx-root" || el.getAttribute?.("data-gemx-injected") || el.closest?.(GEMX_ANCESTOR_SEL)));
  const getEffectiveRect = (el) => {
    if (isHiddenFlag(el) || typeof el.getBoundingClientRect !== "function") return null;
    const gcs = bindHost(win?.getComputedStyle, win);
    const st = gcs ? gcs(el) : null;
    if (st && (st.display === "none" || st.visibility === "hidden" || st.opacity === "0")) return null;
    const r = el.getBoundingClientRect();
    if (r && r.width > 0 && r.height > 0) return r;
    for (const ch of Array.from(el.querySelectorAll?.(CHILD_RECT_SEL) || [])) {
      if (isHiddenFlag(ch) || typeof ch?.getBoundingClientRect !== "function") continue;
      const cs = gcs ? gcs(ch) : null;
      if (cs && (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0")) continue;
      const cr = ch.getBoundingClientRect();
      if (cr && cr.width > 0 && cr.height > 0) return cr;
    }
    if (isZeroRectWrapper(el) && el.children?.length) {
      for (const ch of Array.from(el.children)) {
        const cr = getEffectiveRect(ch);
        if (cr) return cr;
      }
    }
    return null;
  };
  const isVisibleRect = (el) => Boolean(getEffectiveRect(el));
  const getCleanElementLabel = (el) => {
    if (!el) return "";
    const clone = typeof el.cloneNode === "function" ? el.cloneNode(true) : el;
    if (clone !== el && typeof clone.querySelectorAll === "function") {
      clone.querySelectorAll("mat-icon, .material-icons, .google-symbols, svg, script, style").forEach((ic) => ic.remove?.());
      clone.querySelectorAll("*").forEach((c) => { c.insertAdjacentText?.("beforebegin", " "); c.insertAdjacentText?.("afterend", " "); });
    }
    const text = String(clone.textContent || "").replace(/\s+/g, " ").trim();
    const aria = String(el.getAttribute?.("aria-label") || "").replace(/\s+/g, " ").trim();
    const title = String(el.getAttribute?.("mattooltip") || el.getAttribute?.("title") || "").replace(/\s+/g, " ").trim();
    const parts = [];
    for (const p of [text, aria, title]) {
      if (p && !parts.some((ex) => ex.toLowerCase().includes(p.toLowerCase()))) parts.push(p);
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
  };
  const dispatchRealCoordinateClick = (targetEl) => {
    if (!targetEl) return;
    const rect = getEffectiveRect(targetEl) || targetEl.getBoundingClientRect?.();
    const clientX = rect && rect.width > 0 ? Math.round(rect.left + Math.min(24, rect.width / 2)) : 16;
    const clientY = rect && rect.height > 0 ? Math.round(rect.top + rect.height / 2) : 16;
    const mInit = { bubbles: true, cancelable: true, composed: true, view: win, clientX, clientY, screenX: clientX, screenY: clientY, button: 0, buttons: 1 };
    const pInit = Object.assign({}, mInit, { pointerId: 1, pointerType: "mouse", isPrimary: true });
    if (typeof PointerEvent === "function") { targetEl.dispatchEvent?.(new PointerEvent("pointerover", pInit)); targetEl.dispatchEvent?.(new PointerEvent("pointerdown", pInit)); }
    if (typeof MouseEvent === "function") { targetEl.dispatchEvent?.(new MouseEvent("mouseover", mInit)); targetEl.dispatchEvent?.(new MouseEvent("mousedown", mInit)); }
    if (typeof PointerEvent === "function") targetEl.dispatchEvent?.(new PointerEvent("pointerup", Object.assign({}, pInit, { buttons: 0 })));
    if (typeof MouseEvent === "function") targetEl.dispatchEvent?.(new MouseEvent("mouseup", Object.assign({}, mInit, { buttons: 0 })));
    targetEl.click?.();
  };
  const docRef = () => (typeof document !== "undefined" ? document : win?.document || null);
  const getPromptEditor = () => docRef()?.querySelector?.('rich-textarea div.ql-editor\x5bcontenteditable="true"\x5d') || docRef()?.querySelector?.('div.ql-editor\x5bcontenteditable="true"\x5d') || docRef()?.querySelector?.('\x5brole="textbox"\x5d\x5bcontenteditable="true"\x5d') || null;
  const getEditorPlainText = (ed) => { const el = ed || getPromptEditor(); return el ? String(typeof el.innerText === "string" ? el.innerText : el.textContent || "").replace(/[\u200b\u00a0]/g, " ").trim() : ""; };
  const getQuillInstance = (ed) => {
    if (!ed) return null;
    if (ed.__quill && typeof ed.__quill.setText === "function") return ed.__quill;
    if (typeof win?.Quill?.find === "function") { try { const q = win.Quill.find(ed); if (q && typeof q.setText === "function") return q; } catch (_) {} }
    return null;
  };
  const getSendButton = () => docRef()?.querySelector?.("button.send-button") || docRef()?.querySelector?.('button\x5baria-label*="Send message"\x5d') || docRef()?.querySelector?.('button\x5baria-label*="Send"\x5d') || docRef()?.querySelector?.('button\x5bmattooltip*="Send"\x5d') || null;
  const isSendButtonEnabled = (btn) => Boolean(btn && !btn.disabled && btn.getAttribute?.("aria-disabled") !== "true" && isVisibleRect(btn));
  const getInputContainerRoot = () => docRef()?.querySelector?.("input-container, .input-area-container, .input-area, rich-textarea") || docRef()?.body || null;
  const getUserQueryElements = () => {
    const raw = Array.from(docRef()?.querySelectorAll?.('user-query, .user-query-container, \x5bdata-test-id*="user-query" i\x5d') || []);
    const top = raw.filter((el) => !raw.some((o) => o !== el && o.contains?.(el)));
    for (const el of top) rt.ensureNodeTurnUid?.(el, "u");
    return top;
  };
  const getModelResponses = () => {
    const pri = Array.from(docRef()?.querySelectorAll?.("model-response") || []);
    const chosen = pri.length > 0 ? pri : Array.from(docRef()?.querySelectorAll?.("message-content") || []);
    const top = chosen.filter((el) => !chosen.some((o) => o !== el && o.contains?.(el)));
    for (const el of top) rt.ensureNodeTurnUid?.(el, "m");
    return top;
  };

  return Object.assign(rt, {
    isGemxInjectedElement, getEffectiveRect, isVisibleRect, getCleanElementLabel, dispatchRealCoordinateClick,
    getPromptEditor, getEditorPlainText, getQuillInstance, getSendButton, isSendButtonEnabled,
    getInputContainerRoot, getUserQueryElements, getModelResponses,
  });
};

const _installKernelSleepAndRafStage = function installMainWorldSleepBridge(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = (targetRt && typeof targetRt === "object" ? targetRt : null) || (win ? win.__WMC_GEMINI_RUNTIME__ : null);
  let st = win ? win.__WMC_HIDDEN_SLEEP_STATE__ : null;
  if (st?.disarmed) {
    if (rt && typeof rt === "object") {
      Object.assign(rt, { _sleep: st.bridgeSleep, sleep: st.bridgeSleep, isSleepBridgeActive: st.needsWakeBridge, teardownSleepBridge: st.disarm });
    }
    return rt ? rt.version || "1.5.0" : "1.5.0";
  }
  if (rt?.__hiddenSleepPatchedV3VisRaf && st?.__v3visRaf && st?.bridgedRaf && win?.requestAnimationFrame === st.bridgedRaf && typeof rt._sleep === "function") {
    return rt.version || "1.5.0";
  }
  const bindHost = (fn, recv) => (typeof fn === "function" ? (...a) => Reflect.apply(fn, recv && (typeof recv === "object" || typeof recv === "function") ? recv : globalThis, a) : null);
  const nativeSet = bindHost(win?.setTimeout, win) || bindHost(globalThis?.setTimeout, globalThis);
  const nativeClr = bindHost(win?.clearTimeout, win) || bindHost(globalThis?.clearTimeout, globalThis);
  if (!st || !st.__v3visRaf) {
    const pending = st?.pending instanceof Map ? st.pending : new Map();
    const activeRafs = st?.activeRafs instanceof Set ? st.activeRafs : new Set();
    let seq = 0, rafSeq = 100000;
    const getDoc = () => (typeof document !== "undefined" ? document : win?.document || null);
    const getEvt = () => win?.CustomEvent || (typeof CustomEvent === "function" ? CustomEvent : null);
    const isDocHidden = (d) => Boolean(d && (d.hidden === true || d.visibilityState === "hidden"));
    const isForced = (d) => Boolean(d?.documentElement?.getAttribute?.("data-wmc-gemx-force-sleep-bridge") === "1" || win?.__WMC_GEMX_FORCE_SLEEP_BRIDGE__ === true);
    const isUnfocused = (d) => Boolean(d && typeof d.hasFocus === "function" && d.hasFocus() === false);
    const stateObj = { disarmed: false, pending, activeRafs };
    const needsWakeBridge = () => {
      if (stateObj.disarmed) return false;
      const d = getDoc();
      return Boolean(d && (isDocHidden(d) || isForced(d) || isUnfocused(d)));
    };
    const needsRafBridge = () => !stateObj.disarmed && isDocHidden(getDoc());
    const hasBridgeAttr = (d) => Boolean(d?.documentElement?.getAttribute?.("data-wmc-gemx-sleep-bridge") === "1" && typeof getEvt() === "function");
    const canBridge = (ms) => Boolean(needsWakeBridge() && Number(ms) >= 5 && hasBridgeAttr(getDoc()));
    const canBridgeRaf = () => Boolean(needsRafBridge() && hasBridgeAttr(getDoc()));
    const rawWinRaf = win && win.requestAnimationFrame !== st?.bridgedRaf ? win.requestAnimationFrame : null;
    const rawWinCaf = win && win.cancelAnimationFrame !== st?.bridgedCaf ? win.cancelAnimationFrame : null;
    const rawOrigRaf = st?.rawOrigRaf || st?.origRaf || rawWinRaf || null;
    const rawOrigCaf = st?.rawOrigCaf || st?.origCaf || rawWinCaf || null;
    const origRaf = bindHost(rawOrigRaf, win);
    const origCaf = bindHost(rawOrigCaf, win);
    const disarm = () => {
      if (stateObj.disarmed) return;
      stateObj.disarmed = true;
      if (win && typeof win.removeEventListener === "function" && stateObj.onSleepDone) {
        win.removeEventListener("wmc:gemx-sleep-done", stateObj.onSleepDone);
      }
      if (win) {
        win.__WMC_SLEEP_DONE_LISTENER__ = false;
        win.__WMC_RAF_UNTHROTTLED__ = false;
        if (win.requestAnimationFrame === stateObj.bridgedRaf) {
          if (rawOrigRaf) win.requestAnimationFrame = rawOrigRaf; else delete win.requestAnimationFrame;
        }
        if (win.cancelAnimationFrame === stateObj.bridgedCaf) {
          if (rawOrigCaf) win.cancelAnimationFrame = rawOrigCaf; else delete win.cancelAnimationFrame;
        }
      }
      for (const [k, item] of Array.from(pending.entries())) {
        pending.delete(k);
        if (typeof nativeClr === "function") nativeClr(item.fb);
        const rem = Math.max(0, (item.dueAt || 0) - Date.now());
        if (nativeSet) nativeSet(item.cb, rem); else item.cb();
      }
    };
    const onSleepDone = (ev) => {
      let det = ev?.detail && typeof ev.detail === "object" ? ev.detail : null;
      if (!det && typeof ev?.detail === "string") { try { det = JSON.parse(ev.detail); } catch (_) {} }
      const key = (det && det.reqId) || getDoc()?.documentElement?.getAttribute?.("data-wmc-sleep-done") || "";
      const entry = key ? pending.get(key) : null;
      if (entry) { pending.delete(entry.id || key); if (typeof nativeClr === "function") nativeClr(entry.fb); entry.cb(); }
      if (det && (det.contextInvalidated === true || det.teardown === true)) disarm();
    };
    if (win && typeof win.addEventListener === "function") {
      if (st?.onSleepDone && typeof win.removeEventListener === "function") win.removeEventListener("wmc:gemx-sleep-done", st.onSleepDone);
      if (!win.__WMC_SLEEP_DONE_LISTENER__ || st?.onSleepDone) {
        win.__WMC_SLEEP_DONE_LISTENER__ = true;
        win.addEventListener("wmc:gemx-sleep-done", onSleepDone);
      }
    }
    const bridgeSleep = (ms) => {
      const delay = Math.max(0, Number(ms) || 0);
      if (stateObj.disarmed || !canBridge(delay)) return nativeSet ? new Promise((r) => nativeSet(r, delay)) : Promise.resolve();
      return new Promise((onDone) => {
        const d = getDoc(), Evt = getEvt(), reqId = "slp-" + (++seq) + "-" + Date.now(), payload = JSON.stringify({ reqId, ms: delay });
        const fb = nativeSet ? nativeSet(() => pending.delete(reqId) && onDone(), delay + 5000) : null;
        pending.set(reqId, { id: reqId, cb: onDone, fb, dueAt: Date.now() + delay });
        d?.documentElement?.setAttribute?.("data-wmc-sleep-req", payload);
        (typeof d?.dispatchEvent === "function" ? d : win)?.dispatchEvent?.(new Evt("wmc:gemx-sleep-req", { bubbles: true, detail: payload }));
      });
    };
    const nowTs = () => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());
    const bridgedRaf = (cb) => {
      if (typeof cb !== "function") return 0;
      if (!needsRafBridge()) return origRaf ? origRaf(cb) : (nativeSet ? nativeSet(() => cb(nowTs()), 16) : 0);
      const id = ++rafSeq, fire = () => activeRafs.delete(id) && cb(nowTs());
      activeRafs.add(id);
      if (canBridgeRaf()) bridgeSleep(5).then(fire); else if (nativeSet) nativeSet(fire, 0);
      return id;
    };
    const bridgedCaf = (id) => { if (!activeRafs.delete(id) && origCaf) origCaf(id); };
    st = Object.assign(stateObj, {
      bridgeSleep, origRaf, origCaf, rawOrigRaf, rawOrigCaf, bridgedRaf, bridgedCaf,
      needsWakeBridge, needsRafBridge, disarm, onSleepDone,
      __v2dr5ms: true, __v2cr5ms: true, __v2focus5ms: true, __v3visRaf: true,
    });
    if (win) { win.__WMC_HIDDEN_SLEEP_STATE__ = st; win.__WMC_SLEEP_BRIDGE_FN__ = bridgeSleep; }
  }
  if (win && !st.disarmed && st.bridgedRaf && win.requestAnimationFrame !== st.bridgedRaf) {
    win.requestAnimationFrame = st.bridgedRaf;
    win.cancelAnimationFrame = st.bridgedCaf;
    win.__WMC_RAF_UNTHROTTLED__ = true;
  }
  if (rt && typeof rt === "object") {
    Object.assign(rt, {
      _sleep: st.bridgeSleep, sleep: st.bridgeSleep, isSleepBridgeActive: st.needsWakeBridge, teardownSleepBridge: st.disarm,
      __hiddenSleepPatchedV2C1: true, __hiddenSleepPatchedV2DR: true, __hiddenSleepPatchedV2CR: true, __hiddenSleepPatchedV2Focus: true, __hiddenSleepPatchedV3VisRaf: true,
    });
  }
  return rt ? rt.version || "1.5.0" : "1.5.0";
};

function _collectKernelStageFunctions() {
  return [_installKernelCoreStage, _installKernelDomStage, _installKernelSleepAndRafStage];
}

function _buildSerializedKernelBootstrapSource() {
  const calls = _collectKernelStageFunctions().map((fn) => "  (" + _NATIVE_FN_TO_STRING.call(fn) + ")(rt);");
  return "function installMainWorldGeminiKernel() {\n  const rt = (typeof window !== 'undefined' && window) ? (window.__WMC_GEMINI_RUNTIME__ = window.__WMC_GEMINI_RUNTIME__ || {}) : {};\n" + calls.join("\n") + "\n  return rt.version || '1.5.0';\n}";
}

Object.defineProperty(_installKernelCoreStage, "toString", {
  configurable: true,
  value: _buildSerializedKernelBootstrapSource,
});

/** Encapsulates Stage-1 MAIN-world state, velocity/auto-heal, CustomEvent sleep/rAF, and DOM helpers. */
export class GeminiMainWorldKernel {
  static VERSION = "1.5.0";
  static PAGE_STATES = Object.freeze({
    IDLE: "IDLE",
    UPLOADING: "UPLOADING",
    SUBMITTED_PRE_MOUNT: "SUBMITTED_PRE_MOUNT",
    THINKING: "THINKING",
    STREAMING: "STREAMING",
    COMPLETE: "COMPLETE",
    ERROR_QUOTA: "ERROR_QUOTA",
    ERROR_STREAM: "ERROR_STREAM",
  });
  static PICKER_STATUS = Object.freeze({
    VERIFIED: "VERIFIED",
    QUOTA_DOWNGRADED: "QUOTA_DOWNGRADED",
    UNVERIFIED_PICKER_UI: "UNVERIFIED_PICKER_UI",
    EDITOR_BUSY: "EDITOR_BUSY",
  });

  /** Returns the self-contained Stage-1 MAIN-world bootstrap function with zero ES6 closures. */
  static getMainWorldBootstrap() {
    return _installKernelCoreStage;
  }

  /** Returns the ordered array of native Stage-1 MAIN-world bootstrap functions. */
  static getMainWorldBootstraps() {
    return _collectKernelStageFunctions();
  }

  /** Returns the self-contained MAIN-world hidden-tab CustomEvent sleep and rAF bridge bootstrap. */
  static getMainWorldSleepBootstrap() {
    return _installKernelSleepAndRafStage;
  }

  /** Installs all Stage-1 MAIN-world kernel primitives in the current context and returns version. */
  static installInCurrentContext(targetRt = null) {
    const rt =
      targetRt ||
      (typeof globalThis.window !== "undefined" && globalThis.window
        ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {})
        : {});
    for (const stageFn of _collectKernelStageFunctions()) {
      stageFn(rt);
    }
    return rt.version || GeminiMainWorldKernel.VERSION;
  }
}
