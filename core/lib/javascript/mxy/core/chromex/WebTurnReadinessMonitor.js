/** Provider-agnostic structural DOM turn-readiness monitor with 600s backstop. */

const INJECTED_IGNORE_SEL = "#wmc-gemx-root, [data-gemx-injected]";

const ADAPTER_SPECS = Object.freeze({
  gemini: Object.freeze({
    provider: "gemini",
    responseTurn: "model-response, .model-response-text",
    completionBar:
      'message-actions, .response-footer, button[aria-label*="Copy response" i], button[aria-label*="Good response" i]',
    stopAffordance:
      'button[aria-label*="Stop" i], .stop-button, [data-test-id*="stop" i]',
    composerInput:
      'rich-textarea div.ql-editor[contenteditable="true"], div.ql-editor[contenteditable="true"], textarea',
    submitAffordance: 'button.send-button, button[aria-label*="Send" i]',
    errorAlert: '[role="alert"], snack-bar-container, .error-message',
  }),
  claude: Object.freeze({
    provider: "claude",
    responseTurn:
      '[data-testid*="assistant" i], .font-claude-message, [data-is-streaming]',
    completionBar:
      '[data-testid="action-bar-copy"], button[aria-label*="Copy" i], button[aria-label*="Retry" i]',
    stopAffordance: 'button[aria-label*="Stop" i], [data-testid*="stop" i]',
    composerInput:
      'div.ProseMirror[contenteditable="true"], fieldset div[contenteditable="true"], textarea',
    submitAffordance: 'button[aria-label*="Send" i], [data-testid*="send" i]',
    errorAlert: '[role="alert"], [data-testid*="error" i]',
  }),
  chatgpt: Object.freeze({
    provider: "chatgpt",
    responseTurn:
      '[data-message-author-role="assistant"], article[data-testid*="conversation-turn" i]',
    completionBar:
      '[data-testid="copy-turn-action-button"], [data-testid="good-response-turn-action-button"], button[aria-label*="Copy" i]',
    stopAffordance: '[data-testid="stop-button"], button[aria-label*="Stop" i]',
    composerInput:
      '#prompt-textarea, div.ProseMirror[contenteditable="true"], textarea',
    submitAffordance: '[data-testid="send-button"], button[aria-label*="Send" i]',
    errorAlert: '[role="alert"], [data-testid*="error" i]',
  }),
  grok: Object.freeze({
    provider: "grok",
    responseTurn:
      '[data-testid*="assistant" i], .message-bubble-assistant, [data-role="assistant"]',
    completionBar:
      'button[aria-label*="Copy" i], button[aria-label*="Regenerate" i], [data-testid*="message-actions" i]',
    stopAffordance: 'button[aria-label*="Stop" i], [data-testid*="stop" i]',
    composerInput: 'textarea, div[contenteditable="true"][role="textbox"]',
    submitAffordance: 'button[aria-label*="Send" i], button[type="submit"]',
    errorAlert: '[role="alert"], [data-testid*="error" i]',
  }),
});

/** Evaluates multi-LLM web turn readiness from structural DOM signals. */
export class WebTurnReadinessMonitor {
  static DEFAULT_SAFETY_BACKSTOP_MS = 600000;
  static DEFAULT_PHANTOM_STOP_GRACE_MS = 6000;
  static PROVIDERS = Object.freeze(["gemini", "claude", "chatgpt", "grok"]);
  static STATES = Object.freeze({
    IDLE: "IDLE",
    STREAMING: "STREAMING",
    COMPLETE: "COMPLETE",
    ERROR: "ERROR",
    BACKSTOP_TIMEOUT: "BACKSTOP_TIMEOUT",
  });

  /** Initializes provider adapter, 600s safety backstop, and mutation state. */
  constructor(opts = {}) {
    this.provider = WebTurnReadinessMonitor.normalizeProvider(opts.provider);
    this.safetyBackstopMs = WebTurnReadinessMonitor._clampPositiveMs(
      opts.safetyBackstopMs,
      WebTurnReadinessMonitor.DEFAULT_SAFETY_BACKSTOP_MS
    );
    this.phantomStopGraceMs = WebTurnReadinessMonitor._clampNonNegMs(
      opts.phantomStopGraceMs,
      WebTurnReadinessMonitor.DEFAULT_PHANTOM_STOP_GRACE_MS
    );
    this._win = opts.win || null;
    this._nowFn = WebTurnReadinessMonitor.bindHostCallable(
      opts.nowFn,
      opts.nowReceiver || opts.win || globalThis
    );
    this.lastMutationAtMs = 0;
    this._lastSig = "";
    this.lastVerdict = null;
  }

  /** Binds a host callable to its owning receiver to prevent Illegal invocation. */
  static bindHostCallable(fn, receiver = globalThis) {
    if (typeof fn !== "function") return null;
    const recv =
      receiver && (typeof receiver === "object" || typeof receiver === "function")
        ? receiver
        : globalThis;
    return (...args) => Reflect.apply(fn, recv, args);
  }

  static _clampPositiveMs(val, fallback) {
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? Math.trunc(n) : fallback;
  }

  static _clampNonNegMs(val, fallback) {
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : fallback;
  }

  static _queryVisible(root, selector, win = null) {
    if (!root || !selector) return [];
    let list = [];
    if (typeof root.querySelectorAll === "function") {
      list = Array.from(root.querySelectorAll(selector) || []);
    } else if (typeof root.querySelector === "function") {
      const single = root.querySelector(selector);
      if (single) list = [single];
    }
    const view = win || root?.defaultView || root?.ownerDocument?.defaultView || null;
    return list.filter((el) => WebTurnReadinessMonitor._isVisibleNode(el, view));
  }

  static _isVisibleNode(el, win = null) {
    if (!el || el.hidden === true) return false;
    if (el.closest?.(INJECTED_IGNORE_SEL)) return false;
    const hiddenAttr = el.getAttribute?.("hidden");
    if (hiddenAttr !== null && hiddenAttr !== undefined) return false;
    if (String(el.getAttribute?.("aria-hidden") || "").toLowerCase() === "true") {
      return false;
    }
    const st = el.style;
    if (st?.display === "none" || st?.visibility === "hidden") return false;
    const view = win || el?.ownerDocument?.defaultView || null;
    const gcs = WebTurnReadinessMonitor.bindHostCallable(view?.getComputedStyle, view);
    if (gcs) {
      try {
        const cs = gcs(el);
        if (cs && (cs.display === "none" || cs.visibility === "hidden")) return false;
      } catch (_) {}
    }
    return true;
  }

  static _isEnabledNode(el, win = null) {
    if (!WebTurnReadinessMonitor._isVisibleNode(el, win)) return false;
    if (el.disabled === true) return false;
    const ariaDis = String(el.getAttribute?.("aria-disabled") || "").toLowerCase();
    const ce = String(el.getAttribute?.("contenteditable") || "").toLowerCase();
    return ariaDis !== "true" && ce !== "false";
  }

  static _buildVerdict(state, reason, flags, idleMs, safetyBackstopMs, signals) {
    return {
      ready: Boolean(flags.ready),
      busy: Boolean(flags.busy),
      completed: Boolean(flags.completed),
      timedOut: Boolean(flags.timedOut),
      hasError: Boolean(flags.hasError),
      phantomStopCleared: Boolean(flags.phantomStopCleared),
      state,
      reason,
      idleMs,
      safetyBackstopMs,
      signals,
    };
  }

  static _evaluateBusyOrBackstop(activeReason, idleMs, safetyBackstopMs, signals) {
    if (idleMs >= safetyBackstopMs) {
      return WebTurnReadinessMonitor._buildVerdict(
        WebTurnReadinessMonitor.STATES.BACKSTOP_TIMEOUT,
        "dead_socket_backstop",
        { ready: true, timedOut: true },
        idleMs,
        safetyBackstopMs,
        signals
      );
    }
    return WebTurnReadinessMonitor._buildVerdict(
      WebTurnReadinessMonitor.STATES.STREAMING,
      activeReason,
      { busy: true },
      idleMs,
      safetyBackstopMs,
      signals
    );
  }

  /** Normalizes a provider token to gemini, claude, chatgpt, or grok. */
  static normalizeProvider(provider = "gemini") {
    const clean = String(provider || "").trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(ADAPTER_SPECS, clean)
      ? clean
      : "gemini";
  }

  /** Returns structural DOM selector descriptors for provider. */
  static getAdapterSpec(provider = "gemini") {
    return ADAPTER_SPECS[WebTurnReadinessMonitor.normalizeProvider(provider)];
  }

  /** Normalizes raw or poll fields into the 5 structural DOM signals. */
  static normalizeSignals(raw = {}, opts = {}) {
    const src = raw && typeof raw === "object" ? raw : {};
    const pageState = String(src.pageState || "").trim().toUpperCase();
    const hasTurnCompletionBar = Boolean(
      src.hasTurnCompletionBar ??
        src.hasBottomActionBar ??
        (pageState === "COMPLETE" && !src.stopVisible && !src.thinkingActive)
    );
    const activeStopAffordance = Boolean(
      src.activeStopAffordance ?? src.stopVisible
    );
    const errFromList =
      Array.isArray(src.activeErrorTexts) && src.activeErrorTexts.length > 0
        ? String(src.activeErrorTexts[0] || "").trim()
        : "";
    const flagErr = src.quotaErrorDetected
      ? "quota_error"
      : src.streamErrorDetected
      ? "stream_error"
      : src.inlineErrorDetected
      ? "inline_error"
      : "";
    const explicitErrorAlert = String(
      src.explicitErrorAlert ?? src.explicitErrorText ?? (errFromList || flagErr)
    ).trim();
    const composerEditable =
      src.composerEditable !== undefined
        ? Boolean(src.composerEditable)
        : src.composerReady !== undefined
        ? Boolean(src.composerReady)
        : src.editorBusy !== undefined
        ? !src.editorBusy
        : !activeStopAffordance && src.composerAcceptsSubmit !== undefined
        ? Boolean(src.composerAcceptsSubmit)
        : pageState !== "EDITOR_BUSY";
    const composerAcceptsSubmit =
      src.composerAcceptsSubmit !== undefined
        ? Boolean(src.composerAcceptsSubmit)
        : Boolean(composerEditable && !activeStopAffordance);
    const mutRaw = Number(
      src.domMutatedAtMs ?? src.lastMutationAtMs ?? opts.domMutatedAtMs ?? 0
    );
    const domMutatedAtMs =
      Number.isFinite(mutRaw) && mutRaw > 0 ? Math.trunc(mutRaw) : 0;
    const thinkingActive = Boolean(
      src.thinkingActive || pageState === "THINKING"
    );
    const hasResponseTurn = Boolean(
      src.hasResponseTurn ??
        src.hasNewModelTurn ??
        (Number(src.visibleChars) > 0 || hasTurnCompletionBar)
    );
    const turnInFlight = Boolean(
      src.turnInFlight ||
        activeStopAffordance ||
        thinkingActive ||
        pageState === "STREAMING" ||
        pageState === "SUBMITTED_PRE_MOUNT" ||
        (src.hasNewUserTurn && !hasResponseTurn && !explicitErrorAlert)
    );
    return {
      hasTurnCompletionBar,
      activeStopAffordance,
      composerAcceptsSubmit,
      explicitErrorAlert,
      domMutatedAtMs,
      composerEditable,
      thinkingActive,
      hasResponseTurn,
      turnInFlight,
    };
  }

  /** Extracts normalized structural DOM signals from a document or container. */
  static extractDomSignals(doc, opts = {}) {
    const spec = WebTurnReadinessMonitor.getAdapterSpec(opts.provider);
    const mutMs = WebTurnReadinessMonitor._clampNonNegMs(opts.domMutatedAtMs, 0);
    if (!doc) {
      return WebTurnReadinessMonitor.normalizeSignals(
        {
          hasTurnCompletionBar: false,
          activeStopAffordance: false,
          composerAcceptsSubmit: false,
          explicitErrorAlert: "",
          domMutatedAtMs: mutMs,
        },
        opts
      );
    }
    const view = opts.win || doc?.defaultView || doc?.ownerDocument?.defaultView || null;
    const turns = WebTurnReadinessMonitor._queryVisible(doc, spec.responseTurn, view);
    const lastTurn = turns.length > 0 ? turns[turns.length - 1] : null;
    const barNodes = lastTurn
      ? WebTurnReadinessMonitor._queryVisible(lastTurn, spec.completionBar, view)
      : WebTurnReadinessMonitor._queryVisible(doc, spec.completionBar, view);
    const stops = WebTurnReadinessMonitor._queryVisible(
      doc,
      spec.stopAffordance,
      view
    ).filter((el) => WebTurnReadinessMonitor._isEnabledNode(el, view));
    const inputs = WebTurnReadinessMonitor._queryVisible(
      doc,
      spec.composerInput,
      view
    ).filter((el) => WebTurnReadinessMonitor._isEnabledNode(el, view));
    const submits = WebTurnReadinessMonitor._queryVisible(
      doc,
      spec.submitAffordance,
      view
    );
    const hasEnabledSubmit =
      submits.length === 0 ||
      submits.some((el) => WebTurnReadinessMonitor._isEnabledNode(el, view));
    const alerts = WebTurnReadinessMonitor._queryVisible(doc, spec.errorAlert, view);
    let alertText = "";
    for (const a of alerts) {
      const txt = String(a.textContent || "").replace(/\s+/g, " ").trim();
      if (txt) {
        alertText = txt;
        break;
      }
    }
    const activeStop = stops.length > 0;
    const composerEditable = inputs.length > 0;
    const composerAcceptsSubmit = Boolean(
      !activeStop && composerEditable && (hasEnabledSubmit || inputs.length > 0)
    );
    return WebTurnReadinessMonitor.normalizeSignals(
      {
        hasTurnCompletionBar: barNodes.length > 0,
        activeStopAffordance: activeStop,
        composerAcceptsSubmit,
        composerEditable,
        explicitErrorAlert: alertText,
        domMutatedAtMs: mutMs,
        hasResponseTurn: turns.length > 0,
        turnInFlight: Boolean(
          opts.turnInFlight || (turns.length > 0 && barNodes.length === 0 && activeStop)
        ),
      },
      opts
    );
  }

  /** Evaluates structural DOM signals with a 600,000ms dead-socket backstop. */
  static evaluateReadiness(rawSignals = {}, opts = {}) {
    const signals = WebTurnReadinessMonitor.normalizeSignals(rawSignals, opts);
    const nowMs = Number.isFinite(Number(opts.nowMs))
      ? Number(opts.nowMs)
      : Date.now();
    const safetyBackstopMs = WebTurnReadinessMonitor._clampPositiveMs(
      opts.safetyBackstopMs,
      WebTurnReadinessMonitor.DEFAULT_SAFETY_BACKSTOP_MS
    );
    const phantomStopGraceMs = WebTurnReadinessMonitor._clampNonNegMs(
      opts.phantomStopGraceMs,
      WebTurnReadinessMonitor.DEFAULT_PHANTOM_STOP_GRACE_MS
    );
    const fallbackIdle = Math.max(
      0,
      Number(opts.idleMs ?? rawSignals?.zeroDeltaMs ?? rawSignals?.stalledMs) || 0
    );
    const idleMs =
      signals.domMutatedAtMs > 0
        ? Math.max(0, nowMs - signals.domMutatedAtMs)
        : fallbackIdle;

    if (signals.explicitErrorAlert) {
      return WebTurnReadinessMonitor._buildVerdict(
        WebTurnReadinessMonitor.STATES.ERROR,
        "explicit_error_alert",
        { ready: true, hasError: true },
        idleMs,
        safetyBackstopMs,
        signals
      );
    }

    const phantomStopCleared = Boolean(
      signals.activeStopAffordance &&
        signals.hasTurnCompletionBar &&
        !signals.thinkingActive &&
        idleMs >= phantomStopGraceMs
    );
    const effectiveStop = signals.activeStopAffordance && !phantomStopCleared;
    if (effectiveStop || signals.thinkingActive) {
      const busyReason = effectiveStop ? "active_stop_affordance" : "active_thinking";
      return WebTurnReadinessMonitor._evaluateBusyOrBackstop(
        busyReason,
        idleMs,
        safetyBackstopMs,
        signals
      );
    }

    const canSubmit = phantomStopCleared
      ? signals.composerEditable !== false
      : signals.composerAcceptsSubmit;
    if (signals.hasTurnCompletionBar && canSubmit) {
      const doneReason = phantomStopCleared
        ? "phantom_stop_cleared"
        : "turn_completion_bar";
      return WebTurnReadinessMonitor._buildVerdict(
        WebTurnReadinessMonitor.STATES.COMPLETE,
        doneReason,
        { ready: true, completed: true, phantomStopCleared },
        idleMs,
        safetyBackstopMs,
        signals
      );
    }

    if (signals.turnInFlight || !signals.composerAcceptsSubmit) {
      const holdReason = signals.turnInFlight
        ? "awaiting_completion_bar"
        : "composer_busy";
      return WebTurnReadinessMonitor._evaluateBusyOrBackstop(
        holdReason,
        idleMs,
        safetyBackstopMs,
        signals
      );
    }

    return WebTurnReadinessMonitor._buildVerdict(
      WebTurnReadinessMonitor.STATES.IDLE,
      "composer_idle",
      { ready: true },
      idleMs,
      safetyBackstopMs,
      signals
    );
  }

  /** Returns true when structural signals indicate an active turn or lock. */
  static isBusySnapshot(rawSignals = {}, opts = {}) {
    return WebTurnReadinessMonitor.evaluateReadiness(rawSignals, opts).busy;
  }

  /** Records structural DOM mutation activity and evaluates turn readiness. */
  observe(rawSignals = {}, opts = {}) {
    const optNow = WebTurnReadinessMonitor.bindHostCallable(
      opts.nowFn,
      opts.nowReceiver || opts.win || this._win || globalThis
    );
    const nowMs = Number.isFinite(Number(opts.nowMs))
      ? Number(opts.nowMs)
      : optNow
      ? Number(optNow())
      : this._nowFn
      ? Number(this._nowFn())
      : Date.now();
    const norm = WebTurnReadinessMonitor.normalizeSignals(rawSignals, opts);
    const sig = [
      norm.hasTurnCompletionBar ? 1 : 0,
      norm.activeStopAffordance ? 1 : 0,
      norm.composerAcceptsSubmit ? 1 : 0,
      norm.thinkingActive ? 1 : 0,
      norm.explicitErrorAlert,
      Number(rawSignals?.visibleChars) || 0,
      Number(rawSignals?.thoughtChars) || 0,
    ].join("|");
    if (norm.domMutatedAtMs > 0) {
      this.lastMutationAtMs = Math.max(this.lastMutationAtMs, norm.domMutatedAtMs);
      this._lastSig = sig;
    } else if (!this.lastMutationAtMs || sig !== this._lastSig) {
      this.lastMutationAtMs = nowMs;
      this._lastSig = sig;
    }
    this.lastVerdict = WebTurnReadinessMonitor.evaluateReadiness(
      { ...rawSignals, domMutatedAtMs: this.lastMutationAtMs },
      {
        safetyBackstopMs: this.safetyBackstopMs,
        phantomStopGraceMs: this.phantomStopGraceMs,
        ...opts,
        nowMs,
      }
    );
    return this.lastVerdict;
  }

  /** Resets tracked DOM mutation timestamps and cached structural verdict. */
  reset(nowMs = null) {
    this.lastMutationAtMs = Number.isFinite(Number(nowMs)) ? Number(nowMs) : 0;
    this._lastSig = "";
    this.lastVerdict = null;
  }
}
