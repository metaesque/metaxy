import test from "node:test";
import assert from "node:assert/strict";

import { GeminiResponseActionBar } from "../../../../../lib/javascript/mxy/core/chromex/GeminiResponseActionBar.js";

const B3 = String.fromCharCode(96).repeat(3);
const B4 = String.fromCharCode(96).repeat(4);
const B5 = String.fromCharCode(96).repeat(5);
const B6 = String.fromCharCode(96).repeat(6);

test("test_findMaxBacktickRun_countsNested", () => {
  assert.equal(GeminiResponseActionBar.findMaxBacktickRun("plain text"), 0);
  assert.equal(GeminiResponseActionBar.findMaxBacktickRun("inline " + B3 + "js\nx\n" + B3), 3);
  assert.equal(GeminiResponseActionBar.findMaxBacktickRun("nested " + B5 + "text\nbody\n" + B5), 5);
});

test("test_wrapMarkdownFence_collisionSafe", () => {
  const simple = "Heading\n\n" + B3 + "python\nprint(1)\n" + B3;
  const wrapped4 = GeminiResponseActionBar.wrapMarkdownFence(simple);
  assert.equal(wrapped4, B4 + "markdown\n" + simple + "\n" + B4);

  const nested4 = "Outer\n" + B4 + "md\ninner\n" + B4;
  const wrapped5 = GeminiResponseActionBar.wrapMarkdownFence(nested4);
  assert.equal(wrapped5, B5 + "markdown\n" + nested4 + "\n" + B5);

  const nested5 = "Capture\n" + B5 + "text\n[FILE:a.py]\n" + B5;
  const wrapped6 = GeminiResponseActionBar.wrapMarkdownFence(nested5, { lang: "text" });
  assert.equal(wrapped6, B6 + "text\n" + nested5 + "\n" + B6);

  assert.equal(GeminiResponseActionBar.wrapMarkdownFence(""), B4 + "markdown\n" + B4);
});

test("test_extractRawMarkdown_turnAndDom", () => {
  assert.equal(GeminiResponseActionBar.extractRawMarkdown("  Line 1\r\nLine 2  "), "Line 1\nLine 2");
  assert.equal(
    GeminiResponseActionBar.extractRawMarkdown({ rawMarkdown: "## Title\nBody", rawVisibleText: "fallback" }),
    "## Title\nBody"
  );
  assert.equal(
    GeminiResponseActionBar.extractRawMarkdown({ rawVisibleText: "Visible body" }),
    "Visible body"
  );

  const makeMockNode = (tag, text, extra = {}) => ({
    tagName: tag,
    _text: text,
    children: [],
    removed: false,
    ...extra,
    get textContent() {
      return [this._text, ...this.children.filter((c) => !c.removed).map((c) => c.textContent)]
        .filter(Boolean)
        .join("\n");
    },
    set textContent(v) { this._text = String(v || ""); this.children = []; },
    remove() { this.removed = true; },
    contains(o) { return o === this || this.children.some((c) => c.contains?.(o)); },
    replaceWith(rep) { this._text = rep.textContent; this.children = []; },
  });
  const cloneTree = (src) => {
    const copy = makeMockNode(src.tagName, src._text, { role: src.role });
    copy.children = src.children.map((ch) => cloneTree(ch));
    copy.querySelectorAll = (sel) => {
      if (sel.includes("model-thoughts")) {
        return copy.children.filter((c) => c.tagName === "MODEL-THOUGHTS" || c.role === "hud");
      }
      if (sel === "code-block, pre") {
        return copy.children.filter((c) => c.tagName === "PRE");
      }
      return [];
    };
    return copy;
  };
  const thoughts = makeMockNode("MODEL-THOUGHTS", "Secret thought");
  const hudBar = makeMockNode("DIV", "Copy Raw MD", { role: "hud" });
  const pre = makeMockNode("PRE", "const x = 1;");
  const root = makeMockNode("DIV", "Summary line");
  root.children.push(thoughts, hudBar, pre);
  root.cloneNode = () => cloneTree(root);

  const extracted = GeminiResponseActionBar.extractRawMarkdown({ responseEl: root });
  assert.equal(thoughts.removed, false);
  assert.equal(hudBar.removed, false);
  assert.equal(extracted.includes("Secret thought"), false);
  assert.equal(extracted.includes("Copy Raw MD"), false);
  assert.equal(extracted.includes("Summary line"), true);
  assert.equal(extracted.includes(B3 + "\nconst x = 1;\n" + B3), true);
});

test("test_buildCopyPayload_rawAndFence", () => {
  const turn = { rawMarkdown: "Alpha\n" + B3 + "\ncode\n" + B3 };
  const raw = GeminiResponseActionBar.buildCopyPayload(turn, GeminiResponseActionBar.ACTION_IDS.COPY_RAW_MD);
  assert.equal(raw.empty, false);
  assert.equal(raw.text, turn.rawMarkdown);
  assert.ok(raw.byteLength >= turn.rawMarkdown.length);

  const fenced = GeminiResponseActionBar.buildCopyPayload(turn, GeminiResponseActionBar.ACTION_IDS.COPY_FENCE_4);
  assert.equal(fenced.empty, false);
  assert.equal(fenced.text.startsWith(B4 + "markdown\n"), true);
  assert.equal(fenced.text.endsWith("\n" + B4), true);
});

test("test_copyTextToClipboard_fallback", async () => {
  const written = [];
  const res1 = await GeminiResponseActionBar.copyTextToClipboard("hello", {
    nav: { clipboard: { async writeText(s) { written.push(s); } } },
  });
  assert.deepEqual(res1, { ok: true, method: "clipboard", chars: 5 });
  assert.deepEqual(written, ["hello"]);

  let appended = false;
  let removed = false;
  let selected = false;
  const mockDoc = {
    body: { appendChild() { appended = true; } },
    createElement() {
      return {
        value: "",
        style: {},
        focus() {},
        select() { selected = true; },
        remove() { removed = true; },
      };
    },
    execCommand(cmd) { return cmd === "copy"; },
  };
  const res2 = await GeminiResponseActionBar.copyTextToClipboard("fallback text", {
    nav: { clipboard: { async writeText() { throw new Error("denied"); } } },
    doc: mockDoc,
  });
  assert.deepEqual(res2, { ok: true, method: "execCommand", chars: 13 });
  assert.equal(appended, true);
  assert.equal(selected, true);
  assert.equal(removed, true);

  const res3 = await GeminiResponseActionBar.copyTextToClipboard("fail", { nav: null, doc: null });
  assert.equal(res3.ok, false);
  assert.equal(res3.method, "none");
});

test("test_buildActionDescriptors_flow", async () => {
  const copied = [];
  const nav = { clipboard: { async writeText(s) { copied.push(s); } } };
  const actions = GeminiResponseActionBar.buildActionDescriptors(
    { rawMarkdown: "Line A\n" + B4 + "\ninner\n" + B4 },
    { nav }
  );
  assert.equal(actions.length, 2);
  assert.equal(actions[0].label, "Copy Raw MD");
  assert.equal(actions[1].label, "Copy 4-Tick Fence");

  const r0 = await actions[0].copy();
  const r1 = await actions[1].copy();
  assert.equal(r0.ok, true);
  assert.equal(r1.ok, true);
  assert.equal(copied[0], "Line A\n" + B4 + "\ninner\n" + B4);
  assert.equal(copied[1].startsWith(B5 + "markdown\n"), true);

  const emptyActs = GeminiResponseActionBar.buildActionDescriptors({ rawMarkdown: "" }, { nav });
  const rEmpty = await emptyActs[0].copy();
  assert.equal(rEmpty.ok, false);
  assert.equal(rEmpty.empty, true);
});
