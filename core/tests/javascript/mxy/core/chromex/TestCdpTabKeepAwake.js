import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {
  CdpTabKeepAwake,
  installCdpTabKeepAwakeRouter,
} from "../../../../../lib/javascript/mxy/core/chromex/CdpTabKeepAwake.js";
import { GeminiComposerUploader } from "../../../../../lib/javascript/mxy/core/chromex/GeminiComposerUploader.js";

function createMockCdpChrome({ attachError = null, callbackStyle = false, commandResponder = null } = {}) {
  const calls = [], eventListeners = [], detachListeners = [], removedListeners = [], runtimeListeners = [];
  let stagedWindowSpecs = null;
  const runtime = { lastError: null, onMessage: { addListener: (fn) => runtimeListeners.push(fn) } };
  const resolveCmd = (target, method, params) =>
    typeof commandResponder === "function" ? commandResponder(target, method, params, stagedWindowSpecs) ?? {} : {};
  const debuggerApi = callbackStyle
    ? {
        attach(target, version, cb) {
          calls.push({ op: "attach", tabId: target.tabId, version });
          if (attachError) { runtime.lastError = { message: attachError }; cb(); runtime.lastError = null; return; }
          cb();
        },
        sendCommand(target, method, params, cb) {
          calls.push({ op: "sendCommand", tabId: target.tabId, method, params });
          cb(resolveCmd(target, method, params));
        },
        detach(target, cb) { calls.push({ op: "detach", tabId: target.tabId }); cb(); },
        onEvent: { addListener: (fn) => eventListeners.push(fn) },
        onDetach: { addListener: (fn) => detachListeners.push(fn) },
      }
    : {
        async attach(target, version) {
          calls.push({ op: "attach", tabId: target.tabId, version });
          if (attachError) throw new Error(attachError);
        },
        async sendCommand(target, method, params) {
          calls.push({ op: "sendCommand", tabId: target.tabId, method, params });
          return resolveCmd(target, method, params);
        },
        async detach(target) { calls.push({ op: "detach", tabId: target.tabId }); },
        onEvent: { addListener: (fn) => eventListeners.push(fn) },
        onDetach: { addListener: (fn) => detachListeners.push(fn) },
      };
  const scripting = {
    async executeScript({ func, args }) {
      const w = {}, prevWin = globalThis.window;
      globalThis.window = w;
      try {
        func(...(args || []));
        stagedWindowSpecs = w.__WMC_CDP_PENDING_SPECS__ || null;
      } finally {
        if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
      }
      return [{ result: true }];
    },
  };
  return {
    calls, eventListeners, detachListeners, removedListeners, runtimeListeners,
    chromeApi: { runtime, scripting, debugger: debuggerApi, tabs: { onRemoved: { addListener: (fn) => removedListeners.push(fn) } } },
  };
}

test("test_acquire_screencastAndSuppression", async () => {
  let fakeNow = 1700000100000;
  const mock = createMockCdpChrome();
  const mgr = new CdpTabKeepAwake({ chromeApi: mock.chromeApi, nowFn: () => fakeNow });
  assert.equal(installCdpTabKeepAwakeRouter(mgr, mock.chromeApi), true);
  const sendMsg = (payload) => new Promise((resolve) => { if (!mock.runtimeListeners[0](payload, { tab: { id: 101 } }, resolve)) resolve(null); });
  const countMethod = (m) => mock.calls.filter((c) => c.method === m).length;
  const [acq, coal] = await Promise.all([
    sendMsg({ type: "WMC_SYNC_TAB_KEEP_AWAKE", tabId: 101, active: true, reason: "audiox_run" }),
    mgr.acquire(101, { reason: "dup_inflight" }),
  ]);
  assert.deepEqual([acq.ok, acq.attached, acq.screencastActive, mgr.isHeld(101), coal.ok], [true, true, false, true, true]);
  assert.deepEqual([mock.calls.filter((c) => c.op === "attach").length, countMethod("Emulation.setFocusEmulationEnabled"), countMethod("Page.startScreencast")], [1, 1, 0]);
  const rep = await mgr.acquire(101, { reason: "idempotent_repeat" });
  assert.deepEqual([rep.ok, rep.reused, mgr.getTabStatus(101).reason, countMethod("Page.startScreencast")], [true, true, "idempotent_repeat", 0]);
  const armAcq = await mgr.acquire(101, { explicitStart: true, armSleepBridge: true, enableScreencast: true, reason: "pre_discovery" });
  assert.deepEqual([armAcq.sleepBridgeArmed, armAcq.screencastActive, mgr.getTabStatus(101).sleepBridgeArmed, mock.calls.filter((c) => c.op === "attach").length, countMethod("Page.startScreencast")], [true, true, true, 1, 1]);
  assert.equal(mock.calls.some((c) => c.method === "Page.addScriptToEvaluateOnNewDocument" && String(c.params?.source || "").includes("data-wmc-gemx-force-sleep-bridge")), true);
  fakeNow = 1700000101500;
  mock.eventListeners[0]({ tabId: 101 }, "Page.screencastFrame", { sessionId: 9 });
  assert.deepEqual([mgr.getTabStatus(101).screencastFramesAcked, mgr.getTabStatus(101).lastScreencastFrameAt], [1, 1700000101500]);
  mock.detachListeners[0]({ tabId: 101 }, "canceled_by_user");
  assert.deepEqual([mgr.isSuppressedByUser(101), (await mgr.acquire(101)).suppressed, mgr.clearUserSuppression(101), (await mgr.acquire(101, { armSleepBridge: true })).ok], [true, true, true, true]);
  const relAll = await mgr.releaseAll("done");
  assert.deepEqual([relAll.releasedCount, mgr.isHeld(101), countMethod("Page.stopScreencast")], [1, false, 0]);
  assert.equal(mock.calls.some((c) => c.method === "Runtime.evaluate" && String(c.params?.expression || "").includes("removeAttribute")), true);
  const extMock = createMockCdpChrome({ attachError: "Another debugger is already attached to tab 202", callbackStyle: true });
  const extMgr = new CdpTabKeepAwake({ chromeApi: extMock.chromeApi });
  const extAcq = await extMgr.acquire(202), extRep = await extMgr.acquire(202, { reason: "ext_repeat" });
  assert.deepEqual([extAcq.ok, extAcq.externalDebugger, extRep.reused, extMock.calls.filter((c) => c.op === "attach").length], [true, true, true, 1]);
  extMock.calls.length = 0;
  await extMgr.release(202);
  assert.equal(extMock.calls.length, 0, "External DevTools must never be detached");
});

test("test_stageWithColdEscalation_noDupRetry", async () => {
  const cdpFilesSent = [], stageContexts = [], liveTrayChips = [];
  const mock = createMockCdpChrome({
    commandResponder(_target, method, params) {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") return { nodeId: 61 + cdpFilesSent.length };
      if (method === "DOM.setFileInputFiles") {
        assert.equal(params.files.length, 1, "CDP DOM.setFileInputFiles must never receive > 1 file");
        const leaf = params.files[0].split("/").pop(), dup = liveTrayChips.includes(leaf) ? leaf.replace(/\.txt$/, " (1).txt") : leaf;
        cdpFilesSent.push(dup); liveTrayChips.push(dup);
        return {};
      }
      if (method === "Runtime.evaluate") {
        return String(params?.expression || "").includes("chipEntries")
          ? { result: { value: { chipEntries: liveTrayChips.slice() } } }
          : { result: { value: { ok: true, method: "DOM.setFileInputFiles" } } };
      }
      return {};
    },
  });
  mock.chromeApi.scripting = { async executeScript() { return [{ result: liveTrayChips.slice() }]; } };
  const twoSpecs = [
    { name: "read_t0_15b7fc.txt", localPath: "/tmp/read_t0_15b7fc.txt" },
    { name: "probe_t1_390d39.txt", localPath: "/tmp/probe_t1_390d39.txt" },
  ];
  const keepAwake = new CdpTabKeepAwake({ chromeApi: mock.chromeApi });
  const finalRes = await CdpTabKeepAwake.stageWithColdEscalation(909, {
    fileSpecs: twoSpecs, prompt: "[HIGH]\nContinue Turn 2", isColdTab: true, keepAwake, chromeApi: mock.chromeApi,
    async runStageFn(ctx = {}) {
      stageContexts.push(ctx);
      if (stageContexts.length === 1) {
        liveTrayChips.push("read_t0_15b7fc.txt");
        return { ok: false, error: "ATTACHMENT_FAILED: Could not verify (probe_t1_390d39.txt) in the Gemini prompt tray (saw 1/2 chips)" };
      }
      return { ok: true, staged: true, sent: true };
    },
  });
  assert.deepEqual([finalRes.ok, cdpFilesSent, liveTrayChips, liveTrayChips.some((c) => c.includes("(1)")), stageContexts.length, stageContexts[1].afterCdpUpload, stageContexts[1].remainingSpecs], [true, ["probe_t1_390d39.txt"], ["read_t0_15b7fc.txt", "probe_t1_390d39.txt"], false, 2, true, []]);
  const docCalls = mock.calls.filter((c) => c.method === "DOM.getDocument");
  assert.ok(docCalls.length >= 1 && docCalls.every((c) => c.params?.depth === 0 && c.params?.pierce === false));
  const setIdx = mock.calls.findIndex((c) => c.method === "DOM.setFileInputFiles"), disIdx = mock.calls.findIndex((c) => c.method === "DOM.disable");
  assert.ok(setIdx >= 0 && disIdx > setIdx, "DOM.disable must run in finally after DOM.setFileInputFiles");
  await keepAwake.release(909);
  const errMock = createMockCdpChrome({
    commandResponder(_t, method) {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") return { nodeId: 77 };
      if (method === "DOM.setFileInputFiles") throw new Error("setFileInputFiles boom");
      if (method === "DOM.disable") throw new Error("Target closed");
      return {};
    },
  });
  const errMgr = new CdpTabKeepAwake({ chromeApi: errMock.chromeApi });
  const errRes = await errMgr.uploadFilesViaDebugger(910, [{ name: "bad.txt", localPath: "/tmp/bad.txt" }]);
  assert.deepEqual([errRes.ok, errMock.calls.some((c) => c.method === "DOM.disable"), errMock.calls.filter((c) => c.method === "DOM.getDocument").every((c) => c.params?.depth === 0 && c.params?.pierce === false)], [false, true, true]);
  await errMgr.release(910);
});

test("test_uploadFilesViaDebugger_largeBase64", async () => {
  let capturedFiles = null;
  let evalExpressionLen = 0;
  const largeBytes = new Uint8Array(210000);
  largeBytes.set([0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20], 0);
  const b64Audio = Buffer.from(largeBytes).toString("base64");

  const mock = createMockCdpChrome({
    commandResponder(_target, method, params, stagedSpecs) {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") return { nodeId: 55 };
      if (method === "Runtime.evaluate" && String(params?.expression || "").includes("DataTransfer")) {
        evalExpressionLen = String(params.expression).length;
        class FakeFile {
          constructor(parts, name, opts) {
            this.bytes = parts[0];
            this.name = name;
            this.type = opts?.type || "";
          }
        }
        class FakeDataTransfer {
          constructor() {
            this.files = [];
            this.items = { add: (f) => this.files.push(f) };
          }
        }
        const inp = { files: null, dispatchEvent() { return true; } };
        const sandbox = {
            window: { __WMC_CDP_PENDING_SPECS__: stagedSpecs },
            document: { querySelector: () => inp }, DataTransfer: FakeDataTransfer, File: FakeFile,
            Event: class { constructor(t) { this.type = t; } }, Uint8Array,
            atob: (s) => Buffer.from(s, "base64").toString("binary")
        };
        return vm.runInNewContext(params.expression, sandbox).then((val) => {
          capturedFiles = inp.files;
          return { result: { value: val } };
        });
      }
      return {};
    },
  });

  const mgr = new CdpTabKeepAwake({ chromeApi: mock.chromeApi });
  const upRes = await mgr.uploadFilesViaDebugger(
      303, [{ name: "chunk_01.m4a", content: b64Audio, encoding: "base64" }],
      { waitForUploadComplete: false }
  );
  assert.equal(upRes.ok, true);
  assert.equal(upRes.uploadedCount, 1);
  assert.equal(upRes.method, "Runtime.evaluate:fileInput");
  assert.ok(evalExpressionLen > 0 && evalExpressionLen < 4096, `Expected <4096 chars, got ${evalExpressionLen}`);
  assert.equal(capturedFiles.length, 1);
  assert.equal(capturedFiles[0].name, "chunk_01.m4a");
  assert.equal(capturedFiles[0].type, "audio/mp4");
  assert.equal(capturedFiles[0].bytes.byteLength, largeBytes.byteLength);
  await mgr.release(303);

  const hasVendorChromex = (proj) => ["CdpTabKeepAwake.js", "PeriodicTablePickerGuard.js", "PickerSubmenuHelper.js"]
    .every((f) => fs.existsSync(new URL(`../../../../../../${proj}/lib/javascript/mxy/core/chromex/${f}`, import.meta.url)));
  if (hasVendorChromex("audio")) {
    const { GeminiDomRunner } = await import(
      "../../../../../../audio/lib/javascript/mxy/audio/GeminiDomRunner.js"
    );
    const audioxPayloads = [];
    const audioxMock = createMockCdpChrome({
      commandResponder(_target, method) {
        if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
        if (method === "DOM.querySelector") return { nodeId: 88 };
        return { result: { value: { ok: true, uploadedCount: 1, method: "DOM.setFileInputFiles" } } };
      },
    });
    const audioxScripting = {
      async executeScript(spec) {
        if (spec.args && spec.args[0]) {
          audioxPayloads.push(spec.args[0]);
          return audioxPayloads.length === 1
            ? [{ result: { ok: false, error: "ATTACHMENT_FAILED: saw 0/1 chips" } }]
            : [{ result: { ok: true, clearedChips: 0 } }];
        }
        return [{ result: "1.5.0" }];
      },
    };
    const audioxMsg = {
      type: "STAGE_TURN_ATTACHMENT_AND_PROMPT",
      files: [{ name: "chunk_01.m4a", localPath: "/tmp/chunk_01.m4a", mimeType: "audio/mp4" }],
      prompt: "Transcribe Part 01",
    };
    const audioxRes = await GeminiDomRunner.sendToTab(404, audioxMsg, audioxScripting, {
      chromeApi: audioxMock.chromeApi,
    });
    assert.equal(audioxRes.ok, true);
    assert.equal(audioxPayloads.length, 2);
    assert.equal(audioxPayloads[1].clearExistingAttachments, false);
    assert.equal(audioxPayloads[1].preserveExistingAttachments, true);
    assert.ok(audioxMock.calls.some((c) => c.method === "DOM.setFileInputFiles"));
    assert.ok(audioxMock.calls.some((c) => c.op === "detach"));
  }

});

test("test_uploadFilesViaDebugger_subsetAndSeq", async () => {
  const setFileCalls = [];
  const mountedChips = ["read_t3_112233.txt"];
  const mock = createMockCdpChrome({
    commandResponder(_target, method, params) {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") return { nodeId: 70 + setFileCalls.length };
      if (method === "DOM.setFileInputFiles") {
        assert.equal(params.files.length, 1, "DOM.setFileInputFiles must assign strictly 1 file per call");
        setFileCalls.push(params.files.slice());
        mountedChips.push(params.files[0].split("/").pop());
        return {};
      }
      if (method === "Runtime.evaluate") {
        const expr = String(params?.expression || "");
        if (expr.includes("chipEntries")) {
          return { result: { value: { chipEntries: mountedChips.slice() } } };
        }
        return { result: { value: { ok: true, method: "DOM.setFileInputFiles" } } };
      }
      return {};
    },
  });

  const mgr = new CdpTabKeepAwake({ chromeApi: mock.chromeApi });
  const specs = [
    { name: "read_t3_112233.txt", localPath: "/tmp/read_t3_112233.txt" },
    { name: "probe_t3_445566.txt", localPath: "/tmp/probe_t3_445566.txt" },
    { name: "extra_t3_778899.txt", localPath: "/tmp/extra_t3_778899.txt" },
  ];
  const res = await mgr.uploadFilesViaDebugger(606, specs, { prompt: "Continue turn" });
  assert.equal(res.ok, true);
  assert.equal(res.uploadedCount, 2);
  assert.deepEqual(setFileCalls, [
    ["/tmp/probe_t3_445566.txt"],
    ["/tmp/extra_t3_778899.txt"],
  ]);

  const allMountedRes = await mgr.uploadFilesViaDebugger(606, specs, { prompt: "" });
  assert.equal(allMountedRes.ok, true);
  assert.equal(allMountedRes.skippedAlreadyMounted, true);
  assert.equal(setFileCalls.length, 2);
  await mgr.release(606);
});

test("test_uploadFilesViaDebugger_prefixEllipsis", async () => {
  const setFileCalls = [];
  const evalExpressions = [];
  const mountedChips = ["sprint_p2_6_oneshot_engine_p…TXT"];
  const mock = createMockCdpChrome({
    commandResponder(_target, method, params) {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") return { nodeId: 80 + setFileCalls.length };
      if (method === "DOM.setFileInputFiles") {
        setFileCalls.push(params.files.slice());
        for (const fPath of params.files) {
          const leaf = fPath.split("/").pop();
          mountedChips.push(leaf.length > 28 ? leaf.slice(0, 28) + "… TXT" : leaf);
        }
        return {};
      }
      if (method === "Runtime.evaluate") {
        const expr = String(params?.expression || "");
        evalExpressions.push(expr);
        if (expr.includes("chipEntries")) {
          return { result: { value: { chipEntries: mountedChips.slice() } } };
        }
        return { result: { value: { ok: true, method: "DOM.setFileInputFiles" } } };
      }
      return {};
    },
  });

  const mgr = new CdpTabKeepAwake({ chromeApi: mock.chromeApi });
  const seedSpec = {
    name: "sprint_p2_6_oneshot_engine_part2_seed.txt",
    localPath: "/tmp/sprint_p2_6_oneshot_engine_part2_seed.txt",
  };
  const alreadyRes = await mgr.uploadFilesViaDebugger(707, [seedSpec], { prompt: "" });
  assert.equal(alreadyRes.ok, true);
  assert.equal(alreadyRes.skippedAlreadyMounted, true);
  assert.equal(setFileCalls.length, 0);

  const longSecondSpec = {
    name: "sprint_p2_7_long_companion_bundle_pack.txt",
    localPath: "/tmp/sprint_p2_7_long_companion_bundle_pack.txt",
  };
  const seqRes = await mgr.uploadFilesViaDebugger(707, [seedSpec, longSecondSpec], { prompt: "Stage once" });
  assert.equal(seqRes.ok, true);
  assert.equal(seqRes.uploadedCount, 1);
  assert.deepEqual(setFileCalls, [["/tmp/sprint_p2_7_long_companion_bundle_pack.txt"]]);
  assert.ok(evalExpressions.some((e) => e.includes("recordStepVerifiedChip") && e.includes("hasNewChipForSpec")));

  const postRes = await mgr.uploadFilesViaDebugger(707, [seedSpec, longSecondSpec], { prompt: "" });
  assert.equal(postRes.ok, true);
  assert.equal(postRes.skippedAlreadyMounted, true);
  assert.equal(setFileCalls.length, 1);
  await mgr.release(707);
});

test("test_uploadFilesViaDebugger_multiSpinQuiesce", async () => {
  const setFileCalls = [];
  const mountedChips = [];
  let spinChecksLeft = 3;
  const mock = createMockCdpChrome({
    commandResponder(_target, method, params) {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") return { nodeId: 90 + setFileCalls.length };
      if (method === "DOM.setFileInputFiles") {
        assert.equal(params.files.length, 1, "DOM.setFileInputFiles must never pass > 1 file");
        setFileCalls.push(params.files.slice());
        mountedChips.push(params.files[0].split("/").pop());
        return {};
      }
      if (method === "Runtime.evaluate") {
        const expr = String(params?.expression || "");
        if (expr.includes("chipEntries")) {
          return { result: { value: { chipEntries: mountedChips.slice() } } };
        }
        if (expr.includes("isFileUploadInProgress")) {
          const inp = { multiple: true, value: "C:\\fakepath\\old.txt", removeAttribute() { this.multiple = false; }, dispatchEvent: () => true };
          const sandbox = {
            window: {
              __WMC_GEMINI_RUNTIME__: {
                sleep: async () => {},
                collectAttachmentChipEntries: () => ({
                  topChipCount: mountedChips.length,
                  entries: mountedChips.slice(),
                }),
                findMissingFilesInDom: (ns) =>
                  ns.filter((n) => !mountedChips.includes(String(n).toLowerCase())),
                isFileUploadInProgress: () => {
                  if (spinChecksLeft > 0) {
                    spinChecksLeft -= 1;
                    return true;
                  }
                  return false;
                },
              },
            },
            document: { querySelector: () => inp },
            Event: class { constructor(t) { this.type = t; } },
          };
          return vm.runInNewContext(expr, sandbox).then((val) => {
            assert.equal(inp.multiple, false);
            assert.equal(inp.value, "");
            return { result: { value: val } };
          });
        }
        return { result: { value: { ok: true } } };
      }
      return {};
    },
  });

  const mgr = new CdpTabKeepAwake({ chromeApi: mock.chromeApi });
  const res = await mgr.uploadFilesViaDebugger(808, [
    { name: "read_t0_15b7fc.txt", localPath: "/tmp/read_t0_15b7fc.txt" },
    { name: "probe_t1_390d39.txt", localPath: "/tmp/probe_t1_390d39.txt" },
  ]);
  assert.equal(res.ok, true);
  assert.equal(res.uploadedCount, 2);
  assert.equal(spinChecksLeft, 0, "CDP verify must wait for upload spinner completion before next file");
  assert.deepEqual(setFileCalls, [
    ["/tmp/read_t0_15b7fc.txt"],
    ["/tmp/probe_t1_390d39.txt"],
  ]);
  await mgr.release(808);

  const longSpinCalls = [];
  const longMounted = [];
  let pendingLeaf = "";
  let longSpinLeft = 0;
  const longMock = createMockCdpChrome({
    commandResponder(_target, method, params) {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") return { nodeId: 95 + longSpinCalls.length };
      if (method === "DOM.setFileInputFiles") {
        assert.equal(params.files.length, 1);
        longSpinCalls.push(params.files.slice());
        pendingLeaf = params.files[0].split("/").pop();
        longSpinLeft = pendingLeaf === "read_t0_15b7fc.txt" ? 48 : 2;
        return {};
      }
      if (method === "Runtime.evaluate") {
        const expr = String(params?.expression || "");
        if (expr.includes("chipEntries")) {
          return { result: { value: { chipEntries: longMounted.slice() } } };
        }
        if (expr.includes("isFileUploadInProgress")) {
          const sandbox = {
            window: {
              __WMC_GEMINI_RUNTIME__: {
                sleep: async () => {},
                collectAttachmentChipEntries: () => ({
                  topChipCount: longMounted.length,
                  entries: longMounted.slice(),
                }),
                findMissingFilesInDom: (ns) =>
                  ns.filter((n) => !longMounted.includes(String(n).toLowerCase())),
                isFileUploadInProgress: () => {
                  if (longSpinLeft > 0) {
                    longSpinLeft -= 1;
                    if (longSpinLeft === 0 && pendingLeaf) {
                      longMounted.push(pendingLeaf);
                      pendingLeaf = "";
                    }
                    return true;
                  }
                  return false;
                },
              },
            },
            document: { querySelector: () => ({ multiple: false, value: "x", removeAttribute() {}, dispatchEvent: () => true }) },
            Event: class { constructor(t) { this.type = t; } },
          };
          return vm.runInNewContext(expr, sandbox).then((val) => ({ result: { value: val } }));
        }
        return { result: { value: { ok: true } } };
      }
      return {};
    },
  });

  const longMgr = new CdpTabKeepAwake({ chromeApi: longMock.chromeApi });
  const longRes = await longMgr.uploadFilesViaDebugger(809, [
    { name: "read_t0_15b7fc.txt", localPath: "/tmp/read_t0_15b7fc.txt" },
    { name: "probe_t1_390d39.txt", localPath: "/tmp/probe_t1_390d39.txt" },
  ]);
  assert.equal(longRes.ok, true);
  assert.equal(longRes.uploadedCount, 2);
  assert.equal(longSpinLeft, 0);
  assert.deepEqual(longSpinCalls, [
    ["/tmp/read_t0_15b7fc.txt"],
    ["/tmp/probe_t1_390d39.txt"],
  ]);
  await longMgr.release(809);
});

test("test_ensureUploaderClass_staticImportOnly", async () => {
  const srcUrl = new URL(
      "../../../../../lib/javascript/mxy/core/chromex/CdpTabKeepAwake.js", import.meta.url
  );
  const rawSrc = fs.readFileSync(srcUrl, "utf8");
  assert.equal(/\bimport\s*\(/.test(rawSrc), false, "CdpTabKeepAwake must not use dynamic import()");

  const prevOverride = CdpTabKeepAwake._uploaderCls;
  try {
    CdpTabKeepAwake._uploaderCls = null;
    const resolved = await CdpTabKeepAwake._ensureUploaderClass();
    assert.equal(resolved, GeminiComposerUploader);

    const customStub = { findMissingSpecsAgainstChips: () => [] };
    CdpTabKeepAwake._uploaderCls = customStub;
    assert.equal(await CdpTabKeepAwake._ensureUploaderClass(), customStub);
  } finally {
    CdpTabKeepAwake._uploaderCls = prevOverride;
  }
});

test("test_stageWithColdEscalation_noReinvokeDispatched", async () => {
  // 1. Delayed chip mount after MAIN-world dispatch: stageWithColdEscalation polls up to 5000ms and never calls CDP upload
  let cdpSetFileCount = 0;
  let attachCallsInCdp = 0;
  let pollReads = 0;
  const liveChips = [];
  const dispatchedNames = ["pack_b2.txt"];
  const stageCalls = [];

  const mock = createMockCdpChrome({
    commandResponder(_target, method) {
      if (method === "DOM.setFileInputFiles") cdpSetFileCount += 1;
      return {};
    },
  });
  mock.chromeApi.scripting = {
    async executeScript() {
      pollReads += 1;
      if (pollReads >= 3 && liveChips.length === 0) {
        liveChips.push("pack_b2.txt");
      }
      return [{ result: { chipEntries: liveChips.slice(), dispatched: dispatchedNames.slice(), uploading: pollReads < 3 } }];
    },
  };

  const keepAwake = new CdpTabKeepAwake({ chromeApi: mock.chromeApi });
  const delayedRes = await CdpTabKeepAwake.stageWithColdEscalation(910, {
    fileSpecs: [{ name: "pack_b2.txt", localPath: "/tmp/pack_b2.txt" }],
    prompt: "[HIGH]\nSingle dispatch only",
    isColdTab: true,
    keepAwake,
    chromeApi: mock.chromeApi,
    sleepFn: async () => {},
    opts: { dispatchedPollMs: 5000, dispatchedPollIntervalMs: 50 },
    async runStageFn(ctx = {}) {
      stageCalls.push(ctx);
      if (stageCalls.length === 1) {
        return { ok: false, error: "ATTACHMENT_FAILED: saw 0/1 chips" };
      }
      assert.deepEqual(ctx.fileSpecs, [], "Must never re-pass already-mounted fileSpecs on post-poll finalize");
      return { ok: true, staged: true, uploadedCount: 0, sent: true };
    },
  });

  assert.equal(delayedRes.ok, true);
  assert.equal(cdpSetFileCount, 0, "Must never invoke CDP DOM.setFileInputFiles when MAIN world already dispatched");
  assert.equal(stageCalls.length, 2);
  assert.ok(pollReads >= 3);

  // 2. MAIN world dispatched transfer that never mounts a chip: neither stageWithColdEscalation nor _buildGestureUploadExpression re-invokes rt.attachOrStageFiles
  const neverMock = createMockCdpChrome({
    commandResponder(_target, method, params) {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") return { nodeId: 77 };
      if (method === "DOM.setFileInputFiles") cdpSetFileCount += 1;
      if (method === "Runtime.evaluate") {
        const expr = String(params?.expression || "");
        if (expr.includes("chipEntries")) {
          return { result: { value: { chipEntries: [], dispatched: ["never_b2.txt"], uploading: false } } };
        }
        const sandbox = {
          window: {
            __WMC_GEMINI_RUNTIME__: {
              sleep: async () => {},
              findMissingFilesInDom: (ns) => ns.slice(),
              hasDispatchedFileTransfer: () => true,
              isFileUploadInProgress: () => false,
              attachOrStageFiles: async () => {
                attachCallsInCdp += 1;
                return 1;
              },
            },
          },
          document: { querySelector: () => null },
        };
        return vm.runInNewContext(expr, sandbox).then((v) => ({ result: { value: v } }));
      }
      return {};
    },
  });
  let fakeClock = 10000;
  neverMock.chromeApi.scripting = {
    async executeScript() {
      return [{ result: { chipEntries: [], dispatched: ["never_b2.txt"], uploading: false } }];
    },
  };

  let neverStageCount = 0;
  const neverKeepAwake = new CdpTabKeepAwake({ chromeApi: neverMock.chromeApi, nowFn: () => fakeClock });
  const neverRes = await CdpTabKeepAwake.stageWithColdEscalation(911, {
    fileSpecs: [{ name: "never_b2.txt", content: "body", localPath: "/tmp/never_b2.txt" }],
    prompt: "[HIGH]\nDo not upload 5 copies",
    isColdTab: true,
    keepAwake: neverKeepAwake,
    chromeApi: neverMock.chromeApi,
    sleepFn: async (ms) => { fakeClock += Math.max(1, Number(ms) || 1); },
    opts: { dispatchedPollMs: 5000, dispatchedPollIntervalMs: 1000 },
    async runStageFn() {
      neverStageCount += 1;
      return { ok: false, error: "ATTACHMENT_FAILED: saw 0/1 chips" };
    },
  });
  assert.equal(neverRes.ok, false);
  assert.equal(neverStageCount, 1, "Cold retry must not re-invoke runStageFn when MAIN world already dispatched");
  assert.equal(cdpSetFileCount, 0);

  const gestureExpr = CdpTabKeepAwake._buildGestureUploadExpression(
      [{ name: "never_b2.txt", content: "body" }], "", false, { dispatchedPollMs: 250 }
  );
  const exprRes = await vm.runInNewContext(gestureExpr, {
    window: {
      __WMC_GEMINI_RUNTIME__: {
        sleep: async () => {},
        findMissingFilesInDom: (ns) => ns.slice(),
        hasDispatchedFileTransfer: () => true,
        isFileUploadInProgress: () => false,
        attachOrStageFiles: async () => {
          attachCallsInCdp += 1;
          return 1;
        },
      },
    },
    document: { querySelector: () => null },
  });
  assert.equal(exprRes.ok, false);
  assert.equal(exprRes.skippedAlreadyDispatched, true);
  assert.equal(attachCallsInCdp, 0, "CDP gesture expression must never re-invoke rt.attachOrStageFiles after MAIN-world dispatch");
});

test("test_stageWithColdEscalation_cleanSlate", async () => {
  let sleepCalls = 0;
  function strictGlobalSleep(_ms) {
    if (this !== globalThis) throw new TypeError("Illegal invocation");
    sleepCalls += 1;
    return Promise.resolve();
  }
  const stageCtxList = [], mock = createMockCdpChrome(), keepAwake = new CdpTabKeepAwake({ chromeApi: mock.chromeApi });
  const coldRes = await CdpTabKeepAwake.stageWithColdEscalation(920, {
    fileSpecs: [], prompt: "[HIGH]\nFresh cold-tab prompt", isColdTab: true,
    keepAwake, chromeApi: mock.chromeApi, sleepFn: strictGlobalSleep,
    async runStageFn(ctx) {
      stageCtxList.push(ctx);
      return stageCtxList.length === 1 ? { ok: false, error: "EDITOR_POPULATE_FAILED: cold editor re-mounted" } : { ok: true, staged: true };
    },
  });
  assert.equal(coldRes.ok, true);
  assert.equal(stageCtxList.length, 2);
  assert.equal(stageCtxList[1].cleanSlate, true);

  let noticeTries = 0;
  mock.chromeApi.tabs.sendMessage = (_tabId, _payload, cb) => { noticeTries += 1; cb(noticeTries >= 2 ? { ok: true } : null); };
  const noticeOut = await CdpTabKeepAwake.notifyStageErrorInTab(920, "Retry bound sleep", { chromeApi: mock.chromeApi, sleepFn: strictGlobalSleep });
  assert.equal(noticeOut.ok, true);
  assert.equal(sleepCalls, 1);

  const winStagedExpr = CdpTabKeepAwake._buildGestureUploadExpression(
    [{ name: "chunk_01.m4a", content: "AAAA", encoding: "base64" }], "", false,
    { useWindowPendingSpecs: true, cleanSlate: true, waitForUploadComplete: false }
  );
  assert.ok(winStagedExpr.length < 4096, `Expected <4096 chars on window-staged CDP expression, got ${winStagedExpr.length}`);

  let populatedOpts = null;
  const inp = { files: null, dispatchEvent: () => true };
  const strictWindow = {
      __WMC_GEMINI_RUNTIME__: { getPromptEditor: () => ({ id: "ed" }),
      populatePromptEditor: async (_ed, _txt, _min, opts) => { populatedOpts = opts; return true; },
      injectPromptPreFillOnly: async () => { throw new Error("Should not append when cleanSlate is true"); },
      },
      atob(s) { if (this !== strictWindow) throw new TypeError("Illegal invocation"); return Buffer.from(s, "base64").toString("binary"); },
      setTimeout(fn) { if (this !== strictWindow) throw new TypeError("Illegal invocation"); fn(); return 1; }
  };
  const expr = CdpTabKeepAwake._buildGestureUploadExpression(
    [{ name: "clip.m4a", content: Buffer.from("ftyp").toString("base64"), encoding: "base64" }],
    "[MED]\nClean-slate CDP prompt", false, { cleanSlate: true, waitForUploadComplete: false }
  );
  const exprVal = await vm.runInNewContext(expr, {
    window: strictWindow, document: { querySelector: () => inp },
    DataTransfer: class { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } },
    File: class { constructor(parts, name, opts) { this.bytes = parts[0]; this.name = name; this.type = opts?.type || ""; } },
    Event: class { constructor(t) { this.type = t; } }, Uint8Array,
  });
  assert.equal(exprVal.ok, true);
  assert.equal(inp.files[0].type, "audio/mp4");

  const alreadyMountedExpr = CdpTabKeepAwake._buildGestureUploadExpression([], "[MED]\nClean-slate CDP prompt", false, { cleanSlate: true });
  const fillVal = await vm.runInNewContext(alreadyMountedExpr, { window: strictWindow, document: { querySelector: () => inp } });
  assert.equal(fillVal.ok, true);
  assert.equal(populatedOpts?.forceReplace, true);
  assert.equal(populatedOpts?.appendIfNonEmpty, false);
});

test("test_stageWithColdEscalation_postSpinBanner", async () => {
  const bannerId = ["wmc", "gemx", "stage", "error", "banner"].join("-");
  const bodyKids = [];
  const fakeDoc = {
      body: { children: bodyKids, appendChild(el) { bodyKids.push(el); } },
      getElementById: (id) => bodyKids.find((c) => c.id === id) || null,
      querySelector: (sel) => (sel === "#" + bannerId ? bodyKids.find((c) => c.id === bannerId) || null : null),
      createElement(tag) { return {
      tagName: tag.toUpperCase(), id: "", textContent: "", style: {}, attrs: {}, children: [],
      setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); },
      remove() { const idx = bodyKids.indexOf(this); if (idx >= 0) bodyKids.splice(idx, 1); }, }; }
  };
  let fakeNow = 50000, snapCount = 0;
  const chromeMock = {
    runtime: { lastError: null }, tabs: {},
    scripting: {
      async executeScript(spec) {
        if (String(spec.func).includes("chipEntries")) {
          snapCount += 1;
          const chips = snapCount >= 5 ? ["co_b3b… txt"] : [];
          return [{ result: { chipEntries: chips, dispatched: [], uploading: snapCount <= 2, hasBanner: bodyKids.length > 0 } }];
        }
        const prevDoc = globalThis.document;
        globalThis.document = fakeDoc;
        try { return [{ result: spec.func(...(spec.args || [])) }]; }
        finally { if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc; }
      },
    },
  };
  await CdpTabKeepAwake.notifyStageErrorInTab(930, "ATTACHMENT_FAILED: initial", { chromeApi: chromeMock });
  assert.equal(bodyKids.length, 1);
  const stageRuns = [];
  const warmRes = await CdpTabKeepAwake.stageWithColdEscalation(930, {
    fileSpecs: [{ name: "CO_b3b_9a1c.txt", content: "pack" }], prompt: "[HIGH]\nWarm post-spinner settle",
    isColdTab: false, keepAwake: null, chromeApi: chromeMock,
    sleepFn: async (ms) => { fakeNow += Math.max(1, Number(ms) || 1); },
    opts: { dispatchedPollMs: 400, postSpinnerSettleMs: 900, dispatchedPollIntervalMs: 150, nowFn: () => fakeNow },
    async runStageFn(ctx = {}) {
      stageRuns.push(ctx);
      return stageRuns.length === 1 ? { ok: false, error: "ATTACHMENT_FAILED: saw 0/1 chips" } : { ok: true, staged: true };
    },
  });
  assert.equal(warmRes.ok, true);
  assert.equal(snapCount, 5);
  assert.deepEqual(stageRuns[1].fileSpecs, []);
  assert.equal(bodyKids.length, 0);

  await CdpTabKeepAwake.notifyStageErrorInTab(930, "ATTACHMENT_FAILED: gesture", { chromeApi: chromeMock });
  let ticks = 0;
  const rt = {
    sleep: async () => { ticks += 1; }, isFileUploadInProgress: () => ticks < 2, hasDispatchedFileTransfer: () => false,
    toSafeUploadName: (n) => GeminiComposerUploader.toSafeUploadName(n),
    findMissingFilesInDom: (xs) => GeminiComposerUploader.findMissingSpecsAgainstChips(xs, ticks >= 4 ? ["co_b3b… txt"] : []),
  };
  const pollExpr = CdpTabKeepAwake._buildGestureUploadExpression([{ name: "CO_b3b_9a1c.txt" }], "", false, { dispatchedPollMs: 250, postSpinnerSettleMs: 600 });
  assert.ok(pollExpr.length < 4096, `Expected <4096 chars, got ${pollExpr.length}`);
  const pollOut = await vm.runInNewContext(pollExpr, { window: { __WMC_GEMINI_RUNTIME__: rt }, document: fakeDoc });
  assert.equal(pollOut.ok, true);
  assert.equal(pollOut.method, "Runtime.evaluate:polledDispatch");
  assert.equal(bodyKids.length, 0);

  const ambigExpr = CdpTabKeepAwake._buildGestureUploadExpression([{ name: "CO_b3b_b2.txt" }], "", false, { allSpecNames: ["CO_b3b_a1.txt", "CO_b3b_b2.txt"] });
  assert.equal((await vm.runInNewContext(ambigExpr, { window: { __WMC_GEMINI_RUNTIME__: rt }, document: fakeDoc })).ok, false);
});

test("test_uploadFilesViaDebugger_textMime", async () => {
  assert.equal(CdpTabKeepAwake._extractHostPath({ localPath: "/tmp/metaqs.el", content: "(ok)\n" }), "");
  assert.equal(CdpTabKeepAwake._extractHostPath({ localPath: "/tmp/pack.txt", content: "ok\n" }), "/tmp/pack.txt");
  const inp = { files: null, dispatchEvent: () => true };
  const makeEnv = () => ({
    window: {}, document: { querySelector: () => inp },
    DataTransfer: class { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } },
    File: class { constructor(parts, name, opts) { this.body = parts[0]; this.name = name; this.type = opts?.type || ""; } },
    Event: class { constructor(t) { this.type = t; } }, Uint8Array,
    atob: (s) => Buffer.from(s, "base64").toString("binary"),
  });
  const elExpr = CdpTabKeepAwake._buildGestureUploadExpression(
    [{ name: "metaqs.el", content: "(provide 'metaqs)\n", mimeType: "application/x-elisp" }], "", false, { waitForUploadComplete: false }
  );
  assert.ok(elExpr.length < 4096);
  const elRes = await vm.runInNewContext(elExpr, makeEnv());
  assert.equal(elRes.ok, true);
  assert.equal(inp.files[0].name, "metaqs.el");
  assert.equal(inp.files[0].type, "text/plain");
  assert.equal(inp.files[0].body, "(provide 'metaqs)\n");
  const gzExpr = CdpTabKeepAwake._buildGestureUploadExpression(
    [{ name: "dump.gz", content: Buffer.from("gz").toString("base64"), encoding: "base64" }], "", false, { waitForUploadComplete: false }
  );
  const gzRes = await vm.runInNewContext(gzExpr, makeEnv());
  assert.equal(gzRes.ok, true);
  assert.equal(inp.files[0].type, "application/gzip");
});
