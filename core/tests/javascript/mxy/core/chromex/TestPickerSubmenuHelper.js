import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { PickerSubmenuHelper } from "../../../../../lib/javascript/mxy/core/chromex/PickerSubmenuHelper.js";

function makeRowEl(text, attrs = {}) {
  const map = { ...attrs };
  const events = [];
  const icons = Array.isArray(attrs.icons) ? attrs.icons : [];
  let clicks = 0;
  return {
    textContent: text,
    className: String(attrs.class || ""),
    disabled: Boolean(attrs.disabled),
    events,
    get clicks() { return clicks; },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(map, k) ? String(map[k]) : null; },
    setAttribute(k, v) { map[k] = String(v); },
    querySelectorAll(sel) {
      return String(sel || "").includes("mat-icon") ? icons : [];
    },
    focus() { events.push("focus"); },
    click() { clicks += 1; events.push("click"); if (typeof attrs.onClick === "function") attrs.onClick(); },
    dispatchEvent(ev) {
      events.push(String(ev?.type || "ev") + ":" + String(ev?.key || ""));
      if (typeof attrs.onKey === "function") attrs.onKey(ev);
      return true;
    },
  };
}

test("test_normalizeModelText", () => {
  assert.equal(PickerSubmenuHelper.normalizeModelText("4 Helium High arrow_drop_down"), "Helium High");
  assert.equal(PickerSubmenuHelper.normalizeModelText("4 Neon High expand_more"), "Neon High");
  assert.equal(PickerSubmenuHelper.normalizeModelText("Gemini 4 HeliumExtra High"), "Helium Extra High");
  assert.ok(PickerSubmenuHelper.FAMILY_TOKENS.includes("helium"));
  assert.ok(PickerSubmenuHelper.FAMILY_TOKENS.includes("hydrogen"));
});

test("test_extractFamily_helium", () => {
  assert.equal(PickerSubmenuHelper.extractFamily("4 Helium High"), "helium");
  assert.equal(PickerSubmenuHelper.extractFamily("4 Hydrogen Low"), "hydrogen");
  assert.equal(PickerSubmenuHelper.extractFamily("4 Neon Medium"), "neon");
  assert.equal(PickerSubmenuHelper.extractFamily("4 Carbon"), "carbon");
});

test("test_normalizeGear", () => {
  assert.equal(PickerSubmenuHelper.normalizeGear("Extra High"), "XHIGH");
  assert.equal(PickerSubmenuHelper.normalizeGear("High"), "HIGH");
  assert.equal(PickerSubmenuHelper.normalizeGear("Medium"), "MED");
  assert.equal(PickerSubmenuHelper.normalizeGear("Low"), "LOW");
  assert.equal(PickerSubmenuHelper.normalizeGear("none"), "");
});

test("test_parseCurrentlyAriaLabel", () => {
  const neonMed = PickerSubmenuHelper.parseCurrentlyAriaLabel("Open mode picker, currently Neon Medium");
  assert.equal(neonMed.matched, true);
  assert.equal(neonMed.family, "neon");
  assert.equal(neonMed.gear, "MED");

  const heliumHigh = PickerSubmenuHelper.parseCurrentlyAriaLabel("Open mode picker, currently 4 Helium High");
  assert.equal(heliumHigh.matched, true);
  assert.equal(heliumHigh.family, "helium");
  assert.equal(heliumHigh.gear, "HIGH");

  const xhigh = PickerSubmenuHelper.parseCurrentlyAriaLabel("Open mode picker, currently Carbon Extra High");
  assert.equal(xhigh.matched, true);
  assert.equal(xhigh.family, "carbon");
  assert.equal(xhigh.gear, "XHIGH");

  const plain = PickerSubmenuHelper.parseCurrentlyAriaLabel("Open mode picker");
  assert.equal(plain.matched, false);
  assert.equal(plain.family, "");
  assert.equal(plain.gear, "");
});

test("test_isThinkingSubmenuRow", () => {
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow("Thinking level"), true);
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow("LVL:Thinking level"), true);
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow("Thinking level Medium"), true);
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow(makeRowEl("Thinking", { "data-test-id": "thinking-level-row" })), true);
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow("4 Hydrogen Thinking"), false);
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow("4 Helium"), false);
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow("High"), false);
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow("Medium"), false);
});

test("test_isThinkingSubmenuRow_accordion", () => {
  const expIcon = { getAttribute: (k) => (k === "fonticon" ? "expand_more" : null), textContent: "" };
  const liveAccordion = makeRowEl("Thinking level", {
    value: "thinking_level",
    role: "menuitem",
    "aria-haspopup": "false",
    "aria-expanded": "false",
    class: "expandable",
    icons: [expIcon],
  });
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow(liveAccordion), true);

  const labelOnlyAccordion = makeRowEl("Medium", {
    role: "menuitem",
    "aria-haspopup": "false",
    "aria-expanded": "false",
    class: "expandable",
    icons: [expIcon],
  });
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow(labelOnlyAccordion), true);

  const modelRow = makeRowEl("4 Neon", {
    role: "menuitemradio",
    "aria-checked": "true",
    class: "expandable",
    "aria-expanded": "false",
  });
  assert.equal(PickerSubmenuHelper.isThinkingSubmenuRow(modelRow), false);
});

test("test_expandThinkingSubmenu_click", async () => {
  let expanded = false;
  const subRow = makeRowEl("Thinking level", { onClick: () => { expanded = true; } });
  const leafItems = [makeRowEl("Low"), makeRowEl("Medium"), makeRowEl("High")];
  const res = await PickerSubmenuHelper.expandThinkingSubmenu(subRow, {
    stepDelayMs: 0,
    pollTicks: 2,
    queryItems: () => (expanded ? leafItems : [subRow]),
  });
  assert.equal(res.expanded, true);
  assert.equal(res.method, "click");
  assert.equal(subRow.clicks, 1);
});

test("test_expandThinkingSubmenu_expanded", async () => {
  const accordion = makeRowEl("Thinking level", {
    value: "thinking_level",
    role: "menuitem",
    "aria-haspopup": "false",
    "aria-expanded": "false",
    class: "expandable",
    onClick: () => {
      const next = accordion.getAttribute("aria-expanded") === "true" ? "false" : "true";
      accordion.setAttribute("aria-expanded", next);
    },
    onKey: (ev) => {
      if (ev?.type === "keydown" && (ev.key === "Enter" || ev.key === " ")) {
        const next = accordion.getAttribute("aria-expanded") === "true" ? "false" : "true";
        accordion.setAttribute("aria-expanded", next);
      }
    },
  });
  const first = await PickerSubmenuHelper.expandThinkingSubmenu(accordion, {
    stepDelayMs: 0,
    pollTicks: 2,
    queryItems: () => [accordion],
  });
  assert.equal(first.expanded, true);
  assert.equal(first.method, "click");
  assert.equal(accordion.getAttribute("aria-expanded"), "true");
  assert.equal(accordion.clicks, 1);
  assert.equal(accordion.events.some((e) => e.startsWith("keydown:")), false);

  const second = await PickerSubmenuHelper.expandThinkingSubmenu(accordion, {
    stepDelayMs: 0,
    pollTicks: 2,
    queryItems: () => [accordion],
  });
  assert.equal(second.expanded, true);
  assert.equal(second.method, "already_open");
  assert.equal(accordion.getAttribute("aria-expanded"), "true");
  assert.equal(accordion.clicks, 1);
});

test("test_expandThinkingSubmenu_keyboard", async () => {
  let expanded = false;
  const subRow = makeRowEl("Thinking level", {
    onKey: (ev) => { if (ev?.key === "ArrowRight") expanded = true; },
  });
  const leafItems = [makeRowEl("Low"), makeRowEl("High")];
  const res = await PickerSubmenuHelper.expandThinkingSubmenu(subRow, {
    stepDelayMs: 0,
    pollTicks: 2,
    queryItems: () => (expanded ? leafItems : [subRow]),
  });
  assert.equal(res.expanded, true);
  assert.equal(res.method, "keyboard");
  assert.ok(subRow.events.includes("keydown:ArrowRight"));
});

test("test_selectLevelFromSubmenu_click", async () => {
  let expanded = false;
  let highSelected = false;
  const subRow = makeRowEl("Thinking level", { onClick: () => { expanded = true; } });
  const highRow = makeRowEl("High", { onClick: () => { highSelected = true; } });
  const inspectMenu = () => {
    if (!expanded) return { levelSelected: false, targetLevelEntry: null, menuDump: ["LVL:Thinking level"] };
    if (highSelected) highRow.setAttribute("aria-checked", "true");
    return {
      levelSelected: highSelected,
      targetLevelEntry: { el: highRow, selected: highSelected, disabled: false, primary: "High" },
      menuDump: ["LVL:High" + (highSelected ? "(SELECTED)" : "")],
    };
  };
  const res = await PickerSubmenuHelper.selectLevelFromSubmenu(
    { gear: "HIGH", label: "High" },
    { items: [subRow], stepDelayMs: 0, postClickDelayMs: 0, pollTicks: 2, inspectMenu }
  );
  assert.equal(res.handled, true);
  assert.equal(res.expanded, true);
  assert.equal(res.verified, true);
  assert.equal(highRow.clicks, 1);
});

test("test_selectLevelFromSubmenu_accordion", async () => {
  let highSelected = false;
  const accordion = makeRowEl("Thinking level", {
    value: "thinking_level",
    role: "menuitem",
    "aria-haspopup": "false",
    "aria-expanded": "false",
    class: "expandable",
    onClick: () => {
      const next = accordion.getAttribute("aria-expanded") === "true" ? "false" : "true";
      accordion.setAttribute("aria-expanded", next);
    },
  });
  const highRow = makeRowEl("High", { onClick: () => { highSelected = true; } });
  const inspectMenu = () => {
    if (accordion.getAttribute("aria-expanded") !== "true") {
      return { levelSelected: false, targetLevelEntry: null, menuDump: ["LVL:Thinking level"] };
    }
    if (highSelected) highRow.setAttribute("aria-checked", "true");
    return {
      levelSelected: highSelected,
      targetLevelEntry: { el: highRow, selected: highSelected, disabled: false, primary: "High" },
      menuDump: ["LVL:High" + (highSelected ? "(SELECTED)" : "")],
    };
  };
  const res = await PickerSubmenuHelper.selectLevelFromSubmenu(
    { gear: "HIGH", label: "High" },
    { items: [accordion], stepDelayMs: 0, postClickDelayMs: 0, pollTicks: 2, inspectMenu }
  );
  assert.equal(res.handled, true);
  assert.equal(res.expanded, true);
  assert.equal(res.verified, true);
  assert.equal(accordion.getAttribute("aria-expanded"), "true");
  assert.equal(accordion.clicks, 1);
  assert.equal(highRow.clicks, 1);
});

test("test_selectLevelFromSubmenu_disabled", async () => {
  let expanded = false;
  const subRow = makeRowEl("Thinking level", { onClick: () => { expanded = true; } });
  const xhighRow = makeRowEl("Extra High", { disabled: true });
  const inspectMenu = () => (
    expanded
      ? { levelSelected: false, targetLevelEntry: { el: xhighRow, selected: false, disabled: true, primary: "Extra High" } }
      : { levelSelected: false, targetLevelEntry: null }
  );
  const res = await PickerSubmenuHelper.selectLevelFromSubmenu(
    { gear: "XHIGH", label: "Extra High" },
    { items: [subRow], stepDelayMs: 0, postClickDelayMs: 0, pollTicks: 2, inspectMenu }
  );
  assert.equal(res.handled, true);
  assert.equal(res.disabled, true);
  assert.equal(res.verified, false);
});

test("test_getMainWorldBootstraps_vm", async () => {
  const sandbox = { window: {} };
  for (const fn of PickerSubmenuHelper.getMainWorldBootstraps()) {
    vm.runInNewContext("(" + fn.toString() + ")()", sandbox);
  }
  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  assert.equal(typeof rt.parseCurrentlyAriaLabel, "function");
  assert.equal(typeof rt.isSubmenuExpanded, "function");
  assert.equal(typeof rt.isThinkingSubmenuRow, "function");
  assert.equal(typeof rt.expandThinkingSubmenu, "function");
  assert.equal(typeof rt.selectLevelFromSubmenu, "function");
  const parsed = rt.parseCurrentlyAriaLabel("Open mode picker, currently 4 Helium Medium");
  assert.equal(parsed.family, "helium");
  assert.equal(parsed.gear, "MED");
});
