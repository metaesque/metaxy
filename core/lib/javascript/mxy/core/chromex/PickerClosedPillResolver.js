const _installClosedPillDomStage = function installClosedPillDomStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const PILL_ICON_RE = /(?:arrow_drop_down|expand_more|keyboard_arrow_down|chevron_right)|[▾▴⌄⌃]/gi;
  const MODEL_PREFIX_RE = /\b(?:gemini\s+)?(?:4(?:\.0)?|3\.5|3\.1|2\.5)\s+(?=(?:carbon|neon|argon|hydrogen|helium|flash|lite|auto)\b)/gi;
  const CONCAT_FAM_RE = /\b(carbon|neon|argon|hydrogen|helium|flash|lite)(extra\s+high|xhigh|high|medium|med|low|minimal)\b/gi;
  const FAM_RE = /\b(carbon|neon|argon|hydrogen|helium|flash|lite|auto)\b/i;
  const CURRENTLY_ARIA_RE = /\bcurrently\s+([a-z0-9.\s_-]+?)(?:[.,;]|$)/i;
  const ICON_TAGS = new Set(["MAT-ICON", "GEM-ICON", "SVG", "SCRIPT", "STYLE"]);
  const HARD_SKIP_TAGS = new Set(["MODEL-RESPONSE", "USER-QUERY", "MESSAGE-CONTENT", "RICH-TEXTAREA"]);
  const WRAP_TAG_RE = /^(?:GEM-BUTTON|GEM-MENU|GEM-MENU-ITEM|GEM-CHIP|GEM-PILL|BARD-MODE-SWITCHER|MODEL-PICKER|MODEL-SWITCHER|LUMINOUS-MODE-SWITCHER)$/;
  const EXPLICIT_SW_TAG_RE = /^(?:BARD-MODE-SWITCHER|MODEL-PICKER|MODEL-SWITCHER|LUMINOUS-MODE-SWITCHER)$/;
  const HARD_SKIP_SEL = "#wmc-gemx-root, [data-gemx-injected], model-response, user-query, message-content, rich-textarea, .ql-editor";
  const NAV_SKIP_SEL = "bard-sidenav, side-navigation-v2, mat-sidenav, nav, aside, .conversations-container, .sidenav-with-history-container";

  const qAll = (root, sel) => { if (!root || typeof root.querySelectorAll !== "function") return []; try { return Array.from(root.querySelectorAll(sel)); } catch (_) { return []; } };
  const normWs = (s) => String(s || "").replace(/[\u200b\u00a0\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  const getCls = (el) => String((el?.getAttribute && el.getAttribute("class")) || el?.className || "");
  const isZeroRectWrap = (el) => {
    const tag = String(el?.tagName || "").toUpperCase();
    if (el?.displayContents || WRAP_TAG_RE.test(tag) || (tag.includes("-") && !ICON_TAGS.has(tag) && !HARD_SKIP_TAGS.has(tag))) return true;
    return /\b(?:side-nav-menu-button|with-pill-ui|mode-picker-in-header|sparkle-in-header)\b/i.test(getCls(el));
  };
  const isVis = (el) => {
    if (!el || typeof el !== "object" || el.hidden || el.visible === false || el.getAttribute?.("aria-hidden") === "true") return false;
    if (typeof el.getBoundingClientRect !== "function") return true;
    const r = el.getBoundingClientRect();
    if (r && (r.width > 0 || r.height > 0)) return true;
    return Boolean(isZeroRectWrap(el) && Array.from(el.children || []).some(isVis));
  };
  const isHardSkip = (el) => Boolean(!el || el.id === "wmc-gemx-root" || el.getAttribute?.("data-gemx-injected") != null || el.closest?.(HARD_SKIP_SEL));
  const isExplicitModeSwitcher = (el) => {
    if (!el || typeof el !== "object" || isHardSkip(el)) return false;
    const selfAria = String(el.getAttribute?.("aria-label") || "");
    if (/\b(?:mode|model)\s+picker\b/i.test(selfAria)) return true;
    for (let cur = el; cur && typeof cur === "object"; cur = cur.parentElement || cur.parentNode || cur.parent || null) {
      const tag = String(cur.tagName || "").toUpperCase();
      if (!tag || tag === "DOCUMENT" || cur.nodeType === 9) break;
      if (HARD_SKIP_TAGS.has(tag)) return false;
      if (EXPLICIT_SW_TAG_RE.test(tag)) return true;
      const dt = String(cur.getAttribute?.("data-test-id") || "");
      if (/(?:bard-mode|mode-menu|mode-switcher|model-switcher|mode-picker|model-picker)/i.test(dt)) return true;
      if (/\b(?:mode-picker-in-header|sparkle-in-header)\b/i.test(getCls(cur))) return true;
    }
    return false;
  };
  const isSkip = (el) => Boolean(isHardSkip(el) || (!isExplicitModeSwitcher(el) && el.closest?.(NAV_SKIP_SEL)));
  const readTxt = (n) => {
    if (!n || typeof n !== "object" || ICON_TAGS.has(String(n.tagName || "").toUpperCase())) return "";
    if (n.childNodes?.length) return normWs(Array.from(n.childNodes).map((c) => (c?.nodeType === 3 ? normWs(c.nodeValue) : c?.nodeType === 1 ? readTxt(c) : "")).filter(Boolean).join(" "));
    if (Array.isArray(n.children) && n.children.length) return normWs([normWs(n._text), ...n.children.map(readTxt)].filter(Boolean).join(" "));
    return normWs(String(n.textContent || n.innerText || "").replace(PILL_ICON_RE, " "));
  };
  const cleanLbl = (el) => {
    if (!el || isSkip(el)) return "";
    const aria = normWs(el.getAttribute?.("aria-label") || el.querySelector?.('button, [role="button"]')?.getAttribute?.("aria-label"));
    const txt = readTxt(el);
    if (aria && txt) return aria.toLowerCase().includes(txt.toLowerCase()) ? aria : txt.toLowerCase().includes(aria.toLowerCase()) ? txt : txt + " " + aria;
    return txt || aria;
  };
  const normModelText = (raw) => normWs(String(raw || "").replace(PILL_ICON_RE, " ").replace(/[-_]+/g, " ").replace(CONCAT_FAM_RE, "$1 $2").replace(MODEL_PREFIX_RE, ""));
  const normalizeGear = (raw) => {
    const s = normModelText(raw).replace(/^\[+|\]+$/g, "").toLowerCase();
    if (!s || s === "none") return "";
    if (/\b(?:extra\s+high|xhigh|x\s+high)\b/i.test(s)) return "XHIGH";
    if (/\b(?:high|extra\s+thorough)\b/i.test(s)) return "HIGH";
    if (/\b(?:medium|med|balanced)\b/i.test(s)) return "MED";
    if (/\b(?:low|minimal|faster)\b/i.test(s)) return "LOW";
    return "";
  };
  const extractFamily = (raw) => { const m = normModelText(raw).match(FAM_RE); return m ? m[1].toLowerCase() : ""; };
  const parseCurrentlyAria = (raw) => {
    const clean = normWs(raw);
    const m = clean.match(CURRENTLY_ARIA_RE);
    if (!m || !m[1]) return { matched: false, phrase: "", family: "", gear: "" };
    const phrase = normWs(m[1]);
    const family = extractFamily(phrase);
    const gear = normalizeGear(phrase);
    return { matched: Boolean(family || gear), phrase, family, gear };
  };
  const normalizeSlotKey = (urlOrSlot) => {
    if (typeof urlOrSlot === "number" && Number.isInteger(urlOrSlot) && urlOrSlot >= 0) return String(urlOrSlot);
    const s = String(urlOrSlot ?? "").trim();
    if (/^\d+$/.test(s)) return s;
    const m = s.match(/\/u\/(\d+)(?:\/|$|\?|#)/i);
    return m ? m[1] : "0";
  };
  const isItemSelected = (el) => {
    if (!el || typeof el !== "object") return false;
    const ac = String(el.getAttribute?.("aria-checked") || "").toLowerCase(), as = String(el.getAttribute?.("aria-selected") || "").toLowerCase();
    if (ac === "false" || as === "false") return false;
    if (ac === "true" || as === "true" || String(el.getAttribute?.("aria-pressed") || "").toLowerCase() === "true") return true;
    const cls = getCls(el).toLowerCase();
    return Boolean(el.checked === true || el.selected === true || /\b(?:selected|is-selected|checked|is-checked|mat-button-toggle-checked|mdc-segmented-button--selected)\b/.test(cls));
  };

  return Object.assign(rt, {
    isExplicitModeSwitcher,
    _closedPillDom: { qAll, normWs, getCls, isVis, isHardSkip, isExplicitModeSwitcher, isSkip, readTxt, cleanLbl, normModelText, normalizeGear, extractFamily, parseCurrentlyAria, normalizeSlotKey, isItemSelected },
  });
};

const _installClosedPillSpanStage = function installClosedPillSpanStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const D = rt._closedPillDom;
  const baseCleanLbl = D.cleanLbl;
  const PRI_SPAN_SEL = ".picker-primary-text";
  const SEC_SPAN_SELS = [".picker-secondary-text.conversation-title", ".picker-secondary-text"];

  const findSpan = (el, sels) => {
    for (const sel of sels) {
      if (el.matches?.(sel) && D.isVis(el)) return el;
      const hit = D.qAll(el, sel).find((n) => !D.isSkip(n) && D.isVis(n));
      if (hit) return hit;
    }
    return null;
  };
  const readPickerSpans = (el) => {
    const empty = { primary: "", secondary: "", combined: "", family: "", gear: "", hasSpans: false };
    if (!el || typeof el !== "object" || D.isSkip(el)) return empty;
    const pEl = findSpan(el, [PRI_SPAN_SEL]);
    const sEl = findSpan(el, SEC_SPAN_SELS);
    if (!pEl && !sEl) return empty;
    const primary = pEl ? D.readTxt(pEl) : "";
    const secondary = sEl ? D.readTxt(sEl) : "";
    const combined = D.normWs([primary, secondary].filter(Boolean).join(" "));
    const norm = D.normModelText(combined);
    const family = D.extractFamily(primary) || D.extractFamily(secondary) || D.extractFamily(norm);
    const gear = D.normalizeGear(secondary) || D.normalizeGear(primary) || D.normalizeGear(norm);
    return { primary, secondary, combined, family, gear, hasSpans: true };
  };
  const readAriaLabel = (el) =>
    D.normWs(el?.getAttribute?.("aria-label") || el?.querySelector?.('button, [role="button"]')?.getAttribute?.("aria-label"));
  const cleanLbl = (el) => {
    if (!el || D.isSkip(el)) return "";
    const spans = readPickerSpans(el);
    if (!spans.hasSpans || !spans.combined) return baseCleanLbl(el);
    if (spans.family && spans.gear) return spans.combined;
    const aria = readAriaLabel(el);
    const curAria = aria ? D.parseCurrentlyAria(aria) : null;
    const stale = Boolean(
      curAria?.matched &&
      ((spans.family && curAria.family && curAria.family !== spans.family) ||
       (spans.gear && curAria.gear && curAria.gear !== spans.gear))
    );
    if (!aria || stale) return spans.combined;
    if (aria.toLowerCase().includes(spans.combined.toLowerCase())) return aria;
    if (spans.combined.toLowerCase().includes(aria.toLowerCase())) return spans.combined;
    return spans.combined + " " + aria;
  };
  const resolveElIdentity = (el) => {
    if (!el || D.isSkip(el)) return { text: "", norm: "", family: "", gear: "", spans: readPickerSpans(null) };
    const spans = readPickerSpans(el);
    const text = cleanLbl(el);
    const curAria = D.parseCurrentlyAria(readAriaLabel(el));
    const norm = D.normModelText(spans.hasSpans && spans.combined ? spans.combined : text);
    const ariaSameFam = !spans.family || !curAria.family || curAria.family === spans.family;
    const family = spans.family || curAria.family || D.extractFamily(norm);
    const gear = spans.gear || (ariaSameFam ? curAria.gear : "") || D.normalizeGear(norm);
    return { text, norm, family, gear, spans };
  };

  Object.assign(D, { readPickerSpans, cleanLbl, resolveElIdentity });
  return rt;
};

const _installClosedPillScanStage = function installClosedPillScanStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const D = rt._closedPillDom;
  const SW_SELS = [
    'gem-button[data-test-id="bard-mode-menu-button"] button', 'gem-button[data-test-id="bard-mode-menu-button"]',
    '[data-test-id="bard-mode-menu-button"] button', '[data-test-id="bard-mode-menu-button"]',
    "bard-mode-switcher.mode-picker-in-header button", 'bard-mode-switcher.mode-picker-in-header [role="button"]',
    "bard-mode-switcher.sparkle-in-header button", 'bard-mode-switcher.sparkle-in-header [role="button"]',
    "chat-app-side-nav-menu-button bard-mode-switcher button", ".side-nav-menu-button.with-pill-ui bard-mode-switcher button",
    '[data-test-id*="mode-switcher" i] button', '[data-test-id*="model-switcher" i] button',
    '[data-test-id*="mode-menu" i] button', '[data-test-id*="model-picker" i] button',
    '[data-test-id*="mode-picker" i] button', '[data-test-id*="model-selector" i] button',
    '[data-test-id*="mode-switcher" i]', '[data-test-id*="model-switcher" i]',
    '[data-test-id*="mode-menu" i]', '[data-test-id*="model-picker" i]',
    '[data-test-id*="mode-picker" i]', '[data-test-id*="model-selector" i]',
    'button[aria-label*="mode picker" i]', 'button[aria-label*="model picker" i]',
    'button[aria-label*="switch model" i]', 'button[aria-label*="choose model" i]',
    'button[aria-label*="select model" i]', "bard-mode-switcher button", 'bard-mode-switcher [role="button"]',
    "bard-mode-switcher",
    "model-picker button", "model-switcher button", "luminous-mode-switcher button",
    'model-picker [role="button"]', 'model-switcher [role="button"]', 'luminous-mode-switcher [role="button"]',
  ];
  const SCOPE_SEL = 'chat-app-side-nav-menu-button, .side-nav-menu-button.with-pill-ui, .side-nav-menu-button, input-container, .input-area-container, .input-area, .input-box, .composer-container, .composer-footer, .leading-actions-wrapper, .trailing-actions-wrapper, header, top-bar, bard-header, .top-bar, [role="banner"], main.chat-app, chat-app.lr26.mobile, chat-app.mobile';
  const PILL_CAND_SEL = 'button[aria-haspopup="menu"], button[aria-haspopup="listbox"], button[aria-haspopup="true"], [role="button"][aria-haspopup="menu"], [role="button"][aria-haspopup="listbox"], [role="button"][aria-haspopup="true"], gem-button button, gem-button, button, [role="button"], [role="combobox"]';
  const SEG_SEL = '[role="radiogroup"], [role="tablist"], mat-button-toggle-group, .mdc-segmented-button, gem-segmented-control';
  const MENU_SEL = '.cdk-overlay-container gem-menu[role="menu"], .cdk-overlay-container [role="menu"], .cdk-overlay-container [role="listbox"], .cdk-overlay-popover gem-menu, gem-menu[role="menu"], [role="menu"], [role="listbox"]';
  const ITEM_SEL = 'gem-menu-item, [role="menuitemradio"], [role="menuitem"], [role="option"], [role="radio"], [role="tab"], mat-button-toggle, button';
  const EFF_SEL = '.picker-secondary-text.conversation-title, .picker-secondary-text, [data-test-id*="thinking" i], [data-test-id*="effort" i], [data-test-id*="reasoning" i], [data-test-id*="gear" i], [aria-label*="thinking" i], [aria-label*="effort" i], [aria-label*="reasoning" i], gem-button button, gem-button, button[aria-haspopup], [role="button"][aria-haspopup], button, [role="button"], [role="combobox"]';
  const NON_PILL_ARIA_RE = /\b(?:(?:open|close)\s+sidebar|gemini\s*-\s*new\s+chat|search\s+chats)\b/i;

  const isAncestorOf = (anc, node) => {
    if (!anc || !node) return false;
    if (typeof anc.contains === "function") return Boolean(anc.contains(node));
    for (let cur = node; cur; cur = cur.parentElement || cur.parentNode || cur.parent) {
      if (cur === anc) return true;
    }
    return false;
  };
  const scorePrimaryCandidate = (el) => {
    const aria = String(el?.getAttribute?.("aria-label") || "");
    if (NON_PILL_ARIA_RE.test(aria) && !D.isExplicitModeSwitcher(el)) return 0;
    const id = D.resolveElIdentity(el);
    if (!id.text || id.text.length > 120) return 0;
    const hp = String(el.getAttribute?.("aria-haspopup") || "").toLowerCase();
    const hasPopup = Boolean(hp && hp !== "false");
    const attrHint = String(el.getAttribute?.("data-test-id") || "") + " " + aria;
    const hasModeHint = /\b(?:model|mode|picker|switcher|thinking|effort|reasoning)\b/i.test(attrHint);
    const bareAuto = id.family === "auto" && !hasPopup && !hasModeHint && !/^(?:gemini\s+)?auto$/i.test(id.norm);
    if (id.spans?.hasSpans && (id.family || id.gear)) return 3;
    if (id.family && !bareAuto) return (hasPopup || hasModeHint || id.gear) ? 3 : 2;
    if (id.gear && (hasPopup || hasModeHint || /\b(?:thinking|effort|reasoning|mode|model)\b/i.test(id.text))) return 1;
    return 0;
  };
  const readPrimaryPill = (doc, modeBtn) => {
    let btn = modeBtn && !D.isSkip(modeBtn) && D.isVis(modeBtn) ? modeBtn : null;
    if (!btn) {
      for (const sel of SW_SELS) {
        btn = D.qAll(doc, sel).find((e) => !D.isSkip(e) && D.isVis(e) && !e.closest?.(MENU_SEL) && D.cleanLbl(e)) || null;
        if (btn) break;
      }
    }
    if (!btn) {
      let best = null, bestScore = 0;
      const scopes = D.qAll(doc, SCOPE_SEL).filter((c) => !D.isSkip(c) && D.isVis(c));
      const roots = scopes.length ? [...scopes, doc] : [doc];
      const seen = new Set();
      for (const root of roots) {
        for (const cand of D.qAll(root, PILL_CAND_SEL)) {
          if (!cand || seen.has(cand) || D.isSkip(cand) || !D.isVis(cand) || cand.closest?.(MENU_SEL)) continue;
          seen.add(cand);
          const sc = scorePrimaryCandidate(cand);
          if (sc > bestScore) { best = cand; bestScore = sc; if (sc >= 3) break; }
        }
        if (bestScore >= 3 || (root !== doc && bestScore > 0 && root === scopes[scopes.length - 1])) break;
      }
      btn = best;
    }
    const id = D.resolveElIdentity(btn);
    return { btn, text: id.text, norm: id.norm, family: id.family, gear: id.gear, spans: id.spans, mounted: Boolean(btn && id.text) };
  };
  const readSiblingLevel = (doc, primaryBtn) => {
    for (const seg of D.qAll(doc, SEG_SEL).filter((c) => !D.isSkip(c) && D.isVis(c))) {
      for (const it of D.qAll(seg, ITEM_SEL).filter((e) => !D.isSkip(e) && D.isVis(e) && D.isItemSelected(e))) {
        const t = D.cleanLbl(it), g = D.normalizeGear(t);
        if (g) return { text: t, gear: g, source: "segmented_pill" };
      }
    }
    const scopes = D.qAll(doc, SCOPE_SEL).filter((c) => !D.isSkip(c) && D.isVis(c));
    for (const root of scopes.length ? scopes : [doc]) {
      for (const b of D.qAll(root, EFF_SEL)) {
        if (!b || b === primaryBtn || isAncestorOf(primaryBtn, b) || isAncestorOf(b, primaryBtn) || D.isSkip(b) || !D.isVis(b) || b.closest?.(MENU_SEL)) continue;
        const t = D.cleanLbl(b), dt = String(b.getAttribute?.("data-test-id") || ""), aria = String(b.getAttribute?.("aria-label") || "");
        const hp = String(b.getAttribute?.("aria-haspopup") || "").toLowerCase(), g = D.normalizeGear(t);
        if (!t || t.length > 80 || !g) continue;
        if (/\b(?:thinking|effort|reasoning|high|medium|med|low|xhigh|extra\s+high|minimal|balanced|faster|thorough)\b/i.test(t) || /thinking|effort|reasoning|gear/i.test(dt + " " + aria) || Boolean(hp && hp !== "false")) {
          return { text: t, gear: g, source: "sibling_pill" };
        }
      }
    }
    return { text: "", gear: "", source: "" };
  };
  const inspectOpenMenuChecked = (doc) => {
    const menus = D.qAll(doc, MENU_SEL).filter((m) => !D.isSkip(m) && D.isVis(m) && !m.closest?.("periodic-table-easter-egg, .ptable-modal"));
    if (!menus.length) return { menuFound: false, family: "", gear: "", text: "" };
    let family = "", gear = "";
    const parts = [];
    for (const m of menus) {
      for (const it of D.qAll(m, ITEM_SEL).filter((e) => !D.isSkip(e) && D.isVis(e) && D.isItemSelected(e))) {
        const t = D.cleanLbl(it);
        if (!t) continue;
        parts.push(t);
        if (!family) family = D.extractFamily(t);
        if (!gear) gear = D.normalizeGear(t);
      }
    }
    return { menuFound: true, family, gear, text: parts.join(" / ") };
  };

  Object.assign(D, { readPrimaryPill, readSiblingLevel, inspectOpenMenuChecked });
  return rt;
};

const _installClosedPillCacheStage = function installClosedPillCacheStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const D = rt._closedPillDom;

  const getCache = (hostRt) => {
    const t = hostRt || rt;
    if (!t.__wmcVerifiedPickerCache || typeof t.__wmcVerifiedPickerCache !== "object") t.__wmcVerifiedPickerCache = {};
    return t.__wmcVerifiedPickerCache;
  };
  const resolveScope = (doc, opts) => {
    const href = String(opts?.href || doc?.location?.href || win?.location?.href || "");
    const activeSlot = D.normalizeSlotKey(opts?.activeSlot ?? opts?.accountSlot ?? href);
    const rawPath = String(opts?.pathname || doc?.location?.pathname || win?.location?.pathname || "/app");
    const pathname = rawPath.replace(/\/+$/, "") || "/app";
    return { activeSlot, pathname, scopeKey: "u" + activeSlot + ":" + pathname };
  };
  const recordVerifiedPickerState = (state = {}, opts = {}) => {
    const doc = opts?.doc || (typeof document !== "undefined" ? document : win?.document || null);
    const sc = resolveScope(doc, Object.assign({}, opts, state));
    const pillText = D.normWs(state.pillText || state.activeSummary || "");
    const family = D.extractFamily(state.family || state.model || pillText);
    const gear = D.normalizeGear(state.gear || state.level || pillText);
    if (!family && !gear) return null;
    const entry = { family, gear, pillText, activeSlot: sc.activeSlot, pathname: sc.pathname, verifiedAtMs: Number(opts?.nowMs) || Date.now() };
    getCache(opts?.runtime || rt)[sc.scopeKey] = entry;
    return entry;
  };
  const invalidateVerifiedPickerCache = (opts = {}) => {
    const cache = getCache(opts?.runtime || rt);
    if (opts?.all) { for (const k of Object.keys(cache)) delete cache[k]; return true; }
    const doc = opts?.doc || (typeof document !== "undefined" ? document : win?.document || null);
    const sc = resolveScope(doc, opts);
    return delete cache[sc.scopeKey];
  };

  return Object.assign(rt, {
    _closedPillCache: { getCache, resolveScope },
    recordVerifiedPickerState,
    invalidateVerifiedPickerCache,
  });
};

const _installClosedPillResolveStage = function installClosedPillResolveStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const D = rt._closedPillDom;
  const C = rt._closedPillCache;
  const FAST_RE = /\b(?:flash|lite|quick\s+answers)\b/i;
  const CACHE_TTL_MS = 1800000;

  const formatFailureDetail = (diag = {}, prefix = "") => {
    const d = diag && typeof diag === "object" ? diag : {};
    const parts = [
      "pillText='" + (d.pillText || "none") + "'",
      "menuFound=" + Boolean(d.menuFound),
      "activeSlot=" + String(d.activeSlot ?? "0"),
    ];
    if (d.siblingLevelText) parts.push("sibling='" + d.siblingLevelText + "'");
    if (d.cachedMatch) parts.push("cachedMatch=true");
    const core = parts.join(", ");
    return prefix ? String(prefix).trim() + " [" + core + "]" : core;
  };
  const buildPickerDiagnostics = (doc, ctx = {}) => {
    const d = doc || (typeof document !== "undefined" ? document : win?.document || null);
    const sc = C.resolveScope(d, ctx);
    const pri = ctx.primary || D.readPrimaryPill(d, ctx.modeBtn || null);
    const sib = ctx.sibling || D.readSiblingLevel(d, pri.btn);
    const menu = ctx.menu || D.inspectOpenMenuChecked(d);
    const diag = {
      pillText: pri.text || "",
      pillMounted: Boolean(pri.mounted),
      siblingLevelText: sib.text || "",
      menuFound: Boolean(menu.menuFound),
      activeSlot: sc.activeSlot,
      cachedMatch: Boolean(ctx.cachedMatch),
    };
    diag.detail = formatFailureDetail(diag, ctx.prefix || "");
    return diag;
  };
  const resolveClosedOrSplitPill = (doc, desired = {}, opts = {}) => {
    const d = doc || (typeof document !== "undefined" ? document : win?.document || null);
    const wantFamily = D.extractFamily(desired.model || desired.targetModel || "");
    const wantGear = D.normalizeGear(desired.gear || desired.targetLevel || "");
    const isHighOrMed = wantGear === "XHIGH" || wantGear === "HIGH" || wantGear === "MED";
    const sc = C.resolveScope(d, opts), cache = C.getCache(opts?.runtime || rt);
    const pri = D.readPrimaryPill(d, desired.modeBtn || opts?.modeBtn || null);
    const sib = D.readSiblingLevel(d, pri.btn);
    const menu = D.inspectOpenMenuChecked(d);
    const cached = cache[sc.scopeKey] || null;
    const nowMs = Number(opts?.nowMs) || Date.now();
    const isQuota = Boolean(desired.quotaAlert || String(desired.pageState || "").toUpperCase() === "ERROR_QUOTA" || (isHighOrMed && (FAST_RE.test(pri.norm) || FAST_RE.test(menu.text))));
    if (isQuota) {
      delete cache[sc.scopeKey];
      return { matched: false, source: "quota_alert", quotaDowngraded: true, activeSummary: pri.text || menu.text || "none detected", diagnostics: buildPickerDiagnostics(d, { ...opts, primary: pri, sibling: sib, menu, cachedMatch: false }) };
    }
    if (cached && pri.family && cached.family && pri.family !== cached.family) delete cache[sc.scopeKey];
    const effCached = cache[sc.scopeKey] && (nowMs - Number(cache[sc.scopeKey].verifiedAtMs || 0) <= (Number(opts?.cacheTtlMs) || CACHE_TTL_MS)) ? cache[sc.scopeKey] : null;
    const visFamily = pri.family || menu.family || "";
    const visGear = pri.gear || sib.gear || "";
    const famOk = !wantFamily || (visFamily === wantFamily);
    const lvlOk = !wantGear || (visGear === wantGear) || (wantGear === "LOW" && !visGear && Boolean(visFamily) && !FAST_RE.test(pri.norm));
    if (pri.mounted && famOk && lvlOk && (pri.gear || sib.gear || !wantGear || wantGear === "LOW")) {
      const sum = [pri.text, sib.text && !pri.text.toLowerCase().includes(sib.text.toLowerCase()) ? sib.text : ""].filter(Boolean).join(" / ");
      const source = sib.gear ? sib.source : "closed_pill";
      rt.recordVerifiedPickerState({ family: visFamily, gear: visGear || wantGear, pillText: sum, activeSlot: sc.activeSlot, pathname: sc.pathname }, { ...opts, doc: d, nowMs });
      return { matched: true, source, quotaDowngraded: false, family: visFamily, gear: visGear || wantGear, activeSummary: sum, diagnostics: buildPickerDiagnostics(d, { ...opts, primary: pri, sibling: sib, menu, cachedMatch: false }) };
    }
    if (menu.menuFound && (!wantFamily || (menu.family || pri.family) === wantFamily) && (!wantGear || menu.gear === wantGear)) {
      const sum = menu.text || pri.text;
      rt.recordVerifiedPickerState({ family: menu.family || pri.family, gear: menu.gear || wantGear, pillText: sum, activeSlot: sc.activeSlot, pathname: sc.pathname }, { ...opts, doc: d, nowMs });
      return { matched: true, source: "open_menu_checked", quotaDowngraded: false, family: menu.family || pri.family, gear: menu.gear || wantGear, activeSummary: sum, diagnostics: buildPickerDiagnostics(d, { ...opts, primary: pri, sibling: sib, menu, cachedMatch: false }) };
    }
    const cacheFamOk = !wantFamily || effCached?.family === wantFamily;
    const cacheLvlOk = !wantGear || effCached?.gear === wantGear;
    const noVisConflict = (!visGear || visGear === wantGear) && (!pri.family || !effCached?.family || pri.family === effCached.family);
    if (effCached && pri.mounted && cacheFamOk && cacheLvlOk && noVisConflict) {
      const sum = [pri.text, wantGear || effCached.gear].filter(Boolean).join(" / ");
      return { matched: true, source: "cached_tab_state", quotaDowngraded: false, family: pri.family || effCached.family, gear: effCached.gear, activeSummary: sum, diagnostics: buildPickerDiagnostics(d, { ...opts, primary: pri, sibling: sib, menu, cachedMatch: true }) };
    }
    const diag = buildPickerDiagnostics(d, { ...opts, primary: pri, sibling: sib, menu, cachedMatch: false });
    return { matched: false, source: "unverified", quotaDowngraded: false, family: visFamily, gear: visGear, activeSummary: [pri.text, sib.text].filter(Boolean).join(" / ") || menu.text || "none detected", diagnostics: diag };
  };

  return Object.assign(rt, { resolveClosedOrSplitPill, buildPickerDiagnostics, formatFailureDetail });
};

const _installClosedPillMobileStage = function installClosedPillMobileStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const D = rt._closedPillDom;
  const CLOSE_SIDEBAR_SEL =
    'button[aria-label*="Close sidebar" i], [role="button"][aria-label*="Close sidebar" i], button[data-test-id*="close-sidebar" i], button[mattooltip*="Close sidebar" i]';
  const MOBILE_HEADER_SEL =
    "chat-app.mobile, chat-app.lr26.mobile, .chat-app.mobile, .lr26.mobile, chat-app-side-nav-menu-button, .side-nav-menu-button.with-pill-ui, bard-mode-switcher.mode-picker-in-header, bard-mode-switcher.sparkle-in-header";
  const DRAWER_BOX_SEL = ".overflow-container, bard-sidenav, side-navigation-v2, mat-sidenav";

  const sleepStep = (ms, opts) => {
    const delay = Math.max(0, Number(ms) || 0);
    if (typeof opts?.sleepMs === "function") return opts.sleepMs(delay);
    if (typeof rt.sleep === "function") return rt.sleep(delay);
    if (typeof rt._sleep === "function") return rt._sleep(delay);
    if (typeof win?.__WMC_SLEEP_BRIDGE_FN__ === "function") return win.__WMC_SLEEP_BRIDGE_FN__(delay);
    const hasWinSet = typeof win?.setTimeout === "function";
    const setFn = hasWinSet ? win.setTimeout : typeof globalThis?.setTimeout === "function" ? globalThis.setTimeout : null;
    return setFn ? new Promise((r) => Reflect.apply(setFn, hasWinSet ? win : globalThis, [r, delay])) : Promise.resolve();
  };
  const triggerClick = (el, opts) => {
    if (!el) return false;
    if (typeof opts?.clickEl === "function") { opts.clickEl(el); return true; }
    if (typeof rt.dispatchRealCoordinateClick === "function") { rt.dispatchRealCoordinateClick(el); return true; }
    if (typeof el.click === "function") { el.click(); return true; }
    if (typeof el.dispatchEvent === "function" && typeof MouseEvent === "function") {
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      return true;
    }
    return false;
  };
  const readRectBounds = (el) => {
    const r = typeof el?.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
    if (!r) return null;
    const w = Number.isFinite(r.width) ? r.width : Number.isFinite(r.w) ? r.w : 0;
    const h = Number.isFinite(r.height) ? r.height : Number.isFinite(r.h) ? r.h : 0;
    const hasX = Number.isFinite(r.left) || Number.isFinite(r.x);
    if (w <= 0 && h <= 0) return null;
    const left = Number.isFinite(r.left) ? r.left : Number.isFinite(r.x) ? r.x : null;
    const right = Number.isFinite(r.right) ? r.right : left !== null ? left + w : null;
    return { w, h, left, right, hasX };
  };
  const findExpandedCloseSidebarBtn = (d) =>
    D.qAll(d, CLOSE_SIDEBAR_SEL).find(
      (b) =>
        !D.isHardSkip(b) &&
        !b.disabled &&
        String(b.getAttribute?.("aria-disabled") || "").toLowerCase() !== "true" &&
        String(b.getAttribute?.("aria-expanded") || "").trim().toLowerCase() === "true" &&
        D.isVis(b)
    ) || null;
  const isPillOccludedByDrawer = (d, closeBtn, priBtn) => {
    if (!priBtn) return true;
    const pb = readRectBounds(priBtn);
    if (!pb || !pb.hasX || pb.left === null) return false;
    let drawerRight = readRectBounds(closeBtn)?.right ?? null;
    for (const box of D.qAll(d, DRAWER_BOX_SEL)) {
      if (D.isHardSkip(box) || !D.isVis(box)) continue;
      const bb = readRectBounds(box);
      if (bb?.right !== null && (drawerRight === null || bb.right > drawerRight)) drawerRight = bb.right;
    }
    return Boolean(drawerRight !== null && pb.left < drawerRight);
  };

  async function unoccludeMobileSidenav(doc, opts = {}) {
    const d = doc || (typeof document !== "undefined" ? document : win?.document || null);
    if (!d) return { closed: false, clicked: false, occluded: false, pillMounted: false };
    const closeBtn = findExpandedCloseSidebarBtn(d);
    const initPri = D.readPrimaryPill(d, opts?.modeBtn || null);
    if (!closeBtn) return { closed: false, clicked: false, occluded: false, pillMounted: Boolean(initPri.mounted) };
    const hasMobileUi = D.qAll(d, MOBILE_HEADER_SEL).some((n) => !D.isHardSkip(n));
    const occluded = Boolean(opts?.force === true || hasMobileUi || !initPri.mounted || isPillOccludedByDrawer(d, closeBtn, initPri.btn));
    if (!occluded) return { closed: false, clicked: false, occluded: false, pillMounted: Boolean(initPri.mounted) };
    triggerClick(closeBtn, opts);
    const maxTicks = Number.isFinite(Number(opts?.maxWaitTicks)) ? Math.max(1, Math.trunc(Number(opts.maxWaitTicks))) : 8;
    const stepMs = Number.isFinite(Number(opts?.stepDelayMs)) ? Math.max(0, Number(opts.stepDelayMs)) : 80;
    let collapsedTicks = 0;
    for (let tick = 0; tick < maxTicks; tick++) {
      await sleepStep(stepMs, opts);
      const stillOpen = Boolean(findExpandedCloseSidebarBtn(d));
      const mountedNow = Boolean(D.readPrimaryPill(d, null).mounted);
      if (!stillOpen) {
        collapsedTicks += 1;
        if (mountedNow || collapsedTicks >= 2) break;
      }
    }
    const postPri = D.readPrimaryPill(d, null);
    return {
      closed: !findExpandedCloseSidebarBtn(d),
      clicked: true,
      occluded: true,
      pillMounted: Boolean(postPri.mounted),
    };
  }

  Object.assign(D, { findExpandedCloseSidebarBtn, unoccludeMobileSidenav });
  return Object.assign(rt, { unoccludeMobileSidenav });
};

const _PILL_STAGES = [
  _installClosedPillDomStage,
  _installClosedPillSpanStage,
  _installClosedPillScanStage,
  _installClosedPillCacheStage,
  _installClosedPillResolveStage,
  _installClosedPillMobileStage,
];
const _LOCAL_PILL_RT = _PILL_STAGES.reduce((acc, fn) => fn(acc), {});

/** Resolves closed/split model & thinking pills, per-tab cache, and picker DOM diagnostics. */
export class PickerClosedPillResolver {
  /** Returns true when el is or resides inside an explicit bard-mode-switcher target. */
  static isExplicitModeSwitcher(el = null) {
    return _LOCAL_PILL_RT.isExplicitModeSwitcher(el);
  }

  /** Collapses an open mobile sidenav occluding the header mode picker before inspection. */
  static async unoccludeMobileSidenav(doc = globalThis.document, opts = {}) {
    return await _LOCAL_PILL_RT.unoccludeMobileSidenav(doc, opts);
  }

  /** Extracts the non-negative integer /u/{N} account slot key from a URL, path, or number. */
  static normalizeSlotKey(urlOrSlot = "") {
    return _LOCAL_PILL_RT._closedPillDom.normalizeSlotKey(urlOrSlot);
  }

  /** Normalizes a raw picker label into canonical model family and thinking gear tokens. */
  static normalizeModelAndGear(rawText = "") {
    const D = _LOCAL_PILL_RT._closedPillDom;
    const normalized = D.normModelText(rawText);
    return { normalized, family: D.extractFamily(normalized), gear: D.normalizeGear(normalized) };
  }

  /** Parses 'Open mode picker, currently <Family> <Level>' aria-labels into family and gear. */
  static parseCurrentlyAriaLabel(rawText = "") {
    return _LOCAL_PILL_RT._closedPillDom.parseCurrentlyAria(rawText);
  }

  /** Reads live .picker-primary-text and .picker-secondary-text closed pill spans. */
  static readPickerSpans(el = null) {
    return _LOCAL_PILL_RT._closedPillDom.readPickerSpans(el);
  }

  /** Records verified model family and thinking gear in the per-slot/pathname tab cache. */
  static recordVerifiedPickerState(state = {}, opts = {}) {
    return _LOCAL_PILL_RT.recordVerifiedPickerState(state, opts);
  }

  /** Invalidates cached verified picker state for the active scope or all scopes. */
  static invalidateVerifiedPickerCache(opts = {}) {
    return _LOCAL_PILL_RT.invalidateVerifiedPickerCache(opts);
  }

  /** Resolves closed/split pills, open-menu checked state, or cached verified tab state. */
  static resolveClosedOrSplitPill(doc = globalThis.document, desired = {}, opts = {}) {
    return _LOCAL_PILL_RT.resolveClosedOrSplitPill(doc, desired, opts);
  }

  /** Collects structured pillText, menuFound, activeSlot, and sibling diagnostics from doc. */
  static buildPickerDiagnostics(doc = globalThis.document, ctx = {}) {
    return _LOCAL_PILL_RT.buildPickerDiagnostics(doc, ctx);
  }

  /** Formats structured picker DOM diagnostics into an explicit failure detail suffix. */
  static formatFailureDetail(diag = {}, prefix = "") {
    return _LOCAL_PILL_RT.formatFailureDetail(diag, prefix);
  }

  /** Returns ordered zero-closure MAIN-world bootstrap stage functions. */
  static getMainWorldBootstraps() {
    return [..._PILL_STAGES];
  }

  /** Returns the primary MAIN-world stage function. */
  static getMainWorldBootstrap() {
    return _installClosedPillDomStage;
  }

  /** Installs closed-pill resolver stages onto targetRt or window runtime and returns it. */
  static installInCurrentContext(targetRt = null) {
    const rt =
      targetRt ||
      (typeof globalThis.window !== "undefined" && globalThis.window
        ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {})
        : {});
    return _PILL_STAGES.reduce((acc, fn) => fn(acc), rt);
  }
}
