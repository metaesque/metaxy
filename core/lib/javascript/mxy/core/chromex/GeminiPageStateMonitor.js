import { ThinkingIdleGuard } from "./ThinkingIdleGuard.js";

/** Stateful canonical page-state monitor, baseline advancement evaluator, and non-code quota classifier for Gemini tabs. */

const COMPLETED_THOUGHT_DURATION_RE =
  /\b(?:thought\s+for\s+\d+(?:\.\d+)?\s*(?:s|sec|secs|second|seconds|m|min|mins|minute|minutes)|thinking\s+complete|finished\s+thinking)\b/i;

const OUTSIDE_QUOTA_ALERT_RE =
  /\b(?:you(?:'ve| have)\s+reached\s+your|usage\s+limit|rate\s+limit|quota(?:\s+exceeded|\s+limit|\s+reached)?|too\s+many\s+requests|limit\s+reached|try\s+again\s+after|upgrade\s+to\s+google\s+ai)\b/i;

const SHORT_REFUSAL_QUOTA_RE =
  /\b(?:you(?:'ve| have)\s+reached\s+your|usage\s+limit|rate\s+limit|quota\s+(?:exceeded|limit|reached)|too\s+many\s+requests|limit\s+reached|try\s+again\s+after|upgrade\s+to\s+google\s+ai)\b/i;

const SHORT_STREAM_ERROR_RE =
  /\b(?:an\s+error\s+occurred|encounter(?:ing|ed)\s+an\s+error|something\s+went\s+wrong|stopped(?:\s+generating)?\s+unexpectedly|can\s+i\s+try\s+something\s+else|could\s+you\s+try\s+again)\b/i;

const UPLOAD_SESSION_ERR_RE =
  /\b(?:upload(?:\s+session)?\s+(?:failed|error|expired|interrupted|timed\s+out)|(?:couldn't|could\s+not|failed\s+to|unable\s+to)\s+(?:upload|attach|process\s+(?:the\s+)?file)|file\s+upload\s+(?:failed|error)|(?:upload|attachment)\s+session\s+expired|re-?upload|try\s+uploading\s+again)\b/i;

const QUOTA_TIER_ERR_RE =
  /\b(?:you(?:'ve| have)\s+reached\s+your\s+(?:daily|monthly|pro|ultra|advanced|thinking|usage|model|carbon|gemini)?\s*(?:usage\s+|message\s+|prompt\s+)?limit|usage\s+limit|quota\s+(?:exceeded|limit|reached|exhausted)|daily\s+limit|upgrade\s+to\s+google\s+ai|try\s+again\s+after\s+\d)\b/i;

const RATE_BURST_ERR_RE =
  /\b(?:too\s+many\s+requests|rate\s+limit|(?:sending|sent)\s+(?:messages|requests|prompts)\s+too\s+(?:fast|quickly)|slow\s+down|try\s+again\s+in\s+(?:\d+\s*(?:s|sec|secs|second|seconds|m|min|mins|minute|minutes)|a\s+(?:moment|few\s+seconds|minute))|try\s+again\s+shortly|high\s+demand(?:\s+right\s+now)?)\b/i;

const STOPPED_OR_ABORT_RE =
  /\b(?:you\s+stopped\s+this\s+response|(?:response|generation|stream)\s+(?:was\s+)?(?:stopped|aborted|canceled|cancelled)(?!\s+unexpectedly)|stopped\s+by\s+user|request\s+aborted)\b/i;

const FAST_QUOTA_BADGE_RE = /\b(?:flash|lite|quick\s+answers)\b/i;

const HARD_STOP_REFUSAL_RE =
  /^\s*(?:#+\s*)?(?:\*\*)?HARD(?:\s|_|-)+STOP\s*(?:\u2014|\u2013|-|:)/i;

/** Tracks canonical Gemini DOM lifecycle states, turn baselines, collapsed thinking, and strict non-code quota signals. */
export class GeminiPageStateMonitor {
  static STATES = Object.freeze({
    IDLE: "IDLE",
    UPLOADING: "UPLOADING",
    SUBMITTED_PRE_MOUNT: "SUBMITTED_PRE_MOUNT",
    THINKING: "THINKING",
    STREAMING: "STREAMING",
    COMPLETE: "COMPLETE",
    ERROR_QUOTA: "ERROR_QUOTA",
    ERROR_QUOTA_TIER: "ERROR_QUOTA_TIER",
    ERROR_RATE_BURST: "ERROR_RATE_BURST",
    ERROR_UPLOAD_SESSION: "ERROR_UPLOAD_SESSION",
    ERROR_STREAM: "ERROR_STREAM",
  });

  static PICKER_STATUS = Object.freeze({
    VERIFIED: "VERIFIED",
    QUOTA_DOWNGRADED: "QUOTA_DOWNGRADED",
    UNVERIFIED_PICKER_UI: "UNVERIFIED_PICKER_UI",
    EDITOR_BUSY: "EDITOR_BUSY",
  });

  static MAX_REFUSAL_CHARS = 300;
  static MAX_TRANSITION_HISTORY = 32;

  /** Returns the default 2500ms character-velocity streaming tail window. */
  static get DEFAULT_CHAR_VELOCITY_WINDOW_MS() {
    return 2500;
  }

  /** Initializes stateful monitor counters, velocity/auto-heal windows, and transition history. */
  constructor(opts = {}) {
    const boundNow = ThinkingIdleGuard.bindHostCallable(
      opts.nowFn,
      opts.nowReceiver || opts.win || globalThis
    );
    this._nowFn = boundNow || (() => Date.now());
    this.charVelocityWindowMs =
      opts.charVelocityWindowMs !== undefined && Number.isFinite(Number(opts.charVelocityWindowMs))
        ? Math.max(0, Number(opts.charVelocityWindowMs))
        : GeminiPageStateMonitor.DEFAULT_CHAR_VELOCITY_WINDOW_MS;
    this.staleStreamAutoHealMs =
      opts.staleStreamAutoHealMs !== undefined && Number.isFinite(Number(opts.staleStreamAutoHealMs))
        ? Math.max(0, Number(opts.staleStreamAutoHealMs))
        : GeminiPageStateMonitor.DEFAULT_STALE_STREAM_AUTO_HEAL_MS;
    this._nextUidSeq = 1;
    this._nodeUidMap = typeof WeakMap === "function" ? new WeakMap() : null;
    this.currentState = GeminiPageStateMonitor.STATES.IDLE;
    this.lastUpdatedAt = 0;
    this.activeSubmissionBaseline = null;
    this._activeBaseline = null;
    this.lastRollbackTelemetry = null;
    this.transitions = [];
    this._lastObservedTurnKey = "";
    this._lastVisibleChars = null;
    this._lastThoughtChars = null;
    this._lastCharAdvanceAt = null;
    this._zeroDeltaSinceAt = null;
  }

  /** Returns the default 6000ms zero-delta auto-heal window for wedged baselines and streams. */
  static get DEFAULT_STALE_STREAM_AUTO_HEAL_MS() {
    return 6000;
  }

  /** Assigns or reads a stable monotonic turn UID on a user-query or model-response DOM node. */
  ensureNodeTurnUid(node, prefix = "t") {
    if (!node || typeof node !== "object") return "";
    const attrName = "data-wmc-turn-uid";
    if (typeof node.getAttribute === "function") {
      const existingAttr = node.getAttribute(attrName);
      if (existingAttr) return String(existingAttr);
    }
    if (this._nodeUidMap && this._nodeUidMap.has(node)) {
      return this._nodeUidMap.get(node);
    }
    if (typeof node.__wmcTurnUid === "string" && node.__wmcTurnUid) {
      return node.__wmcTurnUid;
    }

    const cleanPrefix = prefix ? String(prefix) : "t";
    const assigned = cleanPrefix + "-" + String(this._nextUidSeq++);
    if (typeof node.setAttribute === "function") {
      try {
        node.setAttribute(attrName, assigned);
      } catch (_) {}
    }
    if (this._nodeUidMap) {
      try {
        this._nodeUidMap.set(node, assigned);
      } catch (_) {}
    } else {
      try {
        node.__wmcTurnUid = assigned;
      } catch (_) {}
    }
    return assigned;
  }

  /** Extracts a server or Angular message identifier from a turn element or its immediate children if present. */
  static extractNodeMessageId(node) {
    if (!node || typeof node !== "object") return "";
    const idAttrs = [
      "data-message-id",
      "data-turn-id",
      "data-response-id",
      "data-query-id",
      "id",
    ];
    if (typeof node.getAttribute === "function") {
      for (const attr of idAttrs) {
        const val = String(node.getAttribute(attr) || "").trim();
        if (val) return val;
      }
    }
    if (typeof node.querySelector === "function") {
      try {
        const child = node.querySelector("[data-message-id], [data-turn-id], [data-response-id]");
        if (child && typeof child.getAttribute === "function") {
          for (const attr of ["data-message-id", "data-turn-id", "data-response-id"]) {
            const val = String(child.getAttribute(attr) || "").trim();
            if (val) return val;
          }
        }
      } catch (_) {}
    }
    return "";
  }

  /** Builds a deterministic turn fingerprint with UID, message ID, and text. */
  static buildTurnFingerprint({ count = 0, uid = "", messageId = "", cleanText = "" } = {}) {
    const safeCount = Math.max(0, Number(count) || 0);
    const text = String(cleanText || "");
    if (safeCount === 0) return { count: 0, uid: "", messageId: "", head: "", tail: "", length: 0 };
    return {
      count: safeCount,
      uid: String(uid || ""),
      messageId: String(messageId || ""),
      head: text.slice(0, 120),
      tail: text.slice(-160),
      length: text.length,
    };
  }

  /** Evaluates whether a new user or model turn mounted relative to baseline. */
  static evaluateBaselineAdvancement(baseline = {}, current = {}) {
    const base = baseline && typeof baseline === "object" ? baseline : {};
    const cur = current && typeof current === "object" ? current : {};
    const prevUserCount = Number.isFinite(Number(base.userCount)) ? Number(base.userCount) : 0;
    const prevModelCount = Number.isFinite(Number(base.modelCount)) ? Number(base.modelCount) : 0;
    const curUserCount = Number.isFinite(Number(cur.userCount)) ? Number(cur.userCount) : 0;
    const curModelCount = Number.isFinite(Number(cur.modelCount)) ? Number(cur.modelCount) : 0;
    const baseUserFp = base.lastUserFp && typeof base.lastUserFp === "object" ? base.lastUserFp : {};
    const curUserFp = cur.lastUserFp && typeof cur.lastUserFp === "object" ? cur.lastUserFp : {};
    const baseModelFp = base.lastTurnFp && typeof base.lastTurnFp === "object" ? base.lastTurnFp : {};
    const curModelFp = cur.lastTurnFp && typeof cur.lastTurnFp === "object" ? cur.lastTurnFp : {};

    const baseUserUid = String(base.lastUserUid || baseUserFp.uid || "");
    const curUserUid = String(cur.lastUserUid || curUserFp.uid || "");
    const baseUserMsgId = String(base.lastUserMessageId || baseUserFp.messageId || "");
    const curUserMsgId = String(cur.lastUserMessageId || curUserFp.messageId || "");
    let hasNewUserTurn = curUserCount > prevUserCount;
    if (!hasNewUserTurn && curUserCount > 0) {
      if (baseUserUid && curUserUid && curUserUid !== baseUserUid) hasNewUserTurn = true;
      else if (baseUserMsgId && curUserMsgId && curUserMsgId !== baseUserMsgId) hasNewUserTurn = true;
      else if (!baseUserUid && !baseUserMsgId && prevUserCount > 0 && baseUserFp.head && curUserFp.head && curUserFp.head !== baseUserFp.head) {
        hasNewUserTurn = true;
      }
    }

    const baseModelUid = String(base.lastModelUid || baseModelFp.uid || "");
    const curModelUid = String(cur.lastModelUid || curModelFp.uid || "");
    const baseModelMsgId = String(base.lastModelMessageId || baseModelFp.messageId || "");
    const curModelMsgId = String(cur.lastModelMessageId || curModelFp.messageId || "");
    let hasNewModelTurn = curModelCount > prevModelCount;
    if (!hasNewModelTurn && curModelCount > 0) {
      if (baseModelUid && curModelUid && curModelUid !== baseModelUid) hasNewModelTurn = true;
      else if (baseModelMsgId && curModelMsgId && curModelMsgId !== baseModelMsgId) hasNewModelTurn = true;
      else if (!baseModelUid && !baseModelMsgId && prevModelCount > 0 && baseModelFp.head && curModelFp.head && !curModelFp.head.startsWith(baseModelFp.head.slice(0, 48))) {
        hasNewModelTurn = true;
      }
    }
    return { hasNewUserTurn, hasNewModelTurn };
  }

  /** Returns true when thought header text reports completed duration. */
  static hasCompletedThoughtDurationLabel(headerText = "") {
    if (GeminiPageStateMonitor._thinkingGuard) {
      return GeminiPageStateMonitor._thinkingGuard.hasCompletedDuration(headerText);
    }
    return COMPLETED_THOUGHT_DURATION_RE.test(String(headerText || "").trim());
  }

  /** Evaluates whether a turn is actively reasoning in thoughts or spinner. */
  static evaluateThinkingActivity(opts = {}) {
    if (GeminiPageStateMonitor._thinkingGuard) {
      return GeminiPageStateMonitor._thinkingGuard.evaluateThinking(opts);
    }
    const {
      hasThoughtsContainer = false,
      thoughtHeaderText = "",
      hasBottomActionBar = false,
      ariaBusy = false,
      hasProgressSpinner = false,
      visibleChars = 0,
      stopVisible = false,
      hasExplicitError = false,
      stalledMs = 0,
    } = opts || {};
    const completedDuration =
      GeminiPageStateMonitor.hasCompletedThoughtDurationLabel(thoughtHeaderText);
    if (hasExplicitError) return { thinkingActive: false, completedDuration };
    if (ariaBusy || hasProgressSpinner) return { thinkingActive: true, completedDuration };
    if (!hasThoughtsContainer || completedDuration || hasBottomActionBar) {
      return { thinkingActive: false, completedDuration };
    }
    const vis = Math.max(0, Number(visibleChars) || 0);
    const stall = Math.max(0, Number(stalledMs) || 0);
    const done = vis === 0 ? stall >= 180000 : !stopVisible || stall >= 15000;
    return { thinkingActive: !done, completedDuration: false };
  }

  /** Returns true when cleanText begins with an explicit AGENTS.md HARD STOP refusal banner. */
  static isHardStopRefusal(cleanText = "") {
    const txt = String(cleanText || "");
    if (!txt || txt.length > 2000) return false;
    return HARD_STOP_REFUSAL_RE.test(txt);
  }

  static _hasStoppedOrAbortBanner({
    alertTexts = [],
    clean = "",
    outsideCodeText = "",
    effectiveHasCode = false,
  } = {}) {
    if (alertTexts.some((t) => STOPPED_OR_ABORT_RE.test(t))) return true;
    const rawNonCode = effectiveHasCode
      ? String(outsideCodeText || "").replace(/`{3,}[\s\S]*?`{3,}/g, " ").trim()
      : clean;
    if (!rawNonCode) return false;
    const lines = rawNonCode
      .split(/\r?\n/)
      .map((ln) => ln.replace(/[.!]+/g, "").trim())
      .filter(Boolean);
    const tailLine = lines.length > 0 ? lines[lines.length - 1] : "";
    if (tailLine && tailLine.length <= 48 && STOPPED_OR_ABORT_RE.test(tailLine)) {
      return true;
    }
    return rawNonCode.length <= 80 && STOPPED_OR_ABORT_RE.test(rawNonCode);
  }

  /** Disambiguates upload-session, rate-burst, quota-tier, and stream errors. */
  static classifyQuotaAndStreamErrors(opts = {}) {
    const {
      outsideAlertTexts = [], turnAlertTexts = [], cleanTurnText = "", outsideCodeText = "",
      hasCodeBlocks = false, closedModeSummary = "", hasNewModelTurn = false, stopVisible = false,
      thinkingActive = false, stoppedBannerDetected: explicitStoppedFlag = false, abortBannerDetected = false,
    } = opts || {};
    const outsideList = Array.isArray(outsideAlertTexts) ? outsideAlertTexts : [];
    const turnAlerts = Array.isArray(turnAlertTexts) ? turnAlertTexts : [];
    const alertTexts = [];
    for (const raw of outsideList.concat(turnAlerts)) {
      const trimmed = String(raw || "").replace(/\s+/g, " ").trim();
      if (trimmed && !alertTexts.includes(trimmed)) alertTexts.push(trimmed);
    }
    const verbatimAlertText = alertTexts.join(" | ");
    const clean = String(cleanTurnText || "").trim();
    const effectiveHasCode = Boolean(hasCodeBlocks || /`{3,}/.test(clean));
    const isShortCodeFreeTurn = Boolean(
      hasNewModelTurn && !stopVisible && !thinkingActive && !effectiveHasCode &&
      clean.length > 0 && clean.length < GeminiPageStateMonitor.MAX_REFUSAL_CHARS
    );
    const uploadSessionErrorDetected = Boolean(
      alertTexts.some((t) => UPLOAD_SESSION_ERR_RE.test(t)) ||
      (isShortCodeFreeTurn && UPLOAD_SESSION_ERR_RE.test(clean))
    );
    const fastBadgeRefusalHit = isShortCodeFreeTurn &&
      FAST_QUOTA_BADGE_RE.test(String(closedModeSummary || "")) && SHORT_STREAM_ERROR_RE.test(clean);
    const quotaTierDetected = Boolean(
      !uploadSessionErrorDetected &&
      (alertTexts.some((t) => QUOTA_TIER_ERR_RE.test(t)) ||
        (isShortCodeFreeTurn && QUOTA_TIER_ERR_RE.test(clean)) || fastBadgeRefusalHit)
    );
    const rateBurstDetected = Boolean(
      !uploadSessionErrorDetected && !quotaTierDetected &&
      (alertTexts.some((t) => RATE_BURST_ERR_RE.test(t) || OUTSIDE_QUOTA_ALERT_RE.test(t)) ||
        (isShortCodeFreeTurn && (RATE_BURST_ERR_RE.test(clean) || SHORT_REFUSAL_QUOTA_RE.test(clean))))
    );
    const quotaErrorDetected = Boolean(quotaTierDetected || rateBurstDetected);
    const stoppedBannerDetected = Boolean(
      explicitStoppedFlag || abortBannerDetected ||
      GeminiPageStateMonitor._hasStoppedOrAbortBanner({ alertTexts, clean, outsideCodeText, effectiveHasCode })
    );
    const wedgedStopDetected = Boolean(!uploadSessionErrorDetected && !quotaErrorDetected && stopVisible && stoppedBannerDetected);
    const hardStopDetected = Boolean(hasNewModelTurn && GeminiPageStateMonitor.isHardStopRefusal(clean));
    const inlineErrorDetected = Boolean(
      hardStopDetected || wedgedStopDetected ||
      (isShortCodeFreeTurn && (SHORT_STREAM_ERROR_RE.test(clean) || quotaErrorDetected || uploadSessionErrorDetected))
    );
    const streamErrorDetected = Boolean(
      !uploadSessionErrorDetected && !quotaErrorDetected &&
      (wedgedStopDetected || (!stopVisible && !thinkingActive && (alertTexts.length > 0 || (inlineErrorDetected && !hardStopDetected))))
    );
    const S = GeminiPageStateMonitor.STATES;
    const errorState = uploadSessionErrorDetected ? S.ERROR_UPLOAD_SESSION
      : rateBurstDetected ? S.ERROR_RATE_BURST
      : quotaTierDetected ? S.ERROR_QUOTA_TIER
      : streamErrorDetected ? S.ERROR_STREAM : null;
    return {
      alertTexts, verbatimAlertText, uploadSessionErrorDetected, quotaTierDetected, rateBurstDetected,
      quotaErrorDetected, stoppedBannerDetected, wedgedStopDetected, hardStopDetected,
      inlineErrorDetected, streamErrorDetected, errorState,
    };
  }

  /** Computes pre-mount rollback telemetry including wiped chips and alerts. */
  static evaluatePreMountRollback(opts = {}) {
    const {
      wasPreMount = false, hasNewUserTurn = false, hasNewModelTurn = false, stopVisible = false,
      thinkingActive = false, uploadInProgress = false, replaySendActive = false, editorChars = 0,
      stagedChipCount = 0, currentChipCount = 0, outsideAlertTexts = [], turnAlertTexts = [],
    } = opts || {};
    const safeEditorChars = Math.max(0, Number(editorChars) || 0);
    const safeStagedChips = Math.max(0, Number(stagedChipCount) || 0);
    const safeCurrentChips = Math.max(0, Number(currentChipCount) || 0);
    const alertTexts = [];
    for (const raw of (Array.isArray(outsideAlertTexts) ? outsideAlertTexts : []).concat(
      Array.isArray(turnAlertTexts) ? turnAlertTexts : []
    )) {
      const trimmed = String(raw || "").replace(/\s+/g, " ").trim();
      if (trimmed && !alertTexts.includes(trimmed)) alertTexts.push(trimmed);
    }
    const rollbackAlertText = alertTexts.join(" | ");
    const quiescentPreMount = Boolean(
      !hasNewModelTurn && !stopVisible && !thinkingActive && !uploadInProgress && !replaySendActive
    );
    const wipedChipCount = quiescentPreMount ? Math.max(0, safeStagedChips - safeCurrentChips) : 0;
    const rolledBack = Boolean(
      quiescentPreMount && (alertTexts.length > 0 || (wasPreMount && !hasNewUserTurn) ||
      (!hasNewUserTurn && safeEditorChars > 0 && wipedChipCount > 0))
    );
    return {
      rolledBack, restoredEditorChars: quiescentPreMount ? safeEditorChars : 0,
      stagedChipCount: safeStagedChips, currentChipCount: safeCurrentChips,
      wipedChipCount, alertTexts, rollbackAlertText,
    };
  }

  /** Derives canonical page state from DOM signals, errors, and baseline. */
  static deriveCanonicalState(opts = {}) {
    const {
      hasBaseline = false, uploadInProgress = false, replaySendActive = false,
      hasNewUserTurn = false, hasNewModelTurn = false, stopVisible = false,
      thinkingActive = false, charVelocityActive = false, visibleChars = 0,
      uploadSessionErrorDetected = false, rateBurstDetected = false, quotaTierDetected = false,
      quotaErrorDetected = false, wedgedStopDetected = false, autoHealedStopped = false,
      streamErrorDetected = false, cleanTurnText = "", hasExplicitError = false,
      hasCodeBlocks = false, zeroDeltaMs = 0,
      minErrorIdleMs = ThinkingIdleGuard.ERROR_STOP_AUTO_CLEAR_MS,
    } = opts || {};
    const S = GeminiPageStateMonitor.STATES;
    const hasSpecificOrQuotaErr = Boolean(
      uploadSessionErrorDetected || rateBurstDetected || quotaTierDetected || quotaErrorDetected
    );
    const settledErrorStub = Boolean(
      hasExplicitError ||
      ThinkingIdleGuard.isSettledErrorStubText(cleanTurnText, { hasCodeBlocks })
    );
    const errorStopAutoCleared = Boolean(
      stopVisible &&
      (settledErrorStub || hasSpecificOrQuotaErr) &&
      (autoHealedStopped ||
        ThinkingIdleGuard.canClearPhantomStop({
          stopVisible,
          hasExplicitError: Boolean(settledErrorStub || hasSpecificOrQuotaErr),
          hasCodeBlocks,
          cleanTurnText,
          thinkingActive: false,
          uploadInProgress,
          replaySendActive,
          zeroDeltaMs,
          minErrorIdleMs,
        }))
    );
    const effStop = Boolean(stopVisible && !autoHealedStopped && !errorStopAutoCleared);
    const effThinking = Boolean(thinkingActive && !errorStopAutoCleared);
    const effStreamErr = Boolean(
      streamErrorDetected || (settledErrorStub && !effStop && !hasSpecificOrQuotaErr)
    );
    const pickSpecificErr = () => {
      if (uploadSessionErrorDetected) return S.ERROR_UPLOAD_SESSION;
      if (rateBurstDetected) return S.ERROR_RATE_BURST;
      if (quotaTierDetected) return S.ERROR_QUOTA_TIER;
      return S.ERROR_QUOTA;
    };
    if (uploadInProgress) return S.UPLOADING;
    if (hasBaseline) {
      if (!hasNewModelTurn) {
        if (hasSpecificOrQuotaErr && !effStop) return pickSpecificErr();
        if (wedgedStopDetected || (effStreamErr && !effStop)) return S.ERROR_STREAM;
        if (effThinking) return S.THINKING;
        if (charVelocityActive) return S.STREAMING;
        if (hasNewUserTurn || effStop || replaySendActive) return S.SUBMITTED_PRE_MOUNT;
        return S.IDLE;
      }
      if (wedgedStopDetected) return hasSpecificOrQuotaErr ? pickSpecificErr() : S.ERROR_STREAM;
      if (!effStop && !effThinking) {
        if (hasSpecificOrQuotaErr) return pickSpecificErr();
        if (effStreamErr) return S.ERROR_STREAM;
        if (charVelocityActive) return S.STREAMING;
        return S.COMPLETE;
      }
      if (effThinking && (Number(visibleChars) || 0) === 0) return S.THINKING;
      return S.STREAMING;
    }
    if (replaySendActive) return S.SUBMITTED_PRE_MOUNT;
    if (wedgedStopDetected) return hasSpecificOrQuotaErr ? pickSpecificErr() : S.ERROR_STREAM;
    if (effThinking && (Number(visibleChars) || 0) === 0) return S.THINKING;
    if (effStop || effThinking || charVelocityActive) return S.STREAMING;
    if (hasSpecificOrQuotaErr) return pickSpecificErr();
    if (errorStopAutoCleared && effStreamErr) return S.ERROR_STREAM;
    return S.IDLE;
  }

  /** Records an outbound submission baseline so ambient state queries reflect SUBMITTED_PRE_MOUNT until settled. */
  markSubmissionStarted(baseline = null) {
    const copy = baseline && typeof baseline === "object" ? { ...baseline } : {};
    this.activeSubmissionBaseline = copy;
    this._activeBaseline = copy;
    this._lastObservedTurnKey = "";
    this._lastVisibleChars = null;
    this._lastThoughtChars = null;
    this._lastCharAdvanceAt = null;
    this._zeroDeltaSinceAt = null;
    return this._transitionTo(GeminiPageStateMonitor.STATES.SUBMITTED_PRE_MOUNT);
  }

  /** Clears any active outbound submission baseline and returns the monitor to IDLE when appropriate. */
  clearActiveSubmission() {
    this.activeSubmissionBaseline = null;
    this._activeBaseline = null;
    this._lastObservedTurnKey = "";
    this._lastVisibleChars = null;
    this._lastThoughtChars = null;
    this._lastCharAdvanceAt = null;
    this._zeroDeltaSinceAt = null;
    if (this.currentState === GeminiPageStateMonitor.STATES.SUBMITTED_PRE_MOUNT) {
      this._transitionTo(GeminiPageStateMonitor.STATES.IDLE);
    }
  }

  /** Updates velocity/auto-heal and rollback state and returns canonical state. */
  recordObservation(signalSnapshot = {}) {
    const S = GeminiPageStateMonitor.STATES;
    const shouldClassify = Boolean(
      (Array.isArray(signalSnapshot.outsideAlertTexts) && signalSnapshot.outsideAlertTexts.length > 0) ||
      (Array.isArray(signalSnapshot.turnAlertTexts) && signalSnapshot.turnAlertTexts.length > 0) ||
      signalSnapshot.cleanTurnText || signalSnapshot.outsideCodeText
    );
    const mergeClassified = (snap, clsRes) => (
      clsRes
        ? Object.assign({}, clsRes, snap, {
            uploadSessionErrorDetected: Boolean(snap.uploadSessionErrorDetected || clsRes.uploadSessionErrorDetected),
            quotaTierDetected: Boolean(snap.quotaTierDetected || clsRes.quotaTierDetected),
            rateBurstDetected: Boolean(snap.rateBurstDetected || clsRes.rateBurstDetected),
            quotaErrorDetected: Boolean(snap.quotaErrorDetected || clsRes.quotaErrorDetected),
            stoppedBannerDetected: Boolean(snap.stoppedBannerDetected || clsRes.stoppedBannerDetected),
            wedgedStopDetected: Boolean(snap.wedgedStopDetected || clsRes.wedgedStopDetected),
            streamErrorDetected: Boolean(snap.streamErrorDetected || clsRes.streamErrorDetected),
          })
        : snap
    );
    const auto = shouldClassify ? GeminiPageStateMonitor.classifyQuotaAndStreamErrors(signalSnapshot) : null;
    let merged = mergeClassified(signalSnapshot, auto);
    const priorBase = this.activeSubmissionBaseline || this._activeBaseline || null;
    const wasPreMount = Boolean(this.currentState === S.SUBMITTED_PRE_MOUNT || priorBase);
    const { charVelocityActive, effectiveHasBaseline, autoHealed, errorStopCleared, zeroDeltaMs } =
      this._evaluateVelocityAndAutoHeal(merged);
    if (errorStopCleared && shouldClassify) {
      const reAuto = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
        ...signalSnapshot,
        stopVisible: false,
        thinkingActive: false,
      });
      merged = mergeClassified(signalSnapshot, reAuto);
    }
    const nextState = GeminiPageStateMonitor.deriveCanonicalState({
      ...merged,
      hasBaseline: effectiveHasBaseline,
      charVelocityActive,
      zeroDeltaMs,
      autoHealedStopped: Boolean((autoHealed || errorStopCleared) && merged.stopVisible && !merged.wedgedStopDetected),
    });
    const rollback = GeminiPageStateMonitor.evaluatePreMountRollback({
      ...merged,
      wasPreMount,
      stagedChipCount: merged.stagedChipCount !== undefined ? merged.stagedChipCount : priorBase?.stagedChipCount || 0,
    });
    if (rollback.rolledBack) this.lastRollbackTelemetry = rollback;
    else if (merged.hasNewModelTurn) this.lastRollbackTelemetry = null;
    const isTerminal =
      nextState === S.COMPLETE || nextState === S.ERROR_QUOTA || nextState === S.ERROR_QUOTA_TIER ||
      nextState === S.ERROR_RATE_BURST || nextState === S.ERROR_UPLOAD_SESSION ||
      nextState === S.ERROR_STREAM || rollback.rolledBack;
    if (isTerminal) {
      this.activeSubmissionBaseline = null;
      this._activeBaseline = null;
    }
    return this._transitionTo(nextState);
  }

  _canAutoHealSnapshot(opts = {}) {
    const {
      stopVis = false, explicitStoppedOrAbort = false, hasActionBar = false,
      hasTelemetry = false, hasExplicitError = false, hasCodeBlocks = false,
      cleanTurnText = "", thinkAct = false, uploadAct = false, replayAct = false,
      visChars = 0, hasNewModel = false, zeroDeltaMs = 0,
      minErrorIdleMs = ThinkingIdleGuard.ERROR_STOP_AUTO_CLEAR_MS,
    } = opts;
    const guard = GeminiPageStateMonitor._thinkingGuard || ThinkingIdleGuard;
    return guard.canAutoHealStream({
      stopVisible: stopVis, explicitStoppedOrAbort, hasBottomActionBar: hasActionBar,
      hasTurnTelemetry: hasTelemetry, hasTelemetryFooter: hasTelemetry,
      hasExplicitError, hasCodeBlocks, cleanTurnText,
      thinkingActive: thinkAct, uploadInProgress: uploadAct, replaySendActive: replayAct,
      visibleChars: visChars, hasNewModelTurn: hasNewModel, zeroDeltaMs,
      staleStreamAutoHealMs: this.staleStreamAutoHealMs, minErrorIdleMs,
    });
  }

  _evaluateVelocityAndAutoHeal(signalSnapshot = {}) {
    const S = GeminiPageStateMonitor.STATES;
    const now = this._nowFn();
    const latched = this.activeSubmissionBaseline || this._activeBaseline || null;
    this.activeSubmissionBaseline = latched;
    this._activeBaseline = latched;
    const cleanText = String(signalSnapshot.cleanTurnText || signalSnapshot.turnText || "");
    const rawVis = signalSnapshot.visibleChars !== undefined ? signalSnapshot.visibleChars : cleanText.length;
    const visChars = Math.max(0, Number(rawVis) || 0);
    const thChars = Math.max(0, Number(signalSnapshot.thoughtChars) || 0);
    const stopVis = Boolean(signalSnapshot.stopVisible), thinkAct = Boolean(signalSnapshot.thinkingActive);
    const uploadAct = Boolean(signalSnapshot.uploadInProgress), replayAct = Boolean(signalSnapshot.replaySendActive);
    const hasNewModel = Boolean(signalSnapshot.hasNewModelTurn), hasActionBar = Boolean(signalSnapshot.hasBottomActionBar);
    const hasCodeBlocks = Boolean(signalSnapshot.hasCodeBlocks);
    const hasTelemetry = Boolean(
      signalSnapshot.hasTelemetryFooter || signalSnapshot.hasTurnTelemetry || signalSnapshot.hasTelemetry ||
      ThinkingIdleGuard.hasTelemetryFooter(cleanText)
    );
    const hasExplicitError = Boolean(
      signalSnapshot.hasExplicitError || signalSnapshot.quotaErrorDetected ||
      signalSnapshot.streamErrorDetected || signalSnapshot.uploadSessionErrorDetected ||
      signalSnapshot.wedgedStopDetected
    );
    const hasErr = Boolean(hasExplicitError || ThinkingIdleGuard.isSettledErrorStubText(cleanText, { hasCodeBlocks }));
    const explicitStoppedOrAbort = Boolean(
      signalSnapshot.stoppedBannerDetected || signalSnapshot.abortBannerDetected || signalSnapshot.explicitStopBanner
    );
    const turnKey = String(signalSnapshot.lastModelUid || "");
    if (turnKey && this._lastObservedTurnKey && turnKey !== this._lastObservedTurnKey) {
      this._lastVisibleChars = null;
      this._lastThoughtChars = null;
      this._lastCharAdvanceAt = null;
      this._zeroDeltaSinceAt = null;
    }
    if (turnKey) this._lastObservedTurnKey = turnKey;
    if (visChars === 0 && thChars === 0 && !hasNewModel && !stopVis && !thinkAct) this._lastCharAdvanceAt = null;

    if (this._lastVisibleChars === null || this._lastThoughtChars === null) {
      const wasBusy =
        this.currentState === S.THINKING || this.currentState === S.STREAMING ||
        (this.currentState === S.SUBMITTED_PRE_MOUNT && hasNewModel && (stopVis || thinkAct));
      this._lastVisibleChars = visChars;
      this._lastThoughtChars = thChars;
      this._zeroDeltaSinceAt = now;
      if (wasBusy && (visChars > 0 || thChars > 0)) this._lastCharAdvanceAt = now;
    } else if (visChars !== this._lastVisibleChars || thChars !== this._lastThoughtChars) {
      if (visChars > this._lastVisibleChars || thChars > this._lastThoughtChars) this._lastCharAdvanceAt = now;
      else if (visChars === 0 && thChars === 0) this._lastCharAdvanceAt = null;
      this._lastVisibleChars = visChars;
      this._lastThoughtChars = thChars;
      this._zeroDeltaSinceAt = now;
    } else if (this._zeroDeltaSinceAt === null) {
      this._zeroDeltaSinceAt = now;
    }

    let charVelocityActive = Boolean(
      !hasErr && this.charVelocityWindowMs > 0 && this._lastCharAdvanceAt !== null &&
      (visChars > 0 || thChars > 0) && Math.max(0, now - this._lastCharAdvanceAt) < this.charVelocityWindowMs
    );
    const zeroDeltaMs = this._zeroDeltaSinceAt !== null ? Math.max(0, now - this._zeroDeltaSinceAt) : 0;
    const minErrorIdleMs = signalSnapshot.minErrorIdleMs !== undefined
      ? signalSnapshot.minErrorIdleMs
      : ThinkingIdleGuard.ERROR_STOP_AUTO_CLEAR_MS;
    const errorStopCleared = Boolean(
      stopVis && ThinkingIdleGuard.canClearPhantomStop({
        stopVisible: stopVis, hasExplicitError: hasErr, hasCodeBlocks, cleanTurnText: cleanText,
        thinkingActive: false, uploadInProgress: uploadAct, replaySendActive: replayAct,
        zeroDeltaMs, minErrorIdleMs,
      })
    );
    const canAutoHeal = errorStopCleared || this._canAutoHealSnapshot({
      stopVis, explicitStoppedOrAbort, hasActionBar, hasTelemetry, hasExplicitError: hasErr,
      hasCodeBlocks, cleanTurnText: cleanText, thinkAct, uploadAct, replayAct, visChars,
      hasNewModel, zeroDeltaMs, minErrorIdleMs,
    });
    let effectiveHasBaseline = Boolean(signalSnapshot.hasBaseline || latched);
    let autoHealed = false;
    if (canAutoHeal && (errorStopCleared || latched || charVelocityActive || stopVis || this.currentState === S.STREAMING || this.currentState === S.SUBMITTED_PRE_MOUNT)) {
      this.activeSubmissionBaseline = null;
      this._activeBaseline = null;
      this._lastCharAdvanceAt = null;
      charVelocityActive = false;
      effectiveHasBaseline = hasNewModel && Boolean(signalSnapshot.hasBaseline || latched);
      autoHealed = true;
    }
    return { charVelocityActive, effectiveHasBaseline, autoHealed, errorStopCleared, zeroDeltaMs };
  }

  /** Appends a state transition entry when state changes and bounds history length. */
  _transitionTo(nextState) {
    const now = this._nowFn();
    this.lastUpdatedAt = now;
    if (nextState !== this.currentState) {
      const prev = this.currentState;
      this.currentState = nextState;
      this.transitions.push({ from: prev, to: nextState, ts: now });
      if (this.transitions.length > GeminiPageStateMonitor.MAX_TRANSITION_HISTORY) {
        this.transitions.splice(
            0, this.transitions.length - GeminiPageStateMonitor.MAX_TRANSITION_HISTORY
        );
      }
    }
    return this.currentState;
  }
}
