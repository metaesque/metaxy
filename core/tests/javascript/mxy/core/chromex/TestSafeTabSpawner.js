import assert from "node:assert/strict";
import test from "node:test";

import { CdpTabKeepAwake } from "../../../../../lib/javascript/mxy/core/chromex/CdpTabKeepAwake.js";
import { GeminiComposerUploader } from "../../../../../lib/javascript/mxy/core/chromex/GeminiComposerUploader.js";
import { GeminiPageRuntime } from "../../../../../lib/javascript/mxy/core/chromex/GeminiPageRuntime.js";
import { SafeTabSpawner } from "../../../../../lib/javascript/mxy/core/chromex/SafeTabSpawner.js";

test("SafeTabSpawner blocks 6-way concurrent spawn storms synchronously and pins windowId", async () => {
  let now = 100000;
  let createdCount = 0;
  const createdArgs = [];
  const chromeMock = {
    tabs: {
      async create(props) {
        createdCount += 1;
        createdArgs.push(props);
        await new Promise((r) => setTimeout(r, 25));
        return { id: 500 + createdCount, windowId: props.windowId ?? 77, url: props.url };
      },
    },
  };
  const spawner = new SafeTabSpawner({ nowFn: () => now });
  const results = await Promise.all(
    Array.from({ length: 6 }, () =>
      spawner.openGeminiTab({
        url: "https://gemini.google.com/u/1/app",
        scopeKey: "handoff:sprint-2d-2",
        senderTab: { id: 10, windowId: 42 },
        active: false,
        enforceRateLimit: true,
        chromeApi: chromeMock,
      })
    )
  );
  const winners = results.filter((r) => r.ok);
  const blocked = results.filter((r) => r.statusCode === "SPAWN_ALREADY_IN_FLIGHT");
  assert.equal(createdCount, 1);
  assert.equal(winners.length, 1);
  assert.equal(blocked.length, 5);
  assert.equal(createdArgs[0].windowId, 42);
  assert.equal(createdArgs[0].active, false);
});

test("SafeTabSpawner enforces sliding-window rate limits and trips /sorry WAF circuit breaker", async () => {
  let now = 500000;
  let wafTrips = 0;
  let nextUrl = "https://gemini.google.com/u/1/app";
  const sessionStore = {};
  const chromeMock = {
    storage: {
      session: {
        get(keys, cb) { cb({ [keys[0]]: sessionStore[keys[0]] }); },
        set(obj) { Object.assign(sessionStore, obj); },
      },
    },
    tabs: {
      async create(props) {
        return { id: 901, url: nextUrl || props.url };
      },
      async get() {
        return { id: 901, url: nextUrl };
      },
    },
  };
  const spawner = new SafeTabSpawner({
    minIntervalMs: 8000,
    maxPerMinute: 2,
    maxPerTenMinutes: 4,
    nowFn: () => now,
    onWafTripped: () => { wafTrips += 1; },
  });

  const first = await spawner.openGeminiTab({ url: nextUrl, enforceRateLimit: true, chromeApi: chromeMock });
  assert.equal(first.ok, true);

  now += 2000;
  const tooSoon = await spawner.openGeminiTab({ url: nextUrl, enforceRateLimit: true, chromeApi: chromeMock });
  assert.equal(tooSoon.ok, false);
  assert.equal(tooSoon.statusCode, "TAB_SPAWN_RATE_LIMITED");

  now += 9000;
  const second = await spawner.openGeminiTab({ url: nextUrl, enforceRateLimit: true, chromeApi: chromeMock });
  assert.equal(second.ok, true);

  now += 9000;
  const overMinuteCap = await spawner.openGeminiTab({ url: nextUrl, enforceRateLimit: true, chromeApi: chromeMock });
  assert.equal(overMinuteCap.ok, false);
  assert.equal(overMinuteCap.statusCode, "TAB_SPAWN_RATE_LIMITED");

  now += 65000;
  nextUrl = "https://www.google.com/sorry/index?continue=https://gemini.google.com/app";
  const sorryRes = await spawner.openGeminiTab({ url: "https://gemini.google.com/app", enforceRateLimit: true, chromeApi: chromeMock });
  assert.equal(sorryRes.ok, false);
  assert.equal(sorryRes.wafBlocked, true);
  assert.equal(wafTrips, 1);
  assert.equal(
    SafeTabSpawner.isUnusualTrafficError('Cannot access contents of url "https://www.google.com/sorry/index?continue=x"'),
    true
  );

  now += 20000;
  nextUrl = "https://gemini.google.com/u/1/app";
  const duringCooldown = await spawner.openGeminiTab({ url: nextUrl, enforceRateLimit: true, chromeApi: chromeMock });
  assert.equal(duringCooldown.ok, false);
  assert.equal(duringCooldown.wafBlocked, true);

  spawner.clearWafBlock(chromeMock);
  const afterClear = await spawner.openGeminiTab({ url: nextUrl, enforceRateLimit: true, chromeApi: chromeMock });
  assert.equal(afterClear.ok, true);
});

test("GeminiComposerUploader re-acquires cold-swapped .ql-editor and stops multi-drop storms once defaultPrevented", async () => {
  const rt = {};
  GeminiPageRuntime.getMainWorldSleepBootstrap();
  GeminiComposerUploader.installInCurrentContext(rt);

  let dropCalls = 0;
  const makeDropTarget = (prevent) => ({
    hidden: false,
    closest: () => null,
    dispatchEvent(ev) {
      if (ev.type === "drop") {
        dropCalls += 1;
        if (prevent && typeof ev.preventDefault === "function") ev.preventDefault();
      }
      return !prevent;
    },
  });
  const dropzone = makeDropTarget(true);
  const richTextarea = makeDropTarget(true);

  const currentEditor = {
    isConnected: true,
    textContent: "",
    innerText: "",
    classList: { remove() {} },
    focus() {},
    click() {},
    dispatchEvent() {},
  };
  const freshEditor = {
    isConnected: true,
    textContent: "",
    innerText: "",
    childNodes: [],
    classList: { remove() {} },
    focus() {},
    click() {},
    appendChild(n) { this.childNodes.push(n); this.textContent += (n.textContent || "") + "\n"; this.innerText = this.textContent; },
    dispatchEvent() {},
  };

  rt.sleep = async () => {};
  rt.getPromptEditor = () => (currentEditor.isConnected ? currentEditor : freshEditor);
  rt.getEditorPlainText = (el) => String(el?.innerText || el?.textContent || "");
  rt.getQuillInstance = () => ({
    setText() { currentEditor.isConnected = false; },
    getText: () => "",
    update() {},
  });
  rt._chipDom.docOf = () => ({
    activeElement: freshEditor,
    querySelector: () => null,
    querySelectorAll: (sel) => {
      if (sel === "[xapfileselectordropzone]") return [dropzone];
      if (sel === "rich-textarea") return [richTextarea];
      return [];
    },
    createRange: () => ({
      selectNodeContents(el) { this._el = el; },
      collapse() {},
      deleteContents() { if (this._el) { this._el.textContent = ""; this._el.innerText = ""; this._el.childNodes = []; } },
      insertNode(frag) {
        if (this._el && frag._parts) {
          this._el.textContent = frag._parts.join("\n");
          this._el.innerText = this.textContent;
        }
      },
    }),
    createDocumentFragment: () => ({
      _parts: [],
      appendChild(p) { this._parts.push(p.textContent || ""); },
    }),
    createElement: (tag) => ({
      tagName: tag.toUpperCase(),
      textContent: "",
      appendChild(c) { this.textContent += c.textContent || ""; },
    }),
    createTextNode: (t) => ({ textContent: t }),
  });

  const populated = await rt.populatePromptEditor(currentEditor, "[HIGH]\nCold tab swapped editor prompt");
  assert.equal(populated, true);
  assert.match(freshEditor.textContent, /Cold tab swapped editor prompt/);

  const prevDrag = globalThis.DragEvent;
  globalThis.DragEvent = class FakeDragEvent {
    constructor(type) { this.type = type; this.defaultPrevented = false; }
    preventDefault() { this.defaultPrevented = true; }
  };
  try {
    await assert.rejects(
      () =>
        rt.attachOrStageFiles([{ name: "part01_of_06.m4a", content: "YWJj", encoding: "base64" }], {
          affordanceWaitMs: 0,
          pastePollMs: 10,
          dropPollMs: 10,
          enableFileInputFallback: false,
          waitForUploadComplete: false,
        }),
      /ATTACHMENT_FAILED/
    );
    assert.equal(dropCalls, 1);
  } finally {
    globalThis.DragEvent = prevDrag;
  }
});

test("CdpTabKeepAwake preserves externalDebugger safety and escalates EDITOR_POPULATE_FAILED", async () => {
  const chromeExternal = {
    runtime: {},
    debugger: {
      attach(_target, _ver, cb) {
        chromeExternal.runtime.lastError = { message: "Another debugger is already attached to the tab with id: 7" };
        cb();
        chromeExternal.runtime.lastError = null;
      },
      sendCommand(_target, _method, _params, cb) { cb({}); },
      detach(_target, cb) { cb(); },
    },
  };
  const kaExt = new CdpTabKeepAwake({ chromeApi: chromeExternal });
  const acqExt = await kaExt.acquire(7, { chromeApi: chromeExternal });
  assert.equal(acqExt.externalDebugger, true);
  const skipUp = await kaExt.uploadFilesViaDebugger(7, [{ name: "chunk01.m4a", content: "AAAA" }], { chromeApi: chromeExternal });
  assert.equal(skipUp.ok, false);
  assert.equal(skipUp.reason, "external_debugger");

  const chromeOwned = {
    runtime: {},
    debugger: {
      attach(_target, _ver, cb) { cb(); },
      sendCommand(_target, _method, _params, cb) { cb({}); },
      detach(_target, cb) { cb(); },
    },
  };
  const kaOwned = new CdpTabKeepAwake({ chromeApi: chromeOwned });
  let stageAttempts = 0;
  const escalated = await CdpTabKeepAwake.stageWithColdEscalation(8, {
    runStageFn: async () => {
      stageAttempts += 1;
      return stageAttempts === 1
        ? { ok: false, error: "EDITOR_POPULATE_FAILED: detached node" }
        : { ok: true, staged: true };
    },
    fileSpecs: [],
    prompt: "Hello from Emacs",
    isColdTab: true,
    keepAwake: kaOwned,
    chromeApi: chromeOwned,
  });
  assert.equal(escalated.ok, true);
  assert.equal(stageAttempts, 2);
});

test("test_openGeminiTab_tenMinWaitAndHumanOverride", async () => {
  assert.equal(SafeTabSpawner.formatRetryWait(222000), "3m 42s");
  assert.equal(SafeTabSpawner.formatRetryWait(45000), "45s");
  assert.equal(SafeTabSpawner.formatRetryWait(600000), "10m");

  let now = 1_000_000;
  let nextId = 700;
  const chromeMock = {
    tabs: {
      async create(props) {
        nextId += 1;
        return { id: nextId, windowId: props.windowId ?? 11, url: props.url };
      },
    },
  };
  const spawner = new SafeTabSpawner({
    minIntervalMs: 8000,
    maxPerMinute: 2,
    maxPerTenMinutes: 3,
    nowFn: () => now,
  });

  // Spawn 3 tabs spaced > 60s apart so the 10-min cap (3 per 10m) is reached cleanly
  const t0 = now;
  assert.equal((await spawner.openGeminiTab({ enforceRateLimit: true, chromeApi: chromeMock })).ok, true);
  now = t0 + 70_000;
  assert.equal((await spawner.openGeminiTab({ enforceRateLimit: true, chromeApi: chromeMock })).ok, true);
  now = t0 + 140_000;
  assert.equal((await spawner.openGeminiTab({ enforceRateLimit: true, chromeApi: chromeMock })).ok, true);

  // At t0 + 378_000ms, remaining wait until 600_000ms is 222_000ms == 3m 42s
  now = t0 + 378_000;
  const tenMinBlocked = await spawner.openGeminiTab({ enforceRateLimit: true, chromeApi: chromeMock });
  assert.equal(tenMinBlocked.ok, false);
  assert.equal(tenMinBlocked.statusCode, "TAB_SPAWN_RATE_LIMITED");
  assert.equal(tenMinBlocked.cooldownMs, 222_000);
  assert.match(tenMinBlocked.error, /Max 3 automated Gemini tabs per 10 min reached \(retry in 3m 42s\)/);

  // Autonomous/YOLO spawns remain unbreakably rate-limited even if humanOverride: true is passed
  for (const autoFlag of [{ autonomous: true }, { yolo: true }, { autoAttach: true }]) {
    const blockedAuto = await spawner.openGeminiTab({
      enforceRateLimit: true,
      humanOverride: true,
      ...autoFlag,
      chromeApi: chromeMock,
    });
    assert.equal(blockedAuto.ok, false);
    assert.equal(blockedAuto.statusCode, "TAB_SPAWN_RATE_LIMITED");
  }

  // Explicit human click with humanOverride === true bypasses 10-min, 60s, and minInterval caps
  const overridden = await spawner.openGeminiTab({
    enforceRateLimit: true,
    humanOverride: true,
    chromeApi: chromeMock,
  });
  assert.equal(overridden.ok, true);
  assert.equal(overridden.humanOverride, true);

  // Subsequent autonomous spawn 2s later is still blocked by rate limits
  now += 2000;
  const postOverrideAuto = await spawner.openGeminiTab({ enforceRateLimit: true, chromeApi: chromeMock });
  assert.equal(postOverrideAuto.ok, false);
  assert.equal(postOverrideAuto.statusCode, "TAB_SPAWN_RATE_LIMITED");

  // /sorry WAF circuit breaker still blocks even explicit humanOverride
  spawner.recordWafBlock("sorry_challenge", chromeMock);
  const wafBlockedOverride = await spawner.openGeminiTab({
    enforceRateLimit: true,
    humanOverride: true,
    chromeApi: chromeMock,
  });
  assert.equal(wafBlockedOverride.ok, false);
  assert.equal(wafBlockedOverride.wafBlocked, true);
  assert.equal(wafBlockedOverride.statusCode, "GOOGLE_WAF_SORRY_BLOCK");
});

test("test_openGeminiTab_fifoBurstAndTabClaims", async () => {
  let now = 200_000;
  let nextTabId = 800;
  const completionOrder = [];
  const sleepWaits = [];

  const chromeMock = {
    tabs: {
      async create(props) {
        nextTabId += 1;
        return { id: nextTabId, windowId: props.windowId ?? 9, url: props.url };
      },
    },
  };

  function strictGlobalSleep(ms) {
    if (this !== globalThis) {
      throw new TypeError("Illegal invocation");
    }
    sleepWaits.push(ms);
    now += ms;
    return Promise.resolve();
  }

  const spawner = new SafeTabSpawner({
    minIntervalMs: 8000,
    maxPerMinute: 2,
    maxPerTenMinutes: 5,
    nowFn: () => now,
    sleepFn: strictGlobalSleep,
  });

  const [r1, r2, r3] = await Promise.all(
    ["card-a", "card-b", "card-c"].map((claimId, idx) =>
      spawner
        .openGeminiTab({
          url: `https://gemini.google.com/app?seq=${idx + 1}`,
          scopeKey: `attach:${claimId}`,
          queueAcrossBurstWindow: true,
          exclusiveClaim: true,
          claimId,
          enforceRateLimit: true,
          chromeApi: chromeMock,
        })
        .then((res) => {
          completionOrder.push(claimId);
          return res;
        })
    )
  );

  assert.deepEqual(completionOrder, ["card-a", "card-b", "card-c"]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(r3.ok, true);
  assert.notEqual(r1.tabId, r2.tabId);
  assert.notEqual(r2.tabId, r3.tabId);
  assert.equal(r1.claimed, true);
  assert.equal(r2.claimed, true);
  assert.equal(r3.claimed, true);
  assert.deepEqual(sleepWaits, [8000, 52000]);
  assert.equal(now, 260_000);

  assert.equal(spawner.isTabClaimed(r1.tabId, chromeMock), true);
  assert.equal(spawner.claimTab(r1.tabId, "card-a", chromeMock), true);
  assert.equal(spawner.claimTab(r1.tabId, "card-b", chromeMock), false);
});

test("test_openGeminiTab_rightDockedWindow", async () => {
  assert.deepEqual(
    SafeTabSpawner.sanitizeWindowBounds({ left: -1200.4, top: 44.6, width: 200, height: 1080 }),
    { left: -1200, top: 45, width: 320, height: 1080 }
  );
  assert.equal(SafeTabSpawner.sanitizeWindowBounds({}), null);

  let now = 400_000;
  const winCalls = [];
  const tabCalls = [];
  let nextWinId = 300;
  let nextTabId = 900;
  let nextUrl = "https://gemini.google.com/u/1/app";
  const chromeMock = {
    windows: {
      async create(props) {
        winCalls.push(props);
        nextWinId += 1;
        nextTabId += 1;
        return { id: nextWinId, tabs: [{ id: nextTabId, windowId: nextWinId, url: nextUrl }] };
      },
    },
    tabs: {
      async create(props) {
        tabCalls.push(props);
        nextTabId += 1;
        return { id: nextTabId, windowId: props.windowId ?? 10, url: nextUrl };
      },
    },
  };
  const spawner = new SafeTabSpawner({ minIntervalMs: 5000, maxPerMinute: 2, nowFn: () => now });

  const winRes = await spawner.openGeminiTab({
    url: nextUrl,
    target: "window",
    windowBounds: { left: 1280, top: 25, width: 820, height: 1050 },
    exclusiveClaim: true,
    claimId: "dock-1",
    enforceRateLimit: true,
    chromeApi: chromeMock,
  });
  assert.equal(winRes.ok, true);
  assert.equal(winRes.spawnedWindow, true);
  assert.equal(winRes.claimed, true);
  assert.equal(winRes.windowId, 301);
  assert.deepEqual(winCalls[0], {
    url: nextUrl,
    focused: true,
    type: "normal",
    left: 1280,
    top: 25,
    width: 820,
    height: 1050,
  });

  // Sliding-window rate limit applies identically to right-docked window spawns
  now += 1000;
  const rateBlocked = await spawner.openGeminiTab({
    url: nextUrl,
    spawnMode: "right_docked_window",
    enforceRateLimit: true,
    chromeApi: chromeMock,
  });
  assert.equal(rateBlocked.ok, false);
  assert.equal(rateBlocked.statusCode, "TAB_SPAWN_RATE_LIMITED");

  // /sorry WAF circuit breaker trips on dedicated window spawns
  now += 6000;
  nextUrl = "https://www.google.com/sorry/index?continue=https://gemini.google.com/app";
  const sorryWin = await spawner.openGeminiTab({
    url: "https://gemini.google.com/app",
    spawnMode: "right_docked_window",
    enforceRateLimit: true,
    chromeApi: chromeMock,
  });
  assert.equal(sorryWin.ok, false);
  assert.equal(sorryWin.wafBlocked, true);

  // Graceful fallback to chrome.tabs.create when chrome.windows.create is absent
  spawner.clearWafBlock(chromeMock);
  now += 65000;
  nextUrl = "https://gemini.google.com/app";
  const tabOnlyChrome = { tabs: chromeMock.tabs };
  const fbRes = await spawner.openGeminiTab({
    url: nextUrl,
    target: "window",
    enforceRateLimit: true,
    chromeApi: tabOnlyChrome,
  });
  assert.equal(fbRes.ok, true);
  assert.equal(fbRes.spawnedWindow, false);
  assert.equal(tabCalls.length, 1);
});

test("test_openGeminiTab_winUpdate", async () => {
  let now = 500_000;
  let nextWinId = 410;
  let nextTabId = 950;
  const updateCalls = [];
  let failUpdate = false;

  const chromeMock = {
    windows: {
      async create(props) {
        nextWinId += 1;
        nextTabId += 1;
        return { id: nextWinId, tabs: [{ id: nextTabId, windowId: nextWinId, url: props.url }] };
      },
      async update(winId, updateInfo) {
        updateCalls.push({ winId, updateInfo });
        if (failUpdate) throw new Error("Simulated macOS window update error");
        return { id: winId, ...updateInfo };
      },
    },
    tabs: {
      async create(props) {
        nextTabId += 1;
        return { id: nextTabId, windowId: 1, url: props.url };
      },
    },
  };

  const spawner = new SafeTabSpawner({ minIntervalMs: 0, maxPerMinute: 10, maxPerTenMinutes: 20, nowFn: () => now });

  const defaultRes = await spawner.openGeminiTab({
    url: "https://gemini.google.com/u/0/app",
    target: "window",
    windowBounds: { left: 1128, top: 0, width: 582 },
    enforceRateLimit: false,
    chromeApi: chromeMock,
  });
  assert.equal(defaultRes.ok, true);
  assert.equal(defaultRes.spawnedWindow, true);
  assert.deepEqual(updateCalls[0], {
    winId: 411,
    updateInfo: { state: "normal", left: 1128, top: 0, width: 582 },
  });

  const tallRes = await spawner.openGeminiTab({
    url: "https://gemini.google.com/u/0/app",
    spawnMode: "right_docked_window",
    windowBounds: { left: 1128, top: 0, width: 582, height: 960 },
    enforceRateLimit: false,
    chromeApi: chromeMock,
  });
  assert.equal(tallRes.ok, true);
  assert.deepEqual(updateCalls[1], {
    winId: 412,
    updateInfo: { state: "normal", left: 1128, top: 0, width: 582, height: 960 },
  });

  failUpdate = true;
  const nonFatalRes = await spawner.openGeminiTab({
    url: "https://gemini.google.com/u/0/app",
    target: "window",
    windowBounds: { left: 1128, top: 0, width: 582 },
    enforceRateLimit: false,
    chromeApi: chromeMock,
  });
  assert.equal(nonFatalRes.ok, true);
  assert.equal(nonFatalRes.windowId, 413);
  assert.equal(updateCalls.length, 3);
});

test("test_openGeminiTab_macosBounds", async () => {
  let nextWinId = 510;
  let nextTabId = 980;
  const createCalls = [];
  const updateCalls = [];
  const chromeMock = {
    windows: {
      async create(props) {
        createCalls.push(props);
        nextWinId += 1;
        nextTabId += 1;
        return { id: nextWinId, tabs: [{ id: nextTabId, windowId: nextWinId, url: props.url }] };
      },
      async update(winId, updateInfo) {
        updateCalls.push({ winId, updateInfo });
        return { id: winId, ...updateInfo };
      },
    },
    tabs: {
      async create(props) {
        nextTabId += 1;
        return { id: nextTabId, windowId: 1, url: props.url };
      },
    },
  };
  const spawner = new SafeTabSpawner({ minIntervalMs: 0, maxPerMinute: 10, maxPerTenMinutes: 20 });

  const omittedRes = await spawner.openGeminiTab({
    url: "https://gemini.google.com/u/0/app",
    target: "window",
    enforceRateLimit: false,
    chromeApi: chromeMock,
  });
  assert.equal(omittedRes.ok, true);
  assert.equal(omittedRes.spawnedWindow, true);
  assert.deepEqual(omittedRes.windowBounds, { left: 1128, top: 0, width: 582 });
  assert.deepEqual(createCalls[0], {
    url: "https://gemini.google.com/u/0/app",
    focused: true,
    type: "normal",
    left: 1128,
    top: 0,
    width: 582,
  });
  assert.deepEqual(updateCalls[0], {
    winId: 511,
    updateInfo: { state: "normal", left: 1128, top: 0, width: 582 },
  });

  const emptyBoundsRes = await spawner.openGeminiTab({
    url: "https://gemini.google.com/u/0/app",
    spawnMode: "right_docked_window",
    windowBounds: {},
    enforceRateLimit: false,
    chromeApi: chromeMock,
  });
  assert.equal(emptyBoundsRes.ok, true);
  assert.deepEqual(updateCalls[1], {
    winId: 512,
    updateInfo: { state: "normal", left: 1128, top: 0, width: 582 },
  });
});

test("test_openGeminiTab_windowBurstGate", async () => {
  let now = 700_000;
  let winCreates = 0;
  let tabCreates = 0;
  const chromeMock = {
    windows: {
      async create(props) {
        winCreates += 1;
        return { id: 600 + winCreates, tabs: [{ id: 1000 + winCreates, windowId: 600 + winCreates, url: props.url }] };
      },
    },
    tabs: {
      async create(props) {
        tabCreates += 1;
        return { id: 1100 + tabCreates, windowId: 1, url: props.url };
      },
    },
  };
  const spawner = new SafeTabSpawner({ minIntervalMs: 8000, maxPerMinute: 2, maxPerTenMinutes: 5, nowFn: () => now });

  const first = await spawner.openGeminiTab({ url: "https://gemini.google.com/u/0/app", target: "window", chromeApi: chromeMock });
  assert.equal(first.ok, true);
  assert.equal(first.spawnedWindow, true);
  assert.equal(winCreates, 1);

  now += 9000;
  const second = await spawner.openGeminiTab({ url: "https://gemini.google.com/u/0/app", spawnMode: "right_docked_window", chromeApi: chromeMock });
  assert.equal(second.ok, true);
  assert.equal(second.spawnedWindow, true);
  assert.equal(winCreates, 2);

  now += 9000;
  const thirdTargetWin = await spawner.openGeminiTab({ url: "https://gemini.google.com/u/0/app", target: "window", chromeApi: chromeMock });
  assert.equal(thirdTargetWin.ok, false);
  assert.equal(thirdTargetWin.rateLimited, true);
  assert.equal(thirdTargetWin.statusCode, "TAB_SPAWN_RATE_LIMITED");
  assert.equal(winCreates, 2);

  const thirdSpawnMode = await spawner.openGeminiTab({ url: "https://gemini.google.com/u/0/app", spawnMode: "right_docked_window", chromeApi: chromeMock });
  assert.equal(thirdSpawnMode.ok, false);
  assert.equal(thirdSpawnMode.statusCode, "TAB_SPAWN_RATE_LIMITED");
  assert.equal(winCreates, 2);

  const autoOverrideBlocked = await spawner.openGeminiTab({
    url: "https://gemini.google.com/u/0/app",
    spawnMode: "right_docked_window",
    autonomous: true,
    humanOverride: true,
    chromeApi: chromeMock,
  });
  assert.equal(autoOverrideBlocked.ok, false);
  assert.equal(autoOverrideBlocked.statusCode, "TAB_SPAWN_RATE_LIMITED");
  assert.equal(winCreates, 2);

  const humanAllowed = await spawner.openGeminiTab({
    url: "https://gemini.google.com/u/0/app",
    target: "window",
    humanOverride: true,
    chromeApi: chromeMock,
  });
  assert.equal(humanAllowed.ok, true);
  assert.equal(humanAllowed.spawnedWindow, true);
  assert.equal(humanAllowed.humanOverride, true);
  assert.equal(winCreates, 3);
  assert.equal(tabCreates, 0);
});
