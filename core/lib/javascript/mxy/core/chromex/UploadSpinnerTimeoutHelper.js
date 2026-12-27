/**
 * Zero-closure MAIN-world 25s upload chip-spinner timeout, clear, and retry helper.
 */

import { DomFileChipHelper } from "./DomFileChipHelper.js";
import { HumanPaceClock } from "./HumanPaceClock.js";

function _installUploadSpinnerTimeoutStage(targetRt) {
  const DEFAULT_SPINNER_TIMEOUT_MS = 25000, DEFAULT_MAX_RETRIES = 1, COLD_TAB_POST_UPLOAD_SETTLE_MS = 2500;
  const SPINNER_SEL = '[role="progressbar"], mat-progress-spinner, mat-spinner, .spinner, .loading, .uploading, [aria-busy="true"]';
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const nowTs = () => (rt._chipDom?.nowTs ? rt._chipDom.nowTs() : Date.now());
  const docOf = (d) => (rt._chipDom?.docOf ? rt._chipDom.docOf(d) : (d || (typeof document !== "undefined" ? document : null)));
  const sleepMs = async (ms) => {
    const delay = Math.max(0, Number(ms) || 0);
    if (rt._chipDom?.sleepMs) return await rt._chipDom.sleepMs(delay);
    return typeof rt.sleepMs === "function" ? await rt.sleepMs(delay) : await new Promise((r) => setTimeout(r, delay));
  };
  const resolveTimeoutMs = (opts = null) => {
    const num = Number(opts?.spinnerTimeoutMs ?? opts?.uploadSpinnerTimeoutMs ?? opts?.uploadTimeoutMs);
    return Number.isFinite(num) && num > 0 ? Math.max(50, Math.round(num)) : DEFAULT_SPINNER_TIMEOUT_MS;
  };
  const isWedgedSpinnerActive = (explicitRt = null) => Boolean((explicitRt || rt)?.isFileUploadInProgress?.());
  const clearWedgedUploadChips = (docArg = null, targetSpecs = []) => {
    const d = docOf(docArg), D = rt._chipDom, M = rt._chipMatch;
    const items = D?.collectChipsFromDoc ? (D.collectChipsFromDoc(d, rt.isVisibleRect, rt.getCleanElementLabel).items || []) : [];
    const normTargets = (Array.isArray(targetSpecs) ? targetSpecs : []).map((s) => (M?.normSpec ? M.normSpec(s) : { safeName: String(s?.safeName || s?.name || s || "").trim() })).filter((s) => s.safeName);
    const hasSpin = (el) => Boolean(el && (el.getAttribute?.("aria-busy") === "true" || el.querySelector?.(SPINNER_SEL)));
    const matches = (it) => normTargets.length === 0 || hasSpin(it.el) || !String(it.primary || it.label || "").trim() || normTargets.some((sp) => (M?.classifyChipMatch ? M.classifyChipMatch(it.label || it.primary, sp) > 0 : String(it.label || it.primary || "").toLowerCase().includes(sp.safeName.toLowerCase())));
    const targets = items.filter(matches).length > 0 ? items.filter(matches) : items;
    const clearedLabels = [];
    for (const it of targets) {
      if (it.rmBtn && typeof it.rmBtn.click === "function") it.rmBtn.click();
      else it.el?.remove?.();
      clearedLabels.push(it.primary || it.label || "wedged_chip");
    }
    let inputsReset = 0;
    for (const inp of Array.from(d?.querySelectorAll?.("input[type='file']") || [])) {
      if (D?.isFileInputEl ? D.isFileInputEl(inp) : String(inp?.type || "").toLowerCase() === "file") {
        if (rt._transferHelpers?.clearFileInput) rt._transferHelpers.clearFileInput(inp);
        else { try { inp.multiple = false; inp.removeAttribute?.("multiple"); inp.value = ""; } catch (_) {} }
        inputsReset += 1;
      }
    }
    if (normTargets.length > 0 && targets.length < items.length) {
      const dropKeys = new Set(normTargets.map((s) => s.safeName.toLowerCase()));
      rt._stepVerifiedChips = (rt._stepVerifiedChips || []).filter((r) => !dropKeys.has(String(r?.safeKey || "").toLowerCase()));
      if (rt._dispatchedTransfers) for (const k of dropKeys) delete rt._dispatchedTransfers[k];
    } else { rt._stepVerifiedChips = []; rt._dispatchedTransfers = {}; }
    return { clearedCount: clearedLabels.length, clearedLabels, inputsReset };
  };
  const waitForSpinnerOrTimeout = async (timeoutOrOpts = DEFAULT_SPINNER_TIMEOUT_MS, pollMs = 150, sawSpinBefore = false) => {
    const timeoutMs = typeof timeoutOrOpts === "object" && timeoutOrOpts !== null ? resolveTimeoutMs(timeoutOrOpts) : resolveTimeoutMs({ spinnerTimeoutMs: timeoutOrOpts });
    const stepMs = Math.max(15, Math.min(250, Number(pollMs) || 150)), t0 = nowTs();
    let sawSpin = Boolean(sawSpinBefore || api.isWedgedSpinnerActive());
    while (api.isWedgedSpinnerActive()) {
      sawSpin = true;
      const elapsedMs = Math.max(0, nowTs() - t0);
      if (elapsedMs >= timeoutMs) return { timedOut: true, wedged: true, sawSpin: true, elapsedMs, timeoutMs };
      await sleepMs(Math.min(stepMs, Math.max(10, timeoutMs - elapsedMs)));
    }
    return { timedOut: false, wedged: false, sawSpin, elapsedMs: Math.max(0, nowTs() - t0), timeoutMs };
  };
  const runWithSpinnerTimeoutRetry = async (opts = {}) => {
    const maxRetries = opts.maxRetries !== undefined ? Math.max(0, Math.floor(Number(opts.maxRetries) || 0)) : DEFAULT_MAX_RETRIES;
    const timeoutMs = resolveTimeoutMs(opts), settleDelayMs = opts.settleDelayMs !== undefined ? Math.max(0, Number(opts.settleDelayMs) || 0) : 120;
    const doc = docOf(opts.doc), targetSpecs = Array.isArray(opts.targetSpecs) ? opts.targetSpecs : [];
    let totalCleared = 0, lastResult = null;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      lastResult = typeof opts.onAttempt === "function" ? await opts.onAttempt({ attempt, isRetry: attempt > 0, timeoutMs }) : null;
      if (!lastResult?.spinnerTimedOut && !lastResult?.wedged) return { ok: true, attempts: attempt + 1, retried: attempt > 0, timedOut: false, clearedCount: totalCleared, result: lastResult };
      const cleared = api.clearWedgedUploadChips(doc, targetSpecs);
      totalCleared += cleared.clearedCount;
      if (typeof opts.onCleared === "function") await opts.onCleared(cleared, attempt);
      if (attempt < maxRetries && settleDelayMs > 0) await sleepMs(settleDelayMs);
    }
    const effTimeout = Number(lastResult?.timeoutMs) || timeoutMs;
    return { ok: false, attempts: maxRetries + 1, retried: maxRetries > 0, timedOut: true, clearedCount: totalCleared, result: lastResult, error: "ATTACHMENT_FAILED: Upload chip spinner stayed wedged in UPLOADING state after " + effTimeout + "ms (cleared and retried " + maxRetries + " time)." };
  };
  const resolveColdTabSettleMs = (rawMs = undefined) => (rawMs === undefined || rawMs === null ? COLD_TAB_POST_UPLOAD_SETTLE_MS : (Number.isFinite(Number(rawMs)) && Number(rawMs) >= 0 ? Math.round(Number(rawMs)) : COLD_TAB_POST_UPLOAD_SETTLE_MS));
  const waitColdTabPostUploadSettle = async ({ isColdTab = false, fileCount = 0, settleMs = undefined, sleepFn = null } = {}) => {
    const count = Math.max(0, Number(fileCount) || 0), delayMs = resolveColdTabSettleMs(settleMs);
    if (!isColdTab || count <= 0 || delayMs <= 0) return { waited: false, delayMs: 0, fileCount: count, isColdTab: Boolean(isColdTab) };
    if (typeof sleepFn === "function") await sleepFn(delayMs); else await sleepMs(delayMs);
    return { waited: true, delayMs, fileCount: count, isColdTab: true };
  };
  const api = { DEFAULT_SPINNER_TIMEOUT_MS, DEFAULT_MAX_RETRIES, COLD_TAB_POST_UPLOAD_SETTLE_MS, resolveTimeoutMs, isWedgedSpinnerActive, clearWedgedUploadChips, waitForSpinnerOrTimeout, runWithSpinnerTimeoutRetry, resolveColdTabSettleMs, waitColdTabPostUploadSettle };
  return Object.assign(rt, { _spinnerTimeout: api, _coldTabSettle: api, clearWedgedUploadChips: (...args) => api.clearWedgedUploadChips(...args), waitColdTabPostUploadSettle });
}

const _TIMEOUT_STAGES = [_installUploadSpinnerTimeoutStage];

const _LOCAL_TIMEOUT_RT = [...DomFileChipHelper.getMainWorldBootstraps(), ..._TIMEOUT_STAGES].reduce((acc, fn) => {
  fn(acc);
  return acc;
}, {});

/** Encapsulates 25s UPLOADING chip-spinner timeout detection, wedged chip clearing, and 1-shot retry. */
export class UploadSpinnerTimeoutHelper {
  static DEFAULT_SPINNER_TIMEOUT_MS = 25000;
  static DEFAULT_MAX_RETRIES = 1;
  static COLD_TAB_POST_UPLOAD_SETTLE_MS = 2500;

  /** Resolves effective spinner timeout milliseconds, defaulting to 25000ms. */
  static resolveTimeoutMs(opts = null) {
    return _LOCAL_TIMEOUT_RT._spinnerTimeout.resolveTimeoutMs(opts);
  }

  /** Returns true when the supplied runtime reports an active upload spinner. */
  static isWedgedSpinnerActive(rt = null) {
    return _LOCAL_TIMEOUT_RT._spinnerTimeout.isWedgedSpinnerActive(rt);
  }

  /** Click-removes wedged composer upload chips matching targetSpecs and resets file inputs. */
  static clearWedgedUploadChips(doc = globalThis.document, targetSpecs = []) {
    return _LOCAL_TIMEOUT_RT._spinnerTimeout.clearWedgedUploadChips(doc, targetSpecs);
  }

  /** Polls upload spinner activity until cleared or timeoutMs elapses. */
  static async waitForSpinnerOrTimeout(rtOrOpts = null, timeoutMs = UploadSpinnerTimeoutHelper.DEFAULT_SPINNER_TIMEOUT_MS, pollMs = 150) {
    if (rtOrOpts && typeof rtOrOpts === "object" && typeof rtOrOpts.isFileUploadInProgress === "function") {
      const localRt = UploadSpinnerTimeoutHelper.installInCurrentContext(rtOrOpts);
      return await localRt._spinnerTimeout.waitForSpinnerOrTimeout(timeoutMs, pollMs);
    }
    return await _LOCAL_TIMEOUT_RT._spinnerTimeout.waitForSpinnerOrTimeout(rtOrOpts ?? timeoutMs, pollMs);
  }

  /** Executes an upload attempt with bounded 1-shot clear-and-retry on spinner timeout. */
  static async runWithSpinnerTimeoutRetry(opts = {}) {
    if (opts?.runtime && typeof opts.runtime === "object") {
      const localRt = UploadSpinnerTimeoutHelper.installInCurrentContext(opts.runtime);
      return await localRt._spinnerTimeout.runWithSpinnerTimeoutRetry(opts);
    }
    return await _LOCAL_TIMEOUT_RT._spinnerTimeout.runWithSpinnerTimeoutRetry(opts);
  }

  /** Awaits the 2.5s post-upload settle delay on cold-tab uploads before submission. */
  static async waitColdTabPostUploadSettle(opts = {}) {
    if (opts?.runtime && typeof opts.runtime === "object") {
      const localRt = UploadSpinnerTimeoutHelper.installInCurrentContext(opts.runtime);
      return await localRt._coldTabSettle.waitColdTabPostUploadSettle(opts);
    }
    return await _LOCAL_TIMEOUT_RT._coldTabSettle.waitColdTabPostUploadSettle(opts);
  }

  /** Awaits a jittered 1.2-2.6s human dwell delay via HumanPaceClock. */
  static async dwellHumanPace(phase = "step", opts = {}) {
    return await HumanPaceClock.dwell(phase, opts);
  }

  /** Returns the self-contained MAIN-world spinner-timeout bootstrap function. */
  static getMainWorldBootstrap() {
    return _installUploadSpinnerTimeoutStage;
  }

  /** Returns the zero-closure MAIN-world cold-tab post-upload settle bootstrap stage. */
  static getColdTabSettleBootstrap() {
    return _installUploadSpinnerTimeoutStage;
  }

  /** Returns the ordered array of native zero-closure MAIN-world stage functions. */
  static getMainWorldBootstraps() {
    return _TIMEOUT_STAGES.slice();
  }

  /** Installs upload spinner timeout recovery helpers onto targetRt or window. */
  static installInCurrentContext(targetRt = null) {
    const rt = targetRt || (typeof globalThis.window !== "undefined" && globalThis.window ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {}) : {});
    if (!rt._chipDom) DomFileChipHelper.installInCurrentContext(rt);
    if (!rt._humanPace) HumanPaceClock.installInCurrentContext(rt);
    for (const stageFn of _TIMEOUT_STAGES) stageFn(rt);
    return rt;
  }
}
