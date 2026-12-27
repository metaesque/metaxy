import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { TabIpcBreaker } from "../../../../../lib/javascript/mxy/core/chromex/TabIpcBreaker.js";
import { CdpTabKeepAwake } from "../../../../../lib/javascript/mxy/core/chromex/CdpTabKeepAwake.js";

function createFakeTimerHarness() {
  let nextId = 1;
  const scheduled = new Map();
  return {
    scheduled,
    setTimeoutFn(fn, ms) {
      const id = nextId++;
      scheduled.set(id, { fn, ms });
      return id;
    },
    clearTimeoutFn(id) {
      scheduled.delete(id);
    },
    async fireAll() {
      const items = Array.from(scheduled.entries());
      scheduled.clear();
      for (const [, entry] of items) await entry.fn();
    },
  };
}

test("test_sendMessage_ok", async () => {
  assert.equal(TabIpcBreaker.DEFAULT_TIMEOUT_MS, 4000);
  const timers = createFakeTimerHarness();
  const chromeCb = {
    runtime: { lastError: null },
    tabs: { sendMessage: (tabId, payload, cb) => cb({ ok: true, echo: payload.type, tabId }) },
  };
  const brk = new TabIpcBreaker({ chromeApi: chromeCb, setTimeoutFn: timers.setTimeoutFn, clearTimeoutFn: timers.clearTimeoutFn });
  const res = await brk.sendMessage(11, { type: "PING" });
  assert.equal(res.ok, true);
  assert.deepEqual(res.result, { ok: true, echo: "PING", tabId: 11 });
  assert.equal(brk.isInFlight(11), false);
  assert.equal(brk.shouldSkipTick(11), false);
  assert.equal(timers.scheduled.size, 0);

  const chromeProm = { tabs: { async sendMessage(tabId, payload) { return { ok: true, tabId, n: payload.n }; } } };
  const res2 = await brk.sendMessage(12, { n: 7 }, { chromeApi: chromeProm });
  assert.equal(res2.ok, true);
  assert.deepEqual(res2.result, { ok: true, tabId: 12, n: 7 });
});

test("test_sendMessage_inFlight", async () => {
  const timers = createFakeTimerHarness();
  let resolveTab1 = null;
  const chromeApi = {
    tabs: {
      sendMessage(tabId) {
        if (tabId === 21) return new Promise((r) => { resolveTab1 = r; });
        return Promise.resolve({ ok: true, tabId });
      },
    },
    scripting: { async executeScript() { return [{ result: "ok" }]; } },
  };
  const brk = new TabIpcBreaker({ chromeApi, setTimeoutFn: timers.setTimeoutFn, clearTimeoutFn: timers.clearTimeoutFn });
  const pending = brk.sendMessage(21, { type: "TICK" });
  assert.equal(brk.isInFlight(21), true);
  assert.equal(brk.shouldSkipTick(21), true);

  const dupSend = await brk.sendMessage(21, { type: "TICK_2" });
  assert.equal(dupSend.ok, false);
  assert.equal(dupSend.skipped, true);
  assert.equal(dupSend.inFlight, true);
  assert.equal(dupSend.reason, "ipc_in_flight");

  const dupExec = await brk.executeScript(21, { target: { tabId: 21 }, func: () => 1 });
  assert.equal(dupExec.ok, false);
  assert.equal(dupExec.reason, "ipc_in_flight");

  const otherTab = await brk.sendMessage(22, { type: "OTHER" });
  assert.equal(otherTab.ok, true);

  resolveTab1({ ok: true });
  const firstRes = await pending;
  assert.equal(firstRes.ok, true);
  assert.equal(brk.isInFlight(21), false);
  assert.equal(brk.shouldSkipTick(21), false);
});

test("test_sendMessage_timeout", async () => {
  const timers = createFakeTimerHarness();
  const hungEvents = [];
  const detachedTabs = [];
  const fakeKeepAwake = { async release(tabId, reason) { detachedTabs.push({ tabId, reason }); } };
  const chromeApi = { tabs: { sendMessage: () => new Promise(() => {}) } };
  let now = 1700000000000;
  const brk = new TabIpcBreaker({
    chromeApi,
    keepAwake: fakeKeepAwake,
    nowFn: () => now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
    onTabHung: (tabId, info) => hungEvents.push({ tabId, info }),
  });

  const pending = brk.sendMessage(31, { type: "HEARTBEAT" });
  assert.equal(Array.from(timers.scheduled.values())[0].ms, 4000);
  now += 4000;
  await timers.fireAll();
  const res = await pending;

  assert.equal(res.ok, false);
  assert.equal(res.timedOut, true);
  assert.equal(res.hung, true);
  assert.equal(res.reason, "ipc_timeout");
  assert.equal(brk.isTabHung(31), true);
  assert.equal(brk.shouldSkipTick(31), true);
  assert.equal(brk.isInFlight(31), false);
  assert.deepEqual(detachedTabs, [{ tabId: 31, reason: "ipc_timeout_hung_tab" }]);
  assert.equal(hungEvents.length, 1);
  assert.equal(hungEvents[0].info.op, "sendMessage");

  const blocked = await brk.sendMessage(31, { type: "NEXT_TICK" });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.skipped, true);
  assert.equal(blocked.hung, true);
  assert.equal(blocked.reason, "tab_hung_paused");
  assert.equal(brk.getTabState(31).timeoutCount, 1);
});

test("test_executeScript_timeout", async () => {
  const timers = createFakeTimerHarness();
  let calls = 0;
  const chromeApi = {
    scripting: {
      executeScript() {
        calls += 1;
        return calls === 1 ? new Promise(() => {}) : Promise.resolve([{ result: "recovered" }]);
      },
    },
  };
  const brk = new TabIpcBreaker({ chromeApi, timeoutMs: 4000, setTimeoutFn: timers.setTimeoutFn, clearTimeoutFn: timers.clearTimeoutFn });

  const p = brk.executeScript(41, { target: { tabId: 41 }, world: "MAIN", func: () => 1 });
  await timers.fireAll();
  const timedOut = await p;
  assert.equal(timedOut.timedOut, true);
  assert.equal(brk.shouldSkipTick(41), true);

  const paused = await brk.executeScript(41, { target: { tabId: 41 }, func: () => 2 });
  assert.equal(paused.reason, "tab_hung_paused");
  assert.equal(calls, 1);

  assert.equal(brk.resetTab(41), true);
  assert.equal(brk.shouldSkipTick(41), false);
  const okRes = await brk.executeScript(41, { target: { tabId: 41 }, func: () => 3 });
  assert.equal(okRes.ok, true);
  assert.deepEqual(okRes.results, [{ result: "recovered" }]);
});

test("test_clearTab_cleanup", async () => {
  const timers = createFakeTimerHarness();
  const chromeApi = { tabs: { sendMessage: () => new Promise(() => {}) } };
  const brk = new TabIpcBreaker({ chromeApi, setTimeoutFn: timers.setTimeoutFn, clearTimeoutFn: timers.clearTimeoutFn });
  const p = brk.sendMessage(51, { type: "HANG" });
  await timers.fireAll();
  await p;
  assert.equal(brk.isTabHung(51), true);
  assert.equal(brk.clearTab(51), true);
  assert.equal(brk.isTabHung(51), false);
  assert.equal(brk.clearTab(51), false);
  brk.dispose();
  assert.equal(brk.shouldSkipTick(51), false);
});

test("test_createIpcBreaker_detach", async () => {
  const timers = createFakeTimerHarness();
  const dbgCalls = [];
  const chromeApi = {
    runtime: {},
    tabs: { onRemoved: { addListener() {} } },
    scripting: { executeScript: () => new Promise(() => {}) },
    debugger: {
      async attach(target) { dbgCalls.push({ op: "attach", tabId: target.tabId }); },
      async sendCommand(target, method) { dbgCalls.push({ op: "sendCommand", tabId: target.tabId, method }); return {}; },
      async detach(target) { dbgCalls.push({ op: "detach", tabId: target.tabId }); },
      onEvent: { addListener() {} },
      onDetach: { addListener() {} },
    },
  };
  const ka = new CdpTabKeepAwake({ chromeApi });
  ka.ipcBreaker = CdpTabKeepAwake.createIpcBreaker({
    chromeApi,
    keepAwake: ka,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  const acq = await ka.acquire(61, { reason: "sprint" });
  assert.equal(acq.ok, true);
  assert.equal(acq.screencastActive, false);
  assert.equal(dbgCalls.some((c) => c.method === "Page.startScreencast"), false);

  const pending = ka.ipcBreaker.executeScript(61, { target: { tabId: 61 }, func: () => 1 });
  await timers.fireAll();
  const out = await pending;
  assert.equal(out.timedOut, true);
  assert.equal(ka.isHeld(61), false);
  assert.equal(dbgCalls.some((c) => c.op === "detach" && c.tabId === 61), true);
  assert.equal(dbgCalls.some((c) => c.method === "Page.stopScreencast"), false);
});

test("test_createIpcBreaker_vendor", () => {
  const cfgPath = new URL("../../../../../data/vendor_targets.json", import.meta.url);
  const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  const cdpTargets = (cfg.targets || []).filter((t) => Array.isArray(t.modules) && t.modules.includes("chromex/CdpTabKeepAwake.js"));
  assert.ok(cdpTargets.length >= 2);
  for (const target of cdpTargets) {
    assert.equal(target.modules.includes("chromex/TabIpcBreaker.js"), true, `${target.project} missing chromex/TabIpcBreaker.js`);
  }
});
