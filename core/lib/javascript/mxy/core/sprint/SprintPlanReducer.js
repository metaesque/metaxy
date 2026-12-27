import { SprintManifestValidator } from "./SprintManifestValidator.js";
import { SprintUpdateNormalizer } from "./SprintUpdateNormalizer.js";

/**
 * Pure ES6 `[SPRINT]` manifest, Stage-0 seed, and `[SPRINT_UPDATE]` validator/reducer.
 *
 * Security Invariants:
 * - `authorizedControlPlaneFiles` is computed ONCE at Turn-0 sprint creation strictly
 *   from the initial `[SPRINT]` manifest's `batches[*].expected_files` union (never from
 *   `context_files`) and NEVER expanded by dynamic `[SPRINT_UPDATE]` operations
 *   (`split_current`, `insert_next`, `append`, `replace_remaining`,
 *   `append_manual_actions`).
 * - Paths inside `config/probe/*` are unconditionally excluded from pre-authorization.
 */

const END = String.fromCharCode(36);
const SPRINT_ID_RE = new RegExp("^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}" + END);
const BATCH_ID_RE = new RegExp("^[A-Za-z0-9][A-Za-z0-9_.-]{0,23}" + END);
const PROJECT_SLUG_RE = new RegExp("^[A-Za-z0-9][A-Za-z0-9_-]{0,47}" + END);
const INT_STR_RE = new RegExp("^-?\\d+" + END);
const FENCE_WRAP_RE = new RegExp("^`{3,}[a-z0-9_-]*\\n([\\s\\S]*?)\\n`{3,}" + END, "i");

const FORBIDDEN_SEGMENTS = new Set([".git", "__pycache__", ".venv", "venv", "env", "node_modules"]);

const FORBIDDEN_SUFFIXES = [".bak", ".done", ".quarantined", ".tmp"];

const ROOT_ALLOWED_FILES = new Set([
  "AGENTS.md", "project_state.json", "Makefile", ".Makefile.inherit",
  ".gitignore", "WORKSPACE_INTERFACE.md", "WORKSPACE_INVENTORY.md",
]);

/** Reduces validated Stage-0 seeds, [SPRINT] manifests, and immutable [SPRINT_UPDATE] plan transitions. */
export class SprintPlanReducer {
  static VALID_GEARS = SprintManifestValidator.VALID_GEARS;
  static VALID_TIERS = SprintManifestValidator.VALID_TIERS;
  static VALID_SPRINT_KINDS = SprintManifestValidator.VALID_SPRINT_KINDS;
  static DEFAULT_SPRINT_KIND = SprintManifestValidator.DEFAULT_SPRINT_KIND;
  static POST_BATCH_HOOK_RE = SprintManifestValidator.POST_BATCH_HOOK_RE;
  static VALID_AUTONOMY_MODES = SprintManifestValidator.VALID_AUTONOMY_MODES;
  static VALID_UPDATE_OPS = SprintManifestValidator.VALID_UPDATE_OPS;
  static DEFAULT_MAX_DISCOVERY_TURNS = SprintManifestValidator.DEFAULT_MAX_DISCOVERY_TURNS;
  static MIN_DISCOVERY_TURNS = SprintManifestValidator.MIN_DISCOVERY_TURNS;
  static MAX_DISCOVERY_TURNS = SprintManifestValidator.MAX_DISCOVERY_TURNS;
  static MAX_MANIFEST_BATCHES = SprintManifestValidator.MAX_MANIFEST_BATCHES;
  static MAX_RUNTIME_BATCHES = SprintManifestValidator.MAX_RUNTIME_BATCHES;
  static MAX_EXPECTED_FILES = SprintManifestValidator.MAX_EXPECTED_FILES;
  static MAX_EXPECTED_FILES_WITH_CONFIG = SprintManifestValidator.MAX_EXPECTED_FILES_WITH_CONFIG;
  static CONFIG_DOC_BONUS_MIN = SprintManifestValidator.CONFIG_DOC_BONUS_MIN;

  /** Strips leading ./ prefixes and trims whitespace from a workspace-relative path string. */
  static normalizeRelPath(rawPath) {
    return SprintManifestValidator.normalizeRelPath(rawPath);
  }

  /** Returns true when rawPath targets config/probe and must always require manual approval. */
  static isAlwaysGatedPath(rawPath) {
    return SprintManifestValidator.isAlwaysGatedPath(rawPath);
  }

  /** Returns true when rawPath is a safe, contained workspace-relative POSIX file path. */
  static isSafeRelPath(rawPath) {
    return SprintManifestValidator.isSafeRelPath(rawPath);
  }

  /** Derives the 1:1 s/lib/tests/ TestClass mirror path for a workspace lib module, or null. */
  static deriveTestMirrorPath(rawPath) {
    return SprintManifestValidator.deriveTestMirrorPath(rawPath);
  }

  /** Returns true when rawPath is a safe non-code artifact under proj/data/.... */
  static isDataOnlyArtifactPath(rawPath) {
    return SprintManifestValidator._isDataOnlyArtifactPath(rawPath);
  }

  /** Returns true when spec sets data_only: true or 100% of batch expected_files are proj/data/* non-code files. */
  static isDataOnlyManifestOrSeed(spec) {
    return SprintManifestValidator._isDataOnlyManifestOrSeed(spec);
  }

  /** Formats a concise <= 14-char pack filename strictly from sprintId and optional batchId. */
  static formatSprintPackName(sprintId = "sp", batchId = "", opts = {}) {
    return SprintManifestValidator._formatSprintPackName(sprintId, batchId, opts);
  }

  /** Normalizes a thinking gear string to HIGH, MED, or LOW, returning null when invalid. */
  static normalizeGear(rawGear, defaultGear = "MED") {
    return SprintManifestValidator.normalizeGear(rawGear, defaultGear);
  }

  /** Normalizes an autonomy_mode string to yolo or manual, returning null when invalid. */
  static normalizeAutonomyMode(rawMode, defaultMode = "yolo") {
    return SprintManifestValidator.normalizeAutonomyMode(rawMode, defaultMode);
  }

  /** Normalizes a sprint kind token to impl, design, corpus, or audit, returning null when invalid. */
  static normalizeKind(rawKind, defaultKind = SprintPlanReducer.DEFAULT_SPRINT_KIND) {
    return SprintManifestValidator._normalizeKind(rawKind, defaultKind);
  }

  /** Validates an optional post_batch_hook slug matching [a-z][a-z0-9_]{1,31}, returning slug or null. */
  static normalizePostBatchHook(rawHook) {
    const res = SprintManifestValidator._normalizePostBatchHook(rawHook, "[SPRINT]");
    return res.ok ? res.hook : null;
  }

  /** Parses and clamps max_discovery_turns into [0, 3], returning null on non-integer inputs. */
  static normalizeMaxDiscoveryTurns(rawVal, defaultTurns = SprintPlanReducer.DEFAULT_MAX_DISCOVERY_TURNS) {
    return SprintManifestValidator.normalizeMaxDiscoveryTurns(rawVal, defaultTurns);
  }

  /** Normalizes a string or object manual action item into {title, command, note}, or null. */
  static normalizeManualAction(rawItem) {
    return SprintManifestValidator.normalizeManualAction(rawItem);
  }

  /** Merges and case-insensitively deduplicates existing and incoming manual action lists. */
  static mergeManualActions(existingActions = [], incomingActions = []) {
    return SprintManifestValidator.mergeManualActions(existingActions, incomingActions);
  }

  /** Validates and normalizes a single sprint BatchSpec object via SprintManifestValidator. */
  static validateBatchSpec(rawBatch, indexLabel = "batch", opts = {}) {
    return SprintManifestValidator.validateBatchSpec(rawBatch, indexLabel, opts);
  }

  /** Validates and normalizes a Stage-0 batchless [SPRINT] seed manifest. */
  static validateSeedManifest(rawInput) {
    return SprintManifestValidator.validateSeedManifest(rawInput);
  }

  /** Validates and normalizes a Turn-0 locked [SPRINT] manifest with 1..32 unique batches. */
  static validateManifest(rawInput) {
    return SprintManifestValidator.validateManifest(rawInput);
  }

  /** Validates and normalizes a dynamic [SPRINT_UPDATE] JSON payload. */
  static validateUpdate(rawInput, opts = {}) {
    return SprintManifestValidator.validateUpdate(rawInput, opts);
  }

  static _cloneBatch(batch) {
    const rawInputs = Array.isArray(batch.input_files) ? batch.input_files : [];
    const clonedInputs = rawInputs.map((item) =>
      item && typeof item === "object" && !Array.isArray(item) ? { ...item } : item
    );
    const cloned = {
      id: batch.id,
      title: batch.title,
      ...(batch.name ? { name: batch.name } : {}),
      gear: batch.gear,
      ...(batch.tier ? { tier: String(batch.tier) } : {}),
      ...(batch.model ? { model: String(batch.model) } : {}),
      expected_files: Array.isArray(batch.expected_files) ? batch.expected_files.slice() : [],
      ...(clonedInputs.length > 0 ? { input_files: clonedInputs } : {}),
      run_tests: Boolean(batch.run_tests),
      ...(batch.post_batch_hook ? { post_batch_hook: String(batch.post_batch_hook) } : {}),
      prompt: batch.prompt,
    };
    if (batch.synthetic) {
      cloned.synthetic = true;
      cloned.status = String(batch.status || "ACTIVE");
      cloned.subEvents = Array.isArray(batch.subEvents) ? batch.subEvents.map((ev) => ({ ...ev })) : [];
    }
    return cloned;
  }

  static _cloneManualAction(action) {
    return {
      title: String((action && action.title) || ""),
      command: String((action && action.command) || ""),
      note: String((action && action.note) || ""),
    };
  }

  static _normalizeDiscoveryEvent(rawEvent = {}) {
    if (!rawEvent || typeof rawEvent !== "object") return null;
    return {
      turnNumber: Math.max(0, Number(rawEvent.turnNumber) || 0),
      round: Math.max(0, Number(rawEvent.round) || 0),
      maxRounds: Math.max(0, Number(rawEvent.maxRounds) || 0),
      kind: String(rawEvent.kind || "discovery").trim() || "discovery",
      summary: String(rawEvent.summary || "").trim(),
      readCount: Math.max(0, Number(rawEvent.readCount) || 0),
      probeStepCount: Math.max(0, Number(rawEvent.probeStepCount) || 0),
      status: String(rawEvent.status || "DONE").trim() || "DONE",
    };
  }

  /** Builds a synthetic Batch 0 descriptor for Stage-0 discovery and Turn-0 planning. */
  static createBatchZeroSpec(opts = {}) {
    const gear = SprintPlanReducer.normalizeGear(opts.gear, "HIGH") || "HIGH";
    const status = String(opts.status || "ACTIVE").trim().toUpperCase() || "ACTIVE";
    const subEvents = Array.isArray(opts.subEvents)
      ? opts.subEvents.map((ev) => SprintPlanReducer._normalizeDiscoveryEvent(ev)).filter(Boolean)
      : [];
    return {
      id: "0",
      title: String(opts.title || "Discovery & Sprint Plan").trim() || "Discovery & Sprint Plan",
      gear,
      synthetic: true,
      status,
      expected_files: [],
      run_tests: false,
      prompt: String(opts.prompt || ""),
      subEvents,
    };
  }

  /** Creates a runtime plan initialized with synthetic Batch 0 for Stage-0 seed discovery. */
  static createSeedRuntimePlan(seedInput) {
    const sRes = SprintPlanReducer.validateSeedManifest(seedInput);
    if (!sRes.ok) throw new Error(sRes.error);
    const { seed } = sRes;
    const batchZero = SprintPlanReducer.createBatchZeroSpec({
      gear: seed.gear || "HIGH",
      status: "ACTIVE",
      prompt: seed.prompt,
    });
    return {
      sprint_id: seed.sprint_id,
      name: seed.name || seed.title,
      title: seed.title,
      kind: seed.kind || SprintPlanReducer.DEFAULT_SPRINT_KIND,
      autonomy_mode: seed.kind === "design" ? "manual" : seed.autonomy_mode || "yolo",
      data_only: Boolean(seed.data_only),
      target_projects: seed.target_projects.slice(),
      max_discovery_turns: seed.max_discovery_turns,
      context_files: seed.context_files.slice(),
      manual_actions: seed.manual_actions.map((a) => SprintPlanReducer._cloneManualAction(a)),
      ...(seed.post_batch_hook ? { post_batch_hook: seed.post_batch_hook } : {}),
      ...(seed.tier ? { tier: seed.tier } : {}),
      ...(seed.model ? { model: seed.model } : {}),
      isStageZeroDiscovery: true,
      batchZero: SprintPlanReducer._cloneBatch(batchZero),
      batches: [batchZero],
      currentBatchIndex: 0,
      authorizedControlPlaneFiles: [],
      updateHistory: [],
    };
  }

  /** Immutably appends a per-turn discovery sub-event onto synthetic Batch 0. */
  static appendDiscoveryEvent(planState, eventInput) {
    if (!planState || typeof planState !== "object") {
      throw new Error("Invalid runtime sprint plan state for appendDiscoveryEvent.");
    }
    const ev = SprintPlanReducer._normalizeDiscoveryEvent(eventInput);
    if (!ev) return planState;
    const baseZero = planState.batchZero
      ? SprintPlanReducer._cloneBatch(planState.batchZero)
      : SprintPlanReducer.createBatchZeroSpec({ status: "ACTIVE" });
    baseZero.subEvents.push(ev);
    const nextBatches = Array.isArray(planState.batches)
      ? planState.batches.map((b) =>
          b && (b.synthetic || b.id === "0")
            ? SprintPlanReducer._cloneBatch(baseZero)
            : SprintPlanReducer._cloneBatch(b)
        )
      : [SprintPlanReducer._cloneBatch(baseZero)];
    return { ...planState, batchZero: baseZero, batches: nextBatches };
  }

  /** Transitions a Stage-0 Batch-0 plan into locked Batches 1..N when [SPRINT] arrives. */
  static lockManifestIntoPlan(seedPlanState, manifestInput) {
    const parsedRes = SprintManifestValidator._parseInputObject(manifestInput, "[SPRINT]");
    const effInput =
      parsedRes.ok && parsedRes.obj
        ? {
            ...parsedRes.obj,
            ...(parsedRes.obj.kind === undefined && seedPlanState?.kind ? { kind: seedPlanState.kind } : {}),
            ...(parsedRes.obj.autonomy_mode === undefined && seedPlanState?.autonomy_mode
              ? { autonomy_mode: seedPlanState.autonomy_mode }
              : {}),
            ...(parsedRes.obj.post_batch_hook === undefined && seedPlanState?.post_batch_hook
              ? { post_batch_hook: seedPlanState.post_batch_hook }
              : {}),
          }
        : manifestInput;
    const locked = SprintPlanReducer.createRuntimePlan(effInput);
    const prevCtx = Array.isArray(seedPlanState?.context_files) ? seedPlanState.context_files : [];
    const mergedCtx = [];
    for (const rel of [...prevCtx, ...locked.context_files]) {
      const norm = SprintPlanReducer.normalizeRelPath(rel);
      if (norm && !mergedCtx.includes(norm)) mergedCtx.push(norm);
    }
    const prevActs = Array.isArray(seedPlanState?.manual_actions) ? seedPlanState.manual_actions : [];
    const mergedActs = SprintPlanReducer.mergeManualActions(prevActs, locked.manual_actions);
    const prevZero = seedPlanState?.batchZero
      ? SprintPlanReducer._cloneBatch(seedPlanState.batchZero)
      : SprintPlanReducer.createBatchZeroSpec({ status: "DONE" });
    prevZero.status = "DONE";
    return {
      ...locked,
      name: locked.name || locked.title,
      autonomy_mode: locked.kind === "design" ? "manual" : locked.autonomy_mode,
      data_only: Boolean(locked.data_only || seedPlanState?.data_only),
      context_files: mergedCtx,
      manual_actions: mergedActs,
      isStageZeroDiscovery: false,
      batchZero: prevZero,
      batches: [SprintPlanReducer._cloneBatch(prevZero), ...locked.batches],
      currentBatchIndex: 1,
    };
  }

  /** Creates a validated runtime sprint plan and freezes authorizedControlPlaneFiles. */
  static createRuntimePlan(manifestInput, opts = {}) {
    const mRes = SprintPlanReducer.validateManifest(manifestInput);
    if (!mRes.ok) throw new Error(mRes.error);
    const { manifest } = mRes;
    const authSet = new Set();
    for (const batch of manifest.batches) {
      for (const rel of batch.expected_files) {
        if (!SprintPlanReducer.isAlwaysGatedPath(rel)) authSet.add(rel);
      }
    }
    const realBatches = manifest.batches.map((b) => SprintPlanReducer._cloneBatch(b));
    const doneZero = opts?.includeBatchZero
      ? SprintPlanReducer.createBatchZeroSpec({ status: "DONE", subEvents: opts.subEvents || [] })
      : null;
    return {
      sprint_id: manifest.sprint_id,
      name: manifest.name || manifest.title,
      title: manifest.title,
      kind: manifest.kind || SprintPlanReducer.DEFAULT_SPRINT_KIND,
      autonomy_mode: manifest.kind === "design" ? "manual" : manifest.autonomy_mode || "yolo",
      data_only: Boolean(manifest.data_only),
      target_projects: manifest.target_projects.slice(),
      max_discovery_turns: manifest.max_discovery_turns,
      context_files: manifest.context_files.slice(),
      manual_actions: manifest.manual_actions.map((a) => SprintPlanReducer._cloneManualAction(a)),
      ...(manifest.post_batch_hook ? { post_batch_hook: manifest.post_batch_hook } : {}),
      ...(manifest.tier ? { tier: manifest.tier } : {}),
      ...(manifest.model ? { model: manifest.model } : {}),
      ...(doneZero ? { isStageZeroDiscovery: false, batchZero: SprintPlanReducer._cloneBatch(doneZero) } : {}),
      batches: doneZero ? [doneZero, ...realBatches] : realBatches,
      currentBatchIndex: doneZero ? 1 : 0,
      authorizedControlPlaneFiles: Array.from(authSet).sort(),
      updateHistory: [],
    };
  }

  /** Applies a validated [SPRINT_UPDATE] immutably without expanding authorizedControlPlaneFiles. */
  static applyUpdate(planState, updateInput) {
    if (!planState || typeof planState !== "object" || !Array.isArray(planState.batches) || planState.batches.length === 0) {
      return { ok: false, plan: null, error: "Invalid runtime sprint plan state." };
    }
    const rawCurIdx = Number(planState.currentBatchIndex);
    if (!Number.isInteger(rawCurIdx) || rawCurIdx < 0 || rawCurIdx >= planState.batches.length) {
      return { ok: false, plan: null, error: `currentBatchIndex (${planState.currentBatchIndex}) is out of range for ${planState.batches.length} batch(es).` };
    }
    const effKind = SprintPlanReducer.normalizeKind(planState.kind, SprintPlanReducer.DEFAULT_SPRINT_KIND) || "impl";
    const uRes = SprintPlanReducer.validateUpdate(updateInput, {
      defaultRunTests: effKind === "corpus" ? false : true,
      defaultPostBatchHook: planState.post_batch_hook || null,
    });
    if (!uRes.ok) return { ok: false, plan: null, error: uRes.error };
    const { update } = uRes;
    if (planState.isStageZeroDiscovery && update.op !== "append_manual_actions") {
      return { ok: false, plan: null, error: `[SPRINT_UPDATE] '${update.op}' cannot mutate queue before [SPRINT] manifest locks.` };
    }
    const mut = SprintUpdateNormalizer.applyValidatedUpdate(
      planState,
      update,
      rawCurIdx,
      (b) => SprintPlanReducer._cloneBatch(b),
      SprintPlanReducer.normalizeRelPath
    );
    if (!mut.ok) return { ok: false, plan: null, error: mut.error };
    if (update.op === "split_current" && mut.nextBatches[mut.curIdx]) {
      const nextCur = { ...mut.nextBatches[mut.curIdx] };
      if (update.current_batch?.post_batch_hook) nextCur.post_batch_hook = update.current_batch.post_batch_hook;
      if (Array.isArray(update.current_batch?.input_files)) {
        if (update.current_batch.input_files.length > 0) {
          nextCur.input_files = update.current_batch.input_files.map((item) =>
            item && typeof item === "object" && !Array.isArray(item) ? { ...item } : item
          );
        } else {
          delete nextCur.input_files;
        }
      }
      mut.nextBatches[mut.curIdx] = nextCur;
    }
    if (mut.nextBatches.length > SprintPlanReducer.MAX_RUNTIME_BATCHES) {
      return { ok: false, plan: null, error: `[SPRINT_UPDATE] resulting queue (${mut.nextBatches.length}) exceeds maximum of ${SprintPlanReducer.MAX_RUNTIME_BATCHES} batches.` };
    }
    const frozenAuth = Array.isArray(planState.authorizedControlPlaneFiles)
      ? planState.authorizedControlPlaneFiles.filter((rel) => !SprintPlanReducer.isAlwaysGatedPath(rel))
      : [];
    const prevActions = Array.isArray(planState.manual_actions) ? planState.manual_actions : [];
    const mergedManualActions = SprintPlanReducer.mergeManualActions(prevActions, update.append_manual_actions || []);
    const actionsGrew = mergedManualActions.length > prevActions.length;
    const prevHistory = Array.isArray(planState.updateHistory) ? planState.updateHistory.slice() : [];
    if (!mut.isNoop || actionsGrew) prevHistory.push({ op: update.op, reason: update.reason, atBatchIndex: mut.curIdx });
    const defaultDisc = effKind === "corpus" ? 0 : SprintPlanReducer.DEFAULT_MAX_DISCOVERY_TURNS;
    const maxDiscovery = SprintPlanReducer.normalizeMaxDiscoveryTurns(planState.max_discovery_turns, defaultDisc);
    return {
      ok: true,
      error: null,
      noop: Boolean(mut.isNoop && !actionsGrew),
      plan: {
        ...planState,
        kind: effKind,
        autonomy_mode: effKind === "design" ? "manual" : SprintPlanReducer.normalizeAutonomyMode(planState.autonomy_mode, "yolo") || "yolo",
        target_projects: Array.isArray(planState.target_projects) ? planState.target_projects.slice() : [],
        max_discovery_turns: maxDiscovery !== null ? maxDiscovery : defaultDisc,
        context_files: Array.isArray(planState.context_files) ? planState.context_files.slice() : [],
        manual_actions: mergedManualActions,
        batches: mut.nextBatches,
        currentBatchIndex: mut.curIdx,
        authorizedControlPlaneFiles: frozenAuth,
        updateHistory: prevHistory,
      },
    };
  }

  /** Evaluates verified vs missing expected_files for a single sprint BatchSpec. */
  static evaluateBatchFiles(batchSpec, verifiedRelPathsIterable = []) {
    const rawExpected = Array.isArray(batchSpec?.expected_files) ? batchSpec.expected_files : [];
    const expected = [];
    for (const item of rawExpected) {
      const norm = SprintPlanReducer.normalizeRelPath(item);
      if (norm && !expected.includes(norm)) expected.push(norm);
    }
    const verifiedSet = new Set();
    if (verifiedRelPathsIterable) {
      for (const item of verifiedRelPathsIterable) {
        const norm = SprintPlanReducer.normalizeRelPath(item);
        if (norm) verifiedSet.add(norm);
      }
    }
    const verified = expected.filter((p) => verifiedSet.has(p));
    const missing = expected.filter((p) => !verifiedSet.has(p));
    return { complete: expected.length > 0 && missing.length === 0, expected, verified, missing };
  }

  /** Builds a clean [SPRINT] handoff manifest of remaining non-synthetic batches. */
  static buildRemainingManifest(planState, opts = {}) {
    if (!planState || !Array.isArray(planState.batches)) {
      throw new Error("Invalid sprint planState for buildRemainingManifest.");
    }
    const startIdx = opts.startIndex !== undefined
      ? Math.max(0, Number(opts.startIndex) || 0)
      : Math.max(0, Number(planState.currentBatchIndex) || 0);
    const remaining = planState.batches
      .slice(startIdx)
      .filter((b) => b && !b.synthetic && b.id !== "0")
      .map((b) => SprintPlanReducer._cloneBatch(b));
    const effKind = SprintPlanReducer.normalizeKind(planState.kind, SprintPlanReducer.DEFAULT_SPRINT_KIND) || "impl";
    const defaultDisc = effKind === "corpus" ? 0 : SprintPlanReducer.DEFAULT_MAX_DISCOVERY_TURNS;
    const maxDiscovery = SprintPlanReducer.normalizeMaxDiscoveryTurns(planState.max_discovery_turns, defaultDisc);
    const effHook = SprintPlanReducer.normalizePostBatchHook(planState.post_batch_hook);
    const displayName = String(planState.name || planState.title || "").trim();
    return {
      sprint_id: planState.sprint_id,
      name: displayName,
      title: String(planState.title || displayName),
      kind: effKind,
      autonomy_mode: effKind === "design" ? "manual" : SprintPlanReducer.normalizeAutonomyMode(planState.autonomy_mode, "yolo") || "yolo",
      data_only: Boolean(planState.data_only),
      target_projects: Array.isArray(planState.target_projects) ? planState.target_projects.slice() : [],
      max_discovery_turns: maxDiscovery !== null ? maxDiscovery : defaultDisc,
      context_files: Array.isArray(planState.context_files) ? planState.context_files.slice() : [],
      manual_actions: SprintPlanReducer.mergeManualActions(
        Array.isArray(planState.manual_actions) ? planState.manual_actions : [],
        []
      ),
      ...(effHook ? { post_batch_hook: effHook } : {}),
      ...(planState.tier ? { tier: String(planState.tier) } : {}),
      ...(planState.model ? { model: String(planState.model) } : {}),
      batches: remaining,
    };
  }
}
