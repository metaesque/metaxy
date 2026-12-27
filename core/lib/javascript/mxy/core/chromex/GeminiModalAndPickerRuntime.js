import { GeminiModelCatalogScraper } from "./GeminiModelCatalogScraper.js";
import { PeriodicTablePickerGuard } from "./PeriodicTablePickerGuard.js";
import { PickerClosedPillResolver } from "./PickerClosedPillResolver.js";
import { PickerSubmenuHelper } from "./PickerSubmenuHelper.js";

/** Self-contained Chrome MV3 MAIN-world Stage-2 wellness-modal dismisser and model/effort picker runtime. */

const _NATIVE_FN_TO_STRING = Function.prototype.toString;

const _installModalWellnessStage = function installMainWorldModalWellnessStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const S = rt._pickerSubmenu || {};
  const MODAL_TEXT_RE = /\b(?:(?:try\s+a\s+short|(?:take|time\s+for)\s+a(?:\s+short)?)\s+break|mindful\s+break|step\s+away\s+for\s+a\s+moment)\b/i;
  const DISMISS_BTN_RE = /\b(?:dismiss|(?:continue|keep)\s+chatting|continue|got\s+it|not\s+now|stay\s+here|no\s+thanks|close|ok)\b/i;
  const SKIP_BTN_RE = /\b(?:learn\s+more|help\s+center|sign\s+out|privacy)\b/i;
  const DIALOG_SEL = 'mat-dialog-container, \x5brole="dialog"\x5d, \x5brole="alertdialog"\x5d, .cdk-overlay-pane';
  const EXCL_SEL = '#wmc-gemx-root, \x5bdata-gemx-injected\x5d, gem-menu, \x5brole="menu"\x5d, \x5brole="listbox"\x5d, rich-textarea, .ql-editor';
  const OVERLAY_SEL = ".cdk-overlay-container, .cdk-overlay-popover, \x5bpopover\x5d, gem-menu";
  const HARD_EXCL_SEL = "model-response, user-query, message-content, chat-window-content, rich-textarea, .ql-editor, " + OVERLAY_SEL;
  const NAV_EXCL_SEL = "nav, aside, bard-sidenav, side-navigation-v2, mat-sidenav, top-bar-actions, conversation-actions, .top-bar-actions, .conversation-actions, .conversations-container, .sidenav-with-history-container";
  const EXPLICIT_SW_SEL = 'bard-mode-switcher, model-picker, model-switcher, luminous-mode-switcher, \x5bdata-test-id="bard-mode-menu-button"\x5d, .mode-picker-in-header, .sparkle-in-header';
  const MODEL_SW_RE = /\b(carbon|neon|argon|hydrogen|helium|4\.0|3\.5|3\.1\s*pro|2\.5\s*pro|flash|lite|thinking|xhigh|extra\s+high|most\s+complex|code\s*&\s*analysis|everyday\s+help|quick\s+answers|choose\s+your\s+model)\b/i;
  const BARE_PILL_RE = /^(?:(?:low|medium|high|xhigh|extra\s+high|minimal|pro|fast)(?:\s*(?:\/|\||·|-|,)\s*(?:low|medium|high|xhigh|extra\s+high|minimal|pro|fast))*)$/i;
  const PILL_ICON_RE = /(?:arrow_drop_down|expand_more|expand_less|keyboard_arrow_down|chevron_right)|[▾▴⌄⌃]/gi;
  const ICON_TAGS = new Set(["MAT-ICON", "GEM-ICON", "SVG", "SCRIPT", "STYLE"]);
  const SWITCHER_SELS = ['gem-button\x5bdata-test-id="bard-mode-menu-button"\x5d button', 'gem-button\x5bdata-test-id="bard-mode-menu-button"\x5d', "bard-mode-switcher button", 'bard-mode-switcher \x5brole="button"\x5d', 'button\x5baria-label*="mode picker" i\x5d', '\x5brole="button"\x5d\x5baria-label*="mode picker" i\x5d', '\x5bdata-test-id*="mode-menu" i\x5d button', '\x5bdata-test-id*="mode-menu" i\x5d', '\x5bdata-test-id*="model-switcher" i\x5d', '\x5bdata-test-id*="bard-mode" i\x5d', "bard-mode-switcher"];
  const CLOSED_SUMMARY_SEL = "bard-mode-switcher, " + SWITCHER_SELS.join(", ");
  const CTRL_SCOPE_SEL = 'gem-button\x5bdata-test-id="bard-mode-menu-button"\x5d button, gem-button\x5bdata-test-id="bard-mode-menu-button"\x5d, bard-mode-switcher, bard-mode-switcher button, chat-app-side-nav-menu-button button, .side-nav-menu-button.with-pill-ui button, \x5bdata-test-id*="mode"\x5d, \x5bdata-test-id*="model"\x5d, header button, header \x5brole="button"\x5d, input-container button, .input-area button, \x5baria-label*="mode picker" i\x5d, \x5baria-label*="model" i\x5d, \x5baria-label*="thinking" i\x5d';
  const FAM_TOKENS = S.FAMILY_TOKENS || ["carbon", "neon", "argon", "hydrogen", "helium", "flash", "lite"];
  const FAM_RE = S.FAMILY_RE || /\b(?:carbon|neon|argon|hydrogen|helium|flash|lite)\b/i;
  const VER_PREFIX_RE = /^(?:4(?:\.0)?|3\.5|3\.1|2\.5|\d+(?:\.\d+)?)$/;
  const MODEL_PREFIX_RE = S.MODEL_PREFIX_RE || /\b(?:gemini\s+)?(?:4(?:\.0)?|3\.5|3\.1|2\.5)\s+(?=(?:carbon|neon|argon|hydrogen|helium|flash|lite|auto)\b)/gi;

  const getDoc = (d) => d || (typeof document !== "undefined" ? document : win?.document || null);
  const isInj = (el) => (typeof rt.isGemxInjectedElement === "function" ? rt.isGemxInjectedElement(el) : Boolean(el?.id === "wmc-gemx-root" || el?.getAttribute?.("data-gemx-injected") || el?.closest?.("#wmc-gemx-root, \x5bdata-gemx-injected\x5d")));
  const isVis = (el) => {
    if (typeof rt.isVisibleRect === "function") return rt.isVisibleRect(el);
    if (typeof rt._closedPillDom?.isVis === "function") return rt._closedPillDom.isVis(el);
    if (!el || el.hidden || el.visible === false || el.getAttribute?.("aria-hidden") === "true") return false;
    const r = typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
    return r ? r.width > 0 && r.height > 0 : true;
  };
  const isExplicitSw = (el) => {
    if (!el || isInj(el) || el.closest?.(HARD_EXCL_SEL)) return false;
    const tag = String(el.tagName || "").toUpperCase();
    return /^(?:BARD-MODE-SWITCHER|MODEL-PICKER|MODEL-SWITCHER|LUMINOUS-MODE-SWITCHER)$/.test(tag) || Boolean(el.closest?.(EXPLICIT_SW_SEL));
  };
  const isExclNode = (el) => Boolean(!el || isInj(el) || el.closest?.(HARD_EXCL_SEL) || (!isExplicitSw(el) && el.closest?.(NAV_EXCL_SEL)));
  const normWs = S.normWs || ((s) => String(s || "").replace(/[\u200b\u00a0\r\n\t]+/g, " ").replace(/\s+/g, " ").trim());
  const isIconEl = (n) => Boolean(n && typeof n === "object" && (ICON_TAGS.has(String(n.tagName || "").toUpperCase()) || Array.from(n.classList || []).some((c) => c === "material-icons" || c === "google-symbols")));
  const collectSpacedText = (n) => {
    if (!n || typeof n !== "object" || isIconEl(n)) return "";
    if (n.childNodes && n.childNodes.length > 0) return normWs(Array.from(n.childNodes).map((c) => (c?.nodeType === 3 ? normWs(c.nodeValue) : c?.nodeType === 1 ? collectSpacedText(c) : "")).filter(Boolean).join(" "));
    if (Array.isArray(n.children) && n.children.length > 0) { const joined = normWs(n.children.map(collectSpacedText).filter(Boolean).join(" ")); if (joined) return joined; }
    return normWs(String(n.textContent || "").replace(PILL_ICON_RE, " "));
  };
  const escRe = (s) => (typeof rt.escapeRegExp === "function" ? rt.escapeRegExp(s) : String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const normalizeModelText = S.normalizeModelText || ((raw) => String(raw || "").replace(PILL_ICON_RE, " ").replace(/[-_]+/g, " ").replace(/\b(carbon|neon|argon|hydrogen|helium|flash|lite)(extra\s+high|xhigh|high|medium|med|low|minimal)\b/gi, "$1 $2").replace(MODEL_PREFIX_RE, "").replace(/\s+/g, " ").trim());
  const parseModelTarget = (rawTarget) => {
    const toks = normalizeModelText(rawTarget || "Carbon High").toLowerCase().split(/\s+/).filter(Boolean);
    if (toks.length > 1 && toks[0] === "gemini") toks.shift();
    if (toks.length > 1 && VER_PREFIX_RE.test(toks[0])) toks.shift();
    return { family: toks[0] || "carbon", level: toks.length > 1 ? toks.slice(1).join(" ") : "", tokens: toks };
  };
  const readClosedSpans = (el) => {
    if (!el || typeof el !== "object") return { primary: "", secondary: "", combined: "", family: "", gear: "", hasSpans: false };
    if (typeof rt._closedPillDom?.readPickerSpans === "function") return rt._closedPillDom.readPickerSpans(el);
    const pEl = el.querySelector?.(".picker-primary-text") || null;
    const sEl = el.querySelector?.(".picker-secondary-text.conversation-title") || el.querySelector?.(".picker-secondary-text") || null;
    if (!pEl && !sEl) return { primary: "", secondary: "", combined: "", family: "", gear: "", hasSpans: false };
    const primary = pEl && isVis(pEl) ? collectSpacedText(pEl) : "";
    const secondary = sEl && isVis(sEl) ? collectSpacedText(sEl) : "";
    const combined = normWs([primary, secondary].filter(Boolean).join(" "));
    const famM = normalizeModelText(primary || combined).match(FAM_RE);
    const gear = typeof S.normalizeGear === "function" ? (S.normalizeGear(secondary) || S.normalizeGear(primary)) : "";
    return { primary, secondary, combined, family: famM ? famM[1].toLowerCase() : "", gear, hasSpans: Boolean(combined) };
  };
  const cleanLbl = (el) => {
    if (!el || typeof el !== "object") return "";
    let aria = normWs(el.getAttribute?.("aria-label"));
    if (!aria && (String(el.tagName || "").toUpperCase() === "GEM-BUTTON" || String(el.tagName || "").toUpperCase() === "BARD-MODE-SWITCHER" || el.getAttribute?.("data-test-id") === "bard-mode-menu-button")) {
      aria = normWs(el.querySelector?.('button, \x5brole="button"\x5d')?.getAttribute?.("aria-label"));
    }
    const spans = readClosedSpans(el);
    if (spans.hasSpans && spans.combined) {
      const curAria = aria && typeof rt.parseCurrentlyAriaLabel === "function" ? rt.parseCurrentlyAriaLabel(aria) : null;
      const aNorm = normalizeModelText(aria).toLowerCase();
      const aFam = curAria?.family || (aNorm.match(FAM_RE)?.[1]?.toLowerCase() || "");
      const aGear = curAria?.gear || (typeof S.normalizeGear === "function" ? S.normalizeGear(aNorm) : "");
      const stale = Boolean((spans.family && aFam && aFam !== spans.family) || (spans.gear && aGear && aGear !== spans.gear));
      if (!aria || stale) return spans.combined;
      const aL = aria.toLowerCase(), sL = spans.combined.toLowerCase();
      return aL.includes(sL) ? aria : sL.includes(aL) ? spans.combined : spans.combined + " " + aria;
    }
    const txt = collectSpacedText(el);
    if (aria && txt) { const aL = aria.toLowerCase(), tL = txt.toLowerCase(); return aL.includes(tL) ? aria : tL.includes(aL) ? txt : txt + " " + aria; }
    return txt || aria;
  };

  function dismissWellnessBreakModal(docArg) {
    const rootDoc = getDoc(docArg);
    for (const dlg of Array.from(rootDoc?.querySelectorAll?.(DIALOG_SEL) || [])) {
      if (!dlg || dlg.disabled || !isVis(dlg) || dlg.closest?.(EXCL_SEL) || dlg.querySelector?.("rich-textarea, .ql-editor")) continue;
      const dlgText = normWs(dlg.textContent);
      if (!dlgText || !MODAL_TEXT_RE.test(dlgText)) continue;
      for (const btn of Array.from(dlg.querySelectorAll?.('button, \x5brole="button"\x5d') || [])) {
        if (!btn || btn.disabled || btn.getAttribute?.("aria-disabled") === "true" || !isVis(btn) || btn.closest?.(EXCL_SEL)) continue;
        const label = normWs(String(btn.textContent || "") + " " + (btn.getAttribute?.("aria-label") || ""));
        const hasClose = Boolean(btn.hasAttribute?.("mat-dialog-close") || btn.hasAttribute?.("matdialogclose"));
        if (SKIP_BTN_RE.test(label) || (!DISMISS_BTN_RE.test(label) && !hasClose)) continue;
        if (typeof rt.dispatchRealCoordinateClick === "function") rt.dispatchRealCoordinateClick(btn); else btn.click?.();
        return { dismissed: true, label: label || "mat-dialog-close", dialogText: dlgText.slice(0, 240) };
      }
    }
    return { dismissed: false, label: "", dialogText: "" };
  }

  function findModeSwitcherButton(escapedModelToken = "") {
    const d = getDoc(null);
    if (!d?.querySelectorAll) return null;
    for (const sel of SWITCHER_SELS) {
      const hit = Array.from(d.querySelectorAll(sel)).find((e) => !isExclNode(e) && isVis(e));
      if (hit) return hit;
    }
    const tokRe = escapedModelToken ? new RegExp("\\b" + escapedModelToken + "\\b", "i") : null;
    const matchCandidate = (b) => {
      if (isExclNode(b) || !isVis(b) || /(?:more|options|share|(?:open|close)\s+sidebar)/i.test(String(b.getAttribute?.("aria-label") || ""))) return false;
      const c = normalizeModelText(cleanLbl(b)).toLowerCase(), bareTxt = collectSpacedText(b);
      return c.includes("mode picker") || Boolean(tokRe?.test(c)) || MODEL_SW_RE.test(c) || BARE_PILL_RE.test(bareTxt) || BARE_PILL_RE.test(c);
    };
    for (const scopeSel of ['input-container button, input-container \x5brole="button"\x5d, .input-area button, .input-area \x5brole="button"\x5d', 'chat-app-side-nav-menu-button button, .side-nav-menu-button.with-pill-ui button', 'header button, header \x5brole="button"\x5d', 'button, \x5brole="button"\x5d']) {
      const hit = Array.from(d.querySelectorAll(scopeSel)).find(matchCandidate);
      if (hit) return hit;
    }
    return null;
  }

  function getClosedModeSummary(modeBtn) {
    const d = getDoc(null), btn = modeBtn || findModeSwitcherButton("");
    const labels = btn && !isExclNode(btn) && isVis(btn) ? [cleanLbl(btn)].filter(Boolean) : [];
    for (const el of Array.from(d?.querySelectorAll?.(CLOSED_SUMMARY_SEL) || [])) {
      if (!isExclNode(el) && isVis(el)) {
        const lbl = cleanLbl(el);
        if (lbl && !labels.some((p) => p.toLowerCase() === lbl.toLowerCase())) labels.push(lbl);
      }
    }
    return labels.join(" / ") || "none detected";
  }

  function inspectCurrentModelState(targetModel) {
    const d = getDoc(null), parsed = parseModelTarget(targetModel), pri = parsed.family, rawLvl = parsed.level;
    const isXhigh = rawLvl === "extra high" || rawLvl === "xhigh" || rawLvl === "x-high";
    const lvl = rawLvl === "med" ? "medium" : isXhigh ? "extra high" : rawLvl;
    const wantGear = !lvl ? "" : isXhigh ? "XHIGH" : lvl === "high" ? "HIGH" : lvl === "medium" ? "MED" : "LOW";
    const modeBtn = findModeSwitcherButton("");
    const btnLbl = modeBtn ? cleanLbl(modeBtn) : "";
    const spans = modeBtn ? readClosedSpans(modeBtn) : null;
    if (spans?.hasSpans && spans.family) {
      const famOk = spans.family === pri, lvlOk = !wantGear || (spans.gear ? spans.gear === wantGear : wantGear === "LOW");
      if ((famOk && lvlOk) || spans.gear || !famOk) {
        const sum = spans.combined || btnLbl;
        return { verified: famOk && lvlOk, hasFamily: famOk, hasLevel: lvlOk, wrongFamilies: famOk ? [] : [spans.family], combined: normalizeModelText(sum).toLowerCase(), summary: sum };
      }
    }
    const curAria = btnLbl && typeof rt.parseCurrentlyAriaLabel === "function" ? rt.parseCurrentlyAriaLabel(btnLbl) : null;
    if (curAria?.matched && curAria.family && (!spans?.family || curAria.family === spans.family)) {
      const famOk = curAria.family === pri, lvlOk = !wantGear || (curAria.gear ? curAria.gear === wantGear : wantGear === "LOW");
      if ((famOk && lvlOk) || curAria.gear || !famOk) {
        return { verified: famOk && lvlOk, hasFamily: famOk, hasLevel: lvlOk, wrongFamilies: famOk ? [] : [curAria.family], combined: curAria.phrase.toLowerCase(), summary: btnLbl };
      }
    }
    const wrong = [...FAM_TOKENS.filter((t) => t !== pri), ...(lvl ? ["low", "medium", "high", "xhigh", "extra high", "minimal"].filter((x) => x !== lvl && !(isXhigh && (x === "high" || x === "xhigh"))) : [])];
    const activeLabels = [], seen = new Set();
    const collectFrom = (sel) => {
      for (const el of Array.from(d?.querySelectorAll?.(sel) || [])) {
        if (isExclNode(el) || !isVis(el)) continue;
        const lbl = cleanLbl(el);
        if (lbl && lbl.length > 1 && lbl.length < 260 && !seen.has(lbl)) { seen.add(lbl); activeLabels.push(lbl); }
      }
    };
    collectFrom(CTRL_SCOPE_SEL);
    if (activeLabels.length === 0) collectFrom('button, \x5brole="button"\x5d, \x5brole="combobox"\x5d, mat-chip-option');
    const combined = normalizeModelText(activeLabels.join(" | ")).toLowerCase();
    const scanCombined = isXhigh ? combined.replace(/\b(?:extra\s+high|x-high)\b/gi, "xhigh") : combined;
    const bad = wrong.filter((fw) => new RegExp("\\b" + escRe(fw) + "\\b", "i").test(scanCombined));
    const priOk = new RegExp("\\b" + escRe(pri) + "\\b", "i").test(combined);
    const lvlOk = !lvl || (lvl === "low" && priOk && bad.length === 0) || (lvl === "medium" ? /\b(?:medium|med)\b/i.test(combined) : isXhigh ? /\b(?:extra\s+high|xhigh|x-high)\b/i.test(combined) : new RegExp("\\b" + escRe(lvl) + "\\b", "i").test(combined));
    return { verified: priOk && lvlOk && bad.length === 0, hasFamily: priOk, hasLevel: lvlOk, wrongFamilies: bad, combined, summary: activeLabels.slice(0, 14).join(" / ") || "none detected" };
  }

  return Object.assign(rt, {
    _modalHelpers: { getDoc, isInj, isVis, isExplicitSw, isExclNode, cleanLbl, readClosedSpans, escRe, normalizeModelText, parseModelTarget, MODEL_SW_RE, FAM_TOKENS, FAM_RE },
    dismissWellnessBreakModal, findModeSwitcherButton, getClosedModeSummary, inspectCurrentModelState,
  });
};

const _installMenuOverlayStage = function installMainWorldMenuOverlayStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const H = rt._modalHelpers;
  const MENU_ROOT_SEL = '.cdk-overlay-container gem-menu\x5brole="menu"\x5d, .cdk-overlay-container \x5bdata-test-id="gem-mode-menu"\x5d, .cdk-overlay-container \x5bdata-test-id="bard-mode-popover-menu"\x5d, .cdk-overlay-container \x5brole="menu"\x5d, .cdk-overlay-container \x5brole="listbox"\x5d, gem-menu\x5brole="menu"\x5d, \x5bdata-test-id="gem-mode-menu"\x5d, \x5bdata-test-id="bard-mode-popover-menu"\x5d, .cdk-overlay-popover \x5brole="menu"\x5d, \x5bpopover\x5d \x5brole="menu"\x5d, .cdk-overlay-popover \x5brole="listbox"\x5d';
  const MENU_ITEM_SEL = '.cdk-overlay-container gem-menu-item, .cdk-overlay-container \x5brole="menuitemradio"\x5d, .cdk-overlay-container \x5brole="menuitem"\x5d, .cdk-overlay-container \x5brole="option"\x5d, .cdk-overlay-container .mat-mdc-menu-item, .cdk-overlay-container mat-chip-option, .cdk-overlay-container \x5brole="radio"\x5d, gem-menu gem-menu-item, gem-menu \x5brole="menuitemradio"\x5d, gem-menu \x5brole="menuitem"\x5d, .cdk-overlay-popover gem-menu-item, .cdk-overlay-popover \x5brole="menuitemradio"\x5d, .cdk-overlay-popover \x5brole="menuitem"\x5d, .cdk-overlay-popover \x5brole="option"\x5d, .cdk-overlay-popover .mat-mdc-menu-item, \x5bpopover\x5d gem-menu-item, \x5bpopover\x5d \x5brole="menuitemradio"\x5d';

  const sleepMs = (ms) => {
    if (typeof rt.sleep === "function") return rt.sleep(ms);
    if (typeof win?.__WMC_SLEEP_BRIDGE_FN__ === "function") return win.__WMC_SLEEP_BRIDGE_FN__(ms);
    const hasWinSet = typeof win?.setTimeout === "function";
    const raw = hasWinSet ? win.setTimeout : typeof globalThis?.setTimeout === "function" ? globalThis.setTimeout : null;
    return raw ? new Promise((r) => Reflect.apply(raw, hasWinSet ? win : globalThis, [r, Math.max(0, Number(ms) || 0)])) : Promise.resolve();
  };
  const clickEl = (el) => { if (!el) return; if (typeof rt.dispatchRealCoordinateClick === "function") rt.dispatchRealCoordinateClick(el); else el.click?.(); };
  const isItemExpanded = (el) => Boolean(rt.isSubmenuExpanded?.(el) || String(el?.getAttribute?.("aria-expanded") || "").trim().toLowerCase() === "true");
  const isAccordionParent = (el) => {
    if (!el || typeof el !== "object") return false;
    const val = String(el.getAttribute?.("value") || "").trim().toLowerCase();
    const ae = String(el.getAttribute?.("aria-expanded") || "").trim().toLowerCase();
    if (val === "thinking_level" || ae === "true" || ae === "false") return true;
    return Boolean(rt.isThinkingSubmenuRow?.(el));
  };

  const findOpenGemMenuRoot = () => {
    const d = H.getDoc(null);
    return Array.from(d?.querySelectorAll?.(MENU_ROOT_SEL) || []).find((el) => !H.isInj(el) && !el.closest?.("model-response, user-query, message-content") && H.isVis(el)) || null;
  };
  const queryOverlayMenuItems = () => {
    const d = H.getDoc(null);
    const raw = Array.from(d?.querySelectorAll?.(MENU_ITEM_SEL) || []).filter((el) => !H.isInj(el) && !el.closest?.("model-response, user-query, message-content") && H.isVis(el));
    return raw.filter((el) => !raw.some((o) => o !== el && !isAccordionParent(o) && o.contains?.(el)));
  };
  const isModeMenuOpen = () => queryOverlayMenuItems().length > 0;

  async function ensureModeMenuOpen(modeBtn) {
    if (isModeMenuOpen()) return true;
    if (!modeBtn || !H.isVis(modeBtn)) return false;
    clickEl(modeBtn);
    for (let tick = 0; tick < 8; tick++) {
      await sleepMs(100);
      if (isModeMenuOpen()) return true;
    }
    return isModeMenuOpen();
  }

  async function ensureModeMenuClosed(modeBtn) {
    if (!isModeMenuOpen()) return;
    const d = H.getDoc(null), menuRoot = findOpenGemMenuRoot();
    const popHost = menuRoot?.closest?.(".cdk-overlay-popover, \x5bpopover\x5d") || null;
    const escInit = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true, composed: true };
    if (typeof KeyboardEvent === "function") {
      for (const t of [d?.activeElement, menuRoot, popHost, d?.body].filter(Boolean)) {
        try { t.dispatchEvent?.(new KeyboardEvent("keydown", escInit)); t.dispatchEvent?.(new KeyboardEvent("keyup", escInit)); } catch (_) {}
      }
    }
    await sleepMs(220);
    if (!isModeMenuOpen()) return;
    const backdrop = d?.querySelector?.(".cdk-overlay-backdrop.cdk-overlay-backdrop-showing");
    if (backdrop) { clickEl(backdrop); await sleepMs(220); if (!isModeMenuOpen()) return; }
    const neutral = rt.getPromptEditor?.() || d?.querySelector?.("header") || d?.body;
    if (neutral && (!menuRoot || !menuRoot.contains?.(neutral))) { clickEl(neutral); await sleepMs(220); if (!isModeMenuOpen()) return; }
    if (modeBtn && H.isVis(modeBtn) && isModeMenuOpen()) { clickEl(modeBtn); await sleepMs(250); }
    if (isModeMenuOpen() && typeof popHost?.hidePopover === "function") { try { popHost.hidePopover(); } catch (_) {} await sleepMs(150); }
  }

  async function triggerGemMenuItem(itemEl) {
    if (!itemEl || isItemExpanded(itemEl)) return;
    const isDone = () => !isModeMenuOpen() || itemEl.isConnected === false || Boolean(rt._isElementMarkedActive?.(itemEl)) || isItemExpanded(itemEl);
    try { win?.focus?.(); itemEl.focus?.(); } catch (_) {}
    clickEl(itemEl);
    await sleepMs(320);
    if (!isDone()) {
      const box = itemEl.querySelector?.(".label-container") || itemEl.querySelector?.("gem-menu-item-content");
      if (box && H.isVis(box)) { clickEl(box); await sleepMs(260); }
    }
    if (!isDone() && typeof KeyboardEvent === "function") {
      for (const k of [{ key: "Enter", code: "Enter", keyCode: 13 }, { key: " ", code: "Space", keyCode: 32 }]) {
        if (isDone()) break;
        const init = { key: k.key, code: k.code, keyCode: k.keyCode, which: k.keyCode, bubbles: true, cancelable: true, composed: true };
        itemEl.dispatchEvent?.(new KeyboardEvent("keydown", init)); itemEl.dispatchEvent?.(new KeyboardEvent("keyup", init));
        await sleepMs(220);
        if (isDone()) break;
      }
    }
  }

  return Object.assign(rt, {
    _menuOverlay: { sleepMs, clickEl, findOpenGemMenuRoot, queryOverlayMenuItems, isModeMenuOpen, ensureModeMenuOpen, ensureModeMenuClosed, triggerGemMenuItem },
  });
};

const _installMenuInspectStage = function installMainWorldMenuInspectStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const H = rt._modalHelpers, M = rt._menuOverlay;
  const LEVEL_TOK_RE = /\b(extra\s+high|xhigh|low|medium|high|minimal)\b/i;
  const TRAIL_RBR_RE = /\]+$/g;
  const SELECTED_CLASSES = new Set(["selected", "is-selected", "checked", "is-checked", "mdc-list-item--selected", "mat-mdc-chip-selected", "mdc-evolution-chip--selected", "selected-mode"]);
  const DISABLED_CLASSES = new Set(["disabled", "is-disabled", "mat-mdc-menu-item-disabled", "mdc-list-item--disabled", "locked", "is-locked", "quota-locked"]);
  const LOCK_ICON_NAMES = new Set(["lock", "lock_outline", "lock_clock"]);

  const getMenuItemTextParts = (el) => {
    const lEl = el?.querySelector?.(".label") || null, sEl = el?.querySelector?.(".sublabel") || null;
    const pri = lEl ? String(lEl.textContent || "").replace(/\s+/g, " ").trim() : "", sub = sEl ? String(sEl.textContent || "").replace(/\s+/g, " ").trim() : "";
    if (pri || sub) { const comb = [pri, sub].filter(Boolean).join(" ").trim(); return { primary: pri, primaryLower: pri.toLowerCase(), sub, subLower: sub.toLowerCase(), clean: comb, lower: comb.toLowerCase() }; }
    const clean = H.cleanLbl(el);
    return { primary: clean, primaryLower: clean.toLowerCase(), sub: "", subLower: "", clean, lower: clean.toLowerCase() };
  };
  const isMenuItemDisabled = (el) => {
    if (!el || el.disabled === true) return true;
    for (const n of [el, ...Array.from(el.querySelectorAll?.("*") || [])]) {
      if (n.disabled === true || n.getAttribute?.("aria-disabled") === "true" || n.getAttribute?.("data-disabled") === "true" || n.getAttribute?.("data-locked") === "true") return true;
      if (n.hasAttribute?.("disabled") && ["", "true", "disabled"].includes(String(n.getAttribute("disabled") || "").toLowerCase())) return true;
      if (Array.from(n.classList || []).some((c) => DISABLED_CLASSES.has(c.toLowerCase()))) return true;
    }
    for (const ic of Array.from(el.querySelectorAll?.("gem-icon, mat-icon, .material-icons, .google-symbols, \x5bdata-mat-icon-name\x5d") || [])) {
      if (!H.isVis(ic)) continue;
      const al = String(ic.getAttribute?.("aria-label") || "").trim().toLowerCase(), t = String(ic.textContent || "").trim().toLowerCase();
      const nm = String(ic.getAttribute?.("data-mat-icon-name") || ic.getAttribute?.("fonticon") || "").toLowerCase();
      if (LOCK_ICON_NAMES.has(t) || LOCK_ICON_NAMES.has(nm) || /\blocked\b/i.test(al)) return true;
    }
    return false;
  };
  const isElementMarkedActive = (el) => {
    if (!el) return false;
    const ac = String(el.getAttribute?.("aria-checked") || "").toLowerCase(), as = String(el.getAttribute?.("aria-selected") || "").toLowerCase();
    if (ac === "false" || as === "false") return false;
    if (ac === "true" || as === "true") return true;
    for (const ic of Array.from(el.querySelectorAll?.('gem-icon\x5baria-label="Selected" i\x5d, mat-icon, .material-icons, .google-symbols, \x5bdata-mat-icon-name\x5d') || [])) {
      if (!H.isVis(ic)) continue;
      const al = String(ic.getAttribute?.("aria-label") || "").trim().toLowerCase(), t = String(ic.textContent || "").trim().toLowerCase();
      const nm = String(ic.getAttribute?.("data-mat-icon-name") || ic.getAttribute?.("fonticon") || "").toLowerCase();
      if (al === "selected" || ["check", "done", "check_circle", "radio_button_checked"].includes(t) || ["check", "done", "check_circle"].includes(nm)) return true;
    }
    for (const n of [el, ...Array.from(el.querySelectorAll?.("*") || [])]) {
      if (["aria-checked", "aria-selected", "aria-pressed"].some((a) => n.getAttribute?.(a) === "true")) return true;
      if (Array.from(n.classList || []).some((c) => SELECTED_CLASSES.has(c.toLowerCase()))) return true;
    }
    return false;
  };

  function inspectOpenModeMenu(modelRe, levelRe, wrongModelRe, wrongLevelRe) {
    const items = M.queryOverlayMenuItems(), menuRoot = M.findOpenGemMenuRoot();
    const dividerEl = menuRoot?.querySelector?.('mat-divider, \x5brole="separator"\x5d') || null;
    const modelEntries = [], levelEntries = [], menuDump = [], seenDump = new Set();
    let submenuRowEntry = null;
    for (const el of items) {
      const p = getMenuItemTextParts(el), selected = isElementMarkedActive(el), disabled = isMenuItemDisabled(el);
      const hasModeId = Boolean(el.hasAttribute?.("data-mode-id") || String(el.getAttribute?.("data-test-id") || "").startsWith("bard-mode-option"));
      const afterDiv = Boolean(dividerEl && typeof dividerEl.compareDocumentPosition === "function" && (dividerEl.compareDocumentPosition(el) & 4));
      const isSubmenu = !hasModeId && Boolean(rt.isThinkingSubmenuRow?.(el, getMenuItemTextParts) || rt.isThinkingSubmenuRow?.(p.clean));
      const isLvl = !hasModeId && (isSubmenu || afterDiv || (LEVEL_TOK_RE.test(p.primaryLower) && !H.MODEL_SW_RE.test(p.subLower)));
      if (p.clean && p.clean.length < 180) {
        const tag = (isLvl ? "LVL:" : "MDL:") + p.clean + (selected ? "(SELECTED)" : "") + (disabled ? "(DISABLED)" : "");
        if (!seenDump.has(tag)) { seenDump.add(tag); menuDump.push(tag); }
      }
      if (isSubmenu) { if (!submenuRowEntry) submenuRowEntry = { el, ...p, selected, disabled, isSubmenu: true }; continue; }
      (isLvl ? levelEntries : modelEntries).push({ el, ...p, selected, disabled });
    }
    const tModel = modelRe ? modelEntries.find((e) => (modelRe.test(e.subLower) || modelRe.test(e.lower)) && (!wrongModelRe || (!wrongModelRe.test(e.subLower) && !wrongModelRe.test(e.lower)))) : null;
    const badModel = modelRe ? modelEntries.some((e) => e.selected && wrongModelRe?.test(e.lower) && !modelRe.test(e.lower)) : false;
    const tLevel = levelRe ? levelEntries.find((e) => (levelRe.test(e.primaryLower) || levelRe.test(e.lower)) && (!wrongLevelRe || !wrongLevelRe.test(e.primaryLower) || (levelRe.test(e.primaryLower) && !/extra\s+high/i.test(e.primaryLower) === false))) : null;
    const badLevel = levelEntries.some((e) => e.selected && !(levelRe && (levelRe.test(e.primaryLower) || levelRe.test(e.lower))) && wrongLevelRe && (wrongLevelRe.test(e.primaryLower) || wrongLevelRe.test(e.lower)));
    return {
      itemCount: items.length, submenuRowEntry,
      modelSelected: !modelRe ? true : Boolean(tModel && !tModel.disabled && tModel.selected && !badModel),
      levelSelected: !levelRe ? true : Boolean(tLevel && !tLevel.disabled && tLevel.selected && !badLevel),
      targetModelEl: tModel?.el || null, targetModelEntry: tModel || null, targetLevelEl: tLevel?.el || null, targetLevelEntry: tLevel || null,
      selectedModelEntry: modelEntries.find((e) => e.selected) || null, selectedLevelEntry: levelEntries.find((e) => e.selected) || null,
      modelEntries, levelEntries, menuDump,
    };
  }

  const formatMenuActiveSummary = (ms, fb) => {
    const parts = [];
    if (ms?.selectedModelEntry) parts.push(ms.selectedModelEntry.sub || ms.selectedModelEntry.clean);
    else if (fb && fb !== "none detected") parts.push(fb);
    if (ms?.selectedLevelEntry) parts.push(ms.selectedLevelEntry.primary || ms.selectedLevelEntry.clean);
    return parts.join(" / ") || fb || "none detected";
  };
  const resolveTargetSpec = (rawTarget) => {
    const c = String(rawTarget || "").trim().replace(/^\[+/g, "").replace(TRAIL_RBR_RE, "").trim().toLowerCase();
    if (!c || c === "none") return null;
    if (c === "xhigh" || c === "extra high" || c === "x-high") return { gear: "XHIGH", token: "xhigh", label: "Extra High", matchRe: /\b(?:extra\s+high|xhigh|x-high)\b/i, wrongRe: /\b(high|extra\s+thorough|medium|med|balanced|low|minimal|faster)\b/i };
    if (c === "high") return { gear: "HIGH", token: "high", label: "High", matchRe: /\b(?:high|extra\s+thorough)\b/i, wrongRe: /\b(extra\s+high|xhigh|x-high|medium|med|balanced|low|minimal|faster)\b/i };
    if (c === "med" || c === "medium") return { gear: "MED", token: "medium", label: "Medium", matchRe: /\b(medium|med|balanced)\b/i, wrongRe: /\b(extra\s+high|xhigh|x-high|high|extra\s+thorough|low|minimal|faster)\b/i };
    if (c === "low") return { gear: "LOW", token: "low", label: "Low", matchRe: /\blow\b/i, wrongRe: /\b(extra\s+high|xhigh|x-high|high|extra\s+thorough|medium|med|balanced|minimal)\b/i };
    if (c === "minimal") return { gear: "LOW", token: "minimal", label: "Minimal", matchRe: /\bminimal\b/i, wrongRe: /\b(extra\s+high|xhigh|x-high|high|extra\s+thorough|medium|med|balanced|low)\b/i };
    return { gear: c.toUpperCase(), token: c, label: c.charAt(0).toUpperCase() + c.slice(1), matchRe: new RegExp("\\b" + H.escRe(c) + "\\b", "i"), wrongRe: /$^/ };
  };

  return Object.assign(rt, { _isElementMarkedActive: isElementMarkedActive, _menuInspect: { inspectOpenModeMenu, formatMenuActiveSummary, resolveTargetSpec } });
};

const _installPickerSyncStage = function installMainWorldPickerSyncStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const H = rt._modalHelpers, M = rt._menuOverlay, I = rt._menuInspect;
  const FAST_QUOTA_RE = /\b(flash|lite|quick\s+answers)\b/i, LOW_ONLY_LEVEL_RE = /\b(low|minimal|faster)\b/i;
  const OUTSIDE_QUOTA_RE = /\b(?:you(?:'ve| have)\s+reached\s+your|usage\s+limit|rate\s+limit|quota(?:\s+exceeded|\s+limit|\s+reached)?|too\s+many\s+requests|limit\s+reached|try\s+again\s+after|upgrade\s+to\s+google\s+ai)\b/i;
  const PS = () => Object.assign({ VERIFIED: "VERIFIED", QUOTA_DOWNGRADED: "QUOTA_DOWNGRADED", ERROR_QUOTA_GEAR_LOCKED: "ERROR_QUOTA_GEAR_LOCKED", UNVERIFIED_PICKER_UI: "UNVERIFIED_PICKER_UI", EDITOR_BUSY: "EDITOR_BUSY" }, rt.PICKER_STATUS || {});
  const ST = () => rt.PAGE_STATES || { IDLE: "IDLE", COMPLETE: "COMPLETE", ERROR_QUOTA: "ERROR_QUOTA", STREAMING: "STREAMING" };
  const pageSt = () => (typeof rt.getPageState === "function" ? rt.getPageState() : ST().IDLE), isIdleSt = (s) => s === ST().IDLE || s === (ST().COMPLETE || "COMPLETE");
  const hasOutsideQuota = () => (rt.getOutsideAlertTexts?.() || []).some((t) => (typeof rt.isQuotaErrorText === "function" ? rt.isQuotaErrorText(t) : OUTSIDE_QUOTA_RE.test(String(t || ""))));
  const isOmittedHighMedLocked = (isHighOrMed, menu) => Boolean(isHighOrMed && Array.isArray(menu?.levelEntries) && menu.levelEntries.length > 0 && menu.levelEntries.some((e) => LOW_ONLY_LEVEL_RE.test(e.primaryLower || e.lower)));
  const normTxt = (s) => (typeof H.normalizeModelText === "function" ? H.normalizeModelText(s) : String(s || "")).toLowerCase();
  const resolveFallbackFamily = (mdl, fallback) => H.FAM_TOKENS.find((t) => new RegExp("\\b" + H.escRe(t) + "\\b", "i").test(normTxt(String(mdl?.slug || mdl?.label || "")))) || H.parseModelTarget(normTxt(String(mdl?.slug || mdl?.label || ""))).family || fallback;
  const withDiag = (res, modeBtn, isFail = false) => {
    const d = H.getDoc(null), diag = typeof rt.buildPickerDiagnostics === "function" ? rt.buildPickerDiagnostics(d, { modeBtn }) : null;
    if (res.quotaDowngraded && typeof rt.invalidateVerifiedPickerCache === "function") rt.invalidateVerifiedPickerCache({ doc: d });
    if (diag) {
      res.pillText = diag.pillText; res.pillMounted = diag.pillMounted; res.menuFound = diag.menuFound; res.activeSlot = diag.activeSlot;
      if (isFail && typeof rt.formatFailureDetail === "function" && !String(res.logMsg || "").includes("pillText=")) res.logMsg = rt.formatFailureDetail(diag, res.logMsg || "Picker UI unverified");
    }
    return res;
  };
  const markOk = (res, modeBtn, model, gear) => {
    if (typeof rt.recordVerifiedPickerState === "function") rt.recordVerifiedPickerState({ model: model || res.resolvedModel || "", gear: gear || "", pillText: res.activeSummary || "" }, { doc: H.getDoc(null) });
    return withDiag(res, modeBtn, false);
  };
  const tryCollapsedSubmenu = async (menu, spec, mRe, lvlRe, wmRe, wrongRe, modeBtn, verifyOnly) => {
    if (menu?.targetLevelEntry || !menu?.submenuRowEntry || typeof rt.selectLevelFromSubmenu !== "function") return null;
    return await rt.selectLevelFromSubmenu(spec, {
      submenuEl: menu.submenuRowEntry.el, verifyOnly: Boolean(verifyOnly),
      inspectMenu: () => I.inspectOpenModeMenu(mRe, lvlRe, wmRe, wrongRe),
      checkClosedPill: () => { const s = normTxt(rt.getClosedModeSummary(modeBtn)); return Boolean(lvlRe && lvlRe.test(s) && (!wrongRe || !wrongRe.test(s))); },
    });
  };

  async function ensureThinkingLevelOnly(targetLevel, opts = {}) {
    rt.dismissWellnessBreakModal();
    const spec = I.resolveTargetSpec(targetLevel), P = PS(), S = ST(), allowBusy = Boolean(opts?.allowWhenBusy === true), lockCode = P.ERROR_QUOTA_GEAR_LOCKED || "ERROR_QUOTA_GEAR_LOCKED";
    if (!spec) return withDiag({ verified: true, statusCode: P.VERIFIED, quotaDowngraded: false, pageState: pageSt(), activeSummary: rt.getClosedModeSummary(rt.findModeSwitcherButton("")), logMsg: "No thinking level requested." }, null);
    const isHighOrMed = spec.gear === "XHIGH" || spec.gear === "HIGH" || spec.gear === "MED";
    const checkQuota = () => (isHighOrMed && (pageSt() === S.ERROR_QUOTA || hasOutsideQuota())) ? withDiag({ verified: false, statusCode: P.QUOTA_DOWNGRADED, quotaDowngraded: true, pageState: S.ERROR_QUOTA, activeSummary: rt.getClosedModeSummary(rt.findModeSwitcherButton("")), logMsg: "Active quota alert detected outside response while requesting [" + spec.gear + "]." }, null) : null;
    const qImm = checkQuota(); if (qImm) return qImm;
    if (!allowBusy && !isIdleSt(pageSt()) && pageSt() !== S.ERROR_QUOTA) {
      const waitMs = Number.isFinite(Number(opts?.idleWaitMs)) ? Math.max(0, Number(opts.idleWaitMs)) : 6000;
      if (waitMs > 0 && typeof rt.waitUntilGeminiIdle === "function") await rt.waitUntilGeminiIdle(waitMs).catch(() => {});
      const qPost = checkQuota(); if (qPost) return qPost;
      const cur = pageSt();
      if (!isIdleSt(cur) && cur !== S.ERROR_QUOTA) return withDiag({ verified: false, statusCode: P.EDITOR_BUSY, quotaDowngraded: false, pageState: cur, activeSummary: rt.getClosedModeSummary(rt.findModeSwitcherButton("")), logMsg: "Cannot adjust thinking picker while Gemini page state is " + cur + "." }, null);
    }
    const initBtn = rt.findModeSwitcherButton(""), initBtnLbl = initBtn && H.isVis(initBtn) ? H.cleanLbl(initBtn) : "";
    const closedInit = allowBusy || isIdleSt(pageSt()) ? rt.getClosedModeSummary(initBtn) : "";
    if (closedInit && closedInit !== "none detected" && isHighOrMed && FAST_QUOTA_RE.test(closedInit)) return withDiag({ verified: false, statusCode: P.QUOTA_DOWNGRADED, quotaDowngraded: true, pageState: pageSt(), activeSummary: closedInit, logMsg: "Quota-throttled fast model detected on closed switcher (" + closedInit + ") while requesting [" + spec.gear + "]." }, initBtn);
    const btnTokRe = spec.gear === "MED" ? /\b(?:medium|med)\b/i : spec.gear === "XHIGH" ? /\b(?:extra\s+high|xhigh)\b/i : new RegExp("\\b" + H.escRe(spec.token) + "\\b", "i");
    const btnBadRe = isHighOrMed ? new RegExp(spec.wrongRe.source + "|\\b(?:fast|flash|lite)\\b", "i") : spec.wrongRe;
    const scrubBad = (s) => { const n = normTxt(s); return spec.gear === "XHIGH" ? n.replace(/\b(?:extra\s+high|x-high)\b/gi, "xhigh") : n; };
    const pillLvlMatch = (s) => { const ns = scrubBad(s); return Boolean(ns && !btnBadRe.test(ns) && (btnTokRe.test(ns) || (spec.gear === "LOW" && H.FAM_RE.test(ns)))); };
    const closedConflict = Boolean((initBtnLbl && btnBadRe.test(scrubBad(initBtnLbl))) || (closedInit && closedInit !== "none detected" && btnBadRe.test(scrubBad(closedInit))));
    if (initBtnLbl && pillLvlMatch(initBtnLbl) && closedInit && closedInit !== "none detected" && pillLvlMatch(closedInit) && pageSt() !== S.ERROR_QUOTA) return markOk({ verified: true, statusCode: P.VERIFIED, quotaDowngraded: false, pageState: pageSt(), activeSummary: closedInit, logMsg: "✓ Closed mode pill already matches '" + spec.label + "' (" + closedInit + ")." }, initBtn, "", spec.gear);
    if (!closedConflict && opts?.forcePickerReselect !== true && !rt.findOpenPeriodicTableModal?.(H.getDoc(null)) && typeof rt.resolveClosedOrSplitPill === "function") {
      const sp = rt.resolveClosedOrSplitPill(H.getDoc(null), { gear: spec.gear, modeBtn: initBtn, pageState: pageSt() }, opts);
      if (sp?.quotaDowngraded) return withDiag({ verified: false, statusCode: P.QUOTA_DOWNGRADED, quotaDowngraded: true, pageState: pageSt(), activeSummary: sp.activeSummary, logMsg: "Quota-throttled fast model detected (" + sp.activeSummary + ") while requesting [" + spec.gear + "]." }, initBtn);
      if (sp?.matched) { if (sp.source === "open_menu_checked") await M.ensureModeMenuClosed(initBtn); return markOk({ verified: true, statusCode: P.VERIFIED, quotaDowngraded: false, pageState: pageSt(), activeSummary: sp.activeSummary, logMsg: "✓ Verified '" + spec.label + "' via " + sp.source + " (" + sp.activeSummary + ")." }, initBtn, sp.family, spec.gear); }
    }
    let modeBtn = initBtn || rt.findModeSwitcherButton("");
    for (let i = 0; i < (Number(opts?.maxWaitAttempts) || 4) && !modeBtn; i++) { await M.sleepMs(300); modeBtn = rt.findModeSwitcherButton(""); }
    const closedSum = rt.getClosedModeSummary(modeBtn);
    if (isHighOrMed && FAST_QUOTA_RE.test((modeBtn ? H.cleanLbl(modeBtn) : "") || closedSum)) return withDiag({ verified: false, statusCode: P.QUOTA_DOWNGRADED, quotaDowngraded: true, pageState: pageSt(), activeSummary: closedSum, logMsg: "Quota-throttled fast model detected on closed switcher (" + closedSum + ") while requesting [" + spec.gear + "]." }, modeBtn);
    if (!modeBtn) return withDiag({ verified: false, statusCode: P.UNVERIFIED_PICKER_UI, quotaDowngraded: false, pageState: pageSt(), activeSummary: closedSum, logMsg: "Mode switcher button not found (Closed UI: " + closedSum + ")." }, null, true);
    if (!(await M.ensureModeMenuOpen(modeBtn))) return withDiag({ verified: false, statusCode: P.UNVERIFIED_PICKER_UI, quotaDowngraded: false, pageState: pageSt(), activeSummary: closedSum, logMsg: "Could not open gem-menu from '" + H.cleanLbl(modeBtn) + "' (Closed UI: " + closedSum + ")." }, modeBtn, true);
    if (typeof rt.scrapeModelCatalogFromDoc === "function" && typeof rt.buildSlotCatalogSnapshot === "function") rt.buildSlotCatalogSnapshot(rt.scrapeModelCatalogFromDoc(H.getDoc(null)));

    const lvlRe = spec.matchRe || new RegExp("\\b" + H.escRe(spec.token) + "\\b", "i"), wrongRe = spec.wrongRe || null;
    let menu = I.inspectOpenModeMenu(null, lvlRe, null, wrongRe);
    if (isHighOrMed && menu.selectedModelEntry && FAST_QUOTA_RE.test(menu.selectedModelEntry.lower)) { const s = I.formatMenuActiveSummary(menu, closedSum); await M.ensureModeMenuClosed(modeBtn); return withDiag({ verified: false, statusCode: P.QUOTA_DOWNGRADED, quotaDowngraded: true, pageState: pageSt(), activeSummary: s, logMsg: "Active model in gem-menu is fast/quota-throttled (" + s + ")." }, modeBtn); }
    if (!menu.targetLevelEntry && !menu.submenuRowEntry) { await M.sleepMs(240); menu = I.inspectOpenModeMenu(null, lvlRe, null, wrongRe); }
    const sub = await tryCollapsedSubmenu(menu, spec, null, lvlRe, null, wrongRe, modeBtn, opts?.verifyOnly);
    if (sub?.handled) {
      const s = I.formatMenuActiveSummary(sub.menu, rt.getClosedModeSummary(modeBtn));
      await M.ensureModeMenuClosed(rt.findModeSwitcherButton("") || modeBtn);
      if (sub.disabled) return withDiag({ verified: false, statusCode: isHighOrMed ? lockCode : P.QUOTA_DOWNGRADED, quotaDowngraded: true, quotaGearLocked: isHighOrMed, pageState: pageSt(), activeSummary: s, logMsg: sub.logMsg }, modeBtn);
      if (sub.verified) return markOk({ verified: true, statusCode: P.VERIFIED, quotaDowngraded: false, pageState: pageSt(), activeSummary: s, logMsg: "✓ " + sub.logMsg }, modeBtn, sub.menu?.selectedModelEntry?.sub || "", spec.gear);
      menu = sub.menu || menu;
    }
    if (menu.targetLevelEntry?.disabled) {
      const s = I.formatMenuActiveSummary(menu, closedSum); await M.ensureModeMenuClosed(modeBtn);
      return withDiag({ verified: false, statusCode: isHighOrMed ? lockCode : P.QUOTA_DOWNGRADED, quotaDowngraded: true, quotaGearLocked: isHighOrMed, pageState: pageSt(), activeSummary: s, logMsg: "Thinking level '" + spec.label + "' is disabled/locked in gem-menu (" + (menu.menuDump.join(" | ") || "empty menu") + ")." }, modeBtn);
    }
    if (!menu.targetLevelEntry) {
      const s = I.formatMenuActiveSummary(menu, closedSum); await M.ensureModeMenuClosed(modeBtn);
      if (isOmittedHighMedLocked(isHighOrMed, menu)) return withDiag({ verified: false, statusCode: lockCode, quotaDowngraded: true, quotaGearLocked: true, pageState: pageSt(), activeSummary: s, logMsg: "Thinking level '" + spec.label + "' unavailable/locked in level menu (" + (menu.menuDump.join(" | ") || s) + ")." }, modeBtn);
      return withDiag({ verified: false, statusCode: P.UNVERIFIED_PICKER_UI, quotaDowngraded: false, pageState: pageSt(), activeSummary: s, logMsg: "Thinking level '" + spec.label + "' not found in current picker UI (" + (menu.menuDump.join(" | ") || "empty menu") + ")." }, modeBtn, true);
    }
    if (menu.levelSelected) { const s = I.formatMenuActiveSummary(menu, closedSum); await M.ensureModeMenuClosed(modeBtn); return markOk({ verified: true, statusCode: P.VERIFIED, quotaDowngraded: false, pageState: pageSt(), activeSummary: s, logMsg: "✓ Verified thinking level '" + spec.label + "' (" + s + ")." }, modeBtn, menu.selectedModelEntry?.sub || "", spec.gear); }
    if (opts?.verifyOnly) { const s = I.formatMenuActiveSummary(menu, closedSum); await M.ensureModeMenuClosed(modeBtn); return withDiag({ verified: false, statusCode: P.UNVERIFIED_PICKER_UI, quotaDowngraded: false, pageState: pageSt(), activeSummary: s, logMsg: "Verify-Only gem-menu check saw (" + (menu.menuDump.join(" | ") || s) + ")." }, modeBtn, true); }

    await M.triggerGemMenuItem(menu.targetLevelEntry.el);
    await M.sleepMs(260);
    modeBtn = rt.findModeSwitcherButton("") || modeBtn;
    if (await M.ensureModeMenuOpen(modeBtn)) {
      const fin = I.inspectOpenModeMenu(null, lvlRe, null, wrongRe), finSum = I.formatMenuActiveSummary(fin, rt.getClosedModeSummary(modeBtn));
      await M.ensureModeMenuClosed(rt.findModeSwitcherButton("") || modeBtn);
      const gearLocked = Boolean(isHighOrMed && (fin.targetLevelEntry?.disabled || (!fin.targetLevelEntry && isOmittedHighMedLocked(isHighOrMed, fin))));
      const fastDowngraded = Boolean(isHighOrMed && ((fin.selectedModelEntry && FAST_QUOTA_RE.test(fin.selectedModelEntry.lower)) || FAST_QUOTA_RE.test(finSum)));
      const qHit = Boolean(gearLocked || fastDowngraded || fin.targetLevelEntry?.disabled);
      if (fin.levelSelected && !qHit) return markOk({ verified: true, statusCode: P.VERIFIED, quotaDowngraded: false, pageState: pageSt(), activeSummary: finSum, logMsg: "✓ Auto-selected & verified thinking level '" + spec.label + "' (" + finSum + ")." }, modeBtn, fin.selectedModelEntry?.sub || "", spec.gear);
      return withDiag({ verified: false, statusCode: gearLocked ? lockCode : (qHit ? P.QUOTA_DOWNGRADED : P.UNVERIFIED_PICKER_UI), quotaDowngraded: qHit, ...(gearLocked ? { quotaGearLocked: true } : {}), pageState: pageSt(), activeSummary: finSum, logMsg: "Clicked '" + spec.label + "', but post-verify gem-menu saw (" + (fin.menuDump.join(" | ") || finSum) + ")." }, modeBtn, !qHit);
    }
    await M.ensureModeMenuClosed(modeBtn);
    const postSum = rt.getClosedModeSummary(modeBtn), postQ = isHighOrMed && FAST_QUOTA_RE.test(postSum);
    if (!postQ && (pillLvlMatch(postSum) || rt._isElementMarkedActive?.(menu.targetLevelEntry.el))) return markOk({ verified: true, statusCode: P.VERIFIED, quotaDowngraded: false, pageState: pageSt(), activeSummary: postSum, logMsg: "✓ Auto-selected thinking level '" + spec.label + "' (" + postSum + ")." }, modeBtn, "", spec.gear);
    return withDiag({ verified: false, statusCode: postQ ? P.QUOTA_DOWNGRADED : P.UNVERIFIED_PICKER_UI, quotaDowngraded: postQ, pageState: pageSt(), activeSummary: postSum, logMsg: "Clicked '" + spec.label + "', but post-check saw (" + postSum + ")." }, modeBtn, !postQ);
  }

  async function ensureModelSelected(targetModel, verifyOnly = false) {
    rt.dismissWellnessBreakModal();
    if (targetModel === "") return { verified: true, modelVerified: true, logMsg: "No target model specified." };
    const eff = String(targetModel || "Carbon High").trim();
    if (!eff) return { verified: true, modelVerified: true, logMsg: "No target model specified." };
    const opts = rt._ptableGuard?.activeOpts || {}, parsed = H.parseModelTarget(eff), rawM = parsed.family || "carbon", rawL = parsed.level, rawSpec = I.resolveTargetSpec(rawL), P = PS();
    const slotKey = String(typeof rt.normalizeCatalogSlotKey === "function" ? rt.normalizeCatalogSlotKey(H.getDoc(null)?.location?.href || 0) : 0);
    const cachedSnap = rt.modelCatalogBySlot?.[slotKey] || null;
    const fbOpt = !verifyOnly && cachedSnap && typeof rt.resolveClosestLiveOption === "function" ? rt.resolveClosestLiveOption(cachedSnap, { model: rawM, gear: rawL }) : null;
    const effM = fbOpt?.found && fbOpt.fallbackUsed && fbOpt.model ? resolveFallbackFamily(fbOpt.model, rawM) : rawM;
    const fbGear = fbOpt?.found && fbOpt.fallbackUsed && fbOpt.gear && (String(fbOpt.gear).toLowerCase() !== "none" || effM !== rawM) ? fbOpt.gear : rawL;
    const effSpec = I.resolveTargetSpec(fbGear), isFb = Boolean(fbOpt?.found && fbOpt.fallbackUsed && (effM !== rawM || (effSpec?.gear || "") !== (rawSpec?.gear || "")));
    const mTok = H.escRe(effM), mRe = new RegExp("\\b" + mTok + "\\b", "i"), lRe = effSpec ? effSpec.matchRe : null;
    const wModels = H.FAM_TOKENS.filter((t) => t !== effM), wmRe = wModels.length ? new RegExp("\\b(" + wModels.map(H.escRe).join("|") + ")\\b", "i") : null;
    const wlRe = effSpec ? effSpec.wrongRe : null, effLabel = effM.charAt(0).toUpperCase() + effM.slice(1) + (effSpec ? " " + effSpec.label : "");
    const scrubLvl = (s) => (effSpec?.gear === "XHIGH" ? String(s || "").replace(/\b(?:extra\s+high|x-high)\b/gi, "xhigh") : String(s || ""));
    const pillMatches = (rawTxt) => {
      const low = normTxt(rawTxt), noWrongM = !wmRe || !wmRe.test(low), noWrongL = !wlRe || !wlRe.test(scrubLvl(low)), modelOk = mRe.test(low) && noWrongM;
      return { modelOk, levelOk: !lRe || (noWrongL && (lRe.test(low) || (effSpec?.gear === "LOW" && modelOk))), noWrongM, noWrongL };
    };
    let closed = rt.inspectCurrentModelState(effLabel), modeBtn = rt.findModeSwitcherButton(mTok) || rt.findModeSwitcherButton("");
    for (let i = 0; i < 6 && !closed.verified && !modeBtn; i++) { await M.sleepMs(1100); closed = rt.inspectCurrentModelState(effLabel); modeBtn = rt.findModeSwitcherButton(mTok) || rt.findModeSwitcherButton(""); }
    if (closed.verified) return markOk({ verified: true, modelVerified: true, fallbackUsed: isFb, resolvedModel: effLabel, activeSummary: closed.summary, logMsg: "✓ Verified '" + effLabel + "' on closed UI (" + closed.summary + ")." }, modeBtn, effM, effSpec?.gear || "");
    const btnPm = modeBtn ? pillMatches(H.cleanLbl(modeBtn)) : null;
    if ((!btnPm || (btnPm.noWrongM && btnPm.noWrongL)) && opts?.forcePickerReselect !== true && !rt.findOpenPeriodicTableModal?.(H.getDoc(null)) && typeof rt.resolveClosedOrSplitPill === "function") {
      const sp = rt.resolveClosedOrSplitPill(H.getDoc(null), { model: effM, gear: effSpec?.gear || "", modeBtn, pageState: pageSt() }, opts);
      if (sp?.matched) { if (sp.source === "open_menu_checked") await M.ensureModeMenuClosed(modeBtn); return markOk({ verified: true, modelVerified: true, fallbackUsed: isFb, resolvedModel: effLabel, activeSummary: sp.activeSummary, logMsg: "✓ Verified '" + effLabel + "' via " + sp.source + " (" + sp.activeSummary + ")." }, modeBtn, effM, effSpec?.gear || ""); }
    }
    if (!modeBtn) return withDiag({ verified: false, modelVerified: false, activeSummary: closed.summary, logMsg: "Model switcher button not found (Closed UI: " + closed.summary + ")" }, null, true);
    if (!(await M.ensureModeMenuOpen(modeBtn))) return withDiag({ verified: false, modelVerified: Boolean(btnPm?.modelOk), activeSummary: rt.getClosedModeSummary(modeBtn), logMsg: "Could not open mode menu from '" + H.cleanLbl(modeBtn) + "' (Closed UI: " + closed.summary + ")" }, modeBtn, true);
    if (typeof rt.scrapeModelCatalogFromDoc === "function" && typeof rt.buildSlotCatalogSnapshot === "function") rt.buildSlotCatalogSnapshot(rt.scrapeModelCatalogFromDoc(H.getDoc(null)));

    const btnOk = pillMatches(H.cleanLbl(modeBtn)).modelOk, initMenu = I.inspectOpenModeMenu(mRe, lRe, wmRe, wlRe);
    let modelVerified = Boolean(initMenu.modelSelected || btnOk);
    if (modelVerified && initMenu.levelSelected) { const sum = I.formatMenuActiveSummary(initMenu, rt.getClosedModeSummary(modeBtn)); await M.ensureModeMenuClosed(modeBtn); return markOk({ verified: true, modelVerified: true, fallbackUsed: isFb, resolvedModel: effLabel, activeSummary: sum, logMsg: "✓ Verified '" + effLabel + "' via gem-menu (" + initMenu.menuDump.join(" | ") + ")." }, modeBtn, effM, effSpec?.gear || ""); }
    if (verifyOnly) { const sum = I.formatMenuActiveSummary(initMenu, rt.getClosedModeSummary(modeBtn)); await M.ensureModeMenuClosed(modeBtn); return withDiag({ verified: false, modelVerified, activeSummary: sum, logMsg: "Verify-Only gem-menu check saw: (" + (initMenu.menuDump.join(" | ") || "empty menu") + ")" }, modeBtn, true); }
    let clickedModel = false, clickedModelEl = null, clickedLevel = false, clickedLevelEl = null;
    if (!initMenu.modelSelected && initMenu.targetModelEl && !initMenu.targetModelEntry?.disabled) {
      clickedModel = true; clickedModelEl = initMenu.targetModelEl; await M.triggerGemMenuItem(initMenu.targetModelEl); await M.sleepMs(550);
      modeBtn = rt.findModeSwitcherButton(mTok) || rt.findModeSwitcherButton("") || modeBtn;
      modelVerified = Boolean(pillMatches(H.cleanLbl(modeBtn)).modelOk || rt._isElementMarkedActive?.(clickedModelEl));
    }
    if (lRe) {
      modeBtn = rt.findModeSwitcherButton(mTok) || rt.findModeSwitcherButton("") || modeBtn; await M.ensureModeMenuOpen(modeBtn);
      let mid = I.inspectOpenModeMenu(mRe, lRe, wmRe, wlRe);
      modelVerified = Boolean(modelVerified || mid.modelSelected || pillMatches(H.cleanLbl(modeBtn)).modelOk);
      if (!mid.targetLevelEl && !mid.submenuRowEntry) { await M.sleepMs(350); mid = I.inspectOpenModeMenu(mRe, lRe, wmRe, wlRe); }
      const sub = await tryCollapsedSubmenu(mid, effSpec, mRe, lRe, wmRe, wlRe, modeBtn, false);
      if (sub?.handled) {
        const subSum = I.formatMenuActiveSummary(sub.menu, rt.getClosedModeSummary(modeBtn));
        if (sub.disabled) { await M.ensureModeMenuClosed(modeBtn); return withDiag({ verified: false, modelVerified, statusCode: P.ERROR_QUOTA_GEAR_LOCKED, quotaDowngraded: true, quotaGearLocked: true, fallbackUsed: isFb, resolvedModel: effLabel, activeSummary: subSum, logMsg: sub.logMsg }, modeBtn); }
        if (sub.verified) { clickedLevel = true; clickedLevelEl = sub.targetEntry?.el || null; if (modelVerified) { await M.ensureModeMenuClosed(modeBtn); return markOk({ verified: true, modelVerified: true, fallbackUsed: isFb, resolvedModel: effLabel, activeSummary: subSum, logMsg: "✓ Auto-selected & verified '" + effLabel + "' via submenu." }, modeBtn, effM, effSpec.gear); } }
      } else if (!mid.levelSelected && mid.targetLevelEl && !mid.targetLevelEntry?.disabled) {
        clickedLevel = true; clickedLevelEl = mid.targetLevelEl; await M.triggerGemMenuItem(mid.targetLevelEl); await M.sleepMs(500);
      }
    }
    modeBtn = rt.findModeSwitcherButton(mTok) || rt.findModeSwitcherButton("") || modeBtn; await M.sleepMs(250);
    const postClosed = rt.inspectCurrentModelState(effLabel);
    if (postClosed.verified) { await M.ensureModeMenuClosed(modeBtn); return markOk({ verified: true, modelVerified: true, fallbackUsed: isFb, resolvedModel: effLabel, activeSummary: postClosed.summary, logMsg: "✓ Auto-selected & verified '" + effLabel + "' (" + postClosed.summary + ")." }, modeBtn, effM, effSpec?.gear || ""); }
    if (await M.ensureModeMenuOpen(modeBtn)) {
      const fin = I.inspectOpenModeMenu(mRe, lRe, wmRe, wlRe), freshBtn = rt.findModeSwitcherButton(mTok) || rt.findModeSwitcherButton("") || modeBtn;
      const freshSum = rt.getClosedModeSummary(freshBtn), pm = pillMatches(freshBtn ? H.cleanLbl(freshBtn) : freshSum);
      const okM = fin.modelSelected || pm.modelOk || (clickedModel && Boolean(rt._isElementMarkedActive?.(clickedModelEl)) && pm.noWrongM);
      const okL = fin.levelSelected || (Boolean(lRe) && pm.levelOk) || (clickedLevel && fin.levelEntries.length === 0 && pm.noWrongL);
      await M.ensureModeMenuClosed(freshBtn);
      const finSum = I.formatMenuActiveSummary(fin, freshSum);
      return okM && okL
        ? markOk({ verified: true, modelVerified: true, fallbackUsed: isFb, resolvedModel: effLabel, activeSummary: finSum, logMsg: "✓ Auto-selected & verified '" + effLabel + "' via gem-menu (" + fin.menuDump.join(" | ") + ")." }, freshBtn, effM, effSpec?.gear || "")
        : withDiag({ verified: false, modelVerified: Boolean(okM || modelVerified), activeSummary: finSum, logMsg: "Auto-click attempted for '" + effLabel + "', but post-verify gem-menu saw: (" + fin.menuDump.join(" | ") + ")" }, freshBtn, true);
    }
    await M.ensureModeMenuClosed(modeBtn);
    const freshBtn = rt.findModeSwitcherButton(mTok) || rt.findModeSwitcherButton("") || modeBtn;
    const freshSum = rt.getClosedModeSummary(freshBtn), pm = pillMatches(freshBtn ? H.cleanLbl(freshBtn) : freshSum);
    const modelAct = clickedModel && Boolean(rt._isElementMarkedActive?.(clickedModelEl)), levelAct = !lRe || Boolean(initMenu.levelSelected) || (clickedLevel && Boolean(rt._isElementMarkedActive?.(clickedLevelEl)));
    if ((pm.modelOk && (pm.levelOk || levelAct)) || (clickedModel && pm.noWrongM && Boolean(lRe) && pm.levelOk && (modelAct || levelAct))) {
      return markOk({ verified: true, modelVerified: true, fallbackUsed: isFb, resolvedModel: effLabel, activeSummary: freshSum, logMsg: "✓ Auto-selected & verified '" + effLabel + "' on closed pill (" + freshSum + ")." }, freshBtn, effM, effSpec?.gear || "");
    }
    return withDiag({ verified: false, modelVerified: Boolean(pm.modelOk || modelAct || modelVerified), activeSummary: freshSum, logMsg: "Auto-click attempted for '" + effLabel + "', but post-check saw: " + freshSum }, freshBtn, true);
  }

  return Object.assign(rt, { PICKER_STATUS: PS(), ensureThinkingLevelOnly, ensureModelSelected, __wellnessIdlePatchedV2A3: true, __wellnessIdlePatchedV2DR: true });
};

const _installMobileHeaderPickerStage = function installMainWorldMobileHeaderPickerStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const H = rt._modalHelpers, M = rt._menuOverlay;
  const origThink = rt.ensureThinkingLevelOnly, origModel = rt.ensureModelSelected, origOpen = M?.ensureModeMenuOpen;
  const isIdleNow = () => {
    const s = typeof rt.getPageState === "function" ? rt.getPageState() : "IDLE";
    return s === "IDLE" || s === "COMPLETE" || s === "ERROR_QUOTA";
  };
  const maybeUnocclude = async (opts = {}) => {
    const d = H?.getDoc?.(null) || null;
    if (!d || typeof rt.unoccludeMobileSidenav !== "function" || !rt._closedPillDom?.findExpandedCloseSidebarBtn?.(d)) return opts;
    let nextOpts = opts;
    if (!opts?.allowWhenBusy && !isIdleNow()) {
      const waitMs = Number.isFinite(Number(opts?.idleWaitMs)) ? Math.max(0, Number(opts.idleWaitMs)) : 6000;
      if (waitMs > 0 && typeof rt.waitUntilGeminiIdle === "function") await rt.waitUntilGeminiIdle(waitMs).catch(() => {});
      nextOpts = Object.assign({}, opts, { idleWaitMs: 0 });
      if (!isIdleNow()) return nextOpts;
    }
    await rt.unoccludeMobileSidenav(d, nextOpts);
    return nextOpts;
  };
  if (M && typeof origOpen === "function") {
    M.ensureModeMenuOpen = async function ensureModeMenuOpenMobile(modeBtn) {
      if (M.isModeMenuOpen()) return true;
      let btn = modeBtn;
      const d = H?.getDoc?.(null) || null;
      if (d && typeof rt.unoccludeMobileSidenav === "function" && rt._closedPillDom?.findExpandedCloseSidebarBtn?.(d)) {
        const unocc = await rt.unoccludeMobileSidenav(d, { modeBtn: btn });
        if (unocc?.clicked && (!btn || !H.isVis(btn))) btn = rt.findModeSwitcherButton?.("") || btn;
      }
      return await origOpen(btn);
    };
  }
  if (typeof origThink === "function") {
    rt.ensureThinkingLevelOnly = async function ensureThinkingLevelOnlyMobile(targetLevel, opts = {}) {
      const nextOpts = rt._menuInspect?.resolveTargetSpec?.(targetLevel) ? await maybeUnocclude(opts) : opts;
      return await origThink(targetLevel, nextOpts);
    };
  }
  if (typeof origModel === "function") {
    rt.ensureModelSelected = async function ensureModelSelectedMobile(targetModel, verifyOnly = false) {
      if (targetModel !== "" && String(targetModel || "Carbon High").trim()) await maybeUnocclude(rt._ptableGuard?.activeOpts || {});
      return await origModel(targetModel, verifyOnly);
    };
  }
  return rt;
};

function _collectModalPickerStages() {
  return [
    ...GeminiModelCatalogScraper.getMainWorldBootstraps(),
    ...PickerClosedPillResolver.getMainWorldBootstraps(),
    ...PickerSubmenuHelper.getMainWorldBootstraps(),
    _installModalWellnessStage,
    _installMenuOverlayStage,
    ...PeriodicTablePickerGuard.getPreSyncBootstraps(),
    _installMenuInspectStage,
    _installPickerSyncStage,
    _installMobileHeaderPickerStage,
    ...PeriodicTablePickerGuard.getPostSyncBootstraps(),
  ];
}

function _buildSerializedModalPickerSource() {
  const calls = _collectModalPickerStages().map((fn) => "  (" + _NATIVE_FN_TO_STRING.call(fn) + ")(rt);");
  return "function installMainWorldModalAndPickerRuntime(targetRt) {\n  const rt = targetRt || ((typeof window !== 'undefined' && window) ? (window.__WMC_GEMINI_RUNTIME__ = window.__WMC_GEMINI_RUNTIME__ || {}) : {});\n" + calls.join("\n") + "\n  return rt.version || '1.5.0';\n}";
}

Object.defineProperty(_installModalWellnessStage, "toString", {
  configurable: true,
  value: _buildSerializedModalPickerSource,
});

const _LOCAL_MODAL_RUNTIME = _installModalWellnessStage({});

/** Encapsulates Stage-2 MAIN-world wellness modal dismissal and strict-IDLE thinking/model selection. */
export class GeminiModalAndPickerRuntime {
  /** Detects and clicks the dismiss or continue control on an open Gemini wellness-break modal. */
  static dismissWellnessBreakModal(doc = globalThis.document) {
    const rt = !doc || doc === globalThis.document ? globalThis.window?.__WMC_GEMINI_RUNTIME__ : null;
    if (typeof rt?.dismissWellnessBreakModal === "function") return rt.dismissWellnessBreakModal(doc);
    return _LOCAL_MODAL_RUNTIME.dismissWellnessBreakModal(doc);
  }

  /** Scrapes live bard-mode-switcher and CDK overlay model/thinking capabilities from doc. */
  static scrapeCatalogFromDoc(doc = globalThis.document, opts = {}) {
    return GeminiModelCatalogScraper.scrapeCatalogFromDoc(doc, opts);
  }

  /** Resolves the closest verified live model and thinking level when exact match is disabled. */
  static resolveClosestLiveOption(discoveredSnapshot, desired = {}) {
    return GeminiModelCatalogScraper.resolveClosestLiveOption(discoveredSnapshot, desired);
  }

  /** Returns the self-contained Stage-2 MAIN-world bootstrap function with zero ES6 closures. */
  static getMainWorldBootstrap() {
    return _installModalWellnessStage;
  }

  /** Returns the ordered array of native Stage-2 MAIN-world bootstrap functions. */
  static getMainWorldBootstraps() {
    return _collectModalPickerStages();
  }

  /** Installs Stage-2 wellness dismissal and picker runtime helpers onto targetRt or window. */
  static installInCurrentContext(targetRt = null) {
    const rt =
      targetRt ||
      (typeof globalThis.window !== "undefined" && globalThis.window
        ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {})
        : {});
    for (const stageFn of _collectModalPickerStages()) {
      stageFn(rt);
    }
    return rt.version || "1.5.0";
  }
}
