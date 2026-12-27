/** Self-contained Chrome MV3 MAIN-world Stage-4 stream, baseline, stop-glyph, and zombie-recovery runtime. */

const _NATIVE_FN_TO_STRING = Function.prototype.toString;

function _installStopAndThinkingStage(targetRt) {
  const STOP_GLYPHS = new Set(["stop", "stop_circle"]);
  const THOUGHT_DONE_RE = /\b(?:thought\s+for\s+\d+(?:\.\d+)?\s*(?:s|sec|secs|second|seconds|m|min|mins|minute|minutes)|thinking\s+complete|finished\s+thinking)\b/i;
  const ACTION_SEL = 'message-actions button, button\x5baria-label*="Copy" i\x5d, button\x5baria-label*="Good response" i\x5d, button\x5baria-label*="Bad response" i\x5d, button\x5baria-label*="More" i\x5d, button\x5baria-label*="Regenerate" i\x5d, button\x5baria-label*="Redo" i\x5d, \x5bdata-test-id*="regenerate" i\x5d, \x5bdata-test-id*="redo" i\x5d';
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const bindHostCallable = (fn, receiver) => (typeof fn === "function" ? (...a) => Reflect.apply(fn, receiver && (typeof receiver === "object" || typeof receiver === "function") ? receiver : globalThis, a) : null);
  const sleepMs = (ms) => { const d = Math.max(0, Number(ms) || 0), f = typeof rt.sleep === "function" ? null : (bindHostCallable(win?.setTimeout, win) || bindHostCallable(globalThis?.setTimeout, globalThis)); return typeof rt.sleep === "function" ? rt.sleep(d) : (f ? new Promise((r) => f(r, d)) : Promise.resolve()); };
  const stallMap = rt._thoughtStallWeakMap || (typeof WeakMap === "function" ? new WeakMap() : null);
  const docOf = (d) => d || (typeof document !== "undefined" ? document : win?.document || null);
  const nowTs = () => (typeof rt.stateMonitor?.nowFn === "function" ? rt.stateMonitor.nowFn() : Date.now());
  const isInj = (el) => (typeof rt.isGemxInjectedElement === "function" ? rt.isGemxInjectedElement(el) : Boolean(el?.id === "wmc-gemx-root" || el?.getAttribute?.("data-gemx-injected") || el?.closest?.("#wmc-gemx-root, \x5bdata-gemx-injected\x5d")));
  const isVis = (el) => (typeof rt.isVisibleRect === "function" ? rt.isVisibleRect(el) : Boolean(el && !el.hidden && (!el.getBoundingClientRect || el.getBoundingClientRect().width > 0)));
  const hasStopGlyph = (btn) => {
    for (const g of Array.from(btn?.querySelectorAll?.("mat-icon, google-symbols, lumi-symbols, .google-symbols, .lumi-symbols, .material-icons, svg, \x5bfonticon\x5d, \x5bdata-mat-icon-name\x5d") || [])) {
      if (!g || isInj(g)) continue;
      const cands = [g.getAttribute?.("fonticon"), g.getAttribute?.("data-mat-icon-name"), g.getAttribute?.("data-icon"), g.getAttribute?.("aria-label"), String(g.textContent || "").replace(/\s+/g, "")].map((x) => String(x || "").trim().toLowerCase());
      if (cands.some((c) => STOP_GLYPHS.has(c)) && (isVis(g) || isVis(btn))) return true;
    }
    return false;
  };
  const getVisibleStopButton = () => {
    const d = docOf(null); if (!d) return null;
    for (const sel of ['button\x5baria-label*="Stop response"\x5d', 'button\x5baria-label*="Stop generating"\x5d', 'button\x5baria-label*="Stop"\x5d', "button.stop-button", '\x5bdata-test-id="stop-button"\x5d']) { const btn = d.querySelector?.(sel); if (btn && !isInj(btn) && isVis(btn)) return btn; }
    for (const btn of Array.from(d.querySelectorAll?.('button\x5baria-label*="Stop"\x5d') || [])) {
      const cls = String(btn?.getAttribute?.("class") || btn?.className || "");
      if (btn && !isInj(btn) && isVis(btn) && (/\bstop\b/i.test(String(btn.getAttribute?.("aria-label") || "")) || String(btn.getAttribute?.("data-test-id") || "").toLowerCase() === "stop-button" || cls.split(/\s+/).includes("stop-button"))) return btn;
    }
    for (const root of Array.from(d.querySelectorAll?.("input-container, .input-area-container, .input-area, rich-textarea") || []).filter((e) => e && e.tagName !== "BUTTON" && !isInj(e))) {
      for (const btn of Array.from(root.querySelectorAll?.('button, \x5brole="button"\x5d') || [])) if (btn && !btn.disabled && btn.getAttribute?.("aria-disabled") !== "true" && !isInj(btn) && isVis(btn) && hasStopGlyph(btn)) return btn;
    }
    return null;
  };
  const isStopButtonVisible = () => Boolean(getVisibleStopButton());
  const hasBottomActionBar = (turnEl) => {
    const scope = turnEl?.tagName === "MESSAGE-CONTENT" && (turnEl.parentElement || turnEl.parent) ? (turnEl.parentElement || turnEl.parent) : turnEl;
    for (const b of Array.from(scope?.querySelectorAll?.(ACTION_SEL) || [])) if (!isInj(b) && b.hidden !== true && !b.hasAttribute?.("hidden") && b.getAttribute?.("aria-hidden") !== "true" && !b.closest?.("pre, code-block, .code-block-decoration, executable-code, code-execution") && isVis(b)) return true;
    return false;
  };
  const getThoughtCharsForTurn = (turnEl) => {
    const raw = Array.from((turnEl || docOf(null))?.querySelectorAll?.("model-thoughts, .thoughts-container, \x5bdata-test-id*='thought' i\x5d") || []);
    return raw.filter((el) => !raw.some((o) => o !== el && o.contains?.(el))).reduce((sum, el) => sum + String(el.textContent || "").trim().length, 0);
  };
  const isPreMountThinkingVisible = () => Array.from(docOf(null)?.querySelectorAll?.("chat-window-content mat-progress-spinner, chat-window-content mat-spinner, chat-window-content \x5brole='progressbar'\x5d, .response-container mat-progress-spinner, .thinking-indicator, \x5bdata-test-id*='thinking-indicator' i\x5d") || []).some((el) => !isInj(el) && !el.closest?.("input-container, .input-area, rich-textarea, model-response, user-query") && isVis(el));
  const inspectTurnThinkingState = (turnEl, opts = {}) => {
    if (!turnEl?.querySelectorAll) return { present: false, thinkingActive: false, completedDuration: false, headerLabel: "", thoughtChars: 0, hasSpinner: false, ariaBusy: false, stalledMs: 0 };
    const ariaBusy = Boolean(turnEl.getAttribute?.("aria-busy") === "true" || Array.from(turnEl.querySelectorAll('\x5baria-busy="true"\x5d')).some((n) => !isInj(n) && !n.closest?.("pre, code, code-block")));
    const hasSpinner = Array.from(turnEl.querySelectorAll("mat-progress-spinner, mat-spinner, mat-progress-bar, \x5brole='progressbar'\x5d, .thinking-spinner, .loading-spinner")).some((s) => !isInj(s) && !s.closest?.("pre, code, code-block") && isVis(s));
    const rawTh = Array.from(turnEl.querySelectorAll("model-thoughts, .thoughts-container, \x5bdata-test-id*='thought' i\x5d")), topTh = rawTh.filter((el) => !rawTh.some((o) => o !== el && o.contains?.(el)));
    let thoughtChars = 0, headerLabel = "";
    for (const c of topTh) {
      thoughtChars += String(c.textContent || "").trim().length;
      if (!headerLabel) { const hdr = c.querySelector?.('.thoughts-header, button, summary, \x5brole="button"\x5d'); headerLabel = hdr ? String(hdr.textContent || "").replace(/\s+/g, " ").trim() : (String(c.textContent || "").split("\n").map((l) => l.trim()).find(Boolean) || "").slice(0, 120); }
    }
    const present = topTh.length > 0, completedDuration = THOUGHT_DONE_RE.test(headerLabel) || (present && THOUGHT_DONE_RE.test(String(topTh[0].textContent || "").slice(0, 160)));
    const actionBar = opts?.hasBottomActionBar !== undefined ? Boolean(opts.hasBottomActionBar) : hasBottomActionBar(turnEl);
    const cleanVis = typeof opts?.cleanText === "string" ? opts.cleanText : (opts?.visibleChars !== undefined ? "" : rt.extractCleanFullTurnText?.(turnEl) || "");
    const visibleChars = Math.max(0, opts?.visibleChars !== undefined ? Number(opts.visibleChars) || 0 : cleanVis.length), stopVisible = opts?.stopVisible !== undefined ? Boolean(opts.stopVisible) : isStopButtonVisible();
    const hasExplicitError = opts?.hasExplicitError !== undefined ? Boolean(opts.hasExplicitError) : Boolean((rt.getTurnAlertElements?.(turnEl)?.length || 0) > 0 || (opts?.checkOutsideAlerts !== false && (rt.getOutsideAlertElements?.()?.length || 0) > 0) || (!stopVisible && rt.isInlineErrorResponse?.(cleanVis, rt._streamMd?.turnHasCodeBlocks?.(turnEl, cleanVis))));
    let stalledMs = Number.isFinite(Number(opts?.stalledMs)) ? Math.max(0, Number(opts.stalledMs)) : 0;
    if (opts?.stalledMs === undefined && stallMap) {
      const now = Number.isFinite(Number(opts?.nowMs)) ? Number(opts.nowMs) : nowTs();
      if (present && !completedDuration && !actionBar && !ariaBusy && !hasSpinner) {
        const prev = stallMap.get(turnEl);
        if (prev && prev.headerLabel === headerLabel && prev.thoughtChars === thoughtChars && prev.visibleChars === visibleChars) stalledMs = Math.max(0, now - prev.sinceMs);
        else stallMap.set(turnEl, { headerLabel, thoughtChars, visibleChars, sinceMs: now });
      } else stallMap.delete(turnEl);
    }
    const stallDone = visibleChars === 0 ? stalledMs >= 600000 : (!stopVisible || stalledMs >= 15000);
    const thinkingActive = !hasExplicitError && (ariaBusy || hasSpinner || (present && !completedDuration && !actionBar && !stallDone));
    return { present, thinkingActive, completedDuration, headerLabel, thoughtChars, hasSpinner, ariaBusy, stalledMs };
  };
  const evalStuckStopPassive = (turnKey, vis, th, stopVis, hasBar, clean, blocked, opts = {}) => {
    const h = rt.stateMonitor || rt, ss = (h._stuckStop = h._stuckStop || { key: "", vis: -1, th: -1, since: null, logged: "" });
    const rMin = opts?.stuckStopMinChars ?? rt.stuckStopMinChars, minC = rMin != null && Number.isFinite(Number(rMin)) ? Math.max(1, Number(rMin)) : 200;
    const rGr = opts?.stuckStopGraceMs ?? rt.stuckStopGraceMs, grace = rGr != null && Number.isFinite(Number(rGr)) ? Math.max(0, Number(rGr)) : 45000;
    if (!stopVis || blocked || vis < minC) { ss.since = null; return { detected: false, action: "", stalledMs: 0 }; }
    const now = nowTs(), k = String(turnKey || "dom");
    if (ss.since === null || ss.key !== k || ss.vis !== vis || ss.th !== th) Object.assign(ss, { key: k, vis, th, since: now });
    const ms = opts?.stalledMs != null && Number.isFinite(Number(opts.stalledMs)) ? Math.max(0, Number(opts.stalledMs)) : Math.max(0, now - ss.since);
    if (ms < grace) return { detected: false, action: "", stalledMs: ms };
    const act = rt._streamMd?.classifyPassiveCompletion?.(clean, hasBar) || (hasBar ? "passive_complete" : "passive_reload_suggested"), lk = k + ":" + vis + ":" + act;
    if (ss.logged !== lk) { ss.logged = lk; rt._streamAlerts?.recordStopFlight?.(act, "vis=" + vis + " stalledMs=" + ms, "passive_stuck_stop_recovery"); }
    return { detected: true, action: act, stalledMs: ms };
  };
  return Object.assign(rt, { bindHostCallable, _streamCore: { docOf, nowTs, isInj, isVis, isPreMountThinkingVisible, bindHostCallable, sleepMs }, _thoughtStallWeakMap: stallMap, getVisibleStopButton, isStopButtonVisible, hasBottomActionBar, getThoughtCharsForTurn, inspectTurnThinkingState, evalStuckStopPassive });
}

function _installAlertsAndZombieStage(targetRt) {
  const MAX_REFUSAL_CHARS = 300, MAX_ALERT_CHARS = 600;
  const UPLOAD_ERR_RE = /\b(?:upload(?:\s+session)?\s+(?:failed|error|expired|interrupted|timed\s+out)|(?:couldn't|could\s+not|failed\s+to|unable\s+to)\s+(?:upload|attach|process\s+(?:the\s+)?file)|file\s+upload\s+(?:failed|error)|(?:upload|attachment)\s+session\s+expired|re-?upload|try\s+uploading\s+again)\b/i;
  const QUOTA_TIER_RE = /\b(?:you(?:'ve| have)\s+reached\s+your\s+(?:daily|monthly|pro|ultra|advanced|thinking|usage|model|carbon|gemini)?\s*(?:usage\s+|message\s+|prompt\s+)?limit|usage\s+limit|quota\s+(?:exceeded|limit|reached|exhausted)|daily\s+limit|upgrade\s+to\s+google\s+ai|try\s+again\s+after\s+\d)\b/i;
  const RATE_BURST_RE = /\b(?:too\s+many\s+requests|rate\s+limit|(?:sending|sent)\s+(?:messages|requests|prompts)\s+too\s+(?:fast|quickly)|slow\s+down|try\s+again\s+in\s+(?:\d+\s*(?:s|sec|secs|second|seconds|m|min|mins|minute|minutes)|a\s+(?:moment|few\s+seconds|minute))|try\s+again\s+shortly|high\s+demand(?:\s+right\s+now)?)\b/i;
  const OUTSIDE_QUOTA_RE = /\b(?:you(?:'ve| have)\s+reached\s+your|usage\s+limit|rate\s+limit|quota\s+(?:exceeded|limit|reached|exhausted)|too\s+many\s+requests|limit\s+reached|try\s+again\s+after|upgrade\s+to\s+google\s+ai)\b/i;
  const REFUSAL_STUB_RE = /\b(?:having\s+a\s+hard\s+time\s+fulfilling\s+your\s+request|can\s+i\s+help\s+you\s+with\s+something\s+else)\b/i;
  const SHORT_ERR_RE = /\b(?:an\s+error\s+occurred|encounter(?:ing|ed)\s+an\s+error|something\s+went\s+wrong|stopped(?:\s+generating)?\s+unexpectedly|can\s+i\s+try\s+something\s+else|could\s+you\s+try\s+again|having\s+a\s+hard\s+time\s+fulfilling\s+your\s+request|can\s+i\s+help\s+you\s+with\s+something\s+else)\b/i;
  const STOPPED_RE = /\b(?:you\s+stopped\s+this\s+response|(?:response|generation|stream)\s+(?:was\s+)?(?:stopped|aborted|canceled|cancelled)(?!\s+unexpectedly)|stopped\s+by\s+user|request\s+aborted)\b/i;
  const ALERT_FILTER_RE = /an error occurred|something went wrong|encounter(?:ing|ed) an error|stopped(?: generating)? unexpectedly|you stopped this response|stream aborted|response stopped|request aborted|try again|reached your|usage limit|rate limit|quota\s+(?:exceeded|limit|reached|exhausted)|too many requests|limit reached|upgrade to google ai|upload|couldn't attach|could not attach|failed to attach|session expired|slow down|too fast|too quickly|high demand/i;
  const FAST_QUOTA_RE = /\b(flash|lite|quick\s+answers)\b/i, HARD_STOP_RE = /^\s*(?:#+\s*)?(?:\*\*)?HARD(?:\s|_|-)+STOP\s*(?:\u2014|\u2013|-|:)/i;
  const ZOMBIE_RECONNECT_RE = /\b(?:reconnecting\s+to\s+response|trying\s+to\s+reconnect(?:\s+to\s+response)?)\b/i;
  const ZOMBIE_BANNER_SEL = "simple-snack-bar, .mat-mdc-snack-bar-label, \x5brole='status'\x5d, \x5brole='alert'\x5d, .reconnect-banner, .connection-banner, .status-banner, .error-banner, \x5bdata-test-id*='reconnect' i\x5d";
  const ZOMBIE_EXCL_SEL = "pre, code, code-block, .ql-editor, rich-textarea, user-query, model-thoughts, .thoughts-container, \x5bdata-test-id*='thought' i\x5d, executable-code, code-execution, code-execution-result, .code-execution-container, .executable-code-container, tool-code";
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {}), C = rt._streamCore;
  const sleepMs = C?.sleepMs || ((ms) => new Promise((r) => Reflect.apply(win?.setTimeout || globalThis.setTimeout, typeof win?.setTimeout === "function" ? win : globalThis, [r, Math.max(0, Number(ms) || 0)])));
  const clickEl = (el) => { if (!el) return; if (typeof rt.dispatchRealCoordinateClick === "function") rt.dispatchRealCoordinateClick(el); else el.click?.(); };
  const recordStopFlight = (reason, detail = "", kind = "programmatic_stop_click") => {
    const ev = { ts: C.nowTs(), kind: String(kind || "programmatic_stop_click"), status: String(reason || "stop"), detail: String(detail || "").slice(0, 120) };
    if (typeof rt.recordFlightEvent === "function") return rt.recordFlightEvent(ev);
    if (rt._flightRingBuffer?.record) return rt._flightRingBuffer.record(ev);
    const q = (rt._pendingFlightEvents = Array.isArray(rt._pendingFlightEvents) ? rt._pendingFlightEvents : []);
    q.push(ev); if (q.length > 50) q.splice(0, q.length - 50); return ev;
  };
  if (typeof rt.getFlightEvents !== "function") rt.getFlightEvents = () => rt._flightRingBuffer?.snapshot?.() || (rt._pendingFlightEvents || []).slice();
  const detectStoppedBannerText = (turnEl, clean, hasCode, activeErrorTexts) => {
    const hitAlert = (activeErrorTexts || []).find((t) => STOPPED_RE.test(t)); if (hitAlert) return hitAlert;
    const nonCode = hasCode ? (turnEl && typeof rt.extractOutsideCodeProseText === "function" ? rt.extractOutsideCodeProseText(turnEl) : "") : clean;
    const lns = String(nonCode || "").split(/\r?\n/).map((l) => l.replace(/[.!]+/g, "").trim()).filter(Boolean), tail = lns.length ? lns[lns.length - 1] : "";
    return (tail && tail.length <= 48 && STOPPED_RE.test(tail)) ? tail : ((nonCode && nonCode.length <= 80 && STOPPED_RE.test(nonCode)) ? nonCode : "");
  };
  const getOutsideAlertElements = () => Array.from(C.docOf(null)?.querySelectorAll?.("simple-snack-bar, .mat-mdc-snack-bar-label, \x5brole='alert'\x5d, .error-banner, .quota-banner, \x5bdata-test-id*='quota' i\x5d, \x5bdata-test-id*='error-banner' i\x5d") || []).filter((el) => {
    if (C.isInj(el) || el.closest?.("model-response, user-query, message-content, pre, code, code-block") || !C.isVis(el)) return false;
    const t = String(el.textContent || "").replace(/\s+/g, " ").trim(); return Boolean(t && t.length <= MAX_ALERT_CHARS && ALERT_FILTER_RE.test(t));
  });
  const getOutsideAlertTexts = () => { const out = [], seen = new Set(); for (const el of getOutsideAlertElements()) { const t = String(el.textContent || "").replace(/\s+/g, " ").trim(); if (t && !seen.has(t)) { seen.add(t); out.push(t); } } return out; };
  const getTurnAlertElements = (turnEl) => Array.from(turnEl?.querySelectorAll?.("\x5brole='alert'\x5d, .error-message, \x5bdata-test-id*='error-message' i\x5d") || []).filter((el) => {
    if (C.isInj(el) || el.closest?.("pre, code, code-block, model-thoughts, .thoughts-container, executable-code, code-execution") || !C.isVis(el)) return false;
    const t = String(el.textContent || "").replace(/\s+/g, " ").trim(); return Boolean(t && t.length <= MAX_ALERT_CHARS && ALERT_FILTER_RE.test(t));
  });
  const getActiveErrorElements = () => {
    const out = getOutsideAlertElements(), resps = rt.getModelResponses?.() || [], last = resps.length ? resps[resps.length - 1] : null;
    for (const el of (last ? getTurnAlertElements(last) : [])) if (!out.includes(el)) out.push(el);
    return out;
  };
  const classifyPreMountAlertText = (text) => {
    const s = String(text || "");
    return UPLOAD_ERR_RE.test(s) ? "ERROR_UPLOAD_SESSION" : (QUOTA_TIER_RE.test(s) ? "ERROR_QUOTA_TIER" : ((RATE_BURST_RE.test(s) || OUTSIDE_QUOTA_RE.test(s)) ? "ERROR_RATE_BURST" : ""));
  };
  const isQuotaErrorText = (text) => Boolean(QUOTA_TIER_RE.test(String(text || "")) || RATE_BURST_RE.test(String(text || "")) || OUTSIDE_QUOTA_RE.test(String(text || "")));
  const isHardStopRefusalText = (cleanText) => { const t = String(cleanText || ""); return Boolean(t && t.length <= 2000 && HARD_STOP_RE.test(t)); };
  const isInlineErrorResponse = (cleanText, hasCodeBlocks = false) => {
    const c = String(cleanText || "").trim(); if (!c) return false;
    return isHardStopRefusalText(c) || Boolean(!hasCodeBlocks && !/\x60{3,}/.test(c) && c.length < MAX_REFUSAL_CHARS && (SHORT_ERR_RE.test(c) || isQuotaErrorText(c) || UPLOAD_ERR_RE.test(c)));
  };
  const classifyTurnErrorsAndQuota = ({ turnEl = null, cleanText = "", hasNewModelTurn = false, stopVisible = false, thinkingActive = false } = {}) => {
    const outT = getOutsideAlertTexts(), turnT = turnEl ? getTurnAlertElements(turnEl).map((e) => String(e.textContent || "").replace(/\s+/g, " ").trim()).filter(Boolean) : [];
    const activeErrorTexts = []; for (const t of [...outT, ...turnT]) if (!activeErrorTexts.includes(t)) activeErrorTexts.push(t);
    const rollbackAlertText = activeErrorTexts.join(" | "), clean = String(cleanText || "").trim(), hasCode = Boolean(rt._streamMd?.turnHasCodeBlocks?.(turnEl, clean));
    const isShort = Boolean(hasNewModelTurn && !stopVisible && !thinkingActive && !hasCode && clean.length > 0 && clean.length < MAX_REFUSAL_CHARS);
    const closedSum = isShort ? (rt.getClosedModeSummary?.(rt.findModeSwitcherButton?.("")) || "") : "";
    const uploadSessionErrorDetected = Boolean(activeErrorTexts.some((t) => UPLOAD_ERR_RE.test(t)) || (isShort && UPLOAD_ERR_RE.test(clean)));
    const quotaTierDetected = Boolean(!uploadSessionErrorDetected && (activeErrorTexts.some((t) => QUOTA_TIER_RE.test(t)) || (isShort && QUOTA_TIER_RE.test(clean)) || (isShort && FAST_QUOTA_RE.test(closedSum) && SHORT_ERR_RE.test(clean))));
    const rateBurstDetected = Boolean(!uploadSessionErrorDetected && !quotaTierDetected && (activeErrorTexts.some((t) => RATE_BURST_RE.test(t) || OUTSIDE_QUOTA_RE.test(t)) || (isShort && (RATE_BURST_RE.test(clean) || OUTSIDE_QUOTA_RE.test(clean)))));
    const quotaErrorDetected = Boolean(quotaTierDetected || rateBurstDetected);
    const stoppedBannerText = detectStoppedBannerText(turnEl, clean, hasCode, activeErrorTexts), stoppedBannerDetected = Boolean(stoppedBannerText);
    const wedgedStopDetected = Boolean(!uploadSessionErrorDetected && !quotaErrorDetected && stopVisible && stoppedBannerDetected);
    const hardStopDetected = Boolean(hasNewModelTurn && isHardStopRefusalText(clean)), refusalStubDetected = Boolean(isShort && !hasCode && REFUSAL_STUB_RE.test(clean));
    const inlineErrorDetected = Boolean(hardStopDetected || wedgedStopDetected || refusalStubDetected || (isShort && (SHORT_ERR_RE.test(clean) || quotaErrorDetected || uploadSessionErrorDetected)));
    const nonStoppedAlerts = activeErrorTexts.filter((t) => !STOPPED_RE.test(t));
    const streamErrorDetected = Boolean(!uploadSessionErrorDetected && !quotaErrorDetected && (wedgedStopDetected || (!stopVisible && !thinkingActive && (nonStoppedAlerts.length > 0 || (inlineErrorDetected && !hardStopDetected)))));
    return { activeErrorTexts, rollbackAlertText, uploadSessionErrorDetected, quotaTierDetected, rateBurstDetected, quotaErrorDetected, stoppedBannerDetected, stoppedBannerText, wedgedStopDetected, hardStopDetected, refusalStubDetected, inlineErrorDetected, streamErrorDetected };
  };
  const detectZombieReconnectBanner = (docArg = null) => {
    const d = C.docOf(docArg); if (!d?.querySelectorAll) return "";
    for (const el of Array.from(d.querySelectorAll(ZOMBIE_BANNER_SEL))) {
      if (C.isInj(el) || el.closest?.(ZOMBIE_EXCL_SEL) || !C.isVis(el)) continue;
      const t = String(el.textContent || "").replace(/\s+/g, " ").trim(); if (t && t.length <= 220 && ZOMBIE_RECONNECT_RE.test(t)) return t;
    }
    return "";
  };
  return Object.assign(rt, {
    _streamAlerts: { OUTSIDE_QUOTA_RE, REFUSAL_STUB_RE, classifyPreMountAlertText, classifyTurnErrorsAndQuota, clickEl, sleepMs, recordStopFlight },
    getOutsideAlertElements, getOutsideAlertTexts, getTurnAlertElements, getActiveErrorElements, classifyPreMountAlertText,
    isQuotaErrorText, isHardStopRefusalText, isInlineErrorResponse, detectZombieReconnectBanner,
  });
}

function _installMarkdownExtractStage(targetRt) {
  const END = String.fromCharCode(36), LBR = String.fromCharCode(91), RBR = String.fromCharCode(93), B3_FENCE = "\x60\x60\x60";
  const NOT_RBR = LBR + "^\\" + RBR + RBR, FENCE_OPEN_RE = /^\s*\x60{3,6}/gm;
  const TELEM_RE = /\bContext\s+Telemetry\s*:/i, CLOSED_TAG_RE = /\[\/(?:FILE|PATCH|APPEND):[^\]]+\]|\[\/(?:READ|PROBE|SPRINT|SPRINT_UPDATE|ATTACH)\]/;
  const STOP_TAIL_RE = /\b(?:you\s+stopped\s+this\s+response|(?:response|generation|stream)\s+(?:was\s+)?(?:stopped|aborted|canceled|cancelled)(?!\s+unexpectedly)|stopped\s+by\s+user|request\s+aborted)\b/i;
  const PROTOCOL_LINE_RE = new RegExp("^\\s*(?:\\" + LBR + "(?:Canary|Sentinels|HeadSentinel|Turn1Pad|PackEof|HARD_STOP):" + NOT_RBR + "*\\" + RBR + "|\\uD83D\\uDCCA\\s*Context Telemetry:" + LBR + "^\\n" + RBR + "*)\\s*" + END, "i");
  const NON_OUT_SEL = "model-thoughts, .thoughts-container, .thoughts-header, \x5bdata-test-id*='thought' i\x5d, executable-code, code-execution, code-execution-result, .code-execution-container, .executable-code-container, \x5bdata-test-id*='code-execution' i\x5d, \x5bdata-test-id*='execution-result' i\x5d, tool-code, message-actions, .code-block-decoration, .code-block-header, \x5bdata-gemx-injected\x5d, mat-icon, .material-icons, .google-symbols, button, script, style";
  const EXCL_CODE_SEL = "model-thoughts, .thoughts-container, \x5bdata-test-id*='thought' i\x5d, executable-code, code-execution, code-execution-result, .code-execution-container, .executable-code-container, \x5bdata-test-id*='code-execution' i\x5d, \x5bdata-test-id*='execution-result' i\x5d, tool-code, \x5bdata-gemx-injected\x5d";
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {}), C = rt._streamCore;
  const cloneCache = rt._streamCloneCache || (typeof WeakMap === "function" ? new WeakMap() : null);
  const turnHasCodeBlocks = (turnEl, cleanText) => /\x60{3,}/.test(String(cleanText || "")) || Array.from(turnEl?.querySelectorAll?.("code-block, pre, pre code, code") || []).some((n) => !C.isInj(n) && !n.closest?.(EXCL_CODE_SEL));
  const classifyPassiveCompletion = (clean, hasBar) => {
    const txt = String(clean || ""), fences = (txt.match(FENCE_OPEN_RE) || []).length;
    return fences % 2 === 1 ? "passive_reload_suggested" : ((hasBar || TELEM_RE.test(txt) || CLOSED_TAG_RE.test(txt)) ? "passive_complete" : "passive_reload_suggested");
  };
  const recoverStuckStopPassively = async (opts = {}) => {
    const lastR = (rt.getModelResponses?.() || []).pop() || null, stopVis = rt.isStopButtonVisible?.(), ban = rt.detectZombieReconnectBanner?.(opts?.doc || null) || "";
    if (!stopVis || !lastR || ban) return { recovered: false, stopClicked: false, action: "", reloaded: false, reloadSuggested: false, stalledMs: 0, pageState: rt.getPageState?.() || "IDLE" };
    const clean = rt.extractCleanFullTurnText(lastR, { force: true }), ev = rt.evalStuckStopPassive(rt.ensureNodeTurnUid?.(lastR, "m") || "", clean.length, rt.getThoughtCharsForTurn(lastR), stopVis, rt.hasBottomActionBar(lastR), clean, Boolean(rt.isFileUploadInProgress?.() || rt.isReplaySendFlagActive?.()), opts);
    if (!ev.detected) return { recovered: false, stopClicked: false, action: "", reloaded: false, reloadSuggested: false, stalledMs: ev.stalledMs, pageState: rt.getPageState?.() || "STREAMING" };
    if (rt.stateMonitor) Object.assign(rt.stateMonitor, { activeSubmissionBaseline: null, _activeBaseline: null, _sawPreMountProgress: false });
    const wantRel = ev.action === "passive_reload_suggested", relFn = typeof opts?.reloadFn === "function" ? opts.reloadFn : (typeof win?.location?.reload === "function" ? () => win.location.reload() : null);
    let reloaded = false; if (wantRel && opts?.allowReload && relFn) { await relFn(); reloaded = true; }
    return { recovered: true, stopClicked: false, action: ev.action, reloaded, reloadSuggested: wantRel, stalledMs: ev.stalledMs, pageState: wantRel ? "RELOAD_SUGGESTED" : "COMPLETE" };
  };
  const extractCleanTextCached = (turnEl, stripCode, opts = null) => {
    if (!turnEl) return "";
    const root = turnEl.querySelector?.(".model-response-text, .markdown, message-content") || turnEl;
    const rawTxt = String(root.textContent || ""), rawLen = rawTxt.length, key = stripCode ? "prose" : "full", now = C.nowTs();
    const tMs = Math.max(0, Number(opts?.throttleMs ?? rt.streamCloneThrottleMs ?? 1000));
    const live = opts?.force === true ? false : (opts?.streaming !== undefined ? Boolean(opts.streaming) : Boolean(rt.isStopButtonVisible?.()));
    const slot = cloneCache?.get(turnEl) || null, prev = slot ? slot[key] : null;
    const stopTailChanged = Boolean(prev && rawLen !== prev.rawLen && STOP_TAIL_RE.test(rawTxt.slice(-160)));
    if (live && tMs > 0 && prev && prev.root === root && rawLen >= prev.rawLen && !stopTailChanged && now - prev.ts < tMs && !rt.detectZombieReconnectBanner?.()) return prev.text;
    const clone = typeof root.cloneNode === "function" ? root.cloneNode(true) : root;
    if (clone !== root) { clone.querySelectorAll?.(NON_OUT_SEL)?.forEach((el) => el.remove?.()); if (stripCode) clone.querySelectorAll?.("code-block, pre")?.forEach((el) => el.remove?.()); }
    const text = String(clone?.textContent || "").trim();
    if (cloneCache) cloneCache.set(turnEl, Object.assign(slot || {}, { [key]: { root, rawLen, ts: now, text } }));
    return text;
  };
  const extractCleanFullTurnText = (turnEl, opts = null) => extractCleanTextCached(turnEl, false, opts);
  const extractOutsideCodeProseText = (turnEl, opts = null) => extractCleanTextCached(turnEl, true, opts);
  const extractTrailingProtocolLines = (fullCleanText) => {
    const seen = new Set(), found = [];
    for (const ln of String(fullCleanText || "").slice(-2400).split("\n")) { const tr = ln.trim(); if (tr && PROTOCOL_LINE_RE.test(tr) && !seen.has(tr)) { seen.add(tr); found.push(tr); } }
    return found;
  };
  const isProtocolOnly = (txt) => { const lns = String(txt || "").split("\n").map((l) => l.trim()).filter(Boolean); return lns.length > 0 && lns.every((l) => PROTOCOL_LINE_RE.test(l)); };
  const serializeProseTurnWithInlineFences = (turnEl) => {
    const doc = C.docOf(null), root = turnEl?.querySelector?.(".model-response-text, .markdown, message-content") || turnEl;
    if (!root) return "";
    const clone = typeof root.cloneNode === "function" ? root.cloneNode(true) : root;
    if (clone !== root && typeof clone.querySelectorAll === "function") {
      clone.querySelectorAll(NON_OUT_SEL).forEach((el) => el.remove?.());
      const raw = Array.from(clone.querySelectorAll("code-block, pre")), top = raw.filter((el) => !raw.some((o) => o !== el && o.contains?.(el)));
      for (const blk of top) {
        const cTxt = String(blk.textContent || "").trim();
        if (!cTxt || isProtocolOnly(cTxt)) blk.remove?.();
        else if (typeof doc?.createTextNode === "function" && typeof blk.replaceWith === "function") blk.replaceWith(doc.createTextNode("\n\n" + B3_FENCE + "\n" + cTxt + "\n" + B3_FENCE + "\n\n"));
      }
    }
    return String(clone.textContent || "").split("\n").filter((ln) => !PROTOCOL_LINE_RE.test(ln.trim())).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  };
  const extractStructuredTurnMarkdown = (turnEl, opts = {}) => {
    if (!turnEl) return "";
    const openF = String(opts.openFence || "\x60\x60\x60\x60hcip_extracted"), closeF = String(opts.closeFence || "\x60\x60\x60\x60");
    const maxProse = Number(opts.maxOutsideProseChars) || 280, domRatio = Number(opts.dominanceRatio) || 0.6;
    const fullClean = extractCleanFullTurnText(turnEl, { force: true }), proto = extractTrailingProtocolLines(fullClean);
    const outProse = extractOutsideCodeProseText(turnEl, { force: true }).split("\n").filter((l) => !PROTOCOL_LINE_RE.test(l.trim())).join("\n").trim();
    const rawCode = Array.from(turnEl.querySelectorAll?.("pre code, code-block pre") || []).filter((el) => !el.closest?.(EXCL_CODE_SEL));
    const blocks = rawCode.filter((el) => !rawCode.some((o) => o !== el && o.contains?.(el))).map((el) => String(el.textContent || "").trim()).filter((t) => t && !isProtocolOnly(t));
    let body = "";
    if (blocks.length > 0 && outProse.length <= maxProse) {
      const largest = blocks.slice().sort((a, b) => b.length - a.length)[0];
      if (blocks.length === 1 || (largest.length >= 120 && largest.length >= fullClean.length * domRatio)) body = largest;
      else if (opts.isCodeStep && blocks.join("\n\n").length >= 120) body = blocks.join("\n\n");
    }
    if (!body) body = blocks.length > 0 ? serializeProseTurnWithInlineFences(turnEl) : fullClean.split("\n").filter((l) => !PROTOCOL_LINE_RE.test(l.trim())).join("\n").trim();
    const missProto = proto.filter((p) => !body.includes(p)), sfx = missProto.length ? "\n" + missProto.join("\n") : "";
    return opts.trailersInsideFence ? openF + "\n" + body + sfx + "\n" + closeF : openF + "\n" + body + "\n" + closeF + (missProto.length ? "\n\n" + missProto.join("\n") : "");
  };
  const computeDomTranscriptChars = () => (rt.getUserQueryElements?.() || []).reduce((s, u) => s + String(u.textContent || "").trim().length, 0) + (rt.getModelResponses?.() || []).reduce((s, m) => s + extractCleanFullTurnText(m).length, 0);
  const buildTurnFp = (el, count, isModel) => {
    if (!el || count <= 0) return { count: 0, uid: "", messageId: "", head: "", tail: "", length: 0 };
    const txt = isModel ? extractCleanFullTurnText(el) : String(el.textContent || "").trim();
    return { count, uid: rt.ensureNodeTurnUid?.(el, isModel ? "m" : "u") || "", messageId: rt.extractNodeMessageId?.(el) || "", head: txt.slice(0, 120), tail: txt.slice(-160), length: txt.length };
  };
  const getLastTurnFingerprint = () => { const r = rt.getModelResponses?.() || []; return r.length ? buildTurnFp(r[r.length - 1], r.length, true) : buildTurnFp(null, 0, true); };
  return Object.assign(rt, { _streamCloneCache: cloneCache, _streamMd: { turnHasCodeBlocks, buildTurnFp, classifyPassiveCompletion }, recoverStuckStopPassively, extractCleanFullTurnText, extractOutsideCodeProseText, extractTrailingProtocolLines, serializeProseTurnWithInlineFences, extractStructuredTurnMarkdown, computeDomTranscriptChars, getLastTurnFingerprint });
}

function _installBaselineAndPollStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const C = rt._streamCore, A = rt._streamAlerts, M = rt._streamMd;
  const FULL_STATES = Object.freeze(Object.assign({}, rt.PAGE_STATES || {}, { IDLE: "IDLE", UPLOADING: "UPLOADING", SUBMITTED_PRE_MOUNT: "SUBMITTED_PRE_MOUNT", THINKING: "THINKING", STREAMING: "STREAMING", COMPLETE: "COMPLETE", ERROR_QUOTA: "ERROR_QUOTA", ERROR_QUOTA_TIER: "ERROR_QUOTA_TIER", ERROR_RATE_BURST: "ERROR_RATE_BURST", ERROR_UPLOAD_SESSION: "ERROR_UPLOAD_SESSION", ERROR_STREAM: "ERROR_STREAM" }));
  rt.PAGE_STATES = FULL_STATES;
  const S = () => rt.PAGE_STATES || FULL_STATES, mon = () => rt.stateMonitor;
  const isTerminalErrOrDone = (st, ST) => st === ST.COMPLETE || st === ST.ERROR_QUOTA || st === ST.ERROR_QUOTA_TIER || st === ST.ERROR_RATE_BURST || st === ST.ERROR_UPLOAD_SESSION || st === ST.ERROR_STREAM;
  const pickErrState = (errV, ST) => errV.uploadSessionErrorDetected ? ST.ERROR_UPLOAD_SESSION : (errV.rateBurstDetected ? ST.ERROR_RATE_BURST : (errV.quotaTierDetected ? ST.ERROR_QUOTA_TIER : ST.ERROR_QUOTA));
  const sampleLast = () => { const r = (rt.getModelResponses?.() || []).pop() || null; return r ? { domVis: rt.extractCleanFullTurnText(r).length, domTh: rt.getThoughtCharsForTurn(r), domKey: rt.ensureNodeTurnUid?.(r, "m") || "" } : { domVis: 0, domTh: 0, domKey: "" }; };
  const captureTurnBaseline = () => {
    rt.dismissWellnessBreakModal?.();
    const uEls = rt.getUserQueryElements?.() || [], mEls = rt.getModelResponses?.() || [], m = mon();
    rt._stuckStop = null; rt._errStopClear = null; if (m) Object.assign(m, { _sawPreMountProgress: false, _wedgedStopClearedKey: "", _zombiePolls: 0, _phantomStop: null, _stuckStop: null, _errStopClear: null });
    const uFp = M.buildTurnFp(uEls[uEls.length - 1] || null, uEls.length, false), mFp = M.buildTurnFp(mEls[mEls.length - 1] || null, mEls.length, true);
    const stagedChipCount = rt.collectAttachmentChipEntries?.()?.topChipCount || 0, baselineEditorChars = rt.getEditorPlainText?.(rt.getPromptEditor?.())?.length || 0;
    return { userCount: uEls.length, modelCount: mEls.length, stagedChipCount, baselineEditorChars, lastUserUid: uFp.uid, lastUserMessageId: uFp.messageId, lastUserFp: uFp, lastModelUid: mFp.uid, lastModelMessageId: mFp.messageId, lastTurnFp: mFp, ts: C.nowTs() };
  };
  const evalBaseAdv = (base, uFp, mFp) => {
    const pU = Number.isFinite(Number(base.userCount)) ? Number(base.userCount) : 0, pM = Number.isFinite(Number(base.modelCount)) ? Number(base.modelCount) : 0;
    const bU = base.lastUserFp || {}, bM = base.lastTurnFp || {}, uUid = String(base.lastUserUid || bU.uid || ""), uMsg = String(base.lastUserMessageId || bU.messageId || "");
    const mUid = String(base.lastModelUid || bM.uid || ""), mMsg = String(base.lastModelMessageId || bM.messageId || "");
    const hasNewUserTurn = uFp.count > pU || Boolean(uFp.count > 0 && ((uUid && uFp.uid && uFp.uid !== uUid) || (uMsg && uFp.messageId && uFp.messageId !== uMsg) || (!uUid && !uMsg && pU > 0 && bU.head && uFp.head && uFp.head !== bU.head)));
    const hasNewModelTurn = mFp.count > pM || Boolean(mFp.count > 0 && ((mUid && mFp.uid && mFp.uid !== mUid) || (mMsg && mFp.messageId && mFp.messageId !== mMsg) || (!mUid && !mMsg && pM > 0 && bM.head && mFp.head && !mFp.head.startsWith(bM.head.slice(0, 48)))));
    return { hasNewUserTurn, hasNewModelTurn };
  };
  const pollTurnStreamState = (baseline, opts = {}) => {
    const ST = S(), m = mon(), priorLatched = m?.activeSubmissionBaseline || m?._activeBaseline || null, prior = m?.currentState || ST.IDLE;
    const wDismiss = rt.dismissWellnessBreakModal?.() || { dismissed: false }, R = rt._stopRecovery;
    const base = baseline && typeof baseline === "object" ? baseline : {}, uEls = rt.getUserQueryElements?.() || [], mEls = rt.getModelResponses?.() || [];
    const lastM = mEls.length ? mEls[mEls.length - 1] : null, uFp = M.buildTurnFp(uEls[uEls.length - 1] || null, uEls.length, false), mFp = M.buildTurnFp(lastM, mEls.length, true);
    const { hasNewUserTurn, hasNewModelTurn } = evalBaseAdv(base, uFp, mFp), uploadInProgress = Boolean(rt.isFileUploadInProgress?.()), replayAct = Boolean(rt.isReplaySendFlagActive?.());
    const cleanText = hasNewModelTurn && lastM ? rt.extractCleanFullTurnText(lastM) : "", visibleChars = cleanText.length, lastTh = lastM ? rt.getThoughtCharsForTurn(lastM) : 0;
    const zRes = R.checkZombieStallAndClickStop(visibleChars, lastTh, opts), lastBar = Boolean(lastM && rt.hasBottomActionBar(lastM));
    let stopVisible = rt.isStopButtonVisible();
    const actionBar = Boolean(hasNewModelTurn && lastBar);
    const thInfo = hasNewModelTurn && lastM ? rt.inspectTurnThinkingState(lastM, { cleanText, visibleChars, stopVisible, hasBottomActionBar: actionBar }) : { thoughtChars: 0, thinkingActive: C.isPreMountThinkingVisible(), completedDuration: false, headerLabel: "" };
    let errV = A.classifyTurnErrorsAndQuota({ turnEl: hasNewModelTurn ? lastM : null, cleanText, hasNewModelTurn, stopVisible, thinkingActive: thInfo.thinkingActive });
    const wedgedStopCleared = R.clearWedgedStopOnce(errV, mFp.uid || mFp.messageId, visibleChars);
    if (wedgedStopCleared) stopVisible = rt.isStopButtonVisible();
    const errStopRes = rt.evalErrorStopAutoClear ? rt.evalErrorStopAutoClear(mFp.uid || mFp.messageId, cleanText, Boolean(M.turnHasCodeBlocks?.(lastM, cleanText)), stopVisible, Boolean(errV.activeErrorTexts.length > 0 || errV.inlineErrorDetected || errV.quotaErrorDetected || errV.uploadSessionErrorDetected), Boolean(uploadInProgress || replayAct), opts) : { cleared: false, stalledMs: 0 };
    if (errStopRes.cleared) { stopVisible = false; thInfo.thinkingActive = false; errV = A.classifyTurnErrorsAndQuota({ turnEl: hasNewModelTurn ? lastM : null, cleanText, hasNewModelTurn, stopVisible: false, thinkingActive: false }); }
    const phantomOk = actionBar || (!hasNewUserTurn && !hasNewModelTurn && !replayAct && lastBar);
    if (R.isPhantomStopIdle?.(mFp.uid || mFp.messageId, mFp.length, lastTh, stopVisible, phantomOk, thInfo.thinkingActive || uploadInProgress || replayAct || errV.wedgedStopDetected)) stopVisible = false;
    const ssRes = rt.evalStuckStopPassive ? rt.evalStuckStopPassive(mFp.uid || mFp.messageId, visibleChars, lastTh, stopVisible, actionBar, cleanText, Boolean(!hasNewModelTurn || uploadInProgress || replayAct || zRes.detected || errV.wedgedStopDetected || errV.quotaErrorDetected || errV.uploadSessionErrorDetected), opts) : { detected: false, action: "", stalledMs: 0 };
    if (ssRes.detected) { stopVisible = false; thInfo.thinkingActive = false; }
    if (zRes.recovered && !stopVisible) { errV.streamErrorDetected = true; if (zRes.banner && !errV.activeErrorTexts.includes(zRes.banner)) errV.activeErrorTexts.push(zRes.banner); }
    const hasSpecErr = Boolean(errV.uploadSessionErrorDetected || errV.quotaErrorDetected), hasErr = Boolean(hasSpecErr || errV.streamErrorDetected);
    let pageState = ST.IDLE;
    if (uploadInProgress) pageState = ST.UPLOADING;
    else if (!hasNewModelTurn) pageState = hasSpecErr && !stopVisible ? pickErrState(errV, ST) : ((errV.wedgedStopDetected || (errV.streamErrorDetected && !stopVisible)) ? ST.ERROR_STREAM : (thInfo.thinkingActive ? ST.THINKING : (hasNewUserTurn || stopVisible || replayAct ? ST.SUBMITTED_PRE_MOUNT : ST.IDLE)));
    else if (errV.wedgedStopDetected) pageState = hasSpecErr ? pickErrState(errV, ST) : ST.ERROR_STREAM;
    else if (!stopVisible && !thInfo.thinkingActive) pageState = hasSpecErr ? pickErrState(errV, ST) : (errV.streamErrorDetected ? ST.ERROR_STREAM : ST.COMPLETE);
    else pageState = thInfo.thinkingActive && visibleChars === 0 ? ST.THINKING : ST.STREAMING;
    if (m && (pageState === ST.SUBMITTED_PRE_MOUNT || hasNewUserTurn || stopVisible || thInfo.thinkingActive)) m._sawPreMountProgress = true;
    if (priorLatched && m && !m.activeSubmissionBaseline) m.activeSubmissionBaseline = priorLatched;
    const editorChars = rt.getEditorPlainText?.(rt.getPromptEditor?.())?.length || 0, currentChipCount = rt.collectAttachmentChipEntries?.()?.topChipCount || 0;
    const stagedChipCount = Math.max(0, Number(base.stagedChipCount ?? opts?.stagedChipCount) || 0);
    const quietPreMount = Boolean(!hasNewModelTurn && !stopVisible && !thInfo.thinkingActive && !uploadInProgress && !replayAct);
    const wipedChipCount = quietPreMount ? Math.max(0, stagedChipCount - currentChipCount) : 0;
    const wasPreMount = Boolean(prior === ST.SUBMITTED_PRE_MOUNT || priorLatched || m?._sawPreMountProgress || opts?.wasPreMount);
    const preMountRollback = Boolean(quietPreMount && (hasErr || (wasPreMount && !hasNewUserTurn) || (!hasNewUserTurn && editorChars > 0 && wipedChipCount > 0)));
    const restoredEditorChars = quietPreMount ? editorChars : 0, rollbackAlertText = errV.rollbackAlertText || (errV.activeErrorTexts || []).join(" | ");
    const { domVis, domTh, domKey } = sampleLast(), effVis = hasNewModelTurn ? visibleChars : domVis, effTh = hasNewModelTurn ? thInfo.thoughtChars : domTh;
    const ev = m?.evalVelocityAndAutoHeal ? m.evalVelocityAndAutoHeal({ turnKey: mFp.uid || domKey, vis: effVis, th: effTh, stopVis: stopVisible, thinkAct: thInfo.thinkingActive, uploadAct: uploadInProgress, replayAct, hasNewModel: hasNewModelTurn, hasErr, stoppedBannerDetected: errV.stoppedBannerDetected, prior }) : { velActive: false, healed: false };
    if (ev.velActive && !ssRes.detected && !uploadInProgress && !hasErr && !(thInfo.thinkingActive && effVis === 0)) { pageState = ST.STREAMING; if (priorLatched && m) m.activeSubmissionBaseline = priorLatched; }
    else if (ev.healed && (pageState === ST.STREAMING || pageState === ST.SUBMITTED_PRE_MOUNT)) pageState = hasNewModelTurn ? ST.COMPLETE : (hasSpecErr ? pickErrState(errV, ST) : ST.IDLE);
    if ((isTerminalErrOrDone(pageState, ST) || preMountRollback) && m) { m.activeSubmissionBaseline = null; m._activeBaseline = null; m._sawPreMountProgress = false; }
    m?.recordTransition?.(pageState);
    if (typeof win?.__WMC_SLEEP_BRIDGE_FN__ === "function" && !rt._sleep) { rt._sleep = win.__WMC_SLEEP_BRIDGE_FN__; rt.sleep = win.__WMC_SLEEP_BRIDGE_FN__; }
    return {
      pageState, userCount: uEls.length, modelCount: mEls.length, hasNewUserTurn, hasNewModelTurn, stopVisible, thinkingActive: thInfo.thinkingActive,
      thoughtCompletedDuration: thInfo.completedDuration, thoughtHeaderLabel: thInfo.headerLabel, uploadInProgress, hasBottomActionBar: actionBar,
      visibleChars, thoughtChars: thInfo.thoughtChars, lastUserUid: uFp.uid, lastModelUid: mFp.uid, lastUserFp: uFp, lastTurnFp: mFp,
      activeErrorTexts: errV.activeErrorTexts, rollbackAlertText, uploadSessionErrorDetected: errV.uploadSessionErrorDetected,
      quotaTierDetected: errV.quotaTierDetected, rateBurstDetected: errV.rateBurstDetected, quotaErrorDetected: errV.quotaErrorDetected,
      stoppedBannerDetected: errV.stoppedBannerDetected, wedgedStopDetected: errV.wedgedStopDetected, wedgedStopCleared, errorStopAutoCleared: errStopRes.cleared,
      hardStopDetected: errV.hardStopDetected, refusalStubDetected: errV.refusalStubDetected, inlineErrorDetected: errV.inlineErrorDetected, streamErrorDetected: errV.streamErrorDetected,
      editorChars, restoredEditorChars, stagedChipCount, currentChipCount, wipedChipCount, preMountRollback, wellnessModalDismissed: Boolean(wDismiss.dismissed),
      zombieReconnectDetected: zRes.detected, zombieReconnectRecovered: zRes.recovered, ...(zRes.banner ? { zombieBannerText: zRes.banner } : {}),
      stuckStopPassiveDetected: ssRes.detected, stuckStopRecoveryAction: ssRes.action, stuckStopStalledMs: ssRes.stalledMs,
    };
  };
  return Object.assign(rt, { _pollHelpers: { S, mon, sampleLast, isTerminalErrOrDone, pickErrState }, captureTurnBaseline, pollTurnStreamState });
}

function _installPageStateAndIdleStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const C = rt._streamCore, A = rt._streamAlerts, P = rt._pollHelpers;
  const evalErrorStopAutoClear = (turnKey, clean, hasCode, stopVis, hasExplicitErr, blocked, opts = {}) => {
    const h = P.mon() || rt, es = (h._errStopClear = h._errStopClear || { key: "", len: -1, since: null, logged: "" });
    if (!stopVis || blocked || !(hasExplicitErr || rt.isInlineErrorResponse?.(clean, hasCode))) { es.since = null; return { cleared: false, stalledMs: 0 }; }
    const now = C.nowTs(), k = String(turnKey || "dom"), len = String(clean || "").length, rGr = opts?.errorStopAutoClearMs ?? rt.errorStopAutoClearMs;
    const grace = rGr != null && Number.isFinite(Number(rGr)) ? Math.max(0, Number(rGr)) : 2000;
    if (es.since === null || es.key !== k || es.len !== len) Object.assign(es, { key: k, len, since: now });
    const ms = opts?.errorStopStalledMs != null && Number.isFinite(Number(opts.errorStopStalledMs)) ? Math.max(0, Number(opts.errorStopStalledMs)) : Math.max(0, now - es.since);
    if (ms < grace) return { cleared: false, stalledMs: ms };
    if (es.logged !== k + ":" + len) { es.logged = k + ":" + len; A.recordStopFlight("error_stop_auto_clear", "len=" + len + " stalledMs=" + ms, "error_stop_auto_clear"); }
    return { cleared: true, stalledMs: ms };
  };
  const isPhantomStopIdle = (turnKey, visChars, thChars, stopVis, hasBar, isBusy) => {
    const holder = P.mon() || rt, ps = (holder._phantomStop = holder._phantomStop || { key: "", vis: -1, th: -1, since: null });
    if (!stopVis || !hasBar || isBusy) { ps.since = null; return false; }
    const now = C.nowTs(), k = String(turnKey || "dom");
    if (ps.since === null || ps.key !== k || ps.vis !== visChars || ps.th !== thChars) { Object.assign(ps, { key: k, vis: visChars, th: thChars, since: now }); return false; }
    return now - ps.since >= Math.max(6000, Number(holder.charVelocityWindowMs) || 0);
  };
  const checkZombieStallAndClickStop = (visChars, thChars, opts = {}) => {
    const banner = rt.detectZombieReconnectBanner(), stopBtn = rt.getVisibleStopButton(), m = P.mon() || {};
    if (!banner || !stopBtn) { if (m) Object.assign(m, { _zombieSinceTs: null, _zombiePolls: 0 }); return { detected: false, recovered: false, banner: "" }; }
    const now = C.nowTs(), rawGrace = opts?.zombieGraceMs ?? rt.zombieReconnectGraceMs, graceMs = Number.isFinite(Number(rawGrace)) ? Math.max(0, Number(rawGrace)) : 3000;
    const reqPolls = Math.max(2, Number(opts?.zombieConfirmPolls ?? rt.zombieConfirmPolls) || 2);
    if (!m._zombieSinceTs || m._zombieVis !== visChars || m._zombieTh !== thChars) Object.assign(m, { _zombieSinceTs: now, _zombieVis: visChars, _zombieTh: thChars, _zombiePolls: 1 });
    else m._zombiePolls = (Number(m._zombiePolls) || 1) + 1;
    if (m._zombiePolls >= reqPolls && now - m._zombieSinceTs >= graceMs && (!m._zombieStopClickedAt || now - m._zombieStopClickedAt >= 2000)) {
      A.recordStopFlight("zombie_reconnect_poll", banner + " (polls=" + m._zombiePolls + ")"); A.clickEl(stopBtn);
      Object.assign(m, { _zombieStopClickedAt: now, _zombieSinceTs: null, _zombiePolls: 0 }); return { detected: true, recovered: true, banner };
    }
    return { detected: true, recovered: false, banner };
  };
  const clearWedgedStopOnce = (errV, turnKey, visChars) => {
    const m = P.mon() || {}, wKey = String(turnKey || "pre") + ":" + String(visChars || 0), stopBtn = errV.wedgedStopDetected ? rt.getVisibleStopButton() : null;
    if (errV.wedgedStopDetected && errV.stoppedBannerText && !errV.activeErrorTexts.includes(errV.stoppedBannerText)) errV.activeErrorTexts.push(errV.stoppedBannerText);
    if (!errV.wedgedStopDetected || !stopBtn || m._wedgedStopClearedKey === wKey) return false;
    m._wedgedStopClearedKey = wKey; A.recordStopFlight("wedged_stopped_banner", (errV.stoppedBannerText || "You stopped this response") + " key=" + wKey); A.clickEl(stopBtn); return true;
  };
  const recoverZombieStreamIfStalled = async (opts = {}) => {
    const dArg = opts?.doc || null, poll = Math.max(20, Number(opts?.pollMs) || 150), sample = () => { const r = (rt.getModelResponses?.() || []).pop() || null; return r ? (rt.extractCleanFullTurnText?.(r)?.length || 0) + ":" + rt.getThoughtCharsForTurn(r) : "0:0"; };
    const b0 = rt.detectZombieReconnectBanner(dArg); if (!b0 || !rt.getVisibleStopButton?.()) return { recovered: false, bannerText: b0, pageState: rt.getPageState?.() || "IDLE" };
    const sig0 = sample(); await A.sleepMs(poll); const banner = rt.detectZombieReconnectBanner(dArg), stopBtn = rt.getVisibleStopButton?.();
    if (!banner || !stopBtn || sample() !== sig0) return { recovered: false, bannerText: banner, pageState: rt.getPageState?.() || "IDLE" };
    A.recordStopFlight("zombie_reconnect_recover", banner); A.clickEl(stopBtn);
    for (const cap = Number.isFinite(Number(opts?.idleTimeoutMs)) ? Math.max(0, Number(opts.idleTimeoutMs)) : 8000, t0 = C.nowTs(); C.nowTs() - t0 < cap && rt.isStopButtonVisible?.(); ) await A.sleepMs(poll);
    if (rt.stateMonitor) Object.assign(rt.stateMonitor, { _zombieStopClickedAt: C.nowTs(), _zombieSinceTs: null, _zombiePolls: 0 });
    return { recovered: !rt.isStopButtonVisible?.(), bannerText: banner, pageState: rt.getPageState?.() || "IDLE" };
  };
  const getPageState = () => {
    const ST = P.S(), m = P.mon();
    if (rt.isFileUploadInProgress?.()) return m ? m.recordTransition(ST.UPLOADING) : ST.UPLOADING;
    const latched = m?.activeSubmissionBaseline || m?._activeBaseline || null;
    if (latched) { const p = rt.pollTurnStreamState(latched); return p.pageState === ST.COMPLETE ? (m ? m.recordTransition(ST.IDLE) : ST.IDLE) : p.pageState; }
    const prior = m?.currentState || ST.IDLE, replay = Boolean(rt.isReplaySendFlagActive?.()), { domVis, domTh, domKey } = P.sampleLast();
    const zAmb = checkZombieStallAndClickStop(domVis, domTh), resps = rt.getModelResponses?.() || [], lastR = resps.length ? resps[resps.length - 1] : null;
    let stopVis = rt.isStopButtonVisible();
    const lastBar = Boolean(lastR && rt.hasBottomActionBar(lastR)), lastClean = lastR ? rt.extractCleanFullTurnText(lastR) : "";
    let thAct = lastR ? rt.inspectTurnThinkingState(lastR, { cleanText: lastClean, visibleChars: lastClean.length, stopVisible: stopVis, hasBottomActionBar: lastBar }).thinkingActive : C.isPreMountThinkingVisible();
    let ambCheck = A.classifyTurnErrorsAndQuota({ turnEl: lastR, cleanText: lastClean, hasNewModelTurn: Boolean(lastR), stopVisible: stopVis, thinkingActive: thAct });
    if (clearWedgedStopOnce(ambCheck, domKey, lastClean.length)) stopVis = rt.isStopButtonVisible();
    const errClr = Boolean(evalErrorStopAutoClear(domKey, lastClean, Boolean(rt._streamMd?.turnHasCodeBlocks?.(lastR, lastClean)), stopVis, Boolean(ambCheck.activeErrorTexts.length > 0 || ambCheck.inlineErrorDetected || ambCheck.quotaErrorDetected || ambCheck.uploadSessionErrorDetected), replay)?.cleared);
    if (errClr) { stopVis = false; thAct = false; ambCheck = A.classifyTurnErrorsAndQuota({ turnEl: lastR, cleanText: lastClean, hasNewModelTurn: Boolean(lastR), stopVisible: false, thinkingActive: false }); }
    if (isPhantomStopIdle(domKey, domVis, domTh, stopVis, lastBar, thAct || replay || ambCheck.wedgedStopDetected)) stopVis = false;
    const ssAmb = rt.evalStuckStopPassive ? rt.evalStuckStopPassive(domKey, domVis, domTh, stopVis, lastBar, lastClean, Boolean(!lastR || replay || zAmb.detected || ambCheck.wedgedStopDetected || ambCheck.quotaErrorDetected || ambCheck.uploadSessionErrorDetected)) : { detected: false };
    if (ssAmb.detected) { stopVis = false; thAct = false; }
    let ambErr = (ambCheck.wedgedStopDetected || (errClr && ambCheck.streamErrorDetected)) ? ST.ERROR_STREAM : (errClr && (ambCheck.uploadSessionErrorDetected || ambCheck.quotaErrorDetected) ? P.pickErrState(ambCheck, ST) : "");
    if (!ambErr) for (const txt of rt.getOutsideAlertTexts()) { const k = A.classifyPreMountAlertText ? A.classifyPreMountAlertText(txt) : (rt.isQuotaErrorText(txt) ? ST.ERROR_QUOTA : ""); if (k) { ambErr = ST[k] || k; break; } }
    let st = replay ? ST.SUBMITTED_PRE_MOUNT : (ambCheck.wedgedStopDetected ? ST.ERROR_STREAM : ((thAct && lastClean.length === 0) ? ST.THINKING : (stopVis || thAct ? ST.STREAMING : (ambErr || ST.IDLE))));
    const ev = m?.evalVelocityAndAutoHeal ? m.evalVelocityAndAutoHeal({ turnKey: domKey, vis: domVis, th: domTh, stopVis, thinkAct: st === ST.THINKING || (st === ST.STREAMING && !stopVis), uploadAct: false, replayAct: replay, hasNewModel: false, hasErr: Boolean(ambErr), stoppedBannerDetected: ambCheck.stoppedBannerDetected, prior }) : { velActive: false, healed: false };
    if (ev.velActive && !ssAmb.detected && st === ST.IDLE) st = ST.STREAMING; else if (ev.healed && (st === ST.STREAMING || st === ST.SUBMITTED_PRE_MOUNT)) st = ST.IDLE;
    return m ? m.recordTransition(st) : st;
  };
  const waitUntilGeminiIdle = async (maxWaitMs = 45000) => {
    const ST = P.S(), start = C.nowTs(); let lastBusy = ST.STREAMING;
    while (C.nowTs() - start < maxWaitMs) {
      if (rt.detectZombieReconnectBanner() && rt.isStopButtonVisible()) await recoverZombieStreamIfStalled({ idleTimeoutMs: Math.min(4000, Math.max(200, maxWaitMs - (C.nowTs() - start))) });
      const cur = getPageState();
      if (cur !== ST.STREAMING && cur !== ST.THINKING && cur !== ST.UPLOADING && cur !== ST.SUBMITTED_PRE_MOUNT) return cur;
      lastBusy = cur; await A.sleepMs(600);
    }
    throw new Error("Gemini is still busy (" + lastBusy + ") on a previous response.");
  };
  return Object.assign(rt, { _stopRecovery: { checkZombieStallAndClickStop, clearWedgedStopOnce, isPhantomStopIdle, evalErrorStopAutoClear }, evalErrorStopAutoClear, recoverZombieStreamIfStalled, getPageState, waitUntilGeminiIdle });
}

const _STREAM_STAGES = [_installStopAndThinkingStage, _installAlertsAndZombieStage, _installMarkdownExtractStage, _installBaselineAndPollStage, _installPageStateAndIdleStage];

function _buildSerializedStreamSource() {
  const calls = _STREAM_STAGES.map((fn) => "  (" + _NATIVE_FN_TO_STRING.call(fn) + ")(rt);");
  return "function installMainWorldStreamAndStopRuntime(targetRt) {\n  const rt = targetRt || ((typeof window !== 'undefined' && window) ? (window.__WMC_GEMINI_RUNTIME__ = window.__WMC_GEMINI_RUNTIME__ || {}) : {});\n" + calls.join("\n") + "\n  return rt.version || '1.5.0';\n}";
}

Object.defineProperty(_installStopAndThinkingStage, "toString", { configurable: true, value: _buildSerializedStreamSource });
const _LOCAL_STREAM = _installAlertsAndZombieStage(_installStopAndThinkingStage({}));

/** Encapsulates Stage-4 MAIN-world stream polling, turn Markdown extraction, and zombie-stream Stop recovery. */
export class GeminiStreamAndStopRuntime {
  /** Detects an active non-code Reconnecting to response banner in doc and returns its text or empty string. */
  static detectZombieReconnectBanner(doc = globalThis.document) {
    return _LOCAL_STREAM.detectZombieReconnectBanner(doc);
  }
  /** Returns the self-contained Stage-4 MAIN-world bootstrap function with zero ES6 closures. */
  static getMainWorldBootstrap() { return _installStopAndThinkingStage; }
  /** Returns the ordered array of native Stage-4 MAIN-world bootstrap functions. */
  static getMainWorldBootstraps() { return _STREAM_STAGES.slice(); }
  /** Installs Stage-4 stream, stop, Markdown, and zombie-recovery helpers onto targetRt or window. */
  static installInCurrentContext(targetRt = null) {
    const rt = targetRt || (typeof globalThis.window !== "undefined" && globalThis.window ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {}) : {});
    for (const stageFn of _STREAM_STAGES) stageFn(rt);
    return rt.version || "1.5.0";
  }
}
