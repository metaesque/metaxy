import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { WebTurnReadinessMonitor } from "../../../../../lib/javascript/mxy/core/chromex/WebTurnReadinessMonitor.js";
import { MarkdownFenceCodec } from "../../../../../lib/javascript/mxy/core/markdown/MarkdownFenceCodec.js";

function makeProviderDoc(mapByToken = {}) {
  return {
    querySelectorAll(sel) {
      const out = [];
      for (const [tok, nodes] of Object.entries(mapByToken)) {
        if (String(sel).includes(tok)) {
          for (const n of nodes) if (!out.includes(n)) out.push(n);
        }
      }
      return out;
    },
  };
}

test("test_hygiene_and_providerSpecs", () => {
  const srcPath = new URL(
    "../../../../../lib/javascript/mxy/core/chromex/WebTurnReadinessMonitor.js",
    import.meta.url
  );
  const rawSrc = fs.readFileSync(srcPath, "utf8");
  assert.equal(MarkdownFenceCodec.hasSanitizerCorruption(rawSrc), false);
  assert.equal(rawSrc.includes(String.fromCharCode(36)), false);
  assert.equal(WebTurnReadinessMonitor.DEFAULT_SAFETY_BACKSTOP_MS, 600000);
  assert.deepEqual(WebTurnReadinessMonitor.PROVIDERS, [
    "gemini",
    "claude",
    "chatgpt",
    "grok",
  ]);
  assert.equal(WebTurnReadinessMonitor.normalizeProvider("CLAUDE"), "claude");
  assert.equal(WebTurnReadinessMonitor.normalizeProvider("unknown"), "gemini");
});

test("test_evaluateReadiness_structuralSignals", () => {
  const streaming240s = WebTurnReadinessMonitor.evaluateReadiness(
    {
      hasTurnCompletionBar: false,
      activeStopAffordance: true,
      composerAcceptsSubmit: false,
      explicitErrorAlert: "",
      domMutatedAtMs: 1000,
    },
    { nowMs: 241000 }
  );
  assert.equal(streaming240s.ready, false);
  assert.equal(streaming240s.busy, true);
  assert.equal(streaming240s.timedOut, false);
  assert.equal(streaming240s.state, "STREAMING");

  const backstop600s = WebTurnReadinessMonitor.evaluateReadiness(
    {
      hasTurnCompletionBar: false,
      activeStopAffordance: true,
      composerAcceptsSubmit: false,
      explicitErrorAlert: "",
      domMutatedAtMs: 1000,
    },
    { nowMs: 601000 }
  );
  assert.equal(backstop600s.ready, true);
  assert.equal(backstop600s.busy, false);
  assert.equal(backstop600s.timedOut, true);
  assert.equal(backstop600s.state, "BACKSTOP_TIMEOUT");

  const completed = WebTurnReadinessMonitor.evaluateReadiness(
    {
      hasTurnCompletionBar: true,
      activeStopAffordance: false,
      composerAcceptsSubmit: true,
      explicitErrorAlert: "",
      domMutatedAtMs: 5000,
    },
    { nowMs: 5200 }
  );
  assert.equal(completed.ready, true);
  assert.equal(completed.completed, true);
  assert.equal(completed.state, "COMPLETE");

  const phantomCleared = WebTurnReadinessMonitor.evaluateReadiness(
    {
      hasTurnCompletionBar: true,
      activeStopAffordance: true,
      composerAcceptsSubmit: false,
      composerEditable: true,
      explicitErrorAlert: "",
      domMutatedAtMs: 1000,
    },
    { nowMs: 7500 }
  );
  assert.equal(phantomCleared.ready, true);
  assert.equal(phantomCleared.completed, true);
  assert.equal(phantomCleared.phantomStopCleared, true);

  const phantomFiveSignalsOnly = WebTurnReadinessMonitor.evaluateReadiness(
    {
      hasTurnCompletionBar: true,
      activeStopAffordance: true,
      composerAcceptsSubmit: false,
      explicitErrorAlert: "",
      domMutatedAtMs: 1000,
    },
    { nowMs: 7500 }
  );
  assert.equal(phantomFiveSignalsOnly.ready, true);
  assert.equal(phantomFiveSignalsOnly.completed, true);
  assert.equal(phantomFiveSignalsOnly.phantomStopCleared, true);

  const phantomLockedComposer = WebTurnReadinessMonitor.evaluateReadiness(
    {
      hasTurnCompletionBar: true,
      activeStopAffordance: true,
      composerAcceptsSubmit: false,
      composerEditable: false,
      explicitErrorAlert: "",
      domMutatedAtMs: 1000,
    },
    { nowMs: 7500 }
  );
  assert.equal(phantomLockedComposer.ready, false);
  assert.equal(phantomLockedComposer.busy, true);

  const errAlert = WebTurnReadinessMonitor.evaluateReadiness({
    hasTurnCompletionBar: false,
    activeStopAffordance: true,
    composerAcceptsSubmit: false,
    explicitErrorAlert: "Rate limit reached",
    domMutatedAtMs: 1000,
  });
  assert.equal(errAlert.ready, true);
  assert.equal(errAlert.hasError, true);
  assert.equal(errAlert.state, "ERROR");
});

test("test_extractDomSignals_fourProviders", () => {
  const mkTurn = (hasBar) => ({
    querySelectorAll: () => (hasBar ? [{}] : []),
  });

  const geminiBusyDoc = makeProviderDoc({
    "model-response": [mkTurn(true), mkTurn(false)],
    'aria-label*="Stop"': [{}],
    "ql-editor": [{}],
  });
  const gemBusy = WebTurnReadinessMonitor.extractDomSignals(geminiBusyDoc, {
    provider: "gemini",
    domMutatedAtMs: 2000,
  });
  assert.equal(gemBusy.hasTurnCompletionBar, false);
  assert.equal(gemBusy.activeStopAffordance, true);
  assert.equal(gemBusy.composerAcceptsSubmit, false);

  const claudeReadyDoc = makeProviderDoc({
    "font-claude-message": [mkTurn(true)],
    "ProseMirror": [{}],
    'aria-label*="Send"': [{}],
  });
  const claudeSig = WebTurnReadinessMonitor.extractDomSignals(claudeReadyDoc, {
    provider: "claude",
    domMutatedAtMs: 4000,
  });
  assert.equal(claudeSig.hasTurnCompletionBar, true);
  assert.equal(claudeSig.composerAcceptsSubmit, true);
  assert.equal(
    WebTurnReadinessMonitor.evaluateReadiness(claudeSig, { nowMs: 4100 }).state,
    "COMPLETE"
  );

  const chatgptSig = WebTurnReadinessMonitor.extractDomSignals(
    makeProviderDoc({
      'data-message-author-role="assistant"': [mkTurn(true)],
      "#prompt-textarea": [{}],
      "send-button": [{}],
    }),
    { provider: "chatgpt" }
  );
  assert.equal(chatgptSig.hasTurnCompletionBar, true);
  assert.equal(chatgptSig.composerAcceptsSubmit, true);

  const grokSig = WebTurnReadinessMonitor.extractDomSignals(
    makeProviderDoc({
      "message-bubble-assistant": [mkTurn(false)],
      "textarea": [{}],
      'role="alert"': [{ textContent: "Upstream socket closed" }],
    }),
    { provider: "grok" }
  );
  assert.equal(grokSig.explicitErrorAlert, "Upstream socket closed");
});

test("test_observe_mutationTrackingAndReset", () => {
  const mon = new WebTurnReadinessMonitor({ provider: "chatgpt" });
  const v1 = mon.observe(
    { stopVisible: true, hasBottomActionBar: false, visibleChars: 10 },
    { nowMs: 1000 }
  );
  assert.equal(v1.busy, true);
  assert.equal(mon.lastMutationAtMs, 1000);

  const v2 = mon.observe(
    { stopVisible: true, hasBottomActionBar: false, visibleChars: 420 },
    { nowMs: 350000 }
  );
  assert.equal(v2.busy, true);
  assert.equal(v2.timedOut, false);
  assert.equal(mon.lastMutationAtMs, 350000);

  const v3 = mon.observe(
    { stopVisible: true, hasBottomActionBar: false, visibleChars: 420 },
    { nowMs: 950000 }
  );
  assert.equal(v3.timedOut, true);
  assert.equal(v3.state, "BACKSTOP_TIMEOUT");

  mon.reset();
  assert.equal(mon.lastMutationAtMs, 0);
  assert.equal(mon.lastVerdict, null);
});

test("test_extractDomSignals_hostBind", () => {
  let gcsCalls = 0;
  const strictWin = {};
  strictWin.getComputedStyle = function strictGcs(node) {
    if (this !== strictWin) throw new TypeError("Illegal invocation");
    gcsCalls += 1;
    return node._computed || { display: "block", visibility: "visible" };
  };
  const hiddenStop = { _computed: { display: "none", visibility: "hidden" } };
  const visibleEditor = { _computed: { display: "block", visibility: "visible" } };
  const doc = {
    defaultView: strictWin,
    ...makeProviderDoc({
      "model-response": [{ querySelectorAll: () => [{}] }],
      'aria-label*="Stop"': [hiddenStop],
      "ql-editor": [visibleEditor],
    }),
  };
  const sig = WebTurnReadinessMonitor.extractDomSignals(doc, { provider: "gemini" });
  assert.ok(gcsCalls >= 2);
  assert.equal(sig.activeStopAffordance, false);
  assert.equal(sig.composerAcceptsSubmit, true);

  let clockCalls = 0;
  const strictClock = {
    now() {
      if (this !== strictClock) throw new TypeError("Illegal invocation");
      clockCalls += 1;
      return 5000;
    },
  };
  const mon = new WebTurnReadinessMonitor({ nowFn: strictClock.now, nowReceiver: strictClock });
  const verdict = mon.observe({ hasBottomActionBar: true, stopVisible: false });
  assert.equal(clockCalls, 1);
  assert.equal(verdict.state, "COMPLETE");
});
