import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { AlternatePickerAdapter } from "../../../../../lib/javascript/mxy/core/chromex/AlternatePickerAdapter.js";
import { GeminiUiAnomalySerializer } from "../../../../../lib/javascript/mxy/core/chromex/GeminiUiAnomalySerializer.js";

class SyntheticPickerEl {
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
    this._clickHandlers = [];
    this._keydownHandlers = [];
    this._customHandlers = new Map();
  }

  get parentElement() { return this.parent; }

  get attributes() { return Object.entries(this.attrs).map(([name, value]) => ({ name, value: String(value) })); }

  get textContent() { return [this._text, ...this.children.map((c) => c.textContent)].filter(Boolean).join(" ").trim(); }

  appendChild(child) { child.parent = this; this.children.push(child); return child; }

  remove() { if (this.parent) { this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; } }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? String(this.attrs[name]) : null;
  }

  setAttribute(name, value) {
    this.attrs[name] = String(value);
  }

  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name);
  }

  getBoundingClientRect() { return !this.visible || this.displayContents ? { left: 0, top: 0, width: 0, height: 0 } : this._rect; }

  addEventListener(type, fn) {
    if (type === "click") this._clickHandlers.push(fn); else if (type === "keydown") this._keydownHandlers.push(fn);
    else { const list = this._customHandlers.get(type) || []; list.push(fn); this._customHandlers.set(type, list); }
  }

  click() {
    for (const fn of this._clickHandlers) fn(this);
  }

  dispatchEvent(evt) {
    if (evt?.type === "click") for (const fn of this._clickHandlers) fn(this);
    else if (evt?.type === "keydown") for (const fn of this._keydownHandlers) fn(evt);
    else if (evt?.type) for (const fn of this._customHandlers.get(evt.type) || []) fn(evt);
    return true;
  }

  walkAncestors(pred) {
    for (let cur = this.parent; cur; cur = cur.parent) if (pred(cur)) return cur;
    return null;
  }

  closest(selList) {
    const parts = String(selList).split(",").map((s) => s.trim()).filter(Boolean);
    for (let cur = this; cur; cur = cur.parent) if (parts.some((p) => cur.matchesSingle(p))) return cur;
    return null;
  }

  matchesSingle(rawSel) {
    const sel = rawSel.trim(), cls = String(this.attrs.class || "").split(/\s+/), hasAncCls = (c) => Boolean(this.walkAncestors((p) => String(p.attrs.class || "").split(/\s+/).includes(c)));
    if (!sel) return false;
    if (sel === "dialog[open]") return this.tagName === "DIALOG" && this.hasAttribute("open");
    if (sel === "button.close-btn") return this.tagName === "BUTTON" && cls.includes("close-btn");
    if (sel === ".ptable-header button.close-btn") return this.tagName === "BUTTON" && cls.includes("close-btn") && hasAncCls("ptable-header");
    if (sel === ".ptable-header button") return this.tagName === "BUTTON" && hasAncCls("ptable-header");
    if (sel === ".inspector-actions button") return this.tagName === "BUTTON" && hasAncCls("inspector-actions");
    if (sel === "input-container button") return this.tagName === "BUTTON" && Boolean(this.walkAncestors((p) => p.tagName === "INPUT-CONTAINER"));
    if (sel === ".input-area button") return this.tagName === "BUTTON" && hasAncCls("input-area");
    if (sel === "bard-mode-switcher button") return this.tagName === "BUTTON" && Boolean(this.walkAncestors((p) => p.tagName === "BARD-MODE-SWITCHER"));
    if (sel === 'gem-button[data-test-id="bard-mode-menu-button"] button') return this.tagName === "BUTTON" && Boolean(this.walkAncestors((p) => p.tagName === "GEM-BUTTON" && p.attrs["data-test-id"] === "bard-mode-menu-button"));
    if (sel === '[role="dialog"][aria-label*="Periodic Table" i]') return String(this.attrs.role || "").toLowerCase() === "dialog" && String(this.attrs["aria-label"] || "").toLowerCase().includes("periodic table");
    if (sel === '[role="button"][aria-haspopup]') return String(this.attrs.role || "").toLowerCase() === "button" && this.hasAttribute("aria-haspopup");
    if (sel === "[data-test-id]" || sel === "[data-orb]") return this.hasAttribute(sel.slice(1, -1));
    if (sel.startsWith(".")) return cls.includes(sel.slice(1));
    const roleM = sel.match(/^([a-z0-9-]+)?\[role="([^"]+)"\]$/i);
    if (roleM) return (!roleM[1] || this.tagName === roleM[1].toUpperCase()) && String(this.attrs.role || "").toLowerCase() === roleM[2].toLowerCase();
    const popM = sel.match(/^([a-z0-9_-]+)?\[aria-haspopup\]$/i);
    if (popM) return (!popM[1] || this.tagName === popM[1].toUpperCase()) && this.hasAttribute("aria-haspopup");
    const ariaM = sel.match(/^(a|button)?\[aria-label\*="([^"]+)"\s*i?\]$/i);
    if (ariaM) return (!ariaM[1] || this.tagName === ariaM[1].toUpperCase()) && String(this.attrs["aria-label"] || "").toLowerCase().includes(ariaM[2].toLowerCase());
    const dtM = sel.match(/^([a-z0-9-]+)?\[data-test-id(\*)?="([^"]+)"(?:\s+i)?\]$/i);
    if (dtM) return (!dtM[1] || this.tagName === dtM[1].toUpperCase()) && (dtM[2] === "*" ? String(this.attrs["data-test-id"] || "").toLowerCase().includes(dtM[3].toLowerCase()) : String(this.attrs["data-test-id"] || "") === dtM[3]);
    return /^[a-z0-9-]+$/i.test(sel) ? this.tagName === sel.toUpperCase() : false;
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

function buildPeriodicTableOverlay(doc, { withInspectorEffort = false } = {}) {
  const pane = doc.appendChild(new SyntheticPickerEl("div", { class: "cdk-overlay-pane" }));
  const egg = pane.appendChild(new SyntheticPickerEl("periodic-table-easter-egg", { displayContents: true }));
  const modal = egg.appendChild(new SyntheticPickerEl("div", { class: "ptable-modal", role: "dialog", "aria-label": "Periodic Table of Gemini Models" }));
  const closeBtn = modal.appendChild(new SyntheticPickerEl("div", { class: "ptable-header" })).appendChild(new SyntheticPickerEl("button", { class: "close-btn", "aria-label": "Close periodic table" }));
  const grid = modal.appendChild(new SyntheticPickerEl("div", { class: "ptable-grid" })), tileClicks = [], ctaClicks = [], effortButtons = {};
  for (let num = 1; num <= 18; num++) {
    const isC = num === 6, attrs = { class: isC ? "pt-tile is-selected" : "pt-tile", "data-num": String(num), "aria-pressed": isC ? "true" : "false", ...(isC ? { "data-orb": "carbon" } : {}) };
    grid.appendChild(new SyntheticPickerEl("button", attrs, isC ? "C" : "E" + num)).addEventListener("click", () => tileClicks.push(num));
  }
  const actions = modal.appendChild(new SyntheticPickerEl("div", { class: "ptable-inspector" })).appendChild(new SyntheticPickerEl("div", { class: "inspector-actions" }));
  actions.appendChild(new SyntheticPickerEl("button", { class: "cta-btn" }, "Switch to Carbon")).addEventListener("click", () => ctaClicks.push("cta"));
  if (withInspectorEffort) {
    for (const lv of ["Low", "Medium", "High"]) {
      const b = actions.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": lv === "Low" ? "true" : "false" }, lv));
      effortButtons[lv] = b;
      b.addEventListener("click", () => { for (const k of Object.keys(effortButtons)) effortButtons[k].setAttribute("aria-checked", k === lv ? "true" : "false"); });
    }
  }
  return { pane, closeBtn, tileClicks, ctaClicks, effortButtons };
}

test("AlternatePickerAdapter handles segmented pills, bottom-sheets, two-step menus, disabled quota states, and EDITOR_BUSY", async () => {
  const busyAdapter = new AlternatePickerAdapter({ getPageState: () => "STREAMING" });
  const busyRes = await busyAdapter.ensureThinkingLevel("HIGH", {}, new SyntheticPickerEl("document"));
  assert.equal(busyRes.verified, false);
  assert.equal(busyRes.statusCode, "EDITOR_BUSY");

  const adapter = new AlternatePickerAdapter();
  assert.equal(adapter.name, "alternate_picker");

  const docPill = new SyntheticPickerEl("document");
  const radioGroup = docPill.appendChild(new SyntheticPickerEl("div", { role: "radiogroup" }));
  const lowPill = radioGroup.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "true" }, "Low"));
  const medPill = radioGroup.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "false" }, "Medium"));
  const highPill = radioGroup.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "false" }, "High"));
  for (const pill of [lowPill, medPill, highPill]) {
    pill.addEventListener("click", (clicked) => {
      for (const p of [lowPill, medPill, highPill]) p.setAttribute("aria-checked", p === clicked ? "true" : "false");
    });
  }
  const pillRes = await adapter.ensureThinkingLevel("MED", { stepDelayMs: 0 }, docPill);
  assert.equal(pillRes.verified, true);
  assert.equal(pillRes.statusCode, "VERIFIED");
  assert.equal(pillRes.adapter, "alternate:segmented_pill");
  assert.equal(medPill.getAttribute("aria-checked"), "true");

  const docSheet = new SyntheticPickerEl("document");
  const sheet = docSheet.appendChild(new SyntheticPickerEl("mat-bottom-sheet-container", { role: "dialog" }));
  sheet.appendChild(new SyntheticPickerEl("button", { role: "menuitemradio", "aria-disabled": "true" }, "High"));
  const disRes = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, docSheet);
  assert.equal(disRes.verified, false);
  assert.equal(disRes.statusCode, "QUOTA_DOWNGRADED");
  assert.equal(disRes.quotaDowngraded, true);

  const docTwoStep = new SyntheticPickerEl("document");
  const switcher = docTwoStep.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  const triggerBtn = switcher.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "dialog", "aria-expanded": "false" }, "4 Carbon"));
  const dialog = docTwoStep.appendChild(new SyntheticPickerEl("dialog", { role: "dialog" }));
  dialog.visible = false;
  const subTrigger = dialog.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-expanded": "false" }, "Thinking depth"));
  const step2Menu = docTwoStep.appendChild(new SyntheticPickerEl("div", { role: "menu" }));
  step2Menu.visible = false;
  const step2High = step2Menu.appendChild(new SyntheticPickerEl("button", { role: "menuitemradio", "aria-checked": "false" }, "High"));
  triggerBtn.addEventListener("click", () => { dialog.visible = true; dialog.setAttribute("open", "true"); triggerBtn.setAttribute("aria-expanded", "true"); });
  subTrigger.addEventListener("click", () => { step2Menu.visible = true; subTrigger.setAttribute("aria-expanded", "true"); });
  step2High.addEventListener("click", () => step2High.setAttribute("aria-checked", "true"));

  const twoStepRes = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, docTwoStep);
  assert.equal(twoStepRes.verified, true);
  assert.equal(twoStepRes.adapter, "alternate:two_step_menu");
});

test("AlternatePickerAdapter Periodic-Table Easter-Egg guard never clicks pt-tiles, supports inspector/Escape/non-orb retry, bridges hidden-tab sleeps, and runs in VM", async () => {
  const adapter = new AlternatePickerAdapter();

  // 1. Periodic-Table inspector effort buttons
  const docInsp = new SyntheticPickerEl("document");
  const ptInsp = buildPeriodicTableOverlay(docInsp, { withInspectorEffort: true });
  ptInsp.closeBtn.addEventListener("click", () => ptInsp.pane.remove());
  const inspRes = await adapter.ensureThinkingLevel("MED", { stepDelayMs: 0 }, docInsp);
  assert.equal(inspRes.verified, true);
  assert.equal(inspRes.adapter, "periodic_table:inspector");
  assert.deepEqual(ptInsp.tileClicks, []);
  assert.deepEqual(ptInsp.ctaClicks, []);

  // 2. Non-orb switcher child click avoids orb re-trigger and verifies family-only closed pill ("4 Carbon")
  const docTransient = new SyntheticPickerEl("document");
  const switcher = docTransient.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  const modeBtn = switcher.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-expanded": "false" }));
  const orbSpan = modeBtn.appendChild(new SyntheticPickerEl("span", { "data-orb": "carbon", class: "element-orb" }, "C"));
  const nonOrbLabel = modeBtn.appendChild(new SyntheticPickerEl("span", { class: "mode-label" }, "4 Carbon"));
  let orbClicked = 0, nonOrbClicked = 0, openCount = 0;
  orbSpan.addEventListener("click", () => { orbClicked++; });
  const gemMenu = docTransient.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", displayContents: true }));
  const medItem = gemMenu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "Medium"));
  gemMenu.visible = false; medItem.visible = false;
  medItem.addEventListener("click", () => { medItem.setAttribute("aria-checked", "true"); gemMenu.visible = false; medItem.visible = false; });
  const openMenuOrEgg = () => {
    openCount++;
    if (openCount === 1) {
      const pt = buildPeriodicTableOverlay(docTransient, { withInspectorEffort: false });
      pt.closeBtn.addEventListener("click", () => pt.pane.remove());
    } else { gemMenu.visible = true; medItem.visible = true; }
  };
  modeBtn.addEventListener("click", openMenuOrEgg);
  nonOrbLabel.addEventListener("click", () => { nonOrbClicked++; openMenuOrEgg(); });
  const transRes = await adapter.ensureThinkingLevel("MED", { stepDelayMs: 0 }, docTransient);
  assert.equal(transRes.verified, true);
  assert.equal(orbClicked, 0);
  assert.equal(nonOrbClicked, 1);
  assert.equal(medItem.getAttribute("aria-checked"), "true");

  // 3. Escape-key Periodic-Table dismissal + dedicated composer effort button
  const docEsc = new SyntheticPickerEl("document");
  const inArea = docEsc.appendChild(new SyntheticPickerEl("div", { class: "input-area" }));
  const effortBtn = inArea.appendChild(
    new SyntheticPickerEl("button", { "data-test-id": "thinking-effort-trigger", "aria-label": "Thinking effort: Low" }, "Thinking: Low")
  );
  const ptEsc = buildPeriodicTableOverlay(docEsc, { withInspectorEffort: false });
  ptEsc.closeBtn.visible = false;
  docEsc.addEventListener("keydown", (ev) => { if (ev.key === "Escape") ptEsc.pane.remove(); });
  effortBtn.addEventListener("click", () => {
    const pop = docEsc.appendChild(new SyntheticPickerEl("div", { role: "menu" }));
    const highOpt = pop.appendChild(new SyntheticPickerEl("button", { role: "menuitemradio", "aria-checked": "false" }, "High"));
    highOpt.addEventListener("click", () => highOpt.setAttribute("aria-checked", "true"));
  });
  const escRes = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, docEsc);
  assert.equal(escRes.verified, true);
  assert.equal(escRes.adapter, "periodic_table:composer_effort");

  // 4. Unverified Periodic-Table modal emits sanitized uiSnapshot
  const docUnv = new SyntheticPickerEl("document");
  const unvInput = docUnv.appendChild(new SyntheticPickerEl("input-container"));
  unvInput.appendChild(new SyntheticPickerEl("button", { "data-test-id": "composer-mic-btn" }, "Microphone"));
  buildPeriodicTableOverlay(docUnv, { withInspectorEffort: false });
  const unvRes = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, docUnv);
  assert.equal(unvRes.verified, false);
  assert.equal(unvRes.statusCode, "UNVERIFIED_PICKER_UI");
  assert.ok(JSON.stringify(unvRes.uiSnapshot.nodes).includes("ptable-modal"));

  // 5. Hidden-tab >= 5ms CustomEvent sleep routing + VM stage serialization
  class FakeCustomEvent {
    constructor(type, init = {}) { this.type = type; this.bubbles = Boolean(init.bubbles); this.detail = init.detail ?? null; }
  }
  const bridgedMs = [];
  const docHidden = new SyntheticPickerEl("document");
  docHidden.hidden = true;
  docHidden.documentElement = docHidden.appendChild(new SyntheticPickerEl("html", { "data-wmc-gemx-sleep-bridge": "1" }));
  docHidden.defaultView = { document: docHidden, CustomEvent: FakeCustomEvent, setTimeout: () => 999, clearTimeout: () => {} };
  docHidden.addEventListener("wmc:gemx-sleep-req", (ev) => {
    const p = JSON.parse(ev.detail); bridgedMs.push(p.ms);
    docHidden.dispatchEvent(new FakeCustomEvent("wmc:gemx-sleep-done", { bubbles: true, detail: JSON.stringify({ reqId: p.reqId }) }));
  });
  const ptHidden = buildPeriodicTableOverlay(docHidden, { withInspectorEffort: false });
  ptHidden.closeBtn.addEventListener("click", () => ptHidden.pane.remove());
  const rg = docHidden.appendChild(new SyntheticPickerEl("div", { role: "radiogroup" }));
  const lowB = rg.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "true" }, "Low"));
  const highB = rg.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "false" }, "High"));
  highB.addEventListener("click", () => { lowB.setAttribute("aria-checked", "false"); highB.setAttribute("aria-checked", "true"); });

  const sandbox = { window: {} };
  vm.runInNewContext("(" + GeminiUiAnomalySerializer.getMainWorldBootstrap().toString() + ")()", sandbox);
  for (const fn of AlternatePickerAdapter.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")()", sandbox);
  }
  const vmRes = await sandbox.window.__WMC_GEMINI_PICKER_IDENTITY__.runAlternatePickerSync(docHidden, "HIGH", { stepDelayMs: 25 }, null);
  assert.equal(vmRes.verified, true);
  assert.equal(vmRes.adapter, "alternate:segmented_pill");
  assert.deepEqual(bridgedMs, [25, 25]);
});

test("test_ensureThinkingLevel_ptableOverlayPane", async () => {
  const doc = new SyntheticPickerEl("document");
  // Pre-existing .cdk-overlay-pane (e.g. tooltip or CDK container) that previously made overlays.length >= 1
  const staleOverlayPane = doc.appendChild(new SyntheticPickerEl("div", { class: "cdk-overlay-pane" }));
  staleOverlayPane.appendChild(new SyntheticPickerEl("div", { class: "mat-mdc-tooltip" }, "Model tooltip"));

  // Open Periodic Table modal dismissed ONLY via backdrop click (closeBtn hidden)
  const backdrop = doc.appendChild(new SyntheticPickerEl("div", { class: "cdk-overlay-backdrop" }));
  const pt = buildPeriodicTableOverlay(doc, { withInspectorEffort: false });
  pt.closeBtn.visible = false;
  let backdropClicks = 0;
  backdrop.addEventListener("click", () => {
    backdropClicks += 1;
    pt.pane.remove();
    backdrop.remove();
  });

  const switcher = doc.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  const modeBtn = switcher.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-expanded": "false" }));
  modeBtn.appendChild(new SyntheticPickerEl("span", { "data-orb": "carbon", class: "element-orb" }, "C"));
  const nonOrbLabel = modeBtn.appendChild(new SyntheticPickerEl("span", { class: "mode-label" }, "4 Carbon"));

  const gemMenu = doc.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", displayContents: true }));
  const lowItem = gemMenu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "Low"));
  const highItem = gemMenu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "High"));
  gemMenu.visible = false;
  lowItem.visible = false;
  highItem.visible = false;

  nonOrbLabel.addEventListener("click", () => {
    gemMenu.visible = true;
    lowItem.visible = true;
    highItem.visible = true;
  });
  highItem.addEventListener("click", () => {
    lowItem.setAttribute("aria-checked", "false");
    highItem.setAttribute("aria-checked", "true");
    gemMenu.visible = false;
    lowItem.visible = false;
    highItem.visible = false;
  });

  const adapter = new AlternatePickerAdapter();
  const res = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, doc);
  assert.equal(res.verified, true);
  assert.equal(res.statusCode, "VERIFIED");
  assert.equal(backdropClicks, 1);
  assert.equal(highItem.getAttribute("aria-checked"), "true");
});

test("test_ensureThinkingLevel_ptableThreeRetries", async () => {
  const adapter = new AlternatePickerAdapter();

  // Case A: Pre-mounted .cdk-overlay-pane + Periodic Table reopens twice, then opens gem-menu on Attempt 3
  const docRecover = new SyntheticPickerEl("document");
  docRecover.appendChild(new SyntheticPickerEl("div", { class: "cdk-overlay-pane" }));
  const switcher = docRecover.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  const modeBtn = switcher.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu" }, "4 Carbon"));
  const gemMenu = docRecover.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", displayContents: true }));
  const highItem = gemMenu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "High"));
  gemMenu.visible = false;
  highItem.visible = false;

  let triggerClicks = 0;
  modeBtn.addEventListener("click", () => {
    triggerClicks += 1;
    if (triggerClicks <= 3) {
      const pt = buildPeriodicTableOverlay(docRecover, { withInspectorEffort: false });
      if (triggerClicks === 1) {
        pt.closeBtn.addEventListener("click", () => pt.pane.remove());
      } else if (triggerClicks === 2) {
        pt.closeBtn.visible = false;
        const bd = docRecover.appendChild(new SyntheticPickerEl("div", { class: "cdk-overlay-backdrop" }));
        bd.addEventListener("click", () => { pt.pane.remove(); bd.remove(); });
      } else {
        pt.closeBtn.visible = false;
        docRecover.addEventListener("keydown", (ev) => { if (ev.key === "Escape") pt.pane.remove(); });
      }
    } else {
      gemMenu.visible = true;
      highItem.visible = true;
    }
  });
  highItem.addEventListener("click", () => {
    highItem.setAttribute("aria-checked", "true");
    gemMenu.visible = false;
    highItem.visible = false;
  });

  const recRes = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, docRecover);
  assert.equal(recRes.verified, true);
  assert.equal(recRes.statusCode, "VERIFIED");
  assert.equal(triggerClicks, 4);
  assert.equal(highItem.getAttribute("aria-checked"), "true");

  // Case B: Periodic Table reopens on every click -> stops cleanly after 3 attempts and leaves modal dismissed
  const docCap = new SyntheticPickerEl("document");
  const swCap = docCap.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  const btnCap = swCap.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu" }, "4 Carbon"));
  let capClicks = 0;
  btnCap.addEventListener("click", () => {
    capClicks += 1;
    const pt = buildPeriodicTableOverlay(docCap, { withInspectorEffort: false });
    pt.closeBtn.addEventListener("click", () => pt.pane.remove());
  });

  const capRes = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, docCap);
  assert.equal(capRes.verified, false);
  assert.equal(capRes.statusCode, "UNVERIFIED_PICKER_UI");
  assert.equal(capRes.adapter, "periodic_table:reintercepted");
  assert.equal(capClicks, 4);
  assert.equal(docCap.querySelectorAll(".ptable-modal").length, 0);
});

test("test_ensureThinkingLevel_xhighAndFallback", async () => {
  const adapter = new AlternatePickerAdapter();

  // Case A: Segmented pill supports Extra High (XHIGH) without false HIGH collision
  const docPill = new SyntheticPickerEl("document");
  const rg = docPill.appendChild(new SyntheticPickerEl("div", { role: "radiogroup" }));
  const highPill = rg.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "true" }, "High"));
  const xhighPill = rg.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "false" }, "Extra High"));
  for (const p of [highPill, xhighPill]) {
    p.addEventListener("click", (clicked) => {
      for (const item of [highPill, xhighPill]) item.setAttribute("aria-checked", item === clicked ? "true" : "false");
    });
  }
  const xhRes = await adapter.ensureThinkingLevel("XHIGH", { stepDelayMs: 0 }, docPill);
  assert.equal(xhRes.verified, true);
  assert.equal(xhRes.statusCode, "VERIFIED");
  assert.equal(xhighPill.getAttribute("aria-checked"), "true");

  // Case B: Catalog snapshot shows XHIGH unavailable on active model -> closest-live fallback to HIGH
  const docFb = new SyntheticPickerEl("document");
  const rgFb = docFb.appendChild(new SyntheticPickerEl("div", { role: "radiogroup" }));
  const lowFb = rgFb.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "true" }, "Low"));
  const highFb = rgFb.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "false" }, "High"));
  highFb.addEventListener("click", () => {
    lowFb.setAttribute("aria-checked", "false");
    highFb.setAttribute("aria-checked", "true");
  });
  const fbRes = await adapter.ensureThinkingLevel(
    "XHIGH",
    {
      stepDelayMs: 0,
      activeModel: "4 Carbon",
      catalogSnapshot: {
        accountSlot: 0,
        models: [{ slug: "4-carbon", label: "4 Carbon", selected: true, thinkingLevels: ["LOW", "MED", "HIGH"] }],
      },
    },
    docFb
  );
  assert.equal(fbRes.verified, true);
  assert.equal(fbRes.fallbackUsed, true);
  assert.equal(highFb.getAttribute("aria-checked"), "true");
});

test("test_ensureModelAndThinking_twoStepXhigh", async () => {
  const adapter = new AlternatePickerAdapter();
  const doc = new SyntheticPickerEl("document");
  const switcher = doc.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  const trigger = switcher.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-expanded": "false" }, "4 Carbon High"));

  const menu = doc.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", displayContents: true }));
  const mdlCarbon = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "4 Carbon"));
  const mdlNeon = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "4 Neon"));
  const lvlHigh = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "High"));
  const lvlXhigh = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "Extra High"));
  menu.visible = false;
  for (const it of [mdlCarbon, mdlNeon, lvlHigh, lvlXhigh]) it.visible = false;

  trigger.addEventListener("click", () => {
    menu.visible = true;
    for (const it of [mdlCarbon, mdlNeon, lvlHigh, lvlXhigh]) it.visible = true;
  });
  mdlNeon.addEventListener("click", () => {
    mdlCarbon.setAttribute("aria-checked", "false");
    mdlNeon.setAttribute("aria-checked", "true");
    trigger._text = "4 Neon";
    menu.visible = false;
    for (const it of [mdlCarbon, mdlNeon, lvlHigh, lvlXhigh]) it.visible = false;
  });
  lvlXhigh.addEventListener("click", () => {
    lvlHigh.setAttribute("aria-checked", "false");
    lvlXhigh.setAttribute("aria-checked", "true");
    trigger._text = "4 Neon Extra High";
    menu.visible = false;
    for (const it of [mdlCarbon, mdlNeon, lvlHigh, lvlXhigh]) it.visible = false;
  });

  const twoStepRes = await adapter.ensureModelAndThinking("4 Neon", "XHIGH", { stepDelayMs: 0 }, doc);
  assert.equal(twoStepRes.verified, true);
  assert.equal(twoStepRes.adapter, "alternate:two_step_model_thinking");
  assert.equal(mdlNeon.getAttribute("aria-checked"), "true");
  assert.equal(lvlXhigh.getAttribute("aria-checked"), "true");

  // Disabled requested model falls back via resolveClosestLiveOption to enabled live model + supported gear
  const fbModelRes = await adapter.ensureModelAndThinking(
    "4 Argon",
    "XHIGH",
    {
      stepDelayMs: 0,
      catalogSnapshot: {
        accountSlot: 0,
        models: [
          { slug: "4-argon", label: "4 Argon", disabled: true, thinkingLevels: ["LOW", "MED", "HIGH"] },
          { slug: "4-neon", label: "4 Neon", selected: true, thinkingLevels: ["LOW", "MED", "HIGH", "XHIGH"] },
        ],
      },
    },
    doc
  );
  assert.equal(fbModelRes.verified, true);
  assert.equal(fbModelRes.fallbackUsed, true);
  assert.equal(fbModelRes.resolvedModel, "4 Neon");
  assert.equal(fbModelRes.resolvedGear, "XHIGH");
});

test("test_ensureThinkingLevel_completePageState", async () => {
  let curState = "COMPLETE";
  const adapter = new AlternatePickerAdapter({ getPageState: () => curState });

  const doc = new SyntheticPickerEl("document");
  const switcher = doc.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  const trigger = switcher.appendChild(
    new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-expanded": "false" }, "4 Neon High")
  );
  const rg = doc.appendChild(new SyntheticPickerEl("div", { role: "radiogroup" }));
  const medPill = rg.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "false" }, "Medium"));
  const highPill = rg.appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "true" }, "High"));
  for (const pill of [medPill, highPill]) {
    pill.addEventListener("click", (clicked) => {
      for (const p of [medPill, highPill]) p.setAttribute("aria-checked", p === clicked ? "true" : "false");
    });
  }

  const singleRes = await adapter.ensureThinkingLevel("MED", { stepDelayMs: 0 }, doc);
  assert.equal(singleRes.verified, true);
  assert.equal(singleRes.statusCode, "VERIFIED");
  assert.equal(singleRes.pageState, "COMPLETE");
  assert.equal(medPill.getAttribute("aria-checked"), "true");

  trigger._text = "4 Neon Medium";
  const twoStepRes = await adapter.ensureModelAndThinking("4 Neon", "HIGH", { stepDelayMs: 0 }, doc);
  assert.equal(twoStepRes.verified, true);
  assert.equal(twoStepRes.statusCode, "VERIFIED");
  assert.equal(twoStepRes.pageState, "COMPLETE");
  assert.equal(highPill.getAttribute("aria-checked"), "true");

  curState = "THINKING";
  const busyRes = await adapter.ensureThinkingLevel("MED", { stepDelayMs: 0 }, doc);
  assert.equal(busyRes.verified, false);
  assert.equal(busyRes.statusCode, "EDITOR_BUSY");
});

test("test_ensureModelAndThinking_closedPill", async () => {
  const adapter = new AlternatePickerAdapter(), doc = new SyntheticPickerEl("document");
  const switcher = doc.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  let trigger = switcher.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-label": "Open mode picker" }, "4 Carbon"));
  let menu = null, curModel = "4 Carbon", curLevel = "Low";
  const mountMenu = () => {
    if (menu) menu.remove();
    menu = doc.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", displayContents: true }));
    const mk = (lbl, sel, fn) => { const el = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": sel ? "true" : "false" }, lbl)); el.addEventListener("click", fn); return el; };
    mk("4 Carbon", curModel === "4 Carbon", () => { curModel = "4 Carbon"; trigger._text = "Carbon"; });
    mk("4 Neon", curModel === "4 Neon", () => { curModel = "4 Neon"; trigger.remove(); trigger = switcher.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-label": "Open mode picker" }, "Neon")); trigger.addEventListener("click", mountMenu); });
    mk("Low", curLevel === "Low", () => { curLevel = "Low"; menu.remove(); menu = null; });
    mk("High", curLevel === "High", () => { curLevel = "High"; menu.remove(); menu = null; });
  };
  trigger.addEventListener("click", mountMenu);
  assert.deepEqual([(await adapter.ensureModelAndThinking("4-neon", "HIGH", { stepDelayMs: 0 }, doc)).verified, curModel, curLevel], [true, "4 Neon", "High"]);
  assert.equal((await adapter.ensureModelAndThinking("4 Neon", null, { stepDelayMs: 0 }, doc)).verified, true);
});

test("test_ensureThinkingLevel_sidenavGuard", async () => {
  const adapter = new AlternatePickerAdapter(), kernel = AlternatePickerAdapter.installInCurrentContext({});
  const containers = [
    ["bard-sidenav", {}], ["side-navigation-v2", {}], ["mat-sidenav", {}], ["nav", {}], ["aside", {}],
    ["div", { class: "conversations-container" }], ["div", { class: "sidenav-with-history-container" }],
  ];
  let sidenavClicks = 0;
  const mountSidenavButtons = (root) => containers.map(([tag, attrs]) => {
    const box = root.appendChild(new SyntheticPickerEl(tag, attrs));
    const dotBtn = box.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-label": "Notebook options" }, "More"));
    dotBtn.addEventListener("click", () => { sidenavClicks += 1; });
    return dotBtn;
  });

  const docOnlyNav = new SyntheticPickerEl("document");
  for (const btn of mountSidenavButtons(docOnlyNav)) assert.equal(kernel.isInsideChatOrInjected(btn), true);
  assert.deepEqual(kernel.findAlternatePickerTriggers(docOnlyNav), []);
  const unvRes = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, docOnlyNav);
  assert.equal(unvRes.verified, false);
  assert.equal(unvRes.statusCode, "UNVERIFIED_PICKER_UI");
  assert.equal(sidenavClicks, 0);

  const docWithPicker = new SyntheticPickerEl("document");
  mountSidenavButtons(docWithPicker);
  const switcher = docWithPicker.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  const modeBtn = switcher.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu" }, "4 Neon"));
  const menu = docWithPicker.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", displayContents: true }));
  const highItem = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "false" }, "High"));
  menu.visible = false; highItem.visible = false;
  modeBtn.addEventListener("click", () => { menu.visible = true; highItem.visible = true; });
  highItem.addEventListener("click", () => { highItem.setAttribute("aria-checked", "true"); menu.visible = false; highItem.visible = false; });

  assert.deepEqual(kernel.findAlternatePickerTriggers(docWithPicker), [modeBtn]);
  const okRes = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, docWithPicker);
  assert.equal(okRes.verified, true);
  assert.equal(okRes.statusCode, "VERIFIED");
  assert.equal(sidenavClicks, 0);
});

test("test_ensureModelAndThinking_completeIdle", async () => {
  let state = "COMPLETE";
  const adapter = new AlternatePickerAdapter({ getPageState: () => state }), doc = new SyntheticPickerEl("document");
  doc.appendChild(new SyntheticPickerEl("bard-mode-switcher")).appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu" }, "4 Neon High"));
  const highPill = doc.appendChild(new SyntheticPickerEl("div", { role: "radiogroup" })).appendChild(new SyntheticPickerEl("button", { role: "radio", "aria-checked": "true" }, "High"));
  const completeRes = await adapter.ensureModelAndThinking("4 Neon", "HIGH", { stepDelayMs: 0 }, doc);
  assert.deepEqual([completeRes.verified, completeRes.pageState, highPill.getAttribute("aria-checked")], [true, "COMPLETE", "true"]);
  state = "STREAMING";
  const busyRes = await adapter.ensureModelAndThinking("4 Neon", "HIGH", { stepDelayMs: 0 }, doc);
  assert.deepEqual([busyRes.verified, busyRes.statusCode], [false, "EDITOR_BUSY"]);
});

test("test_ensureModelAndThinking_submenu", async () => {
  const adapter = new AlternatePickerAdapter(), doc = new SyntheticPickerEl("document");
  const sw = doc.appendChild(new SyntheticPickerEl("bard-mode-switcher"));
  const btn = sw.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-label": "Open mode picker, currently Neon Medium" }, "Neon Medium"));
  let menu = null, subOpen = false, curModel = "4 Neon", curLevel = "Medium", modelClicks = 0;
  const mountMenu = () => {
    if (menu) menu.remove();
    menu = doc.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", displayContents: true }));
    const mk = (lbl, sel, fn, attrs = {}) => { const el = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": sel ? "true" : "false", ...attrs }, lbl)); el.addEventListener("click", fn); return el; };
    mk("4 Carbon", curModel === "4 Carbon", () => { modelClicks += 1; curModel = "4 Carbon"; btn.setAttribute("aria-label", "Open mode picker, currently Carbon " + curLevel); }, { "aria-haspopup": "menu" });
    mk("4 Neon", curModel === "4 Neon", () => { modelClicks += 1; curModel = "4 Neon"; btn.setAttribute("aria-label", "Open mode picker, currently Neon " + curLevel); }, { "aria-haspopup": "menu" });
    mk("4 Helium", curModel === "4 Helium", () => { modelClicks += 1; curModel = "4 Helium"; btn.setAttribute("aria-label", "Open mode picker, currently Helium " + curLevel); });
    mk("Thinking level " + curLevel, false, () => { subOpen = true; mountMenu(); });
    if (subOpen) {
      mk("Medium", curLevel === "Medium", () => { curLevel = "Medium"; btn.setAttribute("aria-label", "Open mode picker, currently " + curModel.replace(/^4\s+/, "") + " Medium"); subOpen = false; menu.remove(); menu = null; });
      mk("High", curLevel === "High", () => { curLevel = "High"; btn.setAttribute("aria-label", "Open mode picker, currently " + curModel.replace(/^4\s+/, "") + " High"); subOpen = false; menu.remove(); menu = null; });
    }
  };
  btn.addEventListener("click", mountMenu);
  const rNoHop = await adapter.ensureModelAndThinking("4 Neon", "HIGH", { stepDelayMs: 0, skipModelSwitch: true }, doc);
  assert.deepEqual([rNoHop.verified, curModel, curLevel, modelClicks], [true, "4 Neon", "High", 0]);
  const rHelium = await adapter.ensureModelAndThinking("4 Helium", "MED", { stepDelayMs: 0 }, doc);
  assert.deepEqual([rHelium.verified, curModel, curLevel, modelClicks], [true, "4 Helium", "Medium", 1]);
});

test("test_ensureThinkingLevel_topBarGuard", async () => {
  const adapter = new AlternatePickerAdapter(), kernel = AlternatePickerAdapter.installInCurrentContext({}), doc = new SyntheticPickerEl("document");
  let blockedClicks = 0;
  const addBlocked = (p, attrs, txt) => {
    const b = p.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", ...attrs }, txt));
    b.addEventListener("click", () => { blockedClicks += 1; });
    return b;
  };
  for (const [tag, aria, txt] of [["header", "Conversation menu", "Menu"], ["top-bar-actions", "Actions", "Dots"], ["conversation-actions", "Chat", "3-dot"], [null, "More options", "More"], [null, "Share conversation", "Share"]]) addBlocked(tag ? doc.appendChild(new SyntheticPickerEl(tag)) : doc, { "aria-label": aria }, txt);
  assert.deepEqual(kernel.findAlternatePickerTriggers(doc), []);
  assert.equal((await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, doc)).statusCode, "UNVERIFIED_PICKER_UI");
  const menu = doc.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", displayContents: true }));
  for (const lbl of ["Share conversation", "Files in this chat"]) addBlocked(menu, { role: "menuitem", "aria-label": lbl }, lbl);
  assert.equal(kernel.inspectAlternateSurfaceOptions([menu], kernel.normalizeThinkingSpec("HIGH")).subTriggers.length, 0);
  assert.deepEqual([(await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0, _includeGemMenu: true }, doc)).verified, blockedClicks], [false, 0]);
  const fbBtn = doc.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-label": "Model list" }, "Alt"));
  const innerBtn = doc.appendChild(new SyntheticPickerEl("gem-button", { "data-test-id": "bard-mode-menu-button" })).appendChild(new SyntheticPickerEl("button", { "aria-label": "Open mode picker" }, "4 Neon"));
  assert.deepEqual(kernel.findAlternatePickerTriggers(doc), [innerBtn, fbBtn]);
});

test("test_installInCurrentContext_hostBind", async () => {
  class FakeEvt { constructor(type, init = {}) { this.type = type; this.bubbles = Boolean(init.bubbles); this.detail = init.detail ?? null; } }
  const kernel = AlternatePickerAdapter.installInCurrentContext({});
  let setCalls = 0, clrCalls = 0, rafCalls = 0, cafCalls = 0, timerSeq = 1;
  const attrs = new Map([["data-wmc-gemx-sleep-bridge", "1"]]), docListeners = new Map(), winListeners = new Map(), reqs = [];
  const doc = {
    hidden: false, visibilityState: "visible", hasFocus: () => false,
    documentElement: { getAttribute: (k) => attrs.get(k) ?? null, setAttribute: (k, v) => attrs.set(k, String(v)), removeAttribute: (k) => attrs.delete(k) },
    addEventListener: (t, fn) => docListeners.set(t, [...(docListeners.get(t) || []), fn]),
    dispatchEvent: (ev) => { for (const fn of docListeners.get(ev.type) || []) fn(ev); return true; },
  };
  const fakeWin = {
    document: doc, CustomEvent: FakeEvt,
    addEventListener: (t, fn) => winListeners.set(t, [...(winListeners.get(t) || []), fn]),
    removeEventListener: (t, fn) => winListeners.set(t, (winListeners.get(t) || []).filter((x) => x !== fn)),
    dispatchEvent: (ev) => { for (const fn of winListeners.get(ev.type) || []) fn(ev); return true; },
  };
  fakeWin.setTimeout = function setStrict(fn, ms) { if (this !== fakeWin) throw new TypeError("Illegal invocation"); setCalls += 1; if (ms < 4000) fn(); return ++timerSeq; };
  fakeWin.clearTimeout = function clrStrict() { if (this !== fakeWin) throw new TypeError("Illegal invocation"); clrCalls += 1; };
  fakeWin.requestAnimationFrame = function rafStrict(fn) { if (this !== fakeWin) throw new TypeError("Illegal invocation"); rafCalls += 1; fn(1); return 7; };
  fakeWin.cancelAnimationFrame = function cafStrict() { if (this !== fakeWin) throw new TypeError("Illegal invocation"); cafCalls += 1; };
  const rawRaf = fakeWin.requestAnimationFrame, rawCaf = fakeWin.cancelAnimationFrame;
  let holdBridge = false;
  doc.addEventListener("wmc:gemx-sleep-req", (ev) => {
    const parsed = JSON.parse(ev.detail); reqs.push(parsed);
    if (!holdBridge) fakeWin.dispatchEvent(new FakeEvt("wmc:gemx-sleep-done", { bubbles: true, detail: { reqId: parsed.reqId } }));
  });
  fakeWin.__WMC_HIDDEN_SLEEP_STATE__ = { origRaf: rawRaf, origCaf: rawCaf };
  const st = kernel.ensureHiddenSleepAndRafBridge(fakeWin);
  fakeWin.requestAnimationFrame(() => {}); fakeWin.cancelAnimationFrame(7);
  await kernel.sleepCompat(0, null, { defaultView: fakeWin, hidden: false });
  assert.deepEqual([rafCalls, cafCalls, setCalls >= 1, reqs.length], [1, 1, true, 0]);
  doc.hidden = true;
  await new Promise((r) => fakeWin.requestAnimationFrame(() => r()));
  doc.hidden = false; doc.visibilityState = "hidden";
  await new Promise((r) => fakeWin.requestAnimationFrame(() => r()));
  assert.deepEqual([rafCalls, reqs.map((x) => x.ms)], [1, [5, 5]]);
  holdBridge = true;
  const p1 = st.bridgeSleep(25), p2 = st.bridgeSleep(40);
  fakeWin.dispatchEvent(new FakeEvt("wmc:gemx-sleep-done", { bubbles: true, detail: JSON.stringify({ reqId: reqs[2].reqId, contextInvalidated: true }) }));
  await Promise.all([p1, p2]);
  assert.deepEqual([st.disarmed, fakeWin.requestAnimationFrame === rawRaf, fakeWin.cancelAnimationFrame === rawCaf, (winListeners.get("wmc:gemx-sleep-done") || []).length, clrCalls >= 2], [true, true, true, 0, true]);
  kernel.ensureHiddenSleepAndRafBridge(fakeWin);
  fakeWin.requestAnimationFrame(() => {});
  assert.deepEqual([fakeWin.requestAnimationFrame === rawRaf, rafCalls], [true, 2]);
});

test("test_ensureModelAndThinking_gemButton", async () => {
  const adapter = new AlternatePickerAdapter(), kernel = AlternatePickerAdapter.installInCurrentContext({}), doc = new SyntheticPickerEl("document");
  const gemBtn = doc.appendChild(new SyntheticPickerEl("gem-button", { "data-test-id": "bard-mode-menu-button" }));
  const innerBtn = gemBtn.appendChild(new SyntheticPickerEl("button", { "aria-label": "Open mode picker, currently Carbon High" }));
  const priSpan = innerBtn.appendChild(new SyntheticPickerEl("span", { class: "picker-primary-text" }, "Carbon"));
  const secSpan = innerBtn.appendChild(new SyntheticPickerEl("span", { class: "picker-secondary-text" }, "High"));
  innerBtn.appendChild(new SyntheticPickerEl("mat-icon", {}, "keyboard_arrow_down"));
  for (const el of [innerBtn, gemBtn]) Object.defineProperty(el, "textContent", { get: () => "CarbonHighkeyboard_arrow_down" });
  assert.deepEqual([kernel.extractSafeElementText(gemBtn), kernel.findAlternatePickerTriggers(doc)], ["Open mode picker, currently Carbon High", [innerBtn]]);
  const menu = doc.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", "data-test-id": "gem-mode-menu", displayContents: true }));
  const lowItem = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "true", class: "ng-star-inserted selected" }, "Low"));
  const highItem = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "false", class: "ng-star-inserted active" }, "High"));
  assert.deepEqual([kernel.isElementSelected(highItem), kernel.isElementSelected(lowItem)], [false, true]);
  let highClicks = 0, lowClicks = 0;
  const setOpen = (on) => { menu.visible = lowItem.visible = highItem.visible = on; };
  const markSelected = (onEl, offEl, offCls) => { offEl.setAttribute("aria-checked", "false"); offEl.setAttribute("class", offCls); onEl.setAttribute("aria-checked", "true"); onEl.setAttribute("class", "ng-star-inserted selected"); setOpen(false); };
  setOpen(false);
  for (const t of [innerBtn, priSpan]) t.addEventListener("click", () => setOpen(true));
  highItem.addEventListener("click", () => { highClicks += 1; markSelected(highItem, lowItem, "ng-star-inserted"); });
  lowItem.addEventListener("click", () => { lowClicks += 1; secSpan._text = ""; innerBtn.setAttribute("aria-label", "Open mode picker, currently Carbon"); markSelected(lowItem, highItem, "ng-star-inserted active"); });
  assert.deepEqual([(await adapter.ensureModelAndThinking("4 Carbon", "HIGH", { stepDelayMs: 0 }, doc)).verified, highClicks], [true, 1]);
  assert.deepEqual([(await adapter.ensureModelAndThinking("4 Carbon", "LOW", { stepDelayMs: 0 }, doc)).verified, lowClicks], [true, 1]);
  assert.deepEqual([(await adapter.ensureModelAndThinking("4 Carbon", "LOW", { stepDelayMs: 0 }, doc)).verified, lowClicks], [true, 1]);
});

test("test_ensureThinkingLevel_modePicker", async () => {
  const adapter = new AlternatePickerAdapter(), kernel = AlternatePickerAdapter.installInCurrentContext({}), doc = new SyntheticPickerEl("document");
  const zeroGem = doc.appendChild(new SyntheticPickerEl("gem-button", { "data-test-id": "bard-mode-menu-button" }));
  zeroGem.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 });
  assert.equal(kernel.isElementVisible(zeroGem), false);
  zeroGem.appendChild(new SyntheticPickerEl("button", { "aria-label": "Open mode picker" }, "4 Neon"));
  assert.equal(kernel.isElementVisible(zeroGem), true);
  zeroGem.remove();
  const directBtn = doc.appendChild(new SyntheticPickerEl("button", { "aria-label": "Open mode picker" }, "4 Carbon"));
  assert.deepEqual([kernel.findAlternatePickerTriggers(doc), kernel.findNonOrbModeSwitcherTarget(doc)?.button], [[directBtn], directBtn]);
  const dlg = doc.appendChild(new SyntheticPickerEl("dialog", { open: "", role: "dialog" }));
  const highOpt = dlg.appendChild(new SyntheticPickerEl("button", { role: "menuitemradio", "aria-checked": "false" }, "High"));
  dlg.visible = highOpt.visible = false;
  directBtn.addEventListener("click", () => { dlg.visible = highOpt.visible = true; });
  highOpt.addEventListener("click", () => highOpt.setAttribute("aria-checked", "true"));
  assert.equal((await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, doc)).verified, true);
});

test("test_ensureThinkingLevel_split", async () => {
  const adapter = new AlternatePickerAdapter(), doc = new SyntheticPickerEl("document");
  doc.location = { href: "https://gemini.google.com/u/2/app/s47", pathname: "/u/2/app/s47" };
  const area = doc.appendChild(new SyntheticPickerEl("input-container"));
  const btn = area.appendChild(new SyntheticPickerEl("bard-mode-switcher")).appendChild(new SyntheticPickerEl("button", { "aria-label": "Open mode picker" }, "4 Carbon"));
  const sib = area.appendChild(new SyntheticPickerEl("button", { "data-test-id": "thinking-effort-pill" }, "High"));
  let clicks = 0; btn.addEventListener("click", () => { clicks += 1; });
  const r1 = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, doc);
  assert.deepEqual([r1.verified, r1.pillMounted, r1.activeSlot, clicks], [true, true, "2", 0]);
  sib.remove(); assert.deepEqual([(await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, doc)).verified, clicks], [true, 0]);
  area.appendChild(sib); assert.deepEqual([(await adapter.ensureModelAndThinking("4 Carbon", "HIGH", { stepDelayMs: 0 }, doc)).verified, clicks], [true, 0]);
});

test("test_ensureThinkingLevel_diag", async () => {
  const adapter = new AlternatePickerAdapter(), doc = new SyntheticPickerEl("document");
  doc.location = { href: "https://gemini.google.com/u/3/app/d47", pathname: "/u/3/app/d47" };
  doc.appendChild(new SyntheticPickerEl("button", { "aria-label": "Open mode picker" }, "4 Carbon"));
  const fail = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, doc);
  assert.deepEqual([fail.verified, fail.statusCode, fail.pillMounted, fail.menuFound, fail.activeSlot], [false, "UNVERIFIED_PICKER_UI", true, false, "3"]);
  assert.equal(fail.logMsg.includes("pillText=") && fail.logMsg.includes("menuFound=false") && fail.logMsg.includes("activeSlot=3"), true);
  const gm = doc.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu" }));
  gm.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "High"));
  const ok = await adapter.ensureThinkingLevel("HIGH", { stepDelayMs: 0 }, doc);
  assert.deepEqual([ok.verified, ok.menuFound, ok.activeSlot], [true, true, "3"]);
});

test("test_ensureModelAndThinking_mobile", async () => {
  const adapter = new AlternatePickerAdapter(), kernel = AlternatePickerAdapter.installInCurrentContext({}), doc = new SyntheticPickerEl("document");
  doc.location = { href: "https://gemini.google.com/u/1/app/lr26alt", pathname: "/u/1/app/lr26alt" };
  const zr = { left: 0, top: 0, width: 0, height: 0 }, chatApp = doc.appendChild(new SyntheticPickerEl("chat-app", { class: "lr26 mobile", displayContents: true }));
  const closeBtn = chatApp.appendChild(new SyntheticPickerEl("side-navigation-v2")).appendChild(new SyntheticPickerEl("button", { "aria-label": "Close sidebar", "aria-expanded": "true" }, "Close sidebar"));
  const navWrap = chatApp.appendChild(new SyntheticPickerEl("main", { class: "chat-app" })).appendChild(new SyntheticPickerEl("header")).appendChild(new SyntheticPickerEl("nav")).appendChild(new SyntheticPickerEl("chat-app-side-nav-menu-button", {}, "", zr));
  const sw = navWrap.appendChild(new SyntheticPickerEl("div", { class: "side-nav-menu-button with-pill-ui" }, "", zr)).appendChild(new SyntheticPickerEl("bard-mode-switcher", { class: "sparkle-in-header mode-picker-in-header" }, "", zr));
  const pickerBtn = sw.appendChild(new SyntheticPickerEl("button", { "aria-haspopup": "menu", "aria-label": "Open mode picker, currently Neon Medium" }, "4 Neon Medium"));
  pickerBtn.visible = false;
  let closeClicks = 0, curLevel = "Medium", menu = null;
  closeBtn.addEventListener("click", () => { closeClicks += 1; closeBtn.setAttribute("aria-expanded", "false"); closeBtn.visible = false; pickerBtn.visible = true; });
  pickerBtn.addEventListener("click", () => {
    if (menu) menu.remove();
    menu = doc.appendChild(new SyntheticPickerEl("gem-menu", { role: "menu", displayContents: true }));
    menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": "true" }, "4 Neon"));
    const hi = menu.appendChild(new SyntheticPickerEl("gem-menu-item", { role: "menuitemradio", "aria-checked": curLevel === "High" ? "true" : "false" }, "High"));
    hi.addEventListener("click", () => { curLevel = "High"; pickerBtn._text = "4 Neon High"; hi.setAttribute("aria-checked", "true"); pickerBtn.setAttribute("aria-label", "Open mode picker, currently Neon High"); menu.remove(); menu = null; });
  });
  assert.equal(kernel.isElementVisible(navWrap), false);
  const res = await adapter.ensureModelAndThinking("4 Neon", "HIGH", { stepDelayMs: 0 }, doc);
  assert.deepEqual([closeClicks, kernel.isElementVisible(navWrap), res.verified, res.activeSlot, kernel.findAlternatePickerTriggers(doc)], [1, true, true, "1", [pickerBtn]]);
});
