import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { GeminiMainWorldKernel } from "../../../../../lib/javascript/mxy/core/chromex/GeminiMainWorldKernel.js";
import { GeminiModalAndPickerRuntime } from "../../../../../lib/javascript/mxy/core/chromex/GeminiModalAndPickerRuntime.js";
import { GeminiComposerUploader } from "../../../../../lib/javascript/mxy/core/chromex/GeminiComposerUploader.js";

const NATIVE_FN_STR = Function.prototype.toString;

function buildUploaderDom({
  includeDropzone = true, preMountFileInput = false, uploadButtonDisabled = false,
  acceptPaste = false, acceptDropOn = null, acceptFileInput = true, mountInputViaMenu = false,
  clearEditorOnDrop = false, chipTag = "DIV", chipClass = "file-preview-chip",
  chipViaAriaOnly = false, spinnerTicksBeforeChip = 0,
} = {}) {
  let fakeNow = 10000, spinnerTicksRemaining = spinnerTicksBeforeChip, pendingChipFiles = null;
  const eventLog = [], allNodes = [];

  class FakeEvent {
    constructor(type, init = {}) {
      this.type = type; this.bubbles = Boolean(init.bubbles);
      this.cancelable = Boolean(init.cancelable); this.composed = Boolean(init.composed);
      this.defaultPrevented = false;
    }
    preventDefault() { if (this.cancelable) this.defaultPrevented = true; }
  }
  class FakeDragEvent extends FakeEvent {
    constructor(type, init = {}) { super(type, init); this.dataTransfer = init.dataTransfer || null; }
  }
  class FakeClipboardEvent extends FakeEvent {
    constructor(type, init = {}) { super(type, init); this.clipboardData = init.clipboardData || null; }
  }
  class FakeKeyboardEvent extends FakeEvent {
    constructor(type, init = {}) {
      super(type, init); this.key = init.key || ""; this.code = init.code || ""; this.keyCode = init.keyCode || 0;
    }
  }
  class FakeInputEvent extends FakeEvent {
    constructor(type, init = {}) {
      super(type, init); this.inputType = init.inputType || ""; this.data = init.data ?? null;
    }
  }

  const makeEl = (tagName, attrs = {}, extra = {}) => {
    const el = {
      nodeType: 1, tagName: String(tagName || "DIV").toUpperCase(),
      id: attrs.id || "", type: attrs.type || "",
      hidden: Boolean(extra.hidden), disabled: Boolean(extra.disabled), visible: extra.visible !== false,
      textContent: extra.textContent || "", innerText: extra.textContent || "",
      parentElement: extra.parent || null, children: [], files: null, attrs: { ...attrs },
      classList: { remove() {} },
      hasAttribute(k) {
        if (k === "disabled") return Boolean(this.disabled || Object.prototype.hasOwnProperty.call(this.attrs, "disabled"));
        return Object.prototype.hasOwnProperty.call(this.attrs, k);
      },
      getAttribute(k) {
        if (k === "disabled" && this.disabled) return "";
        return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null;
      },
      setAttribute(k, v) { this.attrs[k] = String(v); if (k === "type") this.type = String(v); },
      removeAttribute(k) { delete this.attrs[k]; },
      remove() {
        if (this.parentElement) {
          this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
          const idx = allNodes.indexOf(this);
          if (idx >= 0) allNodes.splice(idx, 1);
          this.parentElement = null;
        }
      },
      cloneNode() {
        return {
          tagName: this.tagName, textContent: this.textContent, innerText: this.innerText,
          attrs: { ...this.attrs }, getAttribute: (k) => this.getAttribute(k),
          querySelectorAll: () => [], remove: () => {},
        };
      },
      getBoundingClientRect() {
        return this.hidden || !this.visible
          ? { left: 0, top: 0, width: 0, height: 0 }
          : { left: 16, top: 20, width: 480, height: 56 };
      },
      closest(sel) {
        const parts = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean);
        for (let cur = this; cur; cur = cur.parentElement) {
          if (parts.some((p) => matchesPart(cur, p))) return cur;
        }
        return null;
      },
      contains(other) {
        for (let cur = other; cur; cur = cur.parentElement) if (cur === this) return true;
        return false;
      },
      focus() { eventLog.push({ op: "focus", target: extra.roleName || this.tagName }); },
      click() {
        eventLog.push({ op: "click", target: extra.roleName || this.tagName });
        if (typeof extra.onClick === "function") extra.onClick(this);
      },
      dispatchEvent(ev) {
        eventLog.push({ op: ev.type, target: extra.roleName || this.tagName, key: ev.key || "" });
        if (typeof extra.onEvent === "function") extra.onEvent(ev, this);
        return !ev.defaultPrevented;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const parts = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean);
        return allNodes.filter((n) => n !== this && this.contains(n) && parts.some((p) => matchesPart(n, p)));
      },
    };
    Object.defineProperty(el, "innerHTML", {
      get() { return ""; },
      set() { throw new Error("FORBIDDEN_INNER_HTML_MUTATION"); },
    });
    if (extra.parent) extra.parent.children.push(el);
    allNodes.push(el);
    return el;
  };

  const matchesPart = (el, rawPart) => {
    const part = rawPart.trim();
    if (!part) return false;
    if (part === "*") return true;
    const tagLow = el.tagName.toLowerCase();
    const cls = String(el.attrs.class || ""), aria = String(el.attrs["aria-label"] || "");
    const role = String(el.attrs.role || ""), dtid = String(el.attrs["data-test-id"] || "");
    if (part === "#wmc-gemx-root") return el.id === "wmc-gemx-root";
    if (part === "[data-gemx-injected]") return el.hasAttribute("data-gemx-injected");
    if (part === ".cdk-overlay-container") return cls.includes("cdk-overlay-container");
    if (part === "[xapfileselectordropzone]") return el.hasAttribute("xapfileselectordropzone");
    if (["file-drop-zone", "uploader", "xap-file-uploader", "rich-textarea", "input-container", "chat-input", "audio-preview", "media-preview", "xap-audio-preview", "mat-progress-spinner"].includes(tagLow) && part === tagLow) return true;
    if (part === ".input-area") return cls.split(/\s+/).includes("input-area");
    if (part === ".ql-editor" || part.includes("div.ql-editor")) return cls.split(/\s+/).includes("ql-editor");
    if (part === "input[type='file']" || part === 'input[type="file"]') return tagLow === "input" && String(el.type || el.attrs.type || "").toLowerCase() === "file";
    if (part.includes('[aria-label*="upload" i]')) return /upload/i.test(aria) && (!part.startsWith("button") || tagLow === "button");
    if (part.includes('[aria-label*="add file" i]')) return /add file/i.test(aria) && (tagLow === "button" || role === "button");
    if (part.includes(".upload-card-button")) return cls.split(/\s+/).includes("upload-card-button");
    if (part === ".file-preview-chip" || part === "[class*='file-preview' i]") return cls.includes("file-preview-chip");
    if (part === ".audio-chip" || part === "[class*='audio-chip' i]") return cls.includes("audio-chip");
    if (part === "[data-test-id*='audio-preview' i]") return /audio-preview/i.test(dtid);
    if (part === "[aria-label]") return el.hasAttribute("aria-label");
    if (part === "[data-file-name]") return el.hasAttribute("data-file-name");
    if (part === "[title]") return el.hasAttribute("title");
    if (part.includes('aria-label*="remove" i') && tagLow === "button") return /remove/i.test(aria);
    if (part === '.cdk-overlay-container [role="menu"]') return role === "menu" && Boolean(el.closest(".cdk-overlay-container"));
    if (part === '.cdk-overlay-container [role="menuitem"]' || part === '[role="menu"] [role="menuitem"]') return role === "menuitem";
    if (part === "button.send-button") return tagLow === "button" && cls.includes("send-button");
    return false;
  };

  const body = makeEl("BODY", {}, { roleName: "body" });
  const overlayContainer = makeEl("DIV", { class: "cdk-overlay-container" }, { parent: body, roleName: "cdk-overlay" });
  const uploaderShell = makeEl("UPLOADER", {}, { parent: body, roleName: "uploader-shell" });
  makeEl("XAP-FILE-UPLOADER", {}, { parent: uploaderShell });
  makeEl("MAT-ICON", { fonticon: "add" }, { parent: uploaderShell });

  let spinnerEl = null;
  const renderChipsNow = (files, viaLabel) => {
    eventLog.push({ op: "accepted_files", via: viaLabel, names: files.map((f) => f.name), types: files.map((f) => f.type) });
    for (const f of files) {
      const attrs = chipViaAriaOnly ? { class: chipClass } : { class: chipClass, "data-file-name": f.name };
      const chip = makeEl(chipTag, attrs, { parent: inputContainer, textContent: chipViaAriaOnly ? "" : f.name, roleName: "chip:" + f.name });
      if (chipViaAriaOnly) makeEl("SPAN", { "aria-label": f.name }, { parent: chip, textContent: "Audio" });
      makeEl("BUTTON", { "aria-label": "Remove audio " + f.name }, {
        parent: chip, textContent: "Remove", roleName: "remove:" + f.name, onClick: () => chip.remove(),
      });
    }
  };

  const acceptFilesFromDt = (dt, viaLabel) => {
    const files = Array.from(dt?.files || []);
    if (spinnerTicksRemaining > 0) {
      pendingChipFiles = { files, viaLabel };
      if (!spinnerEl) spinnerEl = makeEl("MAT-PROGRESS-SPINNER", {}, { parent: inputContainer, roleName: "upload-spinner" });
      eventLog.push({ op: "spinner_started", via: viaLabel, count: files.length });
      return;
    }
    renderChipsNow(files, viaLabel);
  };

  const dropzone = includeDropzone
    ? makeEl("DIV", { xapfileselectordropzone: "" }, {
        parent: body, roleName: "xapfileselectordropzone",
        onEvent(ev) {
          if (ev.type === "drop") {
            if (clearEditorOnDrop) { editor.textContent = ""; editor.innerText = ""; }
            if (acceptDropOn === "xapfileselectordropzone") { ev.preventDefault(); acceptFilesFromDt(ev.dataTransfer, "drop:xapfileselectordropzone"); }
          }
        },
      })
    : null;
  const fileDropZone = dropzone ? makeEl("FILE-DROP-ZONE", {}, { parent: dropzone, roleName: "file-drop-zone" }) : null;
  const inputContainer = makeEl("INPUT-CONTAINER", {}, { parent: fileDropZone || body, roleName: "input-container" });
  const inputArea = makeEl("DIV", { class: "input-area" }, { parent: inputContainer, roleName: "input-area" });
  const richTextarea = makeEl("RICH-TEXTAREA", {}, { parent: inputArea, roleName: "rich-textarea" });
  const editor = makeEl("DIV", { class: "ql-editor", contenteditable: "true" }, {
    parent: richTextarea, roleName: "editor",
    onEvent(ev) {
      if (ev.type === "paste" && ev.clipboardData?.getData) {
        const txt = ev.clipboardData.getData("text/plain");
        if (txt) { editor.textContent = txt; editor.innerText = txt; return; }
      }
      if (ev.type === "paste" && acceptPaste) { ev.preventDefault(); acceptFilesFromDt(ev.clipboardData, "paste:editor"); }
    },
  });

  const quillState = { text: "" };
  editor.__quill = {
    getText: () => quillState.text,
    getLength: () => quillState.text.length,
    setText(val) { quillState.text = String(val || ""); editor.textContent = quillState.text; editor.innerText = quillState.text; },
    deleteText(idx, len) { quillState.text = quillState.text.slice(0, idx) + quillState.text.slice(idx + len); editor.textContent = quillState.text; editor.innerText = quillState.text; },
    insertText(idx, val) { quillState.text = quillState.text.slice(0, idx) + val + quillState.text.slice(idx); editor.textContent = quillState.text; editor.innerText = quillState.text; },
    update() {}, focus() {},
  };

  const spawnFileInput = (parentNode) =>
    makeEl("INPUT", { type: "file" }, {
      parent: parentNode, roleName: "file-input",
      onEvent(ev, self) {
        if (ev.type === "change" && acceptFileInput && self.files?.length) acceptFilesFromDt({ files: self.files }, "input:file");
      },
    });

  if (preMountFileInput) spawnFileInput(inputContainer);
  makeEl("BUTTON", { class: "upload-card-button", "aria-label": "Open upload file menu" }, {
    parent: inputContainer, disabled: uploadButtonDisabled, roleName: "upload-btn",
    onClick() {
      if (mountInputViaMenu) {
        const menu = makeEl("DIV", { role: "menu" }, { parent: overlayContainer, roleName: "upload-menu" });
        makeEl("BUTTON", { role: "menuitem" }, {
          parent: menu, textContent: "Upload files", roleName: "menu-upload-files",
          onClick() { spawnFileInput(body); },
        });
      } else spawnFileInput(body);
    },
  });

  const sendBtn = makeEl("BUTTON", { class: "send-button", "aria-label": "Send message" }, { parent: inputContainer, roleName: "send-btn" });
  const doc = {
    hidden: false, body, activeElement: editor,
    documentElement: makeEl("HTML", {}, { roleName: "html" }),
    querySelector(sel) { return body.querySelector(sel); },
    querySelectorAll(sel) { return body.querySelectorAll(sel); },
    dispatchEvent() { return true; },
  };

  class FakeDataTransfer {
    constructor() { this.files = []; this._data = new Map(); this.items = { add: (f) => this.files.push(f) }; }
    setData(k, v) { this._data.set(k, String(v)); }
    getData(k) { return this._data.get(k) || ""; }
  }
  class FakeFile {
    constructor(parts, name, opts = {}) {
      this.parts = parts; this.name = name; this.type = opts.type || "";
      this.size = parts.reduce((acc, p) => acc + (p.byteLength ?? String(p).length), 0);
    }
  }

  const advanceTime = (ms) => {
    fakeNow += Math.max(1, Number(ms) || 1);
    if (spinnerTicksRemaining > 0 && --spinnerTicksRemaining === 0 && spinnerEl) {
      spinnerEl.remove(); spinnerEl = null;
      if (pendingChipFiles) { const { files, viaLabel } = pendingChipFiles; pendingChipFiles = null; renderChipsNow(files, viaLabel); }
    }
  };

  const win = {
    document: doc, DataTransfer: FakeDataTransfer, File: FakeFile,
    Event: FakeEvent, DragEvent: FakeDragEvent, ClipboardEvent: FakeClipboardEvent,
    KeyboardEvent: FakeKeyboardEvent, InputEvent: FakeInputEvent,
    atob: (s) => Buffer.from(s, "base64").toString("binary"),
    getComputedStyle: (el) => ({ display: el.hidden || !el.visible ? "none" : "block", visibility: "visible", opacity: "1" }),
    setTimeout: (fn, ms) => { advanceTime(ms); fn(); return 1; },
    clearTimeout: () => {}, focus: () => {},
  };

  const sandbox = {
    document: doc, window: win, DataTransfer: FakeDataTransfer, File: FakeFile,
    Event: FakeEvent, DragEvent: FakeDragEvent, ClipboardEvent: FakeClipboardEvent,
    KeyboardEvent: FakeKeyboardEvent, InputEvent: FakeInputEvent, Uint8Array, atob: win.atob,
  };
  vm.runInNewContext("(" + GeminiMainWorldKernel.getMainWorldBootstrap().toString() + ")()", sandbox);
  vm.runInNewContext("(" + GeminiModalAndPickerRuntime.getMainWorldBootstrap().toString() + ")()", sandbox);
  vm.runInNewContext("(" + GeminiComposerUploader.getMainWorldBootstrap().toString() + ")()", sandbox);

  const rt = win.__WMC_GEMINI_RUNTIME__;
  rt.stateMonitor.nowFn = () => fakeNow;
  rt.waitUntilGeminiIdle = async () => "IDLE";
  rt.getPageState = () => (rt.isFileUploadInProgress() ? "UPLOADING" : "IDLE");
  rt.captureTurnBaseline = () => ({ userCount: 0, modelCount: 0 });
  rt.pollTurnStreamState = () => ({ hasNewUserTurn: true, stopVisible: true, pageState: "STREAMING" });
  const mountChip = (name, type = "text/plain") => renderChipsNow([{ name, type }], "manual:fixture");
  return { rt, doc, editor, sendBtn, eventLog, makeEl, inputContainer, mountChip, getNow: () => fakeNow };
}

/** Installs a Quill-like paste list converter on buildUploaderDom fixtures for bullet-staging tests. */
function installQuillBulletPasteSimulator(env, { failPasteOnce = false } = {}) {
  env.editor.__quill = null;
  let pasteCount = 0, execInsertCount = 0;
  const makeBlockNode = (tagName, text, cls = "") => ({
    nodeType: 1, tagName: tagName.toUpperCase(), className: cls, attrs: cls ? { class: cls } : {},
    parentElement: null, children: [], textContent: text, innerText: text,
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    remove() {
      if (this.parentElement) {
        this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
        this.parentElement = null;
      }
    },
    contains(other) { for (let cur = other; cur; cur = cur.parentElement) if (cur === this) return true; return false; },
    querySelectorAll() { return []; },
  });

  const renderAsQuillDom = (rawText) => {
    const pNodes = [], listWrap = makeBlockNode("OL", ""), plainOut = [];
    for (const ln of String(rawText || "").split("\n")) {
      const m = ln.match(/^\s*(?:[-*+]|\d+[.)])\s+(.*)$/);
      if (m) {
        const li = makeBlockNode("LI", m[1]), ui = makeBlockNode("SPAN", "\u200b", "ql-ui");
        ui.parentElement = li; li.children.push(ui); li.parentElement = listWrap;
        listWrap.children.push(li); plainOut.push(m[1]);
      } else {
        const p = makeBlockNode("P", ln);
        p.parentElement = env.editor; pNodes.push(p); plainOut.push(ln);
      }
    }
    env.editor.children = [...pNodes];
    if (listWrap.children.length > 0) { listWrap.parentElement = env.editor; env.editor.children.push(listWrap); }
    env.editor.textContent = env.editor.innerText = plainOut.join("\n");
  };

  env.editor.querySelectorAll = (sel) => {
    if (!String(sel).includes("li")) return [];
    const found = [], walk = (n) => { for (const c of n.children || []) { if (c.tagName === "LI") found.push(c); walk(c); } };
    walk(env.editor); return found;
  };
  env.editor.querySelector = (sel) => env.editor.querySelectorAll(sel)[0] || null;

  const origDispatch = env.editor.dispatchEvent.bind(env.editor);
  env.editor.dispatchEvent = (ev) => {
    if (ev.type === "paste" && ev.clipboardData?.getData) {
      pasteCount += 1;
      const txt = ev.clipboardData.getData("text/plain");
      if (failPasteOnce && pasteCount === 1) { env.editor.textContent = env.editor.innerText = "[HIGH]\nPartial Copy 1 remnant"; return true; }
      renderAsQuillDom((env.editor.textContent ? env.editor.textContent + "\n" : "") + txt); return true;
    }
    return origDispatch(ev);
  };

  env.doc.execCommand = (cmd, _ui, val) => {
    if (cmd === "delete") { env.editor.children = []; env.editor.textContent = env.editor.innerText = ""; }
    else if (cmd === "insertText") { execInsertCount += 1; env.editor.textContent = env.editor.innerText = (env.editor.textContent || "") + String(val || ""); }
    return true;
  };
  return { getPasteCount: () => pasteCount, getExecInsertCount: () => execInsertCount };
}

test("test_populatePromptEditor_quillBulletsOnce", async () => {
  const env = buildUploaderDom();
  const sim = installQuillBulletPasteSimulator(env);

  const bulletPrompt = [
    "\ufeff[HIGH]",
    "",
    "- \u200bAudit BackgroundComposerRelay single-claim idempotency",
    "  - Verify nested sub-bullet indentation cleanly",
    "1. Confirm zero duplicate gear headers in composer",
  ].join("\n");

  const res = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: bulletPrompt,
    shouldSend: false,
  });
  assert.equal(res.ok, true);
  assert.equal(res.staged, true);
  assert.equal(sim.getPasteCount(), 1);
  assert.equal(sim.getExecInsertCount(), 0);
  assert.equal((env.editor.textContent.match(/\[HIGH\]/g) || []).length, 1);
  assert.equal(/[\u200b\ufeff]/.test(env.editor.textContent), false);
  assert.equal(env.editor.querySelectorAll("li").length, 3);
});

test("test_populatePromptEditor_atomicRestage", async () => {
  const env = buildUploaderDom();
  installQuillBulletPasteSimulator(env);

  const firstPrompt = "[HIGH]\n- First staged bullet\n- Second staged bullet";
  const secondPrompt = "[HIGH]\n- Replaced third bullet only";

  await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: firstPrompt,
    shouldSend: false,
  });
  assert.equal(env.editor.querySelectorAll("li").length, 2);

  const guardedRestage = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: secondPrompt,
    expectedExistingPrompt: firstPrompt,
    replaceDraft: true,
    requireEmptyOrExpectedDraft: true,
    shouldSend: false,
  });
  assert.equal(guardedRestage.ok, true);
  assert.equal(env.editor.querySelectorAll("li").length, 1);
  assert.equal((env.editor.textContent.match(/\[HIGH\]/g) || []).length, 1);
  assert.equal(env.editor.textContent.includes("First staged bullet"), false);
  assert.match(env.editor.textContent, /Replaced third bullet only/);

  const fallbackEnv = buildUploaderDom();
  const fallbackSim = installQuillBulletPasteSimulator(fallbackEnv, { failPasteOnce: true });
  const fbRes = await fallbackEnv.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\n- Clean fallback bullet after failed paste",
    shouldSend: false,
  });
  assert.equal(fbRes.ok, true);
  assert.equal(fallbackSim.getExecInsertCount(), 1);
  assert.equal((fallbackEnv.editor.textContent.match(/\[HIGH\]/g) || []).length, 1);
  assert.equal(fallbackEnv.editor.textContent.includes("Partial Copy 1 remnant"), false);
});

test("test_getMainWorldBootstraps_stageBounds", () => {
  const stages = GeminiComposerUploader.getMainWorldBootstraps();
  assert.equal(stages.length, 11);
  const violations = [];
  for (const fn of stages) {
    const raw = NATIVE_FN_STR.call(fn).replace(/\r\n/g, "\n");
    const lines = raw.split("\n");
    const maxCols = Math.max(...lines.map((ln) => ln.length));
    if (lines.length > 85) violations.push(`${fn.name}: ${lines.length}L > 85L`);
    if (maxCols > 800) violations.push(`${fn.name}: ${maxCols}c > 800c`);
  }
  assert.deepEqual(violations, []);
  const isolatedRt = {};
  const isolatedSandbox = { targetRt: isolatedRt, Uint8Array };
  vm.runInNewContext("(" + GeminiComposerUploader.getMainWorldBootstrap().toString() + ")(targetRt)", isolatedSandbox);
  assert.equal(typeof isolatedRt.attachAndPopulateOrSendInMainWorld, "function");
  assert.equal(typeof isolatedRt.restoreLatestDraftInEditor, "function");
  assert.equal(typeof isolatedRt.clearComposerAttachmentChips, "function");
  assert.equal(typeof isolatedRt.pruneDuplicateAttachmentChips, "function");
  assert.equal(typeof isolatedRt.clearWedgedUploadChips, "function");
  assert.equal(typeof isolatedRt.dwellHumanPace, "function");
  assert.equal(isolatedRt._spinnerTimeout.DEFAULT_SPINNER_TIMEOUT_MS, 25000);
  const srcUrl = new URL("../../../../../lib/javascript/mxy/core/chromex/GeminiComposerUploader.js", import.meta.url);
  const src = fs.readFileSync(srcUrl, "utf8").replace(/\r\n/g, "\n");
  assert.equal((src.match(/\bexport\s+class\b/g) || []).length, 1);
  assert.equal(src.includes("USER_COMPOSER_DRAFT_PRESENT"), false);
});

test("GeminiComposerUploader preserves 3-tier ellipsis matching, .json/.dot wrapping, and cold-tab 3-step upload ladder", async () => {
  assert.equal(GeminiComposerUploader.toSafeUploadName("dir/graph.dot"), "graph.dot.txt");
  assert.equal(GeminiComposerUploader.toSafeUploadName("cfg.json"), "cfg.json.txt");
  assert.equal(GeminiComposerUploader.extractUploadStem("cfg.json.txt"), "cfg");

  assert.equal(
    GeminiComposerUploader.doesChipEntryMatchSpec("last_test_output_b1...", {
      safeName: "last_test_output_b1_try2.txt",
      stem: "last_test_output_b1_try2",
    }),
    false
  );
  assert.equal(
    GeminiComposerUploader.doesChipEntryMatchSpec("sprint_2d_2_common...pack.txt", {
      safeName: "sprint_2d_2_common_deep_modules_seed_pack.txt",
      stem: "sprint_2d_2_common_deep_modules_seed_pack",
    }),
    true
  );
  assert.deepEqual(
    GeminiComposerUploader.findMissingSpecsAgainstChips(
      ["audio_chunk_part01.m4a", "audio_chunk_part02.m4a"],
      ["audio_chunk_part01.m4a"]
    ).map((m) => m.safeName),
    ["audio_chunk_part02.m4a"]
  );

  const unhydrated = buildUploaderDom({ includeDropzone: false, uploadButtonDisabled: true });
  assert.equal(GeminiComposerUploader.hasUploadAffordanceInDoc(unhydrated.doc), false);

  const step2 = buildUploaderDom({ acceptPaste: false, acceptDropOn: "xapfileselectordropzone", clearEditorOnDrop: true });
  const s2Res = await step2.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nPreserve across drop",
    fileSpecs: [{ name: "pack.txt", content: "hello" }],
    shouldSend: false,
  });
  assert.equal(s2Res.ok, true);
  assert.equal(s2Res.uploadedCount, 1);
  assert.match(step2.editor.textContent, /Preserve across drop/);
  assert.ok(step2.eventLog.some((e) => e.op === "accepted_files" && e.via === "drop:xapfileselectordropzone"));

  const step3 = buildUploaderDom({ includeDropzone: false, acceptPaste: false, mountInputViaMenu: true });
  const s3Count = await step3.rt.attachOrStageFiles([{ name: "via_menu.txt", content: "abc" }], { prompt: "Keep me" });
  assert.equal(s3Count, 1);
  assert.ok(step3.eventLog.some((e) => e.op === "accepted_files" && e.via === "input:file"));

  const failAll = buildUploaderDom({ includeDropzone: false, acceptPaste: false, acceptFileInput: false });
  const failRes = await failAll.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nNever wipe failed upload prompt",
    fileSpecs: [{ name: "missing.txt", content: "x" }],
    shouldSend: false,
  });
  assert.equal(failRes.ok, false);
  assert.match(failRes.error, /ATTACHMENT_FAILED/);
  assert.match(failAll.editor.textContent, /Never wipe failed upload prompt/);
});

test("GeminiComposerUploader detects .m4a/.mp3/.wav/.pdf media chips and tolerates active multi-MB upload spinners before declaring 0/1 chips", async () => {
  const b64M4a = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]).toString("base64");

  const mediaWait = buildUploaderDom({
    preMountFileInput: true,
    chipTag: "AUDIO-PREVIEW",
    chipClass: "audio-chip",
    chipViaAriaOnly: true,
    spinnerTicksBeforeChip: 5,
  });
  const countWait = await mediaWait.rt.attachOrStageFiles(
    [{ name: "interview_chunk_01.m4a", content: b64M4a, encoding: "base64" }],
    { waitForUploadComplete: true }
  );
  assert.equal(countWait, 1);
  const acceptedEvt = mediaWait.eventLog.find((e) => e.op === "accepted_files");
  assert.deepEqual([...acceptedEvt.types], ["audio/mp4"]);
  assert.equal(mediaWait.eventLog.filter((e) => e.op === "drop").length, 0);

  const asyncSpin = buildUploaderDom({
    preMountFileInput: true,
    chipTag: "AUDIO-PREVIEW",
    chipClass: "audio-chip",
    chipViaAriaOnly: true,
    spinnerTicksBeforeChip: 50,
  });
  const asyncCount = await asyncSpin.rt.attachOrStageFiles(
    [{ name: "long_recording_part02.m4a", content: b64M4a, encoding: "base64" }],
    { waitForUploadComplete: false, spinnerGraceMs: 600 }
  );
  assert.equal(asyncCount, 1);
  assert.equal(asyncSpin.rt.isFileUploadInProgress(), true);
});

test("test_attachAndPopulateOrSend_overwritesDraft", async () => {
  const env = buildUploaderDom({ preMountFileInput: true }), dwells = [];
  assert.equal(env.rt.__sprint2e1bDraftGuard, undefined);
  env.editor.__quill.setText("Previously staged GemX prompt in composer");
  const sentRes = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nAutomated sprint step",
    fileSpecs: [{ name: "pace_pack.txt", content: "payload" }],
    requireEmptyOrExpectedDraft: true,
    shouldSend: true,
    rngFn: () => 0.5,
    onHumanDwell: (ev) => dwells.push({ phase: ev.phase, delayMs: ev.delayMs }),
  });
  assert.deepEqual([sentRes.ok, sentRes.staged, sentRes.sent, sentRes.userDraftProtected, sentRes.error], [true, true, true, undefined, undefined]);
  assert.match(env.editor.textContent, /Automated sprint step/);
  assert.deepEqual(dwells, [{ phase: "upload", delayMs: 1900 }, { phase: "send", delayMs: 1900 }]);
  dwells.length = 0;
  env.editor.__quill.setText("[HIGH]\nPrior staged prompt\n\n[WMC-KV t=2 pin=abc123]");
  const restaged = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[MED]\nFresh restaged prompt",
    fileSpecs: [{ name: "skip_pack.txt", content: "payload" }],
    requireEmptyOrExpectedDraft: true,
    shouldSend: false,
    skipHumanPace: true,
    onHumanDwell: (ev) => dwells.push({ phase: ev.phase, delayMs: ev.delayMs }),
  });
  assert.deepEqual([restaged.ok, restaged.staged, restaged.sent, restaged.userDraftProtected], [true, true, false, undefined]);
  assert.match(env.editor.textContent, /Fresh restaged prompt/);
  assert.deepEqual(dwells, []);
});

test("test_triggerCurrentPromptSend_quiescence750", async () => {
  assert.equal(GeminiComposerUploader.UPLOAD_COMMIT_QUIESCENCE_MS, 750);
  const env = buildUploaderDom({ preMountFileInput: true, spinnerTicksBeforeChip: 2 });
  const zeroChipFast = await env.rt.awaitUploadCommitQuiescence({ expectedSpecs: [] });
  assert.equal(zeroChipFast.quiescentMs, 0);

  let spinnerClearTs = null;
  let sendClickTs = null;
  const origIsSpin = env.rt.isFileUploadInProgress.bind(env.rt);
  let flickeredOnce = false;
  env.rt.isFileUploadInProgress = () => {
    const busy = origIsSpin();
    if (!busy && spinnerClearTs === null && env.eventLog.some((e) => e.op === "accepted_files")) {
      spinnerClearTs = env.getNow();
    }
    if (spinnerClearTs !== null && !flickeredOnce && env.getNow() - spinnerClearTs >= 300) {
      flickeredOnce = true;
      spinnerClearTs = env.getNow() + 150;
      return true;
    }
    return busy;
  };
  const origClick = env.rt.dispatchRealCoordinateClick.bind(env.rt);
  env.rt.dispatchRealCoordinateClick = (el) => {
    if (el === env.sendBtn) sendClickTs = env.getNow();
    return origClick(el);
  };

  const res = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nWait 750ms post-spinner quiescence before auto-send",
    fileSpecs: [{ name: "seed_pack.txt", content: "payload" }],
    shouldSend: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.sent, true);
  assert.notEqual(spinnerClearTs, null);
  assert.notEqual(sendClickTs, null);
  assert.ok(
    sendClickTs - spinnerClearTs >= 750,
    "Expected >= 750ms post-spinner quiescence, got " + (sendClickTs - spinnerClearTs)
  );
});

test("test_attachAndPopulateOrSend_wipedInQuiesce", async () => {
  const env = buildUploaderDom({ preMountFileInput: true });
  let attachCompleted = false;
  let quiescePolls = 0;
  let sendClicked = false;

  const origAttach = env.rt.attachOrStageFiles.bind(env.rt);
  env.rt.attachOrStageFiles = async (...args) => {
    const out = await origAttach(...args);
    attachCompleted = true;
    return out;
  };
  const origCollect = env.rt.collectAttachmentChipEntries.bind(env.rt);
  env.rt.collectAttachmentChipEntries = () => {
    const res = origCollect();
    if (attachCompleted && ++quiescePolls >= 4) {
      return { topChipCount: 0, entries: [] };
    }
    return res;
  };
  const origClick = env.rt.dispatchRealCoordinateClick.bind(env.rt);
  env.rt.dispatchRealCoordinateClick = (el) => {
    if (el === env.sendBtn) sendClicked = true;
    return origClick(el);
  };

  const res = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nAbort send if XAP wipes chip during 750ms quiescence",
    fileSpecs: [{ name: "fragile_pack.txt", content: "body" }],
    shouldSend: true,
  });
  assert.equal(res.ok, false);
  assert.equal(res.sent, false);
  assert.equal(sendClicked, false);
  assert.match(res.error, /ATTACHMENT_FAILED.*commit quiescence/i);
  assert.match(env.editor.textContent, /Abort send if XAP wipes chip/);
});

test("test_attachOrStageFiles_sequentialAndRetry", async () => {
  const specRead = { name: "read_t2_a1b2c3.txt", content: "read-slice", localPath: "/tmp/read_t2_a1b2c3.txt" };
  const specProbe = { name: "probe_t2_d4e5f6.txt", content: "probe-out", localPath: "/tmp/probe_t2_d4e5f6.txt" };

  const subset = GeminiComposerUploader.findMissingSpecsAgainstChips([specRead, specProbe], ["read_t2_a1b2c3.txt"]);
  assert.equal(subset.length, 1);
  assert.equal(subset[0].safeName, "probe_t2_d4e5f6.txt");
  assert.equal(subset[0].localPath, "/tmp/probe_t2_d4e5f6.txt");

  const dropEnv = buildUploaderDom({
    acceptPaste: false,
    acceptDropOn: "xapfileselectordropzone",
    clearEditorOnDrop: true,
  });
  const dropzoneNode = dropEnv.doc.querySelector("[xapfileselectordropzone]");
  const origDropDispatch = dropzoneNode.dispatchEvent.bind(dropzoneNode);
  dropzoneNode.dispatchEvent = (ev) => {
    if (ev.type === "drop" && ev.dataTransfer?.files?.length > 1) {
      ev.dataTransfer = { files: ev.dataTransfer.files.slice(0, 1) };
    }
    return origDropDispatch(ev);
  };

  const stagedRes = await dropEnv.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nStage two packs sequentially",
    fileSpecs: [specRead, specProbe],
    shouldSend: false,
  });
  assert.equal(stagedRes.ok, true);
  assert.equal(stagedRes.uploadedCount, 2);
  const accepted = dropEnv.eventLog.filter((e) => e.op === "accepted_files");
  assert.equal(accepted.length, 2);
  assert.deepEqual([...accepted[0].names], ["read_t2_a1b2c3.txt"]);
  assert.deepEqual([...accepted[1].names], ["probe_t2_d4e5f6.txt"]);
  assert.match(dropEnv.editor.textContent, /Stage two packs sequentially/);

  const specThird = { name: "extra_t2_999999.txt", content: "third-pack" };
  const retryCount = await dropEnv.rt.attachOrStageFiles([specRead, specProbe, specThird]);
  assert.equal(retryCount, 3);
  const allAccepted = dropEnv.eventLog.filter((e) => e.op === "accepted_files");
  assert.equal(allAccepted.length, 3);
  assert.deepEqual([...allAccepted[2].names], ["extra_t2_999999.txt"]);
});

test("test_doesChipEntryMatchSpec_prefixEllipsis", () => {
  const longSpec = { name: "sprint_p2_6_oneshot_engine_part2_seed.txt" };
  assert.equal(GeminiComposerUploader.doesChipEntryMatchSpec("sprint_p2_6_oneshot_engine_p…", longSpec), true);
  assert.equal(GeminiComposerUploader.doesChipEntryMatchSpec("sprint_p2_6_oneshot_engine_p... TXT", longSpec), true);
  assert.equal(GeminiComposerUploader.doesChipEntryMatchSpec("sprint_p2_6_oneshot_engine_p…TXT", longSpec), true);
  assert.equal(GeminiComposerUploader.doesChipEntryMatchSpec("sprint_p2_6_oneshot...seed.txt", longSpec), true);
  assert.equal(GeminiComposerUploader.doesChipEntryMatchSpec("sprint_p2...", longSpec), false);
  const try1Spec = { safeName: "last_test_output_b3_try1.txt", stem: "last_test_output_b3_try1" };
  const try2Spec = { safeName: "last_test_output_b1_try2.txt", stem: "last_test_output_b1_try2" };
  assert.equal(GeminiComposerUploader.doesChipEntryMatchSpec("Remove file last_test_out…_try1.txt", try1Spec), true);
  assert.equal(GeminiComposerUploader.doesChipEntryMatchSpec("last_test_out…txt", try1Spec), false);
  assert.equal(GeminiComposerUploader.doesChipEntryMatchSpec("last_test_output_b1...", try2Spec), false);
  assert.equal(GeminiComposerUploader.findMissingSpecsAgainstChips(["sprint_p2_6_oneshot_engine_part2_seed.txt"], ["sprint_p2_6_oneshot_engine_p… TXT"]).length, 0);
  assert.equal(GeminiComposerUploader.findMissingSpecsAgainstChips(["sprint_p2_6_part1_seed.txt", "sprint_p2_6_part2_seed.txt"], ["sprint_p2_6_part..."]).length, 2);
  assert.equal(GeminiComposerUploader.hasNewChipForSpec(["last_test_output_b1..."], ["last_test_output_b1...", "last_test_output_b1..."], "last_test_output_b1_try2.txt"), true);
});

test("test_attachOrStageFiles_uniqueSixStemSettle", async () => {
  const bannerId = ["wmc", "gemx", "stage", "error", "banner"].join("-");
  assert.equal(GeminiComposerUploader.getMainWorldBootstrap().toString().includes(bannerId), false);
  assert.equal(GeminiComposerUploader.doesChipEntryMatchSpec("co_b3_… TXT", { name: "CO_b3_f2e3.txt" }, { unique: true }), true);
  assert.equal(GeminiComposerUploader.findMissingSpecsAgainstChips(["CO_b3_f2e3.txt", "part01.m4a"], ["co_b3_… TXT", "part01.m4a"]).length, 0);
  assert.equal(GeminiComposerUploader.findMissingSpecsAgainstChips(["CO_b3_a1.txt", "CO_b3_b2.txt"], ["co_b3_… TXT"]).length, 2);
  assert.equal(GeminiComposerUploader.findMissingSpecsAgainstChips(["CO_b3_try2.txt"], ["co_b3_… TXT"]).length, 1);

  const env = buildUploaderDom({ preMountFileInput: true, acceptFileInput: false });
  const fileInp = env.doc.querySelector("input[type='file']");
  let spinEndAt = 0, chipMountAt = 0, mounted = false;
  env.makeEl("DIV", { id: bannerId }, { parent: env.doc.body, textContent: "Stale stage error" });
  fileInp.dispatchEvent = (ev) => {
    if (ev.type === "change" && fileInp.files?.length) { spinEndAt = env.getNow() + 450; chipMountAt = spinEndAt + 600; }
    return true;
  };
  env.rt.isFileUploadInProgress = () => spinEndAt > 0 && env.getNow() < spinEndAt;
  const origCollect = env.rt.collectAttachmentChipEntries.bind(env.rt);
  env.rt.collectAttachmentChipEntries = () => {
    if (chipMountAt > 0 && !mounted && env.getNow() >= chipMountAt) { mounted = true; env.mountChip("co_b3_… TXT"); }
    return origCollect();
  };
  const staged = await env.rt.attachOrStageFiles([{ name: "CO_b3_f2e3.txt", content: "pack" }], { acceptedDispatchPollMs: 450, pastePollMs: 450 });
  assert.equal(staged, 1);
  assert.equal(env.doc.body.children.some((c) => c.id === bannerId), false);
});

test("test_attachOrStageFiles_prefixChipNoDup", async () => {
  const env = buildUploaderDom({ preMountFileInput: true });
  const inputCont = env.doc.querySelector("input-container");
  const fileInp = env.doc.querySelector("input[type='file']");
  let uploadCount = 0;

  const makeSub = (tag, attrs, txt) => {
    const child = {
      nodeType: 1,
      tagName: tag,
      textContent: txt,
      innerText: txt,
      hidden: false,
      visible: true,
      parentElement: null,
      children: [],
      attrs,
      hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null; },
      getBoundingClientRect: () => ({ left: 16, top: 20, width: 120, height: 24 }),
      closest: () => null,
      contains(o) { return o === this; },
      querySelectorAll: () => [],
    };
    return child;
  };

  const mountAngularTruncatedChip = (truncLabel, badgeText) => {
    const chip = makeSub("DIV", { class: "file-preview-chip" }, "");
    const nameSpan = makeSub("SPAN", { class: "file-name" }, truncLabel);
    const badgeSpan = makeSub("SPAN", { class: "file-badge" }, badgeText);
    const rmBtn = makeSub("BUTTON", { "aria-label": "Remove file" }, "close");
    nameSpan.parentElement = chip;
    badgeSpan.parentElement = chip;
    rmBtn.parentElement = chip;
    chip.children.push(nameSpan, badgeSpan, rmBtn);
    chip.parentElement = inputCont;
    chip.contains = (o) => o === chip || chip.children.includes(o);
    chip.querySelectorAll = (sel) => (String(sel).includes("remove") ? [rmBtn] : []);
    chip.querySelector = (sel) => chip.querySelectorAll(sel)[0] || null;
    inputCont.children.push(chip);
    const origQsa = inputCont.querySelectorAll.bind(inputCont);
    inputCont.querySelectorAll = (sel) => {
      const base = origQsa(sel);
      if (String(sel).includes("file-preview-chip") && !base.includes(chip)) return base.concat([chip]);
      return base;
    };
  };

  fileInp.dispatchEvent = (ev) => {
    if (ev.type === "change" && fileInp.files?.length) {
      uploadCount += 1;
      const nm = fileInp.files[0].name;
      const trunc = nm.startsWith("last_test_output") ? "last_test_output_b1..." : "sprint_p2_6_oneshot_engine_p…";
      mountAngularTruncatedChip(trunc, "TXT");
    }
    return true;
  };

  const res = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nVerify 41-char pack chip once",
    fileSpecs: [{ name: "sprint_p2_6_oneshot_engine_part2_seed.txt", content: "seed-body" }],
    shouldSend: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.uploadedCount, 1);
  assert.equal(res.sent, true);
  assert.equal(uploadCount, 1, "Must never upload duplicate Copy #2 on prefix-ellipsis chip");
  const trayAfterFirst = env.rt.collectAttachmentChipEntries();
  assert.match(trayAfterFirst.entries[0], /sprint_p2_6_oneshot_engine_p…\s+txt/);

  mountAngularTruncatedChip("last_test_output_b1...", "TXT");
  const beforeRetryCount = uploadCount;
  const threeSpecs = [
    { name: "sprint_p2_6_oneshot_engine_part2_seed.txt", content: "seed-body" },
    { name: "last_test_output_b1.txt", content: "log-1" },
    { name: "last_test_output_b1_try2.txt", content: "log-2" },
  ];
  const retryCount = await env.rt.attachOrStageFiles(threeSpecs);
  assert.equal(retryCount, 3);
  assert.equal(uploadCount - beforeRetryCount, 1, "Pre-step snapshot must verify newly appeared _try2 chip once");

  const idempotentCount = await env.rt.attachOrStageFiles(threeSpecs);
  assert.equal(idempotentCount, 3);
  assert.equal(uploadCount - beforeRetryCount, 1, "All three chips already mounted must skip re-upload");
});

test("test_draftRescueRing_tenSlotsAndRestore", async () => {
  const env = buildUploaderDom();
  const store = new Map();
  assert.equal(GeminiComposerUploader.DRAFT_RESCUE_STORAGE_KEY, "wmcGemxDraftRescue_v1");
  assert.equal(GeminiComposerUploader.DRAFT_RESCUE_MAX_SLOTS, 10);
  assert.equal(GeminiComposerUploader.DRAFT_RESCUE_MIN_CHARS, 8);

  const lsSandbox = {
    document: env.doc,
    window: {
      document: env.doc,
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
      },
      getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
      focus: () => {},
    },
    Uint8Array,
  };
  vm.runInNewContext("(" + GeminiMainWorldKernel.getMainWorldBootstrap().toString() + ")()", lsSandbox);
  vm.runInNewContext("(" + GeminiModalAndPickerRuntime.getMainWorldBootstrap().toString() + ")()", lsSandbox);
  vm.runInNewContext("(" + GeminiComposerUploader.getMainWorldBootstrap().toString() + ")()", lsSandbox);
  const rt = lsSandbox.window.__WMC_GEMINI_RUNTIME__;
  rt.waitUntilGeminiIdle = async () => "IDLE";

  env.editor.__quill.setText("short");
  await rt.clearPromptEditor();
  assert.equal(rt.getDraftRescueRing().length, 0);

  for (let i = 1; i <= 12; i++) {
    env.editor.__quill.setText("Human draft number " + String(i).padStart(2, "0"));
    await rt.clearPromptEditor();
  }
  const ring = JSON.parse(store.get("wmcGemxDraftRescue_v1"));
  assert.equal(ring.length, 10);
  assert.equal(ring[0].text, "Human draft number 12");
  assert.equal(ring[9].text, "Human draft number 03");

  env.editor.__quill.setText("Unsent live thought in editor");
  const r1 = await rt.restoreLatestDraftInEditor();
  assert.equal(r1.ok, true);
  assert.equal(r1.text, "Human draft number 12");
  assert.equal(env.editor.textContent, "Human draft number 12");
  assert.ok(rt.getDraftRescueRing().some((it) => it.text === "Unsent live thought in editor"));

  const r2 = await rt.restoreLatestDraftInEditor();
  assert.equal(r2.ok, true);
  assert.equal(r2.text, "Human draft number 11");
  assert.equal(env.editor.textContent, "Human draft number 11");

  const rSlot = await rt.restoreLatestDraftInEditor({ slotIndex: 0 });
  assert.equal(rSlot.ok, true);
  assert.equal(rSlot.text, "Unsent live thought in editor");
});

test("test_nonDestructiveAppend_dedupAndDowngrade", async () => {
  const env = buildUploaderDom({ preMountFileInput: true });
  env.editor.__quill.setText("My unsent Mission Control question about Cloud Run");

  await env.rt.injectPromptPreFillOnly("### [PROBE] Output\n- step 1 ok");
  assert.equal(
    env.editor.textContent,
    "My unsent Mission Control question about Cloud Run\n\n### [PROBE] Output\n- step 1 ok"
  );

  await env.rt.injectPromptPreFillOnly("### [PROBE] Output\n- step 1 ok");
  assert.equal(
    (env.editor.textContent.match(/### \[PROBE\] Output/g) || []).length,
    1,
    "Tail deduplication must prevent duplicate stage appends"
  );

  const relayDowngraded = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "Relayed Emacs prompt from queue",
    isComposerRelay: true,
    shouldSend: true,
  });
  assert.equal(relayDowngraded.ok, true);
  assert.equal(relayDowngraded.staged, true);
  assert.equal(relayDowngraded.sent, false);
  assert.equal(relayDowngraded.downgradedFromSend, true);
  assert.equal(relayDowngraded.humanDraftPresent, true);
  assert.match(env.editor.textContent, /^My unsent Mission Control question/);
  assert.match(env.editor.textContent, /\n\nRelayed Emacs prompt from queue$/);

  const humanProtectedAgainstReplace = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "Attempted bot replaceDraft while human text present",
    replaceDraft: true,
    shouldSend: false,
  });
  assert.equal(humanProtectedAgainstReplace.ok, true);
  assert.equal(humanProtectedAgainstReplace.appended, true);
  assert.match(env.editor.textContent, /^My unsent Mission Control question/);
  assert.match(env.editor.textContent, /Attempted bot replaceDraft while human text present$/);
  assert.ok(env.rt.getDraftRescueRing().some((d) => d.text.includes("Mission Control question")));

  const botEnv = buildUploaderDom({ preMountFileInput: true });
  await botEnv.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nInitial bot stage prompt",
    shouldSend: false,
  });
  const relayOverBot = await botEnv.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[MED]\nRelayed send over bot prompt",
    isComposerRelay: true,
    shouldSend: true,
  });
  assert.equal(relayOverBot.ok, true);
  assert.equal(relayOverBot.sent, true);
  assert.equal(relayOverBot.downgradedFromSend, undefined);
  assert.equal(botEnv.editor.textContent.includes("Initial bot stage prompt"), false);
});

test("test_attachOrStageFiles_partialRetryNoDup", async () => {
  const env = buildUploaderDom({ preMountFileInput: true });
  const fileInp = env.doc.querySelector("input[type='file']");
  const assignedPerCall = [];
  const uploadedCountsByName = new Map();
  let dropProbeOnce = true;

  const origDispatch = fileInp.dispatchEvent.bind(fileInp);
  fileInp.dispatchEvent = (ev) => {
    if (ev.type === "change" && fileInp.files?.length) {
      const names = Array.from(fileInp.files).map((f) => f.name);
      assert.equal(names.length, 1, "Must never assign > 1 file to input[type=file]");
      assert.equal(Boolean(fileInp.multiple), false);
      assignedPerCall.push(names[0]);
      if (names[0] === "probe_t1_390d39.txt" && dropProbeOnce) {
        dropProbeOnce = false;
        return true;
      }
      const prevCnt = uploadedCountsByName.get(names[0]) || 0;
      uploadedCountsByName.set(names[0], prevCnt + 1);
      if (prevCnt > 0) {
        const dupName = names[0].replace(/\.txt$/, ` (${prevCnt}).txt`);
        fileInp.files = [{ name: dupName, type: "text/plain" }];
      }
    }
    return origDispatch(ev);
  };

  const twoPacks = [
    { name: "read_t0_15b7fc.txt", content: "read-slice-body" },
    { name: "probe_t1_390d39.txt", content: "probe-output-body" },
  ];
  const firstAttempt = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nRecon discovery results",
    fileSpecs: twoPacks,
    maxRetryDrops: 0,
    enableFileInputFallback: false,
    pastePollMs: 120,
    shouldSend: false,
  });
  assert.equal(firstAttempt.ok, false);
  assert.match(firstAttempt.error, /ATTACHMENT_FAILED.*probe_t1_390d39\.txt/);
  assert.equal(uploadedCountsByName.get("read_t0_15b7fc.txt"), 1);

  const retryAttempt = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nRecon discovery results",
    fileSpecs: twoPacks,
    replaceDraft: true,
    pastePollMs: 120,
    shouldSend: false,
  });
  assert.equal(retryAttempt.ok, true);
  assert.equal(retryAttempt.uploadedCount, 2);
  assert.equal(uploadedCountsByName.get("read_t0_15b7fc.txt"), 1, "read_t0 must never be uploaded a second time");
  assert.equal(uploadedCountsByName.get("probe_t1_390d39.txt"), 1);
  const finalTray = env.rt.collectAttachmentChipEntries();
  assert.equal(finalTray.entries.some((lbl) => lbl.includes("(1)")), false);
  assert.equal(assignedPerCall.filter((n) => n === "read_t0_15b7fc.txt").length, 1);
});

test("test_attachOrStageFiles_multiChipQuiescence", async () => {
  const seqEnv = buildUploaderDom({ preMountFileInput: true, spinnerTicksBeforeChip: 6 });
  const fileInp = seqEnv.doc.querySelector("input[type='file']");
  fileInp.value = "C:\\fakepath\\stale.txt";
  const inputAssignments = [];
  const origDispatch = fileInp.dispatchEvent.bind(fileInp);
  fileInp.dispatchEvent = (ev) => {
    if (ev.type === "change" && fileInp.files?.length) {
      assert.equal(seqEnv.rt.isFileUploadInProgress(), false, "Must wait for spinner completion before next file");
      inputAssignments.push({
        multiple: Boolean(fileInp.multiple),
        names: Array.from(fileInp.files).map((f) => f.name),
      });
    }
    return origDispatch(ev);
  };

  const count = await seqEnv.rt.attachOrStageFiles(
    [
      { name: "read_t0_15b7fc.txt", content: "read-pack" },
      { name: "probe_t1_390d39.txt", content: "probe-pack" },
    ],
    { pastePollMs: 450 }
  );
  assert.equal(count, 2);
  assert.equal(inputAssignments.length, 2, "Must stage strictly 1 file per DataTransfer transaction");
  assert.equal(inputAssignments[0].multiple, false);
  assert.equal(inputAssignments[1].multiple, false);
  assert.deepEqual(inputAssignments[0].names, ["read_t0_15b7fc.txt"]);
  assert.deepEqual(inputAssignments[1].names, ["probe_t1_390d39.txt"]);
  assert.equal(fileInp.value, "");
  assert.equal(seqEnv.rt.isFileUploadInProgress(), false);
});

test("test_runLadderStep_holds5000msWithoutDup", async () => {
  const delayedInputEnv = buildUploaderDom({ preMountFileInput: true, acceptFileInput: false });
  const fileInp = delayedInputEnv.doc.querySelector("input[type='file']");
  let pendingMountAt = 0, pendingChipName = "", mountedChipName = "", fileInputChangeCount = 0;
  const origCollect = delayedInputEnv.rt.collectAttachmentChipEntries.bind(delayedInputEnv.rt);
  delayedInputEnv.rt.collectAttachmentChipEntries = () => {
    if (pendingChipName && delayedInputEnv.getNow() >= pendingMountAt) {
      mountedChipName = pendingChipName; pendingChipName = "";
      delayedInputEnv.eventLog.push({ op: "accepted_files", via: "delayed:input", names: [mountedChipName] });
    }
    return mountedChipName ? { topChipCount: 1, entries: [mountedChipName.toLowerCase()] } : origCollect();
  };
  fileInp.dispatchEvent = (ev) => {
    if (ev.type === "change" && fileInp.files?.length) {
      fileInputChangeCount += 1; pendingChipName = fileInp.files[0].name; pendingMountAt = delayedInputEnv.getNow() + 2850;
    }
    return true;
  };
  assert.equal(await delayedInputEnv.rt.attachOrStageFiles([{ name: "delayed_pack.txt", content: "single-dispatch" }]), 1);
  assert.equal(fileInputChangeCount, 1);
  assert.equal(delayedInputEnv.eventLog.filter((e) => e.op === "drop").length, 0);
  assert.equal(delayedInputEnv.eventLog.filter((e) => e.op === "click" && e.target === "upload-btn").length, 0);
  assert.equal(delayedInputEnv.rt.hasDispatchedFileTransfer("delayed_pack.txt"), true);

  const delayedPasteEnv = buildUploaderDom({ preMountFileInput: false, acceptPaste: false, acceptFileInput: false });
  let pasteMountAt = 0, pasteMounted = false;
  const origEdDispatch = delayedPasteEnv.editor.dispatchEvent.bind(delayedPasteEnv.editor);
  delayedPasteEnv.editor.dispatchEvent = (ev) => {
    if (ev.type === "paste" && ev.clipboardData?.files?.length) { ev.preventDefault(); pasteMountAt = delayedPasteEnv.getNow() + 3150; return false; }
    return origEdDispatch(ev);
  };
  const origPasteCollect = delayedPasteEnv.rt.collectAttachmentChipEntries.bind(delayedPasteEnv.rt);
  delayedPasteEnv.rt.collectAttachmentChipEntries = () => {
    if (pasteMountAt > 0 && delayedPasteEnv.getNow() >= pasteMountAt) pasteMounted = true;
    return pasteMounted ? { topChipCount: 1, entries: ["paste_pack.txt"] } : origPasteCollect();
  };
  assert.equal(await delayedPasteEnv.rt.attachOrStageFiles([{ name: "paste_pack.txt", content: "paste-body" }]), 1);
  assert.equal(delayedPasteEnv.eventLog.filter((e) => e.op === "drop").length, 0);
  assert.equal(delayedPasteEnv.eventLog.filter((e) => e.op === "click" && e.target === "upload-btn").length, 0);
  assert.equal(delayedPasteEnv.rt.hasDispatchedFileTransfer("paste_pack.txt"), true);

  const delayedDropEnv = buildUploaderDom({ preMountFileInput: false, acceptPaste: false, acceptFileInput: false });
  const dz = delayedDropEnv.doc.querySelector("[xapfileselectordropzone]");
  let dropMountAt = 0, dropMounted = false;
  const origDzDispatch = dz.dispatchEvent.bind(dz);
  dz.dispatchEvent = (ev) => {
    if (ev.type === "drop") { ev.preventDefault(); dropMountAt = delayedDropEnv.getNow() + 3300; return false; }
    return origDzDispatch(ev);
  };
  const origDropCollect = delayedDropEnv.rt.collectAttachmentChipEntries.bind(delayedDropEnv.rt);
  delayedDropEnv.rt.collectAttachmentChipEntries = () => {
    if (dropMountAt > 0 && delayedDropEnv.getNow() >= dropMountAt) dropMounted = true;
    return dropMounted ? { topChipCount: 1, entries: ["drop_pack.txt"] } : origDropCollect();
  };
  assert.equal(await delayedDropEnv.rt.attachOrStageFiles([{ name: "drop_pack.txt", content: "drop-body" }]), 1);
  assert.equal(delayedDropEnv.eventLog.filter((e) => e.op === "click" && e.target === "upload-btn").length, 0);
  assert.equal(delayedDropEnv.rt.hasDispatchedFileTransfer("drop_pack.txt"), true);

  const timeoutEnv = buildUploaderDom({ preMountFileInput: true, acceptFileInput: false });
  const t0 = timeoutEnv.getNow();
  await assert.rejects(() => timeoutEnv.rt.attachOrStageFiles([{ name: "never_mounts.txt", content: "body" }]), /ATTACHMENT_FAILED/);
  assert.ok(timeoutEnv.getNow() - t0 >= 5000);
  assert.equal(timeoutEnv.eventLog.filter((e) => e.op === "drop").length, 0);
  assert.equal(timeoutEnv.eventLog.filter((e) => e.op === "click" && e.target === "upload-btn").length, 0);
  assert.equal(timeoutEnv.rt.hasDispatchedFileTransfer("never_mounts.txt"), true);
  assert.equal(timeoutEnv.rt.getDispatchedFileTransfers().length, 1);
});

test("test_buildSpecDt_boundHostAndCleanSlate", async () => {
  const env = buildUploaderDom({ preMountFileInput: true }), fetched = [], rawAudio = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]);
  const strictWin = {
    document: env.doc, DataTransfer: class { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } },
    File: globalThis.File, Blob: globalThis.Blob, Event: class { constructor(t) { this.type = t; } },
    atob(s) { if (this !== strictWin) throw new TypeError("Illegal invocation"); return Buffer.from(s, "base64").toString("binary"); },
    setTimeout(fn) { if (this !== strictWin) throw new TypeError("Illegal invocation"); fn(); return 1; },
    async fetch(url) {
      if (this !== strictWin) throw new TypeError("Illegal invocation"); fetched.push(url);
      if (url.includes("missing.m4a")) return { ok: false, status: 404 };
      return { ok: true, status: 200, headers: { get: () => "audio/mp4" }, arrayBuffer: async () => rawAudio.buffer.slice(0) };
    },
    getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }), focus: () => {},
  };
  const strictRt = {};
  vm.runInNewContext("(" + GeminiComposerUploader.getMainWorldBootstrap().toString() + ")(targetRt)", { targetRt: strictRt, window: strictWin, document: env.doc, Uint8Array });
  await strictRt._chipDom.sleepMs(5);

  const dtB64 = strictRt._transferHelpers.buildSpecDt([{ name: "clip.m4a", content: Buffer.from(rawAudio).toString("base64"), encoding: "base64" }]);
  assert.equal(dtB64.files[0].name, "clip.m4a"); assert.equal(dtB64.files[0].type, "audio/mp4"); assert.equal(dtB64.files[0].size, rawAudio.byteLength);
  assert.equal(strictRt._transferHelpers.buildSpecDt([{ name: "streamed_chunk.m4a", blob: new Blob([rawAudio], { type: "audio/mp4" }), is_binary: true }]).files[0].size, rawAudio.byteLength);
  const nativeFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "spec.pdf", { type: "application/pdf" });
  assert.equal(strictRt._transferHelpers.buildSpecDt([{ name: "spec.pdf", file: nativeFile }]).files[0], nativeFile);

  const hyd1 = await strictRt._transferHelpers.hydrateRawBinarySpec({ name: "wave2.m4a", rel_path: "audio/data/wave2.m4a", raw_url: "/raw-file?rel_path=audio/data/wave2.m4a", is_binary: true });
  assert.equal(hyd1.bytes.byteLength, rawAudio.byteLength); assert.equal(hyd1.mimeType, "audio/mp4");
  const hyd2 = await strictRt._transferHelpers.hydrateRawBinarySpec({ name: "rel.m4a", rel_path: "audio/data/rel 1.m4a", is_binary: true }, { bridgeBaseUrl: "http://127.0.0.1:9999/" });
  assert.equal(hyd2.size_bytes, rawAudio.byteLength);
  assert.deepEqual(fetched, ["http://127.0.0.1:8766/raw-file?rel_path=audio/data/wave2.m4a", "http://127.0.0.1:9999/raw-file?rel_path=audio/data/rel%201.m4a"]);
  await assert.rejects(() => strictRt._transferHelpers.hydrateRawBinarySpec({ name: "missing.m4a", rel_path: "audio/data/missing.m4a", is_binary: true }), /ATTACHMENT_FAILED.*HTTP 404/);

  env.editor.__quill.setText("First ATTACH card prompt that must not concatenate");
  const cleanRes = await env.rt.attachAndPopulateOrSendInMainWorld({ prompt: "[MED]\nSecond ATTACH card clean-slate prompt", cleanSlate: true, shouldSend: false });
  assert.equal(cleanRes.ok, true); assert.equal(cleanRes.appended, false); assert.equal(env.editor.textContent.includes("First ATTACH card"), false);
  assert.match(env.editor.textContent, /Second ATTACH card clean-slate prompt/);
});

test("test_clearComposerAttachmentChips_cleanSlate", async () => {
  const env = buildUploaderDom({ preMountFileInput: true });
  env.mountChip("stale_old_pack.txt");
  env.mountChip("leftover_log.txt");
  assert.equal(env.rt.collectAttachmentChipEntries().topChipCount, 2);
  assert.equal(GeminiComposerUploader.clearComposerAttachmentChips(env.doc).removedCount, 2);
  assert.equal(env.rt.collectAttachmentChipEntries().topChipCount, 0);

  // Pre-hydrated /u/1/app draft + stubborn chip + colliding chip name are wiped cleanly on cleanSlate
  env.editor.__quill.setText("Pre-hydrated /u/1/app draft that must be wiped without rescue");
  env.mountChip("SP_next_turn.txt");
  env.makeEl("DIV", { class: "file-preview-chip", "data-file-name": "stubborn_prehydrated.txt" }, { parent: env.inputContainer, textContent: "stubborn_prehydrated.txt" });
  const freshRes = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nFresh clean-slate automated sprint turn",
    fileSpecs: [{ name: "SP_next_turn.txt", content: "new-pack" }],
    cleanSlate: true, shouldSend: false,
  });
  assert.equal(freshRes.ok, true);
  assert.equal(freshRes.uploadedCount, 1);
  assert.equal(env.rt.getDraftRescueRing().length, 0);
  assert.equal(env.editor.textContent.includes("Pre-hydrated"), false);
  const tray = env.rt.collectAttachmentChipEntries();
  assert.equal(tray.topChipCount, 1);
  assert.ok(tray.entries[0].includes("sp_next_turn.txt"));

  // Empty-prompt cleanSlate + direct attachOrStageFiles({ cleanSlate: true }) wipe pre-hydrated state
  await env.rt.attachAndPopulateOrSendInMainWorld({ prompt: "", cleanSlate: true, shouldSend: false });
  assert.equal(env.editor.textContent, "");
  assert.equal(env.rt.collectAttachmentChipEntries().topChipCount, 0);
  env.editor.__quill.setText("Pre-hydrated /u/2/app draft before direct file stage");
  env.mountChip("prehydrated_chip.txt");
  assert.equal(await env.rt.attachOrStageFiles([{ name: "clean_direct.txt", content: "ok" }], { cleanSlate: true }), 1);
  assert.equal(env.editor.textContent, "");
  assert.equal(env.rt.collectAttachmentChipEntries().topChipCount, 1);
});

test("test_attachOrStageFiles_postPasteSettleNoDup", async () => {
  const env = buildUploaderDom({
    preMountFileInput: false, acceptPaste: false,
    acceptDropOn: "xapfileselectordropzone", acceptFileInput: false,
  });
  let pasteRenderAt = 0, pasteRendered = false;
  const origEdDispatch = env.editor.dispatchEvent.bind(env.editor);
  env.editor.dispatchEvent = (ev) => {
    if (ev.type === "paste" && ev.clipboardData?.files?.length) {
      pasteRenderAt = env.getNow() + 2150;
      env.makeEl("SPAN", { class: "pending-xap-slot" }, { parent: env.inputContainer });
      return true;
    }
    return origEdDispatch(ev);
  };
  const origCollect = env.rt.collectAttachmentChipEntries.bind(env.rt);
  env.rt.collectAttachmentChipEntries = () => {
    if (pasteRenderAt > 0 && !pasteRendered && env.getNow() >= pasteRenderAt) {
      pasteRendered = true;
      env.mountChip("slow_angular_pack.txt");
    }
    return origCollect();
  };

  const uploaded = await env.rt.attachOrStageFiles([
    { name: "slow_angular_pack.txt", content: "delayed-chip-mount" },
  ]);
  assert.equal(uploaded, 1);
  assert.equal(env.eventLog.filter((e) => e.op === "drop").length, 0);
  assert.equal(env.rt.collectAttachmentChipEntries().topChipCount, 1);
});

test("test_pruneDuplicateAttachmentChips_numbered", async () => {
  const env = buildUploaderDom({ preMountFileInput: true });
  env.mountChip("SP_b1_aa5e.txt");
  env.mountChip("SP_b1_aa5e (1).txt");
  env.mountChip("SP_b1_aa5e (2).txt");
  env.mountChip("standalone (1).txt");

  const pruned = GeminiComposerUploader.pruneDuplicateAttachmentChips(env.doc);
  assert.equal(pruned.removedCount, 2);
  const afterEntries = env.rt.collectAttachmentChipEntries().entries;
  assert.equal(afterEntries.length, 2);
  assert.equal(afterEntries.some((e) => e.includes("sp_b1_aa5e (1)")), false);
  assert.equal(afterEntries.some((e) => e.includes("sp_b1_aa5e (2)")), false);
  assert.equal(afterEntries.some((e) => e.includes("standalone (1).txt")), true);

  GeminiComposerUploader.clearComposerAttachmentChips(env.doc);
  env.mountChip("batch_pack.txt");
  env.mountChip("batch_pack (1).txt");
  const quiesced = await env.rt.awaitUploadCommitQuiescence({
    expectedSpecs: [{ name: "batch_pack.txt" }],
    uploadCommitQuiescenceMs: 300,
  });
  assert.equal(quiesced.ok, true);
  assert.equal(quiesced.chipCount, 1);
  assert.equal(env.rt.collectAttachmentChipEntries().topChipCount, 1);
});

test("test_triggerCurrentPromptSend_lateMountRace", async () => {
  const env = buildUploaderDom({ preMountFileInput: true });
  let clickAt = 0, turnMountDelayMs = 7800, turnMounted = false, clearOnSendExit = false;
  const origClick = env.rt.dispatchRealCoordinateClick.bind(env.rt);
  env.rt.dispatchRealCoordinateClick = (el) => {
    if (el === env.sendBtn && !clickAt) clickAt = env.getNow();
    return origClick(el);
  };
  const origSetReplay = env.rt.setReplaySendFlag.bind(env.rt);
  env.rt.setReplaySendFlag = (flag) => {
    origSetReplay(flag);
    if (!flag && clearOnSendExit) env.editor.__quill.setText("");
  };
  env.rt.pollTurnStreamState = () => {
    if (clickAt > 0 && env.getNow() - clickAt >= turnMountDelayMs) {
      if (!turnMounted) { turnMounted = true; env.editor.__quill.setText(""); }
      return { hasNewUserTurn: true, stopVisible: true, thinkingActive: true, pageState: "STREAMING" };
    }
    return { hasNewUserTurn: false, hasNewModelTurn: false, stopVisible: false, thinkingActive: false, pageState: "IDLE" };
  };

  const okLate = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nTurn k-1 failure prompt mounting at 7.8s",
    fileSpecs: [{ name: "fail_log.txt", content: "trace" }],
    shouldSend: true,
  });
  assert.equal(okLate.ok, true);
  assert.equal(okLate.sent, true);
  assert.equal(env.editor.textContent, "");

  clickAt = 0; turnMounted = false; turnMountDelayMs = 7500; clearOnSendExit = true;
  GeminiComposerUploader.clearComposerAttachmentChips(env.doc);
  const timedOut = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nRepair Turn k-1 failure",
    fileSpecs: [{ name: "last_test_output.txt", content: "err" }],
    turnStartTimeoutMs: 6000,
    shouldSend: true,
  });
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.sent, false);
  assert.equal(env.editor.textContent, "");
  clearOnSendExit = false; turnMountDelayMs = 100;

  const retryWhileStreaming = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[HIGH]\nRepair Turn k-1 failure\n\n[WMC-KV t=4 pin=ab12cd]",
    fileSpecs: [{ name: "last_test_output.txt", content: "err" }],
    shouldSend: true,
  });
  assert.equal(retryWhileStreaming.ok, true);
  assert.equal(retryWhileStreaming.sent, true);
  assert.equal(retryWhileStreaming.lateTurnMounted, true);
  assert.equal(env.editor.textContent, "");

  const nextTurn = await env.rt.attachAndPopulateOrSendInMainWorld({
    prompt: "[MED]\nDistinct Turn k+1 batch prompt",
    shouldSend: false,
  });
  assert.equal(nextTurn.ok, true);
  assert.equal(nextTurn.staged, true);
  assert.match(env.editor.textContent, /Distinct Turn k\+1 batch prompt/);
});

test("test_collectChipsFromDoc_occludedAndOverflow", async () => {
  const env = buildUploaderDom({ preMountFileInput: true });
  env.doc.hidden = true;
  const trayWrap = env.makeEl("DIV", { class: "file-preview-chip file-preview-container" }, { parent: env.inputContainer });
  const chip1 = env.makeEl("DIV", { class: "file-preview-chip", "data-file-name": "seed_pack.txt" }, { parent: trayWrap, textContent: "seed_pack.txt" });
  const chip2 = env.makeEl("AUDIO-PREVIEW", { class: "audio-chip", "data-file-name": "part01.m4a" }, { parent: trayWrap, textContent: "part01.m4a" });
  chip1.offsetParent = null; chip2.offsetParent = null;
  chip1.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 });
  chip2.getBoundingClientRect = () => ({ left: 420, top: 0, width: 0, height: 0 });
  env.makeEl("DIV", { class: "file-preview-chip", "data-file-name": "ghost.txt" }, { parent: trayWrap, hidden: true, textContent: "ghost.txt" });
  assert.equal(env.rt.collectAttachmentChipEntries().topChipCount, 2);
  assert.equal(env.rt.findMissingFilesInDom(["seed_pack.txt", "part01.m4a"]).length, 0);
  assert.equal(await env.rt.attachOrStageFiles([{ name: "seed_pack.txt", content: "p" }, { name: "part01.m4a", content: "a", is_binary: true }]), 2);
});

test("test_attachOrStageFiles_binaryOrderAndScale", async () => {
  const env = buildUploaderDom({ preMountFileInput: true, acceptFileInput: false });
  const fileInp = env.doc.querySelector("input[type='file']"), order = [], sizes = {}, scheduled = [], rawUrls = [];
  fileInp.dispatchEvent = (ev) => {
    if (ev.type === "change" && fileInp.files?.length) {
      const f = fileInp.files[0]; order.push(f.name); sizes[f.name] = f.size;
      scheduled.push({ nm: f.name, at: env.getNow() + (f.name.endsWith(".m4a") ? 14500 : (f.name.endsWith(".txt") ? 3600 : 1200)), done: false });
    }
    return true;
  };
  const origCollect = env.rt.collectAttachmentChipEntries.bind(env.rt);
  env.rt.collectAttachmentChipEntries = () => { for (const s of scheduled) if (!s.done && env.getNow() >= s.at) { s.done = true; env.mountChip(s.nm); } return origCollect(); };
  const fakeBin = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const fetchFn = async (url) => { rawUrls.push(url); return { ok: true, status: 200, headers: { get: () => "audio/mp4" }, arrayBuffer: async () => fakeBin.buffer.slice(0) }; };
  const specs = [
    { name: "meeting_part01.m4a", rel_path: "audio/data/meeting_part01.m4a", raw_url: "/raw-file?rel_path=audio/data/meeting_part01.m4a", size_bytes: 14 * 1024 * 1024, is_binary: true },
    { name: "quote_deck.pdf", bytes: 3 * 1024 * 1024, is_binary: true, content: "%PDF" },
    { name: "wave_seed_pack.txt", content: "# METACLAW" },
    { name: "walkthrough.mp4", bytes: 6 * 1024 * 1024, is_binary: true, content: "mp4" },
  ];
  const count = await env.rt.attachOrStageFiles(specs, { pastePollMs: 400, maxRetryDrops: 0, enableFileInputFallback: false, fetchFn });
  assert.equal(count, 4);
  assert.deepEqual(order, ["wave_seed_pack.txt", "meeting_part01.m4a", "quote_deck.pdf", "walkthrough.mp4"]);
  assert.equal(sizes["meeting_part01.m4a"], fakeBin.byteLength);
  assert.deepEqual(rawUrls, ["http://127.0.0.1:8766/raw-file?rel_path=audio/data/meeting_part01.m4a"]);
});

test("test_attachOrStageFiles_timeout", async () => {
  const env = buildUploaderDom({ preMountFileInput: true });
  const origAssign = env.rt._transferHelpers.assignInputFiles, origClear = env.rt._spinnerTimeout.clearWedgedUploadChips;
  let assignCalls = 0, clearCalls = 0, wedged = false;
  env.rt.isFileUploadInProgress = () => wedged;
  env.rt._transferHelpers.assignInputFiles = (...args) => { assignCalls += 1; const ok = origAssign(...args); if (assignCalls === 1) wedged = true; return ok; };
  env.rt._spinnerTimeout.clearWedgedUploadChips = (...args) => { clearCalls += 1; wedged = false; return origClear(...args); };
  const count = await env.rt.attachOrStageFiles([{ name: "wedged_pack.txt", content: "retry payload" }], { spinnerTimeoutMs: 120, pollIntervalMs: 20, pastePollMs: 40, postPasteSettleMs: 0, acceptedDispatchPollMs: 40 });
  assert.deepEqual([count, assignCalls, clearCalls], [1, 2, 1]);
  const stuckEnv = buildUploaderDom({ preMountFileInput: true }), origAssign2 = stuckEnv.rt._transferHelpers.assignInputFiles, origClear2 = stuckEnv.rt._spinnerTimeout.clearWedgedUploadChips;
  let stuckClears = 0, stuckSpin = false;
  stuckEnv.rt.isFileUploadInProgress = () => stuckSpin;
  stuckEnv.rt._transferHelpers.assignInputFiles = (...args) => { const ok = origAssign2(...args); stuckSpin = true; return ok; };
  stuckEnv.rt._spinnerTimeout.clearWedgedUploadChips = (...args) => { stuckClears += 1; return origClear2(...args); };
  await assert.rejects(() => stuckEnv.rt.attachOrStageFiles([{ name: "always_wedged.txt", content: "fail payload" }], { spinnerTimeoutMs: 80, pollIntervalMs: 15, pastePollMs: 30, postPasteSettleMs: 0, acceptedDispatchPollMs: 30 }), /ATTACHMENT_FAILED:.*wedged/);
  assert.equal(stuckClears, 2);
});

test("test_inferUploadMime_textAndBinary", () => {
  const textNames = [
    "metaqs.el", "metaqs.sh", "env.bash", "rc.zsh", "notes.org", "entry.meta",
    "daemon.log", "events.jsonl", "pyproject.toml", "config.yaml", "ci.yml",
    "schema.sql", "rpc.proto", "rules.mk", "nginx.conf", "app.ini",
    "Makefile", ".gitignore", "README_LOCAL",
  ];
  for (const nm of textNames) {
    assert.equal(GeminiComposerUploader.inferUploadMime(nm, "application/octet-stream", false), "text/plain", nm);
    assert.equal(GeminiComposerUploader.toSafeUploadName(nm), nm, nm);
  }
  assert.equal(GeminiComposerUploader.inferUploadMime("metaqs.sh", "application/x-sh", false), "text/plain");
  assert.equal(GeminiComposerUploader.inferUploadMime("doc.pdf", "", true), "application/pdf");
  assert.equal(GeminiComposerUploader.inferUploadMime("img.png", "", true), "image/png");
  assert.equal(GeminiComposerUploader.inferUploadMime("pic.jpg", "", true), "image/jpeg");
  assert.equal(GeminiComposerUploader.inferUploadMime("arch.zip", "", true), "application/zip");
  assert.equal(GeminiComposerUploader.inferUploadMime("dump.gz", "", true), "application/gzip");

  const env = buildUploaderDom({ preMountFileInput: true });
  const dt = env.rt._transferHelpers.buildSpecDt([
    { name: "metaqs.el", content: "(provide 'metaqs)\n", mimeType: "application/octet-stream" },
  ]);
  assert.equal(dt.files.length, 1);
  assert.equal(dt.files[0].name, "metaqs.el");
  assert.equal(dt.files[0].type, "text/plain");
});

test("test_attachOrStageFiles_obsDispose", async () => {
  const env = buildUploaderDom({ preMountFileInput: false, acceptPaste: false });
  let created = 0, disconnected = 0, failObserve = false, armedThrow = false, fakeNow = 1000;
  class TrackingMO {
    constructor(cb) { created += 1; this.cb = cb; }
    observe() { if (failObserve) throw new Error("observe_failed"); armedThrow = true; }
    disconnect() { disconnected += 1; }
  }
  class FakeEvt { constructor(type, init = {}) { Object.assign(this, { type, bubbles: Boolean(init.bubbles), cancelable: Boolean(init.cancelable), defaultPrevented: false, clipboardData: init.clipboardData || null }); } preventDefault() { this.defaultPrevented = true; } }
  const prevWin = globalThis.window, prevDoc = globalThis.document;
  globalThis.window = { document: env.doc, MutationObserver: TrackingMO, ClipboardEvent: FakeEvt, Event: FakeEvt, DataTransfer: class { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } }, File: class { constructor(parts, name, o) { Object.assign(this, { parts, name, type: o?.type || "" }); } }, setTimeout: (fn, ms) => { fakeNow += Math.max(1, Number(ms) || 1); fn(); return 1; }, clearTimeout: () => {}, focus: () => {}, getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }) };
  globalThis.document = env.doc;
  try {
    const rt = { getPromptEditor: () => env.editor, getEditorPlainText: (e) => e?.textContent || "", isVisibleRect: () => true, getPageState: () => "IDLE", stateMonitor: { nowFn: () => fakeNow, recordTransition() {} } };
    GeminiComposerUploader.installInCurrentContext(rt);
    const opts = { pastePollMs: 30, postPasteSettleMs: 0, acceptedDispatchPollMs: 30, pollIntervalMs: 15, maxRetryDrops: 0, enableFileInputFallback: false, affordanceWaitMs: 0 };
    await assert.rejects(() => rt.attachOrStageFiles([{ name: "obs_timeout.txt", content: "x" }], opts), /ATTACHMENT_FAILED/);
    assert.deepEqual([created, disconnected], [1, 1]);
    failObserve = true;
    await assert.rejects(() => rt.attachOrStageFiles([{ name: "obs_err.txt", content: "y" }], opts), /ATTACHMENT_FAILED/);
    assert.deepEqual([created, disconnected], [2, 2]);
    failObserve = false; armedThrow = false; const origCollect = rt.collectAttachmentChipEntries;
    rt.collectAttachmentChipEntries = () => { if (armedThrow) { armedThrow = false; throw new Error("poll_boom"); } return origCollect(); };
    await assert.rejects(() => rt.attachOrStageFiles([{ name: "obs_throw.txt", content: "z" }], opts), /poll_boom/);
    assert.deepEqual([created, disconnected], [3, 3]);
  } finally { if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin; if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc; }
});
