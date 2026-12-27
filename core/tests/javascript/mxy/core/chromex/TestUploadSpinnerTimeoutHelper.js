import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { DomFileChipHelper } from "../../../../../lib/javascript/mxy/core/chromex/DomFileChipHelper.js";
import { HumanPaceClock } from "../../../../../lib/javascript/mxy/core/chromex/HumanPaceClock.js";
import { UploadSpinnerTimeoutHelper } from "../../../../../lib/javascript/mxy/core/chromex/UploadSpinnerTimeoutHelper.js";

const NATIVE_FN_STR = Function.prototype.toString;

function makeMockNode(tagName, attrs = {}, text = "", parent = null) {
  const node = {
    nodeType: 1,
    tagName: String(tagName || "DIV").toUpperCase(),
    type: attrs.type || "",
    value: attrs.value || "",
    multiple: Boolean(attrs.multiple),
    attrs: { ...attrs },
    _text: String(text || ""),
    isConnected: true,
    parentElement: parent,
    children: [],
    clicks: 0,
    removed: false,
    get textContent() {
      return [this._text, ...this.children.map((c) => c.textContent)].filter(Boolean).join(" ").trim();
    },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null; },
    removeAttribute(k) { delete this.attrs[k]; },
    closest(sel) {
      const parts = String(sel || "").split(",").map((s) => s.trim().toLowerCase());
      for (let cur = this; cur; cur = cur.parentElement) {
        if (parts.includes(cur.tagName.toLowerCase())) return cur;
      }
      return null;
    },
    contains(other) {
      for (let c = other; c; c = c.parentElement) if (c === this) return true;
      return false;
    },
    click() {
      this.clicks += 1;
      if (typeof this.onClick === "function") this.onClick(this);
    },
    remove() {
      this.removed = true;
      if (this.parentElement) {
        this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
      }
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const s = String(sel || "").toLowerCase();
      const out = [];
      const walk = (n) => {
        for (const ch of n.children) {
          const tag = ch.tagName.toLowerCase();
          const aria = String(ch.attrs["aria-label"] || "").toLowerCase();
          const cls = String(ch.attrs.class || "").toLowerCase();
          const hit =
            (s.includes(tag) && tag !== "div") ||
            (s.includes("remove") && aria.includes("remove")) ||
            (s.includes("input[type='file']") && tag === "input" && ch.type === "file") ||
            (s.includes("progressbar") && ch.attrs.role === "progressbar") ||
            (s.includes("spinner") && cls.includes("spinner"));
          if (hit) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    },
  };
  if (parent) parent.children.push(node);
  return node;
}

test("test_resolveTimeoutMs", () => {
  assert.equal(UploadSpinnerTimeoutHelper.DEFAULT_SPINNER_TIMEOUT_MS, 25000);
  assert.equal(UploadSpinnerTimeoutHelper.resolveTimeoutMs(), 25000);
  assert.equal(UploadSpinnerTimeoutHelper.resolveTimeoutMs({}), 25000);
  assert.equal(UploadSpinnerTimeoutHelper.resolveTimeoutMs({ spinnerTimeoutMs: 12000 }), 12000);
  assert.equal(UploadSpinnerTimeoutHelper.resolveTimeoutMs({ uploadTimeoutMs: 45000 }), 45000);
  assert.equal(UploadSpinnerTimeoutHelper.resolveTimeoutMs({ spinnerTimeoutMs: 10 }), 50);
});

test("test_clearWedgedUploadChips", () => {
  const root = makeMockNode("body");
  const container = makeMockNode("input-container", {}, "", root);
  const chip = makeMockNode("uploader-file-preview", { "aria-busy": "true" }, "stuck_pack.txt", container);
  const rmBtn = makeMockNode("button", { "aria-label": "Remove file stuck_pack.txt" }, "x", chip);
  rmBtn.onClick = () => chip.remove();
  const fileInput = makeMockNode("input", { type: "file", value: "C:\\fakepath\\stuck_pack.txt", multiple: true }, "", container);
  const doc = {
    body: root,
    querySelector: (s) => (String(s).includes("input-container") ? container : null),
    querySelectorAll: (s) => root.querySelectorAll(s),
  };

  const res = UploadSpinnerTimeoutHelper.clearWedgedUploadChips(doc, [{ name: "stuck_pack.txt" }]);
  assert.equal(res.clearedCount, 1);
  assert.equal(rmBtn.clicks, 1);
  assert.equal(res.inputsReset, 1);
  assert.equal(fileInput.value, "");
  assert.equal(fileInput.multiple, false);
});

test("test_waitForSpinnerOrTimeout_wedged", async () => {
  let fakeNow = 1000;
  let spinning = true;
  const rt = {
    isFileUploadInProgress: () => spinning,
    _chipDom: {
      nowTs: () => fakeNow,
      docOf: (d) => d || null,
      sleepMs: async (ms) => { fakeNow += ms; },
    },
  };

  const timedOut = await UploadSpinnerTimeoutHelper.waitForSpinnerOrTimeout(rt, 25000, 5000);
  assert.equal(timedOut.timedOut, true);
  assert.equal(timedOut.wedged, true);
  assert.equal(timedOut.elapsedMs, 25000);

  fakeNow = 1000;
  let checks = 0;
  rt.isFileUploadInProgress = () => {
    checks += 1;
    return checks <= 2;
  };
  const cleared = await UploadSpinnerTimeoutHelper.waitForSpinnerOrTimeout(rt, 25000, 100);
  assert.equal(cleared.timedOut, false);
  assert.equal(cleared.wedged, false);
  assert.equal(cleared.sawSpin, true);
});

test("test_runWithSpinnerTimeoutRetry_ok", async () => {
  const root = makeMockNode("body");
  const container = makeMockNode("input-container", {}, "", root);
  const chip = makeMockNode("uploader-file-preview", {}, "retry_pack.txt", container);
  const rmBtn = makeMockNode("button", { "aria-label": "Remove file retry_pack.txt" }, "x", chip);
  rmBtn.onClick = () => chip.remove();
  const doc = {
    body: root,
    querySelector: (s) => (String(s).includes("input-container") ? container : null),
    querySelectorAll: (s) => root.querySelectorAll(s),
  };

  let attempts = 0;
  const out = await UploadSpinnerTimeoutHelper.runWithSpinnerTimeoutRetry({
    doc,
    targetSpecs: [{ name: "retry_pack.txt" }],
    timeoutMs: 25000,
    settleDelayMs: 0,
    onAttempt: async ({ attempt }) => {
      attempts += 1;
      if (attempt === 0) return { spinnerTimedOut: true, timeoutMs: 25000 };
      return { spinnerTimedOut: false, ok: true };
    },
  });
  assert.equal(out.ok, true);
  assert.equal(out.retried, true);
  assert.equal(out.attempts, 2);
  assert.equal(attempts, 2);
  assert.equal(out.clearedCount, 1);
  assert.equal(rmBtn.clicks, 1);
});

test("test_runWithSpinnerTimeoutRetry_fail", async () => {
  const doc = { body: makeMockNode("body"), querySelector: () => null, querySelectorAll: () => [] };
  const out = await UploadSpinnerTimeoutHelper.runWithSpinnerTimeoutRetry({
    doc,
    targetSpecs: [{ name: "forever_stuck.txt" }],
    timeoutMs: 25000,
    maxRetries: 1,
    settleDelayMs: 0,
    onAttempt: async () => ({ spinnerTimedOut: true, timeoutMs: 25000 }),
  });
  assert.equal(out.ok, false);
  assert.equal(out.timedOut, true);
  assert.equal(out.attempts, 2);
  assert.match(out.error, /ATTACHMENT_FAILED:.*25000ms/);
});

test("test_getMainWorldBootstraps", () => {
  const stages = UploadSpinnerTimeoutHelper.getMainWorldBootstraps();
  assert.equal(stages.length, 1);
  assert.equal(UploadSpinnerTimeoutHelper.getColdTabSettleBootstrap(), stages[0]);
  const raw = NATIVE_FN_STR.call(stages[0]).replace(/\r\n/g, "\n");
  assert.ok(raw.split("\n").length <= 85, "Stage function stays within 85-line bound");

  const sandbox = { window: {}, document: { body: makeMockNode("body"), querySelector: () => null, querySelectorAll: () => [] }, setTimeout };
  sandbox.window.document = sandbox.document;
  for (const fn of [...stages, ...DomFileChipHelper.getMainWorldBootstraps()]) {
    vm.runInNewContext("(" + NATIVE_FN_STR.call(fn) + ")()", sandbox);
  }
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  assert.equal(rt._spinnerTimeout.DEFAULT_SPINNER_TIMEOUT_MS, 25000);
  assert.equal(rt._coldTabSettle.COLD_TAB_POST_UPLOAD_SETTLE_MS, 2500);
  assert.equal(typeof rt.clearWedgedUploadChips, "function");
  assert.equal(typeof rt.waitColdTabPostUploadSettle, "function");
});

test("test_waitColdTabPostUploadSettle_cold", async () => {
  assert.equal(UploadSpinnerTimeoutHelper.COLD_TAB_POST_UPLOAD_SETTLE_MS, 2500);
  const sleeps = [];
  const res = await UploadSpinnerTimeoutHelper.waitColdTabPostUploadSettle({
    isColdTab: true,
    fileCount: 2,
    sleepFn: async (ms) => { sleeps.push(ms); },
  });
  assert.deepEqual(sleeps, [2500]);
  assert.equal(res.waited, true);
  assert.equal(res.delayMs, 2500);
  assert.equal(res.fileCount, 2);

  const customSleeps = [];
  const customRt = { _chipDom: { sleepMs: async (ms) => { customSleeps.push(ms); } } };
  const customRes = await UploadSpinnerTimeoutHelper.waitColdTabPostUploadSettle({
    isColdTab: true,
    fileCount: 1,
    settleMs: 325,
    runtime: customRt,
  });
  assert.deepEqual(customSleeps, [325]);
  assert.equal(customRes.waited, true);
  assert.equal(customRes.delayMs, 325);
});

test("test_waitColdTabPostUploadSettle_skip", async () => {
  const sleeps = [];
  const spy = async (ms) => { sleeps.push(ms); };
  const warmRes = await UploadSpinnerTimeoutHelper.waitColdTabPostUploadSettle({
    isColdTab: false,
    fileCount: 2,
    sleepFn: spy,
  });
  assert.equal(warmRes.waited, false);
  assert.equal(warmRes.delayMs, 0);

  const zeroFiles = await UploadSpinnerTimeoutHelper.waitColdTabPostUploadSettle({
    isColdTab: true,
    fileCount: 0,
    sleepFn: spy,
  });
  assert.equal(zeroFiles.waited, false);
  assert.equal(zeroFiles.delayMs, 0);

  const disabled = await UploadSpinnerTimeoutHelper.waitColdTabPostUploadSettle({
    isColdTab: true,
    fileCount: 1,
    settleMs: 0,
    sleepFn: spy,
  });
  assert.equal(disabled.waited, false);
  assert.equal(sleeps.length, 0);
});

test("test_dwellHumanPace", async () => {
  const sleeps = [];
  const res = await UploadSpinnerTimeoutHelper.dwellHumanPace("upload", {
    rngFn: () => 0.5,
    sleepFn: async (ms) => { sleeps.push(ms); },
  });
  assert.deepEqual(res, { waited: true, delayMs: 1900, phase: "upload", skipped: false });
  assert.deepEqual(sleeps, [1900]);

  const skipped = await UploadSpinnerTimeoutHelper.dwellHumanPace("send", {
    skipHumanPace: true,
    rngFn: () => 0.5,
    sleepFn: async (ms) => { sleeps.push(ms); },
  });
  assert.deepEqual(skipped, { waited: false, delayMs: 0, phase: "send", skipped: true });
  assert.deepEqual(sleeps, [1900]);

  const rt = UploadSpinnerTimeoutHelper.installInCurrentContext({});
  assert.equal(typeof rt.dwellHumanPace, "function");
  assert.equal(rt._humanPace.DEFAULT_MIN_MS, HumanPaceClock.DEFAULT_MIN_MS);
  assert.equal(rt._humanPace.DEFAULT_MAX_MS, HumanPaceClock.DEFAULT_MAX_MS);
});

test("test_dwellHumanPace_vendor", () => {
  const cfgPath = new URL("../../../../../data/vendor_targets.json", import.meta.url);
  const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  const upTargets = (cfg.targets || []).filter((t) => Array.isArray(t.modules) && t.modules.includes("chromex/UploadSpinnerTimeoutHelper.js"));
  assert.ok(upTargets.length >= 2);
  for (const target of upTargets) {
    assert.equal(target.modules.includes("chromex/HumanPaceClock.js"), true, `${target.project} missing chromex/HumanPaceClock.js`);
  }
});
