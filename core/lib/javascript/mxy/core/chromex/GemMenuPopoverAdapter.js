/** Primary gem-menu and CDK overlay popover thinking-level adapter with hidden-tab sleep routing. */

const _installGemMenuDomStage = function installGemMenuDomStage(targetKernel) {
  const MAX_LABEL_CHARS = 80;
  const EMAIL_REDACT_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi;
  const SKIP_TAGS = new Set([
    "USER-QUERY", "MODEL-RESPONSE", "MESSAGE-CONTENT", "MODEL-THOUGHTS",
    "CODE-BLOCK", "EXECUTABLE-CODE", "CODE-EXECUTION", "CODE-EXECUTION-RESULT",
    "TOOL-CODE", "PRE", "CODE", "SCRIPT", "STYLE", "SVG", "PATH", "NOSCRIPT",
  ]);
  const _sleepPending = new Map();
  const _boundTargets = typeof WeakSet === "function" ? new WeakSet() : null;
  let _sleepSeq = 0;

  const sanitizeShortText = (raw, maxLen = MAX_LABEL_CHARS) => {
    const cap = Number(maxLen) > 0 ? Number(maxLen) : MAX_LABEL_CHARS;
    const s = String(raw || "").replace(/[\u200b\u00a0\r\n\t]+/g, " ").replace(/\s+/g, " ").replace(EMAIL_REDACT_RE, "[redacted-email]").trim();
    return !s ? "" : s.length > cap ? s.slice(0, cap) : s;
  };
  const getClassTokens = (el) => String((el?.getAttribute && el.getAttribute("class")) || el?.className || "").split(/\s+/).filter(Boolean);
  const queryAllSafe = (root, sel) => {
    if (!root || typeof root.querySelectorAll !== "function") return [];
    try { return Array.from(root.querySelectorAll(sel)); } catch (_) { return []; }
  };
  const isDocRoot = (n) => Boolean(n && typeof n === "object" && (n.nodeType === 9 || String(n.tagName || "").toUpperCase() === "DOCUMENT" || (n.documentElement && n !== n.documentElement)));
  const isElementVisible = (el) => {
    if (!el || typeof el !== "object") return false;
    for (let cur = el; cur && typeof cur === "object" && !isDocRoot(cur); cur = cur.parentElement || cur.parent || null) {
      if (cur.visible === false || cur.hidden === true || cur.getAttribute?.("aria-hidden") === "true" || cur.hasAttribute?.("hidden")) return false;
    }
    if (typeof el.getBoundingClientRect !== "function") return true;
    const r = el.getBoundingClientRect();
    if (r && (r.width > 0 || r.height > 0)) return true;
    const tag = String(el.tagName || "").toUpperCase();
    return Boolean((el.displayContents || tag === "GEM-MENU" || tag === "GEM-MENU-ITEM") && Array.from(el.children || []).some(isElementVisible));
  };
  const isElementDisabled = (el) => Boolean(el && typeof el === "object" && (el.disabled === true || String(el.getAttribute?.("aria-disabled") || "").toLowerCase() === "true" || el.hasAttribute?.("disabled") || getClassTokens(el).some((c) => c === "disabled" || c === "mat-mdc-button-disabled")));
  const isElementSelected = (el) => Boolean(el && typeof el === "object" && (el.checked === true || el.selected === true || ["aria-checked", "aria-selected", "aria-pressed"].some((a) => String(el.getAttribute?.(a) || "").toLowerCase() === "true") || getClassTokens(el).some((c) => c === "selected" || c === "is-selected" || c === "active")));
  const isExcludedNode = (el) => {
    for (let cur = el; cur && typeof cur === "object"; cur = cur.parentElement || cur.parent || null) {
      const tag = String(cur.tagName || "").toUpperCase();
      if (SKIP_TAGS.has(tag) || tag === "RICH-TEXTAREA" || tag === "TEXTAREA" || cur.getAttribute?.("id") === "wmc-gemx-root" || (cur.getAttribute && cur.getAttribute("data-gemx-injected") !== null) || getClassTokens(cur).some((c) => c === "ql-editor" || c === "pt-tile" || c === "markdown")) return true;
    }
    return false;
  };
  const extractLabel = (el) => (!el || isExcludedNode(el)) ? "" : String(el.getAttribute?.("aria-label") || el.textContent || el.innerText || "").replace(/[\u200b\u00a0\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  const clickCompat = (el, rt) => {
    if (!el || isExcludedNode(el)) return false;
    if (typeof window !== "undefined" && typeof window?.getComputedStyle === "function" && typeof MouseEvent === "function" && typeof rt?.dispatchRealCoordinateClick === "function") {
      try { rt.dispatchRealCoordinateClick(el); return true; } catch (_) {}
    }
    if (typeof el.click === "function") { el.click(); return true; }
    if (typeof el.dispatchEvent === "function" && typeof Event === "function") { try { el.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })); return true; } catch (_) {} }
    return false;
  };
  const bindSleepDone = (tgt, docRef, clrFn) => {
    if (!tgt || typeof tgt.addEventListener !== "function" || (_boundTargets ? _boundTargets.has(tgt) : tgt.__wmcGemMenuSleep)) return;
    if (_boundTargets) _boundTargets.add(tgt); else tgt.__wmcGemMenuSleep = true;
    tgt.addEventListener("wmc:gemx-sleep-done", (ev) => {
      let id = ev?.detail?.reqId || "";
      if (!id && typeof ev?.detail === "string") { try { id = JSON.parse(ev.detail).reqId || ""; } catch (_) {} }
      const entry = _sleepPending.get(id || docRef?.documentElement?.getAttribute?.("data-wmc-sleep-done") || "");
      if (entry) { _sleepPending.delete(entry.key); if (entry.fb !== null && typeof clrFn === "function") clrFn(entry.fb); entry.cb(); }
    });
  };
  const sleepCompat = (ms, rt, doc) => {
    const delay = Math.max(0, Number(ms) || 0);
    if (typeof rt?.sleep === "function") return rt.sleep(delay);
    if (typeof rt?._sleep === "function") return rt._sleep(delay);
    const winRef = doc?.defaultView || (typeof window !== "undefined" ? window : null);
    const docRef = doc || winRef?.document || (typeof document !== "undefined" ? document : null);
    if (typeof winRef?.__WMC_SLEEP_BRIDGE_FN__ === "function" && (!doc || !winRef.document || doc === winRef.document)) return winRef.__WMC_SLEEP_BRIDGE_FN__(delay);
    const setFn = typeof winRef?.setTimeout === "function" ? winRef.setTimeout.bind(winRef) : typeof setTimeout === "function" ? setTimeout : null;
    const clrFn = typeof winRef?.clearTimeout === "function" ? winRef.clearTimeout.bind(winRef) : typeof clearTimeout === "function" ? clearTimeout : null;
    const Evt = winRef?.CustomEvent || (typeof CustomEvent === "function" ? CustomEvent : null);
    if (docRef?.hidden === true && delay >= 5 && docRef.documentElement?.getAttribute?.("data-wmc-gemx-sleep-bridge") === "1" && typeof Evt === "function") {
      bindSleepDone(winRef, docRef, clrFn); if (docRef !== winRef) bindSleepDone(docRef, docRef, clrFn);
      return new Promise((resolve) => {
        const key = "slp-gm-" + (++_sleepSeq) + "-" + Date.now(), payload = JSON.stringify({ reqId: key, ms: delay });
        const fb = typeof setFn === "function" ? setFn(() => _sleepPending.delete(key) && resolve(), delay + 5000) : null;
        _sleepPending.set(key, { key, cb: resolve, fb }); docRef.documentElement?.setAttribute?.("data-wmc-sleep-req", payload);
        (typeof docRef.dispatchEvent === "function" ? docRef : winRef)?.dispatchEvent?.(new Evt("wmc:gemx-sleep-req", { bubbles: true, detail: payload }));
      });
    }
    return setFn ? new Promise((r) => setFn(r, delay)) : Promise.resolve();
  };

  const stageObj = { sanitizeShortText, getClassTokens, queryAllSafe, isElementVisible, isElementDisabled, isElementSelected, isExcludedNode, extractLabel, clickCompat, sleepCompat };
  const host = targetKernel || (typeof window !== "undefined" && window ? (window.__WMC_GEMINI_PICKER_IDENTITY__ = window.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  return Object.assign(host, stageObj);
};

const _installGemMenuRunnerStage = function installGemMenuRunnerStage(targetKernel) {
  const host = targetKernel || (typeof window !== "undefined" && window ? (window.__WMC_GEMINI_PICKER_IDENTITY__ = window.__WMC_GEMINI_PICKER_IDENTITY__ || {}) : {});
  const normalizeThinkingSpec = (rawTarget) => {
    const clean = String(rawTarget || "").trim().replace(/^\[+|\]+$/g, "").toUpperCase();
    if (!clean || clean === "NONE") return null;
    if (clean === "HIGH") return { gear: "HIGH", token: "high", display: "High" };
    if (clean === "MED" || clean === "MEDIUM") return { gear: "MED", token: "medium", display: "Medium" };
    if (clean === "LOW") return { gear: "LOW", token: "low", display: "Low" };
    return clean === "MINIMAL" ? { gear: "LOW", token: "minimal", display: "Minimal" } : null;
  };
  const inspectGemMenuContainers = (containers, spec) => {
    const levelRe = new RegExp("\\b" + spec.token + "\\b", "i");
    const wrongRe = new RegExp("\\b(" + ["low", "medium", "high", "minimal"].filter((t) => t !== spec.token).join("|") + ")\\b", "i");
    const entries = [];
    for (const c of containers) {
      if (!host.isElementVisible(c)) continue;
      const items = host.queryAllSafe(c, '[role="menuitemradio"], [role="menuitem"], [role="option"], [role="radio"], [role="tab"], button, gem-menu-item, mat-button-toggle');
      for (const el of items) {
        if (!host.isElementVisible(el) || host.isExcludedNode(el) || host.getClassTokens(el).includes("close-btn")) continue;
        const label = host.extractLabel(el);
        if (!label) continue;
        const lower = label.toLowerCase();
        entries.push({
          el,
          label: host.sanitizeShortText(label, 80),
          selected: host.isElementSelected(el),
          disabled: host.isElementDisabled(el),
          matchesTarget: levelRe.test(lower) && !wrongRe.test(lower),
        });
      }
    }
    const targetEntry = entries.find((e) => e.matchesTarget) || null;
    const selected = entries.filter((e) => e.selected);
    const summary = selected.map((e) => e.label).join(" / ") || entries.slice(0, 4).map((e) => e.label).join(" | ");
    return { entries, targetEntry, summary };
  };
  const closeOverlay = async (doc, triggerEl, rt) => {
    const init = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true };
    const evt = typeof KeyboardEvent === "function" ? new KeyboardEvent("keydown", init) : Object.assign({ type: "keydown" }, init);
    doc?.dispatchEvent?.(evt);
    await host.sleepCompat(60, rt, doc);
    if (host.queryAllSafe(doc, "gem-menu, .cdk-overlay-popover").some(host.isElementVisible) && triggerEl?.getAttribute?.("aria-expanded") === "true") {
      host.clickCompat(triggerEl, rt);
      await host.sleepCompat(60, rt, doc);
    }
  };
  const runStandaloneGemMenuSync = async (doc, targetLevel, opts, rt) => {
    const mk = (verified, statusCode, quotaDowngraded, activeSummary, logMsg) => ({
      verified, adapter: "gem_menu", statusCode, quotaDowngraded, pageState: "IDLE", activeSummary, logMsg,
    });
    const spec = normalizeThinkingSpec(targetLevel);
    if (!spec) return mk(true, "VERIFIED", false, "", "No thinking level requested.");
    const verifyOnly = Boolean(opts && opts.verifyOnly);
    const stepDelayMs = Number(opts && opts.stepDelayMs) >= 0 ? Number(opts.stepDelayMs) : 120;
    let menus = host.queryAllSafe(doc, "gem-menu, .cdk-overlay-popover").filter(host.isElementVisible);
    let openedTrigger = null;
    if (menus.length === 0 && !verifyOnly) {
      const trig = host.queryAllSafe(doc, 'bard-mode-switcher button, button[aria-haspopup], [role="button"][aria-haspopup], [data-test-id*="mode" i], [data-test-id*="model" i], [data-test-id*="thinking" i]')
        .find((el) => host.isElementVisible(el) && !host.isExcludedNode(el)) || null;
      if (trig) {
        host.clickCompat(trig, rt);
        await host.sleepCompat(stepDelayMs, rt, doc);
        openedTrigger = trig;
        menus = host.queryAllSafe(doc, "gem-menu, .cdk-overlay-popover").filter(host.isElementVisible);
      }
    }
    const scan = inspectGemMenuContainers(menus, spec);
    if (scan.targetEntry?.disabled) {
      if (openedTrigger) await closeOverlay(doc, openedTrigger, rt);
      return mk(false, "QUOTA_DOWNGRADED", true, scan.summary, "Target level disabled in gem-menu.");
    }
    if (scan.targetEntry?.selected) {
      if (openedTrigger) await closeOverlay(doc, openedTrigger, rt);
      return mk(true, "VERIFIED", false, scan.summary, "Verified via gem-menu.");
    }
    if (scan.targetEntry && !verifyOnly) {
      host.clickCompat(scan.targetEntry.el, rt);
      await host.sleepCompat(stepDelayMs, rt, doc);
      const postMenus = host.queryAllSafe(doc, "gem-menu, .cdk-overlay-popover").filter(host.isElementVisible);
      const postScan = postMenus.length > 0 ? inspectGemMenuContainers(postMenus, spec) : null;
      if (openedTrigger && postMenus.length > 0) await closeOverlay(doc, openedTrigger, rt);
      if (!postScan || postScan.targetEntry?.selected) {
        return mk(true, "VERIFIED", false, postScan?.summary || scan.targetEntry.label, "Selected and verified via gem-menu.");
      }
    }
    return mk(false, "UNVERIFIED_PICKER_UI", false, scan.summary, "gem-menu surface did not verify target thinking level.");
  };

  return Object.assign(host, { normalizeThinkingSpec, runStandaloneGemMenuSync });
};

const _GEM_MENU_KERNEL = _installGemMenuRunnerStage(_installGemMenuDomStage({}));

/** Adapter driving Gemini primary gem-menu and CDK overlay popover picker surface. */
export class GemMenuPopoverAdapter {
  /** Initializes GemMenuPopoverAdapter with optional runtime reference. */
  constructor(runtime = null) {
    this.runtime = runtime;
  }

  /** Returns the canonical adapter identifier. */
  get name() {
    return "gem_menu";
  }

  /** Synchronizes thinking level via runtime ensureThinkingLevelOnly or standalone gem-menu scan. */
  async ensureThinkingLevel(targetLevel, opts = {}, doc = globalThis.document) {
    const rt =
      this.runtime ||
      (typeof globalThis !== "undefined" && globalThis.window && globalThis.window.__WMC_GEMINI_RUNTIME__) ||
      null;
    const fn = rt && (rt._origEnsureThinkingLevelOnly || rt.ensureThinkingLevelOnly);
    if (typeof fn === "function") {
      const res = await fn.call(rt, targetLevel, opts);
      return Object.assign({ adapter: this.name }, res);
    }
    return await _GEM_MENU_KERNEL.runStandaloneGemMenuSync(doc, targetLevel, opts, rt);
  }

  /** Returns ordered self-contained MAIN-world bootstrap functions with zero ES6 closures. */
  static getMainWorldBootstraps() {
    return [_installGemMenuDomStage, _installGemMenuRunnerStage];
  }

  /** Returns the primary MAIN-world runner stage function for single-step inspection. */
  static getMainWorldBootstrap() {
    return _installGemMenuRunnerStage;
  }

  /** Installs standalone gem-menu helpers in the current context and returns the kernel. */
  static installInCurrentContext(targetKernel = null) {
    return _installGemMenuRunnerStage(_installGemMenuDomStage(targetKernel));
  }
}
