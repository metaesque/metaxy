import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { GeminiPageStateMonitor } from "../../../../../lib/javascript/mxy/core/chromex/GeminiPageStateMonitor.js";
import { ThinkingIdleGuard } from "../../../../../lib/javascript/mxy/core/chromex/ThinkingIdleGuard.js";
import { MarkdownFenceCodec } from "../../../../../lib/javascript/mxy/core/markdown/MarkdownFenceCodec.js";

test("test_sanitizerHygiene_zeroDollar", () => {
  const srcPath = new URL(
    "../../../../../lib/javascript/mxy/core/chromex/ThinkingIdleGuard.js",
    import.meta.url
  );
  const rawSrc = fs.readFileSync(srcPath, "utf8");
  assert.equal(MarkdownFenceCodec.hasSanitizerCorruption(rawSrc), false);
  assert.equal(rawSrc.includes(String.fromCharCode(36)), false);
  assert.equal(ThinkingIdleGuard.PRE_OUTPUT_THINKING_CAP_MS, 600000);
  assert.equal(ThinkingIdleGuard.SAFETY_BACKSTOP_MS, 600000);
  assert.equal(ThinkingIdleGuard.POST_OUTPUT_THOUGHT_STALL_MS, 15000);
  assert.equal(ThinkingIdleGuard.PHANTOM_STOP_AUTO_HEAL_MS, 6000);
  assert.equal(ThinkingIdleGuard.ERROR_STOP_AUTO_CLEAR_MS, 2000);
});

test("test_hasCompletedDuration_labels", () => {
  assert.equal(ThinkingIdleGuard.hasCompletedDuration("Show thinking"), false);
  assert.equal(ThinkingIdleGuard.hasCompletedDuration("Thinking..."), false);
  assert.equal(ThinkingIdleGuard.hasCompletedDuration("Thought for 24.5 seconds"), true);
  assert.equal(ThinkingIdleGuard.hasCompletedDuration("Thought for 2 mins"), true);
  assert.equal(ThinkingIdleGuard.hasCompletedDuration("Thinking complete"), true);
  assert.equal(ThinkingIdleGuard.hasCompletedDuration("Finished thinking"), true);
});

test("test_evaluateThinking_preOutputHold600s", () => {
  const hold15s = ThinkingIdleGuard.evaluateThinking({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Show thinking",
    hasBottomActionBar: false,
    visibleChars: 0,
    stopVisible: false,
    stalledMs: 15000,
  });
  assert.equal(hold15s.thinkingActive, true);
  assert.equal(hold15s.completedDuration, false);

  const hold240s = ThinkingIdleGuard.evaluateThinking({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Thinking...",
    hasBottomActionBar: false,
    visibleChars: 0,
    stopVisible: false,
    stalledMs: 240000,
  });
  assert.equal(hold240s.thinkingActive, true);

  const cap600s = ThinkingIdleGuard.evaluateThinking({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Show thinking",
    hasBottomActionBar: false,
    visibleChars: 0,
    stopVisible: false,
    stalledMs: 600000,
  });
  assert.equal(cap600s.thinkingActive, false);

  const barMounted = ThinkingIdleGuard.evaluateThinking({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Show thinking",
    hasBottomActionBar: true,
    visibleChars: 0,
    stopVisible: false,
    stalledMs: 20000,
  });
  assert.equal(barMounted.thinkingActive, false);

  const explicitErr = ThinkingIdleGuard.evaluateThinking({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Thinking...",
    ariaBusy: true,
    hasExplicitError: true,
    visibleChars: 0,
    stalledMs: 1000,
  });
  assert.equal(explicitErr.thinkingActive, false);
});

test("test_evaluateThinking_postOutputAndBar", () => {
  const streamingWithStop = ThinkingIdleGuard.evaluateThinking({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Show thinking",
    hasBottomActionBar: false,
    visibleChars: 320,
    stopVisible: true,
    stalledMs: 4000,
  });
  assert.equal(streamingWithStop.thinkingActive, true);

  const postOutputNoStop = ThinkingIdleGuard.evaluateThinking({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Show thinking",
    hasBottomActionBar: false,
    visibleChars: 320,
    stopVisible: false,
    stalledMs: 400,
  });
  assert.equal(postOutputNoStop.thinkingActive, false);

  const postOutputStalled15s = ThinkingIdleGuard.evaluateThinking({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Show thinking",
    hasBottomActionBar: false,
    visibleChars: 320,
    stopVisible: true,
    stalledMs: 15000,
  });
  assert.equal(postOutputStalled15s.thinkingActive, false);
});

test("test_canClearPhantomStop_6sActionBar", () => {
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      hasBottomActionBar: false,
      thinkingActive: false,
      zeroDeltaMs: 12000,
    }),
    false
  );
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      hasBottomActionBar: true,
      thinkingActive: false,
      zeroDeltaMs: 5999,
    }),
    false
  );
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      hasBottomActionBar: true,
      thinkingActive: true,
      zeroDeltaMs: 8000,
    }),
    false
  );
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      hasBottomActionBar: true,
      thinkingActive: false,
      zeroDeltaMs: 6000,
    }),
    true
  );
});

test("test_canClearPhantomStop_telemetry", () => {
  const footerText = "Answer complete.\nContext Telemetry | Turn: 4 | Context: 120k tok (GREEN)";
  assert.equal(ThinkingIdleGuard.hasTelemetryFooter(footerText), true);
  assert.equal(ThinkingIdleGuard.hasTelemetryFooter("Plain prose without footer"), false);
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      hasBottomActionBar: false,
      hasTelemetryFooter: true,
      zeroDeltaMs: 5999,
    }),
    false
  );
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      hasBottomActionBar: false,
      cleanTurnText: footerText,
      zeroDeltaMs: 6000,
    }),
    true
  );
  assert.equal(
    ThinkingIdleGuard.canAutoHealStream({
      stopVisible: true,
      hasBottomActionBar: false,
      hasTurnTelemetry: true,
      visibleChars: 240,
      zeroDeltaMs: 6000,
    }),
    true
  );
});

test("test_isSettledErrorStubText_stubs", () => {
  assert.equal(
    ThinkingIdleGuard.isSettledErrorStubText("I seem to be encountering an error. Can I try something else for you?"),
    true
  );
  assert.equal(ThinkingIdleGuard.isSettledErrorStubText("Something went wrong. Please try again."), true);
  assert.equal(ThinkingIdleGuard.isSettledErrorStubText("An error occurred while generating."), true);
  assert.equal(ThinkingIdleGuard.isSettledErrorStubText("I'm having a hard time fulfilling your request."), true);
  assert.equal(ThinkingIdleGuard.isSettledErrorStubText("You stopped this response"), false);
  assert.equal(
    ThinkingIdleGuard.isSettledErrorStubText("Something went wrong.", { hasCodeBlocks: true }),
    false
  );
  assert.equal(
    ThinkingIdleGuard.isSettledErrorStubText("```\nSomething went wrong.\n```"),
    false
  );
  assert.equal(
    ThinkingIdleGuard.isSettledErrorStubText("Something went wrong. " + "x".repeat(310)),
    false
  );
});

test("test_canClearPhantomStop_errorStub", () => {
  const neonStub = "I seem to be encountering an error. Can I try something else for you?";
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      cleanTurnText: neonStub,
      zeroDeltaMs: 1999,
    }),
    false
  );
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      cleanTurnText: neonStub,
      zeroDeltaMs: 2000,
    }),
    true
  );
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      hasExplicitError: true,
      zeroDeltaMs: 1200,
      minErrorIdleMs: 1000,
    }),
    true
  );
  assert.equal(
    ThinkingIdleGuard.canClearPhantomStop({
      stopVisible: true,
      cleanTurnText: neonStub,
      uploadInProgress: true,
      zeroDeltaMs: 5000,
    }),
    false
  );
  assert.equal(
    ThinkingIdleGuard.canAutoHealStream({
      stopVisible: true,
      cleanTurnText: neonStub,
      thinkingActive: true,
      zeroDeltaMs: 2000,
    }),
    true
  );
  assert.equal(
    ThinkingIdleGuard.canAutoHealStream({
      stopVisible: true,
      cleanTurnText: neonStub,
      uploadInProgress: true,
      zeroDeltaMs: 4000,
    }),
    false
  );
});

test("test_evaluateStructuralReadiness_600s", () => {
  const norm = ThinkingIdleGuard.normalizeStructuralSignals({
    hasBottomActionBar: true,
    stopVisible: false,
    domMutatedAtMs: 2500,
  });
  assert.equal(norm.hasTurnCompletionBar, true);
  assert.equal(norm.activeStopAffordance, false);
  assert.equal(norm.composerAcceptsSubmit, true);

  const busyAt300s = ThinkingIdleGuard.evaluateStructuralReadiness(
    { stopVisible: true, hasBottomActionBar: false, domMutatedAtMs: 1000 },
    { nowMs: 301000 }
  );
  assert.equal(busyAt300s.busy, true);
  assert.equal(busyAt300s.timedOut, false);

  const timedOutAt600s = ThinkingIdleGuard.evaluateStructuralReadiness(
    { stopVisible: true, hasBottomActionBar: false, domMutatedAtMs: 1000 },
    { nowMs: 601000 }
  );
  assert.equal(timedOutAt600s.timedOut, true);
  assert.equal(timedOutAt600s.state, "BACKSTOP_TIMEOUT");
});

test("test_bindMonitor_and_pickerIdleParity", () => {
  assert.equal(ThinkingIdleGuard.isPickerIdlePageState("IDLE"), true);
  assert.equal(ThinkingIdleGuard.isPickerIdlePageState("COMPLETE"), true);
  assert.equal(ThinkingIdleGuard.isPickerIdlePageState("STREAMING"), false);

  try {
    ThinkingIdleGuard.bindMonitor(GeminiPageStateMonitor);
    assert.equal(GeminiPageStateMonitor._thinkingGuard, ThinkingIdleGuard);
    const bound = GeminiPageStateMonitor.evaluateThinkingActivity({
      hasThoughtsContainer: true,
      thoughtHeaderText: "Show thinking",
      visibleChars: 0,
      stalledMs: 250000,
    });
    assert.equal(bound.thinkingActive, true);
  } finally {
    GeminiPageStateMonitor._thinkingGuard = null;
  }

  const unbound = GeminiPageStateMonitor.evaluateThinkingActivity({
    hasThoughtsContainer: true,
    thoughtHeaderText: "Show thinking",
    visibleChars: 0,
    stalledMs: 25000,
  });
  assert.equal(unbound.thinkingActive, true);
});

test("test_bindHostCallable_strict", async () => {
  assert.equal(ThinkingIdleGuard.bindHostCallable(null), null);
  const calls = [];
  const strictWin = {};
  const guardRecv = (name, fn) =>
    function hostStrict(...args) {
      if (this !== strictWin) throw new TypeError("Illegal invocation");
      calls.push(name);
      return fn(...args);
    };
  strictWin.setTimeout = guardRecv("setTimeout", (cb) => { cb(); return 11; });
  strictWin.clearTimeout = guardRecv("clearTimeout", (id) => id);
  strictWin.requestAnimationFrame = guardRecv("rAF", (cb) => { cb(16); return 22; });
  strictWin.cancelAnimationFrame = guardRecv("cAF", (id) => id);
  strictWin.getComputedStyle = guardRecv("gcs", () => ({ display: "block" }));
  strictWin.fetch = guardRecv("fetch", async (url) => ({ ok: true, url }));

  let ran = 0;
  assert.equal(ThinkingIdleGuard.bindHostCallable(strictWin.setTimeout, strictWin)(() => { ran += 1; }, 0), 11);
  assert.equal(ThinkingIdleGuard.bindHostCallable(strictWin.clearTimeout, strictWin)(11), 11);
  assert.equal(ThinkingIdleGuard.bindHostCallable(strictWin.requestAnimationFrame, strictWin)(() => { ran += 1; }), 22);
  assert.equal(ThinkingIdleGuard.bindHostCallable(strictWin.cancelAnimationFrame, strictWin)(22), 22);
  assert.equal(ThinkingIdleGuard.bindHostCallable(strictWin.getComputedStyle, strictWin)({}).display, "block");
  const fRes = await ThinkingIdleGuard.bindHostCallable(strictWin.fetch, strictWin)("http://127.0.0.1/ping");
  assert.equal(fRes.ok, true);
  assert.equal(ran, 2);
  assert.deepEqual(calls, ["setTimeout", "clearTimeout", "rAF", "cAF", "gcs", "fetch"]);
});
