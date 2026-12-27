import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { PeriodicTablePickerGuard } from "../../../../../lib/javascript/mxy/core/chromex/PeriodicTablePickerGuard.js";

function makeNode(tag, attrs = {}, text = "", parent = null) {
  const node = {
    tagName: String(tag || "DIV").toUpperCase(),
    attrs: { ...attrs },
    textContent: String(text || ""),
    hidden: false,
    visible: true,
    parentElement: parent,
    children: [],
    className: String(attrs.class || ""),
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null; },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    closest() { return null; },
    click() { this.clicks = (this.clicks || 0) + 1; if (typeof this.onClick === "function") this.onClick(this); },
    dispatchEvent(ev) { if (typeof this.onKey === "function") this.onKey(ev); return true; },
    querySelectorAll(sel) {
      const toks = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean);
      const out = [];
      const match = (n) => toks.some((t) => {
        if (t.startsWith(".")) return n.className.split(/\s+/).includes(t.slice(1));
        if (t === '[role="dialog"]') return n.getAttribute("role") === "dialog";
        if (t === '[role="button"]') return n.getAttribute("role") === "button";
        return n.tagName === t.toUpperCase();
      });
      const walk = (cur) => { for (const c of cur.children) { if (match(c)) out.push(c); walk(c); } };
      walk(this);
      return out;
    },
  };
  if (parent) parent.children.push(node);
  return node;
}

test("test_getPreSyncBootstraps", () => {
  assert.equal(PeriodicTablePickerGuard.getPreSyncBootstraps().length, 3);
  assert.equal(PeriodicTablePickerGuard.getPostSyncBootstraps().length, 1);
  assert.equal(PeriodicTablePickerGuard.getMainWorldBootstraps().length, 4);
  assert.equal(typeof PeriodicTablePickerGuard.getMainWorldBootstrap(), "function");
});

test("test_installInCurrentContext_dismiss", async () => {
  const doc = makeNode("document");
  const modal = makeNode("periodic-table-easter-egg", { class: "ptable-modal" }, "", doc);
  const tile = makeNode("button", { class: "pt-tile", "data-num": "6" }, "C", modal);
  const closeBtn = makeNode("button", { class: "close-btn", "aria-label": "Close periodic table" }, "X", modal);
  closeBtn.onClick = () => { modal.visible = false; };

  const rt = PeriodicTablePickerGuard.installInCurrentContext({});
  assert.equal(rt.findOpenPeriodicTableModal(doc), modal);
  assert.equal(rt._ptableGuard.isInsidePeriodicTable(tile), true);
  const dismissed = await rt.dismissPeriodicTableModal(doc, 0);
  assert.equal(dismissed, true);
  assert.equal(closeBtn.clicks, 1);
  assert.equal(tile.clicks || 0, 0);
  assert.equal(rt.findOpenPeriodicTableModal(doc), null);
});

test("test_installInCurrentContext_entryHooks", async () => {
  const doc = makeNode("document");
  let pageState = "STREAMING";
  const rt = {
    getPageState: () => pageState,
    findModeSwitcherButton: () => makeNode("button", {}, "4 Neon High"),
    getClosedModeSummary: () => "4 Neon High",
    inspectCurrentModelState: () => ({ verified: true, summary: "4 Neon High" }),
    ensureModelSelected: async () => ({ verified: true, logMsg: "ok" }),
    ensureThinkingLevelOnly: async () => ({ verified: true, logMsg: "ok" }),
    _modalHelpers: { getDoc: () => doc, isInj: () => false, isVis: () => true, cleanLbl: (e) => e?.textContent || "" },
  };
  PeriodicTablePickerGuard.installInCurrentContext(rt);
  assert.equal(rt.isPickerIdleState("IDLE"), true);
  assert.equal(rt.isPickerIdleState("COMPLETE"), true);
  assert.equal(rt.isPickerIdleState("STREAMING"), false);

  const busy = await rt.ensureModelSelected("4 Neon HIGH", false);
  assert.equal(busy.verified, false);
  assert.equal(busy.statusCode, "EDITOR_BUSY");

  pageState = "COMPLETE";
  const ok = await rt.ensureModelSelected("4 Neon HIGH", false);
  assert.equal(ok.verified, true);
});

test("test_getMainWorldBootstraps_vm", () => {
  const sandbox = { window: {} };
  for (const fn of PeriodicTablePickerGuard.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")()", sandbox);
  }
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  assert.equal(typeof rt.findOpenPeriodicTableModal, "function");
  assert.equal(typeof rt.dismissPeriodicTableModal, "function");
  assert.equal(typeof rt.isPickerIdleState, "function");
});
