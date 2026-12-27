import { WorkerTimer } from "./WorkerTimer.js";

/** Zero-closure MAIN-world stage installing rt.dwellHumanPace with 1.2-2.6s jittered delays. */
function _installHumanPaceClockStage(targetRt) {
  const DEFAULT_MIN_MS = 1200;
  const DEFAULT_MAX_MS = 2600;
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const resolveRange = (opts = null) => {
    const rawRange = opts?.dwellRangeMs;
    const rawMin = Array.isArray(rawRange) ? rawRange[0] : (rawRange?.minMs ?? rawRange?.min ?? opts?.minMs ?? opts?.humanPaceMinMs);
    const rawMax = Array.isArray(rawRange) ? rawRange[1] : (rawRange?.maxMs ?? rawRange?.max ?? opts?.maxMs ?? opts?.humanPaceMaxMs);
    const minMs = Number.isFinite(Number(rawMin)) && Number(rawMin) >= 0 ? Math.round(Number(rawMin)) : DEFAULT_MIN_MS;
    const maxCand = Number.isFinite(Number(rawMax)) && Number(rawMax) >= 0 ? Math.round(Number(rawMax)) : DEFAULT_MAX_MS;
    return { minMs, maxMs: Math.max(minMs, maxCand) };
  };
  const sampleDelayMs = (opts = null) => {
    if (opts?.skipHumanPace === true || opts?.humanPace === false || rt._skipHumanPace === true) return 0;
    const fixed = opts?.dwellMs ?? opts?.fixedDelayMs;
    if (fixed !== undefined && fixed !== null) {
      const n = Number(fixed);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    }
    const { minMs, maxMs } = resolveRange(opts);
    const rng = typeof opts?.rngFn === "function" ? opts.rngFn : (typeof rt._humanPaceRng === "function" ? rt._humanPaceRng : Math.random);
    const rawSample = Number(rng());
    const unit = Number.isFinite(rawSample) ? Math.min(0.999999999999, Math.max(0, rawSample)) : 0.5;
    return Math.round(minMs + unit * (maxMs - minMs));
  };
  const sleepWithRt = async (ms, explicitSleepFn = null) => {
    const delay = Math.max(0, Number(ms) || 0);
    if (typeof explicitSleepFn === "function") return await explicitSleepFn(delay);
    if (typeof rt._chipDom?.sleepMs === "function") return await rt._chipDom.sleepMs(delay);
    if (typeof rt.sleepMs === "function") return await rt.sleepMs(delay);
    if (typeof rt.sleep === "function") return await rt.sleep(delay);
    const st = typeof win?.setTimeout === "function" ? win.setTimeout.bind(win) : setTimeout;
    return await new Promise((r) => st(r, delay));
  };
  const dwellHumanPace = async (phase = "step", opts = {}) => {
    const label = String(phase || "step");
    const delayMs = sampleDelayMs(opts);
    if (delayMs <= 0) return { waited: false, delayMs: 0, phase: label, skipped: true };
    await sleepWithRt(delayMs, opts?.sleepFn);
    if (typeof opts?.onDwell === "function") opts.onDwell({ phase: label, delayMs });
    return { waited: true, delayMs, phase: label, skipped: false };
  };
  const api = { DEFAULT_MIN_MS, DEFAULT_MAX_MS, resolveRange, sampleDelayMs, dwellHumanPace };
  return Object.assign(rt, { _humanPace: api, dwellHumanPace });
}

const _PACE_STAGES = [_installHumanPaceClockStage];

/** Generates jittered 1.2-2.6s human dwell delays across MV3 service-worker and MAIN-world steps. */
export class HumanPaceClock {
  static DEFAULT_MIN_MS = 1200;
  static DEFAULT_MAX_MS = 2600;
  static PHASE_LABELS = Object.freeze([
    "cold_tab_ready",
    "picker_sync",
    "upload",
    "prompt_fill",
    "send",
  ]);

  /** Initializes a reusable dwell clock with optional range, rngFn, sleepFn, and skip defaults. */
  constructor(opts = {}) {
    const range = HumanPaceClock.resolveRange(opts);
    this.minMs = range.minMs;
    this.maxMs = range.maxMs;
    this.skipHumanPace = opts.skipHumanPace === true || opts.humanPace === false;
    this.rngFn = typeof opts.rngFn === "function" ? opts.rngFn : null;
    this.sleepFn = typeof opts.sleepFn === "function" ? WorkerTimer.bindHostFn(opts.sleepFn, globalThis) : null;
    this.onDwell = typeof opts.onDwell === "function" ? opts.onDwell : null;
  }

  /** Resolves normalized [minMs, maxMs] dwell bounds defaulting to 1200-2600ms. */
  static resolveRange(opts = null) {
    const rawRange = opts?.dwellRangeMs;
    const rawMin = Array.isArray(rawRange)
      ? rawRange[0]
      : (rawRange?.minMs ?? rawRange?.min ?? opts?.minMs ?? opts?.humanPaceMinMs);
    const rawMax = Array.isArray(rawRange)
      ? rawRange[1]
      : (rawRange?.maxMs ?? rawRange?.max ?? opts?.maxMs ?? opts?.humanPaceMaxMs);
    const minMs = Number.isFinite(Number(rawMin)) && Number(rawMin) >= 0
      ? Math.round(Number(rawMin))
      : HumanPaceClock.DEFAULT_MIN_MS;
    const maxCand = Number.isFinite(Number(rawMax)) && Number(rawMax) >= 0
      ? Math.round(Number(rawMax))
      : HumanPaceClock.DEFAULT_MAX_MS;
    return { minMs, maxMs: Math.max(minMs, maxCand) };
  }

  /** Samples a jittered integer dwell duration in milliseconds, or 0 when skipped. */
  static sampleDelayMs(opts = null) {
    if (opts?.skipHumanPace === true || opts?.humanPace === false) return 0;
    const fixed = opts?.dwellMs ?? opts?.fixedDelayMs;
    if (fixed !== undefined && fixed !== null) {
      const n = Number(fixed);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    }
    const { minMs, maxMs } = HumanPaceClock.resolveRange(opts);
    const rng = typeof opts?.rngFn === "function" ? opts.rngFn : Math.random;
    const raw = Number(rng());
    const unit = Number.isFinite(raw) ? Math.min(0.999999999999, Math.max(0, raw)) : 0.5;
    return Math.round(minMs + unit * (maxMs - minMs));
  }

  /** Awaits a jittered 1.2-2.6s dwell delay for phase using injectable sleep or WorkerTimer. */
  static async dwell(phase = "step", opts = {}) {
    const label = String(phase || "step");
    const delayMs = HumanPaceClock.sampleDelayMs(opts);
    if (delayMs <= 0) return { waited: false, delayMs: 0, phase: label, skipped: true };
    if (typeof opts?.sleepFn === "function") {
      await WorkerTimer.bindHostFn(opts.sleepFn, globalThis)(delayMs);
    } else if (typeof opts?.runtime?._chipDom?.sleepMs === "function") {
      await opts.runtime._chipDom.sleepMs(delayMs);
    } else if (typeof opts?.runtime?.sleepMs === "function") {
      await opts.runtime.sleepMs(delayMs);
    } else {
      await WorkerTimer.sleep(delayMs);
    }
    if (typeof opts?.onDwell === "function") opts.onDwell({ phase: label, delayMs });
    return { waited: true, delayMs, phase: label, skipped: false };
  }

  /** Samples a jittered dwell duration using instance defaults merged with overrides. */
  sampleDelayMs(overrides = {}) {
    return HumanPaceClock.sampleDelayMs(this._mergeOpts(overrides));
  }

  /** Awaits a jittered dwell delay for phase using instance defaults merged with overrides. */
  async dwell(phase = "step", overrides = {}) {
    return await HumanPaceClock.dwell(phase, this._mergeOpts(overrides));
  }

  /** Returns the zero-closure MAIN-world human-pace bootstrap function. */
  static getMainWorldBootstrap() {
    return _installHumanPaceClockStage;
  }

  /** Returns the ordered array of zero-closure MAIN-world human-pace bootstrap functions. */
  static getMainWorldBootstraps() {
    return _PACE_STAGES.slice();
  }

  /** Installs rt.dwellHumanPace onto targetRt or window in the current context. */
  static installInCurrentContext(targetRt = null) {
    const rt = targetRt || (
      typeof globalThis.window !== "undefined" && globalThis.window
        ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {})
        : {}
    );
    for (const stageFn of _PACE_STAGES) stageFn(rt);
    return rt;
  }

  _mergeOpts(overrides = {}) {
    return {
      minMs: this.minMs,
      maxMs: this.maxMs,
      skipHumanPace: this.skipHumanPace,
      rngFn: this.rngFn,
      sleepFn: this.sleepFn,
      onDwell: this.onDwell,
      ...(overrides || {}),
    };
  }
}
