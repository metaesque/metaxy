const _installPickerSubmenuCoreStage = function installPickerSubmenuCoreStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const FAMILY_TOKENS = Object.freeze(["carbon", "neon", "argon", "hydrogen", "helium", "flash", "lite"]);
  const PILL_ICON_RE = /(?:arrow_drop_down|expand_more|expand_less|keyboard_arrow_down|chevron_right)|[▾▴⌄⌃]/gi;
  const MODEL_PREFIX_RE = /\b(?:gemini\s+)?(?:4(?:\.0)?|3\.5|3\.1|2\.5)\s+(?=(?:carbon|neon|argon|hydrogen|helium|flash|lite|auto)\b)/gi;
  const CONCAT_FAM_RE = /\b(carbon|neon|argon|hydrogen|helium|flash|lite)(extra\s+high|xhigh|high|medium|med|low|minimal)\b/gi;
  const FAMILY_RE = /\b(carbon|neon|argon|hydrogen|helium|flash|lite|auto)\b/i;
  const CURRENTLY_ARIA_RE = /\bcurrently\s+([a-z0-9.\s_-]+?)(?:[.,;]|$)/i;
  const SUBMENU_ROW_RE = /\b(?:thinking\s+(?:level|depth|effort|budget)|reasoning\s+(?:level|effort|depth))\b/i;
  const SUBMENU_TID_RE = /thinking[-_]?(?:level|submenu|effort)|reasoning[-_]?(?:level|effort)/i;
  const SUBMENU_VAL_RE = /^(?:thinking|reasoning)[-_]?(?:level|depth|effort|budget|submenu)$/i;
  const EXPAND_ICON_RE = /^(?:expand_more|expand_less|keyboard_arrow_down|keyboard_arrow_up|chevron_right)$/i;
  const LEAF_LEVEL_RE = /^\s*(?:extra\s+high|xhigh|x-high|high|extra\s+thorough|medium|med|balanced|low|minimal|faster)\b/i;

  const normWs = (raw) => String(raw || "").replace(/[\u200b\u00a0\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  const normalizeModelText = (raw) =>
    normWs(String(raw || "").replace(PILL_ICON_RE, " ").replace(/[-_]+/g, " ").replace(CONCAT_FAM_RE, "$1 $2").replace(MODEL_PREFIX_RE, ""));
  const extractFamily = (raw) => {
    const m = normalizeModelText(raw).match(FAMILY_RE);
    return m ? m[1].toLowerCase() : "";
  };
  const normalizeGear = (raw) => {
    const clean = normalizeModelText(raw).replace(/^\[+|\]+$/g, "").toLowerCase();
    if (!clean || clean === "none") return "";
    if (/\b(?:extra\s+high|xhigh|x\s+high)\b/i.test(clean)) return "XHIGH";
    if (/\b(?:high|extra\s+thorough)\b/i.test(clean)) return "HIGH";
    if (/\b(?:medium|med|balanced)\b/i.test(clean)) return "MED";
    if (/\b(?:low|minimal|faster)\b/i.test(clean)) return "LOW";
    return "";
  };
  const parseCurrentlyAriaLabel = (rawText) => {
    const raw = normWs(rawText);
    const match = raw.match(CURRENTLY_ARIA_RE);
    if (!match || !match[1]) {
      return { matched: false, raw, phrase: "", family: "", gear: "" };
    }
    const phrase = normWs(match[1]);
    const family = extractFamily(phrase);
    const gear = normalizeGear(phrase);
    return { matched: Boolean(family || gear), raw, phrase, family, gear };
  };
  const readRowText = (elOrText, getTextParts) => {
    if (typeof elOrText === "string") return normWs(elOrText);
    if (!elOrText || typeof elOrText !== "object") return "";
    if (typeof getTextParts === "function") {
      const p = getTextParts(elOrText);
      return normWs(p?.clean || p?.primary || "");
    }
    return normWs([elOrText.getAttribute?.("aria-label"), elOrText.textContent].filter(Boolean).join(" "));
  };
  const isSubmenuExpanded = (el) =>
    Boolean(el && typeof el === "object" && String(el.getAttribute?.("aria-expanded") || "").trim().toLowerCase() === "true");
  const hasExpandableMarker = (el) => {
    if (!el || typeof el !== "object") return false;
    const cls = String((el.getAttribute && el.getAttribute("class")) || el.className || "").toLowerCase().split(/\s+/);
    const ae = String(el.getAttribute?.("aria-expanded") || "").trim().toLowerCase();
    const hasAe = ae === "true" || ae === "false";
    if (cls.includes("expandable") && hasAe) return true;
    const icons = typeof el.querySelectorAll === "function" ? Array.from(el.querySelectorAll("mat-icon, gem-icon") || []) : [];
    const hasExpIcon = icons.some((ic) => {
      const fi = String(ic.getAttribute?.("fonticon") || ic.getAttribute?.("data-mat-icon-name") || ic.textContent || "").trim();
      return EXPAND_ICON_RE.test(fi);
    });
    return Boolean(hasExpIcon && (hasAe || cls.includes("expandable")));
  };
  const isThinkingSubmenuRow = (elOrText, getTextParts) => {
    const isObj = Boolean(elOrText && typeof elOrText === "object");
    const val = isObj ? String(elOrText.getAttribute?.("value") || "").trim() : "";
    const tid = isObj ? String(elOrText.getAttribute?.("data-test-id") || "").trim() : "";
    if (SUBMENU_VAL_RE.test(val) || SUBMENU_TID_RE.test(tid)) return true;
    const text = readRowText(elOrText, getTextParts);
    if (!text) return false;
    const stripped = text.replace(/^LVL:\s*/i, "");
    if (SUBMENU_ROW_RE.test(stripped) && !LEAF_LEVEL_RE.test(stripped)) return true;
    if (isObj && hasExpandableMarker(elOrText) && !extractFamily(stripped)) {
      return Boolean(SUBMENU_ROW_RE.test(stripped) || LEAF_LEVEL_RE.test(stripped) || /\bthinking\b/i.test(stripped));
    }
    return false;
  };

  const api = Object.assign(rt._pickerSubmenu || {}, {
    FAMILY_TOKENS, FAMILY_RE, MODEL_PREFIX_RE, CONCAT_FAM_RE, CURRENTLY_ARIA_RE, SUBMENU_ROW_RE,
    normWs, normalizeModelText, extractFamily, normalizeGear, parseCurrentlyAriaLabel,
    readRowText, isSubmenuExpanded, hasExpandableMarker, isThinkingSubmenuRow,
  });
  return Object.assign(rt, { _pickerSubmenu: api, parseCurrentlyAriaLabel, isSubmenuExpanded, isThinkingSubmenuRow });
};

const _installPickerSubmenuExpandStage = function installPickerSubmenuExpandStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const S = rt._pickerSubmenu;
  const LEAF_OPT_RE = /\b(?:extra\s+high|xhigh|high|medium|med|low|minimal)\b/i;

  const sleepMs = (ms, opts) => {
    const delay = Math.max(0, Number(ms) || 0);
    if (typeof opts?.sleepMs === "function") return opts.sleepMs(delay);
    if (typeof rt._menuOverlay?.sleepMs === "function") return rt._menuOverlay.sleepMs(delay);
    if (typeof rt.sleep === "function") return rt.sleep(delay);
    if (typeof globalThis.setTimeout === "function") return new Promise((r) => globalThis.setTimeout(r, delay));
    return Promise.resolve();
  };
  const clickEl = (el, opts) => {
    if (!el) return;
    if (typeof opts?.clickEl === "function") { opts.clickEl(el); return; }
    if (typeof rt._menuOverlay?.clickEl === "function") { rt._menuOverlay.clickEl(el); return; }
    if (typeof rt.dispatchRealCoordinateClick === "function") { rt.dispatchRealCoordinateClick(el); return; }
    el.click?.();
  };
  const isExpanded = (el) =>
    Boolean(S.isSubmenuExpanded ? S.isSubmenuExpanded(el) : (el && String(el.getAttribute?.("aria-expanded") || "").trim().toLowerCase() === "true"));
  const isRowDisabled = (el) => {
    if (!el || typeof el !== "object") return false;
    if (el.disabled === true || String(el.getAttribute?.("aria-disabled") || "").toLowerCase() === "true") return true;
    return String(el.className || "").toLowerCase().split(/\s+/).some((c) => c === "disabled" || c === "is-disabled" || c === "locked");
  };
  const findThinkingSubmenuRow = (items = [], getTextParts = null) => {
    for (const item of Array.from(items || [])) {
      const el = item && typeof item === "object" && "el" in item ? item.el : item;
      const text = item && typeof item === "object" && typeof item.clean === "string" ? item.clean : el;
      if (S.isThinkingSubmenuRow(text, getTextParts) || (el && S.isThinkingSubmenuRow(el, getTextParts))) {
        return { el: el || null, item, disabled: Boolean(item?.disabled || isRowDisabled(el)) };
      }
    }
    return null;
  };
  const hasVisibleLeafOptions = (opts) => {
    if (typeof opts?.hasLeafLevels === "function") return Boolean(opts.hasLeafLevels());
    const items = typeof opts?.queryItems === "function" ? opts.queryItems() : (rt._menuOverlay?.queryOverlayMenuItems?.() || []);
    return Array.from(items || []).some((el) => {
      if (S.isThinkingSubmenuRow(el, opts?.getTextParts)) return false;
      const txt = S.readRowText(el, opts?.getTextParts);
      return Boolean(txt && !S.extractFamily(txt) && LEAF_OPT_RE.test(txt));
    });
  };
  const dispatchSubmenuKeys = (el) => {
    if (isExpanded(el)) return;
    const keys = [{ key: "ArrowRight", code: "ArrowRight", keyCode: 39 }, { key: "Enter", code: "Enter", keyCode: 13 }];
    for (const k of keys) {
      if (isExpanded(el)) break;
      const init = { key: k.key, code: k.code, keyCode: k.keyCode, which: k.keyCode, bubbles: true, cancelable: true, composed: true };
      const mk = (type) => (typeof KeyboardEvent === "function" ? new KeyboardEvent(type, init) : Object.assign({ type }, init));
      try { el.dispatchEvent?.(mk("keydown")); el.dispatchEvent?.(mk("keyup")); } catch (_) {}
    }
  };
  const expandThinkingSubmenu = async (submenuEl, opts = {}) => {
    if (!submenuEl) return { expanded: false, method: "missing" };
    if (hasVisibleLeafOptions(opts)) return { expanded: true, method: "already_open" };
    const stepMs = Number.isFinite(Number(opts.stepDelayMs)) ? Math.max(0, Number(opts.stepDelayMs)) : 80;
    const pollTicks = Number.isFinite(Number(opts.pollTicks)) ? Math.max(1, Math.trunc(Number(opts.pollTicks))) : 5;
    if (isExpanded(submenuEl)) {
      for (let i = 0; i < pollTicks; i++) {
        await sleepMs(stepMs, opts);
        if (hasVisibleLeafOptions(opts)) return { expanded: true, method: "already_open" };
      }
      return { expanded: true, method: "already_open" };
    }
    try { submenuEl.focus?.(); } catch (_) {}
    clickEl(submenuEl, opts);
    for (let i = 0; i < pollTicks; i++) {
      await sleepMs(stepMs, opts);
      if (hasVisibleLeafOptions(opts)) return { expanded: true, method: "click" };
    }
    if (isExpanded(submenuEl)) return { expanded: true, method: "click" };
    dispatchSubmenuKeys(submenuEl);
    for (let i = 0; i < pollTicks; i++) {
      await sleepMs(stepMs, opts);
      if (hasVisibleLeafOptions(opts)) return { expanded: true, method: "keyboard" };
    }
    if (isExpanded(submenuEl)) return { expanded: true, method: "keyboard" };
    return { expanded: hasVisibleLeafOptions(opts), method: "failed" };
  };

  Object.assign(S, { sleepMs, clickEl, isRowDisabled, findThinkingSubmenuRow, hasVisibleLeafOptions, expandThinkingSubmenu });
  return Object.assign(rt, { findThinkingSubmenuRow, expandThinkingSubmenu });
};

const _installPickerSubmenuSelectStage = function installPickerSubmenuSelectStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const S = rt._pickerSubmenu;

  const isTargetMarkedActive = (el) => {
    if (!el || typeof el !== "object") return false;
    if (typeof rt._isElementMarkedActive === "function") return Boolean(rt._isElementMarkedActive(el));
    const ac = String(el.getAttribute?.("aria-checked") || "").toLowerCase();
    const as = String(el.getAttribute?.("aria-selected") || "").toLowerCase();
    if (ac === "false" || as === "false") return false;
    return ac === "true" || as === "true" || String(el.className || "").toLowerCase().includes("selected");
  };
  const selectLevelFromSubmenu = async (spec, opts = {}) => {
    const inspectMenu = typeof opts.inspectMenu === "function" ? opts.inspectMenu : null;
    const items = opts.items || (typeof opts.queryItems === "function" ? opts.queryItems() : (rt._menuOverlay?.queryOverlayMenuItems?.() || []));
    const found = opts.submenuEl ? { el: opts.submenuEl, disabled: S.isRowDisabled(opts.submenuEl) } : S.findThinkingSubmenuRow(items, opts.getTextParts);
    if (!found || !found.el) {
      return { handled: false, expanded: false, verified: false, selected: false, disabled: false, targetEntry: null, menu: null, submenuEl: null, logMsg: "" };
    }
    if (found.disabled) {
      return { handled: true, expanded: false, verified: false, selected: false, disabled: true, targetEntry: null, menu: null, submenuEl: found.el, logMsg: "Thinking level submenu trigger is disabled." };
    }
    const exp = await S.expandThinkingSubmenu(found.el, Object.assign({}, opts, {
      hasLeafLevels: () => Boolean(inspectMenu ? inspectMenu()?.targetLevelEntry : S.hasVisibleLeafOptions(opts)),
    }));
    const menu = inspectMenu ? inspectMenu() : null;
    const target = menu?.targetLevelEntry || null;
    if (!target) {
      return { handled: true, expanded: exp.expanded, verified: false, selected: false, disabled: false, targetEntry: null, menu, submenuEl: found.el, logMsg: "Thinking level '" + (spec?.label || "") + "' not found after expanding submenu." };
    }
    if (target.disabled) {
      return { handled: true, expanded: exp.expanded, verified: false, selected: false, disabled: true, targetEntry: target, menu, submenuEl: found.el, logMsg: "Thinking level '" + (spec?.label || "") + "' is disabled in submenu." };
    }
    if (menu?.levelSelected || target.selected) {
      return { handled: true, expanded: exp.expanded, verified: true, selected: true, disabled: false, targetEntry: target, menu, submenuEl: found.el, logMsg: "Verified thinking level '" + (spec?.label || "") + "' inside submenu." };
    }
    if (opts.verifyOnly) {
      return { handled: true, expanded: exp.expanded, verified: false, selected: false, disabled: false, targetEntry: target, menu, submenuEl: found.el, logMsg: "Verify-only submenu check did not match '" + (spec?.label || "") + "'." };
    }
    const triggerFn = typeof opts.triggerItem === "function" ? opts.triggerItem : (typeof rt._menuOverlay?.triggerGemMenuItem === "function" ? rt._menuOverlay.triggerGemMenuItem : (el) => S.clickEl(el, opts));
    await triggerFn(target.el);
    await S.sleepMs(Number.isFinite(Number(opts.postClickDelayMs)) ? Number(opts.postClickDelayMs) : 160, opts);
    const postMenu = inspectMenu ? inspectMenu() : null;
    const closedOk = typeof opts.checkClosedPill === "function" ? Boolean(opts.checkClosedPill()) : false;
    const verified = Boolean(postMenu?.levelSelected || closedOk || isTargetMarkedActive(target.el));
    return {
      handled: true, expanded: exp.expanded, verified, selected: verified, disabled: false, targetEntry: target,
      menu: postMenu || menu, submenuEl: found.el,
      logMsg: verified ? "Selected and verified '" + (spec?.label || "") + "' via Thinking level submenu." : "Clicked '" + (spec?.label || "") + "' in submenu, but verification failed.",
    };
  };

  Object.assign(S, { isTargetMarkedActive, selectLevelFromSubmenu });
  return Object.assign(rt, { selectLevelFromSubmenu });
};

const _SUBMENU_STAGES = [
  _installPickerSubmenuCoreStage,
  _installPickerSubmenuExpandStage,
  _installPickerSubmenuSelectStage,
];
const _LOCAL_SUBMENU_RT = _SUBMENU_STAGES.reduce((acc, fn) => fn(acc), {});

/** Handles Helium family parsing, closed-pill aria-labels, and two-step Thinking submenus. */
export class PickerSubmenuHelper {
  /** Returns canonical model family tokens including helium alongside hydrogen. */
  static get FAMILY_TOKENS() {
    return _LOCAL_SUBMENU_RT._pickerSubmenu.FAMILY_TOKENS;
  }

  /** Normalizes raw picker text by stripping icons, prefixes, and hyphen separators. */
  static normalizeModelText(raw = "") {
    return _LOCAL_SUBMENU_RT._pickerSubmenu.normalizeModelText(raw);
  }

  /** Extracts the canonical lowercase model family token including helium. */
  static extractFamily(raw = "") {
    return _LOCAL_SUBMENU_RT._pickerSubmenu.extractFamily(raw);
  }

  /** Normalizes thinking effort text into XHIGH, HIGH, MED, LOW, or empty string. */
  static normalizeGear(raw = "") {
    return _LOCAL_SUBMENU_RT._pickerSubmenu.normalizeGear(raw);
  }

  /** Parses 'Open mode picker, currently <Family> <Level>' aria-labels into family and gear. */
  static parseCurrentlyAriaLabel(rawText = "") {
    return _LOCAL_SUBMENU_RT.parseCurrentlyAriaLabel(rawText);
  }

  /** Returns true when elOrText represents a collapsed Thinking level submenu row. */
  static isThinkingSubmenuRow(elOrText, getTextParts = null) {
    return _LOCAL_SUBMENU_RT.isThinkingSubmenuRow(elOrText, getTextParts);
  }

  /** Finds the first collapsed Thinking level submenu trigger row in items. */
  static findThinkingSubmenuRow(items = [], getTextParts = null) {
    return _LOCAL_SUBMENU_RT.findThinkingSubmenuRow(items, getTextParts);
  }

  /** Expands a collapsed Thinking level submenu row via click or keyboard navigation. */
  static async expandThinkingSubmenu(submenuEl, opts = {}) {
    return await _LOCAL_SUBMENU_RT.expandThinkingSubmenu(submenuEl, opts);
  }

  /** Expands a collapsed Thinking level submenu and selects/verifies the requested gear. */
  static async selectLevelFromSubmenu(spec, opts = {}) {
    return await _LOCAL_SUBMENU_RT.selectLevelFromSubmenu(spec, opts);
  }

  /** Returns ordered zero-closure MAIN-world bootstrap stage functions. */
  static getMainWorldBootstraps() {
    return _SUBMENU_STAGES.slice();
  }

  /** Returns the primary MAIN-world core stage function. */
  static getMainWorldBootstrap() {
    return _installPickerSubmenuCoreStage;
  }

  /** Installs all PickerSubmenuHelper stages onto targetRt or window runtime. */
  static installInCurrentContext(targetRt = null) {
    const rt =
      targetRt ||
      (typeof globalThis.window !== "undefined" && globalThis.window
        ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {})
        : {});
    return _SUBMENU_STAGES.reduce((acc, fn) => fn(acc), rt);
  }
}
