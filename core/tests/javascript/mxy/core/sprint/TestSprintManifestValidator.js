import test from "node:test";
import assert from "node:assert/strict";
import { SprintManifestValidator } from "../../../../../lib/javascript/mxy/core/sprint/SprintManifestValidator.js";
import { SprintPlanReducer } from "../../../../../lib/javascript/mxy/core/sprint/SprintPlanReducer.js";

test("test_isSafeRelPath_and_scalarNormalizers", () => {
  assert.equal(SprintManifestValidator.normalizeRelPath("././core/package.json"), "core/package.json");
  assert.equal(SprintManifestValidator.isAlwaysGatedPath("./config/probe/allowlist.json"), true);
  assert.equal(SprintManifestValidator.isAlwaysGatedPath("core/package.json"), false);

  assert.equal(SprintManifestValidator.isSafeRelPath("Makefile"), true);
  assert.equal(SprintManifestValidator.isSafeRelPath("./AGENTS.md"), true);
  assert.equal(SprintManifestValidator.isSafeRelPath("./WORKSPACE_INVENTORY.md"), true);
  assert.equal(SprintManifestValidator.isSafeRelPath("../escape.py"), false);
  assert.equal(SprintManifestValidator.isSafeRelPath("/etc/passwd"), false);
  assert.equal(SprintManifestValidator.isSafeRelPath("~/secret.txt"), false);
  assert.equal(SprintManifestValidator.isSafeRelPath("todo\\bad.py"), false);
  assert.equal(SprintManifestValidator.isSafeRelPath("todo/node_modules/pkg/index.js"), false);
  assert.equal(SprintManifestValidator.isSafeRelPath("tasks/bin/sync_todos.py.bak"), false);
  assert.equal(SprintManifestValidator.isSafeRelPath("unscoped_root.py"), false);

  assert.equal(
    SprintManifestValidator.deriveTestMirrorPath("core/lib/javascript/mxy/core/sprint/SprintManifestValidator.js"),
    "core/tests/javascript/mxy/core/sprint/TestSprintManifestValidator.js"
  );
  assert.equal(SprintManifestValidator.deriveTestMirrorPath("Makefile"), null);

  assert.equal(SprintManifestValidator.normalizeGear("[medium]"), "MED");
  assert.equal(SprintManifestValidator.normalizeGear("NONE"), null);
  assert.equal(SprintManifestValidator.normalizeAutonomyMode("MANUAL"), "manual");
  assert.equal(SprintManifestValidator.normalizeAutonomyMode("invalid"), null);

  assert.equal(SprintManifestValidator.normalizeMaxDiscoveryTurns(undefined), 1);
  assert.equal(SprintManifestValidator.normalizeMaxDiscoveryTurns(-5), 0);
  assert.equal(SprintManifestValidator.normalizeMaxDiscoveryTurns("9"), 3);
  assert.equal(SprintManifestValidator.normalizeMaxDiscoveryTurns(true), null);
  assert.equal(SprintManifestValidator.normalizeMaxDiscoveryTurns(1.5), null);

  const merged = SprintManifestValidator.mergeManualActions(
    ["Reload extension"],
    ["reload extension", { label: "Restart hodo", cmd: "make hodo-serve", details: "v1.13.14" }]
  );
  assert.equal(merged.length, 2);
  assert.equal(merged[1].command, "make hodo-serve");
});

test("test_validateBatchSpec_expectedFilesCap", () => {
  assert.equal(SprintManifestValidator.MAX_EXPECTED_FILES, 6);
  assert.equal(SprintManifestValidator.MAX_EXPECTED_FILES_WITH_CONFIG, 8);

  const sixCode = [
    "core/lib/A.js",
    "core/tests/TestA.js",
    "core/lib/B.js",
    "core/tests/TestB.js",
    "core/lib/C.js",
    "core/tests/TestC.js",
  ];
  assert.equal(
      SprintManifestValidator.validateBatchSpec({ id: "B1", title: "Six code files", gear: "MED",
      expected_files: sixCode, prompt: "Build A, B, and C.", }).ok, true
  );

  const sevenCodeRes = SprintManifestValidator.validateBatchSpec({
    id: "B2",
    title: "Seven code files",
    gear: "MED",
    expected_files: [...sixCode, "core/lib/D.js"],
    prompt: "Too many code files.",
  });
  assert.equal(sevenCodeRes.ok, false);
  assert.match(sevenCodeRes.error, /exceeding max 6/);
  assert.match(sevenCodeRes.error, /split_current/);

  const sevenWithTwoCfg = SprintManifestValidator.validateBatchSpec({
    id: "B3",
    title: "Only two config files",
    gear: "MED",
    expected_files: [...sixCode.slice(0, 5), "chatx/manifest.json", "chatx/docs/CHANGELOG.md"],
    prompt: "Needs at least 3 config/doc files for cap 8.",
  });
  assert.equal(sevenWithTwoCfg.ok, false);
  assert.match(sevenWithTwoCfg.error, /exceeding max 6/);

  const eightWithThreeCfg = SprintManifestValidator.validateBatchSpec({
    id: "B4",
    title: "Eight with three config/doc files",
    gear: "MED",
    expected_files: [
      ...sixCode.slice(0, 5),
      "chatx/manifest.json",
      "chatx/docs/CHANGELOG.md",
      "config/prompts/notes.markdown",
    ],
    prompt: "Allowed up to 8 with 3 config/doc files.",
  });
  assert.equal(eightWithThreeCfg.ok, true);
  assert.equal(eightWithThreeCfg.batch.expected_files.length, 8);

  const nineWithFourCfg = SprintManifestValidator.validateBatchSpec({
    id: "B5",
    title: "Nine files exceeds hard cap 8",
    gear: "MED",
    expected_files: [
      ...sixCode.slice(0, 5),
      "chatx/manifest.json",
      "chatx/package.json",
      "chatx/data/gemx_defaults.json",
      "chatx/docs/CHANGELOG.md",
    ],
    prompt: "Exceeds 8.",
  });
  assert.equal(nineWithFourCfg.ok, false);
  assert.match(nineWithFourCfg.error, /exceeding max 8/);
});

test("test_validateBlueprintManifest_sprintIdCap", () => {
  assert.equal(SprintManifestValidator.MAX_SPRINT_ID_LEN, 16);
  assert.equal(SprintManifestValidator.LEGACY_MAX_SPRINT_ID_LEN, 80);

  assert.equal(SprintManifestValidator.isValidSprintId("P1B"), true);
  assert.equal(SprintManifestValidator.isValidSprintId("sprint-16-chars0"), true);
  assert.equal(SprintManifestValidator.isValidSprintId("sprint-17-chars00"), false);
  assert.equal(SprintManifestValidator.isValidSprintId("-bad"), false);

  assert.equal(
    SprintManifestValidator.isValidSprintId("sprint-2c-r4-legacy-ledger-id", { allowLegacy: true }),
    true
  );
  assert.equal(SprintManifestValidator.isValidSprintId("a".repeat(81), { allowLegacy: true }), false);

  const longSeedStrict = SprintManifestValidator.validateSeedManifest(
      { sprint_id: "sprint-17-chars00", title: "Too long for new Blueprint seed",
      target_projects: ["core"], objective: "Inspect modules.", }, { strictSprintId: true }
  );
  assert.equal(longSeedStrict.ok, false);
  assert.match(longSeedStrict.error, /1\.\.16-char slug/);

  const longManifestObj = {
    sprint_id: "sprint-2c-r4-legacy-ledger-id",
    title: "Legacy Read Compatibility",
    target_projects: ["core"],
    batches: [
      { id: "B1", title: "One", expected_files: ["core/package.json"], prompt: "1" },
    ],
  };
  const rejectedNew = SprintManifestValidator.validateBlueprintManifest(longManifestObj);
  assert.equal(rejectedNew.ok, false);
  assert.match(rejectedNew.error, /1\.\.16-char slug/);

  const acceptedShort = SprintManifestValidator.validateBlueprintManifest({
    ...longManifestObj,
    sprint_id: "P1B",
  });
  assert.equal(acceptedShort.ok, true);
  assert.equal(acceptedShort.manifest.sprint_id, "P1B");

  const acceptedLegacyRead = SprintManifestValidator.validateManifest(longManifestObj);
  assert.equal(acceptedLegacyRead.ok, true);
  assert.equal(acceptedLegacyRead.manifest.sprint_id, "sprint-2c-r4-legacy-ledger-id");

  const overflowLegacy = SprintManifestValidator.validateManifest({
    ...longManifestObj,
    sprint_id: "x".repeat(81),
  });
  assert.equal(overflowLegacy.ok, false);
  assert.match(overflowLegacy.error, /1\.\.80-char slug/);
});

test("test_validateSeedManifest_and_manifest", () => {
  assert.equal(
      SprintManifestValidator.validateBatchSpec({ id: "this-batch-id-exceeds-twenty-four-chars",
      title: "Too long", gear: "HIGH", expected_files: ["core/package.json"], prompt: "Run",
      }).ok, false
  );
  assert.equal(
    SprintManifestValidator.validateBatchSpec({
      id: "B1",
      title: "Empty files",
      gear: "HIGH",
      expected_files: [],
      prompt: "Run",
    }).ok,
    false
  );

  const seedRes = SprintManifestValidator.validateSeedManifest({
    sprint_id: "sprint-2d-seed",
    title: "Seed Check",
    target_projects: ["core", "chatx", "core"],
    objective: "Inspect modules and emit Turn-0 plan.",
    autonomy_mode: "MANUAL",
    max_discovery_turns: 2,
    context_files: [
      "./AGENTS.md",
      "Makefile",
      "core/docs/AGENTS.md",
      "tasks/docs/AGENTS.md",
      "chatx/docs/AGENTS.md",
      "core/lib/A.js",
      "core/lib/B.js",
    ],
  });
  assert.equal(seedRes.ok, true);
  assert.deepEqual(seedRes.seed.target_projects, ["core", "chatx"]);
  assert.equal(seedRes.seed.gear, "HIGH");
  assert.equal(seedRes.seed.autonomy_mode, "manual");
  assert.equal(seedRes.seed.context_files.length, 7);

  const fencedToken = "\x60\x60\x60";
  const fencedManifest =
    fencedToken +
    "json\n" +
    JSON.stringify({
      sprint_id: "p1b-manifest-16c",
      title: "Validated Manifest",
      target_projects: ["core", "tasks"],
      max_discovery_turns: 7,
      context_files: ["./Makefile"],
      batches: [
        {
          id: "B1",
          title: "Batch 1",
          gear: "[med]",
          expected_files: ["./core/package.json"],
          prompt: "Do B1.",
        },
      ],
    }) +
    "\n" +
    fencedToken;
  const mRes = SprintManifestValidator.validateManifest(fencedManifest);
  assert.equal(mRes.ok, true);
  assert.equal(mRes.manifest.max_discovery_turns, 3);
  assert.equal(mRes.manifest.batches[0].gear, "MED");
  assert.deepEqual(mRes.manifest.batches[0].expected_files, ["core/package.json"]);

  const dupRes = SprintManifestValidator.validateManifest({
    sprint_id: "dup-check",
    title: "Dup",
    target_projects: ["core"],
    batches: [
      { id: "B1", title: "One", expected_files: ["core/package.json"], prompt: "1" },
      { id: "b1", title: "Two", expected_files: ["core/Makefile"], prompt: "2" },
    ],
  });
  assert.equal(dupRes.ok, false);
});

test("test_validateUpdate_splitAndCapChecks", () => {
  const splitRes = SprintManifestValidator.validateUpdate({
    op: "split_current",
    reason: "Keep HIGH turn compact",
    current_batch: { id: "B1", expected_files: ["core/lib/A.js"] },
    insert_batches: [
      { id: "b1", title: "Merged A test", expected_files: ["core/tests/TestA.js"], prompt: "Add TestA." },
      { id: "B1B", title: "Part B", expected_files: ["core/lib/B.js"], prompt: "Build B." },
      { id: "b1b", title: "Dup B", expected_files: ["core/tests/TestB.js"], prompt: "Add TestB." },
    ],
  });
  assert.equal(splitRes.ok, true);
  assert.deepEqual(splitRes.update.current_batch.expected_files, ["core/lib/A.js", "core/tests/TestA.js"]);
  assert.equal(splitRes.update.insert_batches.length, 1);
  assert.deepEqual(splitRes.update.insert_batches[0].expected_files, ["core/lib/B.js", "core/tests/TestB.js"]);

  // 7..12 files in split_current auto-split deterministically instead of throwing 422
  const autoSplitMerge = SprintManifestValidator.validateUpdate({
    op: "split_current",
    current_batch: {
      id: "B1",
      expected_files: ["core/lib/A.js", "core/tests/TestA.js", "core/lib/B.js", "core/tests/TestB.js"],
    },
    insert_batches: [
      {
        id: "b1",
        title: "Pushes B1 to 7 paired code files",
        expected_files: ["core/lib/C.js", "core/tests/TestC.js", "core/lib/D.js"],
        prompt: "Auto-split 7 files.",
      },
    ],
  });
  assert.equal(autoSplitMerge.ok, true);
  assert.equal(autoSplitMerge.update.current_batch.id, "B1a");
  assert.deepEqual(autoSplitMerge.update.current_batch.expected_files, [
    "core/lib/A.js",
    "core/tests/TestA.js",
    "core/lib/B.js",
    "core/tests/TestB.js",
  ]);
  assert.equal(autoSplitMerge.update.insert_batches.length, 1);
  assert.equal(autoSplitMerge.update.insert_batches[0].id, "B1b");
  assert.deepEqual(autoSplitMerge.update.insert_batches[0].expected_files, [
    "core/lib/C.js",
    "core/tests/TestC.js",
    "core/lib/D.js",
  ]);

  // >12 files in split_current still fails closed
  const over12Merge = SprintManifestValidator.validateUpdate({
    op: "split_current",
    current_batch: {
      id: "B1",
      expected_files: [
        "core/lib/F1.js", "core/lib/F2.js", "core/lib/F3.js",
        "core/lib/F4.js", "core/lib/F5.js", "core/lib/F6.js",
      ],
    },
    insert_batches: [
      {
        id: "b1",
        title: "Pushes B1 to 13 files",
        expected_files: [
          "core/lib/F7.js", "core/lib/F8.js", "core/lib/F9.js",
          "core/lib/F10.js", "core/lib/F11.js", "core/lib/F12.js", "core/lib/F13.js",
        ],
        prompt: "Reject >12 files.",
      },
    ],
  });
  assert.equal(over12Merge.ok, false);
  assert.match(over12Merge.error, /exceeding max 12/);

  const implicitAct = SprintManifestValidator.validateUpdate({
    append_manual_actions: ["Reload chrome://extensions"],
  });
  assert.equal(implicitAct.ok, true);
  assert.equal(implicitAct.update.op, "append_manual_actions");
});

test("test_validateManifest_nameAndDataOnly", () => {
  const seedByName = SprintManifestValidator.validateSeedManifest({
    sprint_id: "P2.8",
    name: "Human Corpus Wave Seed",
    data_only: true,
    target_projects: ["qs"],
    objective: "Summarize transcripts.",
  });
  assert.equal(seedByName.ok, true);
  assert.equal(seedByName.seed.name, "Human Corpus Wave Seed");
  assert.equal(seedByName.seed.title, "Human Corpus Wave Seed");
  assert.equal(seedByName.seed.data_only, true);

  const badDataOnly = SprintManifestValidator.validateSeedManifest({
    sprint_id: "P2.8",
    name: "Bad Flag",
    data_only: "yes",
    target_projects: ["qs"],
    objective: "Fail on non-boolean data_only.",
  });
  assert.equal(badDataOnly.ok, false);
  assert.match(badDataOnly.error, /data_only/);

  const manifestByName = SprintManifestValidator.validateManifest({
    sprint_id: "W-04",
    name: "QS Summary Wave 04",
    target_projects: ["qs"],
    batches: [
      {
        id: "B1",
        name: "Summarize first pair",
        expected_files: [
          "qs/data/analysis/c01/summary.md",
          "qs/data/analysis/c02/summary.md",
        ],
        run_tests: false,
        prompt: "Emit summaries.",
      },
    ],
  });
  assert.equal(manifestByName.ok, true);
  assert.equal(manifestByName.manifest.name, "QS Summary Wave 04");
  assert.equal(manifestByName.manifest.title, "QS Summary Wave 04");
  assert.equal(manifestByName.manifest.batches[0].name, "Summarize first pair");
  assert.equal(manifestByName.manifest.batches[0].title, "Summarize first pair");
  assert.equal(SprintPlanReducer.isDataOnlyManifestOrSeed(manifestByName.manifest), true);
  assert.equal(SprintPlanReducer.isDataOnlyArtifactPath("qs/data/analysis/c01/summary.md"), true);
  assert.equal(SprintPlanReducer.isDataOnlyArtifactPath("hcip/data/sim/sim_data.js"), false);
  assert.equal(SprintManifestValidator.MAX_SPRINT_PACK_NAME_CHARS, 14);
  assert.equal(SprintPlanReducer.formatSprintPackName("P2.8"), "sp_P2.8.txt");
  assert.equal(SprintPlanReducer.formatSprintPackName("P2.8", "B1A"), "P2.8_B1A.txt");
  const slugA = SprintPlanReducer.formatSprintPackName("sprint-2c-r4-legacy-ledger-id", "B12-hydrator-a");
  const slugB = SprintPlanReducer.formatSprintPackName("sprint-2c-r4-legacy-ledger-id", "B12-hydrator-b");
  assert.ok(slugA.length <= 14, `Expected <= 14 chars, got ${slugA} (${slugA.length})`);
  assert.ok(slugB.length <= 14, `Expected <= 14 chars, got ${slugB} (${slugB.length})`);
  assert.notEqual(slugA, slugB);
});

test("test_validateManifest_kindsAndDesignManual", () => {
  const defaultSeed = SprintManifestValidator.validateSeedManifest({
    sprint_id: "K-DEF",
    title: "Default Omitted Kind",
    target_projects: ["core"],
    objective: "Verify omitted kind backward compatibility.",
  });
  assert.equal(defaultSeed.ok, true);
  assert.equal(defaultSeed.seed.kind, "impl");
  assert.equal(defaultSeed.seed.autonomy_mode, "yolo");
  assert.equal(defaultSeed.seed.data_only, false);
  assert.equal(defaultSeed.seed.max_discovery_turns, 1);

  for (const validKind of ["impl", "design", "corpus", "audit"]) {
    const res = SprintManifestValidator.validateSeedManifest({
      sprint_id: "K-ALL",
      title: "Valid Kind",
      kind: validKind.toUpperCase(),
      target_projects: ["core"],
      objective: "Check valid kind.",
    });
    assert.equal(res.ok, true);
    assert.equal(res.seed.kind, validKind);
  }

  const badKind = SprintManifestValidator.validateManifest({
    sprint_id: "K-BAD",
    title: "Invalid Kind",
    kind: "research",
    target_projects: ["core"],
    batches: [{ id: "B1", title: "One", expected_files: ["core/package.json"], prompt: "Go" }],
  });
  assert.equal(badKind.ok, false);
  assert.match(badKind.error, /kind/);

  const designSeed = SprintManifestValidator.validateSeedManifest({
    sprint_id: "K-DES-S",
    title: "Collaborative Design Seed",
    kind: "design",
    autonomy_mode: "yolo",
    target_projects: ["chatx"],
    objective: "Co-design ADR.",
  });
  assert.equal(designSeed.ok, true);
  assert.equal(designSeed.seed.kind, "design");
  assert.equal(designSeed.seed.autonomy_mode, "manual");

  const designManifest = SprintManifestValidator.validateManifest({
    sprint_id: "K-DES-M",
    title: "Collaborative Design Manifest",
    kind: "design",
    autonomy_mode: "yolo",
    target_projects: ["chatx"],
    batches: [{ id: "B1", title: "Draft ADR", expected_files: ["chatx/docs/ADR.md"], prompt: "Write ADR." }],
  });
  assert.equal(designManifest.ok, true);
  assert.equal(designManifest.manifest.kind, "design");
  assert.equal(designManifest.manifest.autonomy_mode, "manual");
  assert.equal("post_batch_hook" in designManifest.manifest.batches[0], false);
});

test("test_validateManifest_corpusDefaultsAndHooks", () => {
  const corpusManifest = SprintManifestValidator.validateManifest({
    sprint_id: "CORP-01",
    title: "Pre-Seeded Corpus Wave",
    kind: "corpus",
    post_batch_hook: "corpus_wave_index",
    target_projects: ["qs"],
    batches: [
      {
        id: "B1",
        title: "Wave 1",
        expected_files: ["qs/data/c01/summary.md"],
        prompt: "Synthesize c01.",
      },
      {
        id: "B2",
        title: "Wave 2 Custom Hook",
        expected_files: ["qs/data/c02/summary.md"],
        run_tests: true,
        post_batch_hook: "ab",
        prompt: "Synthesize c02.",
      },
    ],
  });
  assert.equal(corpusManifest.ok, true);
  assert.equal(corpusManifest.manifest.kind, "corpus");
  assert.equal(corpusManifest.manifest.data_only, true);
  assert.equal(corpusManifest.manifest.max_discovery_turns, 0);
  assert.equal(corpusManifest.manifest.post_batch_hook, "corpus_wave_index");
  assert.equal(corpusManifest.manifest.batches[0].run_tests, false);
  assert.equal(corpusManifest.manifest.batches[0].post_batch_hook, "corpus_wave_index");
  assert.equal(corpusManifest.manifest.batches[1].run_tests, true);
  assert.equal(corpusManifest.manifest.batches[1].post_batch_hook, "ab");

  const maxHook = "a" + "b".repeat(31);
  assert.equal(SprintPlanReducer.normalizePostBatchHook(maxHook), maxHook);
  for (const invalidHook of ["", "a", "a" + "b".repeat(32), "1bad", "BadHook", "bad-hook", 99]) {
    const badRes = SprintManifestValidator.validateBatchSpec({
      id: "B1",
      title: "Bad Hook",
      expected_files: ["core/package.json"],
      post_batch_hook: invalidHook,
      prompt: "Reject invalid hook.",
    });
    assert.equal(badRes.ok, false);
    assert.match(badRes.error, /post_batch_hook/);
  }

  const updRes = SprintManifestValidator.validateUpdate({
    op: "split_current",
    current_batch: { id: "B1", expected_files: ["qs/data/c01/a.md"], post_batch_hook: "hook_a1" },
    insert_batches: [
      { id: "B1B", title: "Part B", expected_files: ["qs/data/c01/b.md"], post_batch_hook: "hook_b1", prompt: "Part B." },
    ],
  });
  assert.equal(updRes.ok, true);
  assert.equal(updRes.update.current_batch.post_batch_hook, "hook_a1");
  assert.equal(updRes.update.insert_batches[0].post_batch_hook, "hook_b1");
});

test("test_validateManifest_xhighAndModelTiers", () => {
  assert.equal(SprintManifestValidator.normalizeGear("[xhigh]"), "XHIGH");
  assert.equal(SprintManifestValidator.normalizeGear("Extra High"), "XHIGH");

  const seedRes = SprintManifestValidator.validateSeedManifest({
    sprint_id: "TIER-S1",
    title: "Frontier Seed",
    gear: "XHIGH",
    tier: "FRONTIER",
    model: "4 Neon",
    target_projects: ["chatx"],
    objective: "Design XHIGH routing.",
  });
  assert.equal(seedRes.ok, true);
  assert.equal(seedRes.seed.gear, "XHIGH");
  assert.equal(seedRes.seed.tier, "frontier");
  assert.equal(seedRes.seed.model, "4 Neon");

  const manRes = SprintManifestValidator.validateManifest({
    sprint_id: "TIER-M1",
    title: "Tiered Manifest",
    tier: "standard",
    model: "4 Carbon",
    target_projects: ["core", "chatx"],
    batches: [
      {
        id: "B1",
        title: "Frontier Batch",
        gear: "XHIGH",
        tier: "frontier",
        model: "4 Neon",
        expected_files: ["core/package.json"],
        prompt: "Run frontier step.",
      },
    ],
  });
  assert.equal(manRes.ok, true);
  assert.equal(manRes.manifest.tier, "standard");
  assert.equal(manRes.manifest.model, "4 Carbon");
  assert.equal(manRes.manifest.batches[0].gear, "XHIGH");
  assert.equal(manRes.manifest.batches[0].tier, "frontier");
  assert.equal(manRes.manifest.batches[0].model, "4 Neon");

  const updRes = SprintManifestValidator.validateUpdate({
    op: "split_current",
    current_batch: {
      id: "B1",
      gear: "XHIGH",
      tier: "frontier",
      expected_files: ["core/package.json"],
    },
    insert_batches: [
      {
        id: "B1B",
        title: "Fast Tail",
        gear: "LOW",
        tier: "fast",
        model: "4 Hydrogen Thinking",
        expected_files: ["core/Makefile"],
        prompt: "Run fast tail.",
      },
    ],
  });
  assert.equal(updRes.ok, true);
  assert.equal(updRes.update.current_batch.gear, "XHIGH");
  assert.equal(updRes.update.insert_batches[0].tier, "fast");

  const badTier = SprintManifestValidator.validateBatchSpec({
    id: "B2",
    title: "Invalid Tier",
    tier: "omega",
    expected_files: ["core/package.json"],
    prompt: "Fail.",
  });
  assert.equal(badTier.ok, false);
  assert.match(badTier.error, /tier/);
});

test("test_validateBatchSpec_inputFilesAndRawSpecs", () => {
  const rawSpecA = {
    name: "part01.m4a",
    path: "./audio/data/meetings/m1/chunks/part01.m4a",
    raw_file_path: "/raw-file?path=audio%2Fdata%2Fmeetings%2Fm1%2Fchunks%2Fpart01.m4a",
    mime_type: "audio/mp4",
    binary_ref: true,
  };
  const rawSpecUrlOnly = {
    name: "part02.m4a",
    url: "http://127.0.0.1:8766/raw-file?path=audio%2Fdata%2Fmeetings%2Fm1%2Fchunks%2Fpart02.m4a",
    mimeType: "audio/mp4",
  };

  const bRes = SprintManifestValidator.validateBatchSpec({
    id: "B1-wave",
    title: "Transcribe Chunk 1",
    expected_files: [
      "audio/data/m1/c1_a.md",
      "audio/data/m1/c1_b.md",
      "audio/data/m1/c1_c.md",
      "audio/data/m1/c1_d.md",
      "audio/data/m1/c1_e.md",
      "audio/data/m1/c1_f.md",
    ],
    input_files: ["./audio/data/meetings/m1/brief.md", rawSpecA],
    context_files: ["audio/data/meetings/m1/brief.md", rawSpecUrlOnly],
    prompt: "Transcribe chunk.",
  });
  assert.equal(bRes.ok, true);
  assert.equal(bRes.batch.input_files.length, 3);
  assert.equal(bRes.batch.input_files[0], "audio/data/meetings/m1/brief.md");
  assert.equal(bRes.batch.input_files[1].path, "audio/data/meetings/m1/chunks/part01.m4a");
  assert.equal(bRes.batch.input_files[1].binary_ref, true);
  assert.equal(bRes.batch.input_files[2].name, "part02.m4a");
  assert.equal("context_files" in bRes.batch, false);

  const aliasOnly = SprintManifestValidator.validateBatchSpec({
    id: "B2-wave",
    title: "Alias context_files",
    expected_files: ["audio/data/m1/c2.md"],
    context_files: ["./audio/data/meetings/m1/chunks/part02.m4a"],
    prompt: "Transcribe chunk 2.",
  });
  assert.equal(aliasOnly.ok, true);
  assert.deepEqual(aliasOnly.batch.input_files, ["audio/data/meetings/m1/chunks/part02.m4a"]);

  const updRes = SprintManifestValidator.validateUpdate({
    op: "split_current",
    current_batch: {
      id: "B1-wave",
      expected_files: ["audio/data/m1/c1_a.md"],
      input_files: ["audio/data/meetings/m1/chunks/part01.m4a"],
    },
    insert_batches: [
      {
        id: "B1-wave-b",
        title: "Chunk 1B",
        expected_files: ["audio/data/m1/c1_b.md"],
        context_files: [rawSpecUrlOnly],
        prompt: "Continue chunk.",
      },
    ],
  });
  assert.equal(updRes.ok, true);
  assert.deepEqual(updRes.update.current_batch.input_files, ["audio/data/meetings/m1/chunks/part01.m4a"]);
  assert.equal(updRes.update.insert_batches[0].input_files[0].name, "part02.m4a");

  for (const badInputs of [
    "not-an-array",
    ["../escape.m4a"],
    [{ name: "part01.m4a", path: "../escape.m4a" }],
    [{ name: "part01.m4a", url: "https://evil.example/raw-file?path=x" }],
    [{ name: "../evil.m4a", url: "/raw-file?path=audio/data/a.m4a" }],
    [{ mime_type: "audio/mp4" }],
    [42],
  ]) {
    const bad = SprintManifestValidator.validateBatchSpec({
      id: "B-bad",
      title: "Invalid input_files",
      expected_files: ["audio/data/m1/out.md"],
      input_files: badInputs,
      prompt: "Reject invalid input_files.",
    });
    assert.equal(bad.ok, false);
  }
});

test("test_autoSplit7To12_pairsAndPreAuthGuard", () => {
  const tenPairedFiles = [
    "chatx/lib/javascript/mxy/chatx/M1.js",
    "chatx/lib/javascript/mxy/chatx/M2.js",
    "chatx/lib/javascript/mxy/chatx/M3.js",
    "chatx/lib/javascript/mxy/chatx/M4.js",
    "chatx/lib/javascript/mxy/chatx/M5.js",
    "chatx/tests/javascript/mxy/chatx/TestM1.js",
    "chatx/tests/javascript/mxy/chatx/TestM2.js",
    "chatx/tests/javascript/mxy/chatx/TestM3.js",
    "chatx/tests/javascript/mxy/chatx/TestM4.js",
    "chatx/tests/javascript/mxy/chatx/TestM5.js",
  ];
  const bpRes = SprintManifestValidator.validateBlueprintManifest({
    sprint_id: "AUTO-SPLIT-10",
    title: "Blueprint 10-File Auto-Split",
    target_projects: ["chatx"],
    batches: [
      {
        id: "b1-core",
        title: "Core 5 Pairs",
        gear: "HIGH",
        tier: "standard",
        expected_files: tenPairedFiles,
        prompt: "Build M1..M5 and tests.",
      },
    ],
  });
  assert.equal(bpRes.ok, true);
  assert.deepEqual(bpRes.manifest.batches.map((b) => b.id), ["b1-corea", "b1-coreb"]);
  assert.deepEqual(bpRes.manifest.batches.map((b) => b.expected_files.length), [6, 4]);
  for (let idx = 1; idx <= 5; idx++) {
    const libRel = `chatx/lib/javascript/mxy/chatx/M${idx}.js`;
    const tstRel = `chatx/tests/javascript/mxy/chatx/TestM${idx}.js`;
    const owner = bpRes.manifest.batches.find((b) => b.expected_files.includes(libRel));
    assert.ok(owner?.expected_files.includes(tstRel), `Pair M${idx}/TestM${idx} must stay in same sub-batch`);
  }

  // SPRINT_UPDATE auto-splits 8-file insert_next batch without expanding authorizedControlPlaneFiles
  const basePlan = SprintPlanReducer.createRuntimePlan({
    sprint_id: "PREAUTH-LOCK",
    title: "Control-Plane Pre-Auth Guard",
    target_projects: ["chatx"],
    batches: [{ id: "B1", title: "Safe Init", expected_files: ["chatx/lib/Init.js"], prompt: "Init." }],
  });
  assert.deepEqual(basePlan.authorizedControlPlaneFiles, ["chatx/lib/Init.js"]);

  const updApplied = SprintPlanReducer.applyUpdate(basePlan, {
    op: "insert_next",
    batches: [
      {
        id: "B2",
        title: "Oversized Update With Control-Plane File",
        gear: "MED",
        expected_files: [
          "Makefile",
          "chatx/manifest.json",
          "chatx/lib/A.js",
          "chatx/tests/TestA.js",
          "chatx/lib/B.js",
          "chatx/tests/TestB.js",
          "chatx/lib/C.js",
          "chatx/tests/TestC.js",
        ],
        prompt: "Update A..C.",
      },
    ],
  });
  assert.equal(updApplied.ok, true);
  assert.deepEqual(updApplied.plan.batches.map((b) => b.id), ["B1", "B2a", "B2b"]);
  assert.deepEqual(updApplied.plan.authorizedControlPlaneFiles, ["chatx/lib/Init.js"]);
});
