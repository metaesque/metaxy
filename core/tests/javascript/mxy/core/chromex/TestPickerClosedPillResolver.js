import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { GeminiModalAndPickerRuntime } from "../../../../../lib/javascript/mxy/core/chromex/GeminiModalAndPickerRuntime.js";
import { PickerClosedPillResolver } from "../../../../../lib/javascript/mxy/core/chromex/PickerClosedPillResolver.js";

class MockPillEl {
  constructor(tag, attrs = {}, text = "") {
    this.tagName = String(tag || "DIV").toUpperCase();
    this.attrs = { ...attrs };
    this._text = String(text || "");
    this.children = [];
    this.parent = null;
    this.visible = true;
    this.displayContents = Boolean(attrs.displayContents);
  }
  get parentElement() { return this.parent; }
  get id() { return String(this.attrs.id || ""); }
  get className() { return String(this.attrs.class || ""); }
  get textContent() { return [this._text, ...this.children.map((c) => c.textContent)].filter(Boolean).join(" ").trim(); }
  appendChild(child) { child.parent = this; this.children.push(child); return child; }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  contains(node) { for (let c = node; c; c = c.parent) if (c === this) return true; return false; }
  getBoundingClientRect() { return this.visible && !this.displayContents ? { width: 90, height: 28 } : { width: 0, height: 0 }; }
  closest(selList) { for (let c = this; c; c = c.parent) if (c.matches(selList)) return c; return null; }
  matches(selList) {
    return String(selList).split(",").map((s) => s.trim()).filter(Boolean).some((sel) => {
      const parts = sel.match(/(?:\[[^\]]*\]|[^\s])+/g) || [];
      if (parts.length > 1) {
        if (!this.matches(parts[parts.length - 1])) return false;
        let cur = this.parent;
        for (let i = parts.length - 2; i >= 0; i--) {
          while (cur && !cur.matches(parts[i])) cur = cur.parent;
          if (!cur) return false;
          cur = cur.parent;
        }
        return true;
      }
      const base = sel.replace(/\[[^\]]*\]/g, "");
      const cls = this.className.split(/\s+/).filter(Boolean);
      const tagM = base.match(/^([a-z0-9-]+)/i);
      if (tagM && this.tagName !== tagM[1].toUpperCase()) return false;
      const idM = base.match(/#([a-z0-9_-]+)/i);
      if (idM && this.id !== idM[1]) return false;
      for (const m of base.matchAll(/\.([a-z0-9_-]+)/gi)) if (!cls.includes(m[1])) return false;
      for (const m of sel.matchAll(/\[([^\]=*]+)(\*)?="([^"]+)"(?:\s+i)?\]/gi)) {
        const val = String(this.getAttribute(m[1]) || "").toLowerCase();
        const want = m[3].toLowerCase();
        if (m[2] === "*" ? !val.includes(want) : val !== want) return false;
      }
      for (const m of sel.matchAll(/\[([^\]=*"]+)\]/g)) if (this.getAttribute(m[1]) === null) return false;
      return true;
    });
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(sel) {
    const out = [];
    const walk = (n) => { for (const c of n.children) { if (c.matches(sel)) out.push(c); walk(c); } };
    walk(this);
    return out;
  }
}

function buildSplitCarbonDoc(href = "https://gemini.google.com/u/1/app/chat47", withSibling = true) {
  const doc = new MockPillEl("document");
  const u = new URL(href);
  doc.location = { href, pathname: u.pathname };
  const area = doc.appendChild(new MockPillEl("input-container"));
  const sw = area.appendChild(new MockPillEl("bard-mode-switcher"));
  const gb = sw.appendChild(new MockPillEl("gem-button", { "data-test-id": "bard-mode-menu-button", displayContents: true }));
  gb.appendChild(new MockPillEl("button", { "aria-label": "Open mode picker" }, "4 Carbon"));
  if (withSibling) {
    area.appendChild(new MockPillEl("button", { "data-test-id": "thinking-effort-pill" }, "High"));
  }
  return doc;
}

function buildLuminousDoc(href = "https://gemini.google.com/u/0/app/lum1", opts = {}) {
  const doc = new MockPillEl("document");
  const u = new URL(href);
  doc.location = { href, pathname: u.pathname };
  const footer = doc.appendChild(new MockPillEl("div", { class: "composer-footer" }));
  if (opts.useHasPopupFallback) {
    footer.appendChild(new MockPillEl("button", { "aria-haspopup": "listbox", "aria-label": "Active model" }, opts.primaryText || "4 Neon"));
  } else {
    const host = footer.appendChild(new MockPillEl("luminous-mode-switcher", { "data-test-id": "luminous-model-switcher", displayContents: true }));
    host.appendChild(new MockPillEl("button", { "aria-haspopup": "menu" }, opts.primaryText || "4 Carbon High"));
  }
  if (opts.siblingText) {
    const chip = footer.appendChild(new MockPillEl("gem-button", { "data-test-id": "reasoning-effort-chip", displayContents: true }));
    chip.appendChild(new MockPillEl("button", { "aria-haspopup": "menu", "aria-label": "Reasoning effort" }, opts.siblingText));
  }
  return doc;
}

test("test_normalizeSlotKey", () => {
  assert.equal(PickerClosedPillResolver.normalizeSlotKey("https://gemini.google.com/u/2/app/abc"), "2");
  assert.equal(PickerClosedPillResolver.normalizeSlotKey(3), "3");
  assert.equal(PickerClosedPillResolver.normalizeSlotKey("/app/xyz"), "0");
});

test("test_normalizeModelAndGear", () => {
  const parsed = PickerClosedPillResolver.normalizeModelAndGear("4 Carbon High keyboard_arrow_down");
  assert.equal(parsed.family, "carbon");
  assert.equal(parsed.gear, "HIGH");
});

test("test_parseCurrentlyAriaLabel_neon", () => {
  const parsed = PickerClosedPillResolver.parseCurrentlyAriaLabel("Open mode picker, currently Neon Medium");
  assert.equal(parsed.matched, true);
  assert.equal(parsed.family, "neon");
  assert.equal(parsed.gear, "MED");

  const helium = PickerClosedPillResolver.normalizeModelAndGear("4 Helium High keyboard_arrow_down");
  assert.equal(helium.family, "helium");
  assert.equal(helium.gear, "HIGH");
});

test("test_resolveClosedOrSplitPill_helium", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = new MockPillEl("document");
  doc.location = { href: "https://gemini.google.com/u/1/app/he1", pathname: "/u/1/app/he1" };
  const area = doc.appendChild(new MockPillEl("input-container"));
  const sw = area.appendChild(new MockPillEl("bard-mode-switcher"));
  const gb = sw.appendChild(new MockPillEl("gem-button", { "data-test-id": "bard-mode-menu-button", displayContents: true }));
  gb.appendChild(new MockPillEl("button", { "aria-label": "Open mode picker, currently Helium Medium" }, "4 Helium"));

  const res = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { model: "4 Helium", gear: "MED" }, { runtime: rt });
  assert.equal(res.matched, true);
  assert.equal(res.source, "closed_pill");
  assert.equal(res.family, "helium");
  assert.equal(res.gear, "MED");
});

test("test_resolveClosedOrSplitPill_split", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = buildSplitCarbonDoc("https://gemini.google.com/u/1/app/split1", true);
  const res = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { model: "4 Carbon", gear: "HIGH" }, { runtime: rt });
  assert.equal(res.matched, true);
  assert.equal(res.source, "sibling_pill");
  assert.equal(res.diagnostics.pillMounted, true);
  assert.equal(res.diagnostics.activeSlot, "1");
  assert.equal(res.diagnostics.siblingLevelText, "High");
});

test("test_resolveClosedOrSplitPill_luminous", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = buildLuminousDoc("https://gemini.google.com/u/2/app/lum1", { primaryText: "4 Carbon High" });
  const res = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { model: "4 Carbon", gear: "HIGH" }, { runtime: rt });
  assert.equal(res.matched, true);
  assert.equal(res.source, "closed_pill");
  assert.equal(res.family, "carbon");
  assert.equal(res.gear, "HIGH");
  assert.equal(res.diagnostics.pillMounted, true);
  assert.equal(res.diagnostics.activeSlot, "2");
});

test("test_resolveClosedOrSplitPill_haspopup", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = buildLuminousDoc("https://gemini.google.com/u/0/app/lum2", {
    useHasPopupFallback: true,
    primaryText: "4 Neon",
    siblingText: "High",
  });
  const res = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { model: "4 Neon", gear: "HIGH" }, { runtime: rt });
  assert.equal(res.matched, true);
  assert.equal(res.source, "sibling_pill");
  assert.equal(res.family, "neon");
  assert.equal(res.gear, "HIGH");
  assert.equal(res.diagnostics.pillMounted, true);
  assert.ok(res.diagnostics.siblingLevelText.includes("High"));
});

test("test_resolveClosedOrSplitPill_skips", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = new MockPillEl("document");
  doc.location = { href: "https://gemini.google.com/u/0/app/skip1", pathname: "/u/0/app/skip1" };
  const turn = doc.appendChild(new MockPillEl("model-response"));
  turn.appendChild(new MockPillEl("button", { "aria-haspopup": "menu" }, "4 Carbon High"));
  const hud = doc.appendChild(new MockPillEl("div", { id: "wmc-gemx-root" }));
  hud.appendChild(new MockPillEl("button", { "aria-haspopup": "menu" }, "4 Carbon High"));
  const hdr = doc.appendChild(new MockPillEl("header"));
  hdr.appendChild(new MockPillEl("button", {}, "Auto-scroll"));
  const res = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { gear: "HIGH" }, { runtime: rt });
  assert.equal(res.matched, false);
  assert.equal(res.diagnostics.pillMounted, false);
  assert.equal(res.diagnostics.pillText, "");
});

test("test_resolveClosedOrSplitPill_noContains", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = new MockPillEl("document");
  doc.location = { href: "https://gemini.google.com/u/0/app/nocontains1", pathname: "/u/0/app/nocontains1" };
  const gemBtn = doc.appendChild(new MockPillEl("gem-button", { "data-test-id": "bard-mode-menu-button" }));
  const innerBtn = gemBtn.appendChild(new MockPillEl("button", { "aria-label": "Open mode picker, currently Carbon High" }, "Carbon High"));
  gemBtn.contains = undefined;
  innerBtn.contains = undefined;
  const res = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { model: "4 Carbon", gear: "HIGH" }, { runtime: rt });
  assert.equal(res.matched, true);
  assert.equal(res.source, "closed_pill");
  assert.equal(res.diagnostics.siblingLevelText, "");
});

test("test_resolveClosedOrSplitPill_cache", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = buildSplitCarbonDoc("https://gemini.google.com/u/2/app/cache1", false);
  PickerClosedPillResolver.recordVerifiedPickerState(
    { family: "carbon", gear: "HIGH", pillText: "4 Carbon / High" },
    { doc, runtime: rt, nowMs: 1000 }
  );
  const hit = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { gear: "HIGH" }, { runtime: rt, nowMs: 2500 });
  assert.equal(hit.matched, true);
  assert.equal(hit.source, "cached_tab_state");
  assert.equal(hit.diagnostics.cachedMatch, true);
  assert.equal(hit.diagnostics.activeSlot, "2");
});

test("test_resolveClosedOrSplitPill_drift", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = buildSplitCarbonDoc("https://gemini.google.com/u/0/app/drift1", false);
  PickerClosedPillResolver.recordVerifiedPickerState(
    { family: "neon", gear: "HIGH", pillText: "4 Neon / High" },
    { doc, runtime: rt, nowMs: 1000 }
  );
  const miss = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { gear: "HIGH" }, { runtime: rt, nowMs: 1500 });
  assert.equal(miss.matched, false);
  assert.equal(miss.diagnostics.pillMounted, true);
  assert.equal(miss.diagnostics.cachedMatch, false);
  const qMiss = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { gear: "HIGH", quotaAlert: true }, { runtime: rt, nowMs: 1600 });
  assert.equal(qMiss.matched, false);
  assert.equal(qMiss.quotaDowngraded, true);
});

test("test_resolveClosedOrSplitPill_menu", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = buildSplitCarbonDoc("https://gemini.google.com/u/1/app/menu1", false);
  const ov = doc.appendChild(new MockPillEl("div", { class: "cdk-overlay-container" }));
  const gm = ov.appendChild(new MockPillEl("gem-menu", { role: "menu" }));
  gm.appendChild(new MockPillEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "High"));
  const res = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { gear: "HIGH" }, { runtime: rt });
  assert.equal(res.matched, true);
  assert.equal(res.source, "open_menu_checked");
  assert.equal(res.diagnostics.menuFound, true);
});

test("test_buildPickerDiagnostics", () => {
  const doc = buildSplitCarbonDoc("https://gemini.google.com/u/3/app/diag1", false);
  const diag = PickerClosedPillResolver.buildPickerDiagnostics(doc, { prefix: "Unverified" });
  assert.equal(diag.pillMounted, true);
  assert.equal(diag.menuFound, false);
  assert.equal(diag.activeSlot, "3");
  assert.ok(diag.detail.includes("pillText='4 Carbon Open mode picker'"));
  assert.ok(diag.detail.includes("menuFound=false"));
  assert.ok(diag.detail.includes("activeSlot=3"));
});

test("test_readPickerSpans_closed", () => {
  const btn = new MockPillEl("button", { "aria-label": "Open mode picker, currently 4 Carbon Medium" });
  btn.appendChild(new MockPillEl("span", { class: "picker-primary-text" }, "4 Neon"));
  btn.appendChild(new MockPillEl("span", { class: "picker-secondary-text conversation-title" }, "High"));
  const spans = PickerClosedPillResolver.readPickerSpans(btn);
  assert.equal(spans.hasSpans, true);
  assert.equal(spans.primary, "4 Neon");
  assert.equal(spans.secondary, "High");
  assert.equal(spans.combined, "4 Neon High");
  assert.equal(spans.family, "neon");
  assert.equal(spans.gear, "HIGH");

  const plain = new MockPillEl("button", {}, "4 Carbon");
  assert.equal(PickerClosedPillResolver.readPickerSpans(plain).hasSpans, false);
});

test("test_resolveClosedOrSplitPill_spans", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const buildSpanDoc = (href, primaryText, secondaryText, ariaLabel) => {
    const doc = new MockPillEl("document");
    const u = new URL(href);
    doc.location = { href, pathname: u.pathname };
    const area = doc.appendChild(new MockPillEl("input-container"));
    const sw = area.appendChild(new MockPillEl("bard-mode-switcher"));
    const gb = sw.appendChild(new MockPillEl("gem-button", { "data-test-id": "bard-mode-menu-button", displayContents: true }));
    const btn = gb.appendChild(new MockPillEl("button", { "aria-label": ariaLabel }));
    if (primaryText) btn.appendChild(new MockPillEl("span", { class: "picker-primary-text" }, primaryText));
    if (secondaryText) btn.appendChild(new MockPillEl("span", { class: "picker-secondary-text conversation-title" }, secondaryText));
    return doc;
  };

  const docNeon = buildSpanDoc(
    "https://gemini.google.com/u/1/app/t1neon",
    "4 Neon",
    "High",
    "Open mode picker, currently 4 Carbon Medium"
  );
  const hitNeon = PickerClosedPillResolver.resolveClosedOrSplitPill(docNeon, { model: "4 Neon", gear: "HIGH" }, { runtime: rt });
  assert.equal(hitNeon.matched, true);
  assert.equal(hitNeon.source, "closed_pill");
  assert.equal(hitNeon.family, "neon");
  assert.equal(hitNeon.gear, "HIGH");
  assert.equal(hitNeon.activeSummary, "4 Neon High");

  const staleCarbon = PickerClosedPillResolver.resolveClosedOrSplitPill(docNeon, { model: "4 Carbon", gear: "MED" }, { runtime: rt });
  assert.equal(staleCarbon.matched, false);

  const docNoSec = buildSpanDoc(
    "https://gemini.google.com/u/1/app/t1nosec",
    "4 Carbon",
    "",
    "Open mode picker, currently 4 Neon High"
  );
  const missNoSec = PickerClosedPillResolver.resolveClosedOrSplitPill(docNoSec, { model: "4 Carbon", gear: "HIGH" }, { runtime: rt });
  assert.equal(missNoSec.matched, false);
  assert.equal(missNoSec.family, "carbon");
  assert.equal(missNoSec.gear, "");

  const docStaleFlash = buildSpanDoc(
    "https://gemini.google.com/u/1/app/t1flash",
    "4 Neon",
    "High",
    "Open mode picker, currently Flash"
  );
  const hitNoQuota = PickerClosedPillResolver.resolveClosedOrSplitPill(docStaleFlash, { model: "4 Neon", gear: "HIGH" }, { runtime: rt });
  assert.equal(hitNoQuota.matched, true);
  assert.equal(hitNoQuota.quotaDowngraded, false);
});

test("test_getMainWorldBootstraps_vm", () => {
  const sandbox = { window: {} };
  for (const fn of PickerClosedPillResolver.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")()", sandbox);
  }
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  assert.equal(typeof rt.resolveClosedOrSplitPill, "function");
  assert.equal(typeof rt.recordVerifiedPickerState, "function");
  assert.equal(typeof rt.buildPickerDiagnostics, "function");
  assert.equal(typeof rt._closedPillDom.readPickerSpans, "function");
  const doc = buildSplitCarbonDoc("https://gemini.google.com/u/0/app/vm1", true);
  const res = rt.resolveClosedOrSplitPill(doc, { model: "Carbon", gear: "HIGH" }, {});
  assert.equal(res.matched, true);
  const lumDoc = buildLuminousDoc("https://gemini.google.com/u/0/app/vm2", {
    useHasPopupFallback: true,
    primaryText: "4 Carbon",
    siblingText: "High",
  });
  const lumRes = rt.resolveClosedOrSplitPill(lumDoc, { model: "Carbon", gear: "HIGH" }, {});
  assert.equal(lumRes.matched, true);
  assert.equal(lumRes.source, "sibling_pill");

  const spanDoc = new MockPillEl("document");
  spanDoc.location = { href: "https://gemini.google.com/u/0/app/vm3", pathname: "/u/0/app/vm3" };
  const sw = spanDoc.appendChild(new MockPillEl("bard-mode-switcher"));
  const btn = sw.appendChild(new MockPillEl("button", { "aria-label": "Open mode picker, currently 4 Carbon Low" }));
  btn.appendChild(new MockPillEl("span", { class: "picker-primary-text" }, "4 Neon"));
  btn.appendChild(new MockPillEl("span", { class: "picker-secondary-text conversation-title" }, "High"));
  const spanRes = rt.resolveClosedOrSplitPill(spanDoc, { model: "Neon", gear: "HIGH" }, {});
  assert.equal(spanRes.matched, true);
  assert.equal(spanRes.family, "neon");
  assert.equal(spanRes.gear, "HIGH");
});

test("test_triggerGemMenuItem_accordion", async () => {
  const doc = new MockPillEl("document");
  doc.location = { href: "https://gemini.google.com/u/0/app/acc1", pathname: "/u/0/app/acc1" };
  const ov = doc.appendChild(new MockPillEl("div", { class: "cdk-overlay-container" }));
  const gm = ov.appendChild(new MockPillEl("gem-menu", { role: "menu" }));
  const acc = gm.appendChild(new MockPillEl("gem-menu-item", {
    value: "thinking_level",
    role: "menuitem",
    "aria-haspopup": "false",
    "aria-expanded": "false",
    class: "expandable",
  }));
  const lblBox = acc.appendChild(new MockPillEl("div", { class: "label-container" }, "Thinking level"));
  acc.appendChild(new MockPillEl("mat-icon", { fonticon: "expand_more" }));
  const highOpt = acc.appendChild(new MockPillEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "High"));
  highOpt.visible = false;

  let accClicks = 0;
  let boxClicks = 0;
  const keyEvents = [];
  acc.isConnected = true;
  acc.focus = () => {};
  acc.click = () => {
    accClicks += 1;
    const next = acc.getAttribute("aria-expanded") === "true" ? "false" : "true";
    acc.setAttribute("aria-expanded", next);
    highOpt.visible = next === "true";
  };
  acc.dispatchEvent = (ev) => {
    keyEvents.push(`${ev.type}:${ev.key}`);
    return true;
  };
  lblBox.click = () => { boxClicks += 1; acc.click(); };

  class FakeKeyboardEvent {
    constructor(type, init = {}) { this.type = type; Object.assign(this, init); }
  }
  const sandbox = { window: { document: doc }, document: doc, KeyboardEvent: FakeKeyboardEvent };
  for (const fn of GeminiModalAndPickerRuntime.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")(window.__WMC_GEMINI_RUNTIME__)", sandbox);
  }
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  rt.sleep = async () => {};

  await rt._menuOverlay.triggerGemMenuItem(acc);
  assert.equal(accClicks, 1);
  assert.equal(boxClicks, 0);
  assert.deepEqual(keyEvents, []);
  assert.equal(acc.getAttribute("aria-expanded"), "true");

  const items = rt._menuOverlay.queryOverlayMenuItems();
  assert.ok(items.includes(acc));
  assert.ok(items.includes(highOpt));

  await rt._menuOverlay.triggerGemMenuItem(acc);
  assert.equal(accClicks, 1);
  assert.equal(acc.getAttribute("aria-expanded"), "true");
});

test("test_inspectCurrentModelState_spans", async () => {
  const doc = new MockPillEl("document");
  doc.location = { href: "https://gemini.google.com/u/1/app/t1flicker", pathname: "/u/1/app/t1flicker" };
  const area = doc.appendChild(new MockPillEl("input-container"));
  const sw = area.appendChild(new MockPillEl("bard-mode-switcher"));
  const gb = sw.appendChild(new MockPillEl("gem-button", { "data-test-id": "bard-mode-menu-button", displayContents: true }));
  const btn = gb.appendChild(new MockPillEl("button", { "aria-label": "Open mode picker, currently 4 Carbon Medium" }));
  btn.appendChild(new MockPillEl("span", { class: "picker-primary-text" }, "4 Neon"));
  btn.appendChild(new MockPillEl("span", { class: "picker-secondary-text conversation-title" }, "High"));
  let openClicks = 0;
  btn.click = () => { openClicks += 1; };

  const sandbox = { window: { document: doc }, document: doc };
  for (const fn of GeminiModalAndPickerRuntime.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")(window.__WMC_GEMINI_RUNTIME__)", sandbox);
  }
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  rt.sleep = async () => {};

  const stateNeon = rt.inspectCurrentModelState("4 Neon High");
  assert.equal(stateNeon.verified, true);
  assert.equal(stateNeon.hasFamily, true);
  assert.equal(stateNeon.hasLevel, true);
  assert.equal(stateNeon.summary, "4 Neon High");

  const stateCarbon = rt.inspectCurrentModelState("4 Carbon Medium");
  assert.equal(stateCarbon.verified, false);
  assert.deepEqual(Array.from(stateCarbon.wrongFamilies), ["neon"]);

  const syncRes = await rt.ensureModelSelected("4 Neon High");
  assert.equal(syncRes.verified, true);
  assert.equal(openClicks, 0);
});

test("test_isExplicitModeSwitcher_header", () => {
  const doc = new MockPillEl("document");
  const nav = doc.appendChild(new MockPillEl("nav"));
  const hdr = nav.appendChild(new MockPillEl("header"));
  const sw = hdr.appendChild(new MockPillEl("bard-mode-switcher", { class: "sparkle-in-header mode-picker-in-header" }));
  const btn = sw.appendChild(new MockPillEl("button", { "aria-label": "Open mode picker, currently Neon Medium" }, "4 Neon"));
  const otherNavBtn = nav.appendChild(new MockPillEl("button", { "aria-label": "Search chats" }, "Search chats"));
  const spoofTurn = doc.appendChild(new MockPillEl("model-response"));
  const spoofSw = spoofTurn.appendChild(new MockPillEl("bard-mode-switcher"));
  const spoofBtn = spoofSw.appendChild(new MockPillEl("button", {}, "4 Carbon High"));

  assert.equal(PickerClosedPillResolver.isExplicitModeSwitcher(sw), true);
  assert.equal(PickerClosedPillResolver.isExplicitModeSwitcher(btn), true);
  assert.equal(PickerClosedPillResolver.isExplicitModeSwitcher(otherNavBtn), false);
  assert.equal(PickerClosedPillResolver.isExplicitModeSwitcher(spoofBtn), false);
});

test("test_resolveClosedOrSplitPill_lr26", () => {
  const rt = PickerClosedPillResolver.installInCurrentContext({});
  const doc = new MockPillEl("document");
  doc.location = { href: "https://gemini.google.com/u/1/app/lr26mob", pathname: "/u/1/app/lr26mob" };
  const chatApp = doc.appendChild(new MockPillEl("chat-app", { class: "lr26 mobile" }));
  chatApp.getBoundingClientRect = () => ({ width: 0, height: 0 });
  const mainEl = chatApp.appendChild(new MockPillEl("main", { class: "chat-app" }));
  const navHost = mainEl.appendChild(new MockPillEl("nav"));
  const sideMenuTag = navHost.appendChild(new MockPillEl("chat-app-side-nav-menu-button"));
  sideMenuTag.getBoundingClientRect = () => ({ width: 0, height: 0 });
  const pillDiv = sideMenuTag.appendChild(new MockPillEl("div", { class: "side-nav-menu-button hide-on-print with-pill-ui", "data-test-id": "chat-app" }));
  pillDiv.getBoundingClientRect = () => ({ width: 0, height: 0 });
  pillDiv.appendChild(new MockPillEl("a", { class: "side-nav-sparkle-button wordmark-only", "aria-label": "Gemini - new chat" }, "Gemini"));
  const sw = pillDiv.appendChild(new MockPillEl("bard-mode-switcher", { class: "sparkle-in-header mode-picker-in-header" }));
  sw.getBoundingClientRect = () => ({ width: 0, height: 0 });
  const btn = sw.appendChild(new MockPillEl("button", { "aria-label": "Open mode picker, currently 4 Neon High" }));
  btn.appendChild(new MockPillEl("span", { class: "picker-primary-text" }, "4 Neon"));
  btn.appendChild(new MockPillEl("span", { class: "picker-secondary-text conversation-title" }, "High"));

  const res = PickerClosedPillResolver.resolveClosedOrSplitPill(doc, { model: "4 Neon", gear: "HIGH" }, { runtime: rt });
  assert.equal(res.matched, true);
  assert.equal(res.source, "closed_pill");
  assert.equal(res.family, "neon");
  assert.equal(res.gear, "HIGH");
  assert.equal(res.diagnostics.pillMounted, true);
  assert.equal(res.diagnostics.activeSlot, "1");
});

test("test_unoccludeMobileSidenav_mobile", async () => {
  const doc = new MockPillEl("document");
  doc.location = { href: "https://gemini.google.com/u/1/app/49900544ac55abd8", pathname: "/u/1/app/49900544ac55abd8" };
  const chatApp = doc.appendChild(new MockPillEl("chat-app", { class: "lr26 mobile" }));
  const sidenav = chatApp.appendChild(new MockPillEl("side-navigation-v2"));
  const closeBtn = sidenav.appendChild(new MockPillEl("button", {
    "aria-label": "Close sidebar",
    "aria-expanded": "true",
    "aria-disabled": "false",
  }, "Close sidebar"));
  sidenav.appendChild(new MockPillEl("div", { class: "overflow-container" }, "New chat Library"));

  const mainEl = chatApp.appendChild(new MockPillEl("main", { class: "chat-app" }));
  const menuWrap = mainEl.appendChild(new MockPillEl("chat-app-side-nav-menu-button"));
  menuWrap.getBoundingClientRect = () => ({ width: 0, height: 0 });
  const pillUi = menuWrap.appendChild(new MockPillEl("div", { class: "side-nav-menu-button with-pill-ui" }));
  const sw = pillUi.appendChild(new MockPillEl("bard-mode-switcher", { class: "sparkle-in-header mode-picker-in-header" }));
  sw.getBoundingClientRect = () => ({ width: 0, height: 0 });
  const pickerBtn = sw.appendChild(new MockPillEl("button", { "aria-label": "Open mode picker, currently 4 Carbon High" }, "4 Carbon High"));
  pickerBtn.visible = false;

  let closeClicks = 0;
  closeBtn.click = () => {
    closeClicks += 1;
    closeBtn.setAttribute("aria-expanded", "false");
    closeBtn.visible = false;
    pickerBtn.visible = true;
  };

  const sandbox = { window: { document: doc }, document: doc };
  for (const fn of PickerClosedPillResolver.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")()", sandbox);
  }
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;

  const pre = rt.resolveClosedOrSplitPill(doc, { model: "4 Carbon", gear: "HIGH" }, {});
  assert.equal(pre.matched, false);
  assert.equal(pre.diagnostics.pillMounted, false);

  const unocc = await rt.unoccludeMobileSidenav(doc, { stepDelayMs: 0 });
  assert.equal(unocc.clicked, true);
  assert.equal(unocc.closed, true);
  assert.equal(unocc.pillMounted, true);
  assert.equal(closeClicks, 1);

  const post = rt.resolveClosedOrSplitPill(doc, { model: "4 Carbon", gear: "HIGH" }, {});
  assert.equal(post.matched, true);
  assert.equal(post.family, "carbon");
  assert.equal(post.gear, "HIGH");

  const noop = await PickerClosedPillResolver.unoccludeMobileSidenav(doc, { stepDelayMs: 0 });
  assert.equal(noop.clicked, false);
  assert.equal(closeClicks, 1);
});
