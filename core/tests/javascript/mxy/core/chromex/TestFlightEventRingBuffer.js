import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { FlightEventRingBuffer } from "../../../../../lib/javascript/mxy/core/chromex/FlightEventRingBuffer.js";

test("FlightEventRingBuffer enforces 50-event FIFO bound, deduplicates identical state transitions, and redacts emails", () => {
  const ring = new FlightEventRingBuffer(50);
  assert.equal(ring.capacity, 50);
  assert.equal(ring.size, 0);
  assert.equal(ring.recordStateTransition("IDLE", "IDLE"), null);

  const first = ring.recordStateTransition(
    "IDLE",
    "THINKING",
    "prompt_sent for secret.user@example.org   with\nnewlines"
  );
  assert.equal(first.from, "IDLE");
  assert.equal(first.to, "THINKING");
  assert.equal(first.detail, "prompt_sent for [redacted-email] with newlines");

  for (let i = 0; i < 60; i++) {
    ring.record({ kind: "tick", status: "STREAMING", detail: "chunk_" + String(i) });
  }
  assert.equal(ring.size, 50);

  const snap = ring.snapshot();
  assert.equal(snap.length, 50);
  assert.equal(snap[0].detail, "chunk_10");
  assert.equal(snap[49].detail, "chunk_59");

  // Mutating snapshot entries never mutates internal ring buffer storage
  snap[0].detail = "mutated_outside";
  assert.equal(ring.snapshot()[0].detail, "chunk_10");

  ring.clear();
  assert.equal(ring.size, 0);
  assert.deepEqual(ring.snapshot(), []);
});

test("FlightEventRingBuffer handles custom capacities, long detail clamping, and zero-closure MAIN-world VM bootstrap", () => {
  const small = new FlightEventRingBuffer(3);
  assert.equal(small.capacity, 3);
  small.record({ kind: "a", detail: "X".repeat(200) });
  small.record({ kind: "b" });
  small.record({ kind: "c" });
  small.record({ kind: "d" });
  const items = small.snapshot();
  assert.equal(items.length, 3);
  assert.deepEqual(
    items.map((x) => x.kind),
    ["b", "c", "d"]
  );

  const longCheck = new FlightEventRingBuffer(2);
  const entry = longCheck.record({ kind: "long", detail: "Z".repeat(180) });
  assert.equal(entry.detail.length, 120);

  let mockState = "IDLE";
  const sandbox = {
    window: {
      __WMC_GEMINI_RUNTIME__: {
        getPageState: () => mockState,
        pollTurnStreamState: () => ({ pageState: mockState }),
        captureTurnBaseline: () => ({ userCount: 2, modelCount: 2 }),
      },
    },
  };

  const bootSrc = "(" + FlightEventRingBuffer.getMainWorldBootstrap().toString() + ")()";
  const res = vm.runInNewContext(bootSrc, sandbox);
  assert.equal(res.DEFAULT_RING_CAPACITY, 50);
  assert.ok(sandbox.window.__WMC_GEMINI_PICKER_IDENTITY__.createFlightRingBuffer);

  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  mockState = "STREAMING";
  rt.pollTurnStreamState({});
  rt.captureTurnBaseline();
  const events = rt.getFlightEvents();
  assert.equal(events.length, 2);
  assert.equal(events[0].kind, "state_transition");
  assert.equal(events[0].from, "IDLE");
  assert.equal(events[0].to, "STREAMING");
  assert.equal(events[1].kind, "capture_baseline");
  assert.equal(events[1].detail, "u=2,m=2");

  rt.clearFlightEvents();
  assert.equal(rt.getFlightEvents().length, 0);
});
