import test from "node:test";
import assert from "node:assert/strict";
import { GeminiModelCatalogScraper } from "../../../../../lib/javascript/mxy/core/chromex/GeminiModelCatalogScraper.js";

function makeMockOptionEl({
  id = "",
  name = "",
  subtitle = "",
  disabled = false,
  selected = false,
  thinkingLevels = "",
  defaultThinking = "",
} = {}) {
  const attrs = {
    role: "menuitemradio",
    "data-model-id": id,
    "aria-disabled": disabled ? "true" : "false",
    "aria-selected": selected ? "true" : "false",
    "data-thinking-levels": thinkingLevels,
    "data-default-thinking": defaultThinking,
  };
  const nameNode = name ? { innerText: name, textContent: name } : null;
  const subNode = subtitle ? { innerText: subtitle, textContent: subtitle } : null;
  return {
    disabled,
    className: selected ? "mat-mdc-menu-item selected" : "mat-mdc-menu-item",
    innerText: [name, subtitle].filter(Boolean).join(" "),
    textContent: [name, subtitle].filter(Boolean).join(" "),
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
    },
    querySelector(sel) {
      if (sel.includes("model-name")) return nameNode;
      if (sel.includes("model-subtitle")) return subNode;
      return null;
    },
  };
}

function makeMockDoc({ url = "https://gemini.google.com/u/2/app", triggerLabel = "4 Neon", optionEls = [] } = {}) {
  const overlay = {
    querySelectorAll() {
      return optionEls;
    },
  };
  return {
    location: { href: url },
    querySelector(sel) {
      if (sel.includes("bard-mode-switcher")) {
        return { innerText: triggerLabel, textContent: triggerLabel };
      }
      return null;
    },
    querySelectorAll(sel) {
      if (sel.includes("cdk-overlay-container")) return [overlay];
      return optionEls;
    },
  };
}

test("test_normalizeSlotKey_and_slugifyModelLabel", () => {
  assert.equal(GeminiModelCatalogScraper.VERSION, "1.0.0");
  assert.equal(typeof GeminiModelCatalogScraper.getMainWorldBootstrap(), "function");
  assert.equal(GeminiModelCatalogScraper.getMainWorldBootstraps().length, 5);

  assert.equal(GeminiModelCatalogScraper.normalizeSlotKey("https://gemini.google.com/u/3/app/abc"), 3);
  assert.equal(GeminiModelCatalogScraper.normalizeSlotKey("/u/1/app"), 1);
  assert.equal(GeminiModelCatalogScraper.normalizeSlotKey(2), 2);
  assert.equal(GeminiModelCatalogScraper.normalizeSlotKey("/app"), 0);

  assert.equal(GeminiModelCatalogScraper.slugifyModelLabel("4 Carbon"), "4-carbon");
  assert.equal(GeminiModelCatalogScraper.slugifyModelLabel("4 Nova", "gemini-4-nova"), "4-nova");
  assert.equal(GeminiModelCatalogScraper.slugifyModelLabel("4 Neon", "model-option-1"), "4-neon");
  assert.equal(GeminiModelCatalogScraper.slugifyModelLabel("Gemini 4 Hydrogen Thinking"), "4-hydrogen-thinking");
  assert.equal(GeminiModelCatalogScraper.slugifyModelLabel("4 Nova Ultra"), "4-nova-ultra");

  assert.equal(GeminiModelCatalogScraper.normalizeThinkingLevel("Extra High"), "XHIGH");
  assert.equal(GeminiModelCatalogScraper.normalizeThinkingLevel("[medium]"), "MED");
  assert.equal(GeminiModelCatalogScraper.normalizeThinkingLevel("Non-thinking"), "NONE");
});

test("test_scrapeCatalogFromDoc_and_slotCache", () => {
  const doc = makeMockDoc({
    url: "https://gemini.google.com/u/2/app",
    triggerLabel: "4 Neon",
    optionEls: [
      makeMockOptionEl({
        id: "gemini-4-carbon",
        name: "4 Carbon",
        subtitle: "Deep reasoning (Low, Medium, High)",
        thinkingLevels: "LOW,MED,HIGH",
        defaultThinking: "MED",
      }),
      makeMockOptionEl({
        id: "gemini-4-neon",
        name: "4 Neon",
        subtitle: "Fast frontier coding (Low, Medium, High, Extra High)",
        selected: true,
        thinkingLevels: "LOW,MED,HIGH,XHIGH",
        defaultThinking: "HIGH",
      }),
      makeMockOptionEl({
        id: "gemini-4-nova",
        name: "4 Nova",
        subtitle: "Unlisted future model",
        thinkingLevels: "LOW,HIGH",
      }),
      makeMockOptionEl({ name: "Extra High" }),
    ],
  });

  const scraped = GeminiModelCatalogScraper.scrapeCatalogFromDoc(doc, { nowMs: 1765450000000 });
  assert.equal(scraped.accountSlot, 2);
  assert.equal(scraped.triggerLabel, "4 Neon");
  assert.equal(scraped.models.length, 3);
  assert.equal(scraped.models[0].slug, "4-carbon");
  assert.equal(scraped.models[1].slug, "4-neon");
  assert.equal(scraped.models[2].slug, "4-nova");
  assert.deepEqual(scraped.standaloneThinkingLevels, ["XHIGH"]);

  const rt = {};
  GeminiModelCatalogScraper.installInCurrentContext(rt);
  const snap = rt.buildSlotCatalogSnapshot(scraped);
  assert.equal(rt.modelCatalogBySlot["2"].models.length, 3);
  assert.equal(snap.bySlug["4-neon"].defaultThinking, "HIGH");
});

test("test_scrapeCatalogFromDoc_helium", () => {
  assert.equal(GeminiModelCatalogScraper.slugifyModelLabel("4 Helium"), "4-helium");
  assert.equal(GeminiModelCatalogScraper.slugifyModelLabel("Gemini 4 Helium Thinking"), "4-helium-thinking");

  const doc = makeMockDoc({
    url: "https://gemini.google.com/u/1/app",
    triggerLabel: "4 Helium",
    optionEls: [
      makeMockOptionEl({
        id: "gemini-4-helium",
        name: "4 Helium",
        subtitle: "Fast lightweight helper (Low, Medium, High)",
        thinkingLevels: "LOW,MED,HIGH",
      }),
      makeMockOptionEl({
        id: "thinking-level-submenu",
        name: "Thinking level",
        subtitle: "Medium",
      }),
    ],
  });

  const scraped = GeminiModelCatalogScraper.scrapeCatalogFromDoc(doc, { nowMs: 1765450000001 });
  assert.equal(scraped.models.length, 1);
  assert.equal(scraped.models[0].slug, "4-helium");
  assert.equal(scraped.models[0].defaultThinking, "LOW");
  assert.deepEqual(scraped.standaloneThinkingLevels, ["MED"]);
});

test("test_diffCatalogAgainstExpected_detectsDrift", () => {
  const expectedCatalog = {
    models: [
      { slug: "4-carbon", label: "4 Carbon", thinking_levels: ["LOW", "MED", "HIGH"], default_thinking: "MED" },
      { slug: "4-neon", label: "4 Neon", thinking_levels: ["LOW", "MED", "HIGH", "XHIGH"], default_thinking: "HIGH" },
      { slug: "4-argon", label: "4 Argon", thinking_levels: ["LOW", "MED", "HIGH"], default_thinking: "MED" },
    ],
  };

  const liveSnap = GeminiModelCatalogScraper.buildSlotCatalogSnapshot({
    accountSlot: 0,
    models: [
      { slug: "4-carbon", label: "4 Carbon Pro", disabled: true, thinkingLevels: ["LOW", "MED"] },
      { slug: "4-neon", label: "4 Neon", thinkingLevels: ["LOW", "MED", "HIGH", "XHIGH", "ULTRA"] },
      { slug: "4-quasar", label: "4 Quasar", thinkingLevels: ["LOW", "HIGH"] },
    ],
  });

  const drift = GeminiModelCatalogScraper.diffCatalogAgainstExpected(liveSnap, expectedCatalog);
  assert.equal(drift.hasDrift, true);
  assert.equal(drift.severity, "warn");
  const kinds = drift.items.map((x) => x.kind);
  assert.ok(kinds.includes("renamed_label"));
  assert.ok(kinds.includes("disabled_model"));
  assert.ok(kinds.includes("disabled_tier"));
  assert.ok(kinds.includes("new_thinking_level"));
  assert.ok(kinds.includes("new_model"));
  assert.ok(kinds.includes("missing_model"));
  assert.ok(drift.reviewFiles.includes("config/model_tiers.json"));
});

test("test_resolveClosestLiveOption_fallback", () => {
  const snap = GeminiModelCatalogScraper.buildSlotCatalogSnapshot({
    accountSlot: 1,
    models: [
      { slug: "4-carbon", label: "4 Carbon", disabled: true, thinkingLevels: ["LOW", "MED", "HIGH"] },
      { slug: "4-neon", label: "4 Neon", selected: true, thinkingLevels: ["LOW", "MED", "HIGH"] },
    ],
  });

  const fallback = GeminiModelCatalogScraper.resolveClosestLiveOption(snap, {
    model: "4-carbon",
    gear: "XHIGH",
  });
  assert.equal(fallback.found, true);
  assert.equal(fallback.model.slug, "4-neon");
  assert.equal(fallback.gear, "HIGH");
  assert.equal(fallback.fallbackUsed, true);
});
