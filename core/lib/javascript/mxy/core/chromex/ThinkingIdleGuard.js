/** Guards pre-output thinking holds, phantom Stop latches, and DOM readiness. */

import { WebTurnReadinessMonitor } from "./WebTurnReadinessMonitor.js";

const COMPLETED_THOUGHT_DURATION_RE =
  /\b(?:thought\s+for\s+\d+(?:\.\d+)?\s*(?:s|sec|secs|second|seconds|m|min|mins|minute|minutes)|thinking\s+complete|finished\s+thinking)\b/i;

const SETTLED_ERROR_STUB_RE =
  /\b(?:i\s+seem\s+to\s+be\s+encountering\s+an\s+error|an\s+error\s+occurred|encounter(?:ing|ed)\s+an\s+error|something\s+went\s+wrong|stopped(?:\s+generating)?\s+unexpectedly|can\s+i\s+try\s+something\s+else|could\s+you\s+try\s+again|having\s+a\s+hard\s+time\s+fulfilling\s+your\s+request|can\s+i\s+help\s+you\s+with\s+something\s+else)\b/i;

/** Evaluates 600s pre-output thinking holds and structural DOM readiness. */
export class ThinkingIdleGuard {
  static PRE_OUTPUT_THINKING_CAP_MS = 600000;
  static SAFETY_BACKSTOP_MS = 600000;
  static POST_OUTPUT_THOUGHT_STALL_MS = 15000;
  static PHANTOM_STOP_AUTO_HEAL_MS = 6000;
  static ERROR_STOP_AUTO_CLEAR_MS = 2000;
  static MAX_ERROR_STUB_CHARS = 300;

  /** Binds ThinkingIdleGuard onto a GeminiPageStateMonitor class seam. */
  static bindMonitor(monitorCls) {
    if (monitorCls && (typeof monitorCls === "function" || typeof monitorCls === "object")) {
      monitorCls._thinkingGuard = ThinkingIdleGuard;
    }
    return monitorCls;
  }

  /** Binds a host callable to its owning receiver to prevent Illegal invocation. */
  static bindHostCallable(fn, receiver = globalThis) {
    return WebTurnReadinessMonitor.bindHostCallable(fn, receiver);
  }

  /** Returns true when headerText indicates a completed thought duration. */
  static hasCompletedDuration(headerText = "") {
    return COMPLETED_THOUGHT_DURATION_RE.test(String(headerText || "").trim());
  }

  /** Evaluates active pre-output (600s) and post-output (15s) thinking. */
  static evaluateThinking({
    hasThoughtsContainer = false,
    thoughtHeaderText = "",
    hasBottomActionBar = false,
    ariaBusy = false,
    hasProgressSpinner = false,
    visibleChars = 0,
    stopVisible = false,
    hasExplicitError = false,
    stalledMs = 0,
    maxPreOutputStallMs = ThinkingIdleGuard.PRE_OUTPUT_THINKING_CAP_MS,
    maxPostOutputStallMs = ThinkingIdleGuard.POST_OUTPUT_THOUGHT_STALL_MS,
  } = {}) {
    const completedDuration =
      ThinkingIdleGuard.hasCompletedDuration(thoughtHeaderText);
    if (hasExplicitError) {
      return { thinkingActive: false, completedDuration };
    }
    if (ariaBusy || hasProgressSpinner) {
      return { thinkingActive: true, completedDuration };
    }
    if (!hasThoughtsContainer || completedDuration || hasBottomActionBar) {
      return { thinkingActive: false, completedDuration };
    }
    const vis = Math.max(0, Number(visibleChars) || 0);
    const stall = Math.max(0, Number(stalledMs) || 0);
    if (vis === 0) {
      const preCap = Number.isFinite(Number(maxPreOutputStallMs))
        ? Math.max(0, Number(maxPreOutputStallMs))
        : ThinkingIdleGuard.PRE_OUTPUT_THINKING_CAP_MS;
      return { thinkingActive: stall < preCap, completedDuration: false };
    }
    const postCap = Number.isFinite(Number(maxPostOutputStallMs))
      ? Math.max(0, Number(maxPostOutputStallMs))
      : ThinkingIdleGuard.POST_OUTPUT_THOUGHT_STALL_MS;
    if (!stopVisible || stall >= postCap) {
      return { thinkingActive: false, completedDuration };
    }
    return { thinkingActive: true, completedDuration: false };
  }

  /** Returns true when text contains a settled Context Telemetry footer. */
  static hasTelemetryFooter(text = "") {
    const raw = String(text || "");
    if (!raw) return false;
    return /(?:(?:^|\n)\s*(?:\uD83D\uDCCA\s*)?Context\s+Telemetry\s*\||\bContext\s+Telemetry\s*\|\s*Turn\s*:)/i.test(raw);
  }

  /** Returns true when text is a short non-code canned Neon or platform error stub. */
  static isSettledErrorStubText(text = "", { hasCodeBlocks = false } = {}) {
    const clean = String(text || "").trim();
    if (!clean || hasCodeBlocks || clean.length > ThinkingIdleGuard.MAX_ERROR_STUB_CHARS) {
      return false;
    }
    if (/\x60{3,}/.test(clean)) return false;
    return SETTLED_ERROR_STUB_RE.test(clean);
  }

  /** Returns true when a phantom or error-stub Stop latch clears with zero char delta. */
  static canClearPhantomStop({
    stopVisible = false,
    hasBottomActionBar = false,
    hasTurnTelemetry = false,
    hasTelemetryFooter = false,
    hasTelemetry = false,
    hasExplicitError = false,
    hasCodeBlocks = false,
    cleanTurnText = "",
    turnText = "",
    thinkingActive = false,
    uploadInProgress = false,
    replaySendActive = false,
    zeroDeltaMs = 0,
    minIdleMs = ThinkingIdleGuard.PHANTOM_STOP_AUTO_HEAL_MS,
    minErrorIdleMs = ThinkingIdleGuard.ERROR_STOP_AUTO_CLEAR_MS,
  } = {}) {
    if (!stopVisible || uploadInProgress || replaySendActive) return false;
    const safeZeroMs = Math.max(0, Number(zeroDeltaMs) || 0);
    const hasSettledError = Boolean(
      hasExplicitError ||
        ThinkingIdleGuard.isSettledErrorStubText(cleanTurnText || turnText, { hasCodeBlocks })
    );
    if (hasSettledError) {
      const reqErrMs = Number.isFinite(Number(minErrorIdleMs))
        ? Math.max(0, Number(minErrorIdleMs))
        : ThinkingIdleGuard.ERROR_STOP_AUTO_CLEAR_MS;
      return safeZeroMs >= reqErrMs;
    }
    const hasCompletion = Boolean(
      hasBottomActionBar ||
        hasTurnTelemetry ||
        hasTelemetryFooter ||
        hasTelemetry ||
        ThinkingIdleGuard.hasTelemetryFooter(cleanTurnText || turnText)
    );
    if (!hasCompletion || thinkingActive) return false;
    const reqMs = Number.isFinite(Number(minIdleMs))
      ? Math.max(ThinkingIdleGuard.PHANTOM_STOP_AUTO_HEAL_MS, Number(minIdleMs))
      : ThinkingIdleGuard.PHANTOM_STOP_AUTO_HEAL_MS;
    return safeZeroMs >= reqMs;
  }

  /** Evaluates whether a stalled stream, baseline, or error-stub Stop latch can auto-heal. */
  static canAutoHealStream({
    stopVisible = false,
    explicitStoppedOrAbort = false,
    hasBottomActionBar = false,
    hasTurnTelemetry = false,
    hasTelemetryFooter = false,
    hasTelemetry = false,
    hasExplicitError = false,
    hasCodeBlocks = false,
    cleanTurnText = "",
    turnText = "",
    thinkingActive = false,
    uploadInProgress = false,
    replaySendActive = false,
    visibleChars = 0,
    hasNewModelTurn = false,
    zeroDeltaMs = 0,
    staleStreamAutoHealMs = ThinkingIdleGuard.PHANTOM_STOP_AUTO_HEAL_MS,
    minErrorIdleMs = ThinkingIdleGuard.ERROR_STOP_AUTO_CLEAR_MS,
  } = {}) {
    if (uploadInProgress || replaySendActive) return false;
    const safeZeroMs = Math.max(0, Number(zeroDeltaMs) || 0);
    const errorStopCleared = Boolean(
      stopVisible &&
        ThinkingIdleGuard.canClearPhantomStop({
          stopVisible,
          hasExplicitError,
          hasCodeBlocks,
          cleanTurnText,
          turnText,
          thinkingActive: false,
          uploadInProgress,
          replaySendActive,
          zeroDeltaMs: safeZeroMs,
          minErrorIdleMs,
        })
    );
    if (errorStopCleared) return true;
    if (thinkingActive) return false;
    const healMs = Number.isFinite(Number(staleStreamAutoHealMs))
      ? Math.max(0, Number(staleStreamAutoHealMs))
      : ThinkingIdleGuard.PHANTOM_STOP_AUTO_HEAL_MS;
    if (safeZeroMs < healMs) return false;
    const phantomStopCleared = ThinkingIdleGuard.canClearPhantomStop({
      stopVisible,
      hasBottomActionBar,
      hasTurnTelemetry,
      hasTelemetryFooter,
      hasTelemetry,
      cleanTurnText,
      turnText,
      thinkingActive,
      uploadInProgress,
      replaySendActive,
      zeroDeltaMs: safeZeroMs,
      minIdleMs: healMs,
    });
    if (stopVisible && !explicitStoppedOrAbort && !phantomStopCleared) {
      return false;
    }
    const vis = Math.max(0, Number(visibleChars) || 0);
    return Boolean(
      vis > 0 ||
        hasNewModelTurn ||
        phantomStopCleared ||
        (stopVisible && explicitStoppedOrAbort)
    );
  }

  /** Normalizes raw or poll signals into structural DOM readiness fields. */
  static normalizeStructuralSignals(raw = {}, opts = {}) {
    return WebTurnReadinessMonitor.normalizeSignals(raw, opts);
  }

  /** Evaluates structural DOM turn readiness with the 600s safety backstop. */
  static evaluateStructuralReadiness(raw = {}, opts = {}) {
    return WebTurnReadinessMonitor.evaluateReadiness(raw, {
      safetyBackstopMs: ThinkingIdleGuard.SAFETY_BACKSTOP_MS,
      phantomStopGraceMs: ThinkingIdleGuard.PHANTOM_STOP_AUTO_HEAL_MS,
      ...opts,
    });
  }

  /** Returns true when pageState is IDLE or COMPLETE for picker checks. */
  static isPickerIdlePageState(pageState = "") {
    const norm = String(pageState || "").trim().toUpperCase();
    return norm === "IDLE" || norm === "COMPLETE";
  }
}
