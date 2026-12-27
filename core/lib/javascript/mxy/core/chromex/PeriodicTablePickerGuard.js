/** Zero-closure MAIN-world guard for dismissing and recovering from Periodic Table modals. */

const _installPeriodicTableDetectStage = function installMainWorldPeriodicTableDetectStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const H = rt._modalHelpers || {
    getDoc: (d) => d || (typeof document !== "undefined" ? document : win?.document || null),
    isInj: () => false,
    isVis: (el) => Boolean(el && !el.hidden && el.visible !== false && el.getAttribute?.("aria-hidden") !== "true"),
    cleanLbl: (el) => String(el?.textContent || el?.getAttribute?.("aria-label") || "").replace(/\s+/g, " ").trim(),
  };
  const M = rt._menuOverlay || null;
  const ORB_CLS_RE = /(?:^|\s)(?:pt-tile|element-orb|ptable-orb)(?:\s|$)/i;

  const hasClass = (el, tok) => String((el?.getAttribute && el.getAttribute("class")) || el?.className || "").split(/\s+/).includes(tok);
  const isPtTile = (el) => {
    for (let c = el; c && typeof c === "object"; c = c.parentElement || null) {
      if (hasClass(c, "pt-tile") || hasClass(c, "ptable-grid") || c.hasAttribute?.("data-num")) return true;
    }
    return false;
  };
  const isDirectPtModal = (el) => {
    if (!el || typeof el !== "object") return false;
    const tag = String(el.tagName || "").toUpperCase(), aria = String(el.getAttribute?.("aria-label") || "").toLowerCase();
    return tag === "PERIODIC-TABLE-EASTER-EGG" || hasClass(el, "ptable-modal") || hasClass(el, "ptable-grid") || aria.includes("periodic table");
  };
  const isInsidePeriodicTable = (el) => {
    for (let c = el; c && typeof c === "object"; c = c.parentElement || null) {
      if (isDirectPtModal(c) || isPtTile(c)) return true;
    }
    return false;
  };
  const isPtModalVisible = (el) => {
    if (!el || el.hidden || el.visible === false || el.getAttribute?.("aria-hidden") === "true") return false;
    if (H.isVis(el)) return true;
    const tag = String(el.tagName || "").toUpperCase();
    if (tag === "PERIODIC-TABLE-EASTER-EGG" || hasClass(el, "ptable-modal")) {
      return Array.from(el.querySelectorAll?.(".ptable-modal, .ptable-header, .ptable-grid, .pt-tile, button") || []).some((c) => H.isVis(c));
    }
    return false;
  };
  const findOpenPeriodicTableModal = (docArg) => {
    const d = H.getDoc(docArg);
    const hits = Array.from(d?.querySelectorAll?.('periodic-table-easter-egg, .ptable-modal, .ptable-grid, \x5brole="dialog"\x5d') || []).filter((el) => {
      if (H.isInj(el) || el.closest?.("model-response, user-query, message-content") || !isPtModalVisible(el)) return false;
      return isDirectPtModal(el) || Boolean(el.querySelectorAll?.(".pt-tile")?.length);
    });
    if (!hits.length) return null;
    const primary = hits.find((el) => hasClass(el, "ptable-modal")) || hits[0];
    for (let c = primary.parentElement || null; c; c = c.parentElement || null) {
      if (isDirectPtModal(c) && isPtModalVisible(c)) return c;
    }
    return primary;
  };
  const resolveNonOrbTrigger = (btn) => {
    if (!btn) return null;
    const kids = Array.from(btn.querySelectorAll?.(".mode-label, .label, .chevron, span, mat-icon") || []);
    const safe = kids.find((ch) => H.isVis(ch) && !ch.hasAttribute?.("data-orb") && !ORB_CLS_RE.test(String(ch.className || "")) && H.cleanLbl(ch));
    return safe || btn;
  };

  if (M && typeof M.queryOverlayMenuItems === "function" && typeof M.findOpenGemMenuRoot === "function") {
    const origQueryItems = M.queryOverlayMenuItems, origFindRoot = M.findOpenGemMenuRoot;
    M.queryOverlayMenuItems = () => origQueryItems().filter((el) => !isInsidePeriodicTable(el));
    M.findOpenGemMenuRoot = () => { const r = origFindRoot(); return r && !isInsidePeriodicTable(r) ? r : null; };
    M.isModeMenuOpen = () => M.queryOverlayMenuItems().length > 0;
  }

  return Object.assign(rt, {
    findOpenPeriodicTableModal,
    _ptableGuard: { hasClass, isPtTile, isInsidePeriodicTable, findOpenPeriodicTableModal, resolveNonOrbTrigger, activeOpts: null },
  });
};

const _installPeriodicTableDismissStage = function installMainWorldPeriodicTableDismissStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const H = rt._modalHelpers || {
    getDoc: (d) => d || (typeof document !== "undefined" ? document : win?.document || null),
    isVis: (el) => Boolean(el && !el.hidden && el.visible !== false),
    cleanLbl: (el) => String(el?.textContent || el?.getAttribute?.("aria-label") || "").replace(/\s+/g, " ").trim(),
  };
  const M = rt._menuOverlay || {
    clickEl: (el) => el?.click?.(),
    sleepMs: (ms) => (ms > 0 && typeof globalThis.setTimeout === "function" ? new Promise((r) => globalThis.setTimeout(r, ms)) : Promise.resolve()),
  };
  const P = rt._ptableGuard;
  const PT_CLOSE_RE = /\bclose(?:\s+periodic\s+table)?\b/i;

  const dismissPeriodicTableModal = async (docArg, stepDelayMs = 80) => {
    const d = H.getDoc(docArg), pt = P.findOpenPeriodicTableModal(d);
    if (!pt) return true;
    const closeBtn = Array.from((pt.querySelectorAll ? pt : d)?.querySelectorAll?.('.close-btn, button, \x5brole="button"\x5d') || []).find((b) => {
      if (!H.isVis(b) || P.isPtTile(b)) return false;
      return P.hasClass(b, "close-btn") || b.hasAttribute?.("mat-dialog-close") || b.hasAttribute?.("matdialogclose") || PT_CLOSE_RE.test(H.cleanLbl(b));
    });
    if (closeBtn) { M.clickEl(closeBtn); await M.sleepMs(stepDelayMs); if (!P.findOpenPeriodicTableModal(d)) return true; }
    const backdrop = Array.from(d?.querySelectorAll?.(".cdk-overlay-backdrop, .ptable-backdrop") || []).find((b) => H.isVis(b) && !P.isInsidePeriodicTable(b));
    if (backdrop) { M.clickEl(backdrop); await M.sleepMs(stepDelayMs); if (!P.findOpenPeriodicTableModal(d)) return true; }
    const pollMs = stepDelayMs > 0 ? Math.max(20, stepDelayMs) : 0;
    const escInit = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true, composed: true };
    for (let tick = 0; tick < 8; tick++) {
      const rem = P.findOpenPeriodicTableModal(d); if (!rem) return true;
      for (const t of [d?.activeElement, rem, d?.body, d].filter(Boolean)) {
        try {
          const ev = typeof KeyboardEvent === "function" ? new KeyboardEvent("keydown", escInit) : Object.assign({ type: "keydown" }, escInit);
          t.dispatchEvent?.(ev);
        } catch (_) {}
      }
      await M.sleepMs(pollMs);
    }
    return !P.findOpenPeriodicTableModal(d);
  };

  P.dismissPeriodicTableModal = dismissPeriodicTableModal;
  return Object.assign(rt, { dismissPeriodicTableModal });
};

const _installPeriodicTableReopenStage = function installMainWorldPeriodicTableReopenStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const H = rt._modalHelpers, M = rt._menuOverlay, P = rt._ptableGuard;
  if (!H || !M || !P) return rt;

  M.ensureModeMenuOpen = async function ensureModeMenuOpen(modeBtn, opts = null) {
    const effOpts = opts || P.activeOpts || {}, d = H.getDoc(null);
    const maxAttempts = effOpts._ptableNested ? 1 : (Number(effOpts.maxPtableAttempts) >= 1 ? Math.min(3, Math.trunc(Number(effOpts.maxPtableAttempts))) : 3);
    const stepMs = Number.isFinite(Number(effOpts.stepDelayMs)) ? Math.max(0, Number(effOpts.stepDelayMs)) : 80;
    const pollMs = Number.isFinite(Number(effOpts.pollDelayMs)) ? Math.max(0, Number(effOpts.pollDelayMs)) : 100;
    const maxTicks = Number.isFinite(Number(effOpts.openPollTicks)) ? Math.max(1, Math.trunc(Number(effOpts.openPollTicks))) : 8;
    if (!P.findOpenPeriodicTableModal(d) && M.isModeMenuOpen()) return true;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const hadPt = Boolean(P.findOpenPeriodicTableModal(d));
      if (hadPt) {
        const detached = await P.dismissPeriodicTableModal(d, stepMs);
        rt.recordFlightEvent?.({ kind: "ptable_dismissed", status: "IDLE", detail: "gem_menu:" + attempt });
        if (!detached) { if (attempt < maxAttempts) continue; return false; }
      }
      const btn = (modeBtn && H.isVis(modeBtn) ? modeBtn : rt.findModeSwitcherButton?.("")) || modeBtn;
      if (!btn || !H.isVis(btn)) return false;
      M.clickEl(btn);
      let reopenedPt = false;
      for (let tick = 0; tick < maxTicks; tick++) {
        await M.sleepMs(pollMs);
        if (P.findOpenPeriodicTableModal(d)) { reopenedPt = true; break; }
        if (M.isModeMenuOpen()) return true;
      }
      if (reopenedPt || P.findOpenPeriodicTableModal(d)) {
        if (attempt < maxAttempts) continue;
        await P.dismissPeriodicTableModal(d, stepMs);
        return false;
      }
      if (M.isModeMenuOpen()) return true;
      if (!hadPt) break;
    }
    return M.isModeMenuOpen();
  };

  return rt;
};

const _installPeriodicTableEntryHooksStage = function installMainWorldPeriodicTableEntryHooksStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const H = rt._modalHelpers || { getDoc: (d) => d || (typeof document !== "undefined" ? document : win?.document || null) };
  const P = rt._ptableGuard, FAST_QUOTA_RE = /\b(flash|lite|quick\s+answers)\b/i;
  const origThinking = rt.ensureThinkingLevelOnly, origModel = rt.ensureModelSelected;
  const isPickerIdleState = (s) => /^(?:IDLE|COMPLETE)$/i.test(String(s || "").trim());
  rt.isPickerIdleState = isPickerIdleState;
  if (typeof origThinking === "function") {
    rt.ensureThinkingLevelOnly = async function ensureThinkingLevelOnly(targetLevel, opts = {}) {
      const prevOpts = P.activeOpts, origSummary = rt.getClosedModeSummary;
      P.activeOpts = opts || {};
      if (Boolean(P.findOpenPeriodicTableModal(H.getDoc(null))) && !opts?.verifyOnly) {
        let skippedFirst = false;
        rt.getClosedModeSummary = (btn) => { const sum = origSummary(btn); if (!skippedFirst && !FAST_QUOTA_RE.test(sum) && rt.findModeSwitcherButton("")) { skippedFirst = true; return "none detected"; } return sum; };
      }
      try { return await origThinking(targetLevel, opts); } finally { rt.getClosedModeSummary = origSummary; P.activeOpts = prevOpts; }
    };
  }
  if (typeof origModel === "function") {
    rt.ensureModelSelected = async function ensureModelSelected(targetModel, verifyOnly = false, opts = null) {
      if (targetModel !== "" && opts?.allowWhenBusy !== true) {
        const readSt = () => (typeof rt.getPageState === "function" ? rt.getPageState() : "IDLE");
        let st = readSt();
        if (!isPickerIdleState(st) && String(st || "").trim().toUpperCase() !== "ERROR_QUOTA") {
          const wMs = Number.isFinite(Number(opts?.idleWaitMs)) ? Math.max(0, Number(opts.idleWaitMs)) : 0;
          if (wMs > 0 && typeof rt.waitUntilGeminiIdle === "function") await rt.waitUntilGeminiIdle(wMs).catch(() => {});
          st = readSt();
          if (!isPickerIdleState(st) && String(st || "").trim().toUpperCase() !== "ERROR_QUOTA") {
            return { verified: false, statusCode: rt.PICKER_STATUS?.EDITOR_BUSY || "EDITOR_BUSY", quotaDowngraded: false, pageState: st, activeSummary: rt.getClosedModeSummary(rt.findModeSwitcherButton("")), logMsg: "Cannot select model while Gemini page state is " + st + "." };
          }
        }
      }
      const prevOpts = P.activeOpts, origInspect = rt.inspectCurrentModelState;
      P.activeOpts = opts || prevOpts || {};
      if (P.findOpenPeriodicTableModal(H.getDoc(null)) && !verifyOnly) {
        let skippedFirst = false;
        rt.inspectCurrentModelState = (mdl) => { const st = origInspect(mdl); if (!skippedFirst && rt.findModeSwitcherButton("")) { skippedFirst = true; return Object.assign({}, st, { verified: false }); } return st; };
      }
      try { return await origModel(targetModel, verifyOnly); } finally { rt.inspectCurrentModelState = origInspect; P.activeOpts = prevOpts; }
    };
  }
  return rt;
};

const _PRE_SYNC_STAGES = [_installPeriodicTableDetectStage, _installPeriodicTableDismissStage, _installPeriodicTableReopenStage];
const _POST_SYNC_STAGES = [_installPeriodicTableEntryHooksStage];

/** Manages MAIN-world Periodic Table Easter-egg detection, dismissal, and picker entry hooks. */
export class PeriodicTablePickerGuard {
  /** Returns zero-closure stages that run after menu overlay setup and before picker sync. */
  static getPreSyncBootstraps() {
    return _PRE_SYNC_STAGES.slice();
  }

  /** Returns zero-closure stages that wrap ensureThinkingLevelOnly and ensureModelSelected. */
  static getPostSyncBootstraps() {
    return _POST_SYNC_STAGES.slice();
  }

  /** Returns all zero-closure Periodic Table guard stages in installation order. */
  static getMainWorldBootstraps() {
    return [..._PRE_SYNC_STAGES, ..._POST_SYNC_STAGES];
  }

  /** Returns the primary Periodic Table detection bootstrap stage. */
  static getMainWorldBootstrap() {
    return _installPeriodicTableDetectStage;
  }

  /** Installs all Periodic Table guard stages onto targetRt or window runtime. */
  static installInCurrentContext(targetRt = null) {
    const rt =
      targetRt ||
      (typeof globalThis.window !== "undefined" && globalThis.window
        ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {})
        : {});
    for (const fn of PeriodicTablePickerGuard.getMainWorldBootstraps()) {
      fn(rt);
    }
    return rt;
  }
}
