import test from "node:test";
import assert from "node:assert/strict";
import { CdpTabKeepAwake } from "../../../../../lib/javascript/mxy/core/chromex/CdpTabKeepAwake.js";
import { GeminiComposerUploader } from "../../../../../lib/javascript/mxy/core/chromex/GeminiComposerUploader.js";

function createColdUploaderHarness({ isColdDoc = true } = {}) {
  const rt = {};
  GeminiComposerUploader.installInCurrentContext(rt);

  let fakeNow = 10000;
  let turnStarted = false;
  let chipsSettledTs = null;
  let sendClickTs = null;
  const sleeps = [];
  const events = [];
  const mountedChips = [];
  const editor = { textContent: "", isConnected: true, focus() {} };
  const sendBtn = { id: "send-btn", disabled: false };
  const doc = {
    querySelector: (sel) =>
      !isColdDoc && String(sel || "").includes("user-query") ? { tagName: "USER-QUERY" } : null,
    querySelectorAll: () => [],
  };

  rt._chipDom.nowTs = () => fakeNow;
  rt._chipDom.docOf = () => doc;
  rt._chipDom.sleepMs = async (ms) => {
    const delay = Math.max(0, Number(ms) || 0);
    sleeps.push(delay);
    events.push(`sleep:${delay}`);
    fakeNow += delay;
  };
  rt.dismissWellnessBreakModal = () => {};
  rt.waitUntilGeminiIdle = async () => {};
  rt.isFileUploadInProgress = () => false;
  rt.getPromptEditor = () => editor;
  rt.getEditorPlainText = (ed) => String(ed?.textContent || "");
  rt.populatePromptEditor = async (ed, txt) => {
    ed.textContent = String(txt || "");
    return true;
  };
  rt.clearPromptEditor = async () => {
    editor.textContent = "";
  };
  rt.attachOrStageFiles = async (specs) => {
    for (const s of specs) mountedChips.push(String(s.safeName || s.name || ""));
    chipsSettledTs = fakeNow;
    events.push("chips_settled");
    return specs.length;
  };
  rt.collectAttachmentChipEntries = () => ({
    topChipCount: mountedChips.length,
    entries: mountedChips.slice(),
  });
  rt.findMissingFilesInDom = (specs) =>
    specs.filter((s) => !mountedChips.includes(String(s.safeName || s.name || "")));
  rt.getSendButton = () => sendBtn;
  rt.isSendButtonEnabled = () => true;
  rt.setReplaySendFlag = () => {};
  rt.captureTurnBaseline = () => ({ turnCount: isColdDoc ? 0 : 1 });
  rt.pollTurnStreamState = () => ({
    hasNewUserTurn: turnStarted,
    hasNewModelTurn: false,
    pageState: turnStarted ? "STREAMING" : "IDLE",
  });
  rt.dispatchRealCoordinateClick = (el) => {
    if (el === sendBtn) {
      sendClickTs = fakeNow;
      turnStarted = true;
      events.push("send_click");
    }
  };
  return {
    rt,
    sleeps,
    events,
    getTimes: () => ({ now: fakeNow, chipsSettledTs, sendClickTs }),
    resetTurn: () => {
      turnStarted = false;
      chipsSettledTs = null;
      sendClickTs = null;
      mountedChips.length = 0;
      sleeps.length = 0;
      events.length = 0;
      editor.textContent = "";
    },
  };
}

test("test_stageWithColdEscalation_cold", async () => {
  const sleeps = [];
  const sleepSpy = async (ms) => {
    sleeps.push(ms);
  };
  const specs = [{ name: "mvip_pack.txt", content: "payload" }];

  const defaultRes = await CdpTabKeepAwake.stageWithColdEscalation(101, {
    fileSpecs: specs,
    prompt: "[HIGH]\nCold tab upload",
    isColdTab: true,
    sleepFn: sleepSpy,
    runStageFn: async () => ({ ok: true, staged: true, sent: true }),
  });
  assert.equal(defaultRes.ok, true);
  assert.deepEqual(sleeps, [2500]);

  sleeps.length = 0;
  const customRes = await CdpTabKeepAwake.stageWithColdEscalation(102, {
    fileSpecs: specs,
    prompt: "[HIGH]\nCustom settle",
    isColdTab: true,
    sleepFn: sleepSpy,
    opts: { coldTabPostUploadSettleMs: 420 },
    runStageFn: async () => ({ ok: true, staged: true, sent: true }),
  });
  assert.equal(customRes.ok, true);
  assert.deepEqual(sleeps, [420]);

  sleeps.length = 0;
  let attempts = 0;
  const fakeChrome = {
    scripting: {
      executeScript: async () => [{ result: { chipEntries: ["mvip_pack.txt"], dispatched: [], uploading: false } }],
    },
  };
  const recoveredRes = await CdpTabKeepAwake.stageWithColdEscalation(103, {
    fileSpecs: specs,
    prompt: "[HIGH]\nRecover then settle",
    isColdTab: true,
    chromeApi: fakeChrome,
    sleepFn: sleepSpy,
    opts: { coldTabPostUploadSettleMs: 310 },
    runStageFn: async () => {
      attempts += 1;
      return attempts === 1
        ? { ok: false, error: "ATTACHMENT_FAILED: saw 0/1 chips" }
        : { ok: true, staged: true, sent: true };
    },
  });
  assert.equal(recoveredRes.ok, true);
  assert.equal(attempts, 2);
  assert.deepEqual(sleeps, [310]);
});

test("test_stageWithColdEscalation_skip", async () => {
  const sleeps = [];
  const sleepSpy = async (ms) => {
    sleeps.push(ms);
  };
  const specs = [{ name: "mvip_pack.txt", content: "payload" }];

  const alreadySettled = await CdpTabKeepAwake.stageWithColdEscalation(201, {
    fileSpecs: specs,
    prompt: "[HIGH]\nAlready settled in MAIN world",
    isColdTab: true,
    sleepFn: sleepSpy,
    runStageFn: async () => ({ ok: true, staged: true, sent: true, coldTabSettled: true }),
  });
  assert.equal(alreadySettled.ok, true);
  assert.deepEqual(sleeps, []);

  const warmRes = await CdpTabKeepAwake.stageWithColdEscalation(202, {
    fileSpecs: specs,
    prompt: "[HIGH]\nWarm tab upload",
    isColdTab: false,
    sleepFn: sleepSpy,
    runStageFn: async () => ({ ok: true, staged: true, sent: true }),
  });
  assert.equal(warmRes.ok, true);
  assert.deepEqual(sleeps, []);

  const zeroFileRes = await CdpTabKeepAwake.stageWithColdEscalation(203, {
    fileSpecs: [],
    prompt: "[HIGH]\nText-only cold tab",
    isColdTab: true,
    sleepFn: sleepSpy,
    runStageFn: async () => ({ ok: true, staged: true, sent: true }),
  });
  assert.equal(zeroFileRes.ok, true);
  assert.deepEqual(sleeps, []);
});

test("test_attachAndPopulateOrSend_cold", async () => {
  assert.equal(GeminiComposerUploader.COLD_TAB_POST_UPLOAD_SETTLE_MS, 2500);
  const env = createColdUploaderHarness({ isColdDoc: true });

  const res = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nCold tab upload with default 2.5s settle",
    fileSpecs: [{ name: "seed_pack.txt", content: "payload" }],
    shouldSend: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.sent, true);
  assert.equal(res.coldTabSettled, true);
  assert.equal(env.sleeps.includes(2500), true);
  const settleIdx = env.events.indexOf("sleep:2500");
  const chipsIdx = env.events.indexOf("chips_settled");
  const clickIdx = env.events.indexOf("send_click");
  assert.ok(chipsIdx >= 0 && settleIdx > chipsIdx && clickIdx > settleIdx);
  const times = env.getTimes();
  assert.ok(times.sendClickTs - times.chipsSettledTs >= 3250);

  env.resetTurn();
  const customRes = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nCold tab custom settle",
    fileSpecs: [{ name: "seed_pack.txt", content: "payload" }],
    shouldSend: true,
    isColdTab: true,
    coldTabPostUploadSettleMs: 375,
  });
  assert.equal(customRes.ok, true);
  assert.equal(customRes.sent, true);
  assert.equal(customRes.coldTabSettled, true);
  assert.equal(env.sleeps.includes(375), true);
  assert.equal(env.sleeps.includes(2500), false);
});

test("test_attachAndPopulateOrSend_skip", async () => {
  const warmEnv = createColdUploaderHarness({ isColdDoc: false });
  const warmRes = await warmEnv.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nWarm tab upload skips 2.5s settle",
    fileSpecs: [{ name: "warm_pack.txt", content: "payload" }],
    shouldSend: true,
  });
  assert.equal(warmRes.ok, true);
  assert.equal(warmRes.sent, true);
  assert.equal(Boolean(warmRes.coldTabSettled), false);
  assert.equal(warmEnv.sleeps.includes(2500), false);

  const stageEnv = createColdUploaderHarness({ isColdDoc: true });
  const stagedRes = await stageEnv.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nUnsent cold tab stage skips 2.5s settle",
    fileSpecs: [{ name: "stage_pack.txt", content: "payload" }],
    shouldSend: false,
  });
  assert.equal(stagedRes.ok, true);
  assert.equal(stagedRes.sent, false);
  assert.equal(Boolean(stagedRes.coldTabSettled), false);
  assert.equal(stageEnv.sleeps.includes(2500), false);

  const zeroFileEnv = createColdUploaderHarness({ isColdDoc: true });
  const zeroRes = await zeroFileEnv.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nCold tab prompt without attachments",
    fileSpecs: [],
    shouldSend: true,
  });
  assert.equal(zeroRes.ok, true);
  assert.equal(zeroRes.sent, true);
  assert.equal(Boolean(zeroRes.coldTabSettled), false);
  assert.equal(zeroFileEnv.sleeps.includes(2500), false);
});
