import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {
  GeminiUiAnomalySerializer,
  serializeUiAnomalySnapshot,
} from "../../../../../lib/javascript/mxy/core/chromex/GeminiUiAnomalySerializer.js";

class MockSnapshotEl {
  constructor(tagName, attrs = {}, text = "", rect = null) {
    this.tagName = String(tagName || "DIV").toUpperCase();
    this.attrs = { ...attrs };
    this._text = String(text || "");
    this.children = [];
    this.parent = null;
    this.visible = true;
    this.displayContents = Boolean(attrs.displayContents);
    this.disabled = Boolean(attrs.disabled !== undefined);
    this._rect = rect || { left: 12, top: 24, width: 160, height: 32 };
  }

  get parentElement() {
    return this.parent;
  }

  get attributes() {
    return Object.entries(this.attrs).map(([name, value]) => ({ name, value: String(value) }));
  }

  get textContent() {
    const parts = [];
    if (this._text) parts.push(this._text);
    for (const c of this.children) parts.push(c.textContent);
    return parts.join(" ").trim();
  }

  appendChild(child) {
    child.parent = this;
    this.children.push(child);
    return child;
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? String(this.attrs[name]) : null;
  }

  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name);
  }

  getBoundingClientRect() {
    if (!this.visible || this.displayContents) return { left: 0, top: 0, width: 0, height: 0 };
    return this._rect;
  }

  matchesSingle(rawSel) {
    const sel = rawSel.trim();
    if (sel.includes(" ") && !sel.startsWith("[")) {
      const toks = sel.split(/\s+/);
      if (toks.length === 2 && this.matchesSingle(toks[1])) {
        for (let p = this.parent; p; p = p.parent) if (p.matchesSingle(toks[0])) return true;
      }
      return false;
    }
    const cls = String(this.attrs.class || "").split(/\s+/);
    if (sel === "div.ql-editor") return this.tagName === "DIV" && cls.includes("ql-editor");
    if (sel === "button.send-button") return this.tagName === "BUTTON" && cls.includes("send-button");
    if (sel === "a[aria-label]") return this.tagName === "A" && this.hasAttribute("aria-label");
    if (sel === "button[aria-label]") return this.tagName === "BUTTON" && this.hasAttribute("aria-label");
    if (sel === "[data-test-id]") return this.hasAttribute("data-test-id");
    if (sel.startsWith(".")) return cls.includes(sel.slice(1));
    const roleMatch = sel.match(/^\[role="([^"]+)"\]$/i);
    if (roleMatch) return String(this.attrs.role || "").toLowerCase() === roleMatch[1].toLowerCase();
    if (/^[a-z0-9-]+$/i.test(sel)) return this.tagName === sel.toUpperCase();
    return false;
  }

  querySelectorAll(selectorList) {
    const parts = String(selectorList).split(",").map((s) => s.trim()).filter(Boolean);
    const out = [];
    const visit = (node) => {
      for (const ch of node.children) {
        if (parts.some((p) => ch.matchesSingle(p))) out.push(ch);
        visit(ch);
      }
    };
    visit(this);
    return out;
  }
}

test("GeminiUiAnomalySerializer enforces <= 8 KB cap and strips 100% of chat, composer, attachment, unselected pt-tile, and email strings", () => {
  const doc = new MockSnapshotEl("document");
  const header = doc.appendChild(new MockSnapshotEl("header"));
  header.appendChild(
    new MockSnapshotEl("a", { "aria-label": "Google Account: Wade Holst (secret.account@example.org)" }, "Account")
  );

  const uQuery = doc.appendChild(new MockSnapshotEl("user-query", {}, "CONFIDENTIAL_USER_PROMPT_PAYLOAD"));
  uQuery.appendChild(new MockSnapshotEl("button", { "aria-label": "Edit secret prompt" }, "CONFIDENTIAL_BTN"));
  const mResp = doc.appendChild(new MockSnapshotEl("model-response", {}, "CONFIDENTIAL_MODEL_PROSE_OUTPUT"));
  mResp.appendChild(new MockSnapshotEl("model-thoughts", {}, "CONFIDENTIAL_THOUGHT_STREAM"));

  doc.appendChild(
    new MockSnapshotEl(
      "uploader-file-preview",
      { "data-test-id": "attachment-chip", "aria-label": "private_bank_statement.pdf" },
      "private_bank_statement.pdf"
    )
  );

  doc.appendChild(new MockSnapshotEl("button", { class: "pt-tile", "data-test-id": "tile-unselected" }, "He"));
  doc.appendChild(
    new MockSnapshotEl("button", { class: "pt-tile is-selected", "data-test-id": "tile-selected" }, "C")
  );

  const rich = doc.appendChild(new MockSnapshotEl("rich-textarea"));
  rich.appendChild(
    new MockSnapshotEl(
      "div",
      { class: "ql-editor", contenteditable: "true", "aria-label": "UNSENT_SECRET_DRAFT" },
      "UNSENT_SECRET_DRAFT_BODY"
    )
  );

  for (let i = 0; i < 120; i++) {
    doc.appendChild(
      new MockSnapshotEl(
        "button",
        {
          "data-test-id": "ctrl-btn-" + String(i),
          class: "mdc-button extra-class-a extra-class-b extra-class-c",
          "aria-label": "ControlButton_" + String(i) + "_" + "X".repeat(140),
        },
        "ControlButton_" + String(i) + "_" + "Y".repeat(140)
      )
    );
  }

  const snap = serializeUiAnomalySnapshot(doc, {
    reason: "unverified_picker",
    pageState: "IDLE",
    maxBytes: 4096,
  });
  const json = JSON.stringify(snap);
  const byteLen = Buffer.byteLength(json, "utf8");

  assert.ok(byteLen <= 4096, `Expected <= 4096 bytes, got ${byteLen}`);
  assert.equal(snap.truncated, true);
  assert.equal(snap.turnCounts.user, 1);
  assert.equal(snap.turnCounts.model, 1);
  assert.equal(json.includes("CONFIDENTIAL_"), false);
  assert.equal(json.includes("private_bank_statement"), false);
  assert.equal(json.includes("UNSENT_SECRET_DRAFT"), false);
  assert.equal(json.includes("secret.account@example.org"), false);
  assert.equal(json.includes("[redacted-email]"), true);
  assert.equal(json.includes("tile-unselected"), false);
  assert.equal(json.includes("tile-selected"), true);

  for (const n of snap.nodes) {
    if (n.label) assert.ok(n.label.length <= 80);
  }
});

test("GeminiUiAnomalySerializer handles null documents, surrogate UTF-8 byte counting, and zero-closure VM bootstrap", () => {
  const emptySnap = GeminiUiAnomalySerializer.serializeUiAnomalySnapshot(null, { reason: "empty_check" });
  assert.equal(emptySnap.nodes.length, 0);
  assert.equal(emptySnap.turnCounts.user, 0);
  assert.equal(GeminiUiAnomalySerializer.utf8ByteLength("📊"), 4);

  const doc = new MockSnapshotEl("document");
  doc.appendChild(new MockSnapshotEl("button", { "data-test-id": "vm-btn", "aria-label": "Send" }, "Send"));

  const sandbox = {
    document: doc,
    window: {
      __WMC_GEMINI_RUNTIME__: {
        getPageState: () => "THINKING",
      },
    },
  };
  const bootSrc = "(" + GeminiUiAnomalySerializer.getMainWorldBootstrap().toString() + ")()";
  vm.runInNewContext(bootSrc, sandbox);

  const vmSnap = sandbox.window.__WMC_GEMINI_RUNTIME__.serializeUiAnomalySnapshot({ reason: "vm_test" });
  assert.equal(vmSnap.pageState, "THINKING");
  assert.equal(vmSnap.reason, "vm_test");
  assert.equal(vmSnap.nodes.length, 1);
  assert.equal(vmSnap.nodes[0].dataTestId, "vm-btn");
});

test("test_classifyNodePriority_buckets", () => {
  const doc = new MockSnapshotEl("document");
  const sw = doc.appendChild(new MockSnapshotEl("bard-mode-switcher", { class: "sparkle-in-header mode-picker-in-header" }));
  const swBtn = sw.appendChild(new MockPillOrSnapBtn());
  const ov = doc.appendChild(new MockSnapshotEl("div", { class: "cdk-overlay-pane" }));
  const menuIt = ov.appendChild(new MockSnapshotEl("gem-menu-item", { role: "menuitemradio" }, "High"));
  const editor = doc.appendChild(new MockSnapshotEl("div", { class: "ql-editor", contenteditable: "true" }, "Draft"));
  const sidenav = doc.appendChild(new MockSnapshotEl("side-navigation-v2"));
  const closeSidebar = sidenav.appendChild(new MockSnapshotEl("button", { "aria-label": "Close sidebar", "aria-expanded": "true" }));
  const navEntry = sidenav.appendChild(new MockSnapshotEl("a", { class: "gem-nav-list-item", "aria-label": "Library" }, "Library"));
  const header = doc.appendChild(new MockSnapshotEl("header"));

  assert.equal(GeminiUiAnomalySerializer.classifyNodePriority(sw), 0);
  assert.equal(GeminiUiAnomalySerializer.classifyNodePriority(swBtn), 0);
  assert.equal(GeminiUiAnomalySerializer.classifyNodePriority(ov), 0);
  assert.equal(GeminiUiAnomalySerializer.classifyNodePriority(menuIt), 0);
  assert.equal(GeminiUiAnomalySerializer.classifyNodePriority(editor), 1);
  assert.equal(GeminiUiAnomalySerializer.classifyNodePriority(closeSidebar), 1);
  assert.equal(GeminiUiAnomalySerializer.classifyNodePriority(header), 2);
  assert.equal(GeminiUiAnomalySerializer.classifyNodePriority(navEntry), 3);

  function MockPillOrSnapBtn() {
    return new MockSnapshotEl("button", { "aria-label": "Open mode picker, currently 4 Neon High" }, "4 Neon");
  }
});

test("test_serializeUiAnomalySnapshot_mobile", () => {
  const doc = new MockSnapshotEl("document");
  const chatApp = doc.appendChild(new MockSnapshotEl("chat-app", { class: "lr26 mobile" }));
  const sidenav = chatApp.appendChild(new MockSnapshotEl("side-navigation-v2"));
  sidenav.appendChild(new MockSnapshotEl("button", { "aria-label": "Close sidebar", "aria-expanded": "true" }, "Close sidebar"));
  const overflow = sidenav.appendChild(new MockSnapshotEl("div", { class: "overflow-container", "data-test-id": "overflow-container" }, "Nav"));
  for (let i = 0; i < 36; i++) {
    overflow.appendChild(new MockSnapshotEl("gem-nav-list-item", { "data-test-id": `nav-${i}-side-nav-entry-button` }, `Item ${i}`));
    overflow.appendChild(new MockSnapshotEl("a", { class: "gem-nav-list-item", "aria-label": `Nav item ${i}` }, `Nav item ${i}`));
  }

  const mainEl = chatApp.appendChild(new MockSnapshotEl("main", { class: "chat-app" }));
  const menuTag = mainEl.appendChild(new MockSnapshotEl("chat-app-side-nav-menu-button", { displayContents: true }));
  const pillUi = menuTag.appendChild(new MockSnapshotEl("div", { class: "side-nav-menu-button with-pill-ui", "data-test-id": "chat-app", displayContents: true }));
  const switcher = pillUi.appendChild(new MockSnapshotEl("bard-mode-switcher", { class: "sparkle-in-header mode-picker-in-header", displayContents: true }));
  const gemBtn = switcher.appendChild(new MockSnapshotEl("gem-button", { "data-test-id": "bard-mode-menu-button", displayContents: true }));
  const modeBtn = gemBtn.appendChild(new MockSnapshotEl("button", { "aria-label": "Open mode picker, currently 4 Neon High" }));
  modeBtn.appendChild(new MockSnapshotEl("span", { class: "picker-primary-text" }, "4 Neon"));
  modeBtn.appendChild(new MockSnapshotEl("span", { class: "picker-secondary-text" }, "High"));

  const overlay = doc.appendChild(new MockSnapshotEl("div", { class: "cdk-overlay-container" }));
  const pane = overlay.appendChild(new MockSnapshotEl("div", { class: "cdk-overlay-pane" }));
  const menu = pane.appendChild(new MockSnapshotEl("gem-menu", { role: "menu" }));
  menu.appendChild(new MockSnapshotEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "4 Neon"));

  const inputBox = mainEl.appendChild(new MockSnapshotEl("input-container"));
  const rich = inputBox.appendChild(new MockSnapshotEl("rich-textarea"));
  rich.appendChild(new MockSnapshotEl("div", { class: "ql-editor", contenteditable: "true" }, "SECRET_COMPOSER_DRAFT"));
  inputBox.appendChild(new MockSnapshotEl("button", { class: "send-button", "aria-label": "Send message" }, "Send"));

  const snap = serializeUiAnomalySnapshot(doc, {
    reason: "live_ui_selftest_failure:picker_roundtrip",
    pageState: "IDLE",
    maxNodes: 30,
  });

  assert.equal(snap.nodes.length, 30);
  assert.equal(snap.truncated, true);
  const tags = snap.nodes.map((n) => n.tag);
  assert.equal(tags.includes("bard-mode-switcher"), true);
  assert.equal(tags.includes("chat-app-side-nav-menu-button"), true);
  assert.equal(tags.includes("gem-menu"), true);
  assert.equal(tags.includes("gem-menu-item"), true);

  const swNode = snap.nodes.find((n) => n.tag === "bard-mode-switcher");
  assert.equal(swNode?.visible, true);
  const closeNode = snap.nodes.find((n) => n.aria?.["aria-label"] === "Close sidebar");
  assert.equal(closeNode?.aria?.["aria-expanded"], "true");
  const qlNode = snap.nodes.find((n) => n.classes?.includes("ql-editor"));
  assert.equal(qlNode?.redactedComposer, true);
  assert.equal(qlNode?.label, undefined);

  const firstNavIdx = snap.nodes.findIndex((n) => n.tag === "gem-nav-list-item" || n.classes?.includes("gem-nav-list-item"));
  const swIdx = snap.nodes.findIndex((n) => n.tag === "bard-mode-switcher");
  const qlIdx = snap.nodes.findIndex((n) => n.classes?.includes("ql-editor"));
  assert.ok(swIdx >= 0 && swIdx < firstNavIdx);
  assert.ok(qlIdx >= 0 && qlIdx < firstNavIdx);
});
