/** Scrapes live Gemini model/thinking pickers, caches per /u/{N} slot, and detects catalog drift. */
function _installCatalogCoreStage(rt) {
  if (!rt || typeof rt !== "object") return rt;
  const SUBMENU_ROW_RE = /\b(?:thinking\s+(?:level|depth|effort|budget)|reasoning\s+(?:level|effort|depth))\b/i;
  const normText = (raw) => String(raw || "").replace(/\s+/g, " ").trim();
  const normSlot = (urlOrSlot = "") => {
    if (typeof urlOrSlot === "number" && Number.isInteger(urlOrSlot) && urlOrSlot >= 0) return urlOrSlot;
    const raw = String(urlOrSlot ?? "").trim();
    if (/^\d+$/.test(raw)) return parseInt(raw, 10);
    const m = raw.match(/\/u\/(\d+)(?:\/|$|\?|#)/i);
    return m ? parseInt(m[1], 10) : 0;
  };
  const slugify = (rawLabel = "", rawId = "") => {
    const cleanId = normText(rawId);
    const effectiveSrc = cleanId && !/^model-option(?:-\d+)?$/i.test(cleanId) ? cleanId : normText(rawLabel);
    const base = effectiveSrc
      .toLowerCase()
      .replace(/^gemini[\s_-]+/i, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return base || "unknown-model";
  };
  const normLevel = (rawText = "") => {
    const clean = normText(rawText).replace(/^\[+|\]+$/g, "").toUpperCase();
    if (!clean) return "";
    if (/EXTRA[\s_-]*HIGH|\bX[\s_-]*HIGH\b|\bXHIGH\b/.test(clean)) return "XHIGH";
    if (/\bHIGH\b/.test(clean)) return "HIGH";
    if (/\bMED(?:IUM)?\b/.test(clean)) return "MED";
    if (/\bLOW\b/.test(clean)) return "LOW";
    if (/NON[\s_-]*THINK|NO[\s_-]*THINK|\bFAST\b|\bNONE\b|\bOFF\b/.test(clean)) return "NONE";
    return clean.replace(/[^A-Z0-9_]+/g, "_");
  };
  const extractLevels = (rawText = "") => {
    const src = normText(rawText);
    if (!src) return [];
    const rules = [
      ["XHIGH", /extra[\s_-]*high|\bx[\s_-]*high\b|\bxhigh\b/i],
      ["HIGH", /(?:^|[^a-z])high(?:[^a-z]|$)/i],
      ["MED", /\bmed(?:ium)?\b/i],
      ["LOW", /\blow\b/i],
      ["NONE", /non[\s_-]*thinking|\bfast\b/i],
    ];
    const found = [];
    for (let i = 0; i < rules.length; i++) {
      if (rules[i][1].test(src) && !found.includes(rules[i][0])) found.push(rules[i][0]);
    }
    return found;
  };
  const isThinkingSubmenuRow = (rawLabel = "", rawId = "") =>
    SUBMENU_ROW_RE.test(normText(rawLabel)) || /thinking[-_]?(?:level|submenu)|reasoning[-_]?level/i.test(normText(rawId));

  rt.modelCatalogScraperVersion = "1.0.0";
  rt.modelCatalogBySlot = rt.modelCatalogBySlot || {};
  rt._catNormText = normText;
  rt.normalizeCatalogSlotKey = normSlot;
  rt.slugifyModelLabel = slugify;
  rt.normalizeThinkingLevel = normLevel;
  rt.extractThinkingLevels = extractLevels;
  rt.isThinkingSubmenuCatalogRow = isThinkingSubmenuRow;
  return rt;
}

/** Installs MAIN-world DOM scraper stage for bard-mode-switcher and CDK overlays. */
function _installCatalogScrapeStage(rt) {
  if (!rt || typeof rt !== "object") return rt;
  const norm = rt._catNormText || ((s) => String(s || "").replace(/\s+/g, " ").trim());
  const toSlug = rt.slugifyModelLabel || ((l, id) => norm(id || l).toLowerCase().replace(/^gemini[\s_-]+/i, "").replace(/[^a-z0-9]+/g, "-") || "unknown-model");
  const toLvl = rt.normalizeThinkingLevel || ((t) => norm(t).toUpperCase());
  const parseItem = (el) => {
    const rawId = norm(el.getAttribute?.("data-model-id") || el.getAttribute?.("data-value") || el.getAttribute?.("data-test-id") || "");
    const titleEl = el.querySelector?.("[data-test-id='model-name'], .model-name, .gds-title-s, .mdc-list-item__primary-text");
    const subEl = el.querySelector?.("[data-test-id='model-subtitle'], .model-subtitle, .gds-body-s, .mdc-list-item__secondary-text");
    const fullText = norm(el.innerText || el.textContent || "");
    const titleText = norm(titleEl?.innerText || titleEl?.textContent || "");
    const subText = norm(subEl?.innerText || subEl?.textContent || "");
    const label = titleText || (subText && fullText.endsWith(subText) ? norm(fullText.slice(0, -subText.length)) : fullText);
    if (!label && !rawId) return null;
    const slug = toSlug(label, rawId);
    const rawLevels = norm(el.getAttribute?.("data-thinking-levels") || "");
    const thinkingLevels = rawLevels
      ? rawLevels.split(",").map((x) => toLvl(x)).filter(Boolean)
      : typeof rt.extractThinkingLevels === "function"
      ? rt.extractThinkingLevels(subText || fullText)
      : [];
    const explicitDef = toLvl(el.getAttribute?.("data-default-thinking") || "");
    const cls = String(el.className || "").toLowerCase();
    const disabled = el.disabled === true || String(el.getAttribute?.("aria-disabled") || "").toLowerCase() === "true" || /\bdisabled\b|\bmat-mdc-menu-item-disabled\b/.test(cls);
    const selected = String(el.getAttribute?.("aria-selected") || "").toLowerCase() === "true" || String(el.getAttribute?.("aria-checked") || "").toLowerCase() === "true" || /\bselected\b|\bactive\b|\bis-selected\b/.test(cls);
    const isLightFamily = slug.includes("hydrogen") || slug.includes("helium");
    const inferredDef = thinkingLevels.includes("HIGH") && slug.includes("neon")
      ? "HIGH"
      : (isLightFamily && thinkingLevels.includes("LOW") ? "LOW" : thinkingLevels[0] || "");
    return {
      id: rawId || slug,
      slug,
      label: label || slug,
      subtitle: subText,
      disabled,
      selected,
      thinkingLevels,
      defaultThinking: explicitDef || inferredDef,
    };
  };
  rt.scrapeModelCatalogFromDoc = (doc, opts = {}) => {
    const targetDoc = doc || (typeof globalThis.document !== "undefined" ? globalThis.document : null);
    const slot = typeof rt.normalizeCatalogSlotKey === "function" ? rt.normalizeCatalogSlotKey(opts.accountSlot ?? opts.url ?? targetDoc?.location?.href ?? 0) : 0;
    if (!targetDoc) return { accountSlot: slot, triggerLabel: "", models: [], standaloneThinkingLevels: [], scrapedAtMs: Date.now() };
    const triggerEl = targetDoc.querySelector?.("bard-mode-switcher, [data-test-id='bard-mode-switcher'], button[aria-haspopup='menu']");
    const containers = Array.from(targetDoc.querySelectorAll?.("bard-mode-switcher, .cdk-overlay-container, [role='menu'], [role='listbox'], [role='dialog']") || []);
    const roots = containers.length > 0 ? containers : [targetDoc];
    const seen = new Set();
    const models = [];
    const standaloneThinkingLevels = [];
    for (let i = 0; i < roots.length; i++) {
      const items = Array.from(roots[i].querySelectorAll?.("[role='menuitem'], [role='menuitemradio'], [role='option'], button.mat-mdc-menu-item, [data-test-id*='model-option']") || []);
      for (let j = 0; j < items.length; j++) {
        const parsed = parseItem(items[j]);
        if (!parsed) continue;
        if (typeof rt.isThinkingSubmenuCatalogRow === "function" && rt.isThinkingSubmenuCatalogRow(parsed.label, parsed.id)) {
          for (const lvl of parsed.thinkingLevels) if (!standaloneThinkingLevels.includes(lvl)) standaloneThinkingLevels.push(lvl);
          continue;
        }
        if (/^(extra\s*high|xhigh|high|medium|med|low|fast|non-thinking)$/i.test(parsed.label)) {
          const lvl = toLvl(parsed.label);
          if (lvl && !standaloneThinkingLevels.includes(lvl)) standaloneThinkingLevels.push(lvl);
          continue;
        }
        if (!seen.has(parsed.slug)) { seen.add(parsed.slug); models.push(parsed); }
      }
    }
    return {
      accountSlot: slot,
      triggerLabel: norm(triggerEl?.innerText || triggerEl?.textContent || ""),
      models,
      standaloneThinkingLevels,
      scrapedAtMs: Number.isFinite(Number(opts.nowMs)) ? Number(opts.nowMs) : Date.now(),
    };
  };
  return rt;
}

/** Installs MAIN-world per-slot catalog snapshot normalization and cache stage. */
function _installCatalogSnapshotStage(rt) {
  if (!rt || typeof rt !== "object") return rt;
  const norm = rt._catNormText || ((s) => String(s || "").replace(/\s+/g, " ").trim());
  const toSlug = rt.slugifyModelLabel || ((l, id) => norm(id || l).toLowerCase().replace(/^gemini[\s_-]+/i, "").replace(/[^a-z0-9]+/g, "-") || "unknown-model");
  const toLvl = rt.normalizeThinkingLevel || ((t) => norm(t).toUpperCase());
  rt.buildSlotCatalogSnapshot = (rawInput = {}, opts = {}) => {
    const rawModels = Array.isArray(rawInput) ? rawInput : Array.isArray(rawInput.models) ? rawInput.models : [];
    const slot = typeof rt.normalizeCatalogSlotKey === "function" ? rt.normalizeCatalogSlotKey(opts.accountSlot ?? rawInput.accountSlot ?? opts.url ?? 0) : 0;
    const bySlug = {};
    const models = [];
    for (let i = 0; i < rawModels.length; i++) {
      const m = rawModels[i];
      if (!m || typeof m !== "object") continue;
      const label = norm(m.label || m.name || m.id || "");
      const slug = toSlug(label, m.slug || m.id || "");
      const rawLvls = m.thinkingLevels || m.thinking_levels;
      const levels = Array.isArray(rawLvls) ? rawLvls.map((x) => toLvl(x)).filter(Boolean) : [];
      const entry = {
        id: norm(m.id || slug),
        slug,
        label: label || slug,
        subtitle: norm(m.subtitle || ""),
        disabled: Boolean(m.disabled),
        selected: Boolean(m.selected),
        thinkingLevels: levels,
        defaultThinking: toLvl(m.defaultThinking || m.default_thinking || "") || levels[0] || "",
      };
      bySlug[slug] = entry;
      models.push(entry);
    }
    const snap = {
      accountSlot: slot,
      triggerLabel: norm(rawInput.triggerLabel || opts.triggerLabel || ""),
      models,
      bySlug,
      standaloneThinkingLevels: Array.isArray(rawInput.standaloneThinkingLevels) ? rawInput.standaloneThinkingLevels.slice() : [],
      scrapedAtMs: Number.isFinite(Number(rawInput.scrapedAtMs)) ? Number(rawInput.scrapedAtMs) : Date.now(),
    };
    rt.modelCatalogBySlot = rt.modelCatalogBySlot || {};
    rt.modelCatalogBySlot[String(slot)] = snap;
    return snap;
  };
  return rt;
}

/** Installs MAIN-world catalog drift comparator stage against expected_catalog. */
function _installCatalogDiffStage(rt) {
  if (!rt || typeof rt !== "object") return rt;
  const norm = rt._catNormText || ((s) => String(s || "").replace(/\s+/g, " ").trim());
  const toSlug = rt.slugifyModelLabel || ((l, id) => norm(id || l).toLowerCase().replace(/^gemini[\s_-]+/i, "").replace(/[^a-z0-9]+/g, "-") || "unknown-model");
  const toLvl = rt.normalizeThinkingLevel || ((t) => norm(t).toUpperCase());
  const defaultReviewFiles = ["config/model_tiers.json", "AGENTS.md", "config/prompts/profiles/gemini_web.md", "config/prompts/sprint_plan.md"];
  rt.diffCatalogAgainstExpected = (discoveredSnapshot, expectedCatalog, opts = {}) => {
    const snap = discoveredSnapshot?.bySlug ? discoveredSnapshot : rt.buildSlotCatalogSnapshot(discoveredSnapshot || {});
    const rawList = Array.isArray(expectedCatalog) ? expectedCatalog : Array.isArray(expectedCatalog?.models) ? expectedCatalog.models : expectedCatalog?.models && typeof expectedCatalog.models === "object" ? Object.entries(expectedCatalog.models).map(([k, v]) => ({ slug: k, ...(v || {}) })) : [];
    const expMap = {};
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (!item || typeof item !== "object") continue;
      const slug = toSlug(item.label || "", item.slug || item.id || "");
      const lvls = item.thinking_levels || item.thinkingLevels;
      expMap[slug] = { slug, label: norm(item.label || slug), disabled: Boolean(item.disabled), thinkingLevels: Array.isArray(lvls) ? lvls.map((x) => toLvl(x)).filter(Boolean) : [] };
    }
    const items = [];
    for (const slug of Object.keys(snap.bySlug)) {
      const live = snap.bySlug[slug];
      const exp = expMap[slug];
      if (!exp) { items.push({ kind: "new_model", slug, label: live.label, detail: `New live model '${live.label}' (${slug}) not in expected_catalog.` }); continue; }
      if (exp.label && live.label && exp.label.toLowerCase() !== live.label.toLowerCase()) items.push({ kind: "renamed_label", slug, expectedLabel: exp.label, liveLabel: live.label, detail: `Model '${slug}' label changed from '${exp.label}' to '${live.label}'.` });
      if (live.disabled && !exp.disabled) items.push({ kind: "disabled_model", slug, label: live.label, detail: `Expected model '${live.label}' (${slug}) is disabled in live UI.` });
      for (const lvl of live.thinkingLevels) if (exp.thinkingLevels.length > 0 && !exp.thinkingLevels.includes(lvl)) items.push({ kind: "new_thinking_level", slug, level: lvl, detail: `Model '${live.label}' exposes new thinking level '${lvl}'.` });
      for (const lvl of exp.thinkingLevels) if (live.thinkingLevels.length > 0 && !live.thinkingLevels.includes(lvl)) items.push({ kind: "disabled_tier", slug, level: lvl, detail: `Expected thinking level '${lvl}' missing/disabled on '${live.label}'.` });
    }
    for (const slug of Object.keys(expMap)) {
      if (!snap.bySlug[slug] && !expMap[slug].disabled) items.push({ kind: "missing_model", slug, label: expMap[slug].label, detail: `Expected model '${expMap[slug].label}' (${slug}) absent from live picker.` });
    }
    const reviewFiles = Array.isArray(opts.reviewFiles) && opts.reviewFiles.length > 0 ? opts.reviewFiles.slice() : defaultReviewFiles.slice();
    return { hasDrift: items.length > 0, severity: items.length > 0 ? "warn" : "none", driftCount: items.length, accountSlot: snap.accountSlot, items, reviewFiles };
  };
  return rt;
}

/** Installs MAIN-world closest-live-option fallback stage for disabled models or gears. */
function _installCatalogFallbackStage(rt) {
  if (!rt || typeof rt !== "object") return rt;
  const toSlug = rt.slugifyModelLabel || ((l, id) => String(id || l || "").trim().toLowerCase().replace(/^gemini[\s_-]+/i, "").replace(/[^a-z0-9]+/g, "-") || "unknown-model");
  const toLvl = rt.normalizeThinkingLevel || ((t) => String(t || "").trim().toUpperCase());
  rt.resolveClosestLiveOption = (discoveredSnapshot, desired = {}) => {
    const snap = discoveredSnapshot?.bySlug ? discoveredSnapshot : rt.buildSlotCatalogSnapshot(discoveredSnapshot || {});
    const enabled = snap.models.filter((m) => !m.disabled);
    const pool = enabled.length > 0 ? enabled : snap.models;
    if (pool.length === 0) {
      return { found: false, model: null, gear: toLvl(desired.gear || "MED") || "MED", fallbackUsed: true };
    }
    const wantSlug = toSlug(desired.label || "", desired.model || desired.slug || "");
    const exact = pool.find((m) => m.slug === wantSlug || m.slug.endsWith("-" + wantSlug));
    const chosen = exact || pool.find((m) => m.selected) || pool[0];
    const wantGear = toLvl(desired.gear || "MED") || "MED";
    const gearOrder = ["XHIGH", "HIGH", "MED", "LOW", "NONE"];
    let chosenGear = wantGear;
    let gearFallback = false;
    if (chosen.thinkingLevels.length > 0 && !chosen.thinkingLevels.includes(wantGear)) {
      gearFallback = true;
      const startIdx = Math.max(0, gearOrder.indexOf(wantGear));
      chosenGear =
        gearOrder.slice(startIdx).find((g) => chosen.thinkingLevels.includes(g)) ||
        gearOrder.slice(0, startIdx).reverse().find((g) => chosen.thinkingLevels.includes(g)) ||
        chosen.defaultThinking ||
        chosen.thinkingLevels[0];
    }
    return { found: true, model: chosen, gear: chosenGear, fallbackUsed: !exact || gearFallback };
  };
  return rt;
}

const _CATALOG_SCRAPER_STAGES = [
  _installCatalogCoreStage,
  _installCatalogScrapeStage,
  _installCatalogSnapshotStage,
  _installCatalogDiffStage,
  _installCatalogFallbackStage,
];

const _LOCAL_CATALOG_SCRAPER = _CATALOG_SCRAPER_STAGES.reduce((acc, fn) => fn(acc), {});

/** Scrapes live Gemini model/thinking pickers, caches per /u/{N} slot, and detects catalog drift. */
export class GeminiModelCatalogScraper {
  /** Returns the scraper schema version string. */
  static get VERSION() {
    return "1.0.0";
  }

  /** Extracts the non-negative integer /u/{N} account slot from a URL, path, or integer. */
  static normalizeSlotKey(urlOrSlot = "") {
    return _LOCAL_CATALOG_SCRAPER.normalizeCatalogSlotKey(urlOrSlot);
  }

  /** Normalizes a Gemini model label or identifier into a canonical lowercase slug. */
  static slugifyModelLabel(rawLabel = "", rawId = "") {
    return _LOCAL_CATALOG_SCRAPER.slugifyModelLabel(rawLabel, rawId);
  }

  /** Normalizes a thinking-level label into XHIGH, HIGH, MED, LOW, or NONE. */
  static normalizeThinkingLevel(rawText = "") {
    return _LOCAL_CATALOG_SCRAPER.normalizeThinkingLevel(rawText);
  }

  /** Scrapes live bard-mode-switcher and CDK overlay items and thinking levels from doc. */
  static scrapeCatalogFromDoc(doc = globalThis.document, opts = {}) {
    return _LOCAL_CATALOG_SCRAPER.scrapeModelCatalogFromDoc(doc, opts);
  }

  /** Normalizes and caches a discovered model catalog snapshot keyed by /u/{N} slot. */
  static buildSlotCatalogSnapshot(rawInput = {}, opts = {}) {
    return _LOCAL_CATALOG_SCRAPER.buildSlotCatalogSnapshot(rawInput, opts);
  }

  /** Compares a discovered live catalog snapshot against expected_catalog for drift. */
  static diffCatalogAgainstExpected(discoveredSnapshot, expectedCatalog, opts = {}) {
    return _LOCAL_CATALOG_SCRAPER.diffCatalogAgainstExpected(discoveredSnapshot, expectedCatalog, opts);
  }

  /** Resolves the closest verified live model and thinking level when exact match is unavailable. */
  static resolveClosestLiveOption(discoveredSnapshot, desired = {}) {
    return _LOCAL_CATALOG_SCRAPER.resolveClosestLiveOption(discoveredSnapshot, desired);
  }

  /** Returns the primary MAIN-world catalog-scraper stage function with zero ES6 closures. */
  static getMainWorldBootstrap() {
    return _installCatalogScrapeStage;
  }

  /** Returns the ordered array of native MAIN-world bootstrap functions with zero closures. */
  static getMainWorldBootstraps() {
    return _CATALOG_SCRAPER_STAGES.slice();
  }

  /** Installs all model catalog scraper stages onto targetRt or window in current context. */
  static installInCurrentContext(targetRt = null) {
    const rt =
      targetRt ||
      (typeof globalThis.window !== "undefined" && globalThis.window
        ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {})
        : {});
    for (const stageFn of _CATALOG_SCRAPER_STAGES) {
      stageFn(rt);
    }
    return rt.modelCatalogScraperVersion;
  }
}
