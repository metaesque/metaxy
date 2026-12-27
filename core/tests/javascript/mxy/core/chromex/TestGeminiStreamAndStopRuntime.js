import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { FlightEventRingBuffer } from "../../../../../lib/javascript/mxy/core/chromex/FlightEventRingBuffer.js";
import { GeminiMainWorldKernel } from "../../../../../lib/javascript/mxy/core/chromex/GeminiMainWorldKernel.js";
import { GeminiModalAndPickerRuntime } from "../../../../../lib/javascript/mxy/core/chromex/GeminiModalAndPickerRuntime.js";
import { GeminiStreamAndStopRuntime } from "../../../../../lib/javascript/mxy/core/chromex/GeminiStreamAndStopRuntime.js";

const NATIVE_FN_STR = Function.prototype.toString;

function buildStreamSandboxDom() {
  let fakeNow = 20000;
  const allNodes = [];

  const matchesSingle = (el, rawPart) => {
    const part = rawPart.trim();
    if (!part) return false;
    const tagLow = el.tagName.toLowerCase();
    const cls = String(el.attrs.class || "");
    const aria = String(el.attrs["aria-label"] || "");
    const role = String(el.attrs.role || "");
    const dtid = String(el.attrs["data-test-id"] || "");
    if (part === "#wmc-gemx-root") return el.id === "wmc-gemx-root";
    if (part === "[data-gemx-injected]") return el.hasAttribute("data-gemx-injected");
    if (["user-query", "model-response", "message-content", "model-thoughts", "input-container", "rich-textarea", "mat-icon", "mat-progress-spinner", "simple-snack-bar", "code-block", "pre", "code", "button"].includes(tagLow) && part === tagLow) return true;
    if (part === "pre code") return tagLow === "code" && Boolean(el.closest("pre"));
    if (part === "code-block pre") return tagLow === "pre" && Boolean(el.closest("code-block"));
    if (part === ".thoughts-header") return cls.split(/\s+/).includes("thoughts-header");
    if (part === ".reconnect-banner") return cls.split(/\s+/).includes("reconnect-banner");
    if (part === "[role='status']" || part === '[role="status"]') return role === "status";
    if (part === "[role='alert']" || part === '[role="alert"]') return role === "alert";
    if (part === "[fonticon]") return el.hasAttribute("fonticon");
    if (part === '[data-test-id="stop-button"]') return dtid === "stop-button";
    if (part.includes('aria-label*="Stop"')) return /stop/i.test(aria) && tagLow === "button";
    if (part.includes('aria-label*="Copy" i')) return /copy/i.test(aria) && tagLow === "button";
    if (part.includes('aria-label*="Redo" i')) return /redo/i.test(aria) && tagLow === "button";
    if (part.includes("ql-editor")) return cls.includes("ql-editor");
    return false;
  };

  const makeNode = (tagName, attrs = {}, text = "", parent = null) => {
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
      get textContent() {
        return [this._text, ...this.children.map((c) => c.textContent)].filter(Boolean).join("\n").trim();
      },
      set textContent(v) { this._text = String(v || ""); },
      hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null; },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      removeAttribute(k) { delete this.attrs[k]; },
      remove() {
        if (this.parentElement) {
          this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
          this.parentElement = null;
        }
        const idx = allNodes.indexOf(this);
        if (idx >= 0) allNodes.splice(idx, 1);
      },
      replaceWith(rep) {
        if (!this.parentElement) return;
        const idx = this.parentElement.children.indexOf(this);
        if (idx >= 0) { rep.parentElement = this.parentElement; this.parentElement.children[idx] = rep; }
      },
      cloneNode() {
        const copyTree = (src, p) => {
          const c = makeNode(src.tagName, { ...src.attrs }, src._text, p);
          allNodes.pop();
          c.querySelectorAll = (sel) => {
            const parts = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean), out = [];
            const walk = (cur) => { for (const ch of cur.children) { if (parts.some((pt) => matchesSingle(ch, pt))) out.push(ch); walk(ch); } };
            walk(c); return out;
          };
          for (const ch of src.children) copyTree(ch, c);
          return c;
        };
        return copyTree(this, null);
      },
      getBoundingClientRect() {
        return this.hidden || !this.visible ? { left: 0, top: 0, width: 0, height: 0 } : { left: 8, top: 8, width: 120, height: 28 };
      },
      closest(sel) {
        const parts = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean);
        for (let cur = this; cur; cur = cur.parentElement) if (parts.some((p) => matchesSingle(cur, p))) return cur;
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
      dispatchEvent() { return true; },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const parts = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean);
        return allNodes.filter((n) => n !== this && this.contains(n) && parts.some((p) => matchesSingle(n, p)));
      },
    };
    if (parent) parent.children.push(node);
    allNodes.push(node);
    return node;
  };

  const body = makeNode("BODY");
  const inputContainer = makeNode("INPUT-CONTAINER", {}, "", body);
  const editor = makeNode("DIV", { class: "ql-editor", contenteditable: "true" }, "", inputContainer);

  const doc = {
    hidden: false,
    body,
    documentElement: makeNode("HTML"),
    createTextNode: (txt) => ({ tagName: "#TEXT", _text: txt, children: [], get textContent() { return this._text; } }),
    querySelector: (sel) => body.querySelector(sel),
    querySelectorAll: (sel) => body.querySelectorAll(sel),
  };

  const win = {
    document: doc,
    getComputedStyle: (el) => ({ display: el.hidden || !el.visible ? "none" : "block", visibility: "visible", opacity: "1" }),
    setTimeout: (fn, ms) => { fakeNow += Math.max(10, Number(ms) || 10); fn(); return 1; },
    clearTimeout: () => {},
  };

  const sandbox = { document: doc, window: win };
  vm.runInNewContext("(" + GeminiMainWorldKernel.getMainWorldBootstrap().toString() + ")()", sandbox);
  vm.runInNewContext("(" + GeminiModalAndPickerRuntime.getMainWorldBootstrap().toString() + ")()", sandbox);
  vm.runInNewContext("(" + GeminiStreamAndStopRuntime.getMainWorldBootstrap().toString() + ")()", sandbox);

  const rt = win.__WMC_GEMINI_RUNTIME__;
  rt.stateMonitor.nowFn = () => fakeNow;
  rt.isFileUploadInProgress = () => false;
  return { rt, doc, body, inputContainer, editor, makeNode, advanceMs: (ms) => { fakeNow += ms; } };
}

test("GeminiStreamAndStopRuntime stage functions each stay <= 90L and total file <= 500L", () => {
  const stages = GeminiStreamAndStopRuntime.getMainWorldBootstraps();
  assert.equal(stages.length, 5);
  for (const fn of stages) assert.ok(NATIVE_FN_STR.call(fn).replace(/\r\n/g, "\n").split("\n").length <= 90, `Expected stage ${fn.name} <= 90L`);
  const src = fs.readFileSync(new URL("../../../../../lib/javascript/mxy/core/chromex/GeminiStreamAndStopRuntime.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.ok((src.endsWith("\n") ? src.split("\n").length - 1 : src.split("\n").length) <= 500 && (src.match(/\bexport\s+class\b/g) || []).length === 1);
});

test("test_getMainWorldBootstrap_hostBind", async () => {
  let setCalls = 0, clrCalls = 0;
  const strictWin = { document: { querySelectorAll: () => [], querySelector: () => null } };
  strictWin.setTimeout = function strictSet(fn) { if (this !== strictWin) throw new TypeError("Illegal invocation"); setCalls += 1; fn(); return 42; };
  strictWin.clearTimeout = function strictClr() { if (this !== strictWin) throw new TypeError("Illegal invocation"); clrCalls += 1; };
  vm.runInNewContext("(" + GeminiStreamAndStopRuntime.getMainWorldBootstrap().toString() + ")()", { document: strictWin.document, window: strictWin });
  const rt = strictWin.__WMC_GEMINI_RUNTIME__; await rt._streamCore.sleepMs(5); await rt._streamAlerts.sleepMs(5);
  rt.bindHostCallable(strictWin.clearTimeout, strictWin)(42); assert.deepEqual({ setCalls, clrCalls }, { setCalls: 2, clrCalls: 1 });
});

test("test_getMainWorldBootstrap_hostBind", async () => {
  let setCalls = 0, clrCalls = 0;
  const strictWin = { document: { querySelectorAll: () => [], querySelector: () => null } };
  strictWin.setTimeout = function strictSet(fn) { if (this !== strictWin) throw new TypeError("Illegal invocation"); setCalls += 1; fn(); return 42; };
  strictWin.clearTimeout = function strictClr() { if (this !== strictWin) throw new TypeError("Illegal invocation"); clrCalls += 1; };
  vm.runInNewContext("(" + GeminiStreamAndStopRuntime.getMainWorldBootstrap().toString() + ")()", { document: strictWin.document, window: strictWin });
  const rt = strictWin.__WMC_GEMINI_RUNTIME__; await rt._streamCore.sleepMs(5); await rt._streamAlerts.sleepMs(5);
  rt.bindHostCallable(strictWin.clearTimeout, strictWin)(42); assert.deepEqual({ setCalls, clrCalls }, { setCalls: 2, clrCalls: 1 });
});

test("test_getMainWorldBootstrap_hostBind", async () => {
  let setCalls = 0, clrCalls = 0;
  const strictWin = { document: { querySelectorAll: () => [], querySelector: () => null } };
  strictWin.setTimeout = function strictSet(fn) { if (this !== strictWin) throw new TypeError("Illegal invocation"); setCalls += 1; fn(); return 42; };
  strictWin.clearTimeout = function strictClr() { if (this !== strictWin) throw new TypeError("Illegal invocation"); clrCalls += 1; };
  vm.runInNewContext("(" + GeminiStreamAndStopRuntime.getMainWorldBootstrap().toString() + ")()", { document: strictWin.document, window: strictWin });
  const rt = strictWin.__WMC_GEMINI_RUNTIME__; await rt._streamCore.sleepMs(5); await rt._streamAlerts.sleepMs(5);
  rt.bindHostCallable(strictWin.clearTimeout, strictWin)(42); assert.deepEqual({ setCalls, clrCalls }, { setCalls: 2, clrCalls: 1 });
});

test("GeminiStreamAndStopRuntime detects composer stop-square glyphs, virtual-scroll unmounts, 85 KB code turns, and mini-block protocol trailers", () => {
  const { rt, body, inputContainer, makeNode, advanceMs } = buildStreamSandboxDom();
  const hudRoot = makeNode("DIV", { id: "wmc-gemx-root", "data-gemx-injected": "1" }, "", body);
  makeNode("BUTTON", { "aria-label": "Stop sprint" }, "Stop", hudRoot);
  assert.equal(rt.isStopButtonVisible(), false);
  const glyphStopBtn = makeNode("BUTTON", {}, "", inputContainer);
  makeNode("MAT-ICON", { fonticon: "stop_circle" }, "", glyphStopBtn);
  assert.equal(rt.getVisibleStopButton(), glyphStopBtn);
  glyphStopBtn.remove();
  const u1 = makeNode("USER-QUERY", { "data-query-id": "q-1" }, "Prompt 1", body), m1 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-1" }, "Reply 1", body);
  const base = rt.captureTurnBaseline();
  assert.deepEqual([base.userCount, base.modelCount], [1, 1]);
  u1.remove(); m1.remove();
  makeNode("USER-QUERY", { "data-query-id": "q-2" }, "Emit 85 KB module", body);
  const m2 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-2" }, "Here is the code:", body), pre = makeNode("PRE", {}, "", m2);
  makeNode("CODE", {}, "export const msg = 'You have reached your usage limit and quota exceeded';\n" + "// pad\n".repeat(12000), pre);
  const protoPre = makeNode("PRE", {}, "[Turn1Pad: 01=97b901]\n📊 Context Telemetry: Turn: #2", m2);
  makeNode("CODE", {}, protoPre._text, protoPre);
  makeNode("BUTTON", { "aria-label": "Redo response" }, "", m2);
  const p1 = rt.pollTurnStreamState(base);
  assert.deepEqual([p1.hasNewUserTurn, p1.hasNewModelTurn, p1.quotaErrorDetected, p1.hasBottomActionBar], [true, true, false, true]);
  advanceMs(3000);
  const p2 = rt.pollTurnStreamState(base);
  assert.deepEqual([p2.pageState, p2.quotaErrorDetected], ["COMPLETE", false]);
  const md = rt.extractStructuredTurnMarkdown(m2, { openFence: "````text", closeFence: "````", trailersInsideFence: true });
  assert.ok(md.includes("[Turn1Pad: 01=97b901]") && md.includes("usage limit"));
});

test("test_extractCleanFullTurnText_throttle", () => {
  const { rt, body, inputContainer, makeNode, advanceMs } = buildStreamSandboxDom();
  const base = rt.captureTurnBaseline();
  makeNode("USER-QUERY", { "data-query-id": "q-th1" }, "Stream", body);
  const m1 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-th1" }, "Chunk-1", body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);
  let clones = 0;
  const origClone = m1.cloneNode.bind(m1);
  m1.cloneNode = (deep) => { clones += 1; return origClone(deep); };
  rt.pollTurnStreamState(base);
  assert.equal(clones, 1, "Single streaming poll must clone response node once, not 3x");
  advanceMs(400); m1.textContent = "Chunk-1 Chunk-2";
  assert.equal(rt.extractCleanFullTurnText(m1), "Chunk-1");
  assert.equal(clones, 1);
  advanceMs(700);
  assert.equal(rt.extractCleanFullTurnText(m1), "Chunk-1 Chunk-2");
  assert.equal(clones, 2);
  stopBtn.visible = false; m1.textContent = "Chunk-1 Chunk-2 Final";
  assert.equal(rt.extractCleanFullTurnText(m1), "Chunk-1 Chunk-2 Final");
  assert.equal(clones, 3, "Settled turns must bypass stream clone throttle for exact final text");
});

test("GeminiStreamAndStopRuntime clicks Stop and recovers to IDLE/ERROR_STREAM on zombie Reconnecting to response stalls across custom and default grace windows", async () => {
  const env = buildStreamSandboxDom();
  const { rt, doc, body, inputContainer, makeNode, advanceMs } = env;

  makeNode("USER-QUERY", { "data-query-id": "q-z1" }, "Run analysis", body);
  const base = rt.captureTurnBaseline();

  makeNode("MODEL-RESPONSE", { "data-response-id": "r-z1" }, "Partial output before socket drop...", body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);
  stopBtn.onClick = () => { stopBtn.visible = false; };
  const zombieBanner = makeNode("DIV", { role: "status", class: "reconnect-banner" }, "Reconnecting to response...", body);

  assert.equal(GeminiStreamAndStopRuntime.detectZombieReconnectBanner(doc), "Reconnecting to response...");

  // 1. Custom zombieGraceMs: 2000 holds at t=0 and clicks Stop at +2500ms
  const poll0 = rt.pollTurnStreamState(base, { zombieGraceMs: 2000 });
  assert.equal(poll0.zombieReconnectDetected, true);
  assert.equal(poll0.zombieReconnectRecovered, false);
  assert.equal(stopBtn.clicks || 0, 0);

  advanceMs(2500);
  const poll1 = rt.pollTurnStreamState(base, { zombieGraceMs: 2000 });
  assert.equal(stopBtn.clicks, 1);
  assert.equal(poll1.zombieReconnectDetected, true);
  assert.equal(poll1.zombieReconnectRecovered, true);
  assert.equal(poll1.stopVisible, false);
  assert.equal(poll1.streamErrorDetected, true);
  assert.equal(poll1.pageState, "ERROR_STREAM");

  // 2. Default 3000ms grace window (zero opts) also clicks Stop after 3500ms stall
  advanceMs(3000);
  stopBtn.visible = true;
  const pollDef0 = rt.pollTurnStreamState(base);
  assert.equal(pollDef0.zombieReconnectDetected, true);
  assert.equal(pollDef0.zombieReconnectRecovered, false);
  advanceMs(3500);
  const pollDef1 = rt.pollTurnStreamState(base);
  assert.equal(stopBtn.clicks, 2);
  assert.equal(pollDef1.zombieReconnectRecovered, true);
  assert.equal(pollDef1.pageState, "ERROR_STREAM");

  // 3. waitUntilGeminiIdle immediately recovers a zombie-stalled tab to IDLE
  stopBtn.visible = true;
  zombieBanner.textContent = "Reconnecting to response...";
  const settledState = await rt.waitUntilGeminiIdle(5000);
  assert.equal(stopBtn.clicks, 3);
  assert.equal(settledState, "IDLE");
});

test("test_pollTurnStreamState_preMountRollback", () => {
  const env = buildStreamSandboxDom();
  const { rt, body, editor, makeNode } = env;
  let chipCount = 2;
  rt.collectAttachmentChipEntries = () => ({ topChipCount: chipCount, entries: [] });
  editor.textContent = "[HIGH]\nExecute Recon discovery";

  makeNode("USER-QUERY", { "data-query-id": "q-base" }, "Prior turn", body);
  makeNode("MODEL-RESPONSE", { "data-response-id": "r-base" }, "Prior response", body);
  const base = rt.captureTurnBaseline();
  assert.equal(base.stagedChipCount, 2);
  rt.stateMonitor.markSubmissionStarted(base);

  // Gemini Web aborts SUBMITTED_PRE_MOUNT: wipes 2 chips, restores prompt to editor, emits burst snackbar
  chipCount = 0;
  const snack = makeNode(
    "SIMPLE-SNACK-BAR",
    { role: "alert" },
    "Too many requests right now. Please try again in a moment.",
    body
  );
  const poll = rt.pollTurnStreamState(base);
  assert.equal(poll.pageState, "ERROR_RATE_BURST");
  assert.equal(poll.preMountRollback, true);
  assert.equal(poll.restoredEditorChars, "[HIGH]\nExecute Recon discovery".length);
  assert.equal(poll.wipedChipCount, 2);
  assert.equal(poll.rollbackAlertText, "Too many requests right now. Please try again in a moment.");
  snack.remove();
});

test("test_pollTurnStreamState_disambiguatesErrs", () => {
  const env = buildStreamSandboxDom();
  const { rt, body, makeNode } = env;
  const base = rt.captureTurnBaseline();

  const upSnack = makeNode(
    "SIMPLE-SNACK-BAR",
    { role: "alert" },
    "Upload failed — upload session expired, please try uploading again.",
    body
  );
  const pUpload = rt.pollTurnStreamState(base);
  assert.equal(pUpload.pageState, "ERROR_UPLOAD_SESSION");
  assert.equal(pUpload.uploadSessionErrorDetected, true);
  assert.equal(rt.getPageState(), "ERROR_UPLOAD_SESSION");
  upSnack.remove();

  const tierSnack = makeNode(
    "SIMPLE-SNACK-BAR",
    { role: "alert" },
    "You've reached your usage limit. Try again after 7:00 PM.",
    body
  );
  const pTier = rt.pollTurnStreamState(base);
  assert.equal(pTier.pageState, "ERROR_QUOTA_TIER");
  assert.equal(pTier.quotaTierDetected, true);
  assert.equal(pTier.rateBurstDetected, false);
  tierSnack.remove();
});

test("test_recoverZombieStream_multiPollAndFlight", async () => {
  const env = buildStreamSandboxDom();
  const { rt, doc, body, inputContainer, makeNode } = env;

  makeNode("USER-QUERY", { "data-query-id": "q-mp" }, "Analyze stream", body);
  const base = rt.captureTurnBaseline();
  const m1 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-mp" }, "Streaming chunk A", body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);

  // Non-code exclusion: 'Reconnecting to response' inside model-thoughts or pre/code is ignored
  const thoughts = makeNode("MODEL-THOUGHTS", {}, "", m1);
  makeNode("DIV", { role: "status", class: "reconnect-banner" }, "Reconnecting to response...", thoughts);
  const pre = makeNode("PRE", {}, "", m1);
  makeNode("DIV", { role: "status", class: "reconnect-banner" }, "Reconnecting to response...", pre);
  assert.equal(GeminiStreamAndStopRuntime.detectZombieReconnectBanner(doc), "");

  // Real non-code banner requires >= 2 consecutive zero-delta polls even with zombieGraceMs: 0
  const liveBanner = makeNode("DIV", { role: "status", class: "reconnect-banner" }, "Reconnecting to response...", body);
  let eventsAtClick = 0;
  stopBtn.onClick = () => {
    eventsAtClick = rt.getFlightEvents().filter((e) => e.kind === "programmatic_stop_click").length;
    stopBtn.visible = false;
  };

  const p1 = rt.pollTurnStreamState(base, { zombieGraceMs: 0 });
  assert.equal(p1.zombieReconnectDetected, true);
  assert.equal(p1.zombieReconnectRecovered, false);
  assert.equal(stopBtn.clicks || 0, 0);

  // Late FlightEventRingBuffer mount adopts pre-click pending events and records subsequent Stop clicks
  const p2 = rt.pollTurnStreamState(base, { zombieGraceMs: 0 });
  assert.equal(eventsAtClick, 1);
  assert.equal(stopBtn.clicks, 1);
  assert.equal(p2.zombieReconnectRecovered, true);
  assert.equal(p2.pageState, "ERROR_STREAM");

  vm.runInNewContext("(" + FlightEventRingBuffer.getMainWorldBootstrap().toString() + ")()", {
    window: { __WMC_GEMINI_RUNTIME__: rt },
  });
  const adopted = rt.getFlightEvents().filter((e) => e.kind === "programmatic_stop_click");
  assert.equal(adopted.length, 1);
  assert.equal(adopted[0].status, "zombie_reconnect_poll");

  // recoverZombieStreamIfStalled aborts Stop click if banner clears before confirmation poll 2
  stopBtn.visible = true;
  rt.sleep = async () => {
    liveBanner.remove();
  };
  const transientRes = await rt.recoverZombieStreamIfStalled({ pollMs: 25 });
  assert.equal(transientRes.recovered, false);
  assert.equal(stopBtn.clicks, 1);
});

test("test_pollTurnStreamState_wedgedStopRecovery", () => {
  const env = buildStreamSandboxDom();
  const { rt, body, inputContainer, makeNode, advanceMs } = env;
  vm.runInNewContext("(" + FlightEventRingBuffer.getMainWorldBootstrap().toString() + ")()", {
    window: { __WMC_GEMINI_RUNTIME__: rt },
  });

  makeNode("USER-QUERY", { "data-query-id": "q-w1" }, "Run long generation", body);
  const base = rt.captureTurnBaseline();
  rt.stateMonitor.markSubmissionStarted(base);

  const m1 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-w1" }, "Partial prose output", body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);

  rt.pollTurnStreamState(base);
  advanceMs(9000);
  const pActive = rt.pollTurnStreamState(base);
  assert.equal(pActive.pageState, "STREAMING");
  assert.equal(stopBtn.clicks || 0, 0);

  let flightBeforeStopClick = 0;
  stopBtn.onClick = () => {
    flightBeforeStopClick = rt.getFlightEvents().filter(
      (e) => e.kind === "programmatic_stop_click" && e.status === "wedged_stopped_banner"
    ).length;
  };
  m1.textContent = "Partial prose output\nYou stopped this response";

  const pWedged1 = rt.pollTurnStreamState(base);
  assert.equal(flightBeforeStopClick, 1);
  assert.equal(stopBtn.clicks, 1);
  assert.equal(pWedged1.wedgedStopDetected, true);
  assert.equal(pWedged1.wedgedStopCleared, true);
  assert.equal(pWedged1.streamErrorDetected, true);
  assert.equal(pWedged1.pageState, "ERROR_STREAM");

  advanceMs(1000);
  const pWedged2 = rt.pollTurnStreamState(base);
  assert.equal(stopBtn.clicks, 1);
  assert.equal(pWedged2.wedgedStopCleared, false);
  assert.equal(pWedged2.pageState, "ERROR_STREAM");
  assert.equal(rt.getPageState(), "ERROR_STREAM");
  assert.equal(stopBtn.clicks, 1);
});

test("test_preOutputThinkingHold_and_phantomStop", async () => {
  const env = buildStreamSandboxDom();
  const { rt, body, inputContainer, makeNode, advanceMs } = env;

  const base1 = rt.captureTurnBaseline();
  rt.stateMonitor.markSubmissionStarted(base1);
  makeNode("USER-QUERY", { "data-query-id": "q-th1" }, "[HIGH]\nSolve state machine", body);
  const m1 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-th1" }, "", body);
  const th1 = makeNode("MODEL-THOUGHTS", {}, "", m1);
  makeNode("DIV", { class: "thoughts-header" }, "Show thinking", th1);

  const p0 = rt.pollTurnStreamState(base1);
  assert.equal(p0.thinkingActive, true);
  assert.equal(p0.pageState, "THINKING");

  advanceMs(185000);
  const p185s = rt.pollTurnStreamState(base1);
  assert.equal(p185s.thinkingActive, true);
  assert.equal(p185s.pageState, "THINKING");

  advanceMs(410000);
  const p595s = rt.pollTurnStreamState(base1);
  assert.equal(p595s.thinkingActive, true);
  assert.equal(p595s.pageState, "THINKING");

  makeNode("BUTTON", { "aria-label": "Copy response" }, "", m1);
  const pBar = rt.pollTurnStreamState(base1);
  assert.equal(pBar.thinkingActive, false);
  assert.equal(pBar.hasBottomActionBar, true);
  assert.equal(pBar.pageState, "COMPLETE");

  // Unfinished zero-output thinking without an action bar expires cleanly at >= 600,000ms
  const baseCap = rt.captureTurnBaseline();
  makeNode("USER-QUERY", { "data-query-id": "q-th-cap" }, "[HIGH]\nDead socket", body);
  const mCap = makeNode("MODEL-RESPONSE", { "data-response-id": "r-th-cap" }, "", body);
  const thCap = makeNode("MODEL-THOUGHTS", {}, "", mCap);
  makeNode("DIV", { class: "thoughts-header" }, "Show thinking", thCap);
  assert.equal(rt.pollTurnStreamState(baseCap).thinkingActive, true);
  advanceMs(600000);
  assert.equal(rt.pollTurnStreamState(baseCap).thinkingActive, false);

  const base2 = rt.captureTurnBaseline();
  rt.stateMonitor.markSubmissionStarted(base2);
  makeNode("USER-QUERY", { "data-query-id": "q-ph2" }, "[MED]\nEmit patch", body);
  const m2 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-ph2" }, "Settled Mode B output", body);
  makeNode("BUTTON", { "aria-label": "Redo response" }, "", m2);
  const phantomStop = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);

  const ph0 = rt.pollTurnStreamState(base2);
  assert.equal(ph0.stopVisible, true);
  assert.equal(ph0.hasBottomActionBar, true);
  assert.equal(ph0.pageState, "STREAMING");

  advanceMs(5900);
  const ph5s = rt.pollTurnStreamState(base2);
  assert.equal(ph5s.stopVisible, true);
  assert.equal(ph5s.pageState, "STREAMING");

  advanceMs(200);
  const ph6s = rt.pollTurnStreamState(base2);
  assert.equal(phantomStop.visible, true);
  assert.equal(ph6s.stopVisible, false);
  assert.equal(ph6s.pageState, "COMPLETE");
  assert.equal(rt.getPageState(), "IDLE");
  assert.equal(await rt.waitUntilGeminiIdle(1000), "IDLE");
});

test("test_pollTurnStreamState_refusalStubs", () => {
  const env = buildStreamSandboxDom();
  const { rt, body, makeNode } = env;

  const stub1 = "I'm having a hard time fulfilling your request right now.";
  const stub2 = "Can I help you with something else?";
  assert.equal(rt.isInlineErrorResponse(stub1, false), true);
  assert.equal(rt.isInlineErrorResponse(stub2, false), true);
  assert.equal(rt.isInlineErrorResponse(stub1, true), false);

  const base1 = rt.captureTurnBaseline();
  makeNode("USER-QUERY", { "data-query-id": "q-ref1" }, "Emit patch", body);
  const m1 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-ref1" }, stub1, body);
  makeNode("BUTTON", { "aria-label": "Copy response" }, "", m1);
  const p1 = rt.pollTurnStreamState(base1);
  assert.equal(p1.refusalStubDetected, true);
  assert.equal(p1.inlineErrorDetected, true);
  assert.equal(p1.streamErrorDetected, true);
  assert.equal(p1.pageState, "ERROR_STREAM");

  const base2 = rt.captureTurnBaseline();
  makeNode("USER-QUERY", { "data-query-id": "q-ref2" }, "Emit patch 2", body);
  const m2 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-ref2" }, stub2, body);
  makeNode("BUTTON", { "aria-label": "Copy response" }, "", m2);
  const p2 = rt.pollTurnStreamState(base2);
  assert.equal(p2.refusalStubDetected, true);
  assert.equal(p2.pageState, "ERROR_STREAM");

  const base3 = rt.captureTurnBaseline();
  makeNode("USER-QUERY", { "data-query-id": "q-ref3" }, "Test refusal regex", body);
  const m3 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-ref3" }, "Regex check:", body);
  const pre = makeNode("PRE", {}, "", m3);
  makeNode("CODE", {}, "const s = 'having a hard time fulfilling your request; can i help you with something else';", pre);
  makeNode("BUTTON", { "aria-label": "Copy response" }, "", m3);
  const p3 = rt.pollTurnStreamState(base3);
  assert.equal(p3.refusalStubDetected, false);
  assert.equal(p3.inlineErrorDetected, false);
  assert.equal(p3.streamErrorDetected, false);
  assert.equal(p3.pageState, "COMPLETE");
});

test("test_pollTurnStreamState_stuckStop", () => {
  const env = buildStreamSandboxDom();
  const { rt, body, inputContainer, makeNode, advanceMs } = env;
  vm.runInNewContext("(" + FlightEventRingBuffer.getMainWorldBootstrap().toString() + ")()", {
    window: { __WMC_GEMINI_RUNTIME__: rt },
  });

  const base1 = rt.captureTurnBaseline();
  rt.stateMonitor.markSubmissionStarted(base1);
  makeNode("USER-QUERY", { "data-query-id": "q-ss1" }, "[HIGH]\nEmit patch", body);
  const bigComplete = "Applied patch cleanly.\n" + "x".repeat(220) + "\n[/PATCH:a.js]\nContext Telemetry: Turn: 3";
  const m1 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-ss1" }, bigComplete, body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);

  const p0 = rt.pollTurnStreamState(base1);
  assert.equal(p0.pageState, "STREAMING");
  assert.equal(p0.stuckStopPassiveDetected, false);
  assert.equal(stopBtn.clicks || 0, 0);

  // Character growth resets the 45s zero-velocity timer
  advanceMs(30000);
  m1.textContent = bigComplete + "!";
  const pGrow = rt.pollTurnStreamState(base1);
  assert.equal(pGrow.stuckStopPassiveDetected, false);
  assert.equal(pGrow.pageState, "STREAMING");

  advanceMs(44000);
  const p44 = rt.pollTurnStreamState(base1);
  assert.equal(p44.stuckStopPassiveDetected, false);
  assert.equal(p44.pageState, "STREAMING");

  advanceMs(1500);
  const p45 = rt.pollTurnStreamState(base1);
  assert.equal(p45.stuckStopPassiveDetected, true);
  assert.equal(p45.stuckStopRecoveryAction, "passive_complete");
  assert.equal(p45.stopVisible, false);
  assert.equal(p45.pageState, "COMPLETE");
  assert.equal(stopBtn.clicks || 0, 0);
  assert.equal(rt.getFlightEvents().filter((e) => e.kind === "programmatic_stop_click").length, 0);
  assert.equal(rt.getFlightEvents().filter((e) => e.kind === "passive_stuck_stop_recovery").length, 1);
  assert.equal(rt.getPageState(), "IDLE");

  // Short output (< 200 chars) stays STREAMING even after 60s
  const baseShort = rt.captureTurnBaseline();
  makeNode("USER-QUERY", { "data-query-id": "q-ss-short" }, "Short", body);
  makeNode("MODEL-RESPONSE", { "data-response-id": "r-ss-short" }, "Brief partial output", body);
  rt.pollTurnStreamState(baseShort);
  advanceMs(60000);
  const pShort = rt.pollTurnStreamState(baseShort);
  assert.equal(pShort.stuckStopPassiveDetected, false);
  assert.equal(pShort.pageState, "STREAMING");
  assert.equal(stopBtn.clicks || 0, 0);
});

test("test_recoverStuckStopPassively", async () => {
  const env = buildStreamSandboxDom();
  const { rt, body, inputContainer, makeNode, advanceMs } = env;

  const base = rt.captureTurnBaseline();
  rt.stateMonitor.markSubmissionStarted(base);
  makeNode("USER-QUERY", { "data-query-id": "q-ss2" }, "[HIGH]\nGenerate code", body);
  const truncated = "Streaming partial output:\n" + "```js\n" + "const line = 1;\n".repeat(20);
  makeNode("MODEL-RESPONSE", { "data-response-id": "r-ss2" }, truncated, body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);

  rt.pollTurnStreamState(base);
  advanceMs(46000);

  let reloadCalls = 0;
  const dryRes = await rt.recoverStuckStopPassively({ allowReload: false, reloadFn: () => { reloadCalls += 1; } });
  assert.equal(dryRes.recovered, true);
  assert.equal(dryRes.stopClicked, false);
  assert.equal(dryRes.action, "passive_reload_suggested");
  assert.equal(dryRes.reloadSuggested, true);
  assert.equal(dryRes.reloaded, false);
  assert.equal(reloadCalls, 0);
  assert.equal(stopBtn.clicks || 0, 0);

  const relRes = await rt.recoverStuckStopPassively({ allowReload: true, reloadFn: () => { reloadCalls += 1; } });
  assert.equal(relRes.recovered, true);
  assert.equal(relRes.stopClicked, false);
  assert.equal(relRes.reloaded, true);
  assert.equal(reloadCalls, 1);
  assert.equal(stopBtn.clicks || 0, 0);
  assert.equal(rt.getFlightEvents().filter((e) => e.kind === "programmatic_stop_click").length, 0);
});

test("test_pollTurnStreamState_stuckStop", () => {
  const env = buildStreamSandboxDom();
  const { rt, body, inputContainer, makeNode, advanceMs } = env;
  vm.runInNewContext("(" + FlightEventRingBuffer.getMainWorldBootstrap().toString() + ")()", {
    window: { __WMC_GEMINI_RUNTIME__: rt },
  });

  const base1 = rt.captureTurnBaseline();
  rt.stateMonitor.markSubmissionStarted(base1);
  makeNode("USER-QUERY", { "data-query-id": "q-ss1" }, "[HIGH]\nEmit patch", body);
  const bigComplete = "Applied patch cleanly.\n" + "x".repeat(220) + "\n[/PATCH:a.js]\nContext Telemetry: Turn: 3";
  const m1 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-ss1" }, bigComplete, body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);

  const p0 = rt.pollTurnStreamState(base1);
  assert.equal(p0.pageState, "STREAMING");
  assert.equal(p0.stuckStopPassiveDetected, false);
  assert.equal(stopBtn.clicks || 0, 0);

  // Character growth resets the 45s zero-velocity timer
  advanceMs(30000);
  m1.textContent = bigComplete + "!";
  const pGrow = rt.pollTurnStreamState(base1);
  assert.equal(pGrow.stuckStopPassiveDetected, false);
  assert.equal(pGrow.pageState, "STREAMING");

  advanceMs(44000);
  assert.equal(rt.pollTurnStreamState(base1).stuckStopPassiveDetected, false);

  advanceMs(1500);
  const p45 = rt.pollTurnStreamState(base1);
  assert.equal(p45.stuckStopPassiveDetected, true);
  assert.equal(p45.stuckStopRecoveryAction, "passive_complete");
  assert.equal(p45.stopVisible, false);
  assert.equal(p45.pageState, "COMPLETE");
  assert.equal(stopBtn.clicks || 0, 0);
  assert.equal(rt.getFlightEvents().filter((e) => e.kind === "programmatic_stop_click").length, 0);
  assert.equal(rt.getFlightEvents().filter((e) => e.kind === "passive_stuck_stop_recovery").length, 1);
  assert.equal(rt.getPageState(), "IDLE");

  // Short output (< 200 chars) stays STREAMING even after 60s
  const baseShort = rt.captureTurnBaseline();
  makeNode("USER-QUERY", { "data-query-id": "q-ss-short" }, "Short", body);
  makeNode("MODEL-RESPONSE", { "data-response-id": "r-ss-short" }, "Brief partial output", body);
  rt.pollTurnStreamState(baseShort);
  advanceMs(60000);
  const pShort = rt.pollTurnStreamState(baseShort);
  assert.equal(pShort.stuckStopPassiveDetected, false);
  assert.equal(pShort.pageState, "STREAMING");
  assert.equal(stopBtn.clicks || 0, 0);
});

test("test_recoverStuckStopPassively", async () => {
  const env = buildStreamSandboxDom();
  const { rt, body, inputContainer, makeNode, advanceMs } = env;

  const base = rt.captureTurnBaseline();
  rt.stateMonitor.markSubmissionStarted(base);
  makeNode("USER-QUERY", { "data-query-id": "q-ss2" }, "[HIGH]\nGenerate code", body);
  const truncated = "Streaming partial output:\n" + "\x60\x60\x60js\n" + "const line = 1;\n".repeat(20);
  makeNode("MODEL-RESPONSE", { "data-response-id": "r-ss2" }, truncated, body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);

  rt.pollTurnStreamState(base);
  advanceMs(46000);

  let reloadCalls = 0;
  const dryRes = await rt.recoverStuckStopPassively({ allowReload: false, reloadFn: () => { reloadCalls += 1; } });
  assert.equal(dryRes.recovered, true);
  assert.equal(dryRes.stopClicked, false);
  assert.equal(dryRes.action, "passive_reload_suggested");
  assert.equal(dryRes.reloadSuggested, true);
  assert.equal(dryRes.reloaded, false);
  assert.equal(reloadCalls, 0);
  assert.equal(stopBtn.clicks || 0, 0);

  const relRes = await rt.recoverStuckStopPassively({ allowReload: true, reloadFn: () => { reloadCalls += 1; } });
  assert.equal(relRes.recovered, true);
  assert.equal(relRes.stopClicked, false);
  assert.equal(relRes.reloaded, true);
  assert.equal(reloadCalls, 1);
  assert.equal(stopBtn.clicks || 0, 0);
  assert.equal(rt.getFlightEvents().filter((e) => e.kind === "programmatic_stop_click").length, 0);
});

test("test_pollTurnStreamState_stuckStop", () => {
  const env = buildStreamSandboxDom();
  const { rt, body, inputContainer, makeNode, advanceMs } = env;
  vm.runInNewContext("(" + FlightEventRingBuffer.getMainWorldBootstrap().toString() + ")()", {
    window: { __WMC_GEMINI_RUNTIME__: rt },
  });

  const base1 = rt.captureTurnBaseline();
  rt.stateMonitor.markSubmissionStarted(base1);
  makeNode("USER-QUERY", { "data-query-id": "q-ss1" }, "[HIGH]\nEmit patch", body);
  const bigComplete = "Applied patch cleanly.\n" + "x".repeat(220) + "\n[/PATCH:a.js]\nContext Telemetry: Turn: 3";
  const m1 = makeNode("MODEL-RESPONSE", { "data-response-id": "r-ss1" }, bigComplete, body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);

  const p0 = rt.pollTurnStreamState(base1);
  assert.equal(p0.pageState, "STREAMING");
  assert.equal(p0.stuckStopPassiveDetected, false);
  assert.equal(stopBtn.clicks || 0, 0);

  // Character growth resets the 45s zero-velocity timer
  advanceMs(30000);
  m1.textContent = bigComplete + "!";
  const pGrow = rt.pollTurnStreamState(base1);
  assert.equal(pGrow.stuckStopPassiveDetected, false);
  assert.equal(pGrow.pageState, "STREAMING");

  advanceMs(44000);
  const p44 = rt.pollTurnStreamState(base1);
  assert.equal(p44.stuckStopPassiveDetected, false);
  assert.equal(p44.pageState, "STREAMING");

  advanceMs(1500);
  const p45 = rt.pollTurnStreamState(base1);
  assert.equal(p45.stuckStopPassiveDetected, true);
  assert.equal(p45.stuckStopRecoveryAction, "passive_complete");
  assert.equal(p45.stopVisible, false);
  assert.equal(p45.pageState, "COMPLETE");
  assert.equal(stopBtn.clicks || 0, 0);
  assert.equal(rt.getFlightEvents().filter((e) => e.kind === "programmatic_stop_click").length, 0);
  assert.equal(rt.getFlightEvents().filter((e) => e.kind === "passive_stuck_stop_recovery").length, 1);
  assert.equal(rt.getPageState(), "IDLE");

  // Short output (< 200 chars) stays STREAMING even after 60s
  const baseShort = rt.captureTurnBaseline();
  makeNode("USER-QUERY", { "data-query-id": "q-ss-short" }, "Short", body);
  makeNode("MODEL-RESPONSE", { "data-response-id": "r-ss-short" }, "Brief partial output", body);
  rt.pollTurnStreamState(baseShort);
  advanceMs(60000);
  const pShort = rt.pollTurnStreamState(baseShort);
  assert.equal(pShort.stuckStopPassiveDetected, false);
  assert.equal(pShort.pageState, "STREAMING");
  assert.equal(stopBtn.clicks || 0, 0);
});

test("test_recoverStuckStopPassively", async () => {
  const env = buildStreamSandboxDom();
  const { rt, body, inputContainer, makeNode, advanceMs } = env;

  const base = rt.captureTurnBaseline();
  rt.stateMonitor.markSubmissionStarted(base);
  makeNode("USER-QUERY", { "data-query-id": "q-ss2" }, "[HIGH]\nGenerate code", body);
  const truncated = "Streaming partial output:\n" + "```js\n" + "const line = 1;\n".repeat(20);
  makeNode("MODEL-RESPONSE", { "data-response-id": "r-ss2" }, truncated, body);
  const stopBtn = makeNode("BUTTON", { "data-test-id": "stop-button", "aria-label": "Stop response" }, "", inputContainer);

  rt.pollTurnStreamState(base);
  advanceMs(46000);

  let reloadCalls = 0;
  const dryRes = await rt.recoverStuckStopPassively({ allowReload: false, reloadFn: () => { reloadCalls += 1; } });
  assert.equal(dryRes.recovered, true);
  assert.equal(dryRes.stopClicked, false);
  assert.equal(dryRes.action, "passive_reload_suggested");
  assert.equal(dryRes.reloadSuggested, true);
  assert.equal(dryRes.reloaded, false);
  assert.equal(reloadCalls, 0);
  assert.equal(stopBtn.clicks || 0, 0);

  const relRes = await rt.recoverStuckStopPassively({ allowReload: true, reloadFn: () => { reloadCalls += 1; } });
  assert.equal(relRes.recovered, true);
  assert.equal(relRes.stopClicked, false);
  assert.equal(relRes.reloaded, true);
  assert.equal(reloadCalls, 1);
  assert.equal(stopBtn.clicks || 0, 0);
  assert.equal(rt.getFlightEvents().filter((e) => e.kind === "programmatic_stop_click").length, 0);
});
