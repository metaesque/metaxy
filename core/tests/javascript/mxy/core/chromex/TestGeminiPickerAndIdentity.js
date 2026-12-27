import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { GeminiPageRuntime } from "../../../../../lib/javascript/mxy/core/chromex/GeminiPageRuntime.js";
import {
  GemMenuPopoverAdapter,
  AlternatePickerAdapter,
  FlightEventRingBuffer,
  GeminiPickerAndIdentity,
  serializeUiAnomalySnapshot,
  extractVerifiedAccountIdentity,
  buildAccountScopedGeminiUrl,
} from "../../../../../lib/javascript/mxy/core/chromex/GeminiPickerAndIdentity.js";

function makeFacadeEl(tagName, attrs = {}, text = "", parent = null) {
  const el = {
    tagName: String(tagName || "DIV").toUpperCase(),
    attrs: { ...attrs },
    _text: String(text || ""),
    children: [],
    parent,
    visible: true,
    disabled: Boolean(attrs.disabled !== undefined),
    get parentElement() {
      return this.parent;
    },
    get textContent() {
      return [this._text, ...this.children.map((c) => c.textContent)].filter(Boolean).join(" ").trim();
    },
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attrs, k) ? String(this.attrs[k]) : null;
    },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    },
    hasAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attrs, k);
    },
    getBoundingClientRect() {
      return this.visible ? { left: 10, top: 20, width: 140, height: 32 } : { left: 0, top: 0, width: 0, height: 0 };
    },
    addEventListener(type, fn) {
      if (type === "click") (this._clicks || (this._clicks = [])).push(fn);
    },
    click() {
      for (const fn of this._clicks || []) fn(this);
    },
    matchesSingle(rawSel) {
      const sel = rawSel.trim(), cls = String(this.attrs.class || "").split(/\s+/);
      if (sel === "a[aria-label]") return this.tagName === "A" && this.hasAttribute("aria-label");
      if (sel === "button[aria-label]") return this.tagName === "BUTTON" && this.hasAttribute("aria-label");
      if (sel.startsWith(".")) return cls.includes(sel.slice(1));
      const roleMatch = sel.match(/^\[role="([^"]+)"\]$/i);
      if (roleMatch) return String(this.attrs.role || "").toLowerCase() === roleMatch[1].toLowerCase();
      if (/^[a-z0-9-]+$/i.test(sel)) return this.tagName === sel.toUpperCase();
      return false;
    },
    querySelectorAll(selList) {
      const parts = String(selList).split(",").map((s) => s.trim()).filter(Boolean), out = [];
      const walk = (n) => {
        for (const ch of n.children) {
          if (parts.some((p) => ch.matchesSingle(p))) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    },
  };
  if (parent) parent.children.push(el);
  return el;
}

function makeSleepVmFixture({ hidden = false, visibilityState = "visible", focused = false } = {}) {
  class FakeCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.detail = init.detail !== undefined ? init.detail : null;
    }
  }
  const attrs = new Map([["data-wmc-gemx-sleep-bridge", "1"]]);
  const docListeners = new Map();
  const winListeners = new Map();
  const counts = { set: 0, clr: 0, raf: 0, caf: 0 };
  const mockDoc = {
    hidden,
    visibilityState,
    hasFocus: () => focused,
    documentElement: {
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
    },
    addEventListener(type, fn) {
      const arr = docListeners.get(type) || [];
      arr.push(fn);
      docListeners.set(type, arr);
    },
    dispatchEvent(ev) {
      for (const fn of docListeners.get(ev.type) || []) fn(ev);
      return true;
    },
  };
  let timerSeq = 1;
  const mockWin = {
    document: mockDoc,
    CustomEvent: FakeCustomEvent,
    __WMC_GEMINI_RUNTIME__: {
      getPageState: () => "IDLE",
      ensureThinkingLevelOnly: async () => ({ verified: true, statusCode: "VERIFIED", pageState: "IDLE" }),
    },
    addEventListener(type, fn) {
      const arr = winListeners.get(type) || [];
      arr.push(fn);
      winListeners.set(type, arr);
    },
    removeEventListener(type, fn) {
      const arr = winListeners.get(type) || [];
      winListeners.set(type, arr.filter((x) => x !== fn));
    },
    dispatchEvent(ev) {
      for (const fn of winListeners.get(ev.type) || []) fn(ev);
      return true;
    },
  };
  mockWin.setTimeout = function strictSet(fn, ms) {
    if (this !== mockWin) throw new TypeError("Illegal invocation");
    counts.set += 1;
    const id = ++timerSeq;
    if (ms < 4000) fn();
    return id;
  };
  mockWin.clearTimeout = function strictClr() {
    if (this !== mockWin) throw new TypeError("Illegal invocation");
    counts.clr += 1;
  };
  mockWin.requestAnimationFrame = function strictRaf(cb) {
    if (this !== mockWin) throw new TypeError("Illegal invocation");
    counts.raf += 1;
    cb(16);
    return 44;
  };
  mockWin.cancelAnimationFrame = function strictCaf() {
    if (this !== mockWin) throw new TypeError("Illegal invocation");
    counts.caf += 1;
  };
  return { FakeCustomEvent, mockDoc, mockWin, winListeners, counts };
}

test("test_getMainWorldBootstrap_facadeAndVm", async () => {
  const pickerSrc = fs
    .readFileSync(
      new URL("../../../../../lib/javascript/mxy/core/chromex/GeminiPickerAndIdentity.js", import.meta.url),
      "utf8"
    )
    .replace(/\r\n/g, "\n");
  assert.equal((pickerSrc.match(/\bexport\s+class\b/g) || []).length, 1);

  assert.equal(GeminiPickerAndIdentity.VERSION, "1.0.1");
  assert.equal(GeminiPickerAndIdentity.MAX_SNAPSHOT_BYTES, 8192);
  assert.equal(GeminiPickerAndIdentity.DEFAULT_RING_CAPACITY, 50);
  assert.equal(new GemMenuPopoverAdapter().name, "gem_menu");
  assert.equal(new AlternatePickerAdapter().name, "alternate_picker");
  assert.equal(new FlightEventRingBuffer().capacity, 50);
  assert.equal(typeof serializeUiAnomalySnapshot, "function");
  assert.equal(typeof extractVerifiedAccountIdentity, "function");
  assert.equal(typeof buildAccountScopedGeminiUrl, "function");

  const vmDoc = makeFacadeEl("document");
  const rg = makeFacadeEl("div", { role: "radiogroup" }, "", vmDoc);
  const lowPill = makeFacadeEl("button", { role: "radio", "aria-checked": "true" }, "Low", rg);
  const highPill = makeFacadeEl("button", { role: "radio", "aria-checked": "false" }, "High", rg);
  highPill.addEventListener("click", () => {
    lowPill.setAttribute("aria-checked", "false");
    highPill.setAttribute("aria-checked", "true");
  });

  let pageState = "IDLE";
  const sandbox = {
    document: vmDoc,
    window: {
      document: vmDoc,
      location: { href: "https://gemini.google.com/u/1/app" },
      WIZ_global_data: { oPEP7c: "wade@hq.example.com", S06Grb: "123456789012345" },
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
      __WMC_GEMINI_RUNTIME__: {
        getPageState: () => pageState,
        pollTurnStreamState: () => ({ pageState }),
        captureTurnBaseline: () => ({ userCount: 1, modelCount: 1 }),
        ensureThinkingLevelOnly: async () => ({
          verified: false,
          statusCode: "UNVERIFIED_PICKER_UI",
          quotaDowngraded: false,
          pageState: "IDLE",
          logMsg: "gem-menu missing",
        }),
      },
    },
  };

  const bootSrc = "(" + GeminiPickerAndIdentity.getMainWorldBootstrap().toString() + ")()";
  const kernel = vm.runInNewContext(bootSrc, sandbox);
  assert.equal(kernel.version, "1.0.1");
  assert.ok(sandbox.window.__WMC_GEMINI_PICKER_IDENTITY__);

  const rt = sandbox.window.__WMC_GEMINI_RUNTIME__;
  const syncRes = await rt.ensureThinkingLevelOnly("HIGH", { stepDelayMs: 0 });
  assert.equal(syncRes.verified, true);
  assert.equal(syncRes.adapter, "alternate:segmented_pill");

  pageState = "STREAMING";
  rt.pollTurnStreamState({});
  assert.ok(rt.getFlightEvents().some((e) => e.kind === "picker_sync_fallback"));
  assert.ok(rt.getFlightEvents().some((e) => e.kind === "state_transition" && e.to === "STREAMING"));

  const id = rt.extractVerifiedAccountIdentity();
  assert.equal(id.email, "wade@hq.example.com");
  assert.equal(id.userIndex, 1);
  assert.equal(rt.buildAccountScopedGeminiUrl("/app", id), "https://gemini.google.com/u/1/app");
  assert.equal(
    rt.buildAccountScopedGeminiUrl("/app", { ...id, userIndex: null }),
    "https://gemini.google.com/app?authuser=wade%40hq.example.com"
  );
  assert.equal(rt.serializeUiAnomalySnapshot({ reason: "vm_check" }).pageState, "STREAMING");
});

test("test_installInCurrentContext_andMainWorld", async () => {
  const legacyCalls = [];
  await GeminiPageRuntime.executeInMainWorld(
    11,
    () => ({ ok: true }),
    {},
    {
      async executeScript(opts) {
        legacyCalls.push(opts);
        if (opts.func === GeminiPageRuntime.getMainWorldBootstrap()) return [{ result: "1.2.0" }];
        return [{ result: { ok: true } }];
      },
    }
  );
  assert.equal(legacyCalls.length, 2);

  const currentCalls = [];
  await GeminiPageRuntime.executeInMainWorld(
    12,
    () => ({ ok: true }),
    {},
    {
      async executeScript(opts) {
        currentCalls.push(opts);
        if (opts.func === GeminiPageRuntime.getMainWorldBootstrap()) {
          return [{ result: GeminiPageRuntime.VERSION }];
        }
        return [{ result: { ok: true } }];
      },
    }
  );
  assert.equal(currentCalls.length, 4);
  assert.equal(currentCalls[0].func, GeminiPageRuntime.getMainWorldBootstrap());
  assert.equal(currentCalls[1].func, GeminiPageRuntime.getMainWorldWellnessBootstrap());
  assert.equal(currentCalls[2].func, GeminiPickerAndIdentity.getMainWorldBootstrap());

  const prevWin = globalThis.window;
  try {
    globalThis.window = {
      setTimeout: (fn) => setTimeout(fn, 0),
      clearTimeout: (id) => clearTimeout(id),
      __WMC_GEMINI_RUNTIME__: { getPageState: () => "IDLE" },
    };
    const installed = GeminiPickerAndIdentity.installInCurrentContext();
    assert.equal(installed.version, "1.0.1");
    assert.equal(globalThis.window.__WMC_GEMINI_RUNTIME__.__pickerAndIdentityVersion, "1.0.1");
    assert.ok(GeminiPickerAndIdentity.getMainWorldBootstraps().length >= 6);
  } finally {
    globalThis.window = prevWin;
  }
});

test("test_getMainWorldBootstrap_visibleRaf", async () => {
  const { FakeCustomEvent, mockDoc, mockWin, counts } = makeSleepVmFixture({
    hidden: false,
    visibilityState: "visible",
    focused: false,
  });
  const bridgedMs = [];
  mockDoc.addEventListener("wmc:gemx-sleep-req", (ev) => {
    const parsed = JSON.parse(ev.detail);
    bridgedMs.push(parsed.ms);
    mockWin.dispatchEvent(new FakeCustomEvent("wmc:gemx-sleep-done", { bubbles: true, detail: { reqId: parsed.reqId } }));
  });

  const sandbox = { document: mockDoc, window: mockWin, CustomEvent: FakeCustomEvent };
  vm.runInNewContext("(" + GeminiPickerAndIdentity.getMainWorldBootstrap().toString() + ")()", sandbox);

  // Unfocused visible tab must pass straight to receiver-bound origRaf with zero bridged events.
  await new Promise((resolve) => mockWin.requestAnimationFrame(() => resolve()));
  assert.equal(counts.raf, 1);
  assert.deepEqual(bridgedMs, []);

  // Hidden tab via document.hidden === true or visibilityState === "hidden" routes via bridge.
  mockDoc.hidden = true;
  await new Promise((resolve) => mockWin.requestAnimationFrame(() => resolve()));
  assert.equal(counts.raf, 1);
  assert.deepEqual(bridgedMs, [5]);

  mockDoc.hidden = false;
  mockDoc.visibilityState = "hidden";
  await new Promise((resolve) => mockWin.requestAnimationFrame(() => resolve()));
  assert.equal(counts.raf, 1);
  assert.deepEqual(bridgedMs, [5, 5]);
});

test("test_getMainWorldBootstrap_teardown", async () => {
  const { FakeCustomEvent, mockDoc, mockWin, winListeners, counts } = makeSleepVmFixture({
    hidden: true,
    visibilityState: "hidden",
    focused: false,
  });
  const rawOrigRaf = mockWin.requestAnimationFrame;
  const rawOrigCaf = mockWin.cancelAnimationFrame;
  const reqs = [];
  mockDoc.addEventListener("wmc:gemx-sleep-req", (ev) => {
    reqs.push(JSON.parse(ev.detail));
  });

  const sandbox = { document: mockDoc, window: mockWin, CustomEvent: FakeCustomEvent };
  vm.runInNewContext("(" + GeminiPickerAndIdentity.getMainWorldBootstrap().toString() + ")()", sandbox);
  const rt = mockWin.__WMC_GEMINI_RUNTIME__;
  assert.notEqual(mockWin.requestAnimationFrame, rawOrigRaf);
  assert.equal((winListeners.get("wmc:gemx-sleep-done") || []).length, 1);

  const p1 = rt.sleep(20);
  const p2 = rt.sleep(35);
  assert.equal(reqs.length, 2);

  mockWin.dispatchEvent(
    new FakeCustomEvent("wmc:gemx-sleep-done", {
      bubbles: true,
      detail: JSON.stringify({ reqId: reqs[0].reqId, contextInvalidated: true }),
    })
  );
  await Promise.all([p1, p2]);

  assert.equal(mockWin.__WMC_HIDDEN_SLEEP_STATE__.disarmed, true);
  assert.equal(mockWin.requestAnimationFrame, rawOrigRaf);
  assert.equal(mockWin.cancelAnimationFrame, rawOrigCaf);
  assert.equal((winListeners.get("wmc:gemx-sleep-done") || []).length, 0);

  const prevSet = counts.set;
  await rt.sleep(25);
  assert.equal(reqs.length, 2);
  assert.ok(counts.set > prevSet);

  mockWin.requestAnimationFrame(() => {});
  mockWin.cancelAnimationFrame(44);
  assert.equal(counts.raf, 1);
  assert.equal(counts.caf, 1);

  // Subsequent ensureThinkingLevelOnly must not re-hijack native rAF once disarmed.
  await rt.ensureThinkingLevelOnly("HIGH");
  assert.equal(mockWin.requestAnimationFrame, rawOrigRaf);
});
