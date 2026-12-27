import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { GeminiMainWorldKernel } from "../../../../../lib/javascript/mxy/core/chromex/GeminiMainWorldKernel.js";

test("GeminiMainWorldKernel stays <= 450L, serializes in node:vm with zero closures, and tracks 2500ms velocity + 6000ms auto-heal", () => {
  const src = fs
    .readFileSync(
      new URL("../../../../../lib/javascript/mxy/core/chromex/GeminiMainWorldKernel.js", import.meta.url),
      "utf8"
    )
    .replace(/\r\n/g, "\n");
  const lines = src.endsWith("\n") ? src.split("\n").length - 1 : src.split("\n").length;
  assert.ok(lines <= 450, `Expected GeminiMainWorldKernel.js <= 450L, got ${lines}`);
  assert.equal((src.match(/\bexport\s+class\b/g) || []).length, 1);

  let fakeNow = 10000;
  const sandbox = {
    document: { hidden: false, documentElement: { getAttribute: () => null, setAttribute() {}, removeAttribute() {} } },
    window: {
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
    },
  };
  const bootSrc = "(" + GeminiMainWorldKernel.getMainWorldBootstrap().toString() + ")()";
  const ver = vm.runInNewContext(bootSrc, sandbox);
  assert.equal(ver, "1.5.0");

  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  assert.deepEqual(Object.keys(rt.PAGE_STATES), Object.keys(GeminiMainWorldKernel.PAGE_STATES));
  assert.deepEqual(Object.keys(rt.PICKER_STATUS), Object.keys(GeminiMainWorldKernel.PICKER_STATUS));

  const mon = rt.stateMonitor;
  mon.nowFn = () => fakeNow;
  const callerBaseline = { userCount: 1, modelCount: 1 };
  mon.markSubmissionStarted(callerBaseline);
  callerBaseline.userCount = 99;
  assert.equal(mon.currentState, "SUBMITTED_PRE_MOUNT");
  assert.deepEqual({ ...rt._activeBaseline }, { userCount: 1, modelCount: 1 });

  // Character velocity stays active within 2500ms window
  fakeNow = 10500;
  const ev1 = mon.evalVelocityAndAutoHeal({
    turnKey: "m-1", vis: 120, th: 40, stopVis: false, thinkAct: false,
    uploadAct: false, replayAct: false, hasNewModel: true, hasErr: false, prior: "STREAMING",
  });
  assert.equal(ev1.velActive, true);
  assert.equal(ev1.healed, false);

  // At +2000ms (still < 2500ms), velActive holds true
  fakeNow = 12400;
  const ev2 = mon.evalVelocityAndAutoHeal({
    turnKey: "m-1", vis: 120, th: 40, stopVis: false, thinkAct: false,
    uploadAct: false, replayAct: false, hasNewModel: true, hasErr: false, prior: "STREAMING",
  });
  assert.equal(ev2.velActive, true);

  // At +6500ms (>= 6000ms zero-delta with stop hidden), auto-heal clears latched baseline
  fakeNow = 17000;
  const ev3 = mon.evalVelocityAndAutoHeal({
    turnKey: "m-1", vis: 120, th: 40, stopVis: false, thinkAct: false,
    uploadAct: false, replayAct: false, hasNewModel: true, hasErr: false, prior: "STREAMING",
  });
  assert.equal(ev3.velActive, false);
  assert.equal(ev3.healed, true);
  assert.equal(rt._activeBaseline, null);
});

test("GeminiMainWorldKernel routes hidden-tab sleep(>=5ms) and requestAnimationFrame via CustomEvent without hijacking window.setTimeout", async () => {
  class FakeCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.detail = init.detail !== undefined ? init.detail : null;
    }
  }

  const bridgedRequests = [];
  const docListeners = new Map();
  const winListeners = new Map();
  const attrs = new Map([["data-wmc-gemx-sleep-bridge", "1"]]);

  const mockDoc = {
    hidden: true,
    documentElement: {
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
    },
    addEventListener(type, fn) {
      const arr = docListeners.get(type) || [];
      arr.push(fn);
      docListeners.set(type, arr);
    },
    dispatchEvent(ev) {
      for (const fn of docListeners.get(ev.type) || []) fn(ev);
      return true;
    },
  };

  // Throttled native setTimeout never fires < 5000ms in background tab
  const origSetTimeout = (_fn, ms) => (ms >= 5000 ? 77 : 88);
  const mockWin = {
    document: mockDoc,
    CustomEvent: FakeCustomEvent,
    setTimeout: origSetTimeout,
    clearTimeout: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    addEventListener(type, fn) {
      const arr = winListeners.get(type) || [];
      arr.push(fn);
      winListeners.set(type, arr);
    },
    dispatchEvent(ev) {
      for (const fn of winListeners.get(ev.type) || []) fn(ev);
      return true;
    },
  };

  mockDoc.addEventListener("wmc:gemx-sleep-req", (ev) => {
    const parsed = JSON.parse(ev.detail);
    bridgedRequests.push(parsed.ms);
    mockWin.dispatchEvent(
      new FakeCustomEvent("wmc:gemx-sleep-done", {
        bubbles: true,
        detail: { reqId: parsed.reqId },
      })
    );
  });

  const sandbox = { document: mockDoc, window: mockWin, CustomEvent: FakeCustomEvent };
  for (const fn of GeminiMainWorldKernel.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")()", sandbox);
  }

  assert.equal(mockWin.setTimeout, origSetTimeout, "Must never monkey-patch window.setTimeout");
  const rt = mockWin.__WMC_GEMINI_RUNTIME__;
  await rt.sleep(140);
  assert.deepEqual(bridgedRequests, [140]);

  let rafFired = false;
  await new Promise((resolve) => {
    mockWin.requestAnimationFrame(() => {
      rafFired = true;
      resolve();
    });
  });
  assert.equal(rafFired, true);
  assert.deepEqual(bridgedRequests, [140, 5]);
});

test("GeminiMainWorldKernel DOM helpers assign stable turn UIDs, resolve child rects, strip icons, and toggle replay flags", () => {
  const attrs = new Map();
  const childSpan = {
    tagName: "SPAN",
    textContent: "Carbon High",
    getBoundingClientRect: () => ({ left: 20, top: 30, width: 110, height: 24 }),
  };
  const wrapperItem = {
    tagName: "GEM-MENU-ITEM",
    attrs: { "aria-label": "Carbon High", "data-message-id": "msg-42" },
    getAttribute(k) { return this.attrs[k] || null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
    querySelectorAll: () => [childSpan],
    cloneNode: () => ({
      textContent: "check Carbon High",
      querySelectorAll: (sel) => (String(sel).includes("mat-icon") ? [{ remove() {} }] : []),
    }),
    click() { this.clicked = true; },
    dispatchEvent() { return true; },
  };

  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  try {
    globalThis.document = {
      hidden: false,
      documentElement: {
        getAttribute: (k) => attrs.get(k) || null,
        setAttribute: (k, v) => attrs.set(k, String(v)),
        removeAttribute: (k) => attrs.delete(k),
      },
    };
    globalThis.window = {
      document: globalThis.document,
      getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
      setTimeout: (fn) => setTimeout(fn, 0),
      clearTimeout: (id) => clearTimeout(id),
    };

    const rt = {};
    GeminiMainWorldKernel.installInCurrentContext(rt);

    const uid1 = rt.ensureNodeTurnUid(wrapperItem, "m");
    const uid2 = rt.ensureNodeTurnUid(wrapperItem, "m");
    assert.equal(uid1, uid2);
    assert.match(uid1, /^m-\d+$/);
    assert.equal(rt.extractNodeMessageId(wrapperItem), "msg-42");

    assert.equal(rt.isVisibleRect(wrapperItem), true);
    assert.equal(rt.isGemxInjectedElement({ id: "wmc-gemx-root" }), true);
    assert.equal(rt.isGemxInjectedElement(wrapperItem), false);

    rt.dispatchRealCoordinateClick(wrapperItem);
    assert.equal(wrapperItem.clicked, true);

    assert.equal(rt.isReplaySendFlagActive(), false);
    rt.setReplaySendFlag(true);
    assert.equal(rt.isReplaySendFlagActive(), true);
    rt.setReplaySendFlag(false);
    assert.equal(rt.isReplaySendFlagActive(), false);
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
});

test("test_getMainWorldBootstrap_phantomStop", () => {
  let fakeNow = 20000;
  const sandbox = {
    document: { hidden: false, documentElement: { getAttribute: () => null, setAttribute() {}, removeAttribute() {} } },
    window: { setTimeout: (fn) => { fn(); return 1; }, clearTimeout: () => {} },
  };
  vm.runInNewContext("(" + GeminiMainWorldKernel.getMainWorldBootstrap().toString() + ")()", sandbox);
  const mon = sandbox.window.__WMC_GEMINI_RUNTIME__.stateMonitor;
  mon.nowFn = () => fakeNow;
  mon.markSubmissionStarted({ userCount: 1, modelCount: 1 });

  const footer = "Done.\nContext Telemetry | Turn: 3 | Context: 90k tok (GREEN)";
  const ev0 = mon.evalVelocityAndAutoHeal({
    turnKey: "m-2", vis: 310, th: 0, stopVis: true, hasBottomActionBar: false, cleanTurnText: footer, prior: "STREAMING",
  });
  assert.equal(ev0.healed, false);

  fakeNow = 25999;
  const evPre = mon.evalVelocityAndAutoHeal({
    turnKey: "m-2", vis: 310, th: 0, stopVis: true, hasBottomActionBar: false, cleanTurnText: footer, prior: "STREAMING",
  });
  assert.equal(evPre.healed, false);

  fakeNow = 26000;
  const evHeal = mon.evalVelocityAndAutoHeal({
    turnKey: "m-2", vis: 310, th: 0, stopVis: true, hasBottomActionBar: false, cleanTurnText: footer, prior: "STREAMING",
  });
  assert.equal(evHeal.healed, true);
  assert.equal(evHeal.phantomStopCleared, true);
  assert.equal(sandbox.window.__WMC_GEMINI_RUNTIME__._activeBaseline, null);

  fakeNow = 27000;
  const evBar = mon.evalVelocityAndAutoHeal({
    turnKey: "m-2", vis: 310, th: 0, stopVis: true, hasBottomActionBar: true, prior: "IDLE",
  });
  assert.equal(evBar.healed, true);
  assert.equal(evBar.phantomStopCleared, true);
});

test("test_getMainWorldSleepBootstrap_unfocused", async () => {
  class FakeCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.detail = init.detail !== undefined ? init.detail : null;
    }
  }

  let focused = false;
  let origRafCalls = 0;
  const bridgedMs = [];
  const docListeners = new Map();
  const winListeners = new Map();
  const attrs = new Map([["data-wmc-gemx-sleep-bridge", "1"]]);

  const mockDoc = {
    hidden: false,
    visibilityState: "visible",
    hasFocus: () => focused,
    documentElement: {
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
    },
    addEventListener(type, fn) {
      const arr = docListeners.get(type) || [];
      arr.push(fn);
      docListeners.set(type, arr);
    },
    dispatchEvent(ev) {
      for (const fn of docListeners.get(ev.type) || []) fn(ev);
      return true;
    },
  };

  const mockWin = {
    document: mockDoc,
    CustomEvent: FakeCustomEvent,
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
    requestAnimationFrame: (cb) => { origRafCalls += 1; cb(1); return 1; },
    cancelAnimationFrame: () => {},
    addEventListener(type, fn) {
      const arr = winListeners.get(type) || [];
      arr.push(fn);
      winListeners.set(type, arr);
    },
    removeEventListener(type, fn) {
      const arr = winListeners.get(type) || [];
      winListeners.set(type, arr.filter((x) => x !== fn));
    },
    dispatchEvent(ev) {
      for (const fn of winListeners.get(ev.type) || []) fn(ev);
      return true;
    },
  };

  mockDoc.addEventListener("wmc:gemx-sleep-req", (ev) => {
    const parsed = JSON.parse(ev.detail);
    bridgedMs.push(parsed.ms);
    mockWin.dispatchEvent(new FakeCustomEvent("wmc:gemx-sleep-done", { bubbles: true, detail: { reqId: parsed.reqId } }));
  });

  const sandbox = { document: mockDoc, window: mockWin, CustomEvent: FakeCustomEvent };
  for (const fn of GeminiMainWorldKernel.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")()", sandbox);
  }
  const rt = mockWin.__WMC_GEMINI_RUNTIME__;

  // Unfocused visible tab: rt.sleep still bridges, but rAF must pass straight to native origRaf.
  await rt.sleep(90);
  await new Promise((resolve) => mockWin.requestAnimationFrame(() => resolve()));
  assert.deepEqual(bridgedMs, [90]);
  assert.equal(origRafCalls, 1);

  // Focused visible tab: both rt.sleep and rAF stay native.
  focused = true;
  await rt.sleep(80);
  await new Promise((resolve) => mockWin.requestAnimationFrame(() => resolve()));
  assert.deepEqual(bridgedMs, [90]);
  assert.equal(origRafCalls, 2);

  // Forced sleep bridge on a visible tab: rt.sleep bridges, rAF stays native.
  attrs.set("data-wmc-gemx-force-sleep-bridge", "1");
  await rt.sleep(60);
  await new Promise((resolve) => mockWin.requestAnimationFrame(() => resolve()));
  assert.deepEqual(bridgedMs, [90, 60]);
  assert.equal(origRafCalls, 3);

  // Hidden tab via document.hidden === true or visibilityState === "hidden": rAF bridges cleanly.
  mockDoc.hidden = true;
  await new Promise((resolve) => mockWin.requestAnimationFrame(() => resolve()));
  assert.deepEqual(bridgedMs, [90, 60, 5]);
  assert.equal(origRafCalls, 3);

  mockDoc.hidden = false;
  mockDoc.visibilityState = "hidden";
  await new Promise((resolve) => mockWin.requestAnimationFrame(() => resolve()));
  assert.deepEqual(bridgedMs, [90, 60, 5, 5]);
  assert.equal(origRafCalls, 3);
});

test("test_getMainWorldBootstrap_hostBind", async () => {
  const counts = { set: 0, clr: 0, raf: 0, caf: 0, gcs: 0 };
  const mockDoc = {
    hidden: false,
    hasFocus: () => true,
    documentElement: { getAttribute: () => null, setAttribute() {}, removeAttribute() {} },
  };
  const strictWin = { document: mockDoc };
  strictWin.setTimeout = function strictSet(fn) {
    if (this !== strictWin) throw new TypeError("Illegal invocation");
    counts.set += 1;
    fn();
    return 101;
  };
  strictWin.clearTimeout = function strictClr() {
    if (this !== strictWin) throw new TypeError("Illegal invocation");
    counts.clr += 1;
  };
  strictWin.requestAnimationFrame = function strictRaf(cb) {
    if (this !== strictWin) throw new TypeError("Illegal invocation");
    counts.raf += 1;
    cb(16);
    return 202;
  };
  strictWin.cancelAnimationFrame = function strictCaf() {
    if (this !== strictWin) throw new TypeError("Illegal invocation");
    counts.caf += 1;
  };
  strictWin.getComputedStyle = function strictGcs() {
    if (this !== strictWin) throw new TypeError("Illegal invocation");
    counts.gcs += 1;
    return { display: "block", visibility: "visible", opacity: "1" };
  };
  strictWin.__WMC_HIDDEN_SLEEP_STATE__ = {
    origRaf: strictWin.requestAnimationFrame,
    origCaf: strictWin.cancelAnimationFrame,
  };

  const sandbox = { document: mockDoc, window: strictWin };
  vm.runInNewContext("(" + GeminiMainWorldKernel.getMainWorldBootstrap().toString() + ")()", sandbox);
  const rt = strictWin.__WMC_GEMINI_RUNTIME__;

  await rt.sleep(10);
  strictWin.requestAnimationFrame(() => {});
  strictWin.cancelAnimationFrame(202);
  const rect = rt.getEffectiveRect({
    getBoundingClientRect: () => ({ left: 1, top: 2, width: 50, height: 20 }),
  });
  assert.equal(rect.width, 50);
  assert.equal(counts.set, 1);
  assert.equal(counts.raf, 1);
  assert.equal(counts.caf, 1);
  assert.equal(counts.gcs, 1);
  rt.bindHostCallable(strictWin.clearTimeout, strictWin)(101);
  assert.equal(counts.clr, 1);
});

test("test_getEffectiveRect_wrappers", () => {
  const leafBtn = {
    tagName: "CUSTOM-PILL-TRIGGER",
    getAttribute: () => null,
    getBoundingClientRect: () => ({ left: 84, top: 10, width: 96, height: 32 }),
  };
  const switcher = {
    tagName: "BARD-MODE-SWITCHER",
    className: "sparkle-in-header mode-picker-in-header",
    children: [leafBtn],
    getAttribute: (k) => (k === "class" ? "sparkle-in-header mode-picker-in-header" : null),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
  };
  const pillWrap = {
    tagName: "DIV",
    className: "side-nav-menu-button with-pill-ui",
    children: [switcher],
    getAttribute: (k) => (k === "class" ? "side-nav-menu-button with-pill-ui" : null),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
  };
  const outerNavBtn = {
    tagName: "CHAT-APP-SIDE-NAV-MENU-BUTTON",
    children: [pillWrap],
    getAttribute: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
    click() { this.clicked = true; },
    dispatchEvent() { return true; },
  };
  const hiddenLeaf = {
    tagName: "BUTTON",
    visible: false,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
  };
  const occludedSwitcher = {
    tagName: "BARD-MODE-SWITCHER",
    children: [hiddenLeaf],
    getAttribute: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
  };

  const rt = {};
  GeminiMainWorldKernel.installInCurrentContext(rt);
  const resolved = rt.getEffectiveRect(outerNavBtn);
  assert.deepEqual(resolved, { left: 84, top: 10, width: 96, height: 32 });
  assert.equal(rt.isVisibleRect(outerNavBtn), true);
  assert.equal(rt.isVisibleRect(switcher), true);
  rt.dispatchRealCoordinateClick(outerNavBtn);
  assert.equal(outerNavBtn.clicked, true);

  assert.equal(rt.getEffectiveRect(occludedSwitcher), null);
  assert.equal(rt.isVisibleRect(occludedSwitcher), false);
});

test("test_getMainWorldSleepBootstrap_teardown", async () => {
  class FakeCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.detail = init.detail !== undefined ? init.detail : null;
    }
  }

  const reqs = [];
  const docListeners = new Map();
  const winListeners = new Map();
  const attrs = new Map([["data-wmc-gemx-sleep-bridge", "1"]]);
  const counts = { set: 0, clr: 0, raf: 0, caf: 0 };

  const mockDoc = {
    hidden: true,
    visibilityState: "hidden",
    hasFocus: () => false,
    documentElement: {
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
    },
    addEventListener(type, fn) {
      const arr = docListeners.get(type) || [];
      arr.push(fn);
      docListeners.set(type, arr);
    },
    dispatchEvent(ev) {
      for (const fn of docListeners.get(ev.type) || []) fn(ev);
      return true;
    },
  };

  let timerSeq = 1;
  const mockWin = {
    document: mockDoc,
    CustomEvent: FakeCustomEvent,
    addEventListener(type, fn) {
      const arr = winListeners.get(type) || [];
      arr.push(fn);
      winListeners.set(type, arr);
    },
    removeEventListener(type, fn) {
      const arr = winListeners.get(type) || [];
      winListeners.set(type, arr.filter((x) => x !== fn));
    },
    dispatchEvent(ev) {
      for (const fn of winListeners.get(ev.type) || []) fn(ev);
      return true;
    },
  };
  mockWin.setTimeout = function strictSet(fn, ms) {
    if (this !== mockWin) throw new TypeError("Illegal invocation");
    counts.set += 1;
    const id = ++timerSeq;
    if (ms < 4000) fn();
    return id;
  };
  mockWin.clearTimeout = function strictClr() {
    if (this !== mockWin) throw new TypeError("Illegal invocation");
    counts.clr += 1;
  };
  mockWin.requestAnimationFrame = function strictRaf(cb) {
    if (this !== mockWin) throw new TypeError("Illegal invocation");
    counts.raf += 1;
    cb(16);
    return 77;
  };
  mockWin.cancelAnimationFrame = function strictCaf() {
    if (this !== mockWin) throw new TypeError("Illegal invocation");
    counts.caf += 1;
  };
  const rawOrigRaf = mockWin.requestAnimationFrame;
  const rawOrigCaf = mockWin.cancelAnimationFrame;

  mockDoc.addEventListener("wmc:gemx-sleep-req", (ev) => {
    reqs.push(JSON.parse(ev.detail));
  });

  const sandbox = { document: mockDoc, window: mockWin, CustomEvent: FakeCustomEvent };
  for (const fn of GeminiMainWorldKernel.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")()", sandbox);
  }
  const rt = mockWin.__WMC_GEMINI_RUNTIME__;
  assert.notEqual(mockWin.requestAnimationFrame, rawOrigRaf);
  assert.equal((winListeners.get("wmc:gemx-sleep-done") || []).length, 1);

  // Two concurrent bridged sleeps: invalidation on the first must disarm and unblock the second via setTimeout.
  const p1 = rt.sleep(25);
  const p2 = rt.sleep(40);
  assert.equal(reqs.length, 2);

  mockWin.dispatchEvent(
    new FakeCustomEvent("wmc:gemx-sleep-done", {
      bubbles: true,
      detail: JSON.stringify({ reqId: reqs[0].reqId, contextInvalidated: true }),
    })
  );
  await Promise.all([p1, p2]);

  assert.equal(mockWin.__WMC_HIDDEN_SLEEP_STATE__.disarmed, true);
  assert.equal(rt.isSleepBridgeActive(), false);
  assert.equal(mockWin.requestAnimationFrame, rawOrigRaf);
  assert.equal(mockWin.cancelAnimationFrame, rawOrigCaf);
  assert.equal((winListeners.get("wmc:gemx-sleep-done") || []).length, 0);

  // Subsequent sleeps and rAF stay on native bound timers even while tab is hidden.
  const prevSet = counts.set;
  await rt.sleep(30);
  assert.equal(reqs.length, 2);
  assert.ok(counts.set > prevSet);
  mockWin.requestAnimationFrame(() => {});
  mockWin.cancelAnimationFrame(77);
  assert.equal(counts.raf, 1);
  assert.equal(counts.caf, 1);

  // Re-running the sleep bootstrap after disarm must not re-hijack native rAF.
  vm.runInNewContext("(" + GeminiMainWorldKernel.getMainWorldSleepBootstrap().toString() + ")()", sandbox);
  assert.equal(mockWin.requestAnimationFrame, rawOrigRaf);
});
