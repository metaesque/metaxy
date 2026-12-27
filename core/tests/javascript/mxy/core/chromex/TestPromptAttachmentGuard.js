import test from "node:test";
import assert from "node:assert/strict";
import { PromptAttachmentGuard } from "../../../../../lib/javascript/mxy/core/chromex/PromptAttachmentGuard.js";

function createMockDom({ promptText = "", chips = [] } = {}) {
  const winListeners = { keydown: [], click: [] };
  const docListeners = { keydown: [], click: [] };

  const makeEl = (tag, attrs = {}) => {
    const listeners = {};
    const attrMap = { ...attrs };
    const el = {
      tagName: String(tag || "div").toUpperCase(),
      id: attrs.id || "",
      type: "",
      title: attrs.title || "",
      textContent: attrs.textContent || "",
      innerText: attrs.innerText ?? attrs.textContent ?? "",
      style: { cssText: "" },
      parentNode: null,
      parentElement: null,
      children: [],
      focused: false,
      clicked: 0,
      getAttribute: (k) => (k in attrMap ? attrMap[k] : null),
      setAttribute: (k, v) => {
        attrMap[k] = String(v);
        if (k === "id") el.id = String(v);
      },
      appendChild(child) {
        child.parentNode = el;
        child.parentElement = el;
        el.children.push(child);
        return child;
      },
      remove() {
        if (el.parentNode) {
          el.parentNode.children = el.parentNode.children.filter((c) => c !== el);
          el.parentNode = null;
          el.parentElement = null;
        }
      },
      focus() {
        el.focused = true;
        doc.activeElement = el;
      },
      addEventListener(type, fn) {
        (listeners[type] = listeners[type] || []).push(fn);
      },
      click() {
        el.clicked += 1;
        const ev = {
          type: "click",
          target: el,
          defaultPrevented: false,
          stopped: false,
          preventDefault() { this.defaultPrevented = true; },
          stopPropagation() { this.stopped = true; },
          stopImmediatePropagation() { this.stopped = true; },
        };
        dispatchCapture("click", ev);
        if (!ev.stopped) {
          for (const fn of listeners.click || []) fn(ev);
        }
        return ev;
      },
      closest(sel) {
        const s = String(sel || "");
        if ((el === editor || el.parentElement === editor) && (s.includes("ql-editor") || s.includes("textbox"))) {
          return editor;
        }
        if (el === sendBtn && s.includes("send-button")) return sendBtn;
        for (let cur = el; cur; cur = cur.parentNode) {
          if (s.includes("wmc-gemx-root") && cur.id === "wmc-gemx-root") return cur;
          if (s.includes("data-gemx-injected") && cur.getAttribute?.("data-gemx-injected") === "1") return cur;
          if (s.includes("wmc-attach-guard") && cur.getAttribute?.("data-wmc-attach-guard") === "1") return cur;
        }
        return null;
      },
    };
    return el;
  };

  const body = makeEl("body");
  const editor = makeEl("div", {
    contenteditable: "true",
    textContent: promptText,
    innerText: promptText,
  });
  const sendBtn = makeEl("button", { "aria-label": "Send message" });
  const chipEls = chips.map((name) => makeEl("div", { "data-file-name": name, textContent: name }));

  const doc = {
    body,
    activeElement: editor,
    documentElement: makeEl("html"),
    createElement: (tag) => makeEl(tag),
    addEventListener(type, fn) {
      (docListeners[type] = docListeners[type] || []).push(fn);
    },
    removeEventListener(type, fn) {
      docListeners[type] = (docListeners[type] || []).filter((f) => f !== fn);
    },
    querySelector(sel) {
      const s = String(sel || "");
      if (s.includes("ql-editor")) return editor;
      if (s.includes("send-button")) return sendBtn;
      return null;
    },
    querySelectorAll(sel) {
      const s = String(sel || "");
      if (s.includes("uploader-file-preview")) return chipEls;
      if (s.includes("send-button")) return [sendBtn];
      return [];
    },
  };

  const win = {
    location: { pathname: "/app/chat_b8" },
    addEventListener(type, fn) {
      (winListeners[type] = winListeners[type] || []).push(fn);
    },
    removeEventListener(type, fn) {
      winListeners[type] = (winListeners[type] || []).filter((f) => f !== fn);
    },
  };

  const dispatchCapture = (type, ev) => {
    for (const fn of [...(winListeners[type] || []), ...(docListeners[type] || [])]) {
      fn(ev);
      if (ev.immediateStopped) break;
    }
    return ev;
  };

  return { doc, win, body, editor, sendBtn, makeEl, dispatchCapture };
}

test("test_stripIgnoredRegions_fencesQuotesKv", () => {
  const tick3 = "`".repeat(3);
  const raw = [
    "Review the architecture notes.",
    "> I have attached quoted_draft.pdf",
    `${tick3}markdown`,
    "I have attached fenced_example.json",
    "see attached inside_code.py",
    tick3,
    "[WMC-KV-PAD chat=c1 anchor_turn=1: 01=abcdef]",
    "[WMC-FILE-PAD id=F1 file=P2.10_pack.txt: 1=112233]",
    "[KV-ACK: T1#01=abcdef]",
    "Actual user question at bottom.",
  ].join("\n");

  const stripped = PromptAttachmentGuard.stripIgnoredRegions(raw);
  assert.equal(stripped.includes("quoted_draft.pdf"), false);
  assert.equal(stripped.includes("fenced_example.json"), false);
  assert.equal(stripped.includes("P2.10_pack.txt"), false);
  assert.equal(stripped.includes("KV-ACK"), false);
  assert.match(stripped, /Actual user question at bottom\./);
});

test("test_normalizeAttachmentToken_wrappers", () => {
  assert.deepEqual(
    PromptAttachmentGuard.normalizeAttachmentToken("common__data__vendor_targets.json.txt"),
    { full: "vendor_targets.json", stem: "vendor_targets", truncated: false }
  );
  assert.deepEqual(
    PromptAttachmentGuard.normalizeAttachmentToken("chatx/lib/javascript/mxy/chatx/GemxHudView.js#mount"),
    { full: "gemxhudview.js", stem: "gemxhudview", truncated: false }
  );
  assert.deepEqual(
    PromptAttachmentGuard.normalizeAttachmentToken("P2.10_B8-at_78..."),
    { full: "p2.10_b8-at_78", stem: "p2.10_b8-at_78", truncated: true }
  );
  assert.deepEqual(
    PromptAttachmentGuard.normalizeAttachmentToken("'P2.10_B8-at_78\u2026'"),
    { full: "p2.10_b8-at_78", stem: "p2.10_b8-at_78", truncated: true }
  );
  assert.deepEqual(
    PromptAttachmentGuard.normalizeAttachmentToken("missing_report.pdf."),
    { full: "missing_report.pdf", stem: "missing_report", truncated: false }
  );
  assert.deepEqual(
    PromptAttachmentGuard.normalizeAttachmentToken("'missing_report.pdf.'"),
    { full: "missing_report.pdf", stem: "missing_report", truncated: false }
  );
  assert.deepEqual(
    PromptAttachmentGuard.normalizeAttachmentToken("todo__lib____init__.py?raw=1#L10"),
    { full: "__init__.py", stem: "__init__", truncated: false }
  );
});

test("test_editDistance_and_candidateMatch", () => {
  assert.equal(PromptAttachmentGuard.editDistance("vendor_targets", "vendor_target"), 1);
  assert.equal(PromptAttachmentGuard.editDistance("same", "same"), 0);

  assert.equal(
    PromptAttachmentGuard.doesCandidateMatchClaim(
      "vendor_targets.json",
      "common__data__vendor_targets.json.txt"
    ),
    true
  );
  assert.equal(
    PromptAttachmentGuard.doesCandidateMatchClaim(
      "PromptAtachmentGuard.js",
      "PromptAttachmentGuard.js"
    ),
    true
  );
  assert.equal(
    PromptAttachmentGuard.doesCandidateMatchClaim(
      "SprintController.js",
      "SprintControl..."
    ),
    true
  );
  assert.equal(
    PromptAttachmentGuard.doesCandidateMatchClaim("AlphaModule.js", "OmegaService.py"),
    false
  );
});

test("test_extractAttachmentClaims_namedUnnamed", () => {
  const named = PromptAttachmentGuard.extractAttachmentClaims(
    "I have attached budget_2026.xlsx and see attached core/Makefile. Also check attached file notes_v2.md.",
    0
  );
  assert.deepEqual(
    named.map((c) => c.name),
    ["budget_2026.xlsx", "core/Makefile", "notes_v2.md"]
  );

  const unnamedZero = PromptAttachmentGuard.extractAttachmentClaims(
    "Please see the attached screenshot for the layout bug.",
    0
  );
  assert.equal(unnamedZero.length, 1);
  assert.equal(unnamedZero[0].kind, "unnamed");

  const unnamedWithChip = PromptAttachmentGuard.extractAttachmentClaims(
    "Please see the attached screenshot for the layout bug.",
    1
  );
  assert.equal(unnamedWithChip.length, 0);
});

test("test_extractAttachmentClaims_multiFileLists", () => {
  const twoCoord = PromptAttachmentGuard.extractAttachmentClaims(
    "I have attached config.json and missing_report.pdf.",
    1
  );
  assert.deepEqual(
    twoCoord.map((c) => c.name),
    ["config.json", "missing_report.pdf"]
  );

  const threePlural = PromptAttachmentGuard.extractAttachmentClaims(
    "Please review attached files a.md, b.csv, and c.py for schema parity.",
    0
  );
  assert.deepEqual(
    threePlural.map((c) => c.name),
    ["a.md", "b.csv", "c.py"]
  );

  const colonList = PromptAttachmentGuard.extractAttachmentClaims(
    "Attached: alpha.json, beta.py, and 'gamma_spec.md'.",
    0
  );
  assert.deepEqual(
    colonList.map((c) => c.name),
    ["alpha.json", "beta.py", "gamma_spec.md"]
  );

  const proseConj = PromptAttachmentGuard.extractAttachmentClaims(
    "I have attached config.json and please check the logs. Also config.json, and old.py is not attached.",
    1
  );
  assert.deepEqual(
    proseConj.map((c) => c.name),
    ["config.json"]
  );

  const domAndNeg = PromptAttachmentGuard.extractAttachmentClaims(
    "Once listener is attached: window.js handles events. I have not attached file debug.log.",
    0
  );
  assert.deepEqual(domAndNeg, []);
});

test("test_evaluatePrompt_fuzzyAndNegations", () => {
  const okTechProse = PromptAttachmentGuard.evaluatePrompt(
    "Capture-phase listener is attached to document. I have not attached extra logs.",
    { chipLabels: [], registryNames: [] }
  );
  assert.equal(okTechProse.ok, true);
  assert.equal(okTechProse.shouldWarn, false);

  const missingNamed = PromptAttachmentGuard.evaluatePrompt(
    "I have attached config.json and missing_report.pdf.",
    { chipLabels: ["app__config.json.txt"], registryNames: [] }
  );
  assert.equal(missingNamed.shouldWarn, true);
  assert.deepEqual(missingNamed.missingNames, ["missing_report.pdf"]);

  const matchedRegistry = PromptAttachmentGuard.evaluatePrompt(
    "See attached vendor_targets.json for the MV3 list.",
    { chipLabels: [], registryNames: ["core/data/vendor_targets.json"] }
  );
  assert.equal(matchedRegistry.ok, true);
  assert.equal(matchedRegistry.shouldWarn, false);
});

test("test_collectAvailableAttachments_domReg", () => {
  const { doc, win } = createMockDom({
    promptText: "See attached GemxConfig.js",
    chips: ["live_chip.txt"],
  });
  const reg = new Map([
    [
      "pack_1",
      {
        name: "handoff_pack.txt",
        manifestEntries: [{ rel_path: "chatx/lib/javascript/mxy/chatx/GemxConfig.js" }],
      },
    ],
  ]);
  const guard = new PromptAttachmentGuard({ doc, win, uploadedRegistry: reg });
  const avail = guard.collectAvailableAttachments();
  assert.deepEqual(avail.chipLabels, ["live_chip.txt"]);
  assert.ok(avail.registryNames.includes("chatx/lib/javascript/mxy/chatx/GemxConfig.js"));
  assert.equal(guard.inspectCurrentComposer().ok, true);
});

test("test_install_interceptsEnterAndSendClick", () => {
  const { doc, win, body, editor, sendBtn, dispatchCapture } = createMockDom({
    promptText: "I have attached missing_spec.md for review.",
    chips: [],
  });
  const guard = new PromptAttachmentGuard({ doc, win });
  guard.install();

  const shiftEnter = dispatchCapture("keydown", {
    key: "Enter",
    shiftKey: true,
    target: editor,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(shiftEnter.defaultPrevented, false);
  assert.equal(body.children.length, 0);

  const plainEnter = dispatchCapture("keydown", {
    key: "Enter",
    shiftKey: false,
    target: editor,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(plainEnter.defaultPrevented, true);
  assert.equal(editor.innerText, "I have attached missing_spec.md for review.");
  assert.equal(body.children.length, 1);
  assert.equal(body.children[0].id, PromptAttachmentGuard.MODAL_ID);

  guard.dismissModal(true);
  assert.equal(body.children.length, 0);
  assert.equal(editor.focused, true);

  const clickEv = sendBtn.click();
  assert.equal(clickEv.defaultPrevented, true);
  assert.equal(body.children.length, 1);
  guard.uninstall();
  assert.equal(body.children.length, 0);
});

test("test_flow_modalEscapeVsEnterForceSubmit", async () => {
  const forcedPayloads = [];
  let cancelledCount = 0;
  const { doc, win, body, editor, dispatchCapture } = createMockDom({
    promptText: "Please see the attached screenshot.",
    chips: [],
  });
  const guard = new PromptAttachmentGuard({
    doc,
    win,
    onCancel: () => { cancelledCount += 1; },
    onForceSubmit: async (pending) => { forcedPayloads.push(pending.verdict.promptText); },
  });
  guard.install();

  const triggerSend = () =>
    dispatchCapture("keydown", {
      key: "Enter",
      target: editor,
      preventDefault() {},
      stopPropagation() {},
      stopImmediatePropagation() { this.immediateStopped = true; },
    });

  triggerSend();
  assert.equal(body.children.length, 1);

  dispatchCapture("keydown", {
    key: "Escape",
    target: body.children[0],
    preventDefault() {},
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(body.children.length, 0);
  assert.equal(cancelledCount, 1);

  triggerSend();
  assert.equal(body.children.length, 1);
  dispatchCapture("keydown", {
    key: "Enter",
    target: body.children[0],
    preventDefault() {},
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(body.children.length, 0);
  assert.deepEqual(forcedPayloads, ["Please see the attached screenshot."]);
  guard.uninstall();
});

test("test_install_bypassesUntrustedAndYolo", () => {
  let yoloActive = true;
  const { doc, win, body, editor, makeEl, dispatchCapture } = createMockDom({
    promptText: "I have attached unattached.pdf",
    chips: [],
  });
  const guard = new PromptAttachmentGuard({
    doc,
    win,
    shouldBypass: () => yoloActive,
  });
  guard.install();

  const yoloEv = dispatchCapture("keydown", {
    key: "Enter",
    target: editor,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(yoloEv.defaultPrevented, false);
  assert.equal(body.children.length, 0);

  yoloActive = false;
  const syntheticEv = dispatchCapture("keydown", {
    key: "Enter",
    isTrusted: false,
    target: editor,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(syntheticEv.defaultPrevented, false);

  win.__WMC_GEMX_REPLAYING_SEND__ = true;
  const winReplayEv = dispatchCapture("keydown", {
    key: "Enter",
    metaKey: true,
    target: editor,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(winReplayEv.defaultPrevented, false);
  win.__WMC_GEMX_REPLAYING_SEND__ = false;

  doc.documentElement.setAttribute("data-wmc-gemx-replaying-send", "1");
  const attrReplayEv = dispatchCapture("keydown", {
    key: "Enter",
    ctrlKey: true,
    target: editor,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(attrReplayEv.defaultPrevented, false);
  doc.documentElement.setAttribute("data-wmc-gemx-replaying-send", "0");

  const hudRoot = makeEl("div", { id: "wmc-gemx-root" });
  const hudInput = hudRoot.appendChild(makeEl("input"));
  const hudEv = dispatchCapture("keydown", {
    key: "Enter",
    target: hudInput,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(hudEv.defaultPrevented, false);

  const outsideInput = makeEl("input");
  const outsideEv = dispatchCapture("keydown", {
    key: "Enter",
    target: outsideInput,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(outsideEv.defaultPrevented, false);
  assert.equal(body.children.length, 0);

  const modEnterEv = dispatchCapture("keydown", {
    key: "Enter",
    metaKey: true,
    target: editor,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() { this.immediateStopped = true; },
  });
  assert.equal(modEnterEv.defaultPrevented, true);
  assert.equal(body.children.length, 1);
  guard.uninstall();
});
