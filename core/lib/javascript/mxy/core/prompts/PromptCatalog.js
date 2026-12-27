const SNIPPET_MACRO_RE = /\{\{SNIPPET:([A-Za-z0-9_.-]+)\}\}/g;
const TEMPLATE_VAR_RE = /\{\{([A-Za-z0-9_]+)\}\}/g;
const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE_RE = /^(`{3,}|~{3,})/;
const SAFE_STEM_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const TICKS_3 = "\x60".repeat(3);
const TICKS_4 = "\x60".repeat(4);
const TICKS_5 = "\x60".repeat(5);

const BUILTIN_VARS = Object.freeze({
  THREE_TICKS: TICKS_3,
  FOUR_TICKS: TICKS_4,
  FIVE_TICKS: TICKS_5,
});

let _cachedCatalog = null;
let _preloadPromise = null;

function _normalizeLf(text = "") {
  return String(text ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function _getNodeBuiltin(moduleName) {
  const proc = globalThis.process;
  if (!proc || typeof proc.getBuiltinModule !== "function") {
    return null;
  }
  try {
    return proc.getBuiltinModule(moduleName) || null;
  } catch (_) {
    return null;
  }
}

function _isIgnoredPromptFilename(name = "") {
  const s = String(name || "");
  return (
    !s.endsWith(".md") ||
    s.startsWith(".") ||
    s.startsWith("#") ||
    s.endsWith("~") ||
    s.endsWith(".bak") ||
    s.endsWith(".tmp") ||
    s.endsWith(".orig")
  );
}

function _expandRawSnippets(rawText, snippetsMap, strict = false, depth = 5) {
  const maxDepth = Math.max(1, Number(depth) || 5);
  const visit = (txt, stack) =>
    String(txt ?? "").replace(SNIPPET_MACRO_RE, (full, rawName) => {
      const stem = String(rawName || "").trim().replace(/\.md$/i, "");
      if (!stem || !Object.prototype.hasOwnProperty.call(snippetsMap, stem)) {
        if (strict) throw new Error(`Unknown prompt snippet: '${stem}'`);
        return full;
      }
      if (stack.includes(stem)) {
        if (strict) {
          throw new Error(
            `Circular prompt snippet: ${[...stack, stem].join(" -> ")}`
          );
        }
        return full;
      }
      if (stack.length >= maxDepth) {
        if (strict) throw new Error(`Snippet depth exceeded: '${stem}'`);
        return full;
      }
      return visit(snippetsMap[stem], [...stack, stem]);
    });
  return visit(_normalizeLf(rawText), []);
}

function _compileFallbackFromPromptsDir(fsMod, pathMod, promptsDir) {
  const readDirMd = (dirPath) => {
    if (!fsMod.existsSync(dirPath)) return [];
    return fsMod
      .readdirSync(dirPath, { withFileTypes: true })
      .filter((d) => d.isFile() && !_isIgnoredPromptFilename(d.name))
      .map((d) => d.name)
      .sort();
  };
  const snippetsDir = pathMod.join(promptsDir, "snippets");
  const profilesDir = pathMod.join(promptsDir, "profiles");
  const rawSnippets = {};
  for (const fname of readDirMd(snippetsDir)) {
    const stem = fname.replace(/\.md$/i, "");
    rawSnippets[stem] = _normalizeLf(
      fsMod.readFileSync(pathMod.join(snippetsDir, fname), "utf8")
    );
  }
  const buildBucket = (dirPath) => {
    const out = {};
    for (const fname of readDirMd(dirPath)) {
      const stem = fname.replace(/\.md$/i, "");
      const raw = _normalizeLf(
        fsMod.readFileSync(pathMod.join(dirPath, fname), "utf8")
      );
      out[stem] = { content: _expandRawSnippets(raw, rawSnippets, false) };
    }
    return out;
  };
  return {
    schema_version: 1,
    prompts: buildBucket(promptsDir),
    profiles: buildBucket(profilesDir),
    snippets: buildBucket(snippetsDir),
  };
}

function _discoverNodeCatalogSync() {
  const fsMod = _getNodeBuiltin("node:fs");
  const pathMod = _getNodeBuiltin("node:path");
  const urlMod = _getNodeBuiltin("node:url");
  if (!fsMod || !pathMod || !urlMod || !import.meta?.url) return null;

  let curDir = pathMod.dirname(urlMod.fileURLToPath(import.meta.url));
  const candidateCatalogs = [];
  let projectsRoot = null;
  for (let i = 0; i < 8; i += 1) {
    candidateCatalogs.push(pathMod.join(curDir, "data", "prompts_catalog.json"));
    if (fsMod.existsSync(pathMod.join(curDir, "config", "prompts"))) {
      projectsRoot = curDir;
      break;
    }
    const parent = pathMod.dirname(curDir);
    if (parent === curDir) break;
    curDir = parent;
  }
  if (projectsRoot) {
    for (const sibling of ["chatx", "audio"]) {
      candidateCatalogs.push(
        pathMod.join(projectsRoot, sibling, "data", "prompts_catalog.json")
      );
    }
  }
  for (const cand of candidateCatalogs) {
    if (fsMod.existsSync(cand)) {
      return JSON.parse(fsMod.readFileSync(cand, "utf8"));
    }
  }
  if (projectsRoot) {
    return _compileFallbackFromPromptsDir(
      fsMod,
      pathMod,
      pathMod.join(projectsRoot, "config", "prompts")
    );
  }
  return null;
}

/** Zero-data reader and hydrator for compiled prompts_catalog.json files. */
export class PromptCatalog {
  static DEFAULT_REL_URL = "data/prompts_catalog.json";

  /** Normalizes a prompt or snippet path/filename into a validated stem. */
  static normalizeStem(nameOrStem = "") {
    const raw = String(nameOrStem || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\.\//, "");
    if (!raw || raw.startsWith("/") || raw.startsWith("~")) {
      throw new Error(`INVALID_PROMPT_TEMPLATE: '${nameOrStem}'`);
    }
    const parts = raw.split("/");
    if (parts.some((seg) => !seg || seg === "." || seg === "..")) {
      throw new Error(`INVALID_PROMPT_TEMPLATE: '${nameOrStem}'`);
    }
    const clean = parts[parts.length - 1].replace(/\.md$/i, "");
    if (!clean || clean.includes("..") || !SAFE_STEM_RE.test(clean)) {
      throw new Error(`INVALID_PROMPT_TEMPLATE: '${nameOrStem}'`);
    }
    return clean;
  }

  /** Clears the in-memory prompt catalog cache and pending preload promise. */
  static resetCache() {
    _cachedCatalog = null;
    _preloadPromise = null;
  }

  /** Installs a parsed prompt catalog object into the in-memory cache. */
  static setCatalog(catalogObj) {
    if (!catalogObj || typeof catalogObj !== "object") {
      throw new Error("PromptCatalog.setCatalog requires a catalog object.");
    }
    _cachedCatalog = {
      schema_version: Number(catalogObj.schema_version) || 1,
      catalog_sha12: String(catalogObj.catalog_sha12 || ""),
      prompts: { ...(catalogObj.prompts || {}) },
      profiles: { ...(catalogObj.profiles || {}) },
      snippets: { ...(catalogObj.snippets || {}) },
    };
    return _cachedCatalog;
  }

  /** Loads and caches a prompts_catalog.json file synchronously in Node. */
  static loadFromFile(filePath) {
    const fsMod = _getNodeBuiltin("node:fs");
    if (!fsMod) {
      throw new Error("Synchronous file loading requires Node.js runtime.");
    }
    const parsed = JSON.parse(fsMod.readFileSync(String(filePath), "utf8"));
    return PromptCatalog.setCatalog(parsed);
  }

  /** Preloads data/prompts_catalog.json asynchronously in MV3 or browser. */
  static async preload(opts = {}) {
    if (_cachedCatalog && !opts.force) return _cachedCatalog;
    if (_preloadPromise && !opts.force) return _preloadPromise;

    const runLoad = async () => {
      const chromeApi = opts.chromeApi ?? globalThis.chrome;
      const fetchFn = opts.fetchFn ?? globalThis.fetch;
      const relUrl = String(opts.relUrl || PromptCatalog.DEFAULT_REL_URL);
      const resolvedUrl =
        opts.url ||
        (chromeApi?.runtime?.getURL ? chromeApi.runtime.getURL(relUrl) : relUrl);

      if (typeof fetchFn === "function" && (opts.url || chromeApi?.runtime?.getURL || opts.fetchFn)) {
        const resp = await Reflect.apply(fetchFn, globalThis, [resolvedUrl]);
        if (!resp || !resp.ok) {
          throw new Error(
            `Failed to load prompt catalog (${resp ? resp.status : "no_resp"}): ${resolvedUrl}`
          );
        }
        const json = await resp.json();
        return PromptCatalog.setCatalog(json);
      }
      const nodeCat = _discoverNodeCatalogSync();
      if (nodeCat) return PromptCatalog.setCatalog(nodeCat);
      throw new Error("Unable to preload PromptCatalog in current environment.");
    };

    _preloadPromise = runLoad().finally(() => {
      _preloadPromise = null;
    });
    return _preloadPromise;
  }

  /** Returns the active prompt catalog, lazily discovering it in Node tests. */
  static getCatalog(opts = {}) {
    if (opts.catalog && typeof opts.catalog === "object") {
      return opts.catalog;
    }
    if (_cachedCatalog) return _cachedCatalog;
    const discovered = _discoverNodeCatalogSync();
    if (discovered) return PromptCatalog.setCatalog(discovered);
    throw new Error(
      "PromptCatalog is cold; call await PromptCatalog.preload() at MV3 startup."
    );
  }

  /** Extracts trimmed Markdown beneath an ATX heading outside code fences. */
  static extractSection(markdownText = "", sectionTitle = "", strict = true) {
    const want = String(sectionTitle || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
    if (!want) {
      if (strict) throw new Error("Empty sectionTitle requested.");
      return "";
    }
    const lines = _normalizeLf(markdownText).split("\n");
    let fence = "";
    let capturing = false;
    let level = 0;
    const out = [];

    for (const line of lines) {
      const trimmedLeft = line.trimStart();
      const fMatch = FENCE_RE.exec(trimmedLeft);
      if (fMatch) {
        const tok = fMatch[1];
        if (!fence) fence = tok;
        else if (trimmedLeft.startsWith(fence[0].repeat(fence.length))) fence = "";
      }
      if (!fence) {
        const hMatch = HEADING_RE.exec(line);
        if (hMatch) {
          const curLvl = hMatch[1].length;
          const hdr = hMatch[2].trim().toLowerCase().replace(/\s+/g, " ");
          if (capturing && curLvl <= level) break;
          if (!capturing && (hdr === want || hdr.endsWith(`- ${want}`))) {
            capturing = true;
            level = curLvl;
            continue;
          }
        }
      }
      if (capturing) out.push(line);
    }
    if (!capturing) {
      if (strict) throw new Error(`Prompt section not found: '${sectionTitle}'`);
      return "";
    }
    return out.join("\n").trim();
  }

  /** Substitutes {{VAR}} placeholders in a single simultaneous pass. */
  static hydrateVars(templateText = "", vars = {}, opts = {}) {
    const merged = { ...BUILTIN_VARS, ...(vars || {}) };
    return _normalizeLf(templateText).replace(TEMPLATE_VAR_RE, (full, key) => {
      if (Object.prototype.hasOwnProperty.call(merged, key) && merged[key] !== undefined) {
        return String(merged[key] ?? "");
      }
      if (opts.strict) {
        throw new Error(`Unresolved prompt placeholder: '{{${key}}}'`);
      }
      return full;
    });
  }

  /** Looks up a compiled entry object from prompts, profiles, or snippets. */
  static getEntry(stemOrKey, bucket = "prompts", opts = {}) {
    const rawKey = String(stemOrKey || "");
    const hashIdx = rawKey.indexOf("#");
    const stemPart = hashIdx >= 0 ? rawKey.slice(0, hashIdx) : rawKey;
    const stem = PromptCatalog.normalizeStem(stemPart);
    const cat = PromptCatalog.getCatalog(opts);
    const map = cat?.[bucket] || {};
    const entry = map[stem];
    if (!entry) {
      if (opts.strict === false) return null;
      throw new Error(`Missing ${bucket} template in catalog: '${stem}'`);
    }
    return typeof entry === "string" ? { content: entry } : entry;
  }

  /** Returns expanded template text (supporting 'stem#Section' selectors). */
  static getTemplate(stemOrKey, opts = {}) {
    const rawKey = String(stemOrKey || "");
    const hashIdx = rawKey.indexOf("#");
    const section = hashIdx >= 0 ? rawKey.slice(hashIdx + 1).trim() : "";
    const bucket = opts.bucket || "prompts";
    const entry = PromptCatalog.getEntry(rawKey, bucket, opts);
    if (!entry) return "";
    const content = _normalizeLf(entry.content || "");
    if (!section) return content;
    return PromptCatalog.extractSection(content, section, opts.strict !== false);
  }

  /** Renders a template or 'stem#Section' slice with single-pass variables. */
  static render(stemOrKey, vars = {}, opts = {}) {
    const customMap = opts.customTemplates;
    const rawKey = String(stemOrKey || "");
    const hashIdx = rawKey.indexOf("#");
    const basePart = hashIdx >= 0 ? rawKey.slice(0, hashIdx) : rawKey;
    const section = hashIdx >= 0 ? rawKey.slice(hashIdx + 1).trim() : "";
    const stem = PromptCatalog.normalizeStem(basePart);

    if (customMap && typeof customMap === "object") {
      const hit = customMap[rawKey] ?? customMap[stem];
      if (hit !== undefined && hit !== null) {
        const rawStr = typeof hit === "string" ? hit : String(hit.content ?? "");
        const sliced = section
          ? PromptCatalog.extractSection(rawStr, section, opts.strict !== false)
          : rawStr;
        return PromptCatalog.hydrateVars(sliced, vars, opts);
      }
    }
    const tpl = PromptCatalog.getTemplate(rawKey, opts);
    return PromptCatalog.hydrateVars(tpl, vars, opts);
  }

  /** Renders an explicit ATX section inside stem with single-pass variables. */
  static renderSection(stem, sectionTitle, vars = {}, opts = {}) {
    return PromptCatalog.render(`${stem}#${sectionTitle}`, vars, opts);
  }
}
