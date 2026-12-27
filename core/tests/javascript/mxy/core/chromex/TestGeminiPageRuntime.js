import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { GeminiPageRuntime } from "../../../../../lib/javascript/mxy/core/chromex/GeminiPageRuntime.js";
import { TabIpcBreaker } from "../../../../../lib/javascript/mxy/core/chromex/TabIpcBreaker.js";

const NATIVE_FN_STR = Function.prototype.toString;

function makeFacadeMockNode(tagName, attrs = {}, text = "", parent = null) {
  const node = {
    tagName: String(tagName || "DIV").toUpperCase(),
    id: attrs.id || "",
    attrs: { ...attrs },
    _text: String(text || ""),
    hidden: Boolean(attrs.hidden),
    disabled: Boolean(attrs.disabled),
    visible: attrs.visible !== false,
    parentElement: parent,
    children: [],
    classList: String(attrs.class || "").split(/\s+/).filter(Boolean),
    get textContent() {
      return [this._text, ...this.children.map((c) => c.textContent)].filter(Boolean).join(" ").trim();
    },
    set textContent(v) {
      this._text = String(v || "");
      this.innerText = this._text;
    },
    innerText: String(text || ""),
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    removeAttribute(k) { delete this.attrs[k]; },
    getBoundingClientRect() {
      return this.hidden || !this.visible
        ? { left: 0, top: 0, width: 0, height: 0 }
        : { left: 10, top: 16, width: 240, height: 36 };
    },
    closest(sel) {
      const parts = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean);
      for (let cur = this; cur; cur = cur.parentElement) {
        if (parts.some((p) => (p.startsWith("#") && cur.id === p.slice(1)) || (p.startsWith(".") && cur.classList.includes(p.slice(1))) || p.toUpperCase() === cur.tagName)) {
          return cur;
        }
      }
      return null;
    },
    contains(other) {
      for (let c = other; c; c = c.parentElement) if (c === this) return true;
      return false;
    },
    click() {
      this.clicks = (this.clicks || 0) + 1;
      if (typeof this.onClick === "function") this.onClick(this);
    },
    focus() {},
    dispatchEvent() { return true; },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll() { return []; },
  };
  if (parent) parent.children.push(node);
  return node;
}

test("test_GeminiPageRuntime_staticFacadeSurface", () => {
  const src = fs
    .readFileSync(
      new URL("../../../../../lib/javascript/mxy/core/chromex/GeminiPageRuntime.js", import.meta.url),
      "utf8"
    )
    .replace(/\r\n/g, "\n");
  assert.equal((src.match(/\bexport\s+class\b/g) || []).length, 1);

  assert.equal(GeminiPageRuntime.VERSION, "1.5.0");
  assert.equal(GeminiPageRuntime.PAGE_STATES.STREAMING, "STREAMING");
  assert.equal(GeminiPageRuntime.PICKER_STATUS.QUOTA_DOWNGRADED, "QUOTA_DOWNGRADED");

  const expectedStatics = [
    "getMainWorldBootstrap",
    "getMainWorldPickerBootstrap",
    "getMainWorldWellnessBootstrap",
    "getMainWorldSleepBootstrap",
    "dismissWellnessBreakModal",
    "serializeUiAnomalySnapshot",
    "extractVerifiedAccountIdentity",
    "buildAccountScopedGeminiUrl",
    "installInCurrentContext",
    "toSafeUploadName",
    "extractUploadStem",
    "doesChipEntryMatchSpec",
    "findMissingSpecsAgainstChips",
    "waitForEditorReady",
    "attachAndPopulateOrSendInMainWorld",
    "executeInMainWorld",
  ];
  for (const name of expectedStatics) {
    assert.equal(typeof GeminiPageRuntime[name], "function", `Missing GeminiPageRuntime.${name}`);
  }

  assert.equal(GeminiPageRuntime.toSafeUploadName("a/b/schema.json"), "schema.json.txt");
  assert.equal(GeminiPageRuntime.extractUploadStem("schema.json.txt"), "schema");
  assert.equal(
    GeminiPageRuntime.doesChipEntryMatchSpec("sprint_2d_2_common...", {
      safeName: "sprint_2d_2_common_pack.txt",
      stem: "sprint_2d_2_common_pack",
    }),
    true
  );
  assert.equal(
    GeminiPageRuntime.findMissingSpecsAgainstChips(["chunk01.m4a", "chunk02.m4a"], ["chunk01.m4a"]).length,
    1
  );
  assert.equal(
    GeminiPageRuntime.buildAccountScopedGeminiUrl("/u/2/app", { verified: true, email: "wade@hq.example.com" }),
    "https://gemini.google.com/app?authuser=wade%40hq.example.com"
  );
  assert.equal(GeminiPageRuntime.serializeUiAnomalySnapshot(null, { reason: "smoke" }).reason, "smoke");
});

test("test_getMainWorldBootstrap_vmAndOverwrite", async () => {
  const switcherBtn = makeFacadeMockNode("button", { "aria-label": "Mode picker" }, "4 Carbon");
  const segGroup = makeFacadeMockNode("div", { role: "radiogroup" });
  const lowRadio = makeFacadeMockNode("button", { role: "radio", "aria-checked": "true" }, "Low", segGroup);
  const highRadio = makeFacadeMockNode("button", { role: "radio", "aria-checked": "false" }, "High", segGroup);
  highRadio.onClick = () => {
    lowRadio.setAttribute("aria-checked", "false");
    highRadio.setAttribute("aria-checked", "true");
  };
  segGroup.querySelectorAll = () => [lowRadio, highRadio];

  const editor = makeFacadeMockNode("div", { class: "ql-editor", contenteditable: "true" }, "");
  editor.__quill = {
    getText: () => editor._text,
    getLength: () => editor._text.length,
    setText(v) { editor.textContent = String(v || ""); },
    update() {},
  };

  const vmDoc = {
    hidden: false,
    documentElement: makeFacadeMockNode("html"),
    body: makeFacadeMockNode("body"),
    querySelector(sel) {
      if (String(sel).includes("ql-editor")) return editor;
      return null;
    },
    querySelectorAll(sel) {
      const s = String(sel);
      if (s.includes('role="radiogroup"') && !s.includes("bard-mode-switcher")) return [segGroup];
      if (s.includes("bard-mode-switcher") || s.includes("mode picker")) return [switcherBtn];
      return [];
    },
  };

  const sandbox = {
    document: vmDoc,
    window: {
      document: vmDoc,
      location: { href: "https://gemini.google.com/u/1/app" },
      WIZ_global_data: { oPEP7c: "wade@hq.example.com", S06Grb: "102938475610293" },
      getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
    },
  };

  const bootVer = vm.runInNewContext("(" + GeminiPageRuntime.getMainWorldBootstrap().toString() + ")()", sandbox);
  assert.equal(bootVer, "1.5.0");
  vm.runInNewContext("(" + GeminiPageRuntime.getMainWorldWellnessBootstrap().toString() + ")()", sandbox);
  vm.runInNewContext("(" + GeminiPageRuntime.getMainWorldSleepBootstrap().toString() + ")()", sandbox);
  vm.runInNewContext("(" + GeminiPageRuntime.getMainWorldPickerBootstrap().toString() + ")()", sandbox);

  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  assert.equal(rt.version, "1.5.0");

  const pickRes = await rt.ensureThinkingLevelOnly("HIGH", { stepDelayMs: 0 });
  assert.equal(pickRes.verified, true);
  assert.equal(pickRes.adapter, "alternate:segmented_pill");

  editor.__quill.setText("Previously staged GemX prompt");
  const restaged = await rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nAuto prompt",
    requireEmptyOrExpectedDraft: true,
    shouldSend: false,
  });
  assert.equal(restaged.ok, true);
  assert.equal(restaged.staged, true);
  assert.equal(restaged.promptPopulated, true);
  assert.equal(restaged.userDraftProtected, undefined);
  assert.match(editor.textContent, /Auto prompt/);
  assert.equal(rt.extractVerifiedAccountIdentity().email, "wade@hq.example.com");
});

test("GeminiPageRuntime executeInMainWorld supports 2-call legacy, 4-call harness, and native V8 zero-closure Chrome MAIN-world mounting", async () => {
  await assert.rejects(
    () => GeminiPageRuntime.executeInMainWorld(1, () => ({ ok: true }), {}, null),
    /chrome\.scripting\.executeScript is unavailable/
  );

  // 1. Legacy 2-call fast path when v1.2.0 runtime is returned
  const legacyCalls = [];
  await GeminiPageRuntime.executeInMainWorld(
    10,
    () => ({ ok: true }),
    {},
    {
      async executeScript(spec) {
        legacyCalls.push(spec);
        return legacyCalls.length === 1 ? [{ result: "1.2.0" }] : [{ result: { ok: true } }];
      },
    }
  );
  assert.equal(legacyCalls.length, 2);

  // 2. Standard 4-call contract on waitForEditorReady(tabId, opts, scriptingApi)
  const fourCalls = [];
  const tabReady = await GeminiPageRuntime.waitForEditorReady(
    20,
    { maxWaitMs: 8000 },
    {
      async executeScript(spec) {
        fourCalls.push(spec);
        if (fourCalls.length === 1) return [{ result: "1.5.0" }];
        if (fourCalls.length === 4) return [{ result: { ok: true, waitedMs: 25, pageState: "IDLE" } }];
        return [{ result: "1.5.0" }];
      },
    }
  );
  assert.equal(fourCalls.length, 4);
  assert.equal(tabReady.ok, true);

  // 3. Real Chrome MV3 V8 simulation: serialize EVERY dispatched func via native Function.prototype.toString.call(fn)
  const chromeMainWorldSandbox = {
    document: {
      hidden: false,
      documentElement: makeFacadeMockNode("html"),
      body: makeFacadeMockNode("body"),
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    window: {
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
    },
  };
  chromeMainWorldSandbox.window.document = chromeMainWorldSandbox.document;

  const v8ScriptingSim = {
    async executeScript({ func, args = [] }) {
      const nativeSource = NATIVE_FN_STR.call(func);
      const serializedArgs = JSON.stringify(args);
      const result = await vm.runInNewContext(`(${nativeSource})(...${serializedArgs})`, chromeMainWorldSandbox);
      return [{ result }];
    },
  };

  const v8Res = await GeminiPageRuntime.executeInMainWorld(
    33,
    function checkMountedRuntime(arg) {
      const rt = window.__WMC_GEMINI_RUNTIME__;
      return {
        ok: Boolean(rt && rt.__wmcStagesMounted),
        version: rt?.version,
        pageState: rt?.getPageState?.(),
        safeName: rt?.toSafeUploadName?.(arg.file),
      };
    },
    { file: "plan.json" },
    v8ScriptingSim
  );
  assert.equal(v8Res.ok, true);
  assert.equal(v8Res.version, "1.5.0");
  assert.equal(v8Res.pageState, "IDLE");
  assert.equal(v8Res.safeName, "plan.json.txt");
});

test("GeminiPageRuntime installInCurrentContext and local waitForEditorReady handle wellness modals, cold hydration, and timeouts", async () => {
  let fakeNow = 5000;
  let editorMounted = false;
  let wellnessDismissed = 0;

  const breakDlg = makeFacadeMockNode("mat-dialog-container", { role: "dialog" }, "Time for a short break.");
  const contBtn = makeFacadeMockNode("button", {}, "Continue chatting", breakDlg);
  contBtn.onClick = () => { wellnessDismissed += 1; breakDlg.visible = false; };
  breakDlg.querySelectorAll = (sel) => (String(sel).includes("button") ? [contBtn] : []);

  const editor = makeFacadeMockNode("div", { class: "ql-editor", contenteditable: "true" }, "");
  const dropzone = makeFacadeMockNode("div", { xapfileselectordropzone: "" }, "");
  dropzone.hasAttribute = (k) => k === "xapfileselectordropzone";

  const mockDoc = {
    hidden: false,
    documentElement: makeFacadeMockNode("html"),
    body: makeFacadeMockNode("body"),
    querySelector(sel) {
      if (String(sel).includes("ql-editor")) return editorMounted ? editor : null;
      return null;
    },
    querySelectorAll(sel) {
      const s = String(sel);
      if (s.includes("mat-dialog-container")) return breakDlg.visible ? [breakDlg] : [];
      if (s.includes("xapfileselectordropzone")) return [dropzone];
      return [];
    },
  };

  const timeoutRes = await GeminiPageRuntime.waitForEditorReady({
    doc: mockDoc,
    maxWaitMs: 400,
    pollMs: 200,
    sleepFn: async (ms) => { fakeNow += ms; },
  });
  assert.equal(timeoutRes.ok, false);
  assert.equal(wellnessDismissed, 1);

  editorMounted = true;
  const readyRes = await GeminiPageRuntime.waitForEditorReady({
    doc: mockDoc,
    maxWaitMs: 1000,
    forUpload: true,
    coldHydrationSettleMs: 120,
    sleepFn: async (ms) => { fakeNow += ms; },
  });
  assert.equal(readyRes.ok, true);
  assert.equal(readyRes.uploadAffordanceReady, true);

  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  try {
    globalThis.document = mockDoc;
    globalThis.window = {
      document: mockDoc,
      getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
    };
    assert.equal(GeminiPageRuntime.installInCurrentContext(), "1.5.0");
    assert.equal(globalThis.window.__WMC_GEMINI_RUNTIME__.__wmcStagesMounted, true);
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
});

test("test_attachAndPopulateOrSend_pace", async () => {
  const capturedArgs = [];
  const mockScripting = {
    async executeScript(spec) {
      if (spec.args && spec.args.length > 0) capturedArgs.push(spec.args[0]);
      if (capturedArgs.length === 0) return [{ result: "1.2.0" }];
      return [{ result: { ok: true, staged: true, sent: false } }];
    },
  };
  const brk = new TabIpcBreaker({ timeoutMs: 4000 });
  const res = await GeminiPageRuntime.attachAndPopulateOrSendInMainWorld(
    77,
    { prompt: "Hello", skipHumanPace: true, dwellRangeMs: [1300, 2100], ipcBreaker: brk },
    mockScripting
  );
  assert.equal(res.ok, true);
  assert.equal(capturedArgs.length, 1);
  assert.equal(capturedArgs[0].skipHumanPace, true);
  assert.deepEqual(capturedArgs[0].dwellRangeMs, [1300, 2100]);
  assert.equal("ipcBreaker" in capturedArgs[0], false);

  const chromeSandbox = {
    document: { hidden: false, documentElement: makeFacadeMockNode("html"), body: makeFacadeMockNode("body"), querySelector: () => null, querySelectorAll: () => [] },
    window: { setTimeout: (fn) => { fn(); return 1; }, clearTimeout: () => {} },
  };
  chromeSandbox.window.document = chromeSandbox.document;
  const v8Sim = {
    async executeScript({ func, args = [] }) {
      const result = await vm.runInNewContext(`(${NATIVE_FN_STR.call(func)})(...${JSON.stringify(args)})`, chromeSandbox);
      return [{ result }];
    },
  };
  const mounted = await GeminiPageRuntime.executeInMainWorld(
    78,
    function checkPace() {
      const rt = window.__WMC_GEMINI_RUNTIME__;
      return { ok: typeof rt?.dwellHumanPace === "function", minMs: rt?._humanPace?.DEFAULT_MIN_MS };
    },
    {},
    v8Sim
  );
  assert.equal(mounted.ok, true);
  assert.equal(mounted.minMs, 1200);
});

test("test_executeInMainWorld_ipcBreaker", async () => {
  let nextTimer = 1;
  const timers = new Map();
  const setTimeoutFn = (fn, ms) => { const id = nextTimer++; timers.set(id, { fn, ms }); return id; };
  const clearTimeoutFn = (id) => { timers.delete(id); };
  const fireTimers = async () => { const list = Array.from(timers.values()); timers.clear(); for (const t of list) await t.fn(); };

  const brk = new TabIpcBreaker({ timeoutMs: 4000, setTimeoutFn, clearTimeoutFn });
  const hangingScripting = { executeScript: () => new Promise(() => {}) };

  const pending = GeminiPageRuntime.executeInMainWorld(91, () => ({ ok: true }), {}, hangingScripting, { ipcBreaker: brk });
  const dupErr = await GeminiPageRuntime.executeInMainWorld(91, () => ({ ok: true }), {}, hangingScripting, { ipcBreaker: brk }).catch((e) => e);
  assert.equal(dupErr instanceof Error, true);
  assert.equal(dupErr.reason, "ipc_in_flight");

  await fireTimers();
  const timeoutErr = await pending.catch((e) => e);
  assert.equal(timeoutErr instanceof Error, true);
  assert.equal(timeoutErr.timedOut, true);
  assert.equal(timeoutErr.hung, true);
  assert.equal(brk.shouldSkipTick(91), true);
});
