import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { GeminiMainWorldKernel } from "../../../../../lib/javascript/mxy/core/chromex/GeminiMainWorldKernel.js";
import { GeminiPageStateMonitor } from "../../../../../lib/javascript/mxy/core/chromex/GeminiPageStateMonitor.js";
import { MarkdownFenceCodec } from "../../../../../lib/javascript/mxy/core/markdown/MarkdownFenceCodec.js";

test("GeminiPageStateMonitor source contains zero stream-sanitizer corruptions and handles all UID fallback paths", () => {
  const srcPath = new URL(
      "../../../../../lib/javascript/mxy/core/chromex/GeminiPageStateMonitor.js", import.meta.url
  );
  const rawSrc = fs.readFileSync(srcPath, "utf8");
  assert.equal(MarkdownFenceCodec.hasSanitizerCorruption(rawSrc), false);
  assert.equal(rawSrc.includes(String.fromCharCode(36)), false);
  assert.equal(/\bMOM\b/.test(rawSrc), false, "GeminiPageStateMonitor.js must have zero MOM strings");

  const mon = new GeminiPageStateMonitor();
  assert.equal(mon.ensureNodeTurnUid(null), "");
  assert.equal(mon.ensureNodeTurnUid("primitive"), "");

  // Default/empty prefix fallback ("t-1", "t-2") + WeakMap caching when setAttribute is absent
  const bareObjA = {};
  const bareObjB = {};
  assert.equal(mon.ensureNodeTurnUid(bareObjA, ""), "t-1");
  assert.equal(mon.ensureNodeTurnUid(bareObjA, "ignored"), "t-1");
  assert.equal(mon.ensureNodeTurnUid(bareObjB, null), "t-2");

  // Property fallback when _nodeUidMap is unavailable
  mon._nodeUidMap = null;
  const propNode = {};
  assert.equal(mon.ensureNodeTurnUid(propNode, "u"), "u-3");
  assert.equal(mon.ensureNodeTurnUid(propNode, "u"), "u-3");
});

test("GeminiPageStateMonitor exposes canonical STATES and PICKER_STATUS enums and tracks velocity-aware transitions", () => {
  assert.deepEqual(Object.keys(GeminiPageStateMonitor.STATES), [
    "IDLE",
    "UPLOADING",
    "SUBMITTED_PRE_MOUNT",
    "THINKING",
    "STREAMING",
    "COMPLETE",
    "ERROR_QUOTA",
    "ERROR_QUOTA_TIER",
    "ERROR_RATE_BURST",
    "ERROR_UPLOAD_SESSION",
    "ERROR_STREAM",
  ]);
  assert.deepEqual(Object.keys(GeminiPageStateMonitor.PICKER_STATUS), [
    "VERIFIED",
    "QUOTA_DOWNGRADED",
    "UNVERIFIED_PICKER_UI",
    "EDITOR_BUSY",
  ]);
  assert.equal(GeminiPageStateMonitor.DEFAULT_CHAR_VELOCITY_WINDOW_MS, 2500);
  assert.equal(GeminiPageStateMonitor.DEFAULT_STALE_STREAM_AUTO_HEAL_MS, 6000);

  let clock = 1000;
  const mon = new GeminiPageStateMonitor({ nowFn: () => (clock += 50) });
  assert.equal(mon.currentState, GeminiPageStateMonitor.STATES.IDLE);

  assert.equal(
      mon.recordObservation({ uploadInProgress: true }), GeminiPageStateMonitor.STATES.UPLOADING
  );
  mon.markSubmissionStarted({ userCount: 1, modelCount: 1 });
  assert.equal(mon.currentState, GeminiPageStateMonitor.STATES.SUBMITTED_PRE_MOUNT);
  assert.notEqual(mon._activeBaseline, null);

  assert.equal(
      mon.recordObservation({ hasBaseline: true, hasNewUserTurn: true, hasNewModelTurn: true,
      thinkingActive: true, visibleChars: 0, }), GeminiPageStateMonitor.STATES.THINKING
  );

  assert.equal(
      mon.recordObservation({ hasBaseline: true, hasNewUserTurn: true, hasNewModelTurn: true,
      stopVisible: true, thinkingActive: false, visibleChars: 420, }),
      GeminiPageStateMonitor.STATES.STREAMING
  );

  assert.equal(
    mon.recordObservation({
      hasBaseline: true,
      hasNewUserTurn: true,
      hasNewModelTurn: true,
      stopVisible: false,
      thinkingActive: false,
      visibleChars: 1200,
    }),
    GeminiPageStateMonitor.STATES.STREAMING
  );

  clock += 2500;
  assert.equal(
    mon.recordObservation({
      hasBaseline: true,
      hasNewUserTurn: true,
      hasNewModelTurn: true,
      stopVisible: false,
      thinkingActive: false,
      visibleChars: 1200,
    }),
    GeminiPageStateMonitor.STATES.COMPLETE
  );
  assert.equal(mon.activeSubmissionBaseline, null);
  assert.equal(mon._activeBaseline, null);
  assert.equal(mon.transitions.length, 5);
});

test("GeminiPageStateMonitor holds STREAMING across Send-arrow charVelocityWindowMs and auto-heals stale baselines at staleStreamAutoHealMs", () => {
  let nowMs = 10000;
  const mon = new GeminiPageStateMonitor({
    nowFn: () => nowMs,
    charVelocityWindowMs: 2500,
    staleStreamAutoHealMs: 6000,
  });

  // 1. Static already-rendered turn on first ambient check stays IDLE (no false velocity)
  assert.equal(
    mon.recordObservation({
      lastModelUid: "m-1",
      stopVisible: false,
      thinkingActive: false,
      visibleChars: 300,
      thoughtChars: 90,
    }),
    GeminiPageStateMonitor.STATES.IDLE
  );

  // 2. Ambient Send-arrow streaming tail: visibleChars advances while stopVisible === false
  nowMs = 10400;
  assert.equal(
    mon.recordObservation({
      lastModelUid: "m-1",
      stopVisible: false,
      thinkingActive: false,
      visibleChars: 640,
      thoughtChars: 90,
    }),
    GeminiPageStateMonitor.STATES.STREAMING
  );
  nowMs = 12899;
  assert.equal(
    mon.recordObservation({
      lastModelUid: "m-1",
      stopVisible: false,
      thinkingActive: false,
      visibleChars: 640,
      thoughtChars: 90,
    }),
    GeminiPageStateMonitor.STATES.STREAMING
  );

  // 3. thoughtChars advancement extends the 2500ms velocity tail even with stopVisible === false
  nowMs = 12899;
  assert.equal(
    mon.recordObservation({
      lastModelUid: "m-1",
      stopVisible: false,
      thinkingActive: false,
      visibleChars: 640,
      thoughtChars: 180,
    }),
    GeminiPageStateMonitor.STATES.STREAMING
  );
  nowMs = 15399;
  assert.equal(
    mon.recordObservation({
      lastModelUid: "m-1",
      stopVisible: false,
      thinkingActive: false,
      visibleChars: 640,
      thoughtChars: 180,
    }),
    GeminiPageStateMonitor.STATES.IDLE
  );

  // 4. Explicit quota error immediately exits velocity tail without waiting 2500ms
  nowMs = 16000;
  assert.equal(
    mon.recordObservation({
      lastModelUid: "m-1",
      stopVisible: false,
      thinkingActive: false,
      visibleChars: 900,
      thoughtChars: 180,
    }),
    GeminiPageStateMonitor.STATES.STREAMING
  );
  nowMs = 16100;
  assert.equal(
    mon.recordObservation({
      lastModelUid: "m-1",
      stopVisible: false,
      thinkingActive: false,
      visibleChars: 950,
      thoughtChars: 180,
      quotaErrorDetected: true,
    }),
    GeminiPageStateMonitor.STATES.ERROR_QUOTA
  );

  // 5. Stale-STREAMING / wedged _activeBaseline auto-heal after >= 6000ms zero delta
  nowMs = 20000;
  mon.markSubmissionStarted({ userCount: 2, modelCount: 2 });
  assert.equal(mon.currentState, GeminiPageStateMonitor.STATES.SUBMITTED_PRE_MOUNT);
  assert.notEqual(mon._activeBaseline, null);

  assert.equal(
    mon.recordObservation({
      hasNewUserTurn: true,
      hasNewModelTurn: false,
      stopVisible: false,
      thinkingActive: false,
      uploadInProgress: false,
      replaySendActive: false,
      visibleChars: 520,
      thoughtChars: 40,
    }),
    GeminiPageStateMonitor.STATES.SUBMITTED_PRE_MOUNT
  );

  // At +5999ms zero delta: still latched
  nowMs = 25999;
  assert.equal(
    mon.recordObservation({
      hasNewUserTurn: true,
      hasNewModelTurn: false,
      stopVisible: false,
      thinkingActive: false,
      uploadInProgress: false,
      replaySendActive: false,
      visibleChars: 520,
      thoughtChars: 40,
    }),
    GeminiPageStateMonitor.STATES.SUBMITTED_PRE_MOUNT
  );
  assert.notEqual(mon._activeBaseline, null);

  // While replaySendActive is true at +6500ms: MUST NOT auto-heal
  nowMs = 26500;
  assert.equal(
    mon.recordObservation({
      hasNewUserTurn: true,
      hasNewModelTurn: false,
      stopVisible: false,
      thinkingActive: false,
      uploadInProgress: false,
      replaySendActive: true,
      visibleChars: 520,
      thoughtChars: 40,
    }),
    GeminiPageStateMonitor.STATES.SUBMITTED_PRE_MOUNT
  );
  assert.notEqual(mon._activeBaseline, null);

  // Once replaySendActive is false and zero delta >= 6000ms: clears _activeBaseline & heals to IDLE
  assert.equal(
    mon.recordObservation({
      hasNewUserTurn: true,
      hasNewModelTurn: false,
      stopVisible: false,
      thinkingActive: false,
      uploadInProgress: false,
      replaySendActive: false,
      visibleChars: 520,
      thoughtChars: 40,
    }),
    GeminiPageStateMonitor.STATES.IDLE
  );
  assert.equal(mon.activeSubmissionBaseline, null);
  assert.equal(mon._activeBaseline, null);

  // Also auto-heals a wedged STREAMING state to COMPLETE when hasNewModelTurn is true and velocity window is wide
  const wideVelMon = new GeminiPageStateMonitor({
    nowFn: () => nowMs,
    charVelocityWindowMs: 12000,
    staleStreamAutoHealMs: 6000,
  });
  nowMs = 30000;
  wideVelMon.markSubmissionStarted({ userCount: 3, modelCount: 3 });
  wideVelMon.recordObservation({
    hasNewUserTurn: true,
    hasNewModelTurn: true,
    stopVisible: true,
    visibleChars: 400,
    thoughtChars: 20,
  });
  nowMs = 30500;
  assert.equal(
    wideVelMon.recordObservation({
      hasNewUserTurn: true,
      hasNewModelTurn: true,
      stopVisible: false,
      visibleChars: 800,
      thoughtChars: 20,
    }),
    GeminiPageStateMonitor.STATES.STREAMING
  );
  nowMs = 36500;
  assert.equal(
    wideVelMon.recordObservation({
      hasNewUserTurn: true,
      hasNewModelTurn: true,
      stopVisible: false,
      visibleChars: 800,
      thoughtChars: 20,
    }),
    GeminiPageStateMonitor.STATES.COMPLETE
  );
  assert.equal(wideVelMon._activeBaseline, null);
});

test("GeminiPageStateMonitor detects new turns across Angular virtual-scroll unmounts via UID, message-id, and fingerprint", () => {
  const mon = new GeminiPageStateMonitor();
  const nodeA = {
    attrs: {},
    getAttribute(k) {
      return this.attrs[k] || null;
    },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    },
  };
  const nodeB = {
    attrs: {},
    getAttribute(k) {
      return this.attrs[k] || null;
    },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    },
  };

  const uidA = mon.ensureNodeTurnUid(nodeA, "m");
  const uidA2 = mon.ensureNodeTurnUid(nodeA, "m");
  const uidB = mon.ensureNodeTurnUid(nodeB, "m");
  assert.equal(uidA, uidA2);
  assert.notEqual(uidA, uidB);

  const baseline = {
    userCount: 10,
    modelCount: 10,
    lastUserUid: "u-10",
    lastModelUid: uidA,
    lastTurnFp: GeminiPageStateMonitor.buildTurnFingerprint({
      count: 10,
      uid: uidA,
      cleanText: "Completed Turn 10 body",
    }),
  };

  const preMountVirtualScroll = GeminiPageStateMonitor.evaluateBaselineAdvancement(baseline, {
    userCount: 10,
    modelCount: 9,
    lastUserUid: "u-11",
    lastModelUid: uidA,
    lastTurnFp: GeminiPageStateMonitor.buildTurnFingerprint({
      count: 9,
      uid: uidA,
      cleanText: "Completed Turn 10 body",
    }),
  });
  assert.equal(preMountVirtualScroll.hasNewUserTurn, true);
  assert.equal(preMountVirtualScroll.hasNewModelTurn, false);

  const postMountVirtualScroll = GeminiPageStateMonitor.evaluateBaselineAdvancement(baseline, {
    userCount: 10,
    modelCount: 9,
    lastUserUid: "u-11",
    lastModelUid: uidB,
    lastTurnFp: GeminiPageStateMonitor.buildTurnFingerprint({
      count: 9,
      uid: uidB,
      cleanText: "Streaming Turn 11 output",
    }),
  });
  assert.equal(postMountVirtualScroll.hasNewUserTurn, true);
  assert.equal(postMountVirtualScroll.hasNewModelTurn, true);

  const msgIdAdv = GeminiPageStateMonitor.evaluateBaselineAdvancement(
    { userCount: 5, modelCount: 5, lastModelMessageId: "r_aaa111" },
    { userCount: 5, modelCount: 4, lastModelMessageId: "r_bbb222" }
  );
  assert.equal(msgIdAdv.hasNewModelTurn, true);
});

test("GeminiPageStateMonitor detects active collapsed thinking and eliminates false quota errors on code turns", () => {
  const activeCollapsed = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Show thinking",
    hasBottomActionBar: false,
    ariaBusy: false,
    hasProgressSpinner: false,
  });
  assert.equal(activeCollapsed.thinkingActive, true);

  const finishedThought = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Thought for 18.4 seconds",
    hasBottomActionBar: false,
    ariaBusy: false,
    hasProgressSpinner: false,
  });
  assert.equal(finishedThought.thinkingActive, false);
  assert.equal(finishedThought.completedDuration, true);

  const largeCodePayload =
    "Pre-fence summary.\n`````text\n[FILE:gemx/SprintController.js]\n" +
    "// PAUSED_QUOTA: You've reached your usage limit. rate limit quota exceeded try again after 5pm\n".repeat(
      900
    ) +
    "[/FILE:gemx/SprintController.js]\n`````";
  const codeVerdict = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    outsideAlertTexts: [],
    turnAlertTexts: [],
    cleanTurnText: largeCodePayload,
    hasCodeBlocks: true,
    hasNewModelTurn: true,
    stopVisible: false,
    thinkingActive: false,
  });
  assert.equal(codeVerdict.quotaErrorDetected, false);
  assert.equal(codeVerdict.inlineErrorDetected, false);
  assert.equal(codeVerdict.streamErrorDetected, false);

  const shortCodeVerdict = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    outsideAlertTexts: [],
    turnAlertTexts: [],
    cleanTurnText: 'const err = "You have reached your usage limit and rate limit";',
    hasCodeBlocks: true,
    hasNewModelTurn: true,
    stopVisible: false,
    thinkingActive: false,
  });
  assert.equal(shortCodeVerdict.quotaErrorDetected, false);
  assert.equal(shortCodeVerdict.inlineErrorDetected, false);

  const realRefusal = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    outsideAlertTexts: [],
    turnAlertTexts: [],
    cleanTurnText: "You've reached your usage limit for Gemini Carbon. Try again after 4:15 PM.",
    hasCodeBlocks: false,
    hasNewModelTurn: true,
    stopVisible: false,
    thinkingActive: false,
  });
  assert.equal(realRefusal.quotaErrorDetected, true);
  assert.equal(realRefusal.inlineErrorDetected, true);

  const snackbarQuota = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    outsideAlertTexts: ["You've reached your rate limit. Try again after 5pm."],
    turnAlertTexts: [],
    cleanTurnText: "",
    hasCodeBlocks: false,
    hasNewModelTurn: false,
    stopVisible: false,
    thinkingActive: false,
  });
  assert.equal(snackbarQuota.quotaErrorDetected, true);
});

test("evaluateThinkingActivity clears locked collapsed thinking on explicit error, >= 15s stall, or rendered output without Stop button", () => {
  const preOut15s = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true, thoughtHeaderText: "Show thinking",
    hasBottomActionBar: false, visibleChars: 0, stopVisible: false, stalledMs: 15000,
  });
  assert.equal(preOut15s.thinkingActive, true);
  assert.equal(preOut15s.completedDuration, false);

  const preOutBar = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true, thoughtHeaderText: "Show thinking",
    hasBottomActionBar: true, visibleChars: 0, stopVisible: false, stalledMs: 25000,
  });
  assert.equal(preOutBar.thinkingActive, false);

  const preOutCap180s = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true, thoughtHeaderText: "Show thinking",
    hasBottomActionBar: false, visibleChars: 0, stopVisible: false, stalledMs: 180000,
  });
  assert.equal(preOutCap180s.thinkingActive, false);

  const onError = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true, thoughtHeaderText: "Thinking...",
    ariaBusy: true, hasProgressSpinner: true, visibleChars: 0, hasExplicitError: true,
  });
  assert.equal(onError.thinkingActive, false);

  const renderedNoStop = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true, thoughtHeaderText: "Show thinking",
    visibleChars: 240, stopVisible: false, stalledMs: 200,
  });
  assert.equal(renderedNoStop.thinkingActive, false);

  const renderedWithStop = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true, thoughtHeaderText: "Show thinking",
    visibleChars: 240, stopVisible: true, stalledMs: 200,
  });
  assert.equal(renderedWithStop.thinkingActive, true);

  const postOutputStalled = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true, thoughtHeaderText: "Show thinking",
    visibleChars: 240, stopVisible: true, stalledMs: 15000,
  });
  assert.equal(postOutputStalled.thinkingActive, false);
});

test("test_classifyQuotaAndStreamErrors_burstTier", () => {
  const S = GeminiPageStateMonitor.STATES;

  const burst = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    outsideAlertTexts: ["Too many requests. Please slow down and try again in a few seconds."],
  });
  assert.equal(burst.rateBurstDetected, true);
  assert.equal(burst.quotaTierDetected, false);
  assert.equal(burst.uploadSessionErrorDetected, false);
  assert.equal(burst.errorState, S.ERROR_RATE_BURST);

  const tier = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    outsideAlertTexts: ["You've reached your usage limit for Gemini Pro. Try again after 6:30 PM."],
  });
  assert.equal(tier.quotaTierDetected, true);
  assert.equal(tier.rateBurstDetected, false);
  assert.equal(tier.errorState, S.ERROR_QUOTA_TIER);

  const upload = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    outsideAlertTexts: ["Upload session expired. Please try uploading again."],
  });
  assert.equal(upload.uploadSessionErrorDetected, true);
  assert.equal(upload.quotaErrorDetected, false);
  assert.equal(upload.errorState, S.ERROR_UPLOAD_SESSION);
});

test("test_evaluatePreMountRollback_telemetry", () => {
  const S = GeminiPageStateMonitor.STATES;
  const mon = new GeminiPageStateMonitor();
  mon.markSubmissionStarted({ userCount: 3, modelCount: 3, stagedChipCount: 2 });
  const state = mon.recordObservation({
    hasNewUserTurn: false, hasNewModelTurn: false, stopVisible: false, thinkingActive: false,
    uploadInProgress: false, editorChars: 1420, currentChipCount: 0,
    outsideAlertTexts: ["Too many requests. Try again shortly."],
  });
  assert.equal(state, S.ERROR_RATE_BURST);
  assert.equal(mon.activeSubmissionBaseline, null);
  assert.notEqual(mon.lastRollbackTelemetry, null);
  assert.equal(mon.lastRollbackTelemetry.rolledBack, true);
  assert.equal(mon.lastRollbackTelemetry.restoredEditorChars, 1420);
  assert.equal(mon.lastRollbackTelemetry.wipedChipCount, 2);
  assert.equal(mon.lastRollbackTelemetry.rollbackAlertText, "Too many requests. Try again shortly.");
});

test("test_classifyQuotaAndStreamErrors_wedgedStop", () => {
  const S = GeminiPageStateMonitor.STATES;

  const wedgedTurn = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    cleanTurnText: "Partial architecture notes before server drop.\nYou stopped this response.",
    hasCodeBlocks: false,
    hasNewModelTurn: true,
    stopVisible: true,
    thinkingActive: false,
  });
  assert.equal(wedgedTurn.stoppedBannerDetected, true);
  assert.equal(wedgedTurn.wedgedStopDetected, true);
  assert.equal(wedgedTurn.streamErrorDetected, true);
  assert.equal(wedgedTurn.errorState, S.ERROR_STREAM);

  assert.equal(
    GeminiPageStateMonitor.deriveCanonicalState({
      hasBaseline: true,
      hasNewUserTurn: true,
      hasNewModelTurn: true,
      stopVisible: true,
      wedgedStopDetected: true,
      streamErrorDetected: true,
    }),
    S.ERROR_STREAM
  );

  const mon = new GeminiPageStateMonitor();
  mon.markSubmissionStarted({ userCount: 1, modelCount: 1 });
  assert.equal(
    mon.recordObservation({
      hasNewUserTurn: true,
      hasNewModelTurn: true,
      stopVisible: true,
      cleanTurnText: "You stopped this response",
    }),
    S.ERROR_STREAM
  );
  assert.equal(mon.activeSubmissionBaseline, null);

  const wedgedAlert = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    outsideAlertTexts: ["Stream aborted"],
    hasNewModelTurn: false,
    stopVisible: true,
  });
  assert.equal(wedgedAlert.wedgedStopDetected, true);
  assert.equal(wedgedAlert.errorState, S.ERROR_STREAM);

  const normalUserStop = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    cleanTurnText: "You stopped this response",
    hasCodeBlocks: false,
    hasNewModelTurn: true,
    stopVisible: false,
    thinkingActive: false,
  });
  assert.equal(normalUserStop.stoppedBannerDetected, true);
  assert.equal(normalUserStop.wedgedStopDetected, false);
  assert.equal(normalUserStop.streamErrorDetected, false);

  const codeTurn = GeminiPageStateMonitor.classifyQuotaAndStreamErrors({
    cleanTurnText: 'const msg = "You stopped this response";',
    hasCodeBlocks: true,
    hasNewModelTurn: true,
    stopVisible: true,
    thinkingActive: false,
  });
  assert.equal(codeTurn.stoppedBannerDetected, false);
  assert.equal(codeTurn.wedgedStopDetected, false);
  assert.equal(codeTurn.streamErrorDetected, false);
});

test("test_evaluateVelocityAndAutoHeal_stopGuard", () => {
  const S = GeminiPageStateMonitor.STATES;
  let nowMs = 50000;
  const mon = new GeminiPageStateMonitor({ nowFn: () => nowMs, staleStreamAutoHealMs: 6000 });

  mon.markSubmissionStarted({ userCount: 2, modelCount: 2 });
  assert.equal(mon.recordObservation({ hasNewUserTurn: true, hasNewModelTurn: false, stopVisible: true, visibleChars: 340, thoughtChars: 20 }), S.SUBMITTED_PRE_MOUNT);
  nowMs = 58000;
  assert.equal(mon.recordObservation({ hasNewUserTurn: true, hasNewModelTurn: false, stopVisible: true, visibleChars: 340, thoughtChars: 20 }), S.SUBMITTED_PRE_MOUNT);
  assert.notEqual(mon.activeSubmissionBaseline, null);

  assert.equal(mon.recordObservation({ hasNewUserTurn: false, hasNewModelTurn: false, stopVisible: true, explicitStopBanner: true, visibleChars: 340, thoughtChars: 20 }), S.IDLE);
  assert.equal(mon.activeSubmissionBaseline, null);

  nowMs = 60000;
  assert.equal(mon.recordObservation({ stopVisible: true, visibleChars: 420, thoughtChars: 0 }), S.STREAMING);
  nowMs = 68000;
  assert.equal(mon.recordObservation({ stopVisible: true, visibleChars: 420, thoughtChars: 0 }), S.STREAMING);

  nowMs = 70000;
  mon.markSubmissionStarted({ userCount: 3, modelCount: 3 });
  assert.equal(mon.recordObservation({ hasBaseline: true, hasNewUserTurn: true, hasNewModelTurn: true, stopVisible: true, hasBottomActionBar: true, thinkingActive: false, visibleChars: 500, thoughtChars: 30 }), S.STREAMING);
  nowMs = 75999;
  assert.equal(mon.recordObservation({ hasBaseline: true, hasNewUserTurn: true, hasNewModelTurn: true, stopVisible: true, hasBottomActionBar: true, thinkingActive: false, visibleChars: 500, thoughtChars: 30 }), S.STREAMING);
  nowMs = 76000;
  assert.equal(mon.recordObservation({ hasBaseline: true, hasNewUserTurn: true, hasNewModelTurn: true, stopVisible: true, hasBottomActionBar: true, thinkingActive: false, visibleChars: 500, thoughtChars: 30 }), S.COMPLETE);
  nowMs = 76800;
  assert.equal(mon.recordObservation({ stopVisible: true, hasBottomActionBar: true, thinkingActive: false, visibleChars: 500, thoughtChars: 30 }), S.IDLE);

  const rt = {};
  GeminiMainWorldKernel.installInCurrentContext(rt);
  let kernelNow = 10000;
  rt.stateMonitor.nowFn = () => kernelNow;
  rt.stateMonitor.markSubmissionStarted({ userCount: 1, modelCount: 1 });
  rt.stateMonitor.evalVelocityAndAutoHeal({ turnKey: "m-1", vis: 180, th: 0, stopVis: true, prior: S.STREAMING });
  kernelNow = 17500;
  assert.equal(rt.stateMonitor.evalVelocityAndAutoHeal({ turnKey: "m-1", vis: 180, th: 0, stopVis: true, prior: S.STREAMING }).healed, false);
  assert.equal(rt.stateMonitor.evalVelocityAndAutoHeal({ turnKey: "m-1", vis: 180, th: 0, stopVis: true, explicitStopBanner: true, prior: S.STREAMING }).healed, true);
  assert.equal(rt.stateMonitor.activeSubmissionBaseline, null);
});

test("test_recordObservation_telemetry", () => {
  const S = GeminiPageStateMonitor.STATES;
  let nowMs = 80000;
  const mon = new GeminiPageStateMonitor({ nowFn: () => nowMs, staleStreamAutoHealMs: 6000 });
  const footerText = "Batch complete.\nContext Telemetry | Turn: 6 | Context: 180k tok (GREEN)";

  mon.markSubmissionStarted({ userCount: 4, modelCount: 4 });
  assert.equal(
    mon.recordObservation({
      hasBaseline: true,
      hasNewUserTurn: true,
      hasNewModelTurn: true,
      stopVisible: true,
      hasBottomActionBar: false,
      cleanTurnText: footerText,
      visibleChars: 640,
      thoughtChars: 0,
    }),
    S.STREAMING
  );

  nowMs = 85999;
  assert.equal(
    mon.recordObservation({
      hasBaseline: true,
      hasNewUserTurn: true,
      hasNewModelTurn: true,
      stopVisible: true,
      hasBottomActionBar: false,
      cleanTurnText: footerText,
      visibleChars: 640,
      thoughtChars: 0,
    }),
    S.STREAMING
  );

  nowMs = 86000;
  assert.equal(
    mon.recordObservation({
      hasBaseline: true,
      hasNewUserTurn: true,
      hasNewModelTurn: true,
      stopVisible: true,
      hasBottomActionBar: false,
      cleanTurnText: footerText,
      visibleChars: 640,
      thoughtChars: 0,
    }),
    S.COMPLETE
  );
  assert.equal(mon.activeSubmissionBaseline, null);

  nowMs = 86500;
  assert.equal(
    mon.recordObservation({
      stopVisible: true,
      hasBottomActionBar: false,
      hasTelemetryFooter: true,
      visibleChars: 640,
      thoughtChars: 0,
    }),
    S.IDLE
  );
});

test("test_recordObservation_hostBind", () => {
  let clockTicks = 0;
  const strictClock = {
    now() {
      if (this !== strictClock) throw new TypeError("Illegal invocation");
      return 90000 + ++clockTicks * 100;
    },
  };
  const mon = new GeminiPageStateMonitor({ nowFn: strictClock.now, nowReceiver: strictClock });
  mon.markSubmissionStarted({ userCount: 1, modelCount: 1 });
  const st = mon.recordObservation({
    hasBaseline: true, hasNewUserTurn: true, hasNewModelTurn: true, stopVisible: false, visibleChars: 120,
  });
  assert.equal(st, GeminiPageStateMonitor.STATES.COMPLETE);
  assert.ok(clockTicks >= 2);
  assert.ok(mon.lastUpdatedAt >= 90200);
});
