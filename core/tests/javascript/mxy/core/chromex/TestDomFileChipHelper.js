import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { DomFileChipHelper } from "../../../../../lib/javascript/mxy/core/chromex/DomFileChipHelper.js";

const NATIVE_FN_STR = Function.prototype.toString;

function makeChipMockNode(tagName, attrs = {}, text = "", parent = null) {
  const node = {
    nodeType: 1,
    tagName: String(tagName || "DIV").toUpperCase(),
    id: attrs.id || "",
    attrs: { ...attrs },
    _text: String(text || ""),
    hidden: Boolean(attrs.hidden),
    disabled: Boolean(attrs.disabled),
    isConnected: attrs.isConnected !== false,
    style: { ...(attrs.style || {}) },
    parentElement: parent,
    children: [],
    childNodes: [],
    get textContent() {
      return [this._text, ...this.children.map((c) => c.textContent)].filter(Boolean).join(" ").trim();
    },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null; },
    closest(sel) {
      const parts = String(sel || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      for (let cur = this; cur; cur = cur.parentElement) {
        const tag = cur.tagName.toLowerCase();
        const cls = String(cur.attrs.class || "").toLowerCase();
        for (const p of parts) {
          if (p.startsWith("#") && cur.id.toLowerCase() === p.slice(1)) return cur;
          if (p.startsWith(".") && cls.split(/\s+/).includes(p.slice(1))) return cur;
          if (p === "[data-gemx-injected]" && cur.hasAttribute("data-gemx-injected")) return cur;
          if (p === tag) return cur;
        }
      }
      return null;
    },
    contains(other) {
      for (let c = other; c; c = c.parentElement) if (c === this) return true;
      return false;
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const s = String(sel || "").toLowerCase();
      const out = [];
      const walk = (n) => {
        for (const ch of n.children) {
          const tag = ch.tagName.toLowerCase();
          const cls = String(ch.attrs.class || "").toLowerCase();
          const aria = String(ch.attrs["aria-label"] || "").toLowerCase();
          const hit =
            (s.includes(tag) && tag !== "div") ||
            (s.includes("remove") && aria.includes("remove")) ||
            (s.includes("upload") && aria.includes("upload")) ||
            (s.includes("xapfileselectordropzone") && ch.hasAttribute("xapfileselectordropzone")) ||
            (s.includes("input[type='file']") && tag === "input" && ch.attrs.type === "file") ||
            (s.includes("file-chip") && cls.includes("file-chip")) ||
            (s.includes("spinner") && cls.includes("spinner")) ||
            (s.includes("span, div, a") && ["span", "div", "a"].includes(tag));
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

test("test_toSafeUploadName", () => {
  assert.equal(DomFileChipHelper.toSafeUploadName("dir/sub/config.json"), "config.json.txt");
  assert.equal(DomFileChipHelper.toSafeUploadName("graph.DOT"), "graph.DOT.txt");
  assert.equal(DomFileChipHelper.toSafeUploadName("notes.md"), "notes.md");
  assert.equal(DomFileChipHelper.toSafeUploadName("  "), "attachment.txt");
});

test("test_extractUploadStem", () => {
  assert.equal(DomFileChipHelper.extractUploadStem("schema.json.txt"), "schema");
  assert.equal(DomFileChipHelper.extractUploadStem("dag.dot.txt"), "dag");
  assert.equal(DomFileChipHelper.extractUploadStem("pack_b1.txt"), "pack_b1");
});

test("test_doesChipEntryMatchSpec", () => {
  const spec = { safeName: "sprint_finisher_b1_pack.txt", stem: "sprint_finisher_b1_pack" };
  assert.equal(DomFileChipHelper.doesChipEntryMatchSpec("sprint_finisher_b1_pack.txt TXT", spec), true);
  assert.equal(DomFileChipHelper.doesChipEntryMatchSpec("sprint_...pack.txt", spec), true);
  assert.equal(DomFileChipHelper.doesChipEntryMatchSpec("sprint_fin...TXT", spec), true);
  assert.equal(DomFileChipHelper.doesChipEntryMatchSpec("sprint...TXT", spec, { unique: true }), true);
  assert.equal(DomFileChipHelper.doesChipEntryMatchSpec("sprint...TXT", spec, { unique: false }), false);
  const retrySpec = { safeName: "sprint_pack_try2.txt", stem: "sprint_pack_try2" };
  assert.equal(DomFileChipHelper.doesChipEntryMatchSpec("sprint_pack...", retrySpec), false);
});

test("test_hasNewChipForSpec", () => {
  assert.equal(
    DomFileChipHelper.hasNewChipForSpec(["alpha.txt"], ["alpha.txt", "beta_pack...TXT"], "beta_pack_v1.txt"),
    true
  );
  assert.equal(
    DomFileChipHelper.hasNewChipForSpec(["beta_pack.txt"], ["beta_pack.txt"], "beta_pack.txt"),
    false
  );
});

test("test_findMissingSpecsAgainstChips", () => {
  const missing = DomFileChipHelper.findMissingSpecsAgainstChips(
    ["alpha_long_pack.txt", "beta_long_pack.txt"],
    ["alpha_long...TXT"]
  );
  assert.equal(missing.length, 1);
  assert.equal(missing[0].safeName, "beta_long_pack.txt");

  const verified = DomFileChipHelper.findMissingSpecsAgainstChips(
    ["short.txt"],
    ["opaque_chip"],
    [{ safeKey: "short.txt", entry: "opaque_chip", minCount: 1 }]
  );
  assert.equal(verified.length, 0);
});

test("test_hasUploadAffordanceInDoc", () => {
  const root = makeChipMockNode("body");
  const inputArea = makeChipMockNode("input-container", {}, "", root);
  const upBtn = makeChipMockNode("button", { "aria-label": "Upload file" }, "Upload", inputArea);
  const doc = {
    body: root,
    querySelector: (s) => (String(s).includes("input-container") ? inputArea : null),
    querySelectorAll: (s) => root.querySelectorAll(s),
  };
  assert.equal(DomFileChipHelper.hasUploadAffordanceInDoc(doc, () => true), true);
  upBtn.disabled = true;
  assert.equal(DomFileChipHelper.hasUploadAffordanceInDoc(doc, () => true), false);
  makeChipMockNode("div", { xapfileselectordropzone: "" }, "", inputArea);
  assert.equal(DomFileChipHelper.hasUploadAffordanceInDoc(doc, () => true), true);
});

test("test_collectAttachmentChips", () => {
  const root = makeChipMockNode("body");
  const inputArea = makeChipMockNode("input-container", {}, "", root);
  const chip = makeChipMockNode("uploader-file-preview", {}, "pack_b1.txt", inputArea);
  makeChipMockNode("button", { "aria-label": "Remove file pack_b1.txt" }, "x", chip);
  const inj = makeChipMockNode("div", { "data-gemx-injected": "1" }, "", inputArea);
  makeChipMockNode("uploader-file-preview", {}, "ignored_gemx.txt", inj);

  const doc = {
    body: root,
    querySelector: (s) => (String(s).includes("input-container") ? inputArea : null),
    querySelectorAll: (s) => root.querySelectorAll(s),
  };
  const res = DomFileChipHelper.collectAttachmentChips(doc);
  assert.equal(res.topChipCount, 1);
  assert.equal(res.entries.length, 1);
  assert.equal(res.entries[0].includes("pack_b1.txt"), true);
});

test("test_collectPriorityDropTargets", () => {
  const root = makeChipMockNode("body");
  const inputArea = makeChipMockNode("input-container", {}, "", root);
  const dz = makeChipMockNode("div", { xapfileselectordropzone: "" }, "", inputArea);
  const editor = makeChipMockNode("div", { class: "ql-editor" }, "", inputArea);
  const doc = {
    body: root,
    querySelectorAll: (s) => root.querySelectorAll(s),
  };
  const targets = DomFileChipHelper.collectPriorityDropTargets(doc, editor);
  assert.equal(targets[0], dz);
  assert.equal(targets[targets.length - 1], editor);
});

test("test_getMainWorldBootstraps", () => {
  const stages = DomFileChipHelper.getMainWorldBootstraps();
  assert.equal(stages.length, 4);
  const sandbox = { window: {}, document: { body: makeChipMockNode("body"), querySelector: () => null, querySelectorAll: () => [] } };
  sandbox.window.document = sandbox.document;
  for (const fn of stages) {
    vm.runInNewContext("(" + NATIVE_FN_STR.call(fn) + ")()", sandbox);
  }
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  assert.equal(rt.toSafeUploadName("a/b.json"), "b.json.txt");
  assert.equal(rt.extractUploadStem("b.json.txt"), "b");
  assert.equal(rt.isFileUploadInProgress(), false);
  assert.equal(rt.findMissingFilesInDom(["missing.txt"]).length, 1);

  const sandbox2 = { window: {}, document: sandbox.document };
  sandbox2.window.document = sandbox.document;
  vm.runInNewContext("(" + DomFileChipHelper.getMainWorldBootstrap().toString() + ")()", sandbox2);
  assert.equal(typeof sandbox2.window.__WMC_GEMINI_RUNTIME__.findMissingSpecsAgainstChips, "function");

  const localRt = DomFileChipHelper.installInCurrentContext({});
  assert.equal(localRt.toSafeUploadName("x.dot"), "x.dot.txt");
});
