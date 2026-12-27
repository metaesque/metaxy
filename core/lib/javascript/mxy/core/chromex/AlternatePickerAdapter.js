import { GeminiUiAnomalySerializer } from "./GeminiUiAnomalySerializer.js";
import { GeminiModelCatalogScraper } from "./GeminiModelCatalogScraper.js";
import { PickerClosedPillResolver } from "./PickerClosedPillResolver.js";
import { PickerSubmenuHelper } from "./PickerSubmenuHelper.js";

const _installAltPickerDomStage = function installAltPickerDomStage(targetKernel) {
  const MAX_LABEL_CHARS = 80;
  const EMAIL_REDACT_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi;
  const MODEL_PREFIX_RE = /\b(?:gemini\s+)?(?:4(?:\.0)?|3\.5|3\.1|2\.5)\s+(?=(?:carbon|neon|argon|hydrogen|helium|flash|lite|auto)\b)/gi;
  const ICON_TAGS = new Set(["MAT-ICON", "GEM-ICON", "SVG", "STYLE", "SCRIPT"]);
  const ICON_TXT_RE = /\b(?:keyboard_arrow_down|arrow_drop_down|expand_more|chevron_right)\b/gi;
  const CHAT_TAGS = new Set(["USER-QUERY", "MODEL-RESPONSE", "MESSAGE-CONTENT", "MODEL-THOUGHTS", "CODE-BLOCK", "EXECUTABLE-CODE", "CODE-EXECUTION", "CODE-EXECUTION-RESULT", "TOOL-CODE", "PRE", "CODE", "SCRIPT", "STYLE", "SVG", "PATH", "NOSCRIPT"]);
  const NAV_TAGS = new Set(["BARD-SIDENAV", "SIDE-NAVIGATION-V2", "MAT-SIDENAV", "NAV", "ASIDE"]);
  const FAM_TOKENS = ["carbon", "neon", "argon", "hydrogen", "helium", "flash", "lite"];
  const sanitizeShortText = (raw, maxLen = MAX_LABEL_CHARS) => {
    const cap = Number(maxLen) > 0 ? Number(maxLen) : MAX_LABEL_CHARS;
    const s = String(raw || "").replace(/[\u200b\u00a0\r\n\t]+/g, " ").replace(/\s+/g, " ").replace(EMAIL_REDACT_RE, "[redacted-email]").trim();
    return !s ? "" : s.length > cap ? s.slice(0, cap) : s;
  };
  const normalizeModelText = (raw) => String(raw || "").replace(/[-_]+/g, " ").replace(MODEL_PREFIX_RE, "").replace(/\s+/g, " ").trim();
  const normalizeThinkingSpec = (rawTarget) => {
    const clean = String(rawTarget || "").trim().replace(/^\[+|\]+$/g, "").toUpperCase();
    if (!clean || clean === "NONE") return null;
    if (clean === "XHIGH" || clean === "EXTRA HIGH" || clean === "X-HIGH") return { gear: "XHIGH", token: "extra high", display: "Extra High", matchRe: /\b(?:extra\s+high|xhigh|x-high)\b/i };
    if (clean === "HIGH") return { gear: "HIGH", token: "high", display: "High", matchRe: /\bhigh\b/i };
    if (clean === "MED" || clean === "MEDIUM") return { gear: "MED", token: "medium", display: "Medium", matchRe: /\b(?:medium|med)\b/i };
    if (clean === "LOW") return { gear: "LOW", token: "low", display: "Low", matchRe: /\blow\b/i };
    return clean === "MINIMAL" ? { gear: "LOW", token: "minimal", display: "Minimal", matchRe: /\bminimal\b/i } : null;
  };
  const scrubXhigh = (s) => String(s || "").replace(/\b(?:extra\s+high|xhigh|x-high)\b/gi, " ");
  const matchesSpecToken = (lowerText, spec) => Boolean(spec && (spec.matchRe || new RegExp("\\b" + spec.token + "\\b", "i")).test(String(lowerText || "")));
  const matchesWrongLevel = (lowerText, spec) => {
    if (!spec) return false;
    const base = String(lowerText || ""), scan = spec.gear === "XHIGH" ? scrubXhigh(base) : base;
    const allLevels = ["extra\\s+high", "xhigh", "x-high", "high", "medium", "med", "low", "minimal"];
    const own = spec.gear === "XHIGH" ? ["extra\\s+high", "xhigh", "x-high"] : spec.gear === "MED" ? ["medium", "med"] : [spec.token];
    return new RegExp("\\b(" + allLevels.filter((t) => !own.includes(t)).join("|") + ")\\b", "i").test(scan);
  };
  const parseModelAndLevelTarget = (rawTarget, opts = {}) => {
    const explicitM = String(opts?.model || "").trim(), rawStr = String(rawTarget || "").trim().replace(/^\[+|\]+$/g, "").trim();
    if (explicitM) return { model: explicitM, spec: normalizeThinkingSpec(rawStr || opts?.gear || "") };
    const mSplit = rawStr.match(/^(.+?)\s+(extra\s+high|xhigh|x-high|high|medium|med|low|minimal)$/i);
    if (mSplit) return { model: mSplit[1].trim(), spec: normalizeThinkingSpec(mSplit[2]) };
    const asSpec = normalizeThinkingSpec(rawStr);
    return asSpec ? { model: "", spec: asSpec } : { model: rawStr, spec: normalizeThinkingSpec(opts?.gear || "") };
  };
  const getClassTokens = (el) => String((el?.getAttribute && el.getAttribute("class")) || el?.className || "").split(/\s+/).filter(Boolean);
  const queryAllSafe = (root, sel) => { if (!root || typeof root.querySelectorAll !== "function") return []; try { return Array.from(root.querySelectorAll(sel)); } catch (_) { return []; } };
  const isDocRoot = (n) => Boolean(n && typeof n === "object" && (n.nodeType === 9 || String(n.tagName || "").toUpperCase() === "DOCUMENT" || (n.documentElement && n !== n.documentElement)));
  const isElementVisible = (el) => {
    if (!el || typeof el !== "object") return false;
    for (let cur = el; cur && typeof cur === "object" && !isDocRoot(cur); cur = cur.parentElement || cur.parent || null) {
      if (cur.visible === false || cur.hidden === true || cur.getAttribute?.("aria-hidden") === "true" || cur.hasAttribute?.("hidden")) return false;
    }
    if (typeof el.getBoundingClientRect !== "function") return true;
    const r = el.getBoundingClientRect();
    if (r && (r.width > 0 || r.height > 0)) return true;
    const tag = String(el.tagName || "").toUpperCase(), cls = getClassTokens(el);
    const isWrap = el.displayContents || (tag.includes("-") && !CHAT_TAGS.has(tag) && !NAV_TAGS.has(tag) && !ICON_TAGS.has(tag)) || cls.includes("side-nav-menu-button") || cls.includes("with-pill-ui") || cls.includes("mode-picker-in-header");
    return Boolean(isWrap && Array.from(el.children || []).some(isElementVisible));
  };
  const isElementDisabled = (el) => Boolean(el && typeof el === "object" && (el.disabled === true || String(el.getAttribute?.("aria-disabled") || "").toLowerCase() === "true" || el.hasAttribute?.("disabled") || getClassTokens(el).some((c) => c === "disabled" || c === "mat-mdc-button-disabled")));
  const isElementSelected = (el) => {
    if (!el || typeof el !== "object") return false;
    const ac = String(el.getAttribute?.("aria-checked") || "").toLowerCase(), as = String(el.getAttribute?.("aria-selected") || "").toLowerCase();
    if (ac === "false" || as === "false") return false;
    if (ac === "true" || as === "true" || String(el.getAttribute?.("aria-pressed") || "").toLowerCase() === "true") return true;
    return Boolean(el.checked === true || el.selected === true || getClassTokens(el).some((c) => c === "selected" || c === "is-selected" || c === "mat-button-toggle-checked" || c === "mdc-segmented-button--selected"));
  };
  const isExplicitModeSwitcher = (el) => {
    for (let c = el; c && typeof c === "object" && !isDocRoot(c); c = c.parentElement || c.parent || null) {
      const t = String(c.tagName || "").toUpperCase(), dt = String(c.getAttribute?.("data-test-id") || ""), cls = getClassTokens(c);
      if (CHAT_TAGS.has(t) || c.getAttribute?.("id") === "wmc-gemx-root" || (c.getAttribute && c.getAttribute("data-gemx-injected") !== null)) return false;
      if (["BARD-MODE-SWITCHER", "MODEL-PICKER", "MODEL-SWITCHER", "LUMINOUS-MODE-SWITCHER"].includes(t) || /(?:bard-mode|mode-menu|(?:mode|model)-(?:switcher|picker))/i.test(dt) || cls.includes("mode-picker-in-header") || cls.includes("sparkle-in-header")) return true;
    }
    return false;
  };
  const isInsideChatOrInjected = (el) => {
    const explicitSw = isExplicitModeSwitcher(el);
    if (!explicitSw && el?.closest?.("bard-sidenav, side-navigation-v2, mat-sidenav, nav, aside, .conversations-container, .sidenav-with-history-container")) return true;
    for (let cur = el; cur && typeof cur === "object"; cur = cur.parentElement || cur.parent || null) {
      const t = String(cur.tagName || "").toUpperCase(), cls = getClassTokens(cur);
      if (CHAT_TAGS.has(t) || (!explicitSw && NAV_TAGS.has(t)) || cur.getAttribute?.("id") === "wmc-gemx-root" || (cur.getAttribute && cur.getAttribute("data-gemx-injected") !== null) || cls.some((c) => c === "markdown" || c === "thoughts-container" || (!explicitSw && (c === "conversations-container" || c === "sidenav-with-history-container")))) return true;
    }
    return false;
  };
  const isComposerNode = (el) => Boolean(el && typeof el === "object" && (["RICH-TEXTAREA", "TEXTAREA"].includes(String(el.tagName || "").toUpperCase()) || getClassTokens(el).some((c) => c === "ql-editor" || c === "ql-container") || String(el.getAttribute?.("contenteditable") || "").toLowerCase() === "true" || String(el.getAttribute?.("role") || "").toLowerCase() === "textbox"));
  const isAttachmentNode = (el) => {
    for (let cur = el; cur && typeof cur === "object"; cur = cur.parentElement || cur.parent || null) {
      const tag = String(cur.tagName || "").toUpperCase(), dt = String(cur.getAttribute?.("data-test-id") || "").toLowerCase();
      if (["UPLOADER-FILE-PREVIEW", "FILE-PREVIEW", "ATTACHMENT-CHIP"].includes(tag) || (tag === "INPUT" && String(cur.getAttribute?.("type") || "").toLowerCase() === "file") || dt.includes("attachment") || dt.includes("file-preview") || getClassTokens(cur).some((c) => /file-preview|attachment-chip|upload-chip|uploader-file/i.test(c))) return true;
    }
    return false;
  };
  const isDirectPtTile = (n) => Boolean(n && typeof n === "object" && (getClassTokens(n).some((c) => c === "pt-tile" || c === "ptable-grid") || n.hasAttribute?.("data-num")));
  const isPeriodicTableTile = (el) => { for (let c = el; c && typeof c === "object"; c = c.parentElement || c.parent || null) if (isDirectPtTile(c)) return true; return false; };
  const hasPtTileDescendant = (el) => queryAllSafe(el, ".pt-tile").some(isDirectPtTile);
  const hasDirectOrb = (n) => Boolean(n && typeof n === "object" && (n.hasAttribute?.("data-orb") || getClassTokens(n).some((c) => c === "pt-tile" || c.includes("element-orb") || c.includes("ptable-orb"))));
  const hasOrbMarker = (el) => hasDirectOrb(el) || queryAllSafe(el, "[data-orb], .pt-tile").some(hasDirectOrb);
  const isIconNode = (n) => Boolean(n && typeof n === "object" && (ICON_TAGS.has(String(n.tagName || "").toUpperCase()) || getClassTokens(n).some((c) => c === "material-icons" || c === "google-symbols")));
  const collectSpacedText = (node, norm) => {
    if (!node || typeof node !== "object" || isIconNode(node)) return "";
    if (node.childNodes && node.childNodes.length > 0) return norm(Array.from(node.childNodes).map((c) => (c?.nodeType === 3 ? norm(c.nodeValue) : c?.nodeType === 1 ? collectSpacedText(c, norm) : "")).filter(Boolean).join(" "));
    if (Array.isArray(node.children) && node.children.length > 0) return norm([norm(node._text), ...node.children.map((c) => collectSpacedText(c, norm))].filter(Boolean).join(" "));
    return norm(String(node.textContent || node.innerText || "").replace(ICON_TXT_RE, " "));
  };
  const extractSafeElementText = (el) => {
    if (!el || typeof el !== "object" || isInsideChatOrInjected(el) || isComposerNode(el) || isAttachmentNode(el)) return "";
    const norm = (v) => String(v || "").replace(/[\u200b\u00a0\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
    let aria = norm(el.getAttribute?.("aria-label"));
    if (!aria && (["GEM-BUTTON", "BARD-MODE-SWITCHER"].includes(String(el.tagName || "").toUpperCase()) || el.getAttribute?.("data-test-id") === "bard-mode-menu-button")) {
      const inner = queryAllSafe(el, 'button, [role="button"]').find((b) => norm(b.getAttribute?.("aria-label")));
      aria = inner ? norm(inner.getAttribute?.("aria-label")) : "";
    }
    const txt = collectSpacedText(el, norm);
    if (aria && txt) { const aL = aria.toLowerCase(), tL = txt.toLowerCase(); return aL.includes(tL) ? aria : tL.includes(aL) ? txt : txt + " " + aria; }
    return txt || aria;
  };
  const clickElementCompat = (el, rt) => {
    if (!el || isPeriodicTableTile(el)) return false;
    if (typeof window !== "undefined" && typeof window?.getComputedStyle === "function" && typeof MouseEvent === "function" && typeof rt?.dispatchRealCoordinateClick === "function") { try { rt.dispatchRealCoordinateClick(el); return true; } catch (_) {} }
    if (typeof el.click === "function") { el.click(); return true; }
    if (typeof el.dispatchEvent === "function") { try { el.dispatchEvent(typeof MouseEvent === "function" ? new MouseEvent("click", { bubbles: true, cancelable: true }) : typeof Event === "function" ? new Event("click", { bubbles: true, cancelable: true }) : { type: "click", bubbles: true }); return true; } catch (_) {} }
    return false;
  };
  const dispatchEscapeCompat = (doc, targetEl) => {
    const init = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true };
    const mkEvt = () => { if (typeof KeyboardEvent === "function") { try { return new KeyboardEvent("keydown", init); } catch (_) {} } if (typeof Event === "function") { try { return Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), init); } catch (_) {} } return Object.assign({ type: "keydown" }, init); };
    for (const n of [targetEl, doc].filter(Boolean)) n?.dispatchEvent?.(mkEvt());
  };
  const mkRes = (verified, adapter, statusCode, quotaDowngraded, pageState, activeSummary, logMsg, extra) => Object.assign({ verified, adapter, statusCode, quotaDowngraded, pageState, activeSummary, logMsg }, extra || {});
  const host = targetKernel || (typeof window !== "undefined" && window ? (window.__WMC_GEMINI_PICKER_IDENTITY__ = window.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  return Object.assign(host, {
    MAX_LABEL_CHARS, FAM_TOKENS, sanitizeShortText, normalizeModelText, normalizeThinkingSpec, matchesSpecToken, matchesWrongLevel, parseModelAndLevelTarget,
    getClassTokens, queryAllSafe, isElementVisible, isElementDisabled, isElementSelected, isExplicitModeSwitcher, isInsideChatOrInjected, isComposerNode,
    isAttachmentNode, isPeriodicTableTile, hasPtTileDescendant, hasOrbMarker, extractSafeElementText, clickElementCompat, dispatchEscapeCompat, mkRes,
  });
};

const _installAltPickerSleepAndScanStage = function installAltPickerSleepAndScanStage(targetKernel) {
  const host = targetKernel || (typeof window !== "undefined" && window ? (window.__WMC_GEMINI_PICKER_IDENTITY__ = window.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  const FAST_QUOTA_RE = /\b(flash|lite|quick\s+answers)\b/i;
  const HAS_FAM_RE = /\b(?:carbon|neon|argon|hydrogen|helium|flash|lite|pro|gemini)\b/i;
  const bindHostCallable = (fn, receiver) => {
    if (typeof fn !== "function") return null;
    const recv = receiver && (typeof receiver === "object" || typeof receiver === "function") ? receiver : globalThis;
    return (...args) => Reflect.apply(fn, recv, args);
  };
  const isDocHidden = (d) => Boolean(d && (d.hidden === true || d.visibilityState === "hidden"));
  const matchesClosedPillLevel = (lowerText, spec) => {
    if (!spec) return true;
    const low = String(lowerText || "").toLowerCase();
    return Boolean(low && !host.matchesWrongLevel(low, spec) && (host.matchesSpecToken(low, spec) || (spec.gear === "LOW" && HAS_FAM_RE.test(low))));
  };
  const ensureHiddenSleepAndRafBridge = (win) => {
    if (!win || typeof win !== "object") return null;
    const setFn = bindHostCallable(win.setTimeout, win) || bindHostCallable(globalThis?.setTimeout, globalThis);
    const clrFn = bindHostCallable(win.clearTimeout, win) || bindHostCallable(globalThis?.clearTimeout, globalThis);
    if (typeof setFn !== "function") return null;
    let st = win.__WMC_HIDDEN_SLEEP_STATE__;
    if (st?.disarmed) { if (win.__WMC_GEMINI_RUNTIME__) Object.assign(win.__WMC_GEMINI_RUNTIME__, { _sleep: st.bridgeSleep, sleep: st.bridgeSleep, teardownSleepBridge: st.disarm }); return st; }
    if (!st || !st.__v3visRaf) {
      const pending = st?.pending instanceof Map ? st.pending : new Map(), activeRafs = st?.activeRafs instanceof Set ? st.activeRafs : new Set();
      let seq = 0, rafSeq = 200000;
      const getDoc = () => win.document || (typeof document !== "undefined" ? document : null);
      const getEvt = () => win.CustomEvent || (typeof CustomEvent === "function" ? CustomEvent : null);
      const doneTargets = [], stateObj = { disarmed: false, pending, activeRafs, doneTargets };
      const needsRafBridge = () => !stateObj.disarmed && isDocHidden(getDoc());
      const canBridge = (ms) => Boolean(needsRafBridge() && Number(ms) >= 5 && getDoc()?.documentElement?.getAttribute?.("data-wmc-gemx-sleep-bridge") === "1" && typeof getEvt() === "function");
      const rawOrigRaf = st?.rawOrigRaf || st?.origRaf || (win.requestAnimationFrame !== st?.bridgedRaf ? win.requestAnimationFrame : null);
      const rawOrigCaf = st?.rawOrigCaf || st?.origCaf || (win.cancelAnimationFrame !== st?.bridgedCaf ? win.cancelAnimationFrame : null);
      const origRaf = bindHostCallable(rawOrigRaf, win), origCaf = bindHostCallable(rawOrigCaf, win);
      const disarm = () => {
        if (stateObj.disarmed) return;
        stateObj.disarmed = true;
        for (const t of doneTargets) t?.removeEventListener?.("wmc:gemx-sleep-done", stateObj.onSleepDone);
        doneTargets.length = 0;
        win.__WMC_SLEEP_DONE_LISTENER__ = false; win.__WMC_SLEEP_DONE_V3_LISTENER__ = false; win.__WMC_RAF_UNTHROTTLED__ = false;
        if (win.requestAnimationFrame === stateObj.bridgedRaf) { if (rawOrigRaf) win.requestAnimationFrame = rawOrigRaf; else delete win.requestAnimationFrame; }
        if (win.cancelAnimationFrame === stateObj.bridgedCaf) { if (rawOrigCaf) win.cancelAnimationFrame = rawOrigCaf; else delete win.cancelAnimationFrame; }
        for (const [k, item] of Array.from(pending.entries())) { pending.delete(k); if (typeof clrFn === "function") clrFn(item.fb); setFn(item.cb, Math.max(0, (item.dueAt || 0) - Date.now())); }
      };
      const onSleepDone = (ev) => {
        let det = ev?.detail && typeof ev.detail === "object" ? ev.detail : null;
        if (!det && typeof ev?.detail === "string") { try { det = JSON.parse(ev.detail); } catch (_) {} }
        const key = (det && det.reqId) || getDoc()?.documentElement?.getAttribute?.("data-wmc-sleep-done") || "";
        const e = key ? pending.get(key) : null;
        if (e) { pending.delete(e.id || key); if (typeof clrFn === "function") clrFn(e.fb); e.cb(); }
        if (det && (det.contextInvalidated === true || det.teardown === true)) disarm();
      };
      const bindDone = (t) => {
        if (!t || typeof t.addEventListener !== "function" || doneTargets.includes(t)) return;
        if (st?.onSleepDone) t.removeEventListener?.("wmc:gemx-sleep-done", st.onSleepDone);
        t.addEventListener("wmc:gemx-sleep-done", onSleepDone);
        doneTargets.push(t);
      };
      bindDone(win);
      bindDone(getDoc());
      if (doneTargets.length > 0) { win.__WMC_SLEEP_DONE_LISTENER__ = true; win.__WMC_SLEEP_DONE_V3_LISTENER__ = true; }
      const bridgeSleep = (ms) => {
        const delay = Math.max(0, Number(ms) || 0);
        if (stateObj.disarmed || !canBridge(delay)) return new Promise((r) => setFn(r, delay));
        return new Promise((onDone) => {
          const d = getDoc(), Evt = getEvt(), id = "slp-pk-" + (++seq) + "-" + Date.now(), payload = JSON.stringify({ reqId: id, ms: delay });
          pending.set(id, { id, cb: onDone, fb: setFn(() => pending.delete(id) && onDone(), delay + 5000), dueAt: Date.now() + delay });
          d?.documentElement?.setAttribute?.("data-wmc-sleep-req", payload);
          (typeof d?.dispatchEvent === "function" ? d : win)?.dispatchEvent?.(new Evt("wmc:gemx-sleep-req", { bubbles: true, detail: payload }));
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
      st = Object.assign(stateObj, { bridgeSleep, origRaf, origCaf, rawOrigRaf, rawOrigCaf, bridgedRaf, bridgedCaf, needsRafBridge, disarm, onSleepDone, __v2dr5ms: true, __v2cr5ms: true, __v3visRaf: true });
      win.__WMC_HIDDEN_SLEEP_STATE__ = st; win.__WMC_SLEEP_BRIDGE_FN__ = bridgeSleep;
    }
    if (!st.disarmed && st.bridgedRaf && win.requestAnimationFrame !== st.bridgedRaf) { win.requestAnimationFrame = st.bridgedRaf; win.cancelAnimationFrame = st.bridgedCaf; }
    if (win.__WMC_GEMINI_RUNTIME__) Object.assign(win.__WMC_GEMINI_RUNTIME__, { _sleep: st.bridgeSleep, sleep: st.bridgeSleep, teardownSleepBridge: st.disarm, __hiddenSleepPatchedV2C1: true, __hiddenSleepPatchedV2DR: true, __hiddenSleepPatchedV2CR: true, __hiddenSleepPatchedV3VisRaf: true });
    return st;
  };
  const sleepCompat = (ms, rt, doc) => {
    const delay = Math.max(0, Number(ms) || 0);
    if (typeof rt?.sleep === "function") return rt.sleep(delay);
    if (typeof rt?._sleep === "function") return rt._sleep(delay);
    const winRef = doc?.defaultView || (typeof window !== "undefined" ? window : null);
    const docRef = doc || winRef?.document || (typeof document !== "undefined" ? document : null);
    if (winRef && (!doc || !winRef.document || doc === winRef.document)) {
      const fn = winRef.__WMC_SLEEP_BRIDGE_FN__ || (!winRef.__WMC_HIDDEN_SLEEP_STATE__?.disarmed && isDocHidden(docRef) && delay >= 5 && docRef?.documentElement?.getAttribute?.("data-wmc-gemx-sleep-bridge") === "1" ? ensureHiddenSleepAndRafBridge(winRef)?.bridgeSleep : null);
      if (typeof fn === "function") return fn(delay);
    }
    const setFn = bindHostCallable(winRef?.setTimeout, winRef) || bindHostCallable(globalThis?.setTimeout, globalThis);
    return setFn ? new Promise((r) => setFn(r, delay)) : Promise.resolve();
  };
  return Object.assign(host, { FAST_QUOTA_RE, bindHostCallable, matchesClosedPillLevel, ensureHiddenSleepAndRafBridge, sleepCompat });
};

const _installAltPickerPeriodicTableStage = function installAltPickerPeriodicTableStage(targetKernel) {
  const host = targetKernel || (typeof window !== "undefined" && window ? (window.__WMC_GEMINI_PICKER_IDENTITY__ = window.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  const EFFORT_HINT_RE = /\b(thinking|effort|reasoning|extra\s+high|xhigh|low|medium|high|minimal)\b/i;
  const PICKER_SUB_RE = /\b(?:thinking|effort|reasoning|model|mode|level|depth|budget|pro|carbon|neon|argon|hydrogen|helium|gemini)\b/i;
  const NON_PICKER_SUB_RE = /\b(?:share(?:\s+conversation)?|files\s+in\s+this\s+chat|more(?:\s+options|\s+actions)?|export|delete|pin|rename|copy\s+link|report|settings|activity)\b/i;
  const ORB_ONLY_RE = /\b(hydrogen|helium|carbon|neon|vaulted|banana|periodic\s+table)\b/i, FAM_ONLY_RE = /\b(?:carbon|neon|argon|hydrogen|helium)\b/i;
  const OPTION_ROLES = new Set(["menuitemradio", "menuitem", "option", "radio", "tab", "button"]), OVERLAY_ROLES = new Set(["dialog", "listbox", "menu"]);
  const TOP_BAR_TAGS = new Set(["HEADER", "TOP-BAR-ACTIONS", "CONVERSATION-ACTIONS"]);
  const TOP_BAR_EXCL_SEL = "header, top-bar-actions, conversation-actions, .top-bar-actions, .conversation-actions";
  const OVERLAY_EXCL_SEL = 'gem-menu, \x5brole="menu"\x5d, \x5brole="listbox"\x5d, .cdk-overlay-pane, .cdk-overlay-popover';
  const NON_PICKER_ARIA_SEL = '\x5baria-label*="more" i\x5d, \x5baria-label*="options" i\x5d, \x5baria-label*="share" i\x5d';
  const isSubmenuRowCompat = (el, txt) => {
    const fn = host.isThinkingSubmenuRow || (typeof window !== "undefined" ? window.__WMC_GEMINI_RUNTIME__?.isThinkingSubmenuRow : null);
    return typeof fn === "function" ? Boolean(fn(el) || fn(txt)) : /\bthinking\s+(?:level|depth|effort)\b/i.test(String(txt || ""));
  };
  const isDirectPtModalNode = (el) => Boolean(el && typeof el === "object" && (String(el.tagName || "").toUpperCase() === "PERIODIC-TABLE-EASTER-EGG" || host.getClassTokens(el).includes("ptable-modal") || String(el.getAttribute?.("aria-label") || "").toLowerCase().includes("periodic table")));
  const isPtModalVisible = (el) => host.isElementVisible(el) || (isDirectPtModalNode(el) && !el.hidden && el.visible !== false && el.getAttribute?.("aria-hidden") !== "true" && host.queryAllSafe(el, ".ptable-modal, .ptable-header, .ptable-grid, .pt-tile, button").some(host.isElementVisible));
  const findOpenPeriodicTableModal = (doc) => {
    const cands = host.queryAllSafe(doc, 'periodic-table-easter-egg, .ptable-modal, .ptable-grid, [role="dialog"][aria-label*="Periodic Table" i], [role="dialog"]').filter((el) => !host.isInsideChatOrInjected(el) && isPtModalVisible(el) && (isDirectPtModalNode(el) || host.getClassTokens(el).includes("ptable-grid") || host.hasPtTileDescendant(el)));
    if (!cands.length) return null;
    const modal = cands.find((el) => host.getClassTokens(el).includes("ptable-modal")) || cands[0];
    for (let cur = modal.parentElement || modal.parent || null; cur && typeof cur === "object"; cur = cur.parentElement || cur.parent || null) if (isDirectPtModalNode(cur) && isPtModalVisible(cur)) return cur;
    return modal;
  };
  const isPtOverlayOrEmptyPane = (el) => {
    if (isDirectPtModalNode(el) || host.isPeriodicTableTile(el) || host.hasPtTileDescendant(el)) return true;
    if (host.queryAllSafe(el, 'periodic-table-easter-egg, .ptable-modal, [role="dialog"][aria-label*="Periodic Table" i]').some(isPtModalVisible)) return true;
    const cls = host.getClassTokens(el), tag = String(el.tagName || "").toUpperCase(), role = String(el.getAttribute?.("role") || "").toLowerCase();
    const isBareCdkPane = cls.includes("cdk-overlay-pane") && !cls.includes("cdk-overlay-popover") && !cls.includes("mat-bottom-sheet-container") && tag !== "GEM-MENU" && tag !== "DIALOG" && tag !== "MAT-BOTTOM-SHEET-CONTAINER" && !OVERLAY_ROLES.has(role);
    return isBareCdkPane ? !host.queryAllSafe(el, '[role="menuitemradio"], [role="menuitem"], [role="option"], [role="radio"], [role="tab"], button, gem-menu-item, mat-button-toggle').some((c) => host.isElementVisible(c) && !host.isPeriodicTableTile(c) && !host.getClassTokens(c).includes("close-btn")) : false;
  };
  const isPickerSubTrigger = (entry) => Boolean(entry && entry.hasPopup && !entry.matchesAnyLevel && PICKER_SUB_RE.test(entry.lower) && !NON_PICKER_SUB_RE.test(entry.lower));
  const inspectAlternateSurfaceOptions = (containers, targetSpec, opts = null) => {
    const entries = [], subTriggers = [], skipModel = Boolean(opts?.skipModelSwitch);
    for (const c of containers) {
      if (!host.isElementVisible(c)) continue;
      for (const el of host.queryAllSafe(c, '[role="menuitemradio"], [role="menuitem"], [role="option"], [role="radio"], [role="tab"], button, gem-menu-item, mat-button-toggle')) {
        if (!host.isElementVisible(el) || host.isInsideChatOrInjected(el) || host.isPeriodicTableTile(el)) continue;
        const cls = host.getClassTokens(el), role = String(el.getAttribute?.("role") || "").toLowerCase(), tag = String(el.tagName || "").toLowerCase();
        if (cls.includes("close-btn") || (role && !OPTION_ROLES.has(role) && !["button", "gem-menu-item", "mat-button-toggle"].includes(tag))) continue;
        const rawLbl = host.extractSafeElementText(el); if (!rawLbl) continue;
        const lower = rawLbl.toLowerCase(), isSubRow = isSubmenuRowCompat(el, rawLbl);
        const matchesTarget = !isSubRow && host.matchesSpecToken(lower, targetSpec) && !host.matchesWrongLevel(lower, targetSpec);
        const matchesAnyLevel = !isSubRow && (host.matchesSpecToken(lower, targetSpec) || host.matchesWrongLevel(lower, targetSpec));
        if (cls.includes("cta-btn") && !matchesAnyLevel) continue;
        const hasPopup = Boolean(isSubRow || (el.getAttribute && (el.getAttribute("aria-haspopup") || el.getAttribute("aria-expanded") !== null)));
        const entry = { el, label: host.sanitizeShortText(rawLbl, host.MAX_LABEL_CHARS), lower, selected: host.isElementSelected(el), disabled: host.isElementDisabled(el), hasPopup, isSubmenuRow: isSubRow, matchesTarget, matchesAnyLevel, isFastQuotaModel: host.FAST_QUOTA_RE.test(lower) };
        entries.push(entry);
        if (isSubRow) subTriggers.unshift(entry); else if (isPickerSubTrigger(entry) && !(skipModel && FAM_ONLY_RE.test(lower))) subTriggers.push(entry);
      }
    }
    const targetEntry = entries.find((e) => e.matchesTarget) || null, selectedEntries = entries.filter((e) => e.selected);
    return { entries, subTriggers, targetEntry, selectedEntries, fastModelSelected: selectedEntries.some((e) => e.isFastQuotaModel), summary: selectedEntries.map((e) => e.label).join(" / ") || entries.slice(0, 4).map((e) => e.label).join(" | ") };
  };
  const collectSegmentedPillContainers = (doc) => host.queryAllSafe(doc, '[role="radiogroup"], [role="tablist"], mat-button-toggle-group, .mdc-segmented-button').filter((el) => host.isElementVisible(el) && !host.isInsideChatOrInjected(el) && !host.isPeriodicTableTile(el) && !host.hasPtTileDescendant(el));
  const collectOverlayDialogAndSheetContainers = (doc, includeGemMenu = false) => host.queryAllSafe(doc, 'dialog[open], [role="dialog"], [role="listbox"], [role="menu"], mat-bottom-sheet-container, .mat-bottom-sheet-container, [data-test-id*="bottom-sheet" i], .cdk-overlay-pane' + (includeGemMenu ? ", gem-menu, .cdk-overlay-popover" : "")).filter((el) => host.isElementVisible(el) && !host.isInsideChatOrInjected(el) && !isPtOverlayOrEmptyPane(el));
  const SIDENAV_EXCL_SEL = "bard-sidenav, side-navigation-v2, mat-sidenav, nav, aside, .conversations-container, .sidenav-with-history-container";
  const PRIMARY_TRIGGER_SEL = 'gem-button[data-test-id="bard-mode-menu-button"] button, gem-button[data-test-id="bard-mode-menu-button"], button[aria-label*="mode picker" i], bard-mode-switcher button, bard-mode-switcher';
  const FALLBACK_TRIGGER_SEL = 'button[aria-haspopup], [role="button"][aria-haspopup], [data-test-id*="mode" i], [data-test-id*="model" i], [data-test-id*="thinking" i]';
  const isExcludedTriggerNode = (el) => {
    if (!el || typeof el !== "object") return true;
    const role = String(el.getAttribute?.("role") || "").toLowerCase(), aria = String(el.getAttribute?.("aria-label") || "");
    if (el.closest?.(OVERLAY_EXCL_SEL) || ["menuitem", "menuitemradio", "option", "radio", "tab"].includes(role)) return true;
    for (let cur = el; cur && typeof cur === "object"; cur = cur.parentElement || cur.parent || null) if (String(cur.tagName || "").toUpperCase() === "GEM-MENU") return true;
    if (host.isExplicitModeSwitcher?.(el)) return false;
    if (el.closest?.(SIDENAV_EXCL_SEL) || el.closest?.(TOP_BAR_EXCL_SEL) || el.matches?.(NON_PICKER_ARIA_SEL) || /(?:more|options|share|(?:open|close)\s+sidebar)/i.test(aria) || NON_PICKER_SUB_RE.test(aria)) return true;
    for (let cur = el; cur && typeof cur === "object"; cur = cur.parentElement || cur.parent || null) {
      const tag = String(cur.tagName || "").toUpperCase(), cls = host.getClassTokens(cur);
      if (TOP_BAR_TAGS.has(tag) || cls.includes("top-bar-actions") || cls.includes("conversation-actions")) return true;
    }
    return false;
  };
  const findAlternatePickerTriggers = (doc) => {
    const combined = [...host.queryAllSafe(doc, PRIMARY_TRIGGER_SEL), ...host.queryAllSafe(doc, FALLBACK_TRIGGER_SEL)];
    const raw = combined.filter((el, i, a) => a.indexOf(el) === i && host.isElementVisible(el) && !host.isInsideChatOrInjected(el) && !isExcludedTriggerNode(el) && !host.isComposerNode(el) && !host.isAttachmentNode(el) && !host.isPeriodicTableTile(el));
    return raw.filter((el) => !["GEM-BUTTON", "BARD-MODE-SWITCHER"].includes(String(el.tagName || "").toUpperCase()) || !raw.some((o) => o !== el && (Boolean(o.walkAncestors?.((p) => p === el)) || (typeof el.contains === "function" && el.contains(o)))));
  };
  const findDedicatedComposerEffortTrigger = (doc) => {
    const scopes = host.queryAllSafe(doc, "input-container, .input-area-container, .input-area");
    for (const root of scopes.length > 0 ? scopes : [doc]) {
      for (const btn of host.queryAllSafe(root, '[data-test-id*="thinking" i], [data-test-id*="effort" i], [aria-label*="thinking" i], [aria-label*="effort" i], button, [role="button"]')) {
        if (!host.isElementVisible(btn) || host.isInsideChatOrInjected(btn) || host.isComposerNode(btn) || host.isAttachmentNode(btn) || host.isPeriodicTableTile(btn) || host.hasOrbMarker(btn)) continue;
        const role = String(btn.getAttribute?.("role") || "").toLowerCase();
        if (["radio", "tab", "menuitemradio", "option"].includes(role) || btn.closest?.('[role="radiogroup"], [role="tablist"], mat-button-toggle-group, .mdc-segmented-button') || btn.walkAncestors?.((p) => p.tagName === "BARD-MODE-SWITCHER") || btn.closest?.("bard-mode-switcher")) continue;
        const txt = host.extractSafeElementText(btn), dt = String(btn.getAttribute?.("data-test-id") || "");
        if ((EFFORT_HINT_RE.test(txt) || EFFORT_HINT_RE.test(dt)) && !ORB_ONLY_RE.test(txt)) return btn;
      }
    }
    return null;
  };
  const findNonOrbModeSwitcherTarget = (doc) => {
    const directBtn = host.queryAllSafe(doc, 'gem-button[data-test-id="bard-mode-menu-button"] button, button[aria-label*="mode picker" i]').find((el) => host.isElementVisible(el) && !host.isInsideChatOrInjected(el) && !isExcludedTriggerNode(el));
    const sw = host.queryAllSafe(doc, 'bard-mode-switcher, gem-button[data-test-id="bard-mode-menu-button"]').filter((el) => host.isElementVisible(el) && !host.isInsideChatOrInjected(el) && !isExcludedTriggerNode(el));
    const btn = directBtn || (sw[0] && (host.queryAllSafe(sw[0], 'button, [role="button"]').find(host.isElementVisible) || (["GEM-BUTTON", "BARD-MODE-SWITCHER"].includes(String(sw[0].tagName || "").toUpperCase()) ? sw[0] : null))) || findAlternatePickerTriggers(doc)[0] || null;
    if (!btn) return null;
    const child = host.queryAllSafe(btn, '.picker-primary-text, .picker-secondary-text, .mode-label, .label, .chevron, [data-test-id*="label" i], [data-test-id*="chevron" i], span, mat-icon').filter((ch) => host.isElementVisible(ch) && !host.hasOrbMarker(ch)).find((ch) => /picker-(?:primary|secondary)-text|label|chevron/i.test(host.getClassTokens(ch).join(" ")) || Boolean(host.extractSafeElementText(ch))) || null;
    return { button: btn, target: child || btn };
  };
  return Object.assign(host, {
    isPickerSubTrigger, inspectAlternateSurfaceOptions, collectSegmentedPillContainers, collectOverlayDialogAndSheetContainers,
    findAlternatePickerTriggers, findOpenPeriodicTableModal, findDedicatedComposerEffortTrigger, findNonOrbModeSwitcherTarget,
  });
};

const _installAltPickerPtHandlerStage = function installAltPickerPtHandlerStage(targetKernel) {
  const host = targetKernel || (typeof window !== "undefined" && window ? (window.__WMC_GEMINI_PICKER_IDENTITY__ = window.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  const buildUnvSnapshot = (doc, pageState) => typeof host.serializeUiAnomalySnapshot === "function" ? host.serializeUiAnomalySnapshot(doc, { reason: "unverified_picker_ui", pageState }) : { schemaVersion: 1, reason: "unverified_picker_ui", pageState, nodes: [] };
  const closeOverlayIfOpen = async (doc, triggerEl, rt) => {
    host.dispatchEscapeCompat(doc, null); await host.sleepCompat(60, rt, doc);
    if (host.collectOverlayDialogAndSheetContainers(doc).length > 0 && triggerEl?.getAttribute?.("aria-expanded") === "true") { host.clickElementCompat(triggerEl, rt); await host.sleepCompat(60, rt, doc); }
  };
  const dismissPeriodicTableModal = async (doc, ptModal, stepDelayMs, rt) => {
    const closeBtns = host.queryAllSafe(ptModal || doc, '.ptable-header button.close-btn, button.close-btn, button[aria-label*="Close periodic table" i], [aria-label*="Close periodic table" i]').filter((b) => host.isElementVisible(b) && !host.isPeriodicTableTile(b));
    if (closeBtns.length > 0) {
      host.clickElementCompat(closeBtns[0], rt); await host.sleepCompat(stepDelayMs, rt, doc);
      if (!host.findOpenPeriodicTableModal(doc)) return true;
    }
    const backdrops = host.queryAllSafe(doc, ".cdk-overlay-backdrop, .ptable-backdrop").filter((b) => host.isElementVisible(b) && !host.isPeriodicTableTile(b) && !b.closest?.(".ptable-modal, periodic-table-easter-egg"));
    if (backdrops.length > 0) {
      host.clickElementCompat(backdrops[0], rt); await host.sleepCompat(stepDelayMs, rt, doc);
      if (!host.findOpenPeriodicTableModal(doc)) return true;
    }
    const pollDelay = stepDelayMs > 0 ? Math.max(20, stepDelayMs) : 0;
    for (let tick = 0; tick < 8; tick++) {
      const rem = host.findOpenPeriodicTableModal(doc); if (!rem) return true;
      host.dispatchEscapeCompat(doc, rem); await host.sleepCompat(pollDelay, rt, doc);
    }
    return !host.findOpenPeriodicTableModal(doc);
  };

  const handlePeriodicTableEasterEgg = async (doc, spec, opts, rt, pickerStatus, pageState) => {
    const ptModal = host.findOpenPeriodicTableModal(doc);
    if (!ptModal) return null;
    const isHighOrMed = spec.gear === "HIGH" || spec.gear === "MED", verifyOnly = Boolean(opts?.verifyOnly), stepDelayMs = Number(opts?.stepDelayMs) >= 0 ? Number(opts.stepDelayMs) : 120;
    const makeUnv = (adapter, sum, msg, snap) => host.mkRes(false, adapter, pickerStatus.UNVERIFIED_PICKER_UI, false, pageState, sum, msg, { uiSnapshot: snap || buildUnvSnapshot(doc, pageState) });
    const zones = host.queryAllSafe(ptModal, ".ptable-inspector, .inspector-actions").filter((z) => host.isElementVisible(z) && !host.isInsideChatOrInjected(z) && host.getClassTokens(z).some((c) => c === "ptable-inspector" || c === "inspector-actions"));
    if (zones.length > 0) {
      const scan = host.inspectAlternateSurfaceOptions(zones, spec);
      if (scan.targetEntry?.disabled) { await dismissPeriodicTableModal(doc, ptModal, stepDelayMs, rt); return host.mkRes(false, "periodic_table:inspector", pickerStatus.QUOTA_DOWNGRADED, true, pageState, scan.summary, "Thinking level '" + spec.display + "' is disabled in periodic-table inspector."); }
      if (scan.targetEntry?.selected) { await dismissPeriodicTableModal(doc, ptModal, stepDelayMs, rt); return host.mkRes(true, "periodic_table:inspector", pickerStatus.VERIFIED, false, pageState, scan.summary || scan.targetEntry.label, "Verified '" + spec.display + "' in periodic-table inspector."); }
      if (scan.targetEntry && !verifyOnly) {
        host.clickElementCompat(scan.targetEntry.el, rt); await host.sleepCompat(stepDelayMs, rt, doc);
        const rem = host.findOpenPeriodicTableModal(doc), post = rem ? host.inspectAlternateSurfaceOptions(host.queryAllSafe(rem, ".ptable-inspector, .inspector-actions"), spec) : null;
        if (rem) await dismissPeriodicTableModal(doc, rem, stepDelayMs, rt);
        if (!post || !post.targetEntry || post.targetEntry.selected) return host.mkRes(true, "periodic_table:inspector", pickerStatus.VERIFIED, false, pageState, post?.summary || scan.targetEntry.label, "Selected '" + spec.display + "' via periodic-table inspector.");
      }
    }
    if (opts?._ptableNested || opts?._ptableRetried) {
      const snap = buildUnvSnapshot(doc, pageState); await dismissPeriodicTableModal(doc, ptModal, stepDelayMs, rt);
      return makeUnv("periodic_table:reintercepted", "", "Periodic-table modal reopened on nested check.", snap);
    }
    const maxAttempts = Number(opts?.maxPtableAttempts) >= 1 ? Math.min(3, Math.trunc(Number(opts.maxPtableAttempts))) : 3;
    let lastSnap = buildUnvSnapshot(doc, pageState), lastSum = "";
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const curPt = host.findOpenPeriodicTableModal(doc);
      if (curPt) {
        lastSnap = buildUnvSnapshot(doc, pageState);
        if (!(await dismissPeriodicTableModal(doc, curPt, stepDelayMs, rt))) {
          if (attempt < maxAttempts) continue;
          return makeUnv("periodic_table:stuck", "", "Periodic-table Easter-egg modal did not detach.", buildUnvSnapshot(doc, pageState));
        }
        rt?.recordFlightEvent?.({ kind: "ptable_dismissed", status: "IDLE", detail: spec.gear + ":" + attempt });
      }
      const dedTrig = host.findDedicatedComposerEffortTrigger(doc);
      if (dedTrig && !verifyOnly) {
        host.clickElementCompat(dedTrig, rt); await host.sleepCompat(stepDelayMs, rt, doc);
        if (host.findOpenPeriodicTableModal(doc)) { if (attempt < maxAttempts) continue; await dismissPeriodicTableModal(doc, host.findOpenPeriodicTableModal(doc), stepDelayMs, rt); }
        else {
          const effRes = await host.runAlternatePickerSync(doc, spec.gear, Object.assign({}, opts, { _ptableNested: true, _includeGemMenu: true }), rt);
          if (effRes.verified || effRes.quotaDowngraded || effRes.statusCode === pickerStatus.EDITOR_BUSY) return Object.assign({}, effRes, { adapter: "periodic_table:composer_effort" });
        }
      }
      if (host.collectSegmentedPillContainers(doc).length > 0) {
        const pillRes = await host.runAlternatePickerSync(doc, spec.gear, Object.assign({}, opts, { _ptableNested: true }), rt);
        if (pillRes.verified || pillRes.quotaDowngraded) return pillRes;
      }
      const nonOrb = host.findNonOrbModeSwitcherTarget(doc);
      if (!nonOrb) return makeUnv("periodic_table:unverified", "", "Dismissed periodic-table modal; no effort surface.", lastSnap);
      const swText = host.extractSafeElementText(nonOrb.button);
      lastSum = host.sanitizeShortText(swText, host.MAX_LABEL_CHARS);
      if (isHighOrMed && host.FAST_QUOTA_RE.test(swText)) return host.mkRes(false, "periodic_table:switcher_quota", pickerStatus.QUOTA_DOWNGRADED, true, pageState, lastSum, "Fast/quota model detected after dismissing periodic table (" + swText + ").");
      host.clickElementCompat(nonOrb.target, rt); await host.sleepCompat(stepDelayMs, rt, doc);
      if (nonOrb.target !== nonOrb.button && !host.findOpenPeriodicTableModal(doc) && host.collectOverlayDialogAndSheetContainers(doc, true).length === 0) {
        host.clickElementCompat(nonOrb.button, rt); await host.sleepCompat(stepDelayMs, rt, doc);
      }
      if (host.findOpenPeriodicTableModal(doc)) {
        lastSnap = buildUnvSnapshot(doc, pageState);
        if (attempt < maxAttempts) continue;
        await dismissPeriodicTableModal(doc, host.findOpenPeriodicTableModal(doc), stepDelayMs, rt);
        return makeUnv("periodic_table:reintercepted", lastSum, "Mode switcher reopened periodic-table modal across " + maxAttempts + " attempts.", lastSnap);
      }
      if (typeof rt?._origEnsureThinkingLevelOnly === "function") {
        const gemRetry = await rt._origEnsureThinkingLevelOnly(spec.gear, Object.assign({}, opts, { _ptableNested: true }));
        if (host.findOpenPeriodicTableModal(doc) && attempt < maxAttempts) continue;
        if (gemRetry && (gemRetry.verified || gemRetry.quotaDowngraded || gemRetry.statusCode === pickerStatus.EDITOR_BUSY)) return Object.assign({ adapter: "gem_menu" }, gemRetry);
      }
      const altRes = await host.runAlternatePickerSync(doc, spec.gear, Object.assign({}, opts, { _ptableNested: true, _includeGemMenu: true }), rt);
      if (host.findOpenPeriodicTableModal(doc) && attempt < maxAttempts) continue;
      if (altRes.verified || altRes.quotaDowngraded || altRes.statusCode === pickerStatus.EDITOR_BUSY || attempt === maxAttempts) return altRes;
    }
    return makeUnv("periodic_table:reintercepted", lastSum, "Periodic-table recovery exhausted.", lastSnap);
  };

  return Object.assign(host, { buildUnvSnapshot, closeOverlayIfOpen, dismissPeriodicTableModal, handlePeriodicTableEasterEgg });
};

const _installAltPickerRunnerStage = function installAltPickerRunnerStage(targetKernel) {
  const host = targetKernel || (typeof window !== "undefined" && window ? (window.__WMC_GEMINI_PICKER_IDENTITY__ = window.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  const _docCaches = typeof WeakMap === "function" ? new WeakMap() : null;
  const isPickerIdleState = (st) => st === "IDLE" || st === "COMPLETE";
  const normModelText = (raw) => (typeof host.normalizeModelText === "function" ? host.normalizeModelText(raw) : String(raw || "").replace(/[-_]+/g, " ")).toLowerCase();
  const buildModelMatchers = (modelName) => {
    const toks = normModelText(modelName).split(/\s+/).filter(Boolean);
    if (toks.length > 1 && toks[0] === "gemini") toks.shift();
    if (toks.length > 1 && /^(?:4(?:\.0)?|3\.5|3\.1|2\.5|\d+(?:\.\d+)?)$/.test(toks[0])) toks.shift();
    const tok = toks[0] || "";
    if (!tok) return { tok: "", mRe: null, wRe: null };
    const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), wrong = (host.FAM_TOKENS || []).filter((t) => t !== tok);
    return { tok, mRe: new RegExp("\\b" + esc + "\\b", "i"), wRe: wrong.length ? new RegExp("\\b(" + wrong.join("|") + ")\\b", "i") : null };
  };
  const getCatalogRt = (rt) => {
    const gRt = typeof window !== "undefined" ? window.__WMC_GEMINI_RUNTIME__ : null;
    return { resolveClosestLiveOption: host.resolveClosestLiveOption || rt?.resolveClosestLiveOption || gRt?.resolveClosestLiveOption || null, scrapeModelCatalogFromDoc: host.scrapeModelCatalogFromDoc || rt?.scrapeModelCatalogFromDoc || gRt?.scrapeModelCatalogFromDoc || null, normalizeCatalogSlotKey: host.normalizeCatalogSlotKey || rt?.normalizeCatalogSlotKey || gRt?.normalizeCatalogSlotKey || null, modelCatalogBySlot: rt?.modelCatalogBySlot || gRt?.modelCatalogBySlot || host.modelCatalogBySlot || {} };
  };
  const getPillRt = (rt) => [rt, typeof window !== "undefined" ? window.__WMC_GEMINI_RUNTIME__ : null, host].find((o) => typeof o?.resolveClosedOrSplitPill === "function") || null;
  const getSubRt = (rt) => [host, rt, typeof window !== "undefined" ? window.__WMC_GEMINI_RUNTIME__ : null].find((o) => typeof o?.parseCurrentlyAriaLabel === "function" || typeof o?.expandThinkingSubmenu === "function") || null;
  const getCacheRt = (doc, rt) => {
    const gRt = typeof window !== "undefined" ? window.__WMC_GEMINI_RUNTIME__ : null;
    if (rt && typeof rt === "object") return rt;
    if (gRt && typeof gRt === "object" && (!doc || doc === window.document)) return gRt;
    if (_docCaches && doc && typeof doc === "object") { let c = _docCaches.get(doc); if (!c) { c = {}; _docCaches.set(doc, c); } return c; }
    return host;
  };
  const withDiag = (res, doc, opts, rt, isFail = false) => {
    const pRt = getPillRt(rt), cRt = getCacheRt(doc, rt);
    if (res.quotaDowngraded) pRt?.invalidateVerifiedPickerCache?.({ doc, runtime: cRt, activeSlot: opts?.accountSlot });
    const diag = pRt?.buildPickerDiagnostics?.(doc, { activeSlot: opts?.accountSlot });
    if (diag) {
      res.pillText = diag.pillText; res.pillMounted = diag.pillMounted; res.menuFound = diag.menuFound; res.activeSlot = diag.activeSlot;
      if (isFail && typeof pRt.formatFailureDetail === "function" && !String(res.logMsg || "").includes("pillText=")) res.logMsg = pRt.formatFailureDetail(diag, res.logMsg || "Picker UI unverified");
    }
    return res;
  };
  const markOk = (res, doc, opts, rt, model, gear) => {
    getPillRt(rt)?.recordVerifiedPickerState?.({ model: model || res.resolvedModel || "", gear: gear || res.resolvedGear || "", pillText: res.activeSummary || "" }, { doc, runtime: getCacheRt(doc, rt), activeSlot: opts?.accountSlot });
    return withDiag(res, doc, opts, rt, false);
  };
  const trySplitOrCache = (doc, desired, opts, rt, S, pageState, extra, allowMenu = false) => {
    if (opts?.forcePickerReselect === true || host.findOpenPeriodicTableModal(doc)) return null;
    const pRt = getPillRt(rt); if (!pRt) return null;
    const sp = pRt.resolveClosedOrSplitPill(doc, Object.assign({ pageState }, desired), Object.assign({}, opts, { runtime: getCacheRt(doc, rt) }));
    if (!sp) return null;
    if (sp.quotaDowngraded) return withDiag(host.mkRes(false, "alternate:closed_split", S.QUOTA_DOWNGRADED, true, pageState, sp.activeSummary, "Quota-throttled fast model detected (" + sp.activeSummary + ").", extra), doc, opts, rt);
    const okSrc = sp.source === "sibling_pill" || sp.source === "segmented_pill" || sp.source === "cached_tab_state" || (allowMenu && sp.source === "open_menu_checked");
    return sp.matched && okSrc ? markOk(host.mkRes(true, "alternate:" + sp.source, S.VERIFIED, false, pageState, sp.activeSummary, "Verified via " + sp.source + " (" + sp.activeSummary + ").", extra), doc, opts, rt, desired.model || sp.family, desired.gear || sp.gear) : null;
  };
  const findModelOptionEntry = (containers, modelName) => {
    const { mRe, wRe } = buildModelMatchers(modelName); if (!mRe) return null;
    for (const c of containers) {
      if (!host.isElementVisible(c)) continue;
      for (const el of host.queryAllSafe(c, '[role="menuitemradio"], [role="menuitem"], [role="option"], [role="radio"], [role="tab"], button, gem-menu-item, mat-button-toggle')) {
        if (!host.isElementVisible(el) || host.isInsideChatOrInjected(el) || host.isPeriodicTableTile(el)) continue;
        const raw = host.extractSafeElementText(el), low = normModelText(raw + " " + String(el.getAttribute?.("data-mode-id") || ""));
        if (mRe.test(low) && (!wRe || !wRe.test(low))) return { el, label: host.sanitizeShortText(raw, host.MAX_LABEL_CHARS), lower: low, selected: host.isElementSelected(el), disabled: host.isElementDisabled(el) };
      }
    }
    return null;
  };
  const resolveCatalogFallback = (doc, desiredModel, desiredSpec, opts, rt) => {
    const cat = getCatalogRt(rt);
    if (!cat.resolveClosestLiveOption || opts?.verifyOnly) return null;
    const slotKey = String(cat.normalizeCatalogSlotKey ? cat.normalizeCatalogSlotKey(opts?.accountSlot ?? doc?.location?.href ?? 0) : 0);
    const snap = opts?.catalogSnapshot || cat.modelCatalogBySlot?.[slotKey] || null;
    return snap ? cat.resolveClosestLiveOption(snap, { model: desiredModel, gear: desiredSpec?.gear || "" }) : null;
  };
  const runTwoStepModelAndThinkingSync = async (doc, parsedTarget, opts, rt) => {
    const S = rt?.PICKER_STATUS || { VERIFIED: "VERIFIED", QUOTA_DOWNGRADED: "QUOTA_DOWNGRADED", UNVERIFIED_PICKER_UI: "UNVERIFIED_PICKER_UI", EDITOR_BUSY: "EDITOR_BUSY" };
    const pageState = typeof rt?.getPageState === "function" ? rt.getPageState() : "IDLE";
    if (opts?.allowWhenBusy !== true && !isPickerIdleState(pageState) && pageState !== "ERROR_QUOTA") return withDiag(host.mkRes(false, "alternate:busy", S.EDITOR_BUSY, false, pageState, "", "Cannot adjust alternate picker while page state is " + pageState + "."), doc, opts, rt);
    let effModel = parsedTarget.model, effSpec = parsedTarget.spec, fallbackUsed = false;
    const fb = resolveCatalogFallback(doc, effModel, effSpec, opts, rt);
    if (fb?.found && fb.fallbackUsed) { fallbackUsed = true; effModel = fb.model?.label || fb.model?.slug || effModel; effSpec = host.normalizeThinkingSpec(fb.gear) || effSpec; }
    const stepDelayMs = Number(opts?.stepDelayMs) >= 0 ? Number(opts.stepDelayMs) : 120, verifyOnly = Boolean(opts?.verifyOnly);
    const { tok: cleanModelTok, mRe: modelRe, wRe: wrongModelRe } = buildModelMatchers(effModel), extraMeta = { fallbackUsed, resolvedModel: effModel, resolvedGear: effSpec?.gear || "" };
    const subRt = getSubRt(rt);
    const readClosed = () => {
      const sw = host.findNonOrbModeSwitcherTarget(doc), txt = sw ? host.extractSafeElementText(sw.button) : "";
      const curAria = txt && typeof subRt?.parseCurrentlyAriaLabel === "function" ? subRt.parseCurrentlyAriaLabel(txt) : null;
      const low = normModelText(curAria?.matched ? curAria.phrase : txt), noWrong = !wrongModelRe || !wrongModelRe.test(low);
      return { sw, txt, low, ok: Boolean(modelRe && modelRe.test(low) && noWrong), noWrong };
    };
    const initClosed = readClosed();
    if (initClosed.ok && (!effSpec || (effSpec.gear === "LOW" && host.matchesClosedPillLevel(initClosed.low, effSpec)))) return markOk(host.mkRes(true, "alternate:two_step_model_thinking", S.VERIFIED, false, pageState, host.sanitizeShortText(initClosed.txt, host.MAX_LABEL_CHARS), "Verified '" + effModel + (effSpec ? " " + effSpec.display : "") + "' on closed switcher.", extraMeta), doc, opts, rt, effModel, effSpec?.gear || "");
    const spTwo = trySplitOrCache(doc, { model: effModel, gear: effSpec?.gear || "" }, opts, rt, S, pageState, extraMeta);
    if (spTwo) return spTwo;
    const skipModel = Boolean(opts?.skipModelSwitch === true || initClosed.ok);
    let overlays = host.collectOverlayDialogAndSheetContainers(doc, true), openedTrig = null, clickedModel = false, mEntry = null;
    if (!skipModel) {
      if (overlays.length === 0 && initClosed.sw && !(initClosed.ok && effSpec && host.collectSegmentedPillContainers(doc).length > 0)) {
        host.clickElementCompat(initClosed.sw.target, rt); await host.sleepCompat(stepDelayMs, rt, doc);
        overlays = host.collectOverlayDialogAndSheetContainers(doc, true); openedTrig = initClosed.sw.button;
      }
      if (overlays.length > 0 && modelRe) {
        mEntry = findModelOptionEntry(overlays, effModel);
        if (mEntry?.disabled) { await host.closeOverlayIfOpen(doc, openedTrig, rt); return withDiag(host.mkRes(false, "alternate:two_step_model_thinking", S.QUOTA_DOWNGRADED, true, pageState, mEntry.label, "Target model '" + effModel + "' is disabled in picker.", extraMeta), doc, opts, rt); }
        if (mEntry && !mEntry.selected && !verifyOnly) { clickedModel = true; host.clickElementCompat(mEntry.el, rt); await host.sleepCompat(stepDelayMs, rt, doc); }
      }
    }
    if (effSpec) {
      const lvOpts = Object.assign({}, opts, { model: "", activeModel: effModel, skipModelSwitch: Boolean(skipModel || clickedModel || mEntry?.selected), _includeGemMenu: true });
      const lvlRes = await runAlternatePickerSync(doc, effSpec.gear, lvOpts, rt);
      if (!lvlRes.verified) {
        const fbAfter = !fallbackUsed ? resolveCatalogFallback(doc, effModel, effSpec, Object.assign({}, opts, { catalogSnapshot: opts?.catalogSnapshot || { models: [{ slug: cleanModelTok || "model", label: effModel, thinkingLevels: ["HIGH", "MED", "LOW"] }] } }), rt) : null;
        if (fbAfter?.found && fbAfter.fallbackUsed && fbAfter.gear !== effSpec.gear) {
          const retrySpec = host.normalizeThinkingSpec(fbAfter.gear), retryRes = retrySpec ? await runAlternatePickerSync(doc, retrySpec.gear, lvOpts, rt) : null;
          if (retryRes?.verified) return markOk(Object.assign({}, retryRes, { adapter: "alternate:two_step_model_thinking", fallbackUsed: true, resolvedModel: effModel, resolvedGear: retrySpec.gear }), doc, opts, rt, effModel, retrySpec.gear);
        }
        return withDiag(Object.assign({}, lvlRes, extraMeta), doc, opts, rt, !lvlRes.quotaDowngraded && lvlRes.statusCode !== S.EDITOR_BUSY);
      }
      const postClosed = readClosed(), modelOk = !modelRe || opts?.skipModelSwitch === true || postClosed.ok || (postClosed.noWrong && (clickedModel || initClosed.ok || Boolean(mEntry?.selected)));
      const sum = host.sanitizeShortText(postClosed.txt || lvlRes.activeSummary, host.MAX_LABEL_CHARS);
      const out = host.mkRes(modelOk, "alternate:two_step_model_thinking", modelOk ? S.VERIFIED : S.UNVERIFIED_PICKER_UI, false, pageState, sum, modelOk ? "Selected and verified '" + effModel + " " + effSpec.display + "'." : "Effort verified but closed switcher did not match '" + effModel + "'.", extraMeta);
      return modelOk ? markOk(out, doc, opts, rt, effModel, effSpec.gear) : withDiag(out, doc, opts, rt, true);
    }
    await host.closeOverlayIfOpen(doc, openedTrig, rt);
    const finClosed = readClosed(), ok = !modelRe || opts?.skipModelSwitch === true || finClosed.ok || (clickedModel && finClosed.noWrong && Boolean(mEntry && host.isElementSelected(mEntry.el)));
    const out = host.mkRes(ok, "alternate:two_step_model_thinking", ok ? S.VERIFIED : S.UNVERIFIED_PICKER_UI, false, pageState, host.sanitizeShortText(finClosed.txt || effModel, host.MAX_LABEL_CHARS), ok ? "Selected model '" + effModel + "'." : "Could not verify model '" + effModel + "'.", { fallbackUsed, resolvedModel: effModel, resolvedGear: "" });
    return ok ? markOk(out, doc, opts, rt, effModel, "") : withDiag(out, doc, opts, rt, true);
  };

  async function runAlternatePickerSync(doc, targetLevel, opts, rt) {
    const parsed = host.parseModelAndLevelTarget(targetLevel, opts);
    if (parsed.model) return await runTwoStepModelAndThinkingSync(doc, parsed, opts, rt);
    const S = rt?.PICKER_STATUS || { VERIFIED: "VERIFIED", QUOTA_DOWNGRADED: "QUOTA_DOWNGRADED", UNVERIFIED_PICKER_UI: "UNVERIFIED_PICKER_UI", EDITOR_BUSY: "EDITOR_BUSY" };
    const pageState = typeof rt?.getPageState === "function" ? rt.getPageState() : "IDLE", subRt = getSubRt(rt);
    let spec = parsed.spec, fallbackUsed = false;
    const fb = resolveCatalogFallback(doc, opts?.activeModel || "", spec, opts, rt);
    if (fb?.found && fb.fallbackUsed && fb.gear) { spec = host.normalizeThinkingSpec(fb.gear) || spec; fallbackUsed = true; }
    if (!spec) return withDiag(host.mkRes(true, "alternate:noop", S.VERIFIED, false, pageState, "", "No thinking level requested.", { fallbackUsed }), doc, opts, rt);
    if (opts?.allowWhenBusy !== true && !isPickerIdleState(pageState) && pageState !== "ERROR_QUOTA") return withDiag(host.mkRes(false, "alternate:busy", S.EDITOR_BUSY, false, pageState, "", "Cannot adjust alternate picker while page state is " + pageState + ".", { fallbackUsed }), doc, opts, rt);
    const ptInit = await host.handlePeriodicTableEasterEgg(doc, spec, opts, rt, S, pageState); if (ptInit) return withDiag(Object.assign({}, ptInit, { fallbackUsed }), doc, opts, rt, !ptInit.verified && !ptInit.quotaDowngraded && ptInit.statusCode !== S.EDITOR_BUSY);
    const isHighOrMed = spec.gear === "XHIGH" || spec.gear === "HIGH" || spec.gear === "MED", verifyOnly = Boolean(opts?.verifyOnly), stepDelayMs = Number(opts?.stepDelayMs) >= 0 ? Number(opts.stepDelayMs) : 120, includeGemMenu = Boolean(opts?._includeGemMenu);
    const pills = host.collectSegmentedPillContainers(doc);
    if (pills.length > 0) {
      const pScan = host.inspectAlternateSurfaceOptions(pills, spec, opts);
      if (isHighOrMed && pScan.fastModelSelected) return withDiag(host.mkRes(false, "alternate:segmented_pill", S.QUOTA_DOWNGRADED, true, pageState, pScan.summary, "Quota-throttled model active on segmented picker (" + pScan.summary + ").", { fallbackUsed }), doc, opts, rt);
      if (pScan.targetEntry?.disabled) return withDiag(host.mkRes(false, "alternate:segmented_pill", S.QUOTA_DOWNGRADED, true, pageState, pScan.summary, "Target level '" + spec.display + "' is disabled on segmented picker.", { fallbackUsed }), doc, opts, rt);
      if (pScan.targetEntry?.selected) return markOk(host.mkRes(true, "alternate:segmented_pill", S.VERIFIED, false, pageState, pScan.summary || pScan.targetEntry.label, "Verified '" + spec.display + "' via segmented pill adapter.", { fallbackUsed }), doc, opts, rt, opts?.activeModel || "", spec.gear);
      if (pScan.targetEntry && !verifyOnly) {
        host.clickElementCompat(pScan.targetEntry.el, rt); await host.sleepCompat(stepDelayMs, rt, doc);
        const postP = host.inspectAlternateSurfaceOptions(host.collectSegmentedPillContainers(doc), spec, opts);
        if (postP.targetEntry?.selected && !(isHighOrMed && postP.fastModelSelected)) return markOk(host.mkRes(true, "alternate:segmented_pill", S.VERIFIED, false, pageState, postP.summary || postP.targetEntry.label, "Selected and verified '" + spec.display + "' via segmented pill adapter.", { fallbackUsed }), doc, opts, rt, opts?.activeModel || "", spec.gear);
      }
    }
    let overlays = host.collectOverlayDialogAndSheetContainers(doc, includeGemMenu), openedTrigger = null;
    if (overlays.length === 0) {
      const spHit = trySplitOrCache(doc, { model: opts?.activeModel || "", gear: spec.gear }, opts, rt, S, pageState, { fallbackUsed });
      if (spHit) return spHit;
      if (spec.gear === "LOW") {
        const swClosed = host.findNonOrbModeSwitcherTarget(doc), swTxt = swClosed ? host.extractSafeElementText(swClosed.button) : "";
        if (swTxt && host.matchesClosedPillLevel(swTxt.toLowerCase(), spec)) return markOk(host.mkRes(true, "alternate:closed_pill", S.VERIFIED, false, pageState, host.sanitizeShortText(swTxt, host.MAX_LABEL_CHARS), "Verified '" + spec.display + "' on bare closed switcher.", { fallbackUsed }), doc, opts, rt, opts?.activeModel || "", spec.gear);
      }
    }
    const preScan = overlays.length > 0 ? host.inspectAlternateSurfaceOptions(overlays, spec, opts) : null;
    if (overlays.length === 0 || (preScan && !preScan.targetEntry && preScan.subTriggers.length === 0 && !preScan.fastModelSelected)) {
      overlays = [];
      for (const trig of host.findAlternatePickerTriggers(doc)) {
        if (host.findOpenPeriodicTableModal(doc)) { const ptPre = await host.handlePeriodicTableEasterEgg(doc, spec, opts, rt, S, pageState); if (ptPre) return Object.assign({}, ptPre, { fallbackUsed }); }
        const trigText = host.extractSafeElementText(trig);
        if (isHighOrMed && host.FAST_QUOTA_RE.test(trigText)) return withDiag(host.mkRes(false, "alternate:trigger", S.QUOTA_DOWNGRADED, true, pageState, host.sanitizeShortText(trigText, host.MAX_LABEL_CHARS), "Quota-throttled fast model detected on picker trigger (" + host.sanitizeShortText(trigText, 60) + ").", { fallbackUsed }), doc, opts, rt);
        host.clickElementCompat(trig, rt); await host.sleepCompat(stepDelayMs, rt, doc);
        if (host.findOpenPeriodicTableModal(doc)) { const ptOpen = await host.handlePeriodicTableEasterEgg(doc, spec, opts, rt, S, pageState); if (ptOpen) return Object.assign({}, ptOpen, { fallbackUsed }); }
        overlays = host.collectOverlayDialogAndSheetContainers(doc, includeGemMenu);
        if (overlays.length > 0) { openedTrigger = trig; break; }
      }
    }
    if (host.findOpenPeriodicTableModal(doc)) { const ptMid = await host.handlePeriodicTableEasterEgg(doc, spec, opts, rt, S, pageState); if (ptMid) return Object.assign({}, ptMid, { fallbackUsed }); }
    if (overlays.length > 0) {
      let scan = host.inspectAlternateSurfaceOptions(overlays, spec, opts), usedTwoStep = false;
      if (!scan.targetEntry && scan.subTriggers.length > 0) {
        for (const sub of scan.subTriggers) {
          if (sub.disabled) continue;
          if (sub.isSubmenuRow && typeof subRt?.expandThinkingSubmenu === "function") {
            await subRt.expandThinkingSubmenu(sub.el, { stepDelayMs, pollTicks: 2, clickEl: (el) => host.clickElementCompat(el, rt), sleepMs: (ms) => host.sleepCompat(ms, rt, doc), hasLeafLevels: () => Boolean(host.inspectAlternateSurfaceOptions(host.collectOverlayDialogAndSheetContainers(doc, includeGemMenu), spec, opts).targetEntry) });
          } else { host.clickElementCompat(sub.el, rt); await host.sleepCompat(stepDelayMs, rt, doc); }
          if (host.findOpenPeriodicTableModal(doc)) { const ptSub = await host.handlePeriodicTableEasterEgg(doc, spec, opts, rt, S, pageState); if (ptSub) return Object.assign({}, ptSub, { fallbackUsed }); }
          overlays = host.collectOverlayDialogAndSheetContainers(doc, includeGemMenu);
          const s2 = host.inspectAlternateSurfaceOptions(overlays, spec, opts); if (s2.targetEntry) { scan = s2; usedTwoStep = true; break; }
        }
      }
      const hasGem = overlays.some((o) => String(o.tagName || "").toUpperCase() === "GEM-MENU" || host.getClassTokens(o).includes("cdk-overlay-popover"));
      const adapterName = usedTwoStep ? "alternate:two_step_menu" : hasGem ? "gem_menu" : "alternate:dialog_or_sheet";
      if (isHighOrMed && scan.fastModelSelected) { await host.closeOverlayIfOpen(doc, openedTrigger, rt); return withDiag(host.mkRes(false, adapterName, S.QUOTA_DOWNGRADED, true, pageState, scan.summary, "Fast/quota model active in alternate picker (" + scan.summary + ").", { fallbackUsed }), doc, opts, rt); }
      if (scan.targetEntry?.disabled) { await host.closeOverlayIfOpen(doc, openedTrigger, rt); return withDiag(host.mkRes(false, adapterName, S.QUOTA_DOWNGRADED, true, pageState, scan.summary, "Thinking level '" + spec.display + "' is disabled in alternate picker.", { fallbackUsed }), doc, opts, rt); }
      if (scan.targetEntry?.selected) { await host.closeOverlayIfOpen(doc, openedTrigger, rt); return markOk(host.mkRes(true, adapterName, S.VERIFIED, false, pageState, scan.summary || scan.targetEntry.label, "Verified '" + spec.display + "' via " + adapterName + ".", { fallbackUsed }), doc, opts, rt, opts?.activeModel || "", spec.gear); }
      if (scan.targetEntry && !verifyOnly) {
        host.clickElementCompat(scan.targetEntry.el, rt); await host.sleepCompat(stepDelayMs, rt, doc);
        let postOv = host.collectOverlayDialogAndSheetContainers(doc, includeGemMenu);
        const readJoined = () => host.findAlternatePickerTriggers(doc).map((t) => host.sanitizeShortText(host.extractSafeElementText(t), host.MAX_LABEL_CHARS)).filter(Boolean).join(" / ");
        if (postOv.length === 0) {
          const preJoined = readJoined(), preSel = host.isElementSelected(scan.targetEntry.el) && !host.matchesWrongLevel(preJoined.toLowerCase(), spec);
          const pillOk = host.matchesClosedPillLevel(preJoined.toLowerCase(), spec) && !(isHighOrMed && host.FAST_QUOTA_RE.test(preJoined));
          const reopenTrig = pillOk || (opts?._ptableNested && preSel) ? null : (openedTrigger && host.isElementVisible(openedTrigger) ? openedTrigger : (!opts?._ptableNested && !preSel ? (host.findNonOrbModeSwitcherTarget(doc)?.target || host.findAlternatePickerTriggers(doc)[0] || null) : null));
          if (reopenTrig) {
            host.clickElementCompat(reopenTrig, rt); await host.sleepCompat(stepDelayMs, rt, doc);
            if (host.findOpenPeriodicTableModal(doc)) { const ptPost = await host.handlePeriodicTableEasterEgg(doc, spec, opts, rt, S, pageState); if (ptPost) return Object.assign({}, ptPost, { fallbackUsed }); }
            postOv = host.collectOverlayDialogAndSheetContainers(doc, includeGemMenu);
            if (usedTwoStep && postOv.length > 0) {
              const c1 = host.inspectAlternateSurfaceOptions(postOv, spec, opts);
              if (!c1.targetEntry && c1.subTriggers.length > 0) { host.clickElementCompat(c1.subTriggers[0].el, rt); await host.sleepCompat(stepDelayMs, rt, doc); postOv = host.collectOverlayDialogAndSheetContainers(doc, includeGemMenu); }
            }
          }
        }
        if (postOv.length > 0) {
          const postScan = host.inspectAlternateSurfaceOptions(postOv, spec, opts); await host.closeOverlayIfOpen(doc, openedTrigger || host.findNonOrbModeSwitcherTarget(doc)?.button || null, rt);
          if (postScan.targetEntry?.selected && !(isHighOrMed && postScan.fastModelSelected)) return markOk(host.mkRes(true, adapterName, S.VERIFIED, false, pageState, postScan.summary || postScan.targetEntry.label, "Selected and verified '" + spec.display + "' via " + adapterName + ".", { fallbackUsed }), doc, opts, rt, opts?.activeModel || "", spec.gear);
        } else {
          const joined = readJoined(), itemActivated = host.isElementSelected(scan.targetEntry.el) && !host.matchesWrongLevel(joined.toLowerCase(), spec);
          if ((host.matchesClosedPillLevel(joined.toLowerCase(), spec) || itemActivated) && !(isHighOrMed && host.FAST_QUOTA_RE.test(joined))) return markOk(host.mkRes(true, adapterName, S.VERIFIED, false, pageState, joined || scan.targetEntry.label, "Selected and verified '" + spec.display + "' via " + adapterName + ".", { fallbackUsed }), doc, opts, rt, opts?.activeModel || "", spec.gear);
        }
      } else await host.closeOverlayIfOpen(doc, openedTrigger, rt);
    }
    const spMenu = trySplitOrCache(doc, { model: opts?.activeModel || "", gear: spec.gear }, opts, rt, S, pageState, { fallbackUsed }, true);
    if (spMenu) return spMenu;
    const failSum = host.sanitizeShortText(host.findAlternatePickerTriggers(doc).map((t) => host.extractSafeElementText(t)).filter(Boolean).join(" / "), host.MAX_LABEL_CHARS);
    return withDiag(host.mkRes(false, "alternate:unverified", S.UNVERIFIED_PICKER_UI, false, pageState, failSum, "Could not verify '" + spec.display + "' across gem-menu or alternate picker surfaces.", { fallbackUsed, uiSnapshot: host.buildUnvSnapshot(doc, pageState) }), doc, opts, rt, true);
  }

  return Object.assign(host, { runTwoStepModelAndThinkingSync, runAlternatePickerSync });
};

const _installAltPickerMobileStage = function installAltPickerMobileStage(targetKernel) {
  const host = targetKernel || (typeof window !== "undefined" && window ? (window.__WMC_GEMINI_PICKER_IDENTITY__ = window.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  const origRun = host.runAlternatePickerSync, origTwo = host.runTwoStepModelAndThinkingSync;
  const isIdle = (rt) => { const s = typeof rt?.getPageState === "function" ? rt.getPageState() : "IDLE"; return s === "IDLE" || s === "COMPLETE" || s === "ERROR_QUOTA"; };
  const unocclude = async (doc, lvl, opts, rt) => {
    const parsed = host.parseModelAndLevelTarget?.(lvl, opts);
    if ((!parsed?.model && !parsed?.spec) || (!opts?.allowWhenBusy && !isIdle(rt))) return;
    const pRt = [rt, typeof window !== "undefined" ? window.__WMC_GEMINI_RUNTIME__ : null, host].find((o) => typeof o?.unoccludeMobileSidenav === "function");
    if (pRt && (!pRt._closedPillDom?.findExpandedCloseSidebarBtn || pRt._closedPillDom.findExpandedCloseSidebarBtn(doc))) {
      await pRt.unoccludeMobileSidenav(doc, { stepDelayMs: Number(opts?.stepDelayMs) >= 0 ? Number(opts.stepDelayMs) : 80, clickEl: (el) => host.clickElementCompat(el, rt), sleepMs: (ms) => host.sleepCompat(ms, rt, doc) });
    }
  };
  if (typeof origRun === "function") host.runAlternatePickerSync = async (doc, lvl, opts, rt) => { await unocclude(doc, lvl, opts, rt); return await origRun(doc, lvl, opts, rt); };
  if (typeof origTwo === "function") host.runTwoStepModelAndThinkingSync = async (doc, tgt, opts, rt) => { await unocclude(doc, tgt?.model || "", opts, rt); return await origTwo(doc, tgt, opts, rt); };
  return host;
};

const _ALT_STAGES = [_installAltPickerDomStage, _installAltPickerSleepAndScanStage, _installAltPickerPeriodicTableStage, _installAltPickerPtHandlerStage, _installAltPickerRunnerStage, _installAltPickerMobileStage];

const _ALT_PICKER_KERNEL = _ALT_STAGES.reduce(
  (acc, stageFn) => stageFn(acc),
  PickerSubmenuHelper.installInCurrentContext(PickerClosedPillResolver.installInCurrentContext({
    serializeUiAnomalySnapshot: GeminiUiAnomalySerializer.serializeUiAnomalySnapshot,
    resolveClosestLiveOption: GeminiModelCatalogScraper.resolveClosestLiveOption,
    scrapeModelCatalogFromDoc: GeminiModelCatalogScraper.scrapeCatalogFromDoc,
    normalizeCatalogSlotKey: GeminiModelCatalogScraper.normalizeSlotKey,
  }))
);

/** Adapter handling dialog, bottom-sheet, segmented pill, Periodic-Table, and two-step thinking menus. */
export class AlternatePickerAdapter {
  /** Initializes AlternatePickerAdapter with optional runtime reference. */
  constructor(runtime = null) {
    this.runtime = runtime;
  }

  /** Returns the canonical adapter identifier. */
  get name() {
    return "alternate_picker";
  }

  /** Synchronizes thinking level across segmented pills, dialogs, bottom-sheets, and two-step menus. */
  async ensureThinkingLevel(targetLevel, opts = {}, doc = globalThis.document) {
    return await _ALT_PICKER_KERNEL.runAlternatePickerSync(doc, targetLevel, opts, this.runtime);
  }

  /** Synchronizes both target model and thinking level with closest-live catalog fallback. */
  async ensureModelAndThinking(targetModel, targetLevel = null, opts = {}, doc = globalThis.document) {
    const mergedOpts = Object.assign({}, opts, targetLevel !== null && targetLevel !== undefined ? { model: targetModel } : {});
    const rawTarget = targetLevel !== null && targetLevel !== undefined ? targetLevel : targetModel;
    return await _ALT_PICKER_KERNEL.runAlternatePickerSync(doc, rawTarget, mergedOpts, this.runtime);
  }

  /** Returns ordered self-contained MAIN-world bootstrap functions with zero ES6 closures. */
  static getMainWorldBootstraps() {
    return [...GeminiModelCatalogScraper.getMainWorldBootstraps(), ...PickerClosedPillResolver.getMainWorldBootstraps(), ...PickerSubmenuHelper.getMainWorldBootstraps(), ..._ALT_STAGES];
  }

  /** Returns the primary MAIN-world alternate-picker runner stage function. */
  static getMainWorldBootstrap() {
    return _installAltPickerRunnerStage;
  }

  /** Installs all alternate-picker stages in deterministic order and returns the kernel. */
  static installInCurrentContext(targetKernel = null) {
    const seed = targetKernel || (typeof globalThis.window !== "undefined" && globalThis.window ? (globalThis.window.__WMC_GEMINI_PICKER_IDENTITY__ = globalThis.window.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
    if (!seed.serializeUiAnomalySnapshot) seed.serializeUiAnomalySnapshot = GeminiUiAnomalySerializer.serializeUiAnomalySnapshot;
    if (!seed.resolveClosestLiveOption) seed.resolveClosestLiveOption = GeminiModelCatalogScraper.resolveClosestLiveOption;
    PickerClosedPillResolver.installInCurrentContext(seed);
    PickerSubmenuHelper.installInCurrentContext(seed);
    return _ALT_STAGES.reduce((acc, fn) => fn(acc), seed);
  }
}
