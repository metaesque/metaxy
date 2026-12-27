import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { HumanPaceClock } from "../../../../../lib/javascript/mxy/core/chromex/HumanPaceClock.js";

const NATIVE_FN_STR = Function.prototype.toString;

test("test_resolveRange", () => {
  assert.equal(HumanPaceClock.DEFAULT_MIN_MS, 1200);
  assert.equal(HumanPaceClock.DEFAULT_MAX_MS, 2600);
  assert.deepEqual(HumanPaceClock.resolveRange(), { minMs: 1200, maxMs: 2600 });
  assert.deepEqual(HumanPaceClock.resolveRange({ dwellRangeMs: [1400, 2200] }), { minMs: 1400, maxMs: 2200 });
  assert.deepEqual(HumanPaceClock.resolveRange({ dwellRangeMs: { minMs: 1500, maxMs: 1100 } }), { minMs: 1500, maxMs: 1500 });
  assert.deepEqual(HumanPaceClock.resolveRange({ humanPaceMinMs: 1300, humanPaceMaxMs: 2500 }), { minMs: 1300, maxMs: 2500 });
});

test("test_sampleDelayMs_bounds", () => {
  assert.equal(HumanPaceClock.sampleDelayMs({ rngFn: () => 0 }), 1200);
  assert.equal(HumanPaceClock.sampleDelayMs({ rngFn: () => 0.5 }), 1900);
  assert.equal(HumanPaceClock.sampleDelayMs({ rngFn: () => 0.999999 }), 2600);
  assert.equal(HumanPaceClock.sampleDelayMs({ rngFn: () => -5 }), 1200);
  assert.equal(HumanPaceClock.sampleDelayMs({ rngFn: () => 9 }), 2600);
  assert.equal(HumanPaceClock.sampleDelayMs({ rngFn: () => Number.NaN }), 1900);
  assert.equal(HumanPaceClock.sampleDelayMs({ fixedDelayMs: 1750 }), 1750);
});

test("test_sampleDelayMs_skip", () => {
  assert.equal(HumanPaceClock.sampleDelayMs({ skipHumanPace: true, rngFn: () => 0.5 }), 0);
  assert.equal(HumanPaceClock.sampleDelayMs({ humanPace: false, rngFn: () => 0.5 }), 0);
  assert.equal(HumanPaceClock.sampleDelayMs({ dwellMs: 0, rngFn: () => 0.5 }), 0);
});

test("test_dwell_jitter", async () => {
  const sleeps = [];
  const events = [];
  const samples = [0.0, 0.25, 0.5, 0.75, 1.0];
  let idx = 0;
  const clock = new HumanPaceClock({
    rngFn: () => samples[idx++ % samples.length],
    sleepFn: async (ms) => { sleeps.push(ms); },
    onDwell: (ev) => { events.push(ev); },
  });

  for (const phase of HumanPaceClock.PHASE_LABELS) {
    const res = await clock.dwell(phase);
    assert.equal(res.waited, true);
    assert.equal(res.skipped, false);
    assert.equal(res.phase, phase);
    assert.ok(res.delayMs >= 1200 && res.delayMs <= 2600);
  }
  assert.deepEqual(sleeps, [1200, 1550, 1900, 2250, 2600]);
  assert.equal(events.length, 5);
  assert.equal(events[0].phase, "cold_tab_ready");
  assert.equal(events[4].phase, "send");
});

test("test_dwell_skip", async () => {
  const sleeps = [];
  const spy = async (ms) => { sleeps.push(ms); };
  const skipped = await HumanPaceClock.dwell("picker_sync", { skipHumanPace: true, sleepFn: spy });
  assert.deepEqual(skipped, { waited: false, delayMs: 0, phase: "picker_sync", skipped: true });
  assert.deepEqual(sleeps, []);

  const inst = new HumanPaceClock({ skipHumanPace: true, sleepFn: spy });
  const res = await inst.dwell("upload");
  assert.equal(res.waited, false);
  assert.equal(res.skipped, true);
  assert.deepEqual(sleeps, []);
});

test("test_getMainWorldBootstrap", async () => {
  const stages = HumanPaceClock.getMainWorldBootstraps();
  assert.equal(stages.length, 1);
  assert.equal(HumanPaceClock.getMainWorldBootstrap(), stages[0]);

  const sleeps = [];
  const sandbox = { window: {}, setTimeout };
  vm.runInNewContext("(" + NATIVE_FN_STR.call(stages[0]) + ")()", sandbox);
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  assert.equal(rt._humanPace.DEFAULT_MIN_MS, 1200);
  assert.equal(rt._humanPace.DEFAULT_MAX_MS, 2600);
  assert.equal(typeof rt.dwellHumanPace, "function");

  rt._chipDom = { sleepMs: async (ms) => { sleeps.push(ms); } };
  const d1 = await rt.dwellHumanPace("prompt_fill", { rngFn: () => 0.5 });
  assert.deepEqual({ ...d1 }, { waited: true, delayMs: 1900, phase: "prompt_fill", skipped: false });
  assert.deepEqual(sleeps, [1900]);

  rt._skipHumanPace = true;
  const d2 = await rt.dwellHumanPace("send", { rngFn: () => 0.5 });
  assert.deepEqual({ ...d2 }, { waited: false, delayMs: 0, phase: "send", skipped: true });
  assert.deepEqual(sleeps, [1900]);
});

test("test_installInCurrentContext", async () => {
  const sleeps = [];
  const rt = { _chipDom: { sleepMs: async (ms) => { sleeps.push(ms); } } };
  const installed = HumanPaceClock.installInCurrentContext(rt);
  assert.equal(installed, rt);
  const res = await rt.dwellHumanPace("upload", { rngFn: () => 0.25 });
  assert.equal(res.waited, true);
  assert.equal(res.delayMs, 1550);
  assert.deepEqual(sleeps, [1550]);
});
