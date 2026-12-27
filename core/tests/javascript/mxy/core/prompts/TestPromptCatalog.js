import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { PromptCatalog } from "../../../../../lib/javascript/mxy/core/prompts/PromptCatalog.js";

test("test_normalizeStem_and_hydrateVars", () => {
  assert.equal(PromptCatalog.normalizeStem("config/prompts/sprint_plan.md"), "sprint_plan");
  assert.equal(PromptCatalog.normalizeStem("./config/prompts/sprint_plan.md"), "sprint_plan");
  assert.equal(PromptCatalog.normalizeStem("probe_followup"), "probe_followup");
  assert.throws(() => PromptCatalog.normalizeStem("../escape"), /INVALID_PROMPT_TEMPLATE/);
  assert.throws(() => PromptCatalog.normalizeStem("config/../escape.md"), /INVALID_PROMPT_TEMPLATE/);
  assert.throws(() => PromptCatalog.normalizeStem("/abs/escape.md"), /INVALID_PROMPT_TEMPLATE/);

  const hydrated = PromptCatalog.hydrateVars(
    "Gear {{GEAR}} in {{FIVE_TICKS}}text\n{{BODY}}\n{{FIVE_TICKS}}",
    { GEAR: "MED", BODY: "{{FIVE_TICKS}} literal stays literal" },
    { strict: true }
  );
  assert.ok(hydrated.includes("Gear MED in `````text"));
  assert.ok(hydrated.includes("{{FIVE_TICKS}} literal stays literal"));

  assert.throws(
    () => PromptCatalog.hydrateVars("Missing {{UNSET_KEY}}", {}, { strict: true }),
    /Unresolved prompt placeholder/
  );
});

test("test_extractSection_fenceSafeSlicing", () => {
  const sample = [
    "# Top Document",
    "",
    "## Alpha Gate",
    "",
    "Line 1 for {{TARGET}}.",
    "```markdown",
    "## Fake Heading Inside Fence",
    "```",
    "Line 2.",
    "",
    "## Beta Gate",
    "",
    "Trailing section.",
  ].join("\n");

  const alpha = PromptCatalog.extractSection(sample, "Alpha Gate");
  assert.ok(alpha.includes("## Fake Heading Inside Fence"));
  assert.ok(alpha.endsWith("Line 2."));
  assert.ok(!alpha.includes("Trailing section."));
  assert.throws(() => PromptCatalog.extractSection(sample, "Missing Gate"), /not found/);
});

test("test_preload_mv3FetchAndRenderSection", async () => {
  PromptCatalog.resetCache();
  let requestedUrl = "";
  const mockPayload = {
    schema_version: 1,
    catalog_sha12: "deadbeef1234",
    prompts: {
      sprint_oo_trim: {
        sha256_12: "112233445566",
        content: [
          "# OO Trim",
          "",
          "## One-File OO-Trim Turn",
          "",
          "[{{GEAR}}] Trim {{TARGET_REL}} now.",
          "",
          "## Stage-4 Host Action Verification",
          "",
          "Verify {{SPRINT_ID}}.",
        ].join("\n"),
      },
    },
    profiles: {},
    snippets: {
      mode_b_capture_rules: { content: "Use PATCH >= 12 KB." },
    },
  };

  await PromptCatalog.preload({
    force: true,
    chromeApi: {
      runtime: {
        getURL: (rel) => `chrome-extension://abc123/${rel}`,
      },
    },
    fetchFn: async (url) => {
      requestedUrl = url;
      return {
        ok: true,
        status: 200,
        json: async () => mockPayload,
      };
    },
  });

  assert.equal(requestedUrl, "chrome-extension://abc123/data/prompts_catalog.json");
  const rendered = PromptCatalog.renderSection("sprint_oo_trim", "One-File OO-Trim Turn", {
    GEAR: "MED",
    TARGET_REL: "gemx/Foo.js",
  });
  assert.equal(rendered, "[MED] Trim gemx/Foo.js now.");

  const snip = PromptCatalog.getTemplate("mode_b_capture_rules", { bucket: "snippets" });
  assert.equal(snip, "Use PATCH >= 12 KB.");
  PromptCatalog.resetCache();
});

test("test_loadFromFile_and_customOverride", () => {
  const tmpBase = fs.realpathSync(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(tmpBase, "wmc-prompt-cat-"));
  try {
    const catPath = path.join(dir, "prompts_catalog.json");
    fs.writeFileSync(
      catPath,
      JSON.stringify({
        schema_version: 1,
        prompts: {
          probe_round_cap: { content: "Cap {{PROBE_ROUND}}/{{MAX_ROUNDS}}" },
        },
        profiles: {},
        snippets: {},
      }),
      "utf8"
    );
    PromptCatalog.loadFromFile(catPath);
    assert.equal(
      PromptCatalog.render("probe_round_cap", { PROBE_ROUND: 1, MAX_ROUNDS: 1 }),
      "Cap 1/1"
    );
    assert.equal(
      PromptCatalog.render(
        "probe_round_cap",
        { PROBE_ROUND: 2 },
        { customTemplates: { probe_round_cap: "Custom {{PROBE_ROUND}}" } }
      ),
      "Custom 2"
    );
  } finally {
    PromptCatalog.resetCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("test_getCatalog_nodeAutoDiscovery", () => {
  PromptCatalog.resetCache();
  const body = PromptCatalog.render("probe_round_cap", {
    PROBE_ROUND: 1,
    MAX_ROUNDS: 1,
  });
  assert.ok(
    body.includes("1/1"),
    `Expected hydrated probe_round_cap in ${body.length}B`
  );
});
