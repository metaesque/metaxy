import { SprintUpdateNormalizer } from "./SprintUpdateNormalizer.js";

const END = String.fromCharCode(36);
const SPRINT_ID_RE = new RegExp("^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}" + END);
const BATCH_ID_RE = new RegExp("^[A-Za-z0-9][A-Za-z0-9_.-]{0,23}" + END);
const PROJECT_SLUG_RE = new RegExp("^[A-Za-z0-9][A-Za-z0-9_-]{0,47}" + END);

const POST_BATCH_HOOK_RE = new RegExp("^[a-z][a-z0-9_]{1,31}" + END);
const INT_STR_RE = new RegExp("^-?\\d+" + END);
const FENCE_WRAP_RE = new RegExp("^`{3,}[a-z0-9_-]*\\n([\\s\\S]*?)\\n`{3,}" + END, "i");

const FORBIDDEN_SEGMENTS = new Set([".git", "__pycache__", ".venv", "venv", "env", "node_modules"]);
const FORBIDDEN_SUFFIXES = [".bak", ".done", ".quarantined", ".tmp"];
const ROOT_ALLOWED_FILES = new Set([
  "AGENTS.md", "project_state.json", "Makefile", ".Makefile.inherit",
  ".gitignore", "WORKSPACE_INTERFACE.md", "WORKSPACE_INVENTORY.md",
]);

/** Validates workspace paths, BatchSpecs, Stage-0 seeds, [SPRINT] manifests, and [SPRINT_UPDATE] payloads. */
export class SprintManifestValidator {
  static VALID_GEARS = Object.freeze(["XHIGH", "HIGH", "MED", "LOW"]);
  static VALID_TIERS = Object.freeze(["frontier", "standard", "mechanical", "fast"]);
  static VALID_SPRINT_KINDS = Object.freeze(["impl", "design", "corpus", "audit"]);
  static DEFAULT_SPRINT_KIND = "impl";
  static POST_BATCH_HOOK_RE = POST_BATCH_HOOK_RE;
  static VALID_AUTONOMY_MODES = Object.freeze(["yolo", "manual"]);
  static VALID_UPDATE_OPS = Object.freeze([
    "split_current", "insert_next", "append", "replace_remaining", "append_manual_actions",
  ]);
  static DEFAULT_MAX_DISCOVERY_TURNS = 1;
  static MIN_DISCOVERY_TURNS = 0;
  static MAX_DISCOVERY_TURNS = 3;
  static MAX_MANIFEST_BATCHES = 32;
  static MAX_RUNTIME_BATCHES = 64;

  static MAX_EXPECTED_FILES = 6;
  static MAX_EXPECTED_FILES_WITH_CONFIG = 8;
  static MAX_AUTO_SPLIT_FILES = 12;
  static CONFIG_DOC_BONUS_MIN = 3;
  static CONFIG_DOC_EXTS = Object.freeze([".json", ".md", ".markdown"]);

  static MAX_SPRINT_ID_LEN = 16;
  static LEGACY_MAX_SPRINT_ID_LEN = 80;
  static BLUEPRINT_SPRINT_ID_RE = new RegExp("^[A-Za-z0-9][A-Za-z0-9_.-]{0,15}" + END);
  static LEGACY_SPRINT_ID_RE = SPRINT_ID_RE;

  static MAX_SPRINT_PACK_NAME_CHARS = 14;
  static CODE_ARTIFACT_EXTS = Object.freeze([
    ".py", ".pyi", ".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx",
    ".sh", ".bash", ".zsh", ".el", ".html", ".htm", ".css", ".scss",
    ".wasm", ".c", ".h", ".cpp", ".rs", ".go",
  ]);

  /** Checks rawSprintId against 16-char Blueprint or 80-char legacy cap. */
  static isValidSprintId(rawSprintId, opts = {}) {
    if (typeof rawSprintId !== "string" || !rawSprintId.trim()) return false;
    const useLegacy = Boolean(opts?.allowLegacy || opts?.allowLegacySprintId);
    const re = useLegacy ? SprintManifestValidator.LEGACY_SPRINT_ID_RE : SprintManifestValidator.BLUEPRINT_SPRINT_ID_RE;
    return re.test(rawSprintId.trim());
  }

  /** Enforces MAX_EXPECTED_FILES (6, or 8 with >= 3 .json/.md/.markdown files) on batch expected_files. */
  static checkExpectedFilesCap(files, contextLabel = "batch") {
    const list = Array.isArray(files) ? files : [];
    const cfgCount = list.filter((f) =>
      SprintManifestValidator.CONFIG_DOC_EXTS.some((ext) => String(f).toLowerCase().endsWith(ext))
    ).length;
    const cap = cfgCount >= SprintManifestValidator.CONFIG_DOC_BONUS_MIN
      ? SprintManifestValidator.MAX_EXPECTED_FILES_WITH_CONFIG
      : SprintManifestValidator.MAX_EXPECTED_FILES;
    if (list.length <= cap) return { ok: true, cap, configCount: cfgCount, error: null };
    return {
      ok: false, cap, configCount: cfgCount,
      error:
        `${contextLabel} 'expected_files' has ${list.length} files, exceeding max ${cap} ` +
        `(limit is ${SprintManifestValidator.MAX_EXPECTED_FILES} files per batch, or up to ` +
        `${SprintManifestValidator.MAX_EXPECTED_FILES_WITH_CONFIG} when >= ` +
        `${SprintManifestValidator.CONFIG_DOC_BONUS_MIN} entries are .json/.md/.markdown config/doc files; ` +
        `found ${cfgCount}). Fix: split into smaller cohesive batches (e.g. B1A and B1B of <= 4-6 ` +
        `expected_files each, pairing each lib class with its 1:1 TestClass) in your Turn-2 [SPRINT] ` +
        `manifest or via [SPRINT_UPDATE] {"op": "split_current", "current_batch": {"id": "B1A", ` +
        `"expected_files": [...]}, "insert_batches": [{"id": "B1B", ...}]}.`,
    };
  }

  /** Strips leading ./ prefixes and trims whitespace from a workspace-relative path string. */
  static normalizeRelPath(rawPath) {
    let clean = String(rawPath ?? "").trim();
    while (clean.startsWith("./")) clean = clean.slice(2).trim();
    return clean;
  }

  /** Returns true when rawPath targets config/probe and must always require manual approval. */
  static isAlwaysGatedPath(rawPath) {
    const clean = SprintManifestValidator.normalizeRelPath(rawPath);
    return clean === "config/probe" || clean.startsWith("config/probe/");
  }

  /** Returns true when rawPath is a safe, contained workspace-relative POSIX file path. */
  static isSafeRelPath(rawPath) {
    if (typeof rawPath !== "string") return false;
    const trimmed = rawPath.trim();
    if (!trimmed || trimmed.includes("\x00") || trimmed.includes("\\") || trimmed.startsWith("/") || trimmed.startsWith("~")) return false;
    const norm = SprintManifestValidator.normalizeRelPath(trimmed);
    if (!norm) return false;
    const lower = norm.toLowerCase();
    if (FORBIDDEN_SUFFIXES.some((sfx) => lower.endsWith(sfx))) return false;
    if (ROOT_ALLOWED_FILES.has(norm)) return true;
    const parts = norm.split("/");
    if (parts.length < 2) return false;
    for (const seg of parts) {
      if (!seg || seg === "." || seg === ".." || FORBIDDEN_SEGMENTS.has(seg)) return false;
    }
    return PROJECT_SLUG_RE.test(parts[0]);
  }

  /** Derives 1:1 s/lib/tests/ Test* mirror path for a lib module, or null. */
  static deriveTestMirrorPath(rawPath) {
    return SprintUpdateNormalizer.deriveTestMirrorPath(rawPath, SprintManifestValidator.isSafeRelPath, SprintManifestValidator.normalizeRelPath);
  }

  /** Normalizes a thinking gear string to XHIGH, HIGH, MED, or LOW, returning null when invalid. */
  static normalizeGear(rawGear, defaultGear = "MED") {
    if (rawGear === undefined || rawGear === null || String(rawGear).trim() === "") return defaultGear;
    if (typeof rawGear !== "string") return null;
    const cleaned = rawGear.trim().replace(/^\[+|\]+$/g, "").trim().toUpperCase();
    if (cleaned === "MEDIUM") return "MED";
    if (cleaned === "EXTRA HIGH" || cleaned === "X-HIGH") return "XHIGH";
    return SprintManifestValidator.VALID_GEARS.includes(cleaned) ? cleaned : null;
  }

  /** Normalizes an autonomy_mode string to yolo or manual, returning null when invalid. */
  static normalizeAutonomyMode(rawMode, defaultMode = "yolo") {
    if (rawMode === undefined || rawMode === null || String(rawMode).trim() === "") return defaultMode;
    if (typeof rawMode !== "string") return null;
    const cleaned = rawMode.trim().toLowerCase();
    return SprintManifestValidator.VALID_AUTONOMY_MODES.includes(cleaned) ? cleaned : null;
  }

  /** Parses and clamps max_discovery_turns into [0, 3], or null if invalid. */
  static normalizeMaxDiscoveryTurns(rawVal, defaultTurns = SprintManifestValidator.DEFAULT_MAX_DISCOVERY_TURNS) {
    if (rawVal === undefined || rawVal === null || (typeof rawVal === "string" && rawVal.trim() === "")) return defaultTurns;
    if (typeof rawVal === "boolean") return null;
    let parsed = null;
    if (typeof rawVal === "number" && Number.isFinite(rawVal) && Number.isInteger(rawVal)) parsed = rawVal;
    else if (typeof rawVal === "string" && INT_STR_RE.test(rawVal.trim())) parsed = parseInt(rawVal.trim(), 10);
    else return null;
    return Math.max(SprintManifestValidator.MIN_DISCOVERY_TURNS, Math.min(SprintManifestValidator.MAX_DISCOVERY_TURNS, parsed));
  }

  /** Normalizes string or object manual action to {title, command, note}. */
  static normalizeManualAction(rawItem) {
    if (typeof rawItem === "string") return rawItem.trim() ? { title: rawItem.trim(), command: "", note: "" } : null;
    if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) return null;
    const rawTitle = rawItem.title ?? rawItem.label ?? rawItem.description ?? rawItem.action;
    const rawCommand = rawItem.command ?? rawItem.cmd ?? rawItem.copy_text;
    const rawNote = rawItem.note ?? rawItem.reason ?? rawItem.details;
    if ((rawTitle != null && typeof rawTitle !== "string") || (rawCommand != null && typeof rawCommand !== "string") || (rawNote != null && typeof rawNote !== "string")) {
      return null;
    }
    const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
    return title ? { title, command: typeof rawCommand === "string" ? rawCommand.trim() : "", note: typeof rawNote === "string" ? rawNote.trim() : "" } : null;
  }

  /** Merges and case-insensitively deduplicates existing and incoming manual action lists. */
  static mergeManualActions(existingActions = [], incomingActions = []) {
    const merged = [], seenKeys = new Set();
    for (const candidate of [...(existingActions || []), ...(incomingActions || [])]) {
      const norm = SprintManifestValidator.normalizeManualAction(candidate);
      if (!norm) continue;
      const dedupeKey = `${norm.title.toLowerCase()}||${norm.command.toLowerCase()}`;
      if (!seenKeys.has(dedupeKey)) { seenKeys.add(dedupeKey); merged.push(norm); }
    }
    return merged;
  }

  /** Validates and normalizes a BatchSpec including the 6/8-file batch cap. */
  static validateBatchSpec(rawBatch, indexLabel = "batch", opts = {}) {
    if (!rawBatch || typeof rawBatch !== "object" || Array.isArray(rawBatch)) return { ok: false, batch: null, error: `${indexLabel} must be a JSON object.` };
    const id = typeof rawBatch.id === "string" ? rawBatch.id.trim() : "";
    if (!id || !BATCH_ID_RE.test(id)) return { ok: false, batch: null, error: `${indexLabel} 'id' must match [A-Za-z0-9_.-]{1,24} (got ${JSON.stringify(rawBatch.id)}).` };
    const lbl = `${indexLabel} (${id})`;
    const nameRes = SprintManifestValidator._resolveDisplayName(rawBatch, lbl);
    if (!nameRes.ok) return { ok: false, batch: null, error: nameRes.error };
    const gear = SprintManifestValidator.normalizeGear(rawBatch.gear, "MED");
    if (!gear) return { ok: false, batch: null, error: `${lbl} has invalid 'gear' ${JSON.stringify(rawBatch.gear)}; expected XHIGH, HIGH, MED, or LOW.` };
    const routeRes = SprintManifestValidator._enrichModelRouting(rawBatch, lbl);
    if (!routeRes.ok) return { ok: false, batch: null, error: routeRes.error };
    const filesRes = SprintManifestValidator._validatePathList(rawBatch.expected_files, lbl, "expected_files", false);
    if (!filesRes.ok) return { ok: false, batch: null, error: filesRes.error };
    const capRes = SprintManifestValidator.checkExpectedFilesCap(filesRes.files, lbl);
    if (!capRes.ok) {
      const autoCap = Number(opts?._allowOversizedUpTo) || 0;
      if (autoCap <= 0) return { ok: false, batch: null, error: capRes.error };
      if (filesRes.files.length > autoCap) {
        return {
          ok: false, batch: null,
          error: `${lbl} 'expected_files' has ${filesRes.files.length} files, exceeding max ${autoCap} for 0-token auto-split.`,
        };
      }
    }
    const inRes = SprintManifestValidator._validateBatchInputFiles(rawBatch, lbl);
    if (!inRes.ok) return { ok: false, batch: null, error: inRes.error };
    if (rawBatch.run_tests != null && typeof rawBatch.run_tests !== "boolean") return { ok: false, batch: null, error: `${lbl} 'run_tests' must be a boolean.` };
    const defaultRunTests = typeof opts?.defaultRunTests === "boolean" ? opts.defaultRunTests : true;
    const runTests = rawBatch.run_tests == null ? defaultRunTests : rawBatch.run_tests;
    const hookRes = SprintManifestValidator._normalizePostBatchHook(rawBatch.post_batch_hook, lbl);
    if (!hookRes.ok) return { ok: false, batch: null, error: hookRes.error };
    const effHook = hookRes.hook || (typeof opts?.defaultPostBatchHook === "string" && opts.defaultPostBatchHook ? opts.defaultPostBatchHook : null);
    const prompt = typeof rawBatch.prompt === "string" ? rawBatch.prompt.trim() : "";
    if (!prompt) return { ok: false, batch: null, error: `${lbl} must include a non-empty 'prompt'.` };
    return {
      ok: true, error: null,
      batch: {
        id, title: nameRes.displayName, ...(nameRes.hasExplicitName ? { name: nameRes.displayName } : {}),
        gear, ...routeRes.fields, expected_files: filesRes.files,
        ...(inRes.files.length > 0 ? { input_files: inRes.files } : {}),
        run_tests: runTests, ...(effHook ? { post_batch_hook: effHook } : {}), prompt,
      },
    };
  }

  /** Validates and normalizes a Stage-0 batchless [SPRINT] seed manifest. */
  static validateSeedManifest(rawInput, opts = {}) {
    const parsedRes = SprintManifestValidator._parseInputObject(rawInput, "[SPRINT] seed");
    if (!parsedRes.ok) return { ok: false, seed: null, error: parsedRes.error };
    const obj = parsedRes.obj;
    if (obj.batches != null && (!Array.isArray(obj.batches) || obj.batches.length > 0)) {
      return { ok: false, seed: null, error: "[SPRINT] seed must omit 'batches' or provide an empty 'batches' array." };
    }
    const headRes = SprintManifestValidator._validateManifestHeader(obj, "[SPRINT] seed", { ...(opts && typeof opts === "object" ? opts : {}), isBatchManifest: false });
    if (!headRes.ok) return { ok: false, seed: null, error: headRes.error };
    const rawObjective = obj.prompt ?? obj.objective ?? obj.goal ?? obj.task_description;
    const prompt = typeof rawObjective === "string" ? rawObjective.trim() : "";
    if (!prompt) return { ok: false, seed: null, error: "[SPRINT] seed must include a non-empty 'prompt' (or 'objective' / 'goal' / 'task_description')." };
    const gear = SprintManifestValidator.normalizeGear(obj.gear, "HIGH");
    if (!gear) return { ok: false, seed: null, error: `[SPRINT] seed has invalid 'gear' ${JSON.stringify(obj.gear)}; expected XHIGH, HIGH, MED, or LOW.` };
    const rawAutonomy = SprintManifestValidator.normalizeAutonomyMode(obj.autonomy_mode, "yolo");
    if (!rawAutonomy) return { ok: false, seed: null, error: `[SPRINT] seed has invalid 'autonomy_mode' ${JSON.stringify(obj.autonomy_mode)}; expected 'yolo' or 'manual'.` };
    return { ok: true, error: null, seed: { ...headRes.header, gear, autonomy_mode: headRes.header.kind === "design" ? "manual" : rawAutonomy, prompt } };
  }

  /** Validates a Turn-2 [SPRINT] Blueprint enforcing <= 16-char sprint_id. */
  static validateBlueprintManifest(rawInput, opts = {}) {
    return SprintManifestValidator.validateManifest(rawInput, { ...(opts && typeof opts === "object" ? opts : {}), strictSprintId: true });
  }

  /** Validates and normalizes a Turn-0 locked [SPRINT] manifest (<= 16-char sprint_id, 1..32 batches). */
  static validateManifest(rawInput, opts = {}) {
    const parsedRes = SprintManifestValidator._parseInputObject(rawInput, "[SPRINT]");
    if (!parsedRes.ok) return { ok: false, manifest: null, error: parsedRes.error };
    const obj = parsedRes.obj;
    const headRes = SprintManifestValidator._validateManifestHeader(obj, "[SPRINT]", {
      ...(opts && typeof opts === "object" ? opts : {}),
      isBatchManifest: true,
    });
    if (!headRes.ok) return { ok: false, manifest: null, error: headRes.error };
    const rawAutonomy = SprintManifestValidator.normalizeAutonomyMode(obj.autonomy_mode, "yolo");
    if (!rawAutonomy) return { ok: false, manifest: null, error: `[SPRINT] has invalid 'autonomy_mode' ${JSON.stringify(obj.autonomy_mode)}; expected 'yolo' or 'manual'.` };
    const autonomyMode = headRes.header.kind === "design" ? "manual" : rawAutonomy;
    if (!Array.isArray(obj.batches) || obj.batches.length === 0) return { ok: false, manifest: null, error: "[SPRINT] 'batches' must be a non-empty array." };
    if (obj.batches.length > SprintManifestValidator.MAX_MANIFEST_BATCHES) {
      return { ok: false, manifest: null, error: `[SPRINT] 'batches' exceeds maximum of ${SprintManifestValidator.MAX_MANIFEST_BATCHES}.` };
    }
    const batchOpts = {
      defaultRunTests: headRes.header.kind === "corpus" ? false : true,
      defaultPostBatchHook: headRes.header.post_batch_hook || null,
      _allowOversizedUpTo: SprintManifestValidator.MAX_AUTO_SPLIT_FILES,
    };
    const rawBatches = [], seenIdsLower = new Set();
    for (let i = 0; i < obj.batches.length; i++) {
      const bRes = SprintManifestValidator.validateBatchSpec(obj.batches[i], `batches[${i}]`, batchOpts);
      if (!bRes.ok) return { ok: false, manifest: null, error: bRes.error };
      const idLow = bRes.batch.id.toLowerCase();
      if (seenIdsLower.has(idLow)) return { ok: false, manifest: null, error: `[SPRINT] duplicate batch id '${bRes.batch.id}'.` };
      seenIdsLower.add(idLow);
      rawBatches.push(bRes.batch);
    }
    const splitRes = SprintUpdateNormalizer.autoSplitBatches(
      rawBatches,
      SprintManifestValidator._autoSplitOptions()
    );
    if (!splitRes.ok) return { ok: false, manifest: null, error: splitRes.error };
    if (splitRes.batches.length > SprintManifestValidator.MAX_RUNTIME_BATCHES) {
      return {
        ok: false, manifest: null,
        error: `[SPRINT] auto-split 'batches' (${splitRes.batches.length}) exceeds maximum of ${SprintManifestValidator.MAX_RUNTIME_BATCHES}.`,
      };
    }
    return { ok: true, error: null, manifest: { ...headRes.header, autonomy_mode: autonomyMode, batches: splitRes.batches } };
  }

  /** Validates and normalizes a [SPRINT_UPDATE] payload and batch file caps. */
  static validateUpdate(rawInput, opts = {}) {
    const parsedRes = SprintManifestValidator._parseInputObject(rawInput, "[SPRINT_UPDATE]");
    if (!parsedRes.ok) return { ok: false, update: null, error: parsedRes.error };
    const obj = parsedRes.obj;
    const actionsRes = SprintManifestValidator._validateManualActions(obj.append_manual_actions, "[SPRINT_UPDATE]", "append_manual_actions");
    if (!actionsRes.ok) return { ok: false, update: null, error: actionsRes.error };
    const appendManualActions = actionsRes.actions;
    let op = typeof obj.op === "string" ? obj.op.trim().toLowerCase() : "";
    if (!op && appendManualActions.length > 0) op = "append_manual_actions";
    if (!SprintManifestValidator.VALID_UPDATE_OPS.includes(op)) {
      return { ok: false, update: null, error: `[SPRINT_UPDATE] invalid 'op' ${JSON.stringify(obj.op)}; expected split_current, insert_next, append, replace_remaining, or append_manual_actions.` };
    }
    const reason = obj.reason != null ? String(obj.reason).trim() : "";
    if (op === "append_manual_actions") {
      return appendManualActions.length === 0
        ? { ok: false, update: null, error: "[SPRINT_UPDATE] append_manual_actions requires a non-empty 'append_manual_actions' array." }
        : { ok: true, error: null, update: { op, reason, append_manual_actions: appendManualActions } };
    }
    const batchValOpts = {
      ...(opts && typeof opts === "object" ? opts : {}),
      _allowOversizedUpTo: SprintManifestValidator.MAX_AUTO_SPLIT_FILES,
    };
    const extraById = new Map();
    const recordExtra = (idStr, hook, inputs, explicitInputs = false) => {
      const key = String(idStr || "").toLowerCase();
      if (!key) return;
      const prev = extraById.get(key) || { hook: null, inputs: [], explicitInputs: false };
      if (hook) prev.hook = hook;
      if (explicitInputs) prev.explicitInputs = true;
      if (Array.isArray(inputs) && inputs.length > 0) prev.inputs = [...prev.inputs, ...inputs];
      extraById.set(key, prev);
    };
    const valBatch = (raw, lbl) => {
      const res = SprintManifestValidator.validateBatchSpec(raw, lbl, batchValOpts);
      if (res.ok && res.batch) recordExtra(res.batch.id, res.batch.post_batch_hook, res.batch.input_files);
      return res;
    };
    const stampExtras = (list, isCur = false) => {
      for (const b of list || []) {
        const ex = b && extraById.get(String(b.id || "").toLowerCase());
        if (!ex) continue;
        if (ex.hook && !b.post_batch_hook) b.post_batch_hook = ex.hook;
        if (ex.inputs.length > 0 && !b.input_files) {
          const dedup = SprintManifestValidator._validateBatchInputFiles({ input_files: ex.inputs }, b.id);
          if (dedup.ok && dedup.files.length > 0) b.input_files = dedup.files;
        } else if (isCur && ex.explicitInputs && !b.input_files) b.input_files = [];
      }
    };
    const splitOpts = SprintManifestValidator._autoSplitOptions(opts);
    if (op === "split_current") {
      const curRes = SprintManifestValidator._validateCurrentBatchRescope(obj.current_batch, batchValOpts);
      if (!curRes.ok) return { ok: false, update: null, error: curRes.error };
      recordExtra(curRes.patch.id, curRes.patch.post_batch_hook, curRes.patch.input_files, Array.isArray(curRes.patch.input_files));
      const splitRes = SprintUpdateNormalizer.normalizeSplitCurrent(obj, curRes.patch, appendManualActions, reason, valBatch);
      if (!splitRes.ok) return splitRes;
      stampExtras([splitRes.update.current_batch], true);
      stampExtras(splitRes.update.insert_batches || [], false);
      return SprintUpdateNormalizer.autoSplitSplitCurrent(splitRes.update, splitOpts);
    }
    if (!Array.isArray(obj.batches)) return { ok: false, update: null, error: `[SPRINT_UPDATE] ${op} requires a 'batches' array.` };
    if (op !== "replace_remaining" && obj.batches.length === 0) return { ok: false, update: null, error: `[SPRINT_UPDATE] ${op} requires at least 1 batch in 'batches'.` };
    const dedupRes = SprintUpdateNormalizer.dedupeUpdateBatches(obj.batches, valBatch);
    if (!dedupRes.ok) return { ok: false, update: null, error: dedupRes.error };
    stampExtras(dedupRes.batches, false);
    const autoRes = SprintUpdateNormalizer.autoSplitBatches(dedupRes.batches, splitOpts);
    return !autoRes.ok
      ? { ok: false, update: null, error: autoRes.error }
      : { ok: true, error: null, update: { op, reason, batches: autoRes.batches, append_manual_actions: appendManualActions } };
  }

  static _autoSplitOptions(opts = {}) {
    return {
      maxFilesPerBatch: SprintManifestValidator.MAX_EXPECTED_FILES,
      maxAutoSplitFiles: SprintManifestValidator.MAX_AUTO_SPLIT_FILES,
      checkCapFn: (files, lbl) => SprintManifestValidator.checkExpectedFilesCap(files, lbl),
      isSafePathFn: SprintManifestValidator.isSafeRelPath,
      normalizePathFn: SprintManifestValidator.normalizeRelPath,
      defaultRunTests: typeof opts?.defaultRunTests === "boolean" ? opts.defaultRunTests : true,
      defaultPostBatchHook: opts?.defaultPostBatchHook || null,
    };
  }

  static _fnv1aHex4(input = "") {
    const str = String(input || "");
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return (h >>> 0).toString(16).padStart(8, "0").slice(0, 4);
  }

  static _cleanSlugToken(raw, fallback = "sp") {
    const cleaned = String(raw || "").trim().replace(/[^A-Za-z0-9_.-]+/g, "_").replace(/\.{2,}/g, ".").replace(/_+/g, "_").replace(/^[._-]+|[._-]+$/g, "");
    return cleaned || fallback;
  }

  static _formatSprintPackName(sprintId = "sp", batchId = "", opts = {}) {
    const rawCap = Number(opts?.maxChars);
    const maxChars = Number.isFinite(rawCap) && rawCap >= 10
      ? Math.floor(rawCap)
      : SprintManifestValidator.MAX_SPRINT_PACK_NAME_CHARS;
    const stemCap = maxChars - 4;
    const sSlug = SprintManifestValidator._cleanSlugToken(sprintId, "sp");
    const hasBatch = batchId !== undefined && batchId !== null && String(batchId).trim() !== "";
    const suffix = opts?.suffix ? SprintManifestValidator._cleanSlugToken(opts.suffix, "") : "";
    const trimEdge = (s) => String(s || "").replace(/[._-]+$/g, "") || "s";
    if (!hasBatch && !suffix) {
      for (const cand of [`sprint_${sSlug}`, `sp_${sSlug}`, sSlug]) {
        if (cand.length <= stemCap) return `${cand}.txt`;
      }
      const sig = SprintManifestValidator._fnv1aHex4(sSlug);
      return `sp_${trimEdge(sSlug.slice(0, Math.max(1, stemCap - 8)))}_${sig}.txt`;
    }
    const bSlug = hasBatch ? SprintManifestValidator._cleanSlugToken(batchId, "b") : "";
    const candidates = suffix
      ? [bSlug ? `${sSlug}_${bSlug}_${suffix}` : `${sSlug}_${suffix}`]
      : [`sprint_${sSlug}_${bSlug}`, `sp_${sSlug}_${bSlug}`, `${sSlug}_${bSlug}`];
    for (const cand of candidates) {
      if (cand.length <= stemCap) return `${cand}.txt`;
    }
    const sig = SprintManifestValidator._fnv1aHex4(`${sSlug}:${bSlug}:${suffix}`);
    const rem = Math.max(2, stemCap - 5);
    const sBud = Math.max(1, Math.floor((rem - 1) / 2));
    const bBud = Math.max(1, rem - 1 - sBud);
    return `${trimEdge(sSlug.slice(0, sBud))}_${trimEdge((bSlug || suffix || "b").slice(0, bBud))}_${sig}.txt`;
  }

  static _normalizeKind(rawKind, defaultKind = SprintManifestValidator.DEFAULT_SPRINT_KIND) {
    if (rawKind === undefined || rawKind === null || (typeof rawKind === "string" && rawKind.trim() === "")) {
      return defaultKind;
    }
    if (typeof rawKind !== "string") return null;
    const cleaned = rawKind.trim().toLowerCase();
    return SprintManifestValidator.VALID_SPRINT_KINDS.includes(cleaned) ? cleaned : null;
  }

  static _normalizePostBatchHook(rawHook, contextLabel = "[SPRINT]") {
    if (rawHook === undefined || rawHook === null) return { ok: true, hook: null, error: null };
    if (typeof rawHook !== "string") {
      return { ok: false, hook: null, error: `${contextLabel} 'post_batch_hook' must be a string matching [a-z][a-z0-9_]{1,31}.` };
    }
    const cleaned = rawHook.trim();
    return POST_BATCH_HOOK_RE.test(cleaned)
      ? { ok: true, hook: cleaned, error: null }
      : { ok: false, hook: null, error: `${contextLabel} 'post_batch_hook' must match [a-z][a-z0-9_]{1,31} (got ${JSON.stringify(rawHook)}).` };
  }

  static _isDataOnlyArtifactPath(rawPath) {
    if (!SprintManifestValidator.isSafeRelPath(rawPath)) return false;
    const norm = SprintManifestValidator.normalizeRelPath(rawPath);
    const parts = norm.split("/");
    if (parts.length < 3 || parts[0] === "config" || parts[1] !== "data") return false;
    const leaf = parts[parts.length - 1].toLowerCase();
    const dotIdx = leaf.lastIndexOf(".");
    if (dotIdx <= 0 || dotIdx === leaf.length - 1) return false;
    const ext = leaf.slice(dotIdx);
    return !SprintManifestValidator.CODE_ARTIFACT_EXTS.includes(ext);
  }

  static _isDataOnlyManifestOrSeed(spec) {
    if (!spec || typeof spec !== "object" || Array.isArray(spec)) return false;
    if (spec.data_only === true || spec.dataOnly === true) return true;
    if (spec.data_only !== false && spec.dataOnly !== false && spec.kind != null && SprintManifestValidator._normalizeKind(spec.kind, "") === "corpus") {
      return true;
    }
    if (Array.isArray(spec.expected_files) && !Array.isArray(spec.batches)) {
      return spec.expected_files.length > 0 && spec.expected_files.every((p) => SprintManifestValidator._isDataOnlyArtifactPath(p));
    }
    if (!Array.isArray(spec.batches) || spec.batches.length === 0) return false;
    const realBatches = spec.batches.filter((b) => b && !b.synthetic && String(b.id) !== "0");
    if (realBatches.length === 0) return false;
    const allFiles = [];
    for (const b of realBatches) {
      if (!Array.isArray(b.expected_files) || b.expected_files.length === 0) return false;
      for (const f of b.expected_files) allFiles.push(f);
    }
    return allFiles.length > 0 && allFiles.every((p) => SprintManifestValidator._isDataOnlyArtifactPath(p));
  }

  static _resolveDisplayName(obj, contextLabel, requireNonEmpty = true) {
    if (obj.name !== undefined && obj.name !== null && typeof obj.name !== "string") {
      return { ok: false, displayName: "", hasExplicitName: false, error: `${contextLabel} 'name' must be a non-empty string.` };
    }
    if (obj.title !== undefined && obj.title !== null && typeof obj.title !== "string") {
      return { ok: false, displayName: "", hasExplicitName: false, error: `${contextLabel} 'title' must be a non-empty string.` };
    }
    const rawName = typeof obj.name === "string" ? obj.name.trim() : "";
    const rawTitle = typeof obj.title === "string" ? obj.title.trim() : "";
    if (obj.name !== undefined && obj.name !== null && !rawName && !rawTitle) {
      return { ok: false, displayName: "", hasExplicitName: false, error: `${contextLabel} 'name' must be a non-empty string.` };
    }
    const displayName = rawName || rawTitle;
    if (requireNonEmpty && !displayName) {
      return { ok: false, displayName: "", hasExplicitName: false, error: `${contextLabel} 'name' or 'title' must be a non-empty string.` };
    }
    return { ok: true, displayName, hasExplicitName: Boolean(rawName), error: null };
  }

  static _parseInputObject(rawInput, channelLabel) {
    if (rawInput && typeof rawInput === "object" && !Array.isArray(rawInput)) return { ok: true, obj: rawInput, error: null };
    if (typeof rawInput !== "string") return { ok: false, obj: null, error: `${channelLabel} payload must be a JSON object.` };
    let trimmed = rawInput.trim();
    if (!trimmed) return { ok: false, obj: null, error: `Empty ${channelLabel} JSON payload.` };
    const mFence = trimmed.match(FENCE_WRAP_RE);
    if (mFence) trimmed = mFence[1].trim();
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? { ok: true, obj: parsed, error: null }
        : { ok: false, obj: null, error: `${channelLabel} payload must be a JSON object.` };
    } catch (err) {
      return { ok: false, obj: null, error: `Invalid JSON in ${channelLabel}: ${err?.message || String(err)}` };
    }
  }

  static _normalizeTier(rawTier, contextLabel = "[SPRINT]") {
    if (rawTier === undefined || rawTier === null || (typeof rawTier === "string" && rawTier.trim() === "")) {
      return { ok: true, tier: null, error: null };
    }
    if (typeof rawTier !== "string") return { ok: false, tier: null, error: `${contextLabel} 'tier' must be a string.` };
    const cleaned = rawTier.trim().toLowerCase();
    return SprintManifestValidator.VALID_TIERS.includes(cleaned)
      ? { ok: true, tier: cleaned, error: null }
      : { ok: false, tier: null, error: `${contextLabel} invalid 'tier' ${JSON.stringify(rawTier)}; expected frontier, standard, mechanical, or fast.` };
  }

  static _normalizeModel(rawModel, contextLabel = "[SPRINT]") {
    if (rawModel === undefined || rawModel === null || (typeof rawModel === "string" && rawModel.trim() === "")) {
      return { ok: true, model: null, error: null };
    }
    if (typeof rawModel !== "string") {
      return { ok: false, model: null, error: `${contextLabel} 'model' must be a string.` };
    }
    return { ok: true, model: rawModel.trim(), error: null };
  }

  static _enrichModelRouting(rawObj, contextLabel = "[SPRINT]") {
    const tRes = SprintManifestValidator._normalizeTier(rawObj?.tier, contextLabel);
    if (!tRes.ok) return { ok: false, fields: null, error: tRes.error };
    const mRes = SprintManifestValidator._normalizeModel(rawObj?.model, contextLabel);
    if (!mRes.ok) return { ok: false, fields: null, error: mRes.error };
    const fields = {};
    if (tRes.tier) fields.tier = tRes.tier;
    if (mRes.model) fields.model = mRes.model;
    return { ok: true, fields, error: null };
  }

  static _validateManifestHeader(obj, channelLabel, opts = {}) {
    const sprintId = typeof obj.sprint_id === "string" ? obj.sprint_id.trim() : "";
    const strictBlueprint = Boolean(opts?.strictSprintId === true || opts?.newBlueprint === true || opts?.allowLegacySprintId === false || opts?.allowLegacy === false);
    const allowLegacy = !strictBlueprint;
    if (!SprintManifestValidator.isValidSprintId(sprintId, { allowLegacy })) {
      const maxLen = allowLegacy ? SprintManifestValidator.LEGACY_MAX_SPRINT_ID_LEN : SprintManifestValidator.MAX_SPRINT_ID_LEN;
      return {
        ok: false, header: null,
        error: `${channelLabel} 'sprint_id' must be a concise 1..${maxLen}-char slug matching [A-Za-z0-9_.-]{1,${maxLen}} (got ${JSON.stringify(obj.sprint_id)}; e.g. 'P1B' or '3C-R4').`,
      };
    }
    const kind = SprintManifestValidator._normalizeKind(obj.kind, SprintManifestValidator.DEFAULT_SPRINT_KIND);
    if (!kind) {
      return { ok: false, header: null, error: `${channelLabel} 'kind' must be one of 'impl', 'design', 'corpus', or 'audit' (got ${JSON.stringify(obj.kind)}).` };
    }
    const hookRes = SprintManifestValidator._normalizePostBatchHook(obj.post_batch_hook, channelLabel);
    if (!hookRes.ok) return { ok: false, header: null, error: hookRes.error };
    const routeRes = SprintManifestValidator._enrichModelRouting(obj, channelLabel);
    if (!routeRes.ok) return { ok: false, header: null, error: routeRes.error };
    const nameRes = SprintManifestValidator._resolveDisplayName(obj, channelLabel);
    if (!nameRes.ok) return { ok: false, header: null, error: nameRes.error };
    if (obj.data_only !== undefined && obj.data_only !== null && typeof obj.data_only !== "boolean") {
      return { ok: false, header: null, error: `${channelLabel} 'data_only' must be a boolean.` };
    }
    const dataOnly = obj.data_only === undefined || obj.data_only === null ? kind === "corpus" : Boolean(obj.data_only);
    const projRes = SprintManifestValidator._validateTargetProjects(obj.target_projects, channelLabel);
    if (!projRes.ok) return { ok: false, header: null, error: projRes.error };
    const defaultDisc = kind === "corpus" && opts?.isBatchManifest ? 0 : SprintManifestValidator.DEFAULT_MAX_DISCOVERY_TURNS;
    const maxDiscoveryTurns = SprintManifestValidator.normalizeMaxDiscoveryTurns(obj.max_discovery_turns, defaultDisc);
    if (maxDiscoveryTurns === null) return { ok: false, header: null, error: `${channelLabel} 'max_discovery_turns' must be an integer (got ${JSON.stringify(obj.max_discovery_turns)}).` };
    const ctxRes = SprintManifestValidator._validatePathList(obj.context_files, channelLabel, "context_files", true);
    if (!ctxRes.ok) return { ok: false, header: null, error: ctxRes.error };
    const actionsRes = SprintManifestValidator._validateManualActions(obj.manual_actions, channelLabel, "manual_actions");
    if (!actionsRes.ok) return { ok: false, header: null, error: actionsRes.error };
    return {
      ok: true, error: null,
      header: {
        sprint_id: sprintId, name: nameRes.displayName, title: nameRes.displayName, kind, data_only: dataOnly,
        target_projects: projRes.projects, max_discovery_turns: maxDiscoveryTurns, context_files: ctxRes.files,
        manual_actions: actionsRes.actions, ...(hookRes.hook ? { post_batch_hook: hookRes.hook } : {}), ...routeRes.fields,
      },
    };
  }

  static _validateTargetProjects(rawProjects, channelLabel) {
    if (!Array.isArray(rawProjects) || rawProjects.length === 0) return { ok: false, projects: null, error: `${channelLabel} 'target_projects' must be a non-empty array of project names.` };
    const projects = [];
    for (let i = 0; i < rawProjects.length; i++) {
      const p = typeof rawProjects[i] === "string" ? rawProjects[i].trim() : "";
      if (!p || !PROJECT_SLUG_RE.test(p)) return { ok: false, projects: null, error: `${channelLabel} target_projects[${i}] is invalid: ${JSON.stringify(rawProjects[i])}.` };
      if (!projects.includes(p)) projects.push(p);
    }
    return { ok: true, projects, error: null };
  }

  static _validatePathList(rawFiles, contextLabel, fieldName, allowOmittedOrEmpty = false) {
    if (allowOmittedOrEmpty && (rawFiles === undefined || rawFiles === null)) return { ok: true, files: [], error: null };
    if (!Array.isArray(rawFiles) || (!allowOmittedOrEmpty && rawFiles.length === 0)) {
      const verb = allowOmittedOrEmpty ? "an array" : "a non-empty array";
      return { ok: false, files: null, error: `${contextLabel} '${fieldName}' must be ${verb} of workspace paths.` };
    }
    const files = [];
    for (let i = 0; i < rawFiles.length; i++) {
      if (!SprintManifestValidator.isSafeRelPath(rawFiles[i])) {
        return { ok: false, files: null, error: `${contextLabel} ${fieldName}[${i}] is not a safe workspace-relative path: ${JSON.stringify(rawFiles[i])}.` };
      }
      const norm = SprintManifestValidator.normalizeRelPath(rawFiles[i]);
      if (!files.includes(norm)) files.push(norm);
    }
    return { ok: true, files, error: null };
  }

  static _normalizeBinaryFileSpec(rawSpec, itemLabel) {
    const rawPath = rawSpec.path ?? rawSpec.rel_path;
    let normPath = "";
    if (rawPath != null) {
      if (!SprintManifestValidator.isSafeRelPath(rawPath)) return { ok: false, spec: null, key: "", error: `${itemLabel} has unsafe workspace path ${JSON.stringify(rawPath)}.` };
      normPath = SprintManifestValidator.normalizeRelPath(rawPath);
    }
    const rawUrl = rawSpec.raw_file_path ?? rawSpec.raw_url ?? rawSpec.raw_file_url ?? rawSpec.url ?? rawSpec.endpoint;
    let cleanUrl = "";
    if (rawUrl != null) {
      const trimmedUrl = typeof rawUrl === "string" ? rawUrl.trim() : "";
      const isLocalRaw = /^\/raw-file(?:[/?#]|$)/.test(trimmedUrl) || /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/raw-file(?:[/?#]|$)/.test(trimmedUrl);
      if (!trimmedUrl || trimmedUrl.includes("\x00") || !isLocalRaw) return { ok: false, spec: null, key: "", error: `${itemLabel} has invalid '/raw-file' URL ${JSON.stringify(rawUrl)}.` };
      cleanUrl = trimmedUrl;
    }
    let cleanName = "";
    if (rawSpec.name != null) {
      cleanName = typeof rawSpec.name === "string" ? rawSpec.name.trim() : "";
      if (!cleanName || /[\\/\x00]/.test(cleanName) || cleanName === "." || cleanName === "..") return { ok: false, spec: null, key: "", error: `${itemLabel} has invalid file 'name' ${JSON.stringify(rawSpec.name)}.` };
    }
    if (!normPath && !(cleanUrl && cleanName)) return { ok: false, spec: null, key: "", error: `${itemLabel} binary file_spec requires a safe 'path' or '/raw-file' URL with 'name'.` };
    const spec = { ...rawSpec, ...(rawSpec.path !== undefined && normPath ? { path: normPath } : {}), ...(rawSpec.rel_path !== undefined && normPath ? { rel_path: normPath } : {}), ...(cleanName ? { name: cleanName } : {}) };
    return { ok: true, spec, key: `spec:${normPath || cleanUrl}:${cleanName}`, error: null };
  }

  static _validateBatchInputFiles(rawBatch, contextLabel) {
    const hasIn = rawBatch.input_files != null, hasCtx = rawBatch.context_files != null;
    if (!hasIn && !hasCtx) return { ok: true, files: [], hasExplicit: false, error: null };
    if (hasIn && !Array.isArray(rawBatch.input_files)) return { ok: false, files: null, hasExplicit: true, error: `${contextLabel} 'input_files' must be an array of safe paths or /raw-file specs.` };
    if (hasCtx && !Array.isArray(rawBatch.context_files)) return { ok: false, files: null, hasExplicit: true, error: `${contextLabel} 'context_files' must be an array of safe paths or /raw-file specs.` };
    const files = [], seenKeys = new Set();
    const sources = [
      ...(hasIn ? rawBatch.input_files.map((item, i) => ({ item, field: "input_files", i })) : []),
      ...(hasCtx ? rawBatch.context_files.map((item, i) => ({ item, field: "context_files", i })) : []),
    ];
    for (const { item, field, i } of sources) {
      if (typeof item === "string") {
        if (!SprintManifestValidator.isSafeRelPath(item)) return { ok: false, files: null, hasExplicit: true, error: `${contextLabel} ${field}[${i}] is not a safe workspace-relative path: ${JSON.stringify(item)}.` };
        const norm = SprintManifestValidator.normalizeRelPath(item);
        if (!seenKeys.has(`path:${norm}`)) { seenKeys.add(`path:${norm}`); files.push(norm); }
      } else if (item && typeof item === "object" && !Array.isArray(item)) {
        const specRes = SprintManifestValidator._normalizeBinaryFileSpec(item, `${contextLabel} ${field}[${i}]`);
        if (!specRes.ok) return { ok: false, files: null, hasExplicit: true, error: specRes.error };
        if (!seenKeys.has(specRes.key)) { seenKeys.add(specRes.key); files.push(specRes.spec); }
      } else return { ok: false, files: null, hasExplicit: true, error: `${contextLabel} ${field}[${i}] must be a safe path string or /raw-file spec object.` };
    }
    return { ok: true, files, hasExplicit: true, error: null };
  }

  static _validateManualActions(rawActions, contextLabel = "[SPRINT]", fieldName = "manual_actions") {
    if (rawActions === undefined || rawActions === null) return { ok: true, actions: [], error: null };
    if (!Array.isArray(rawActions)) return { ok: false, actions: null, error: `${contextLabel} '${fieldName}' must be an array.` };
    const actions = [], seenKeys = new Set();
    for (let i = 0; i < rawActions.length; i++) {
      const norm = SprintManifestValidator.normalizeManualAction(rawActions[i]);
      if (!norm) return { ok: false, actions: null, error: `${contextLabel} ${fieldName}[${i}] must be a non-empty string or {title, command, note} object.` };
      const dedupeKey = `${norm.title.toLowerCase()}||${norm.command.toLowerCase()}`;
      if (!seenKeys.has(dedupeKey)) { seenKeys.add(dedupeKey); actions.push(norm); }
    }
    return { ok: true, actions, error: null };
  }

  static _validateCurrentBatchRescope(rawCur, opts = {}) {
    if (!rawCur || typeof rawCur !== "object" || Array.isArray(rawCur)) return { ok: false, patch: null, error: "[SPRINT_UPDATE] split_current requires a 'current_batch' object." };
    const id = typeof rawCur.id === "string" ? rawCur.id.trim() : "";
    if (!id || !BATCH_ID_RE.test(id)) return { ok: false, patch: null, error: `[SPRINT_UPDATE] current_batch 'id' must match [A-Za-z0-9_.-]{1,24} (got ${JSON.stringify(rawCur.id)}).` };
    const lbl = `current_batch (${id})`;
    const nameRes = SprintManifestValidator._resolveDisplayName(rawCur, lbl, false);
    if (!nameRes.ok) return { ok: false, patch: null, error: nameRes.error };
    const filesRes = SprintManifestValidator._validatePathList(rawCur.expected_files, lbl, "expected_files", false);
    if (!filesRes.ok) return { ok: false, patch: null, error: filesRes.error };
    const capRes = SprintManifestValidator.checkExpectedFilesCap(filesRes.files, lbl);
    if (!capRes.ok) {
      const autoCap = Number(opts?._allowOversizedUpTo) || 0;
      if (autoCap <= 0) return { ok: false, patch: null, error: capRes.error };
      if (filesRes.files.length > autoCap) {
        return {
          ok: false, patch: null,
          error: `${lbl} 'expected_files' has ${filesRes.files.length} files, exceeding max ${autoCap} for 0-token auto-split.`,
        };
      }
    }
    const inRes = SprintManifestValidator._validateBatchInputFiles(rawCur, lbl);
    if (!inRes.ok) return { ok: false, patch: null, error: inRes.error };
    let gear = null;
    if (rawCur.gear !== undefined && rawCur.gear !== null && String(rawCur.gear).trim() !== "") {
      gear = SprintManifestValidator.normalizeGear(rawCur.gear, null);
      if (!gear) return { ok: false, patch: null, error: `${lbl} has invalid 'gear' ${JSON.stringify(rawCur.gear)}.` };
    }
    const routeRes = SprintManifestValidator._enrichModelRouting(rawCur, lbl);
    if (!routeRes.ok) return { ok: false, patch: null, error: routeRes.error };
    if (rawCur.run_tests !== undefined && rawCur.run_tests !== null && typeof rawCur.run_tests !== "boolean") {
      return { ok: false, patch: null, error: `${lbl} 'run_tests' must be a boolean.` };
    }
    const hookRes = SprintManifestValidator._normalizePostBatchHook(rawCur.post_batch_hook, lbl);
    if (!hookRes.ok) return { ok: false, patch: null, error: hookRes.error };
    const patch = { id, expected_files: filesRes.files, ...routeRes.fields };
    if (inRes.hasExplicit) patch.input_files = inRes.files;
    if (nameRes.displayName) {
      patch.title = nameRes.displayName;
      if (nameRes.hasExplicitName) patch.name = nameRes.displayName;
    }
    if (gear) patch.gear = gear;
    if (typeof rawCur.run_tests === "boolean") patch.run_tests = rawCur.run_tests;
    if (hookRes.hook) patch.post_batch_hook = hookRes.hook;
    if (typeof rawCur.prompt === "string" && rawCur.prompt.trim()) patch.prompt = rawCur.prompt.trim();
    return { ok: true, patch, error: null };
  }
}
