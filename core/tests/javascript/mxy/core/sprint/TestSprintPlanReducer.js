import test from "node:test";
import assert from "node:assert/strict";
import { SprintPlanReducer } from "../../../../../lib/javascript/mxy/core/sprint/SprintPlanReducer.js";

/** Builds a representative multi-batch [SPRINT] JSON fixture for reducer tests. */
function sampleManifestJson() {
  return JSON.stringify(
    {
      sprint_id: "sprint-safe-branch-v1",
      title: "Automate Safe-Branch Multi-Batch Sprints",
      target_projects: ["core", "tasks", "chatx", "config"],
      max_discovery_turns: 9,
      context_files: [
        "./WORKSPACE_INVENTORY.md",
        "Makefile",
        "chatx/docs/INTERFACE.md",
      ],
      manual_actions: [
        "Reload unpacked GemX extension in chrome://extensions",
        "reload unpacked gemx extension in chrome://extensions",
        {
          label: "Restart hodo-serve daemon",
          cmd: "python3 tasks/bin/sync_todos.py --serve -v",
          details: "Activates new localhost HTTP routes.",
        },
      ],
      batches: [
        {
          id: "1",
          title: "Common Primitives",
          gear: "[med]",
          expected_files: [
            "./core/package.json",
            "core/lib/python/mxy/core/workspace/PromptLoader.py",
            "config/probe/allowlist.json",
          ],
          run_tests: true,
          prompt: "Implement Batch 1 common primitives and unit tests.",
        },
        {
          id: "2",
          title: "Todo Bridge & Parser",
          gear: "MED",
          expected_files: [
            "tasks/lib/python/mxy/tasks/CaptureParser.py",
            "tasks/tests/python/mxy/tasks/TestCaptureParser.py",
          ],
          run_tests: true,
          prompt: "Implement Batch 2 parser and tests.",
        },
        {
          id: "3",
          title: "GemX Sprint UI & Loop",
          gear: "HIGH",
          expected_files: [
            "chatx/lib/javascript/mxy/chatx/SprintController.js",
            "chatx/tests/javascript/mxy/chatx/TestSprintController.js",
            "chatx/lib/javascript/mxy/chatx/SprintHudRenderer.js",
            "chatx/tests/javascript/mxy/chatx/TestSprintHudRenderer.js",
          ],
          run_tests: true,
          prompt: "Implement Batch 3 GemX Sprint classes.",
        },
      ],
    },
    null,
    2
  );
}

test("test_flow_allTwentyOneEntrypointsParity", () => {
  const entrypoints = [
    "normalizeRelPath", "isAlwaysGatedPath", "isSafeRelPath", "deriveTestMirrorPath",
    "normalizeGear", "normalizeAutonomyMode", "normalizeMaxDiscoveryTurns",
    "normalizeManualAction", "mergeManualActions", "validateBatchSpec",
    "validateSeedManifest", "validateManifest", "validateUpdate", "createBatchZeroSpec",
    "createSeedRuntimePlan", "appendDiscoveryEvent", "lockManifestIntoPlan",
    "createRuntimePlan", "applyUpdate", "evaluateBatchFiles", "buildRemainingManifest",
  ];
  assert.equal(entrypoints.length, 21);
  for (const fnName of entrypoints) {
    assert.equal(typeof SprintPlanReducer[fnName], "function", `Missing entrypoint ${fnName}`);
  }
  assert.equal(SprintPlanReducer.MAX_EXPECTED_FILES, 6);
  assert.equal(SprintPlanReducer.MAX_EXPECTED_FILES_WITH_CONFIG, 8);
});

test("test_validateManifest_delegatesBatchCap", () => {
  const baseObj = JSON.parse(sampleManifestJson());
  baseObj.batches[0].expected_files = [
    "core/lib/A.js", "core/tests/TestA.js", "core/lib/B.js", "core/tests/TestB.js",
    "core/lib/C.js", "core/tests/TestC.js", "core/lib/D.js",
  ];
  const splitRes = SprintPlanReducer.validateManifest(baseObj);
  assert.equal(splitRes.ok, true);
  assert.deepEqual(splitRes.manifest.batches.slice(0, 2).map((b) => b.id), ["1a", "1b"]);
  assert.deepEqual(splitRes.manifest.batches.slice(0, 2).map((b) => b.expected_files.length), [4, 3]);

  baseObj.batches[0].expected_files = Array.from({ length: 13 }, (_, i) => `core/lib/F${i + 1}.js`);
  const over12Res = SprintPlanReducer.validateManifest(baseObj);
  assert.equal(over12Res.ok, false);
  assert.match(over12Res.error, /exceeding max 12/);

  baseObj.batches[0].expected_files = [
    "core/lib/A.js", "core/tests/TestA.js", "core/lib/B.js", "core/tests/TestB.js",
    "core/lib/C.js", "chatx/manifest.json", "chatx/package.json", "chatx/docs/CHANGELOG.md",
  ];
  const okCfgRes = SprintPlanReducer.validateManifest(baseObj);
  assert.equal(okCfgRes.ok, true);
  assert.equal(okCfgRes.manifest.batches[0].expected_files.length, 8);
});

class Sprint2cR4PlanReducerIdempotencySuite {
  static {
    test("Sprint 2C-R4 B1: SprintPlanReducer makes split_current & queue updates idempotent by case-insensitive id and supports 1:1 Test* mirrors without expanding pre-auth", () => {
      assert.equal(
        SprintPlanReducer.deriveTestMirrorPath("core/lib/javascript/mxy/core/sprint/SprintPlanReducer.js"),
        "core/tests/javascript/mxy/core/sprint/TestSprintPlanReducer.js"
      );
      assert.equal(
        SprintPlanReducer.deriveTestMirrorPath("tasks/lib/python/mxy/tasks/SprintStateLedger.py"),
        "tasks/tests/python/mxy/tasks/TestSprintStateLedger.py"
      );
      assert.equal(SprintPlanReducer.deriveTestMirrorPath("tasks/tests/python/mxy/tasks/TestSprintStateLedger.py"), null);
      assert.equal(SprintPlanReducer.deriveTestMirrorPath("Makefile"), null);

      const basePlan = SprintPlanReducer.createRuntimePlan({
        sprint_id: "sprint-2c-r4-idempotent",
        title: "Idempotent Split Plan",
        target_projects: ["core", "tasks"],
        batches: [
          {
            id: "B1-sync",
            title: "Batch 1",
            gear: "HIGH",
            expected_files: ["core/lib/javascript/mxy/core/ModA.js"],
            run_tests: true,
            prompt: "Build ModA.",
          },
          {
            id: "B2-ux",
            title: "Batch 2",
            gear: "HIGH",
            expected_files: ["tasks/lib/python/mxy/tasks/ModB.py"],
            run_tests: true,
            prompt: "Build ModB.",
          },
        ],
      });

      const rawSelfRepeatSplit = {
        op: "split_current",
        reason: "Keep HIGH output <= 45 KB",
        current_batch: {
          id: "B1-sync",
          expected_files: ["core/lib/javascript/mxy/core/ModA.js"],
        },
        insert_batches: [
          {
            id: "b1-sync",
            title: "Batch 1A merged",
            gear: "HIGH",
            expected_files: [
              "core/lib/javascript/mxy/core/ModA.js",
              "core/tests/javascript/mxy/core/TestModA.js",
            ],
            run_tests: true,
            prompt: "Build ModA + TestModA.",
          },
          {
            id: "B1-syncB",
            title: "Batch 1B",
            gear: "MED",
            expected_files: [
              "tasks/bin/sync_todos.py",
              "tasks/lib/python/mxy/tasks/ModA2.py",
              "tasks/tests/python/mxy/tasks/TestModA2.py",
            ],
            run_tests: true,
            prompt: "Build ModA2 + TestModA2.",
          },
          {
            id: "b1-syncb",
            title: "Duplicate case-variant B1B",
            gear: "MED",
            expected_files: ["tasks/tests/python/mxy/tasks/TestModA2Extra.py"],
            run_tests: true,
            prompt: "Extra test.",
          },
        ],
      };

      const vSplit = SprintPlanReducer.validateUpdate(rawSelfRepeatSplit);
      assert.equal(vSplit.ok, true);
      assert.deepEqual(vSplit.update.current_batch.expected_files, [
        "core/lib/javascript/mxy/core/ModA.js",
        "core/tests/javascript/mxy/core/TestModA.js",
      ]);
      assert.equal(vSplit.update.insert_batches.length, 1);
      assert.equal(vSplit.update.insert_batches[0].id, "B1-syncB");
      assert.ok(vSplit.update.insert_batches[0].expected_files.includes("tasks/tests/python/mxy/tasks/TestModA2Extra.py"));

      const pass1 = SprintPlanReducer.applyUpdate(basePlan, rawSelfRepeatSplit);
      assert.equal(pass1.ok, true);
      assert.equal(pass1.noop, false);
      assert.deepEqual(pass1.plan.batches.map((b) => b.id), ["B1-sync", "B1-syncB", "B2-ux"]);
      assert.equal(pass1.plan.authorizedControlPlaneFiles.includes("tasks/bin/sync_todos.py"), false);
      assert.equal(pass1.plan.updateHistory.length, 1);

      // Re-applying exact same split_current (or validated update) on pass 2 is a 100% idempotent no-op
      const pass2 = SprintPlanReducer.applyUpdate(pass1.plan, rawSelfRepeatSplit);
      assert.equal(pass2.ok, true);
      assert.equal(pass2.noop, true);
      assert.deepEqual(pass2.plan.batches.map((b) => b.id), ["B1-sync", "B1-syncB", "B2-ux"]);
      assert.equal(pass2.plan.updateHistory.length, 1);

      // Re-applying after currentBatchIndex advances to B1-syncB also preserves B1-sync and B1-syncB without collision
      const advanced = { ...pass2.plan, currentBatchIndex: 1 };
      const pass3 = SprintPlanReducer.applyUpdate(advanced, vSplit.update);
      assert.equal(pass3.ok, true);
      assert.equal(pass3.noop, true);
      assert.equal(pass3.plan.currentBatchIndex, 1);
      assert.deepEqual(pass3.plan.batches.map((b) => b.id), ["B1-sync", "B1-syncB", "B2-ux"]);

      // Self-only insert_batches (repeating only current_batch.id) merges cleanly without failing
      const selfOnly = SprintPlanReducer.applyUpdate(basePlan, {
        op: "split_current",
        current_batch: { id: "B1-sync", expected_files: ["core/lib/javascript/mxy/core/ModA.js"] },
        insert_batches: [
          {
            id: "b1-sync",
            title: "Batch 1 with mirror",
            gear: "HIGH",
            expected_files: ["core/tests/javascript/mxy/core/TestModA.js"],
            prompt: "Include TestModA.",
          },
        ],
      });
      assert.equal(selfOnly.ok, true);
      assert.deepEqual(selfOnly.plan.batches.map((b) => b.id), ["B1-sync", "B2-ux"]);
      assert.deepEqual(selfOnly.plan.batches[0].expected_files, [
        "core/lib/javascript/mxy/core/ModA.js",
        "core/tests/javascript/mxy/core/TestModA.js",
      ]);
    });
  }
}

test("SprintPlanReducer represents Stage-0 seed discovery as synthetic Batch 0 with per-turn sub-events and locks Batches 1..N cleanly", () => {
  const seedPlan0 = SprintPlanReducer.createSeedRuntimePlan({
    sprint_id: "sprint-2c-batch0",
    title: "Sprint 2C Unified Batch-0 Queue",
    target_projects: ["core", "tasks", "chatx"],
    prompt: "Inspect targets and emit Turn-0 [SPRINT].",
    context_files: ["AGENTS.md"],
    manual_actions: ["Restart make hodo-serve"],
  });

  assert.equal(seedPlan0.isStageZeroDiscovery, true);
  assert.equal(seedPlan0.max_discovery_turns, 1);
  assert.equal(seedPlan0.currentBatchIndex, 0);
  assert.deepEqual(seedPlan0.authorizedControlPlaneFiles, []);
  assert.equal(seedPlan0.batches.length, 1);
  assert.equal(seedPlan0.batches[0].id, "0");
  assert.equal(seedPlan0.batches[0].title, "Discovery & Sprint Plan");
  assert.equal(seedPlan0.batches[0].gear, "HIGH");
  assert.equal(seedPlan0.batches[0].synthetic, true);
  assert.equal(seedPlan0.batches[0].status, "ACTIVE");
  assert.deepEqual(seedPlan0.batches[0].subEvents, []);

  assert.equal(
    SprintPlanReducer.applyUpdate(seedPlan0, {
      op: "append",
      batches: [
        {
          id: "1",
          title: "Premature",
          gear: "MED",
          expected_files: ["tasks/bin/sync_todos.py"],
          prompt: "No",
        },
      ],
    }).ok,
    false
  );

  const seedPlan1 = SprintPlanReducer.appendDiscoveryEvent(seedPlan0, {
    turnNumber: 1,
    round: 1,
    maxRounds: 1,
    kind: "read_probe",
    summary: "Round 1/1: 12 [READ] slices + 24 [PROBE] steps",
    readCount: 12,
    probeStepCount: 24,
  });
  assert.equal(seedPlan0.batches[0].subEvents.length, 0);
  assert.equal(seedPlan1.batches[0].subEvents.length, 1);
  assert.equal(seedPlan1.batchZero.subEvents[0].readCount, 12);

  const lockedPlan = SprintPlanReducer.lockManifestIntoPlan(seedPlan1, sampleManifestJson());
  assert.equal(lockedPlan.isStageZeroDiscovery, false);
  assert.equal(lockedPlan.currentBatchIndex, 1);
  assert.deepEqual(
    lockedPlan.batches.map((b) => b.id),
    ["0", "1", "2", "3"]
  );
  assert.equal(lockedPlan.batches[0].status, "DONE");
  assert.equal(lockedPlan.batches[0].subEvents.length, 1);
  assert.ok(lockedPlan.context_files.includes("AGENTS.md"));
  assert.ok(lockedPlan.context_files.includes("WORKSPACE_INVENTORY.md"));
  assert.equal(lockedPlan.authorizedControlPlaneFiles.includes("AGENTS.md"), false);
  assert.ok(lockedPlan.authorizedControlPlaneFiles.includes("core/package.json"));

  const splitAfterZero = SprintPlanReducer.applyUpdate(lockedPlan, {
    op: "insert_next",
    batches: [
      {
        id: "1B",
        title: "Follow-up",
        gear: "MED",
        expected_files: ["tasks/bin/run_tests.py"],
        prompt: "Run.",
      },
    ],
  });
  assert.equal(splitAfterZero.ok, true);
  assert.deepEqual(
    splitAfterZero.plan.batches.map((b) => b.id),
    ["0", "1", "1B", "2", "3"]
  );
  const rem = SprintPlanReducer.buildRemainingManifest(splitAfterZero.plan, { startIndex: 0 });
  assert.deepEqual(
    rem.batches.map((b) => b.id),
    ["1", "1B", "2", "3"]
  );
});

test("SprintPlanReducer validates paths (including WORKSPACE_INVENTORY.md), normalizes manifests, defaults max_discovery_turns to 1, and freezes Turn-0 pre-authorization strictly to batches[*].expected_files", () => {
  assert.equal(SprintPlanReducer.DEFAULT_MAX_DISCOVERY_TURNS, 1);
  assert.equal(SprintPlanReducer.isSafeRelPath("Makefile"), true);
  assert.equal(SprintPlanReducer.isSafeRelPath("./AGENTS.md"), true);
  assert.equal(SprintPlanReducer.isSafeRelPath("WORKSPACE_INTERFACE.md"), true);
  assert.equal(SprintPlanReducer.isSafeRelPath("./WORKSPACE_INVENTORY.md"), true);
  assert.equal(SprintPlanReducer.isSafeRelPath("config/prompts/sprint_plan.md"), true);
  assert.equal(SprintPlanReducer.isSafeRelPath("../escape.py"), false);
  assert.equal(SprintPlanReducer.isSafeRelPath("/etc/passwd"), false);
  assert.equal(SprintPlanReducer.isSafeRelPath("todo\\bad.py"), false);
  assert.equal(SprintPlanReducer.isSafeRelPath("todo/node_modules/pkg/index.js"), false);
  assert.equal(SprintPlanReducer.isSafeRelPath("tasks/bin/sync_todos.py.bak"), false);
  assert.equal(SprintPlanReducer.isSafeRelPath("unscoped_root_file.py"), false);

  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(undefined), 1);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(null), 1);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(""), 1);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(-4), 0);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(0), 0);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns("2"), 2);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(7), 3);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(true), null);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(false), null);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(Number.NaN), null);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns(1.5), null);
  assert.equal(SprintPlanReducer.normalizeMaxDiscoveryTurns("two"), null);

  const fenced = "```json\n" + sampleManifestJson() + "\n```";
  const mRes = SprintPlanReducer.validateManifest(fenced);
  assert.equal(mRes.ok, true);
  assert.equal(mRes.manifest.max_discovery_turns, 3);
  assert.deepEqual(mRes.manifest.context_files, [
    "WORKSPACE_INVENTORY.md",
    "Makefile",
    "chatx/docs/INTERFACE.md",
  ]);
  assert.deepEqual(mRes.manifest.manual_actions, [
    {
      title: "Reload unpacked GemX extension in chrome://extensions",
      command: "",
      note: "",
    },
    {
      title: "Restart hodo-serve daemon",
      command: "python3 tasks/bin/sync_todos.py --serve -v",
      note: "Activates new localhost HTTP routes.",
    },
  ]);
  assert.equal(mRes.manifest.batches[0].gear, "MED");
  assert.equal(mRes.manifest.batches[0].expected_files[0], "core/package.json");

  const omittedTurnsObj = JSON.parse(sampleManifestJson());
  delete omittedTurnsObj.max_discovery_turns;
  const omittedTurnsRes = SprintPlanReducer.validateManifest(omittedTurnsObj);
  assert.equal(omittedTurnsRes.ok, true);
  assert.equal(omittedTurnsRes.manifest.max_discovery_turns, 1);

  const plan = SprintPlanReducer.createRuntimePlan(mRes.manifest);
  assert.equal(plan.currentBatchIndex, 0);
  assert.equal(plan.max_discovery_turns, 3);
  assert.deepEqual(plan.context_files, [
    "WORKSPACE_INVENTORY.md",
    "Makefile",
    "chatx/docs/INTERFACE.md",
  ]);
  assert.equal(plan.manual_actions.length, 2);
  assert.ok(plan.authorizedControlPlaneFiles.includes("core/package.json"));
  assert.equal(
    plan.authorizedControlPlaneFiles.includes("config/probe/allowlist.json"),
    false
  );
  assert.equal(plan.authorizedControlPlaneFiles.includes("Makefile"), false);

  const dupManifest = JSON.parse(sampleManifestJson());
  dupManifest.batches[1].id = "1";
  assert.equal(SprintPlanReducer.validateManifest(dupManifest).ok, false);

  const noneGearManifest = JSON.parse(sampleManifestJson());
  noneGearManifest.batches[0].gear = "NONE";
  assert.equal(SprintPlanReducer.validateManifest(noneGearManifest).ok, false);

  const badCtxManifest = JSON.parse(sampleManifestJson());
  badCtxManifest.context_files = ["../secret.txt"];
  assert.equal(SprintPlanReducer.validateManifest(badCtxManifest).ok, false);

  const badTurnsManifest = JSON.parse(sampleManifestJson());
  badTurnsManifest.max_discovery_turns = true;
  assert.equal(SprintPlanReducer.validateManifest(badTurnsManifest).ok, false);

  const badActionManifest = JSON.parse(sampleManifestJson());
  badActionManifest.manual_actions = [{ note: "missing title" }];
  assert.equal(SprintPlanReducer.validateManifest(badActionManifest).ok, false);
});

test("SprintPlanReducer applies split_current, insert_next, append, replace_remaining, and append_manual_actions immutably without expanding pre-auth", () => {
  const plan = SprintPlanReducer.createRuntimePlan(sampleManifestJson());
  plan.currentBatchIndex = 2;
  const origAuth = plan.authorizedControlPlaneFiles.slice();

  const splitRes = SprintPlanReducer.applyUpdate(plan, {
    op: "split_current",
    reason: "Keep visible output under 75 KB",
    current_batch: {
      id: "3A",
      title: "GemX SprintController",
      expected_files: [
        "chatx/lib/javascript/mxy/chatx/SprintController.js",
        "chatx/tests/javascript/mxy/chatx/TestSprintController.js",
      ],
    },
    insert_batches: [
      {
        id: "3B",
        title: "GemX SprintHudRenderer",
        gear: "MED",
        expected_files: [
          "Makefile",
          "chatx/lib/javascript/mxy/chatx/SprintHudRenderer.js",
          "chatx/tests/javascript/mxy/chatx/TestSprintHudRenderer.js",
        ],
        run_tests: true,
        prompt: "Implement Batch 3B renderer and tests.",
      },
    ],
    append_manual_actions: [
      {
        action: "Run full bundle rebuild",
        copy_text: "python3 tasks/bin/bundle_project.py --all",
        reason: "Refresh WORKSPACE_INVENTORY.md",
      },
      {
        title: "RESTART HODO-SERVE DAEMON",
        command: "PYTHON3 TASKS/BIN/SYNC_TODOS.PY --SERVE -V",
      },
    ],
  });

  assert.equal(splitRes.ok, true);
  assert.equal(plan.batches[2].id, "3");
  assert.equal(plan.manual_actions.length, 2);
  const afterSplit = splitRes.plan;
  assert.deepEqual(
    afterSplit.batches.map((b) => b.id),
    ["1", "2", "3A", "3B"]
  );
  assert.equal(afterSplit.batches[2].gear, "HIGH");
  assert.equal(afterSplit.batches[2].prompt, "Implement Batch 3 GemX Sprint classes.");
  assert.equal(afterSplit.manual_actions.length, 3);
  assert.equal(
    afterSplit.manual_actions[2].command,
    "python3 tasks/bin/bundle_project.py --all"
  );
  assert.deepEqual(afterSplit.authorizedControlPlaneFiles, origAuth);
  assert.equal(afterSplit.authorizedControlPlaneFiles.includes("Makefile"), false);

  const standaloneImplicit = SprintPlanReducer.applyUpdate(afterSplit, {
    reason: "Add post-deploy smoke test",
    append_manual_actions: ["Verify HUD status dot is green on gemini.google.com"],
  });
  assert.equal(standaloneImplicit.ok, true);
  assert.equal(standaloneImplicit.plan.manual_actions.length, 4);
  assert.equal(standaloneImplicit.plan.updateHistory.at(-1).op, "append_manual_actions");

  const standaloneExplicit = SprintPlanReducer.applyUpdate(standaloneImplicit.plan, {
    op: "append_manual_actions",
    append_manual_actions: [
      { title: "Sync vendored common modules", command: "make -C common sync-vendor" },
    ],
  });
  assert.equal(standaloneExplicit.ok, true);
  assert.equal(standaloneExplicit.plan.manual_actions.length, 5);

  assert.equal(
    SprintPlanReducer.validateUpdate({
      op: "append_manual_actions",
      append_manual_actions: [],
    }).ok,
    false
  );

  const insRes = SprintPlanReducer.applyUpdate(standaloneExplicit.plan, {
    op: "insert_next",
    batches: [
      {
        id: "3A-fix",
        title: "Follow-up wiring",
        gear: "MED",
        expected_files: ["chatx/ext/gemx_bootstrap.js"],
        prompt: "Wire bootstrap.",
      },
    ],
  });
  assert.equal(insRes.ok, true);
  assert.deepEqual(
    insRes.plan.batches.map((b) => b.id),
    ["1", "2", "3A", "3A-fix", "3B"]
  );

  const appRes = SprintPlanReducer.applyUpdate(insRes.plan, {
    op: "append",
    batches: [
      {
        id: "4",
        title: "Docs & Changelog",
        gear: "LOW",
        expected_files: ["chatx/docs/CHANGELOG.md"],
        run_tests: false,
        prompt: "Update docs.",
      },
    ],
  });
  assert.equal(appRes.ok, true);
  assert.deepEqual(
    appRes.plan.batches.map((b) => b.id),
    ["1", "2", "3A", "3A-fix", "3B", "4"]
  );

  const badCollision = SprintPlanReducer.applyUpdate(appRes.plan, {
    op: "append",
    batches: [
      {
        id: "1",
        title: "Collide",
        gear: "MED",
        expected_files: ["chatx/docs/ROADMAP.md"],
        prompt: "Collide.",
      },
    ],
  });
  assert.equal(badCollision.ok, false);

  const repRes = SprintPlanReducer.applyUpdate(appRes.plan, {
    op: "replace_remaining",
    reason: "Consolidated remaining work into 3Final",
    batches: [
      {
        id: "3Final",
        title: "Consolidated Final Batch",
        gear: "MED",
        expected_files: ["chatx/ext/gemx_bootstrap.js", "chatx/docs/CHANGELOG.md"],
        prompt: "Finish sprint.",
      },
    ],
  });
  assert.equal(repRes.ok, true);
  assert.deepEqual(
    repRes.plan.batches.map((b) => b.id),
    ["1", "2", "3A", "3Final"]
  );

  const evalPartial = SprintPlanReducer.evaluateBatchFiles(repRes.plan.batches[2], [
    "./chatx/lib/javascript/mxy/chatx/SprintController.js",
  ]);
  assert.equal(evalPartial.complete, false);
  assert.deepEqual(evalPartial.missing, [
    "chatx/tests/javascript/mxy/chatx/TestSprintController.js",
  ]);

  const evalDone = SprintPlanReducer.evaluateBatchFiles(repRes.plan.batches[2], [
    "chatx/lib/javascript/mxy/chatx/SprintController.js",
    "chatx/tests/javascript/mxy/chatx/TestSprintController.js",
  ]);
  assert.equal(evalDone.complete, true);

  const handoffManifest = SprintPlanReducer.buildRemainingManifest(repRes.plan, {
    startIndex: 3,
  });
  assert.equal(handoffManifest.sprint_id, "sprint-safe-branch-v1");
  assert.equal(handoffManifest.max_discovery_turns, 3);
  assert.deepEqual(handoffManifest.context_files, [
    "WORKSPACE_INVENTORY.md",
    "Makefile",
    "chatx/docs/INTERFACE.md",
  ]);
  assert.equal(handoffManifest.manual_actions.length, 5);
  assert.deepEqual(
    handoffManifest.batches.map((b) => b.id),
    ["3Final"]
  );
});

test("SprintPlanReducer.validateSeedManifest validates Stage-0 batchless seeds and defaults max_discovery_turns to 1", () => {
  const seedRes = SprintPlanReducer.validateSeedManifest({
    sprint_id: "sprint-2-seed",
    title: "Sprint 2: Quick-Seed Migration & AGENTS Split",
    target_projects: ["core", "compactorx", "chatx", "core"],
    objective: "Audit quick-seed presets and design cohesive Sprint 2 batches.",
    autonomy_mode: "MANUAL",
    max_discovery_turns: 2,
    context_files: ["./WORKSPACE_INVENTORY.md", "compactorx/data/chat_presets.json"],
    manual_actions: ["Reload compactorx and gemx unpacked extensions"],
  });

  assert.equal(seedRes.ok, true);
  assert.deepEqual(seedRes.seed, {
    sprint_id: "sprint-2-seed",
    name: "Sprint 2: Quick-Seed Migration & AGENTS Split",
    title: "Sprint 2: Quick-Seed Migration & AGENTS Split",
    kind: "impl",
    data_only: false,
    target_projects: ["core", "compactorx", "chatx"],
    gear: "HIGH",
    autonomy_mode: "manual",
    max_discovery_turns: 2,
    context_files: ["WORKSPACE_INVENTORY.md", "compactorx/data/chat_presets.json"],
    manual_actions: [
      {
        title: "Reload compactorx and gemx unpacked extensions",
        command: "",
        note: "",
      },
    ],
    prompt: "Audit quick-seed presets and design cohesive Sprint 2 batches.",
  });

  const emptyBatchesSeed = SprintPlanReducer.validateSeedManifest(
    JSON.stringify({
      sprint_id: "seed-empty-batches",
      title: "Empty Batches Seed",
      target_projects: ["tasks"],
      batches: [],
      goal: "Inspect todo scanner and emit [SPRINT].",
    })
  );
  assert.equal(emptyBatchesSeed.ok, true);
  assert.equal(emptyBatchesSeed.seed.kind, "impl");
  assert.equal(emptyBatchesSeed.seed.gear, "HIGH");
  assert.equal(emptyBatchesSeed.seed.autonomy_mode, "yolo");
  assert.equal(emptyBatchesSeed.seed.max_discovery_turns, 1);

  assert.equal(
    SprintPlanReducer.validateSeedManifest({
      sprint_id: "not-a-seed",
      title: "Has Batches",
      target_projects: ["tasks"],
      prompt: "Objective",
      batches: [
        {
          id: "1",
          title: "B1",
          gear: "MED",
          expected_files: ["tasks/bin/sync_todos.py"],
          prompt: "Do B1",
        },
      ],
    }).ok,
    false
  );

  assert.equal(
    SprintPlanReducer.validateSeedManifest({
      sprint_id: "no-prompt",
      title: "Missing Objective",
      target_projects: ["tasks"],
    }).ok,
    false
  );
  assert.equal(
    SprintPlanReducer.validateSeedManifest({
      sprint_id: "bad-mode",
      title: "Bad Mode",
      target_projects: ["tasks"],
      prompt: "Go",
      autonomy_mode: "semi-auto",
    }).ok,
    false
  );
  assert.equal(
    SprintPlanReducer.validateSeedManifest({
      sprint_id: "bad-gear",
      title: "Bad Gear",
      target_projects: ["tasks"],
      prompt: "Go",
      gear: "NONE",
    }).ok,
    false
  );
});

test("test_nameSeparation_packSlug_and_dataOnly", () => {
  const seedPlan = SprintPlanReducer.createSeedRuntimePlan({
    sprint_id: "P2.8",
    name: "Readable Human Name Without Legacy Title",
    data_only: true,
    target_projects: ["qs", "audio"],
    prompt: "Synthesize corpus items.",
  });
  assert.equal(seedPlan.name, "Readable Human Name Without Legacy Title");
  assert.equal(seedPlan.title, "Readable Human Name Without Legacy Title");
  assert.equal(seedPlan.data_only, true);
  assert.equal(SprintPlanReducer.isDataOnlyManifestOrSeed(seedPlan), true);

  const locked = SprintPlanReducer.lockManifestIntoPlan(seedPlan, {
    sprint_id: "P2.8",
    name: "Locked Corpus Wave Name",
    target_projects: ["qs"],
    batches: [
      {
        id: "B1",
        name: "Wave Batch One",
        expected_files: ["qs/data/analysis/item1/summary.md"],
        run_tests: false,
        prompt: "Write summary.",
      },
    ],
  });
  assert.equal(locked.name, "Locked Corpus Wave Name");
  assert.equal(locked.title, "Locked Corpus Wave Name");
  assert.equal(locked.data_only, true);

  const rem = SprintPlanReducer.buildRemainingManifest(locked, { startIndex: 0 });
  assert.equal(rem.name, "Locked Corpus Wave Name");
  assert.equal(rem.data_only, true);

  const autoDataPlan = SprintPlanReducer.createRuntimePlan({
    sprint_id: "W-09",
    name: "Auto Detected Data Wave",
    target_projects: ["audio"],
    batches: [
      {
        id: "B1",
        title: "Transcripts",
        expected_files: [
          "audio/data/calls/2026/transcript.md",
          "audio/data/calls/2026/records.jsonl",
        ],
        run_tests: false,
        prompt: "Emit transcripts.",
      },
    ],
  });
  assert.equal(autoDataPlan.data_only, false);
  assert.equal(SprintPlanReducer.isDataOnlyManifestOrSeed(autoDataPlan), true);

  const mixedPlan = SprintPlanReducer.createRuntimePlan({
    sprint_id: "M-01",
    name: "Mixed Code And Data",
    target_projects: ["hcip"],
    batches: [
      {
        id: "B1",
        title: "Sim JS in data dir is code",
        expected_files: ["hcip/data/sim/sim_data.js"],
        run_tests: true,
        prompt: "Update sim_data.js.",
      },
    ],
  });
  assert.equal(SprintPlanReducer.isDataOnlyManifestOrSeed(mixedPlan), false);

  assert.equal(SprintPlanReducer.formatSprintPackName("P2.8"), "sp_P2.8.txt");
  assert.equal(SprintPlanReducer.formatSprintPackName("P2.8", "B1A"), "P2.8_B1A.txt");
  const overlong = SprintPlanReducer.formatSprintPackName(
    "sprint-very-long-identifier-slug",
    "B12-extremely-long-batch"
  );
  const overlongSeed = SprintPlanReducer.formatSprintPackName("sprint-very-long-identifier-slug");
  assert.ok(overlong.endsWith(".txt"));
  assert.ok(overlong.length <= 14, `Expected <= 14 chars, got ${overlong} (${overlong.length})`);
  assert.ok(overlongSeed.endsWith(".txt"));
  assert.ok(overlongSeed.length <= 14, `Expected <= 14 chars, got ${overlongSeed} (${overlongSeed.length})`);
});

test("test_createSeedRuntimePlan_designAndKind", () => {
  assert.equal(SprintPlanReducer.normalizeKind("DESIGN"), "design");
  assert.equal(SprintPlanReducer.normalizeKind(undefined), "impl");
  assert.equal(SprintPlanReducer.normalizeKind("invalid"), null);
  assert.equal(SprintPlanReducer.normalizePostBatchHook("corpus_hook_1"), "corpus_hook_1");
  assert.equal(SprintPlanReducer.normalizePostBatchHook("Bad-Hook"), null);

  const seedPlan = SprintPlanReducer.createSeedRuntimePlan({
    sprint_id: "DES-01",
    title: "Design Workflow Seed",
    kind: "design",
    autonomy_mode: "yolo",
    post_batch_hook: "design_audit",
    target_projects: ["chatx"],
    objective: "Audit options and lock ADR.",
  });
  assert.equal(seedPlan.kind, "design");
  assert.equal(seedPlan.autonomy_mode, "manual");
  assert.equal(seedPlan.post_batch_hook, "design_audit");

  const locked = SprintPlanReducer.lockManifestIntoPlan(seedPlan, {
    sprint_id: "DES-01",
    title: "Design Workflow Plan",
    autonomy_mode: "yolo",
    target_projects: ["chatx"],
    batches: [
      { id: "B1", title: "Write ADR", expected_files: ["chatx/docs/ADR.md"], prompt: "Persist ADR." },
    ],
  });
  assert.equal(locked.kind, "design");
  assert.equal(locked.autonomy_mode, "manual");
  assert.equal(locked.post_batch_hook, "design_audit");
  assert.equal(locked.batches[1].post_batch_hook, "design_audit");
});

test("test_createRuntimePlan_corpusAndHooks", () => {
  const rawAudioSpec2 = { name: "p2.m4a", path: "./audio/data/w/p2.m4a", raw_file_path: "/raw-file?path=audio/data/w/p2.m4a" };
  const manifestObj = {
    sprint_id: "CORP-02", title: "Corpus Synthesis Wave", kind: "corpus", tier: "standard", model: "4 Carbon",
    post_batch_hook: "wave_rollup", target_projects: ["qs", "audio"],
    batches: [
      { id: "B1", title: "Chunk 1", gear: "XHIGH", tier: "frontier", model: "4 Neon", expected_files: ["qs/data/c1.md"], input_files: ["./audio/data/w/p1.m4a"], prompt: "Run chunk 1." },
      { id: "B2", title: "Chunk 2", expected_files: ["qs/data/c2.md"], context_files: [rawAudioSpec2], post_batch_hook: "wave_finalize", run_tests: true, prompt: "Run chunk 2." },
    ],
  };
  const plan = SprintPlanReducer.createRuntimePlan(manifestObj);
  assert.equal(plan.kind, "corpus");
  assert.equal(plan.data_only, true);
  assert.equal(plan.max_discovery_turns, 0);
  assert.equal(plan.tier, "standard");
  assert.equal(plan.model, "4 Carbon");
  assert.deepEqual(plan.batches[0].input_files, ["audio/data/w/p1.m4a"]);
  assert.equal(plan.batches[1].input_files[0].path, "audio/data/w/p2.m4a");
  assert.equal(plan.authorizedControlPlaneFiles.includes("audio/data/w/p1.m4a"), false);
  assert.equal(plan.batches[0].gear, "XHIGH");
  assert.equal(plan.batches[0].tier, "frontier");
  assert.equal(plan.batches[0].model, "4 Neon");
  assert.equal(plan.batches[0].run_tests, false);
  assert.equal(plan.batches[0].post_batch_hook, "wave_rollup");
  assert.equal(plan.batches[1].run_tests, true);
  assert.equal(plan.batches[1].post_batch_hook, "wave_finalize");

  const seed0 = SprintPlanReducer.createSeedRuntimePlan({ sprint_id: "CORP-02", title: "Seed", kind: "corpus", target_projects: ["qs"], prompt: "Plan." });
  const locked = SprintPlanReducer.lockManifestIntoPlan(seed0, manifestObj);
  assert.deepEqual(locked.batches[1].input_files, ["audio/data/w/p1.m4a"]);
  assert.equal(locked.batches[2].input_files[0].path, "audio/data/w/p2.m4a");

  const splitKeep = SprintPlanReducer.applyUpdate(plan, {
    op: "split_current",
    current_batch: { id: "B1", expected_files: ["qs/data/c1.md"] },
    insert_batches: [{ id: "B1B", title: "Chunk 1B", expected_files: ["qs/data/c1b.md"], input_files: ["audio/data/w/p1b.m4a"], prompt: "Run 1B." }],
  });
  assert.equal(splitKeep.ok, true);
  assert.deepEqual(splitKeep.plan.batches[0].input_files, ["audio/data/w/p1.m4a"]);
  assert.deepEqual(splitKeep.plan.batches[1].input_files, ["audio/data/w/p1b.m4a"]);

  const upd = SprintPlanReducer.applyUpdate(splitKeep.plan, {
    op: "append",
    batches: [{ id: "B3", title: "Chunk 3", gear: "LOW", tier: "fast", model: "4 Hydrogen Thinking", expected_files: ["qs/data/c3.md"], context_files: ["./audio/data/w/p3.m4a"], prompt: "Run chunk 3." }],
  });
  assert.equal(upd.ok, true);
  assert.equal(upd.plan.batches[3].run_tests, false);
  assert.equal(upd.plan.batches[3].post_batch_hook, "wave_rollup");
  assert.equal(upd.plan.batches[3].tier, "fast");
  assert.deepEqual(upd.plan.batches[3].input_files, ["audio/data/w/p3.m4a"]);

  const rem = SprintPlanReducer.buildRemainingManifest({ ...upd.plan, currentBatchIndex: 2 });
  assert.equal(rem.kind, "corpus");
  assert.equal(rem.batches.length, 2);
  assert.equal(rem.batches[0].input_files[0].path, "audio/data/w/p2.m4a");
  assert.deepEqual(rem.batches[1].input_files, ["audio/data/w/p3.m4a"]);
});
