import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { GeminiSidebarController } from "../../../../../lib/javascript/mxy/core/chromex/GeminiSidebarController.js";

const NATIVE_FN_STR = Function.prototype.toString;

function makeSidebarNode(tagName, attrs = {}, text = "", parent = null) {
  const node = {
    tagName: String(tagName || "DIV").toUpperCase(),
    id: attrs.id || "",
    attrs: { ...attrs },
    _text: String(text || ""),
    value: String(attrs.value || ""),
    hidden: Boolean(attrs.hidden),
    disabled: Boolean(attrs.disabled),
    isConnected: attrs.isConnected !== false,
    visible: attrs.visible !== false,
    parentElement: parent,
    children: [],
    events: [],
    get textContent() {
      return [this._text, ...this.children.map((c) => c.textContent)].filter(Boolean).join(" ").trim();
    },
    set textContent(v) { this._text = String(v || ""); },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null; },
    getBoundingClientRect() {
      return this.hidden || !this.visible
        ? { left: 0, top: 0, width: 0, height: 0 }
        : { left: 4, top: 4, width: 180, height: 32 };
    },
    focus() { this.focused = true; },
    click() {
      this.clicks = (this.clicks || 0) + 1;
      if (typeof this.onClick === "function") this.onClick(this);
    },
    dispatchEvent(ev) { this.events.push(ev?.type || "event"); return true; },
    cloneNode() {
      const copy = makeSidebarNode(this.tagName, { ...this.attrs }, this._text, null);
      for (const ch of this.children) {
        const c2 = ch.cloneNode();
        c2.parentElement = copy;
        copy.children.push(c2);
      }
      return copy;
    },
    remove() {
      if (this.parentElement) {
        this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
        this.parentElement = null;
      }
    },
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
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const s = String(sel || "").toLowerCase();
      const out = [];
      const walk = (n) => {
        for (const ch of n.children) {
          const tag = ch.tagName.toLowerCase();
          const cls = String(ch.attrs.class || "").toLowerCase();
          const role = String(ch.attrs.role || "").toLowerCase();
          const dtid = String(ch.attrs["data-test-id"] || "").toLowerCase();
          const href = String(ch.attrs.href || "").toLowerCase();
          const hit =
            (s.includes("bard-sidenav") && tag === "bard-sidenav") ||
            (s.includes("href*='/app/'") && tag === "a" && href.includes("/app/")) ||
            (s.includes("conversation-item") && cls.includes("conversation-item")) ||
            (s.includes("conversation-title") && cls.includes("conversation-title")) ||
            (s.includes("cdk-overlay-container") && cls.includes("cdk-overlay-container")) ||
            (s.includes("mat-dialog-container") && tag === "mat-dialog-container") ||
            (s.includes("menuitem") && role === "menuitem") ||
            (s.includes("input") && tag === "input") ||
            (s.includes("button") && tag === "button") ||
            (s.includes("a[href]") && tag === "a" && Boolean(href)) ||
            (s.includes("data-test-id='conversation'") && dtid === "conversation");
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

test("test_formatCanonicalSprintTitle", () => {
  assert.equal(
    GeminiSidebarController.formatCanonicalSprintTitle({
      targetProjects: ["config", "chatx", "qs"],
      sprintId: "SPRINT-FINISHER",
    }),
    "chatx: Sprint SPRINT-FINISHER"
  );
  assert.equal(
    GeminiSidebarController.formatCanonicalSprintTitle({
      primaryProject: "Core",
      sprint_id: "B1-TEST",
    }),
    "core: Sprint B1-TEST"
  );
  assert.equal(GeminiSidebarController.formatCanonicalSprintTitle({ targetProjects: ["chatx"] }), "");
});

test("test_extractChatIdFromUrl", () => {
  assert.equal(
    GeminiSidebarController.extractChatIdFromUrl("https://gemini.google.com/u/1/app/abc123def456"),
    "abc123def456"
  );
  assert.equal(GeminiSidebarController.extractChatIdFromUrl("/app/deadbeef99"), "deadbeef99");
  assert.equal(GeminiSidebarController.extractChatIdFromUrl("/app"), "");
});

test("test_isSidebarMounted_and_collapsedFallback", async () => {
  const body = makeSidebarNode("BODY");
  const doc = { body, querySelectorAll: (s) => body.querySelectorAll(s), querySelector: (s) => body.querySelector(s) };
  assert.equal(GeminiSidebarController.isSidebarMounted(doc), false);

  const res = await GeminiSidebarController.renameChatInSidebar(
    { primaryProject: "chatx", sprintId: "SPRINT-FINISHER", chatId: "abc12345", stepDelayMs: 0 },
    doc
  );
  assert.equal(res.ok, false);
  assert.equal(res.sidebarMounted, false);
  assert.equal(res.reason, "sidebar_unmounted");
  assert.equal(res.title, "chatx: Sprint SPRINT-FINISHER");
});

test("test_renameChatInSidebar_idempotentAndFullFlow", async () => {
  const body = makeSidebarNode("BODY");
  const sidenav = makeSidebarNode("BARD-SIDENAV", {}, "", body);
  const row = makeSidebarNode("DIV", { class: "conversation-item" }, "", sidenav);
  const link = makeSidebarNode("A", { href: "/app/chat998877" }, "", row);
  const titleSpan = makeSidebarNode("SPAN", { class: "conversation-title" }, "Untitled Sprint Chat", link);
  const moreBtn = makeSidebarNode("BUTTON", { "aria-label": "More options for conversation" }, "more_vert", row);
  const overlay = makeSidebarNode("DIV", { class: "cdk-overlay-container" }, "", body);
  const doc = { body, querySelectorAll: (s) => body.querySelectorAll(s), querySelector: (s) => body.querySelector(s) };

  let renameDialogInput = null;
  let confirmClicked = 0;
  moreBtn.onClick = () => {
    const renameBtn = makeSidebarNode("BUTTON", { role: "menuitem" }, "Rename", overlay);
    renameBtn.onClick = () => {
      const dlg = makeSidebarNode("MAT-DIALOG-CONTAINER", { role: "dialog" }, "", overlay);
      renameDialogInput = makeSidebarNode("INPUT", { type: "text", value: titleSpan.textContent }, "", dlg);
      const saveBtn = makeSidebarNode("BUTTON", {}, "Rename", dlg);
      saveBtn.onClick = () => {
        confirmClicked += 1;
        titleSpan.textContent = renameDialogInput.value;
      };
    };
  };

  assert.equal(GeminiSidebarController.isSidebarMounted(doc), true);
  assert.equal(GeminiSidebarController.findChatRowInSidebar(doc, "chat998877").rowEl, row);

  const renamedRes = await GeminiSidebarController.renameChatInSidebar(
    {
      primaryProject: "chatx",
      sprintId: "SPRINT-FINISHER",
      chatId: "chat998877",
      stepDelayMs: 0,
      sleepFn: async () => {},
    },
    doc
  );
  assert.equal(renamedRes.ok, true);
  assert.equal(renamedRes.renamed, true);
  assert.equal(renamedRes.alreadyCanonical, false);
  assert.equal(confirmClicked, 1);
  assert.equal(renameDialogInput.value, "chatx: Sprint SPRINT-FINISHER");
  assert.equal(titleSpan.textContent, "chatx: Sprint SPRINT-FINISHER");

  const idemRes = await GeminiSidebarController.renameChatInSidebar(
    {
      primaryProject: "chatx",
      sprintId: "SPRINT-FINISHER",
      chatId: "chat998877",
      stepDelayMs: 0,
      sleepFn: async () => {},
    },
    doc
  );
  assert.equal(idemRes.ok, true);
  assert.equal(idemRes.renamed, false);
  assert.equal(idemRes.alreadyCanonical, true);
  assert.equal(confirmClicked, 1);
});

test("test_getMainWorldBootstraps", () => {
  const stages = GeminiSidebarController.getMainWorldBootstraps();
  assert.equal(stages.length, 2);
  const sandbox = { window: {}, document: { body: makeSidebarNode("BODY"), querySelectorAll: () => [] } };
  sandbox.window.document = sandbox.document;
  for (const fn of stages) {
    vm.runInNewContext("(" + NATIVE_FN_STR.call(fn) + ")()", sandbox);
  }
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  assert.equal(rt.formatCanonicalSprintTitle({ primaryProject: "qs", sprintId: "SP-1" }), "qs: Sprint SP-1");
  assert.equal(typeof rt.renameChatInSidebar, "function");

  const localRt = GeminiSidebarController.installInCurrentContext({});
  assert.equal(typeof localRt.findSidebarChatRow, "function");
});
