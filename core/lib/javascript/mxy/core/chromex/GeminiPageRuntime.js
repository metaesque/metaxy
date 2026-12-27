/*
 * Backward-compatible ES6 facade for the Chrome MV3 MAIN-world Gemini DOM runtime.
 * Orchestrates deterministic Stage 1..5 collaborator bootstraps onto window.__WMC_GEMINI_RUNTIME__.
 */

import { HumanPaceClock } from "./HumanPaceClock.js";
import { TabIpcBreaker } from "./TabIpcBreaker.js";
import { UploadSpinnerTimeoutHelper } from "./UploadSpinnerTimeoutHelper.js";
import { GeminiComposerUploader } from "./GeminiComposerUploader.js";
import { GeminiMainWorldKernel } from "./GeminiMainWorldKernel.js";
import { GeminiModalAndPickerRuntime } from "./GeminiModalAndPickerRuntime.js";
import {
  GeminiPickerAndIdentity,
  buildAccountScopedGeminiUrl,
  extractVerifiedAccountIdentity,
  serializeUiAnomalySnapshot,
} from "./GeminiPickerAndIdentity.js";
import { GeminiSidebarController } from "./GeminiSidebarController.js";
import { GeminiStreamAndStopRuntime } from "./GeminiStreamAndStopRuntime.js";

const _NATIVE_FN_TO_STRING = Function.prototype.toString;

const _installMainWorldBootstrapEntry = function installMainWorldGeminiRuntime() {
  const g = typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : null);
  const win = typeof window !== "undefined" ? window : null, ex = win ? win.__WMC_GEMINI_RUNTIME__ : null;
  if (ex && ex.version === "1.5.0" && typeof ex.pollTurnStreamState === "function" && typeof ex.ensureThinkingLevelOnly === "function") return ex.version;
  const reg = g && g.__WMC_MW_STAGE_REGISTRY__;
  if (reg && Array.isArray(reg.coreStages)) {
    const rt = win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {};
    for (const stageFn of reg.coreStages) stageFn(rt);
    rt.__wmcCoreMounted = true;
    return rt.version || "1.5.0";
  }
  if (win) {
    const rt = (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {});
    if (!rt.version) rt.version = "1.5.0";
    if (!rt.__wmcStagesMounted) return { version: "1.5.0", __wmcNeedsStages: true };
  }
  return "1.5.0";
};

const _installMainWorldWellnessEntry = function installMainWorldWellnessAndIdlePatch() {
  const g = typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : null);
  const win = typeof window !== "undefined" ? window : null, rt = win ? win.__WMC_GEMINI_RUNTIME__ : null;
  const reg = g && g.__WMC_MW_STAGE_REGISTRY__;
  if (reg && Array.isArray(reg.wellnessStages)) {
    for (const stageFn of reg.wellnessStages) stageFn(rt);
    return rt ? rt.version || "1.5.0" : "1.5.0";
  }
  if (typeof rt?.dismissWellnessBreakModal === "function") rt.dismissWellnessBreakModal();
  return rt ? rt.version || "1.5.0" : "1.5.0";
};

const _markMainWorldStagesMounted = function markMainWorldStagesMounted() {
  const win = typeof window !== "undefined" ? window : null, rt = win?.__WMC_GEMINI_RUNTIME__;
  if (rt) { rt.__wmcCoreMounted = true; rt.__wmcStagesMounted = true; return rt.version || "1.5.0"; }
  return "1.5.0";
};

function _collectCoreStages() {
  return Array.from(new Set([
    ...GeminiMainWorldKernel.getMainWorldBootstraps(),
    ...GeminiModalAndPickerRuntime.getMainWorldBootstraps(),
    ...HumanPaceClock.getMainWorldBootstraps(),
    ...UploadSpinnerTimeoutHelper.getMainWorldBootstraps(),
    ...GeminiComposerUploader.getMainWorldBootstraps(),
    ...GeminiStreamAndStopRuntime.getMainWorldBootstraps(),
    ...GeminiSidebarController.getMainWorldBootstraps(),
  ]));
}

function _resetPickerHooks(rt) {
  if (!rt || typeof rt !== "object") return;
  delete rt.__pickerAndIdentityVersion;
  delete rt._origEnsureThinkingLevelOnly;
  delete rt._origPollTurnStreamState;
  delete rt._origCaptureTurnBaseline;
}

function _collectWellnessAndPickerPrepStages() {
  const pickerPrep = GeminiPickerAndIdentity.getMainWorldBootstraps().slice(0, -1);
  return Array.from(new Set([
    GeminiMainWorldKernel.getMainWorldSleepBootstrap(),
    ...GeminiModalAndPickerRuntime.getMainWorldBootstraps(),
    ...HumanPaceClock.getMainWorldBootstraps(),
    ...GeminiComposerUploader.getMainWorldBootstraps(),
    ...GeminiStreamAndStopRuntime.getMainWorldBootstraps(),
    ...GeminiSidebarController.getMainWorldBootstraps(),
    (rt) => {
      _resetPickerHooks(rt);
      const k = typeof globalThis.window !== "undefined" && globalThis.window
        ? (globalThis.window.__WMC_GEMINI_PICKER_IDENTITY__ = globalThis.window.__WMC_GEMINI_PICKER_IDENTITY__ || {})
        : {};
      for (const fn of pickerPrep) fn(k);
    },
  ]));
}

function _buildCompositeMainWorldSource() {
  const calls = _collectCoreStages().map((fn) => "  (" + _NATIVE_FN_TO_STRING.call(fn) + ")(rt);");
  return (
    "function installMainWorldGeminiRuntime() {\n" +
    "  const win = typeof window !== 'undefined' ? window : null;\n" +
    "  if (win && win.__WMC_GEMINI_RUNTIME__ && win.__WMC_GEMINI_RUNTIME__.version === '1.5.0' && !win.__WMC_GEMINI_RUNTIME__.__sprint2e1bDraftGuard && typeof win.__WMC_GEMINI_RUNTIME__.pollTurnStreamState === 'function') return '1.5.0';\n" +
    "  const rt = win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {};\n" +
    calls.join("\n") +
    "\n  rt.__wmcCoreMounted = true;\n  rt.__wmcStagesMounted = true;\n  return rt.version || '1.5.0';\n}"
  );
}

function _buildCompositeWellnessSource() {
  const stages = Array.from(new Set([
    GeminiMainWorldKernel.getMainWorldSleepBootstrap(),
    ...GeminiModalAndPickerRuntime.getMainWorldBootstraps(),
    ...HumanPaceClock.getMainWorldBootstraps(),
    ...GeminiComposerUploader.getMainWorldBootstraps(),
    ...GeminiStreamAndStopRuntime.getMainWorldBootstraps(),
    ...GeminiSidebarController.getMainWorldBootstraps(),
  ]));
  const calls = stages.map((fn) => "  (" + _NATIVE_FN_TO_STRING.call(fn) + ")(rt);");
  return (
    "function installMainWorldWellnessAndIdlePatch(localTarget) {\n" +
    "  const win = typeof window !== 'undefined' ? window : null;\n" +
    "  const rt = (localTarget && typeof localTarget === 'object') ? localTarget : (win ? win.__WMC_GEMINI_RUNTIME__ : null);\n" +
    "  if (!rt) return null;\n" +
    calls.join("\n") +
    "\n  return rt.version || '1.5.0';\n}"
  );
}

Object.defineProperty(_installMainWorldBootstrapEntry, "toString", { configurable: true, value: _buildCompositeMainWorldSource });
Object.defineProperty(_installMainWorldWellnessEntry, "toString", { configurable: true, value: _buildCompositeWellnessSource });

globalThis.__WMC_MW_STAGE_REGISTRY__ = {
  coreStages: _collectCoreStages(),
  wellnessStages: _collectWellnessAndPickerPrepStages(),
};

async function _pollLocalEditorReady(cfg, opts) {
  const doc = cfg.doc || opts?.doc || globalThis.document;
  if ((!doc || doc === globalThis.document) && typeof globalThis.window?.__WMC_GEMINI_RUNTIME__?.waitForEditorReady === "function" && !cfg.sleepFn) {
    return await globalThis.window.__WMC_GEMINI_RUNTIME__.waitForEditorReady(cfg);
  }
  const maxWaitMs = Number.isFinite(Number(cfg.maxWaitMs)) ? Math.max(0, Number(cfg.maxWaitMs)) : 15000;
  const pollMs = Math.max(10, Number(cfg.pollMs) || 200), sleepFn = cfg.sleepFn || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const start = Date.now(), wantUp = Boolean(cfg.waitForUploadAffordance || cfg.forUpload);
  const settleMs = Number.isFinite(Number(cfg.coldHydrationSettleMs)) ? Math.max(0, Number(cfg.coldHydrationSettleMs)) : 120;
  while (true) {
    if (doc) GeminiModalAndPickerRuntime.dismissWellnessBreakModal(doc);
    const ed = doc?.querySelector?.('rich-textarea div.ql-editor[contenteditable="true"], div.ql-editor[contenteditable="true"], .ql-editor') || null;
    const r = ed?.getBoundingClientRect ? ed.getBoundingClientRect() : ed ? { width: 1, height: 1 } : null;
    if (ed && !ed.hidden && r && r.width > 0 && r.height > 0) {
      const affOk = GeminiComposerUploader.hasUploadAffordanceInDoc(doc), affCap = Math.min(maxWaitMs, Number(cfg.affordanceWaitMs) || 4000);
      if (affOk || !wantUp || Math.max(0, Date.now() - start) >= affCap) {
        if (wantUp && affOk && settleMs > 0 && !doc?.querySelector?.("user-query, model-response")) {
          const rem = Math.max(0, maxWaitMs - Math.max(0, Date.now() - start));
          if (rem > 0) await sleepFn(Math.min(settleMs, rem));
        }
        return { ok: true, waitedMs: Math.max(0, Date.now() - start), uploadAffordanceReady: affOk };
      }
    }
    const elapsed = Math.max(0, Date.now() - start);
    if (elapsed >= maxWaitMs) return { ok: false, waitedMs: elapsed, error: "Timed out after " + maxWaitMs + "ms waiting for Gemini .ql-editor." };
    await sleepFn(Math.min(pollMs, Math.max(10, maxWaitMs - elapsed)));
  }
}

async function _runScript(tabId, spec, scriptingApi, execOpts = null) {
  const brk = execOpts?.ipcBreaker || (execOpts?.useIpcBreaker ? new TabIpcBreaker({ timeoutMs: execOpts.ipcTimeoutMs }) : null);
  if (brk && typeof brk.executeScript === "function") {
    const out = await brk.executeScript(tabId, spec, { scriptingApi, timeoutMs: execOpts?.ipcTimeoutMs });
    if (!out?.ok) {
      const err = new Error(out?.error || `IPC executeScript failed on Tab #${tabId}.`);
      err.timedOut = Boolean(out?.timedOut);
      err.hung = Boolean(out?.hung);
      err.reason = out?.reason || "ipc_error";
      throw err;
    }
    return out.results;
  }
  return await scriptingApi.executeScript(spec);
}

/** ES6 wrapper for the self-contained Chrome MV3 MAIN-world Gemini DOM runtime. */
export class GeminiPageRuntime {
  static VERSION = "1.5.0";
  static PAGE_STATES = GeminiMainWorldKernel.PAGE_STATES;
  static PICKER_STATUS = GeminiMainWorldKernel.PICKER_STATUS;

  /** Returns the self-contained MAIN-world bootstrap function suitable for executeScript serialization. */
  static getMainWorldBootstrap() { return _installMainWorldBootstrapEntry; }
  /** Returns the self-contained MAIN-world picker, UI snapshot, and identity bootstrap function. */
  static getMainWorldPickerBootstrap() { return GeminiPickerAndIdentity.getMainWorldBootstrap(); }
  /** Returns the self-contained MAIN-world wellness-modal dismisser and strict IDLE picker guard bootstrap. */
  static getMainWorldWellnessBootstrap() { return _installMainWorldWellnessEntry; }
  /** Returns the self-contained MAIN-world hidden-tab CustomEvent sleep bridge bootstrap without hijacking global setTimeout. */
  static getMainWorldSleepBootstrap() { return GeminiMainWorldKernel.getMainWorldSleepBootstrap(); }
  /** Detects and clicks the dismiss or continue control on an open Gemini wellness-break modal. */
  static dismissWellnessBreakModal(doc = globalThis.document) { return GeminiModalAndPickerRuntime.dismissWellnessBreakModal(doc); }
  /** Serializes a sanitized <= 8 KB UI anomaly DOM skeleton with zero chat or attachment text. */
  static serializeUiAnomalySnapshot(doc = globalThis.document, opts = {}) { return serializeUiAnomalySnapshot(doc, opts); }
  /** Extracts verified Google account email, Gaia ID, and /u/N index from DOM and WIZ_global_data. */
  static extractVerifiedAccountIdentity(doc = globalThis.document, win = globalThis.window, urlStr = "") { return extractVerifiedAccountIdentity(doc, win, urlStr); }
  /** Builds an account-scoped Gemini URL preferring ?authuser=email with /u/N fallback. */
  static buildAccountScopedGeminiUrl(targetUrlOrPath = "/app", identityOrEmail = null, fallbackUrlStr = "") { return buildAccountScopedGeminiUrl(targetUrlOrPath, identityOrEmail, fallbackUrlStr); }

  /** Installs the Gemini runtime, wellness/IDLE guards, sleep bridge, and picker/identity addon. */
  static installInCurrentContext() {
    const rt = typeof globalThis.window !== "undefined" && globalThis.window
      ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {})
      : {};
    GeminiMainWorldKernel.installInCurrentContext(rt);
    GeminiModalAndPickerRuntime.installInCurrentContext(rt);
    HumanPaceClock.installInCurrentContext(rt);
    UploadSpinnerTimeoutHelper.installInCurrentContext(rt);
    GeminiComposerUploader.installInCurrentContext(rt);
    GeminiStreamAndStopRuntime.installInCurrentContext(rt);
    _resetPickerHooks(rt);
    GeminiPickerAndIdentity.installInCurrentContext();
    rt.__wmcCoreMounted = true;
    rt.__wmcStagesMounted = true;
    return rt.version || GeminiPageRuntime.VERSION;
  }

  /** Normalizes a filename for Gemini's attachment tray, wrapping .json and .dot files with .txt. */
  static toSafeUploadName(rawName) { return GeminiComposerUploader.toSafeUploadName(rawName); }
  /** Extracts the lowercase stem of a safe upload filename for chip-matching comparisons. */
  static extractUploadStem(safeName) { return GeminiComposerUploader.extractUploadStem(safeName); }
  /** Returns true when a rendered Gemini attachment chip label matches a normalized upload spec. */
  static doesChipEntryMatchSpec(chipLabel, spec) { return GeminiComposerUploader.doesChipEntryMatchSpec(chipLabel, spec); }
  /** Returns normalized specs from fileNames that do not yet have a matching chip in chipLabels. */
  static findMissingSpecsAgainstChips(fileNames, chipLabels) { return GeminiComposerUploader.findMissingSpecsAgainstChips(fileNames, chipLabels); }

  /** Waits up to maxWaitMs (default 15000ms) for Gemini's .ql-editor (and optional upload affordance) to mount. */
  static async waitForEditorReady(tabIdOrOpts = 15000, opts = {}, scriptingApi = globalThis.chrome?.scripting) {
    if (typeof tabIdOrOpts === "number" && Number.isFinite(tabIdOrOpts)) {
      const rawOpts = typeof opts === "number" ? { maxWaitMs: opts } : { maxWaitMs: 15000, ...(opts || {}) };
      const execOpts = { ipcBreaker: rawOpts.ipcBreaker, ipcTimeoutMs: rawOpts.ipcTimeoutMs, useIpcBreaker: rawOpts.useIpcBreaker };
      const argPayload = { ...rawOpts };
      delete argPayload.ipcBreaker;
      delete argPayload.ipcTimeoutMs;
      delete argPayload.useIpcBreaker;
      const runner = async function runWaitForEditorReady(arg) {
        const rt = window.__WMC_GEMINI_RUNTIME__;
        return rt?.waitForEditorReady ? await rt.waitForEditorReady(arg || {}) : { ok: false, error: "__WMC_GEMINI_RUNTIME__.waitForEditorReady missing." };
      };
      return await GeminiPageRuntime.executeInMainWorld(tabIdOrOpts, runner, argPayload, scriptingApi, execOpts);
    }
    return await _pollLocalEditorReady(typeof tabIdOrOpts === "number" ? { maxWaitMs: tabIdOrOpts } : tabIdOrOpts || {}, opts);
  }

  /** Populates non-empty Quill prompt text first, uploads fileSpecs second, and optionally triggers Send in MAIN world. */
  static async attachAndPopulateOrSendInMainWorld(tabIdOrPayload = {}, payload = {}, scriptingApi = globalThis.chrome?.scripting) {
    const scrubDraftFlags = (raw) => {
      if (!raw || typeof raw !== "object") return {};
      const next = { ...raw };
      delete next.requireEmptyOrExpectedDraft;
      delete next.expectedExistingPrompt;
      delete next.ipcBreaker;
      delete next.ipcTimeoutMs;
      delete next.useIpcBreaker;
      if (raw.skipHumanPace !== undefined) next.skipHumanPace = Boolean(raw.skipHumanPace);
      if (raw.dwellRangeMs !== undefined) next.dwellRangeMs = raw.dwellRangeMs;
      return next;
    };
    if (typeof tabIdOrPayload === "number" && Number.isFinite(tabIdOrPayload)) {
      const execOpts = { ipcBreaker: payload?.ipcBreaker, ipcTimeoutMs: payload?.ipcTimeoutMs, useIpcBreaker: payload?.useIpcBreaker };
      const runner = async function runAttachAndPopulateOrSend(arg) {
        const rt = window.__WMC_GEMINI_RUNTIME__;
        return rt?.attachAndPopulateOrSendInMainWorld
          ? await rt.attachAndPopulateOrSendInMainWorld(arg || {})
          : { ok: false, staged: false, sent: false, error: "__WMC_GEMINI_RUNTIME__.attachAndPopulateOrSendInMainWorld missing." };
      };
      return await GeminiPageRuntime.executeInMainWorld(tabIdOrPayload, runner, scrubDraftFlags(payload), scriptingApi, execOpts);
    }
    const rt = globalThis.window?.__WMC_GEMINI_RUNTIME__;
    return rt?.attachAndPopulateOrSendInMainWorld
      ? await rt.attachAndPopulateOrSendInMainWorld(scrubDraftFlags(tabIdOrPayload))
      : { ok: false, staged: false, sent: false, error: "__WMC_GEMINI_RUNTIME__.attachAndPopulateOrSendInMainWorld missing." };
  }

  /** Ensures the MAIN-world bootstrap is mounted in tabId and executes pageRunnerFn with payload. */
  static async executeInMainWorld(tabId, pageRunnerFn, payload, scriptingApi = globalThis.chrome?.scripting, opts = {}) {
    if (!scriptingApi || typeof scriptingApi.executeScript !== "function") {
      throw new Error("chrome.scripting.executeScript is unavailable in this context.");
    }
    const bootResults = await _runScript(tabId, { target: { tabId }, world: "MAIN", func: _installMainWorldBootstrapEntry }, scriptingApi, opts);
    const bootVal = bootResults && bootResults[0] ? bootResults[0].result : null;
    if (bootVal && typeof bootVal === "object" && bootVal.__wmcNeedsStages === true) {
      const stages = [..._collectCoreStages(), ...GeminiPickerAndIdentity.getMainWorldBootstraps(), _markMainWorldStagesMounted];
      for (const stageFn of stages) await _runScript(tabId, { target: { tabId }, world: "MAIN", func: stageFn }, scriptingApi, opts);
    } else if (bootVal === GeminiPageRuntime.VERSION) {
      await _runScript(tabId, { target: { tabId }, world: "MAIN", func: _installMainWorldWellnessEntry }, scriptingApi, opts);
      await _runScript(tabId, { target: { tabId }, world: "MAIN", func: GeminiPickerAndIdentity.getMainWorldBootstrap() }, scriptingApi, opts);
    }
    const execResults = await _runScript(tabId, { target: { tabId }, world: "MAIN", func: pageRunnerFn, args: [payload] }, scriptingApi, opts);
    if (!execResults || !execResults[0] || !execResults[0].result) throw new Error(`Scripting execution returned empty result on Tab #${tabId}.`);
    return execResults[0].result;
  }
}
