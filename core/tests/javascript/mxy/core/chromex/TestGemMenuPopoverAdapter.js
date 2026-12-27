import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { GemMenuPopoverAdapter } from "../../../../../lib/javascript/mxy/core/chromex/GemMenuPopoverAdapter.js";

class MockGemEl {
  constructor(tagName, attrs = {}, text = "") {
    this.tagName = String(tagName || "DIV").toUpperCase();
    this.attrs = { ...attrs };
    this._text = String(text || "");
    this.children = [];
    this.parent = null;
    this.visible = true;
    this.displayContents = Boolean(attrs.displayContents);
    this.disabled = Boolean(attrs.disabled !== undefined);
    this._clickHandlers = [];
    this._customHandlers = new Map();
  }

  get parentElement() {
    return this.parent;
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

  setAttribute(name, value) {
    this.attrs[name] = String(value);
  }

  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name);
  }

  getBoundingClientRect() {
    return !this.visible || this.displayContents
      ? { left: 0, top: 0, width: 0, height: 0 }
      : { left: 10, top: 16, width: 120, height: 32 };
  }

  addEventListener(type, fn) {
    if (type === "click") this._clickHandlers.push(fn);
    else {
      const list = this._customHandlers.get(type) || [];
      list.push(fn);
      this._customHandlers.set(type, list);
    }
  }

  click() {
    for (const fn of this._clickHandlers) fn(this);
  }

  dispatchEvent(evt) {
    if (evt?.type === "click") {
      for (const fn of this._clickHandlers) fn(this);
    } else if (evt?.type) {
      for (const fn of this._customHandlers.get(evt.type) || []) fn(evt);
    }
    return true;
  }

  matchesSingle(rawSel) {
    const sel = rawSel.trim();
    const cls = String(this.attrs.class || "").split(/\s+/);
    if (sel === "bard-mode-switcher button") {
      return this.tagName === "BUTTON" && this.parent?.tagName === "BARD-MODE-SWITCHER";
    }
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

test("GemMenuPopoverAdapter delegates to bound runtime ensureThinkingLevelOnly and supports standalone displayContents menus", async () => {
  let calledWith = null;
  const boundAdapter = new GemMenuPopoverAdapter({
    async ensureThinkingLevelOnly(level, opts) {
      calledWith = { level, opts };
      return { verified: true, statusCode: "VERIFIED", quotaDowngraded: false, pageState: "IDLE" };
    },
  });
  assert.equal(boundAdapter.name, "gem_menu");
  const delRes = await boundAdapter.ensureThinkingLevel("HIGH", { verifyOnly: true });
  assert.equal(delRes.verified, true);
  assert.equal(delRes.adapter, "gem_menu");
  assert.deepEqual(calledWith, { level: "HIGH", opts: { verifyOnly: true } });

  // Standalone displayContents gem-menu + gem-menu-item
  const standalone = new GemMenuPopoverAdapter();
  const docSelected = new MockGemEl("document");
  const gemMenu = docSelected.appendChild(new MockGemEl("gem-menu", { role: "menu", displayContents: true }));
  const gemItem = gemMenu.appendChild(
    new MockGemEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "true", displayContents: true })
  );
  gemItem.appendChild(new MockGemEl("span", {}, "High"));
  const okRes = await standalone.ensureThinkingLevel("HIGH", {}, docSelected);
  assert.equal(okRes.verified, true);
  assert.equal(okRes.statusCode, "VERIFIED");

  // Disabled item reports QUOTA_DOWNGRADED
  const docDisabled = new MockGemEl("document");
  const disMenu = docDisabled.appendChild(new MockGemEl("gem-menu", { role: "menu", displayContents: true }));
  disMenu.appendChild(
    new MockGemEl("gem-menu-item", { role: "menuitemradio", "aria-disabled": "true" }, "High")
  );
  const disRes = await standalone.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, docDisabled);
  assert.equal(disRes.verified, false);
  assert.equal(disRes.statusCode, "QUOTA_DOWNGRADED");
  assert.equal(disRes.quotaDowngraded, true);
});

test("GemMenuPopoverAdapter routes hidden-tab >= 5ms sleeps through wmc:gemx-sleep-req and serializes cleanly in VM", async () => {
  class FakeCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.detail = init.detail !== undefined ? init.detail : null;
    }
  }

  const bridgedMs = [];
  const doc = new MockGemEl("document");
  doc.hidden = true;
  doc.documentElement = doc.appendChild(new MockGemEl("html", { "data-wmc-gemx-sleep-bridge": "1" }));
  doc.defaultView = {
    document: doc,
    CustomEvent: FakeCustomEvent,
    setTimeout: () => 999,
    clearTimeout: () => {},
  };
  doc.addEventListener("wmc:gemx-sleep-req", (ev) => {
    const parsed = JSON.parse(ev.detail);
    bridgedMs.push(parsed.ms);
    doc.dispatchEvent(
      new FakeCustomEvent("wmc:gemx-sleep-done", {
        bubbles: true,
        detail: JSON.stringify({ reqId: parsed.reqId }),
      })
    );
  });

  const gemMenu = doc.appendChild(new MockGemEl("gem-menu", { role: "menu", displayContents: true }));
  const gemHigh = gemMenu.appendChild(
    new MockGemEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "High")
  );
  gemHigh.addEventListener("click", () => gemHigh.setAttribute("aria-checked", "true"));

  const adapter = new GemMenuPopoverAdapter();
  const res = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 30 }, doc);
  assert.equal(res.verified, true);
  assert.equal(res.adapter, "gem_menu");
  assert.deepEqual(bridgedMs, [30]);

  const sandbox = { window: {} };
  for (const fn of GemMenuPopoverAdapter.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")()", sandbox);
  }
  const noopRes = await sandbox.window.__WMC_GEMINI_PICKER_IDENTITY__.runStandaloneGemMenuSync(doc, "NONE", {}, null);
  assert.equal(noopRes.verified, true);
});
