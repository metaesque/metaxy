import test from "node:test";
import assert from "node:assert/strict";
import { SprintPlanReducer } from "../../../../../lib/javascript/mxy/core/sprint/SprintPlanReducer.js";
import { SprintUpdateNormalizer } from "../../../../../lib/javascript/mxy/core/sprint/SprintUpdateNormalizer.js";

test("test_deriveMirror_dedupeAndSplitSelfMerge", () => {
  assert.equal(
    SprintUpdateNormalizer.deriveTestMirrorPath(
      "core/lib/javascript/mxy/core/sprint/SprintUpdateNormalizer.js",
      SprintPlanReducer.isSafeRelPath,
      SprintPlanReducer.normalizeRelPath
    ),
    "core/tests/javascript/mxy/core/sprint/TestSprintUpdateNormalizer.js"
  );
  assert.equal(
    SprintUpdateNormalizer.deriveTestMirrorPath(
      "core/tests/javascript/mxy/core/sprint/TestSprintUpdateNormalizer.js",
      SprintPlanReducer.isSafeRelPath,
      SprintPlanReducer.normalizeRelPath
    ),
    null
  );

  const deduped = SprintUpdateNormalizer.dedupeBatchesById([
    { id: "B1", expected_files: ["./chatx/lib/A.js"] },
    { id: "b1", expected_files: ["chatx/tests/TestA.js"] },
    { id: "B2", expected_files: ["chatx/lib/B.js"] },
  ]);
  assert.equal(deduped.length, 2);
  assert.deepEqual(deduped[0].expected_files, ["chatx/lib/A.js", "chatx/tests/TestA.js"]);

  const splitNorm = SprintUpdateNormalizer.normalizeSplitCurrent(
    {
      insert_batches: [
        {
          id: "b1",
          title: "Merged self",
          gear: "HIGH",
          expected_files: ["chatx/tests/TestA.js"],
          prompt: "Write A + TestA",
        },
        {
          id: "B1B",
          title: "Sub-batch B1B",
          gear: "MED",
          expected_files: ["chatx/lib/B.js"],
          prompt: "Write B",
        },
      ],
    },
    { id: "B1", expected_files: ["chatx/lib/A.js"] },
    [],
    "Split cleanly",
    (raw, lbl) => SprintPlanReducer.validateBatchSpec(raw, lbl)
  );
  assert.equal(splitNorm.ok, true);
  assert.equal(splitNorm.update.selfMerged, true);
  assert.deepEqual(splitNorm.update.current_batch.expected_files, [
    "chatx/lib/A.js",
    "chatx/tests/TestA.js",
  ]);
  assert.deepEqual(splitNorm.update.insert_batches.map((b) => b.id), ["B1B"]);
});

test("test_pairFilesWithTestMirrors_and_partition", () => {
  // Interleaved and test-before-lib files still pair into cohesive [Class, TestClass] units
  const scattered = [
    "chatx/lib/javascript/mxy/chatx/Alpha.js",
    "chatx/lib/javascript/mxy/chatx/Beta.js",
    "chatx/tests/javascript/mxy/chatx/TestDelta.js",
    "chatx/lib/javascript/mxy/chatx/Gamma.js",
    "chatx/tests/javascript/mxy/chatx/TestAlpha.js",
    "chatx/tests/javascript/mxy/chatx/TestBeta.js",
    "chatx/tests/javascript/mxy/chatx/TestGamma.js",
    "chatx/lib/javascript/mxy/chatx/Delta.js",
  ];
  const units = SprintUpdateNormalizer.pairFilesWithTestMirrors(scattered);
  assert.deepEqual(units, [
    ["chatx/lib/javascript/mxy/chatx/Alpha.js", "chatx/tests/javascript/mxy/chatx/TestAlpha.js"],
    ["chatx/lib/javascript/mxy/chatx/Beta.js", "chatx/tests/javascript/mxy/chatx/TestBeta.js"],
    ["chatx/lib/javascript/mxy/chatx/Delta.js", "chatx/tests/javascript/mxy/chatx/TestDelta.js"],
    ["chatx/lib/javascript/mxy/chatx/Gamma.js", "chatx/tests/javascript/mxy/chatx/TestGamma.js"],
  ]);

  const part8 = SprintUpdateNormalizer.partitionBatchFiles(scattered);
  assert.equal(part8.ok, true);
  assert.equal(part8.chunks.length, 2);
  assert.equal(part8.chunks[0].length, 4);
  assert.equal(part8.chunks[1].length, 4);

  // 12 files (6 pairs) split into two 6-file sub-batches; 13 files fail closed
  const twelve = [
    ...scattered,
    "tasks/lib/python/mxy/tasks/Eps.py",
    "tasks/tests/python/mxy/tasks/TestEps.py",
    "tasks/lib/python/mxy/tasks/Zeta.py",
    "tasks/tests/python/mxy/tasks/TestZeta.py",
  ];
  const part12 = SprintUpdateNormalizer.partitionBatchFiles(twelve);
  assert.equal(part12.ok, true);
  assert.deepEqual(part12.chunks.map((c) => c.length), [6, 6]);

  const part13 = SprintUpdateNormalizer.partitionBatchFiles([...twelve, "tasks/bin/extra.py"]);
  assert.equal(part13.ok, false);
  assert.match(part13.error, /exceeding max 12/);
});

test("test_autoSplitBatches_idsAndCollisions", () => {
  const eightFiles = [
    "core/lib/A.js",
    "core/tests/TestA.js",
    "core/lib/B.js",
    "core/tests/TestB.js",
    "core/lib/C.js",
    "core/tests/TestC.js",
    "core/lib/D.js",
    "core/tests/TestD.js",
  ];
  const splitRes = SprintUpdateNormalizer.autoSplitBatches([
    {
      id: "B1",
      title: "Core Modules",
      gear: "HIGH",
      expected_files: eightFiles,
      run_tests: true,
      prompt: "Implement A..D.",
    },
    {
      id: "B1a",
      title: "Pre-existing B1a",
      gear: "MED",
      expected_files: ["core/Makefile"],
      run_tests: false,
      prompt: "Keep unique IDs.",
    },
  ]);
  assert.equal(splitRes.ok, true);
  assert.equal(splitRes.batches.length, 3);
  assert.deepEqual(splitRes.batches.map((b) => b.id), ["B1_a2", "B1b", "B1a"]);
  assert.ok(splitRes.batches.every((b) => b.expected_files.length <= 6 && b.id.length <= 24));
});
