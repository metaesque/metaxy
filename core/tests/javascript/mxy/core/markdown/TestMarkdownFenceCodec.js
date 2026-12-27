import test from "node:test";
import assert from "node:assert/strict";
import { MarkdownFenceCodec } from "../../../../../lib/javascript/mxy/core/markdown/MarkdownFenceCodec.js";

const B4 = "\x60\x60\x60\x60";
const B3 = "\x60\x60\x60";
const PIPE = String.fromCharCode(124);
const DPIPE = PIPE + PIPE;
const DOL = String.fromCharCode(36);

test("MarkdownFenceCodec unwraps 3..6-backtick outer blocks while preserving inner 3-backtick snippets in prose", () => {
  const fullName = "Wade " + "Martin " + "Holst";

  const wrappedWithInner = [
    B4 + "hcip_extracted",
    B4 + "markdown",
    "# Ledger for " + fullName,
    "",
    B3 + "bash",
    "python3 tasks/bin/run_tests.py --all -q",
    B3,
    "",
    "Visit https://example[.]com/spec",
    B4,
    B4,
    "📊 Context Telemetry: ~120,000 / 1,048,576 tok (11.4% ceiling " +
      PIPE +
      " 15.0% of 800k gate) " +
      PIPE +
      " Step C4-1",
    "[Sentinels: 1234-5678]",
    "[KV-ACK: T1#2=a1b2c3 T2=d4e5f6 F1#1=010203]",
    "[Canary: INTACT " + PIPE + " CANARY-C4-1-V11]",
  ].join("\n");

  const unwrapped = MarkdownFenceCodec.unwrapOuterFence(wrappedWithInner, {
    unDefangUrls: true,
    isNonMarkdownCode: false,
  });

  assert.ok(unwrapped.startsWith("# Ledger for Wade Holst"));
  assert.ok(unwrapped.includes(B3 + "bash\npython3 tasks/bin/run_tests.py --all -q\n" + B3));
  assert.ok(unwrapped.includes("https://example.com/spec"));
  assert.ok(!unwrapped.includes("Context Telemetry"));
  assert.ok(!unwrapped.includes("KV-ACK:"));
  assert.ok(!unwrapped.includes("Canary:"));

  // Verify unfenced prose containing a small inner 3-backtick block is NOT hijacked by the inner block
  const unfencedProse = [
    "# Section 1 Overview",
    "This prose paragraph is over three hundred characters long so that an embedded snippet never hijacks extraction. ".repeat(
      4
    ),
    B3 + "bash",
    "echo ok",
    B3,
    "[Canary: INTACT " + PIPE + " CANARY-C4-1-V11]",
  ].join("\n");

  const keptFull = MarkdownFenceCodec.unwrapOuterFence(unfencedProse, {
    isNonMarkdownCode: false,
  });
  assert.ok(keptFull.startsWith("# Section 1 Overview"));
  assert.ok(keptFull.includes("echo ok"));
});

test("MarkdownFenceCodec strips KV-ACK and WMC-KV pad/challenge trailers cleanly", () => {
  assert.ok(MarkdownFenceCodec.DEFAULT_TRAILER_TAGS.includes("KV-ACK"));
  assert.ok(MarkdownFenceCodec.DEFAULT_TRAILER_TAGS.includes("WMC-KV"));

  const sample = [
    "Body line preserved.",
    "[WMC-KV-PAD v1 chat=demo: 01=a1b2c3 02=d4e5f6]",
    "[WMC-FILE-PAD id=F1 file=pack.txt: 1=112233 2=445566]",
    "[WMC-KV t=2 pin=abcdef " + PIPE + " Echo verbatim hex from context as [KV-ACK: T1#2={hex}]]",
    "[KV-ACK: T1#2=d4e5f6 F1#1=112233]",
  ].join("\n");

  const stripped = MarkdownFenceCodec.stripBracketTrailers(sample).trim();
  assert.equal(stripped, "Body line preserved.");
});

test("test_stripBracketTrailers_blockReceipts", () => {
  assert.ok(MarkdownFenceCodec.DEFAULT_TRAILER_TAGS.includes("WMC-BLOCK-RECEIPTS"));

  const promptSample = [
    "[HIGH]",
    "Proceed to next sprint step and keep [NOTE] intact.",
    "",
    "[WMC-BLOCK-RECEIPTS v1 t=3: T2#1=APPLIED(FILE) T2#2=SKIPPED(EXEC)]",
    "[WMC-BLOCK-RECEIPTS: T1#1=RAN(PROBE)]",
    "[WMC-KV t=3 pin=fedcba]",
  ].join("\n");

  const cleaned = MarkdownFenceCodec.stripBracketTrailers(promptSample).trim();
  assert.equal(cleaned, "[HIGH]\nProceed to next sprint step and keep [NOTE] intact.");
  assert.ok(!cleaned.includes("WMC-BLOCK-RECEIPTS"));

  const wrapped = [
    B4 + "markdown",
    "# Clean Body",
    B4,
    "[WMC-BLOCK-RECEIPTS t=4: T3#1=SKIPPED]",
  ].join("\n");
  assert.equal(MarkdownFenceCodec.unwrapOuterFence(wrapped), "# Clean Body");
});

test("MarkdownFenceCodec detects and normalizes LaTeX pipe-escape corruption in code while leaving prose untouched", () => {
  const pipeEsc = "\\vert" + "{}";
  const doublePipeEsc = pipeEsc + pipeEsc;

  assert.equal(MarkdownFenceCodec.hasSanitizerCorruption("a " + DPIPE + " b"), false);
  assert.equal(MarkdownFenceCodec.hasSanitizerCorruption("a " + pipeEsc + " b"), true);
  assert.equal(
    MarkdownFenceCodec.normalizePipeEscapes(
      "const x = a " + doublePipeEsc + " b;\nconst mask = m " + pipeEsc + " 1;"
    ),
    "const x = a " + DPIPE + " b;\nconst mask = m " + PIPE + " 1;"
  );

  const tplExpr = "\x60" + DOL + "{a " + pipeEsc + " 0}\x60";
  const expectedTplExpr = "\x60" + DOL + "{a " + PIPE + " 0}\x60";
  const fencedCode = [
    B3 + "javascript",
    "export const pick = (a, b) => a " + doublePipeEsc + " b;",
    "export const tpl = " + tplExpr + ";",
    B3,
  ].join("\n");

  const cleanCode = MarkdownFenceCodec.unwrapOuterFence(fencedCode, {
    isNonMarkdownCode: true,
  });
  assert.equal(
    cleanCode,
    "export const pick = (a, b) => a " + DPIPE + " b;\nexport const tpl = " + expectedTplExpr + ";"
  );
  assert.equal(MarkdownFenceCodec.hasSanitizerCorruption(cleanCode), false);

  const proseDoc = [
    B3 + "markdown",
    "# Sanitizer Note",
    "Prose documenting " + pipeEsc + " remains verbatim by default.",
    B3,
  ].join("\n");

  const unwrappedProse = MarkdownFenceCodec.unwrapOuterFence(proseDoc, {
    isNonMarkdownCode: false,
  });
  assert.ok(unwrappedProse.includes(pipeEsc));

  const forcedNormalizedProse = MarkdownFenceCodec.unwrapOuterFence(proseDoc, {
    isNonMarkdownCode: false,
    normalizePipeEscapes: true,
  });
  assert.ok(!forcedNormalizedProse.includes(pipeEsc));
  assert.ok(
    forcedNormalizedProse.includes(
      "Prose documenting " + PIPE + " remains verbatim by default."
    )
  );
});

test("MarkdownFenceCodec deduplicates multi-turn chunk overlap", () => {
  const l1 = "// Boundary overlap line one exceeding sixty characters in total length here";
  const l2 = "// Boundary overlap line two also matching verbatim across continuation chunks";
  const joined = MarkdownFenceCodec.smartJoinChunks(
    ["const x = 1;\n" + l1 + "\n" + l2, l1 + "\n" + l2 + "\nconst y = 2;"],
    "\n",
    true
  );
  assert.equal(joined.split(l1).length - 1, 1);
});
