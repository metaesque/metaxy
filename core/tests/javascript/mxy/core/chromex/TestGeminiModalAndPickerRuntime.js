import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { GeminiMainWorldKernel } from "../../../../../lib/javascript/mxy/core/chromex/GeminiMainWorldKernel.js";
import { GeminiModalAndPickerRuntime } from "../../../../../lib/javascript/mxy/core/chromex/GeminiModalAndPickerRuntime.js";

function matchesSimpleModalSelector(node, rawPart) {
  const toks = rawPart.trim().match(/(?:\[[^\]]*\]|[^\s])+/g) || [];
  if (!toks.length) return false;
  if (toks.length > 1) {
    if (!matchesSimpleModalSelector(node, toks[toks.length - 1])) return false;
    let cur = node.parentElement;
    for (let i = toks.length - 2; i >= 0; i--) {
      while (cur && !matchesSimpleModalSelector(cur, toks[i])) cur = cur.parentElement;
      if (!cur) return false;
      cur = cur.parentElement;
    }
    return true;
  }
  const sel = toks[0], base = sel.replace(/\[[^\]]*\]/g, "");
  const tagM = base.match(/^([a-z0-9-]+)/i), idM = base.match(/#([a-z0-9_-]+)/i);
  if ((tagM && node.tagName !== tagM[1].toUpperCase()) || (idM && node.id !== idM[1])) return false;
  for (const m of base.matchAll(/\.([a-z0-9_-]+)/gi)) if (!node.classList.includes(m[1])) return false;
  for (const m of sel.matchAll(/\[([^\]=*]+)(\*)?=['"]([^'"]+)['"](?:\s+i)?\]/gi)) {
    const v = String(node.getAttribute(m[1]) || "").toLowerCase(), w = m[3].toLowerCase();
    if (m[2] === "*" ? !v.includes(w) : v !== w) return false;
  }
  for (const m of sel.matchAll(/\[([^\]=*'"]+)\]/g)) if (!node.hasAttribute(m[1])) return false;
  return true;
}

function makeModalNode(tagName, attrs = {}, text = "", parent = null) {
  const node = {
    tagName: String(tagName || "DIV").toUpperCase(), id: attrs.id || "", attrs: { ...attrs }, textContent: String(text || ""),
    disabled: Boolean(attrs.disabled), hidden: Boolean(attrs.hidden), visible: attrs.visible !== false, isConnected: true,
    parentElement: parent, children: [], classList: String(attrs.class || "").split(/\s+/).filter(Boolean),
    get className() { return this.classList.join(" "); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === "class") this.classList = String(v).split(/\s+/).filter(Boolean); },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    getBoundingClientRect() { return this.hidden || !this.visible || this.attrs.zeroRect ? { left: 0, top: 0, width: 0, height: 0 } : { left: 10, top: 12, width: 160, height: 32 }; },
    matches(sel) { return String(sel || "").split(",").some((p) => matchesSimpleModalSelector(this, p)); },
    closest(sel) { for (let c = this; c; c = c.parentElement) if (c.matches(sel)) return c; return null; },
    contains(other) { for (let c = other; c; c = c.parentElement) if (c === this) return true; return false; },
    click() { this.clickCount = (this.clickCount || 0) + 1; if (typeof this.onClick === "function") this.onClick(this); },
    dispatchEvent() { return true; },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const parts = String(sel || "").split(",").map((s) => s.trim()).filter(Boolean), out = [];
      const walk = (cur) => { for (const ch of cur.children) { if (parts.some((p) => matchesSimpleModalSelector(ch, p))) out.push(ch); walk(ch); } };
      walk(this); return out;
    },
  };
  if (parent) parent.children.push(node);
  return node;
}

/** Mounts Stage-1 and Stage-2 bootstraps inside an isolated VM context. */
function bootModalVm(mockDoc, pageStateFn = () => "IDLE") {
  const win = { document: mockDoc, getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }), setTimeout: (fn) => { fn(); return 1; }, clearTimeout: () => {} };
  const sandbox = { document: mockDoc, KeyboardEvent: class { constructor(t, init = {}) { Object.assign(this, { type: t }, init); } }, window: win };
  vm.runInNewContext("(" + GeminiMainWorldKernel.getMainWorldBootstrap().toString() + ")()", sandbox);
  vm.runInNewContext("(" + GeminiModalAndPickerRuntime.getMainWorldBootstrap().toString() + ")()", sandbox);
  sandbox.window.__WMC_GEMINI_RUNTIME__.getPageState = pageStateFn;
  return sandbox.window.__WMC_GEMINI_RUNTIME__;
}

test("test_dismissWellnessBreakModal_filters", () => {
  const src = fs.readFileSync(new URL("../../../../../lib/javascript/mxy/core/chromex/GeminiModalAndPickerRuntime.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal((src.match(/\bexport\s+class\b/g) || []).length, 1);
  const hudRoot = makeModalNode("div", { id: "wmc-gemx-root", "data-gemx-injected": "1" });
  const hudDialog = makeModalNode("div", { role: "dialog" }, "Time for a short break", hudRoot);
  const hudBtn = makeModalNode("button", {}, "Continue", hudDialog);
  const composerDlg = makeModalNode("div", { role: "dialog" }, "Take a short break");
  makeModalNode("div", { class: "ql-editor" }, "", composerDlg);
  const compBtn = makeModalNode("button", {}, "Dismiss", composerDlg);
  const realBreakDlg = makeModalNode("mat-dialog-container", { role: "dialog" }, "Try a short break and step away for a moment.");
  const learnMoreBtn = makeModalNode("button", {}, "Learn more", realBreakDlg);
  const continueBtn = makeModalNode("button", {}, "Continue chatting", realBreakDlg);
  const res = GeminiModalAndPickerRuntime.dismissWellnessBreakModal({ querySelectorAll: () => [hudDialog, composerDlg, realBreakDlg] });
  assert.deepEqual([res.dismissed, res.label], [true, "Continue chatting"]);
  assert.deepEqual([hudBtn.clickCount || 0, compBtn.clickCount || 0, learnMoreBtn.clickCount || 0, continueBtn.clickCount], [0, 0, 0, 1]);
  const closeAttrDlg = makeModalNode("mat-dialog-container", { role: "dialog" }, "Time for a mindful break.");
  const iconCloseBtn = makeModalNode("button", { "mat-dialog-close": "" }, "", closeAttrDlg);
  const resAttr = GeminiModalAndPickerRuntime.dismissWellnessBreakModal({ querySelectorAll: () => [closeAttrDlg] });
  assert.deepEqual([resAttr.dismissed, resAttr.label, iconCloseBtn.clickCount], [true, "mat-dialog-close", 1]);
});

test("GeminiModalAndPickerRuntime enforces IDLE wait before closed-pill check (P0-8), fast-paths 0-click IDLE pills, and flags immediate QUOTA_DOWNGRADED", async () => {
  let currentState = "STREAMING";
  let idleWaits = [];
  const outsideAlerts = [];
  let switcherClicks = 0;

  const switcherBtn = makeModalNode("button", { "aria-label": "Open mode picker" }, "4 Carbon High");
  switcherBtn.onClick = () => { switcherClicks += 1; };

  const mockDoc = {
    hidden: false,
    documentElement: makeModalNode("html"),
    body: makeModalNode("body"),
    querySelector: () => null,
    querySelectorAll(sel) {
      const s = String(sel);
      if (s.includes("mat-dialog-container")) return [];
      if (s.includes("bard-mode-switcher") || s.includes("mode picker")) return [switcherBtn];
      return [];
    },
  };

  const sandbox = {
    document: mockDoc,
    window: {
      document: mockDoc,
      getComputedStyle: () => ({ display: "flex", visibility: "visible", opacity: "1" }),
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
    },
  };

  vm.runInNewContext("(" + GeminiMainWorldKernel.getMainWorldBootstrap().toString() + ")()", sandbox);
  vm.runInNewContext("(" + GeminiModalAndPickerRuntime.getMainWorldBootstrap().toString() + ")()", sandbox);

  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  rt.getPageState = () => currentState;
  rt.getOutsideAlertTexts = () => outsideAlerts;
  rt.waitUntilGeminiIdle = async (ms) => {
    idleWaits.push(ms);
    if (ms >= 5000) currentState = "IDLE";
    return currentState;
  };

  currentState = "ERROR_QUOTA";
  const qRes = await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(qRes.verified, false);
  assert.equal(qRes.statusCode, "QUOTA_DOWNGRADED");
  assert.equal(qRes.quotaDowngraded, true);
  assert.equal(idleWaits.length, 0);

  currentState = "STREAMING";
  const busyRes = await rt.ensureThinkingLevelOnly("HIGH", { idleWaitMs: 500 });
  assert.equal(busyRes.verified, false);
  assert.equal(busyRes.statusCode, "EDITOR_BUSY");
  assert.deepEqual(idleWaits, [500]);
  assert.equal(switcherClicks, 0);

  idleWaits = [];
  const settledRes = await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(settledRes.verified, true);
  assert.equal(settledRes.statusCode, "VERIFIED");
  assert.deepEqual(idleWaits, [6000]);
  assert.equal(switcherClicks, 0);

  switcherBtn.textContent = "2.5 Flash";
  const fastRes = await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(fastRes.verified, false);
  assert.equal(fastRes.statusCode, "QUOTA_DOWNGRADED");
  assert.equal(fastRes.quotaDowngraded, true);
});

test("GeminiModalAndPickerRuntime drives gem-menu mat-divider level selection and two-phase ensureModelSelected", async () => {
  let menuOpen = false;
  const switcherBtn = makeModalNode("button", { "aria-label": "Mode picker" }, "4 Argon");
  const menuRoot = makeModalNode("gem-menu", { role: "menu" });
  const divider = makeModalNode("mat-divider", { role: "separator" }, "", menuRoot);

  const makeMenuEntry = (primary, sub, modeId, afterDivider, initialSelected = false) => {
    const item = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": initialSelected ? "true" : "false" }, "", menuRoot);
    if (modeId) item.setAttribute("data-mode-id", modeId);
    const lbl = makeModalNode("span", { class: "label" }, primary, item);
    const subLbl = sub ? makeModalNode("span", { class: "sublabel" }, sub, item) : null;
    item.querySelector = (s) => (s === ".label" ? lbl : s === ".sublabel" ? subLbl : null);
    item.afterDivider = afterDivider;
    return item;
  };

  const mdlArgon = makeMenuEntry("Everyday help", "Argon", "argon", false, true);
  const mdlCarbon = makeMenuEntry("Code & analysis", "Carbon", "carbon", false, false);
  const lvlLow = makeMenuEntry("Low", "", "", true, true);
  const lvlHigh = makeMenuEntry("High", "", "", true, false);
  const allItems = [mdlArgon, mdlCarbon, lvlLow, lvlHigh];

  divider.compareDocumentPosition = (el) => (el.afterDivider ? 4 : 2);
  menuRoot.querySelector = (s) => (String(s).includes("mat-divider") ? divider : null);

  mdlCarbon.onClick = () => {
    mdlArgon.setAttribute("aria-checked", "false");
    mdlCarbon.setAttribute("aria-checked", "true");
    switcherBtn.textContent = "4 Carbon";
    menuOpen = false;
  };
  lvlHigh.onClick = () => {
    lvlLow.setAttribute("aria-checked", "false");
    lvlHigh.setAttribute("aria-checked", "true");
    menuOpen = false;
  };
  switcherBtn.onClick = () => { menuOpen = !menuOpen; };

  const mockDoc = {
    hidden: false,
    activeElement: null,
    body: makeModalNode("body"),
    querySelector: () => null,
    querySelectorAll(sel) {
      const s = String(sel);
      if (s.includes("gem-menu-item")) return menuOpen ? allItems : [];
      if (s.includes('gem-menu[role="menu"]')) return menuOpen ? [menuRoot] : [];
      if (s.includes("bard-mode-switcher") || s.includes("mode picker") || s.includes("header button")) return [switcherBtn];
      return [];
    },
  };
  mockDoc.body.addEventListener = () => {};
  mockDoc.body.dispatchEvent = (ev) => {
    if (ev?.key === "Escape") menuOpen = false;
    return true;
  };

  const sandbox = {
    document: mockDoc,
    KeyboardEvent: class { constructor(t, init = {}) { Object.assign(this, { type: t }, init); } },
    window: {
      document: mockDoc,
      getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
    },
  };

  vm.runInNewContext("(" + GeminiMainWorldKernel.getMainWorldBootstrap().toString() + ")()", sandbox);
  vm.runInNewContext("(" + GeminiModalAndPickerRuntime.getMainWorldBootstrap().toString() + ")()", sandbox);
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  rt.getPageState = () => "IDLE";

  const verOnly = await rt.ensureModelSelected("Carbon High", true);
  assert.equal(verOnly.verified, false);
  assert.equal(mdlCarbon.getAttribute("aria-checked"), "false");

  const selRes = await rt.ensureModelSelected("Carbon High", false);
  assert.equal(selRes.verified, true);
  assert.equal(mdlCarbon.getAttribute("aria-checked"), "true");
  assert.equal(lvlHigh.getAttribute("aria-checked"), "true");
  assert.equal(menuOpen, false);

  const lvlMed = makeMenuEntry("Medium", "", "", true, false);
  lvlMed.disabled = true;
  allItems.push(lvlMed);
  const disRes = await rt.ensureThinkingLevelOnly("MED");
  assert.equal(disRes.verified, false);
  assert.equal(disRes.statusCode, "ERROR_QUOTA_GEAR_LOCKED");
  assert.equal(disRes.quotaDowngraded, true);
  assert.equal(disRes.quotaGearLocked, true);
});

test("test_ensureThinkingLevelOnly_ptableReopen", async () => {
  let menuOpen = false;
  let ptableOpen = true;
  let ptableCloseMode = "close_btn";
  let switcherClicks = 0;

  const switcherBtn = makeModalNode("button", { "aria-label": "Mode picker" }, "4 Carbon High");
  const menuRoot = makeModalNode("gem-menu", { role: "menu" });
  const divider = makeModalNode("mat-divider", { role: "separator" }, "", menuRoot);
  const lvlLow = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "", menuRoot);
  const lowSpan = makeModalNode("span", { class: "label" }, "Low", lvlLow);
  lvlLow.querySelector = (s) => (s === ".label" ? lowSpan : null);
  lvlLow.afterDivider = true;

  const lvlHigh = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "", menuRoot);
  const highSpan = makeModalNode("span", { class: "label" }, "High", lvlHigh);
  lvlHigh.querySelector = (s) => (s === ".label" ? highSpan : null);
  lvlHigh.afterDivider = true;

  divider.compareDocumentPosition = (el) => (el.afterDivider ? 4 : 2);
  menuRoot.querySelector = (s) => (String(s).includes("mat-divider") ? divider : null);

  const overlayPane = makeModalNode("div", { class: "cdk-overlay-pane" });
  const ptableEgg = makeModalNode("periodic-table-easter-egg", {}, "", overlayPane);
  const ptableModal = makeModalNode("div", { class: "ptable-modal", role: "dialog", "aria-label": "Periodic Table" }, "", ptableEgg);
  const ptableCloseBtn = makeModalNode("button", { class: "close-btn", "aria-label": "Close periodic table" }, "Close", ptableModal);
  const ptTileRadio = makeModalNode("button", { class: "pt-tile", role: "radio", "data-num": "6", "aria-checked": "true" }, "High", ptableModal);
  const backdrop = makeModalNode("div", { class: "cdk-overlay-backdrop" });

  ptableCloseBtn.onClick = () => { if (ptableCloseMode === "close_btn") ptableOpen = false; };
  backdrop.onClick = () => { if (ptableCloseMode === "backdrop") ptableOpen = false; };
  switcherBtn.onClick = () => {
    switcherClicks += 1;
    if (switcherClicks === 1) { ptableOpen = true; ptableCloseMode = "backdrop"; ptableCloseBtn.visible = false; }
    else if (switcherClicks === 2) { ptableOpen = true; ptableCloseMode = "escape"; ptableCloseBtn.visible = false; backdrop.visible = false; }
    else { ptableOpen = false; menuOpen = !menuOpen; }
  };
  lvlHigh.onClick = () => {
    lvlLow.setAttribute("aria-checked", "false");
    lvlHigh.setAttribute("aria-checked", "true");
    menuOpen = false;
  };

  const mockDoc = {
    hidden: false, activeElement: null, body: makeModalNode("body"), querySelector: () => null,
    querySelectorAll(sel) {
      const s = String(sel);
      if (s.includes("periodic-table-easter-egg") || s.includes(".ptable-modal")) return ptableOpen ? [ptableEgg, ptableModal] : [];
      if (s.includes(".cdk-overlay-backdrop")) return ptableOpen && backdrop.visible ? [backdrop] : [];
      if (s.includes("gem-menu-item")) { const items = menuOpen ? [lvlLow, lvlHigh] : []; return ptableOpen ? [...items, ptTileRadio] : items; }
      if (s.includes('gem-menu[role="menu"]')) return menuOpen ? [menuRoot] : [];
      if (s.includes(".cdk-overlay-pane")) return [overlayPane];
      if (s.includes("bard-mode-switcher") || s.includes("mode picker") || s.includes("header button")) return [switcherBtn];
      return [];
    },
    dispatchEvent(ev) {
      if (ev?.key === "Escape") { if (ptableOpen && ptableCloseMode === "escape") ptableOpen = false; menuOpen = false; }
      return true;
    },
  };
  const rt = bootModalVm(mockDoc);
  const res = await rt.ensureThinkingLevelOnly("HIGH", { stepDelayMs: 0, pollDelayMs: 0 });
  assert.equal(res.verified, true);
  assert.equal(res.statusCode, "VERIFIED");
  assert.equal(ptableOpen, false);
  assert.equal(ptTileRadio.clickCount || 0, 0);
  assert.equal(lvlHigh.getAttribute("aria-checked"), "true");
  assert.ok(switcherClicks >= 3);
});

test("test_ensureModelSelected_ptableBackdrop", async () => {
  let ptableOpen = true;
  let clicks = 0;

  const switcherBtn = makeModalNode("button", { "aria-label": "Mode picker" }, "4 Carbon");
  const ptableModal = makeModalNode("div", { class: "ptable-modal", role: "dialog", "aria-label": "Periodic Table" });
  const closeBtn = makeModalNode("button", { class: "close-btn" }, "Close", ptableModal);
  closeBtn.onClick = () => { ptableOpen = false; };

  // Reopens Periodic Table on every click -> bounded at 3 attempts, dismissed cleanly, returns verified: false
  switcherBtn.onClick = () => {
    clicks += 1;
    ptableOpen = true;
  };

  const mockDoc = {
    hidden: false,
    activeElement: null,
    body: makeModalNode("body"),
    querySelector: () => null,
    querySelectorAll(sel) {
      const s = String(sel);
      if (s.includes("periodic-table-easter-egg") || s.includes(".ptable-modal")) return ptableOpen ? [ptableModal] : [];
      if (s.includes("bard-mode-switcher") || s.includes("mode picker") || s.includes("header button")) return [switcherBtn];
      return [];
    },
    dispatchEvent() { return true; },
  };
  const rt = bootModalVm(mockDoc);

  const capRes = await rt.ensureModelSelected("Carbon High", false, { stepDelayMs: 0, pollDelayMs: 0, openPollTicks: 2 });
  assert.equal(capRes.verified, false);
  assert.equal(clicks, 3);
  assert.equal(ptableOpen, false, "Bounded 3-attempt cap must leave Periodic-Table modal dismissed");
});

test("test_ensureThinkingLevelOnly_lowPillToHigh", async () => {
  let menuOpen = false;
  let switcherClicks = 0;

  const barePill = makeModalNode("button", {}, "Low");
  barePill.onClick = () => { switcherClicks += 1; menuOpen = !menuOpen; };

  const strayThinkingDiv = makeModalNode("div", { "aria-label": "Thinking High" }, "Thought for 9s High");
  const strayRadioGroup = makeModalNode("div", { role: "radiogroup" });
  const strayRadioHigh = makeModalNode("button", { role: "radio", "aria-checked": "true" }, "High", strayRadioGroup);

  const menuRoot = makeModalNode("gem-menu", { role: "menu" });
  const divider = makeModalNode("mat-divider", { role: "separator" }, "", menuRoot);
  const lvlLow = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "", menuRoot);
  const lowSpan = makeModalNode("span", { class: "label" }, "Low", lvlLow);
  lvlLow.querySelector = (s) => (s === ".label" ? lowSpan : null);
  lvlLow.afterDivider = true;

  const lvlHigh = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "", menuRoot);
  const highSpan = makeModalNode("span", { class: "label" }, "High", lvlHigh);
  lvlHigh.querySelector = (s) => (s === ".label" ? highSpan : null);
  lvlHigh.afterDivider = true;

  divider.compareDocumentPosition = (el) => (el.afterDivider ? 4 : 2);
  menuRoot.querySelector = (s) => (String(s).includes("mat-divider") ? divider : null);
  lvlHigh.onClick = () => {
    lvlLow.setAttribute("aria-checked", "false");
    lvlHigh.setAttribute("aria-checked", "true");
    barePill.textContent = "High";
    menuOpen = false;
  };

  const mockDoc = {
    hidden: false, activeElement: null, body: makeModalNode("body"), querySelector: () => null,
    querySelectorAll(sel) {
      const s = String(sel);
      if (s.includes("gem-menu-item")) return menuOpen ? [lvlLow, lvlHigh] : [];
      if (s.includes('gem-menu\x5brole="menu"\x5d')) return menuOpen ? [menuRoot] : [];
      if (s.includes("bard-mode-switcher") || s.includes("mode picker")) return [];
      if (s.includes("thinking")) return [strayThinkingDiv];
      if (s.includes('role="radiogroup"')) return [strayRadioGroup, strayRadioHigh];
      if (s.includes("input-container button") || s.includes('button, \x5brole="button"\x5d')) return [barePill];
      return [];
    },
    dispatchEvent(ev) { if (ev?.key === "Escape") menuOpen = false; return true; },
  };
  const rt = bootModalVm(mockDoc);

  for (const label of ["Low", "Medium", "High", "Minimal", "Pro", "Fast"]) {
    barePill.textContent = label;
    assert.equal(rt.findModeSwitcherButton(""), barePill, "Expected bare pill match for " + label);
  }
  barePill.textContent = "Pro";
  assert.equal(rt.getClosedModeSummary(barePill), "Pro");

  barePill.textContent = "Low";
  const res = await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(res.verified, true);
  assert.equal(res.statusCode, "VERIFIED");
  assert.ok(switcherClicks >= 1, "Must open gem-menu instead of fast-pathing from stray thinking nodes");
  assert.equal(lvlHigh.getAttribute("aria-checked"), "true");
  assert.equal(barePill.textContent, "High");

  switcherClicks = 0;
  barePill.textContent = "High / Low";
  const conflictRes = await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(conflictRes.verified, true);
  assert.ok(switcherClicks >= 1, "Conflicting closed tokens must open gem-menu to verify");
});

test("test_ensureThinkingLevelOnly_quotaGearLock", async () => {
  let menuOpen = false;
  let menuItems = [];
  const switcherBtn = makeModalNode("button", { "aria-label": "Mode picker" }, "4 Carbon");
  switcherBtn.onClick = () => { menuOpen = !menuOpen; };

  const menuRoot = makeModalNode("gem-menu", { role: "menu" });
  const divider = makeModalNode("mat-divider", { role: "separator" }, "", menuRoot);
  divider.compareDocumentPosition = (el) => (el.afterDivider ? 4 : 2);
  menuRoot.querySelector = (s) => (String(s).includes("mat-divider") ? divider : null);

  const buildLvl = (label, { selected = false, ariaDisabled = false, lockIcon = false } = {}) => {
    const attrs = { role: "menuitemradio", "aria-checked": selected ? "true" : "false" };
    if (ariaDisabled) attrs["aria-disabled"] = "true";
    const item = makeModalNode("gem-menu-item", attrs, "", menuRoot);
    const lbl = makeModalNode("span", { class: "label" }, label, item);
    if (lockIcon) makeModalNode("mat-icon", {}, "lock", item);
    item.querySelector = (s) => (s === ".label" ? lbl : null);
    item.afterDivider = true;
    return item;
  };

  const mockDoc = {
    hidden: false,
    activeElement: null,
    body: makeModalNode("body"),
    querySelector: () => null,
    querySelectorAll(sel) {
      const s = String(sel);
      if (s.includes("gem-menu-item")) return menuOpen ? menuItems : [];
      if (s.includes('gem-menu\x5brole="menu"\x5d')) return menuOpen ? [menuRoot] : [];
      if (s.includes("bard-mode-switcher") || s.includes("mode picker") || s.includes("header button")) return [switcherBtn];
      return [];
    },
    dispatchEvent(ev) {
      if (ev?.key === "Escape") menuOpen = false;
      return true;
    },
  };
  const rt = bootModalVm(mockDoc);

  // Case 1: High item carries a lock icon near the 94% reservation cliff -> ERROR_QUOTA_GEAR_LOCKED
  menuItems = [buildLvl("Low", { selected: true }), buildLvl("High", { lockIcon: true })];
  const lockedIconRes = await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(lockedIconRes.verified, false);
  assert.equal(lockedIconRes.statusCode, "ERROR_QUOTA_GEAR_LOCKED");
  assert.equal(lockedIconRes.quotaDowngraded, true);
  assert.equal(lockedIconRes.quotaGearLocked, true);
  assert.equal(menuOpen, false);

  // Case 2: High/Med omitted from level menu while Low/Minimal render -> ERROR_QUOTA_GEAR_LOCKED
  menuItems = [buildLvl("Minimal", { selected: false }), buildLvl("Low", { selected: true })];
  const omittedHighRes = await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(omittedHighRes.verified, false);
  assert.equal(omittedHighRes.statusCode, "ERROR_QUOTA_GEAR_LOCKED");
  assert.equal(omittedHighRes.quotaDowngraded, true);
  assert.equal(omittedHighRes.quotaGearLocked, true);

  const omittedMedRes = await rt.ensureThinkingLevelOnly("MED");
  assert.equal(omittedMedRes.verified, false);
  assert.equal(omittedMedRes.statusCode, "ERROR_QUOTA_GEAR_LOCKED");

  // Case 3: Unrecognized menu with zero level entries -> preserves UNVERIFIED_PICKER_UI
  const unknownItem = makeModalNode("gem-menu-item", { role: "menuitem" }, "Experimental Toggle", menuRoot);
  unknownItem.afterDivider = false;
  menuItems = [unknownItem];
  const unverifiedRes = await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(unverifiedRes.verified, false);
  assert.equal(unverifiedRes.statusCode, "UNVERIFIED_PICKER_UI");
  assert.equal(unverifiedRes.quotaDowngraded, false);
});

test("test_ensureModelSelected_neonXhighAndScrape", async () => {
  const bootSrc = GeminiModalAndPickerRuntime.getMainWorldBootstrap().toString();
  assert.ok(bootSrc.includes("scrapeModelCatalogFromDoc"));
  assert.ok(bootSrc.includes("resolveClosestLiveOption"));

  let menuOpen = false;
  const switcherBtn = makeModalNode("button", { "aria-label": "Mode picker" }, "4 Carbon High");
  const menuRoot = makeModalNode("gem-menu", { role: "menu" });
  const divider = makeModalNode("mat-divider", { role: "separator" }, "", menuRoot);
  const makeEntry = (primary, sub, modeId, afterDivider, selected = false) => {
    const fullTxt = [primary, sub].filter(Boolean).join(" ");
    const item = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": selected ? "true" : "false" }, fullTxt, menuRoot);
    if (modeId) item.setAttribute("data-mode-id", modeId);
    const lbl = makeModalNode("span", { class: "label" }, primary, item);
    const subLbl = sub ? makeModalNode("span", { class: "sublabel" }, sub, item) : null;
    item.querySelector = (s) => (s === ".label" ? lbl : s === ".sublabel" ? subLbl : null);
    item.afterDivider = afterDivider;
    return item;
  };

  const mdlCarbon = makeEntry("Deep reasoning", "4 Carbon", "gemini-4-carbon", false, true);
  const mdlNeon = makeEntry("Frontier coding", "4 Neon", "gemini-4-neon", false, false);
  const lvlHigh = makeEntry("High", "", "", true, true);
  const lvlXhigh = makeEntry("Extra High", "", "", true, false);
  const allItems = [mdlCarbon, mdlNeon, lvlHigh, lvlXhigh];
  divider.compareDocumentPosition = (el) => (el.afterDivider ? 4 : 2);
  menuRoot.querySelector = (s) => (String(s).includes("mat-divider") ? divider : null);
  mdlNeon.onClick = () => { mdlCarbon.setAttribute("aria-checked", "false"); mdlNeon.setAttribute("aria-checked", "true"); switcherBtn.textContent = "4 Neon"; menuOpen = false; };
  lvlXhigh.onClick = () => { lvlHigh.setAttribute("aria-checked", "false"); lvlXhigh.setAttribute("aria-checked", "true"); switcherBtn.textContent = "4 Neon Extra High"; menuOpen = false; };
  switcherBtn.onClick = () => { menuOpen = !menuOpen; };

  const mockDoc = {
    hidden: false, location: { href: "https://gemini.google.com/u/1/app/chat123" }, activeElement: null,
    body: makeModalNode("body"), querySelector: () => null,
    querySelectorAll(sel) {
      const s = String(sel);
      if (s.includes("gem-menu-item") || s.includes("menuitemradio")) return menuOpen ? allItems : [];
      if (s.includes('gem-menu[role="menu"]') || s.includes("[role='menu']")) return menuOpen ? [menuRoot] : [];
      if (s.includes("bard-mode-switcher") || s.includes("mode picker") || s.includes("header button")) return [switcherBtn];
      return [];
    },
    dispatchEvent(ev) { if (ev?.key === "Escape") menuOpen = false; return true; },
  };
  const rt = bootModalVm(mockDoc);
  const selRes = await rt.ensureModelSelected("Neon XHIGH", false);
  assert.equal(selRes.verified, true);
  assert.equal(selRes.resolvedModel, "Neon Extra High");
  assert.equal(mdlNeon.getAttribute("aria-checked"), "true");
  assert.equal(lvlXhigh.getAttribute("aria-checked"), "true");
  assert.ok(rt.modelCatalogBySlot["1"].models.length >= 2);
});

test("test_ensureModelSelected_disabledFallback", async () => {
  const rt = bootModalVm({ location: { href: "https://gemini.google.com/u/2/app" }, querySelectorAll: () => [] });
  rt.buildSlotCatalogSnapshot({
    accountSlot: 2,
    models: [
      { slug: "4-carbon", label: "4 Carbon", disabled: true, thinkingLevels: ["LOW", "MED", "HIGH"] },
      { slug: "4-neon", label: "4 Neon", selected: true, thinkingLevels: ["LOW", "MED", "HIGH"] },
    ],
  });
  rt.inspectCurrentModelState = (lbl) => ({ verified: /Neon High/i.test(lbl), summary: "4 Neon High" });

  const fbRes = await rt.ensureModelSelected("Carbon XHIGH", false);
  assert.equal(fbRes.verified, true);
  assert.equal(fbRes.fallbackUsed, true);
  assert.equal(fbRes.resolvedModel, "Neon High");
});

test("test_ensureThinkingLevelOnly_completeIdle", async () => {
  let curState = "COMPLETE", clicks = 0;
  const idleWaits = [];
  const modeBtn = makeModalNode("button", { "aria-label": "Open mode picker" }, "4 Neon High");
  const navDot = makeModalNode("button", { "aria-haspopup": "menu", "aria-label": "Open mode picker" }, "Notebook", makeModalNode("bard-sidenav", {}));
  modeBtn.onClick = () => { clicks += 1; };
  const mockDoc = {
    hidden: false, body: makeModalNode("body"), querySelector: () => null,
    querySelectorAll: (sel) => (String(sel).includes("bard-mode-switcher") || String(sel).includes("mode picker") ? [navDot, modeBtn] : []),
  };
  const rt = bootModalVm(mockDoc, () => curState);
  rt.waitUntilGeminiIdle = async (ms) => { idleWaits.push(ms); curState = "COMPLETE"; return curState; };
  assert.equal(rt.isPickerIdleState("IDLE"), true); assert.equal(rt.isPickerIdleState("COMPLETE"), true);
  assert.equal(rt.isPickerIdleState("STREAMING"), false); assert.equal(rt.findModeSwitcherButton(""), modeBtn);
  const directRes = await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(directRes.verified, true); assert.equal(directRes.pageState, "COMPLETE");
  assert.equal(idleWaits.length, 0); assert.equal((await rt.ensureModelSelected("4 Neon HIGH", false)).verified, true);
  curState = "STREAMING";
  assert.equal((await rt.ensureModelSelected("4 Neon HIGH", false)).statusCode, "EDITOR_BUSY");
  assert.equal((await rt.ensureThinkingLevelOnly("HIGH", { idleWaitMs: 1200 })).verified, true);
  assert.deepEqual(idleWaits, [1200]);
  modeBtn.textContent = "Carbon"; modeBtn.setAttribute("aria-label", "Open mode picker, currently Carbon");
  assert.equal((await rt.ensureThinkingLevelOnly("LOW")).verified, true); assert.equal(clicks, 0);
  modeBtn.textContent = "2.5 Flash";
  assert.equal((await rt.ensureThinkingLevelOnly("HIGH")).statusCode, "QUOTA_DOWNGRADED");
  rt.PAGE_STATES = { IDLE: "IDLE", ERROR_QUOTA: "ERROR_QUOTA", STREAMING: "STREAMING" };
  modeBtn.textContent = "4 Neon Medium";
  assert.equal((await rt.ensureThinkingLevelOnly("HIGH")).statusCode, "UNVERIFIED_PICKER_UI"); assert.equal(clicks, 1);
});

test("test_ensureModelSelected_versionPrefix", async () => {
  let menuOpen = false, curModel = "4 Carbon", curLevel = "Low";
  const switcherBtn = makeModalNode("button", { "aria-label": "Mode picker" }, "4 Carbon Low");
  const menuRoot = makeModalNode("gem-menu", { role: "menu" }), divider = makeModalNode("mat-divider", { role: "separator" }, "", menuRoot);
  const mk = (pri, sub, id, after, sel = false) => {
    const it = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": sel ? "true" : "false" }, [pri, sub].filter(Boolean).join(" "), menuRoot);
    if (id) it.setAttribute("data-mode-id", id);
    const l = makeModalNode("span", { class: "label" }, pri, it), s = sub ? makeModalNode("span", { class: "sublabel" }, sub, it) : null;
    it.querySelector = (q) => (q === ".label" ? l : q === ".sublabel" ? s : null); it.afterDivider = after; return it;
  };
  const mNames = ["4 Carbon", "4 Neon", "4 Hydrogen", "4 Helium"];
  const models = [mk("Frontier", "4 Carbon", "4-carbon", false, true), mk("Coding", "4 Neon", "4-neon", false), mk("Fast", "4 Hydrogen", "4-hydrogen", false), mk("Light", "4 Helium", "4-helium", false)];
  const lNames = ["Low", "Medium", "High"], levels = [mk("Low", "", "", true, true), mk("Medium", "", "", true), mk("High", "", "", true)];
  const syncPill = () => { switcherBtn.textContent = curModel + " " + curLevel; };
  divider.compareDocumentPosition = (el) => (el.afterDivider ? 4 : 2); menuRoot.querySelector = (s) => (String(s).includes("mat-divider") ? divider : null);
  models.forEach((m, i) => { m.onClick = () => { models.forEach((o, j) => o.setAttribute("aria-checked", j === i ? "true" : "false")); curModel = mNames[i]; syncPill(); menuOpen = false; }; });
  levels.forEach((l, i) => { l.onClick = () => { levels.forEach((o, j) => o.setAttribute("aria-checked", j === i ? "true" : "false")); curLevel = lNames[i]; syncPill(); menuOpen = false; }; });
  switcherBtn.onClick = () => { menuOpen = !menuOpen; };
  const rt = bootModalVm({
    hidden: false, activeElement: null, body: makeModalNode("body"), querySelector: () => null,
    querySelectorAll: (s) => String(s).includes("gem-menu-item") || String(s).includes("menuitemradio") ? (menuOpen ? [...models, ...levels] : []) : String(s).includes('gem-menu[role="menu"]') || String(s).includes("[role='menu']") ? (menuOpen ? [menuRoot] : []) : String(s).includes("bard-mode-switcher") || String(s).includes("mode picker") || String(s).includes("header button") ? [switcherBtn] : [],
    dispatchEvent(ev) { if (ev?.key === "Escape") menuOpen = false; return true; },
  });
  for (const [target, expModel, expRes] of [["4 Neon high", "4 Neon High", "Neon High"], ["4 Neon med", "4 Neon Medium", "Neon Medium"], ["4 Carbon high", "4 Carbon High", "Carbon High"], ["4 Hydrogen low", "4 Hydrogen Low", "Hydrogen Low"], ["4 Helium med", "4 Helium Medium", "Helium Medium"], ["Gemini 4.0 Neon high", "4 Neon High", "Neon High"]]) {
    const res = await rt.ensureModelSelected(target, false);
    assert.deepEqual([res.verified, res.modelVerified, res.resolvedModel, switcherBtn.textContent, rt.inspectCurrentModelState(target).verified], [true, true, expRes, expModel, true], target + ": " + res.logMsg);
  }
});

test("test_ensureModelSelected_submenu", async () => {
  let menuOpen = false, subOpen = false, curModel = "4 Carbon", curLevel = "Low";
  const btn = makeModalNode("button", { "aria-label": "Open mode picker, currently Carbon Low" }, "Carbon Low");
  const root = makeModalNode("gem-menu", { role: "menu" }), div = makeModalNode("mat-divider", { role: "separator" }, "", root);
  const mk = (pri, sub, id, after, sel = false) => {
    const it = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": sel ? "true" : "false" }, [pri, sub].filter(Boolean).join(" "), root);
    if (id) it.setAttribute("data-mode-id", id);
    const l = makeModalNode("span", { class: "label" }, pri, it), s = sub ? makeModalNode("span", { class: "sublabel" }, sub, it) : null;
    it.querySelector = (q) => (q === ".label" ? l : q === ".sublabel" ? s : null); it.afterDivider = after; return it;
  };
  const mNeon = mk("Coding", "4 Neon", "4-neon", false), mHel = mk("Light", "4 Helium", "4-helium", false), subRow = mk("Thinking level", "Low", "", true);
  const lvMed = mk("Medium", "", "", true), lvHigh = mk("High", "", "", true);
  const sync = () => { btn.textContent = curModel + " " + curLevel; btn.setAttribute("aria-label", "Open mode picker, currently " + curModel.replace(/^4\s+/, "") + " " + curLevel); };
  div.compareDocumentPosition = (el) => (el.afterDivider ? 4 : 2); root.querySelector = (s) => (String(s).includes("mat-divider") ? div : null);
  mNeon.onClick = () => { curModel = "4 Neon"; mNeon.setAttribute("aria-checked", "true"); mHel.setAttribute("aria-checked", "false"); sync(); menuOpen = false; subOpen = false; };
  mHel.onClick = () => { curModel = "4 Helium"; mHel.setAttribute("aria-checked", "true"); mNeon.setAttribute("aria-checked", "false"); sync(); menuOpen = false; subOpen = false; };
  subRow.onClick = () => { subOpen = true; };
  lvMed.onClick = () => { curLevel = "Medium"; lvMed.setAttribute("aria-checked", "true"); lvHigh.setAttribute("aria-checked", "false"); sync(); menuOpen = false; subOpen = false; };
  lvHigh.onClick = () => { curLevel = "High"; lvHigh.setAttribute("aria-checked", "true"); lvMed.setAttribute("aria-checked", "false"); sync(); menuOpen = false; subOpen = false; };
  btn.onClick = () => { menuOpen = !menuOpen; if (!menuOpen) subOpen = false; };
  const rt = bootModalVm({
    hidden: false, activeElement: null, body: makeModalNode("body"), querySelector: () => null,
    querySelectorAll: (s) => String(s).includes("gem-menu-item") || String(s).includes("menuitemradio") ? (menuOpen ? (subOpen ? [mNeon, mHel, subRow, lvMed, lvHigh] : [mNeon, mHel, subRow]) : []) : String(s).includes('gem-menu[role="menu"]') ? (menuOpen ? [root] : []) : String(s).includes("mode picker") || String(s).includes("bard-mode") ? [btn] : [],
    dispatchEvent(ev) { if (ev?.key === "Escape") { menuOpen = false; subOpen = false; } return true; },
  });
  const r1 = await rt.ensureModelSelected("4 Neon HIGH", false);
  assert.deepEqual([r1.verified, r1.modelVerified, curModel, curLevel], [true, true, "4 Neon", "High"]);
  assert.equal((await rt.ensureThinkingLevelOnly("MED")).verified, true);
  assert.equal(rt.inspectCurrentModelState("4 Neon MED").verified, true);
  const rMiss = await rt.ensureModelSelected("4 Helium XHIGH", false);
  assert.deepEqual([rMiss.verified, rMiss.modelVerified], [false, true]);
});

test("test_getMainWorldBootstrap_topBar", () => {
  const blocked = [
    makeModalNode("button", { "aria-label": "Actions" }, "4 Carbon", makeModalNode("top-bar-actions", {})),
    makeModalNode("button", { "aria-label": "Chat" }, "4 Neon", makeModalNode("conversation-actions", {})),
    makeModalNode("button", { "aria-label": "Share conversation" }, "4 Carbon", makeModalNode("header", {})),
    makeModalNode("button", { "aria-label": "More options" }, "4 Neon", makeModalNode("header", {})),
  ];
  const composerBtn = makeModalNode("button", { "aria-label": "Select model" }, "4 Neon", makeModalNode("input-container", {}));
  let allowComposer = true;
  const rt = bootModalVm({ hidden: false, body: makeModalNode("body"), querySelector: () => null, querySelectorAll: (sel) => String(sel || "").includes("input-container button") ? (allowComposer ? [composerBtn] : []) : String(sel || "").includes("header button") ? blocked : String(sel || "") === 'button, [role="button"]' ? [...blocked, ...(allowComposer ? [composerBtn] : [])] : [] });
  assert.equal(rt.findModeSwitcherButton("neon"), composerBtn);
  allowComposer = false; assert.equal(rt.findModeSwitcherButton("carbon"), null);
});

test("test_getMainWorldBootstrap_hostBind", async () => {
  let setCalls = 0;
  const strictWin = { document: { hidden: false, body: makeModalNode("body"), querySelector: () => null, querySelectorAll: () => [] } };
  strictWin.setTimeout = function strictSetTimeout(fn) { if (this !== strictWin) throw new TypeError("Illegal invocation"); setCalls += 1; fn(); return 1; };
  const sandbox = { document: strictWin.document, window: strictWin };
  vm.runInNewContext("(" + GeminiModalAndPickerRuntime.getMainWorldBootstrap().toString() + ")()", sandbox);
  await sandbox.window.__WMC_GEMINI_RUNTIME__._menuOverlay.sleepMs(5);
  assert.equal(setCalls, 1);
});

test("test_ensureThinkingLevelOnly_split", async () => {
  const area = makeModalNode("input-container"), btn = makeModalNode("button", { "aria-label": "Open mode picker" }, "4 Carbon", area), sib = makeModalNode("button", { "data-test-id": "thinking-effort-pill" }, "High", area);
  const rt = bootModalVm({ hidden: false, location: { href: "https://gemini.google.com/u/2/app/c47", pathname: "/u/2/app/c47" }, body: makeModalNode("body"), querySelector: () => null, querySelectorAll: (s) => String(s).includes("input-container") ? [area] : (String(s).includes("mode picker") || String(s).includes("bard-mode") ? [btn] : []) });
  const r1 = await rt.ensureThinkingLevelOnly("HIGH");
  assert.deepEqual([r1.verified, r1.pillMounted, r1.activeSlot, btn.clickCount || 0], [true, true, "2", 0]);
  area.children = [btn];
  const r2 = await rt.ensureThinkingLevelOnly("HIGH");
  assert.deepEqual([r2.verified, r2.activeSlot, btn.clickCount || 0], [true, "2", 0]);
  area.children = [btn, sib];
  assert.equal((await rt.ensureModelSelected("4 Carbon HIGH", false)).verified, true);
});

test("test_ensureThinkingLevelOnly_diag", async () => {
  let menuOpen = false;
  const area = makeModalNode("input-container"), btn = makeModalNode("button", { "aria-label": "Open mode picker" }, "4 Carbon", area);
  const menuRoot = makeModalNode("gem-menu", { role: "menu" });
  makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "High", menuRoot);
  const mockDoc = {
    hidden: false, location: { href: "https://gemini.google.com/u/3/app/fail47", pathname: "/u/3/app/fail47" }, body: makeModalNode("body"), querySelector: () => null,
    querySelectorAll: (s) => String(s).includes("gem-menu") ? (menuOpen ? [menuRoot] : []) : (String(s).includes("mode picker") || String(s).includes("bard-mode") ? [btn] : []),
  };
  const rt = bootModalVm(mockDoc);
  rt.sleep = async () => {};
  const fail = await rt.ensureThinkingLevelOnly("HIGH", { maxWaitAttempts: 1 });
  assert.deepEqual([fail.verified, fail.statusCode, fail.pillMounted, fail.menuFound, fail.activeSlot], [false, "UNVERIFIED_PICKER_UI", true, false, "3"]);
  assert.equal(fail.logMsg.includes("pillText=") && fail.logMsg.includes("menuFound=false") && fail.logMsg.includes("activeSlot=3"), true);
  menuOpen = true;
  assert.equal((await rt.ensureThinkingLevelOnly("HIGH")).verified, true);
});

test("test_ensureModelSelected_closedPill", async () => {
  let menuOpen = false, allowReopen = true;
  const switcherBtn = makeModalNode("button", { "aria-label": "Mode picker: 4 Carbon" }, "4 Carbon");
  const sidebarChat = makeModalNode("button", {}, "4 Carbon debug chat", makeModalNode("aside", { class: "conversations-container" }));
  const menuRoot = makeModalNode("gem-menu", { role: "menu" }), divider = makeModalNode("mat-divider", { role: "separator" }, "", menuRoot);
  const mkItem = (pri, sub, id, after, sel = false, cls = "") => {
    const it = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": sel ? "true" : "false", ...(cls ? { class: cls } : {}) }, [pri, sub].filter(Boolean).join(" "), menuRoot);
    if (id) it.setAttribute("data-mode-id", id);
    const l = makeModalNode("span", { class: "label" }, pri, it), s = sub ? makeModalNode("span", { class: "sublabel" }, sub, it) : null;
    it.querySelector = (q) => (q === ".label" ? l : q === ".sublabel" ? s : null); it.afterDivider = after; return it;
  };
  const mdlNeon = mkItem("Coding", "4 Neon", "4-neon", false, false, "ng-star-inserted active");
  const lvlHigh = mkItem("High", "", "", true, true, "ng-star-inserted selected");
  divider.compareDocumentPosition = (el) => (el.afterDivider ? 4 : 2); menuRoot.querySelector = (s) => (String(s).includes("mat-divider") ? divider : null);
  mdlNeon.onClick = () => { mdlNeon.setAttribute("aria-checked", "true"); switcherBtn.textContent = "Neon"; switcherBtn.setAttribute("aria-label", "Mode picker: Neon"); menuOpen = false; allowReopen = false; };
  switcherBtn.onClick = () => { if (allowReopen) menuOpen = !menuOpen; };
  let activeSwitchers = [switcherBtn, sidebarChat];
  const rt = bootModalVm({
    hidden: false, activeElement: null, body: makeModalNode("body"), querySelector: () => null,
    querySelectorAll: (sel) => String(sel).includes("gem-menu-item") || String(sel).includes("menuitemradio") ? (menuOpen ? [mdlNeon, lvlHigh] : []) : String(sel).includes('gem-menu[role="menu"]') ? (menuOpen ? [menuRoot] : []) : activeSwitchers,
    dispatchEvent(ev) { if (ev?.key === "Escape") menuOpen = false; return true; },
  });
  assert.deepEqual([rt._isElementMarkedActive(mdlNeon), rt._isElementMarkedActive(lvlHigh)], [false, true]);
  assert.equal((await rt.ensureModelSelected("4-neon high", false)).verified, true);
  assert.deepEqual([rt.inspectCurrentModelState("4 Neon").verified, rt.inspectCurrentModelState("4-neon").verified, rt.inspectCurrentModelState("4 Neon LOW").verified], [true, true, true]);
  assert.equal((await rt.ensureModelSelected("4 Neon LOW", false)).verified, true);
  const gemBtn = makeModalNode("gem-button", { "data-test-id": "bard-mode-menu-button" }, "CarbonHighkeyboard_arrow_down");
  const innerBtn = makeModalNode("button", { "aria-label": "Open mode picker, currently Carbon High" }, "CarbonHighkeyboard_arrow_down", gemBtn);
  makeModalNode("span", { class: "picker-primary-text" }, "Carbon", innerBtn); makeModalNode("span", { class: "picker-secondary-text" }, "High", innerBtn); makeModalNode("mat-icon", {}, "keyboard_arrow_down", innerBtn);
  activeSwitchers = [gemBtn, sidebarChat];
  assert.equal(rt.getClosedModeSummary(gemBtn), "Open mode picker, currently Carbon High");
  assert.deepEqual([rt.inspectCurrentModelState("4 Carbon HIGH").verified, rt.inspectCurrentModelState("4 Carbon LOW").verified], [true, false]);
});

test("test_ensureModeMenuOpen_single", async () => {
  let menuOpen = false, pendingOpen = false, polls = 0, neverMount = false;
  const sleeps = [], btn = makeModalNode("button", { "aria-label": "Open mode picker" }, "4 Neon");
  const lblSpan = makeModalNode("span", { class: "mdc-button__label" }, "4 Neon", btn), menuItem = makeModalNode("gem-menu-item", { role: "menuitemradio" }, "High");
  const onToggleClick = () => { if (menuOpen) { menuOpen = false; pendingOpen = false; } else if (pendingOpen) { pendingOpen = false; } else if (!neverMount) { pendingOpen = true; } };
  btn.onClick = onToggleClick; lblSpan.onClick = onToggleClick;
  const rt = bootModalVm({ hidden: false, body: makeModalNode("body"), querySelector: () => null, querySelectorAll: (sel) => (String(sel).includes("gem-menu-item") && menuOpen ? [menuItem] : []) });
  rt.sleep = async (ms) => { sleeps.push(ms); polls += 1; if (pendingOpen && polls >= 4) { menuOpen = true; pendingOpen = false; } };
  assert.equal(await rt._menuOverlay.ensureModeMenuOpen(btn), true);
  assert.deepEqual([btn.clickCount || 0, lblSpan.clickCount || 0, sleeps.length], [1, 0, 4]);
  menuOpen = false; pendingOpen = false; neverMount = true; sleeps.length = 0; btn.clickCount = 0;
  assert.equal(await rt._menuOverlay.ensureModeMenuOpen(btn), false);
  assert.deepEqual([btn.clickCount, sleeps.reduce((s, ms) => s + ms, 0) >= 600 && sleeps.reduce((s, ms) => s + ms, 0) <= 800], [1, true]);
});

test("test_ensureThinkingLevelOnly_mobile", async () => {
  const doc = makeModalNode("document");
  doc.hidden = false; doc.location = { href: "https://gemini.google.com/u/1/app/lr26m", pathname: "/u/1/app/lr26m" }; doc.body = makeModalNode("body", {}, "", doc);
  const chatApp = makeModalNode("chat-app", { class: "lr26 mobile", zeroRect: true }, "", doc);
  const sidenav = makeModalNode("side-navigation-v2", {}, "", chatApp);
  const closeBtn = makeModalNode("button", { "aria-label": "Close sidebar", "aria-expanded": "true" }, "Close sidebar", sidenav);
  const mainEl = makeModalNode("main", { class: "chat-app" }, "", chatApp), hdr = makeModalNode("header", {}, "", mainEl), navHost = makeModalNode("nav", {}, "", hdr);
  const sideMenuTag = makeModalNode("chat-app-side-nav-menu-button", { zeroRect: true }, "", navHost);
  const pillUi = makeModalNode("div", { class: "side-nav-menu-button with-pill-ui", zeroRect: true }, "", sideMenuTag);
  const sw = makeModalNode("bard-mode-switcher", { class: "sparkle-in-header mode-picker-in-header", zeroRect: true }, "", pillUi);
  const pickerBtn = makeModalNode("button", { "aria-label": "Open mode picker, currently 4 Neon Medium", visible: false }, "4 Neon Medium", sw);
  const ov = makeModalNode("div", { class: "cdk-overlay-container" }, "", doc), gm = makeModalNode("gem-menu", { role: "menu", visible: false }, "", ov);
  const div = makeModalNode("mat-divider", { role: "separator" }, "", gm);
  const mNeon = makeModalNode("gem-menu-item", { role: "menuitemradio", "data-mode-id": "4-neon", "aria-checked": "true", visible: false }, "4 Neon", gm);
  const lvMed = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": "true", visible: false }, "Medium", gm);
  const lvHigh = makeModalNode("gem-menu-item", { role: "menuitemradio", "aria-checked": "false", visible: false }, "High", gm);
  lvMed.afterDivider = true; lvHigh.afterDivider = true; div.compareDocumentPosition = (el) => (el.afterDivider ? 4 : 2);
  const setMenu = (on) => { gm.visible = on; mNeon.visible = on; lvMed.visible = on; lvHigh.visible = on; };
  closeBtn.onClick = () => { closeBtn.setAttribute("aria-expanded", "false"); closeBtn.visible = false; pickerBtn.visible = true; };
  pickerBtn.onClick = () => setMenu(!gm.visible);
  lvHigh.onClick = () => { lvMed.setAttribute("aria-checked", "false"); lvHigh.setAttribute("aria-checked", "true"); pickerBtn.textContent = "4 Neon High"; pickerBtn.setAttribute("aria-label", "Open mode picker, currently 4 Neon High"); setMenu(false); };
  const rt = bootModalVm(doc); rt.sleep = async () => {};
  const rThink = await rt.ensureThinkingLevelOnly("HIGH", { stepDelayMs: 0 });
  assert.deepEqual([closeBtn.clickCount, rThink.verified, rThink.activeSlot], [1, true, "1"]);
  const rModel = await rt.ensureModelSelected("4 Neon HIGH", false);
  assert.deepEqual([rModel.verified, closeBtn.clickCount], [true, 1]);
});
