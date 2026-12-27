import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { KvPossessionLedger } from "../../../../../lib/javascript/mxy/core/chromex/KvPossessionLedger.js";

const B1 = "\x60";
const B2 = "\x60\x60";
const B5 = "\x60".repeat(5);

test("KvPossessionLedger defaults to 40-slot Turn-1 pads, mints 8-slot File-EOF pads, and classifies 20-23 Amber / 24+ Red turn bands", () => {
  assert.equal(KvPossessionLedger.DEFAULT_TURN1_SLOTS, 40);
  const ledger = new KvPossessionLedger({ chatScope: "sprint-2e-1b-chat" });
  const padLine = ledger.generateTurn1Pad("sprint-2e-1b-chat");

  assert.match(padLine, /^\[WMC-KV-PAD v1 chat=sprint-2e-1b-chat: 01=[0-9a-f]{6} .* 40=[0-9a-f]{6}\]$/);
  assert.equal(padLine.includes("41="), false);
  assert.equal(ledger.turn1Pad.slotCount, 40);
  assert.equal(Object.keys(ledger.turn1Pad.slots).length, 40);
  assert.ok(!padLine.includes("<") && !padLine.includes(">"));

  const filePad = ledger.generateFileEofPad(1, "seed_pack.txt", 8);
  assert.match(filePad, /^\[WMC-FILE-PAD id=F1 file=seed_pack\.txt: 1=[0-9a-f]{6} .* 8=[0-9a-f]{6}\]$/);
  assert.equal(ledger.filePads.length, 1);
  assert.equal(ledger.filePads[0].fileId, "F1");
  assert.ok(!filePad.includes("<") && !filePad.includes(">"));

  assert.equal(KvPossessionLedger.TURN_AMBER_THRESHOLD, 20);
  assert.equal(KvPossessionLedger.TURN_RED_THRESHOLD, 24);
  assert.equal(KvPossessionLedger.classifyTurnBand(0), "GREEN");
  assert.equal(KvPossessionLedger.classifyTurnBand(19), "GREEN");
  assert.equal(KvPossessionLedger.classifyTurnBand(20), "YELLOW");
  assert.equal(KvPossessionLedger.classifyTurnBand(23), "YELLOW");
  assert.equal(KvPossessionLedger.classifyTurnBand(24), "RED");
  assert.equal(KvPossessionLedger.classifyTurnBand(30), "RED");
});

test("KvPossessionLedger defeats previous-turn KV-ACK copy attacks and preserves T{floor(t/2)} midpoint pins", () => {
  const ledger = new KvPossessionLedger({ chatScope: "copy-defense" });
  ledger.generateTurn1Pad("copy-defense");
  ledger.generateFileEofPad("F1", "pack_a.txt", 8);
  ledger.generateFileEofPad("F2", "pack_b.txt", 8);

  const seenKeys = new Set();
  let prevAckLine = "";

  for (let t = 2; t <= 14; t++) {
    const ch = ledger.prepareOutboundChallenge(t);
    assert.equal(ch.armed, true);
    assert.ok(ch.directive.includes("{hex}"));
    assert.ok(!ch.directive.includes("<") && !ch.directive.includes(">"));

    for (const item of ch.challenges) {
      assert.equal(seenKeys.has(item.key), false, `Secret key ${item.key} must never be challenged twice`);
      assert.equal(ch.directive.includes(item.expectedHex), false, "Directive must never leak expected secret");
      seenKeys.add(item.key);
    }

    if (prevAckLine) {
      const replayVerdict = ledger.verifyAssistantResponse(`All done.\n${prevAckLine}`, ch);
      assert.equal(replayVerdict.status, KvPossessionLedger.STATUS.COMPACTED_CONFIRMED);
      assert.equal(replayVerdict.reason, "CHALLENGE_MISMATCH");
    }

    if (t === 14) {
      const midChallenge = ch.challenges.find((c) => c.kind === "MID_TURN_PIN");
      assert.ok(midChallenge, "Turn 14 must include an un-echoed midpoint challenge");
      assert.equal(midChallenge.key, "T7");
    }

    const validPairs = ch.challenges.map((c) => `${c.key}=${c.expectedHex}`).join(" ");
    prevAckLine = `[KV-ACK: ${validPairs}]`;
    const okVerdict = ledger.verifyAssistantResponse(`Turn ${t} output.\n${prevAckLine}`, ch);
    assert.equal(okVerdict.status, KvPossessionLedger.STATUS.VERIFIED);
    assert.equal(okVerdict.ok, true);
  }
});

test("KvPossessionLedger catches sub-400k Turn-1 eviction, middle-out eviction, file EOF truncation, and PROOF_MISSING", () => {
  const ledger = new KvPossessionLedger({ chatScope: "eviction-modes" });
  ledger.generateTurn1Pad("eviction-modes");
  ledger.generateFileEofPad("F1", "bundle.txt", 8);
  ledger.prepareOutboundChallenge(2);
  ledger.prepareOutboundChallenge(3);
  const ch4 = ledger.prepareOutboundChallenge(4);

  const t1 = ch4.challenges.find((c) => c.kind === "TURN1_PAD");
  const tm = ch4.challenges.find((c) => c.kind === "MID_TURN_PIN");
  const tf = ch4.challenges.find((c) => c.kind === "FILE_EOF_PAD");
  assert.ok(t1 && tm && tf);

  const gagVerdict = ledger.verifyAssistantResponse("COMPACTED\n[KV-ACK: COMPACTED]", ch4);
  assert.equal(gagVerdict.status, KvPossessionLedger.STATUS.COMPACTED_CONFIRMED);

  const midFail = ledger.verifyAssistantResponse(
    `Result.\n[KV-ACK: ${t1.key}=${t1.expectedHex} ${tm.key}=000000 ${tf.key}=${tf.expectedHex}]`,
    ch4
  );
  assert.equal(midFail.status, KvPossessionLedger.STATUS.COMPACTED_CONFIRMED);
  assert.equal(midFail.evictedAnchors.length, 1);
  assert.equal(midFail.evictedAnchors[0].kind, "MID_TURN_PIN");

  const eofFail = ledger.verifyAssistantResponse(
    `Result.\n[KV-ACK: ${t1.key}=${t1.expectedHex} ${tm.key}=${tm.expectedHex} ${tf.key}=ffffff]`,
    ch4
  );
  assert.equal(eofFail.status, KvPossessionLedger.STATUS.COMPACTED_CONFIRMED);
  assert.equal(eofFail.evictedAnchors.length, 1);
  assert.equal(eofFail.evictedAnchors[0].kind, "FILE_EOF_PAD");

  const omitted = ledger.verifyAssistantResponse("Normal looking reply without any trailer.", ch4);
  assert.equal(omitted.status, KvPossessionLedger.STATUS.PROOF_MISSING);
  assert.equal(omitted.proofMissing, true);

  const codeWithCompactedLiteral = [
    "Implemented compaction handler cleanly.",
    B5 + "text",
    "[FILE:example.md]",
    "COMPACTED",
    "[KV-ACK: COMPACTED]",
    "[/FILE:example.md]",
    B5,
    `[KV-ACK: ${t1.key}=${t1.expectedHex} ${tm.key}=${tm.expectedHex} ${tf.key}=${tf.expectedHex}]`,
  ].join("\n");
  const codeSafeVerdict = ledger.verifyAssistantResponse(codeWithCompactedLiteral, ch4);
  assert.equal(codeSafeVerdict.status, KvPossessionLedger.STATUS.VERIFIED);
});

test("KvPossessionLedger rehydrates 40-slot and legacy 96-slot DOM pads cleanly, round-trips JSON, and supports mid-stream legacy chats", () => {
  const original = new KvPossessionLedger({ chatScope: "reload-chat" });
  const stamped1 = original.stampOutboundPrompt("[HIGH]\nSeed task", 1);
  assert.equal(original.turn1Pad.slotCount, 40);
  const filePad = original.generateFileEofPad("F1", "handoff_pack.txt", 8);
  const stamped2 = original.stampOutboundPrompt("[HIGH]\nFollow-up 2", 2);
  const c2 = stamped2.challenge;
  const reply2 = `Done.\n[KV-ACK: ${c2.challenges.map((c) => `${c.key}=${c.expectedHex}`).join(" ")}]`;

  const reloaded = new KvPossessionLedger({ chatScope: "reload-chat" });
  const summary = reloaded.rehydrateFromDomTurns([
    { turnNumber: 1, promptText: stamped1.promptText, attachedTexts: [filePad], rawVisibleText: "Turn 1 reply" },
    { turnNumber: 2, promptText: stamped2.promptText, rawVisibleText: reply2 },
  ]);

  assert.equal(summary.hasTurn1Pad, true);
  assert.equal(summary.filePadCount, 1);
  assert.equal(reloaded.turn1Pad.slotCount, 40);
  assert.equal(reloaded.turn1Pad.challengedSlots.has(2), true);
  assert.equal(reloaded.filePads[0].challengedSlots.has(1), true);

  const ch3 = reloaded.prepareOutboundChallenge(3);
  assert.equal(ch3.challenges.find((c) => c.kind === "TURN1_PAD").key, "T1#3");
  assert.equal(ch3.challenges.find((c) => c.kind === "FILE_EOF_PAD").key, "F1#2");

  const cloned = KvPossessionLedger.fromJSON(reloaded.toJSON());
  const ch4 = cloned.prepareOutboundChallenge(4);
  assert.equal(ch4.challenges.find((c) => c.kind === "MID_TURN_PIN").key, "T2");

  // Regression: legacy 96-slot DOM pads from v1.13.0-v1.13.2 rehydrate all 96 slots cleanly
  const legacy96Seed = new KvPossessionLedger({ chatScope: "legacy-96-chat" });
  const pad96 = legacy96Seed.generateTurn1Pad("legacy-96-chat", 96);
  const rehydrated96 = new KvPossessionLedger({ chatScope: "legacy-96-chat" });
  rehydrated96.rehydrateFromDomTurns([
    { turnNumber: 1, promptText: `[HIGH]\nLegacy seed\n\n${pad96}\n[WMC-KV t=1 pin=abc123]`, rawVisibleText: "ok" },
  ]);
  assert.equal(rehydrated96.turn1Pad.slotCount, 96);
  assert.equal(Object.keys(rehydrated96.turn1Pad.slots).length, 96);
  const ch55 = rehydrated96.prepareOutboundChallenge(55);
  const t1Slot55 = ch55.challenges.find((c) => c.kind === "TURN1_PAD");
  assert.equal(t1Slot55.key, "T1#55");
  assert.equal(t1Slot55.expectedHex, legacy96Seed.turn1Pad.slots[55]);
  assert.equal(
    rehydrated96.verifyAssistantResponse(`Verified.\n[KV-ACK: T1#55=${t1Slot55.expectedHex}]`, ch55).status,
    KvPossessionLedger.STATUS.VERIFIED
  );

  const legacy = new KvPossessionLedger({ chatScope: "legacy-chat" });
  const leg5 = legacy.prepareOutboundChallenge(5);
  assert.equal(leg5.armed, false);
  assert.equal(legacy.verifyAssistantResponse("Legacy turn 5 reply", leg5).status, KvPossessionLedger.STATUS.UNARMED);

  const leg6 = legacy.prepareOutboundChallenge(6);
  assert.equal(leg6.armed, true);
  assert.equal(leg6.challenges[0].key, "T5");
  assert.equal(leg6.challenges[0].expectedHex, leg5.pin);
});

test("Sprint 2C-R8A: strips inline single/double backticks and requires standalone-line [KV-ACK: COMPACTED]", () => {
  const ledger = new KvPossessionLedger({ chatScope: "inline-safe" });
  ledger.generateTurn1Pad("inline-safe");
  const ch2 = ledger.prepareOutboundChallenge(2);
  const t1 = ch2.challenges[0];

  const inlineSingleTick = [
    `Updated verifier so ${B1}[KV-ACK: COMPACTED]${B1} and ${B1}[KV-ACK: T1#2=000000]${B1} in inline code never spoof.`,
    `Also handles ${B2}[KV-ACK: COMPACTED]${B2} double-backtick spans.`,
    `[KV-ACK: ${t1.key}=${t1.expectedHex}]`,
  ].join("\n");
  assert.equal(ledger.verifyAssistantResponse(inlineSingleTick, ch2).status, KvPossessionLedger.STATUS.VERIFIED);

  const unfencedInlineProse = "Never write [KV-ACK: COMPACTED] in unfenced prose on an unarmed turn.";
  assert.equal(ledger.verifyAssistantResponse(unfencedInlineProse, null).status, KvPossessionLedger.STATUS.UNARMED);
  assert.equal(ledger.verifyAssistantResponse(unfencedInlineProse, ch2).status, KvPossessionLedger.STATUS.PROOF_MISSING);

  const unclosedFence = [
    "Partial stream cut off inside code block:",
    B5 + "text",
    "COMPACTED",
    "[KV-ACK: COMPACTED]",
  ].join("\n");
  assert.equal(ledger.verifyAssistantResponse(unclosedFence, ch2).status, KvPossessionLedger.STATUS.PROOF_MISSING);

  const standaloneCompacted = "Context summary detected.\n  [KV-ACK: COMPACTED]  \nTelemetry line";
  const verdict = ledger.verifyAssistantResponse(standaloneCompacted, ch2);
  assert.equal(verdict.status, KvPossessionLedger.STATUS.COMPACTED_CONFIRMED);
  assert.equal(verdict.reason, "EXPLICIT_KV_ACK_COMPACTED");
});

test("Sprint 2C-R8A: tail-anchors WMC-KV regexes, keys turnPins by stamped t=N, and tracks monotonic maxKnownTurn", () => {
  const ledger = new KvPossessionLedger({ chatScope: "tail-anchor" });

  // Prompt containing governance mentions of [WMC-KV] and [WMC-KV-PAD] MUST still be stamped at tail
  const batchInstructions =
    "[HIGH]\nVerify [WMC-KV] hex tokens from [WMC-KV-PAD] and [WMC-FILE-PAD] trailers before writing code.";
  const s1 = ledger.stampOutboundPrompt(batchInstructions, 1);
  assert.equal(s1.stamped, true);
  assert.equal(ledger.maxKnownTurn, 1);
  const realTurn1Pin = s1.pin;

  // Idempotent on second call when tail IS stamped
  const s1Repeat = ledger.stampOutboundPrompt(s1.promptText, 1);
  assert.equal(s1Repeat.stamped, false);
  assert.equal(s1Repeat.pin, realTurn1Pin);

  const s3 = ledger.stampOutboundPrompt(batchInstructions, 3);
  assert.equal(s3.stamped, true);
  assert.equal(ledger.maxKnownTurn, 3);

  // Decoy mid-attachment and mid-prompt WMC-KV / WMC-FILE-PAD literals must NEVER overwrite Turn 1 pin or add decoy file pads
  const decoyPackContent = [
    "# METACLAW MULTI-FILE PACK",
    "const sample = '[WMC-KV t=1 pin=deadbe]';",
    "[WMC-FILE-PAD id=F9 file=decoy_inner.txt: 1=aaaaaa 2=bbbbbb]",
    "Trailing source line after decoy",
    "[WMC-FILE-PAD id=F1 file=real_pack.txt: 1=112233 2=445566]",
  ].join("\n");

  const rehydrated = new KvPossessionLedger({ chatScope: "tail-anchor" });
  // Synthetic pre-send attachment scan with empty prompt must not inflate maxKnownTurn
  rehydrated.rehydrateFromDomTurns([{ turnNumber: 1, promptText: "", attachedTexts: [decoyPackContent] }]);
  assert.equal(rehydrated.maxKnownTurn, 0);
  assert.equal(rehydrated.filePads.length, 1);
  assert.equal(rehydrated.filePads[0].fileId, "F1");
  assert.equal(rehydrated.filePads[0].fileName, "real_pack.txt");

  // Rehydrate Turn 1 (stamped), Turn 2 (unstamped), Turn 3 (stamped)
  rehydrated.rehydrateFromDomTurns([
    { turnNumber: 1, promptText: s1.promptText, attachedTexts: [decoyPackContent], rawVisibleText: "T1 ok" },
    { turnNumber: 2, promptText: "Unstamped manual question quoting `[WMC-KV t=2 pin=ffffff]`", rawVisibleText: "T2 ok" },
    { turnNumber: 3, promptText: s3.promptText, rawVisibleText: "T3 ok" },
  ]);
  assert.equal(rehydrated.turnPins.get(1), realTurn1Pin);
  assert.equal(rehydrated.turnPins.has(2), false);
  assert.equal(rehydrated.turnPins.get(3), s3.pin);
  assert.equal(rehydrated.maxKnownTurn, 3);

  // Simulate virtual scroll where DOM only mounts Turns 15..17 with DOM indices 1..3
  const s15 = ledger.stampOutboundPrompt("Turn 15 prompt", 15);
  const s17 = ledger.stampOutboundPrompt("Turn 17 prompt", 17);
  rehydrated.rehydrateFromDomTurns([
    { turnNumber: 1, promptText: s15.promptText, rawVisibleText: "T15 ok" },
    { turnNumber: 2, promptText: "Unstamped Turn 16", rawVisibleText: "T16 ok" },
    { turnNumber: 3, promptText: s17.promptText, rawVisibleText: "T17 ok" },
  ]);
  assert.equal(rehydrated.turnPins.get(1), realTurn1Pin, "Virtual scroll must never clobber Turn 1 pin");
  assert.ok(rehydrated.turn1Pad, "Virtual scroll must preserve Turn-1 pad");
  assert.equal(rehydrated.turnPins.get(15), s15.pin);
  assert.equal(rehydrated.turnPins.has(16), false);
  assert.equal(rehydrated.turnPins.get(17), s17.pin);
  assert.equal(rehydrated.maxKnownTurn, 17);

  // Even if all currently mounted virtual-scroll turns are unstamped, maxKnownTurn > turns.length + 1 protects pads/pins
  rehydrated.rehydrateFromDomTurns([
    { turnNumber: 1, promptText: "Unstamped Turn 18", rawVisibleText: "T18 ok" },
    { turnNumber: 2, promptText: "Unstamped Turn 19", rawVisibleText: "T19 ok" },
  ]);
  assert.ok(rehydrated.turn1Pad);
  assert.equal(rehydrated.turnPins.get(1), realTurn1Pin);
  assert.equal(rehydrated.maxKnownTurn, 17);

  const restored = KvPossessionLedger.fromJSON(rehydrated.toJSON());
  assert.equal(restored.maxKnownTurn, 17);
  assert.equal(restored.turnPins.get(15), s15.pin);
});

test("test_stampOutboundPrompt_lateBootstrapAndIds", () => {
  const late = new KvPossessionLedger({ chatScope: "late-boot" });
  const s5 = late.stampOutboundPrompt("[HIGH]\nEnable KV Guard mid-chat", 5);
  assert.equal(s5.stamped, true);
  assert.match(s5.padLine, /^\[WMC-KV-PAD v1 chat=late-boot anchor_turn=5: 01=[0-9a-f]{6} .* 40=[0-9a-f]{6}\]$/);
  assert.equal(late.turn1Pad.anchorTurn, 5);
  assert.equal(s5.challenge.armed, false, "Bootstrap turn k must not self-challenge its own new pad");

  const s6 = late.stampOutboundPrompt("[HIGH]\nTurn 6 after bootstrap", 6);
  assert.equal(s6.challenge.armed, true);
  const t1Pick = s6.challenge.challenges.find((c) => c.kind === "TURN1_PAD");
  assert.ok(t1Pick);
  assert.equal(t1Pick.key, "T1#1");
  assert.equal(t1Pick.expectedHex, late.turn1Pad.slots[1]);

  const lateReload = new KvPossessionLedger({ chatScope: "late-boot" });
  lateReload.rehydrateFromDomTurns([
    { turnNumber: 1, promptText: "Old unstamped T1", rawVisibleText: "ok" },
    { turnNumber: 5, promptText: s5.promptText, rawVisibleText: "ok" },
    { turnNumber: 6, promptText: s6.promptText, rawVisibleText: `Done.\n[KV-ACK: T1#1=${t1Pick.expectedHex}]` },
  ]);
  assert.ok(lateReload.turn1Pad);
  assert.equal(lateReload.turn1Pad.anchorTurn, 5);
  assert.equal(lateReload.turn1Pad.challengedSlots.has(1), true);

  assert.equal(lateReload.allocateFilePadId(), "F1");
  lateReload.generateFileEofPad("F4", "manual_four.txt", 4);
  const autoFive = lateReload.generateFileEofPad(null, "auto_five.txt", 4);
  assert.match(autoFive, /^\[WMC-FILE-PAD id=F5 file=auto_five\.txt:/);
  const cloned = KvPossessionLedger.fromJSON(lateReload.toJSON());
  const autoSix = cloned.generateFileEofPad(undefined, "auto_six.txt", 4);
  assert.match(autoSix, /^\[WMC-FILE-PAD id=F6 file=auto_six\.txt:/);

  const pubMethods = Object.getOwnPropertyNames(KvPossessionLedger.prototype).filter(
    (n) => !n.startsWith("_")
  );
  const pubStatics = Object.getOwnPropertyNames(KvPossessionLedger).filter(
    (n) => typeof KvPossessionLedger[n] === "function" && !n.startsWith("_")
  );
  assert.ok(
    pubMethods.length + pubStatics.length <= 16,
    `Expected <= 16 public methods on KvPossessionLedger, got ${pubMethods.length + pubStatics.length}`
  );
});

test("test_stampOutboundPrompt_tailAnchoredKv", () => {
  const lb = String.fromCharCode(91);
  const rb = String.fromCharCode(93);
  assert.ok(KvPossessionLedger.TURN1_PAD_RE instanceof RegExp);
  assert.ok(KvPossessionLedger.OUTBOUND_KV_RE instanceof RegExp);

  const prosePrompt = [
    "[HIGH]",
    "Fix KvPossessionLedger.stampOutboundPrompt so mentioning WMC-KV or",
    `${lb}WMC-KV t=1 pin=deadbe${rb} or ${lb}WMC-KV-PAD v1 chat=decoy: 01=aaaaaa${rb} in prose`,
    "never suppresses Turn-1 CSPRNG pad minting.",
    B5 + "text",
    `${lb}WMC-KV-PAD v1 chat=fenced: 01=bbbbbb${rb}`,
    `${lb}WMC-KV t=1 pin=cafe01${rb}`,
    B5,
    `Inline span at tail: ${B1}${lb}WMC-KV t=1 pin=beef99${rb}${B1}`,
  ].join("\n");

  const ledger = new KvPossessionLedger({ chatScope: "sprint-2f-1" });
  const stamped = ledger.stampOutboundPrompt(prosePrompt, 1);
  assert.equal(stamped.stamped, true);
  assert.ok(stamped.padLine && stamped.padLine.startsWith(`${lb}WMC-KV-PAD v1 chat=sprint-2f-1:`));
  assert.notEqual(stamped.pin, "deadbe");
  assert.notEqual(stamped.pin, "cafe01");
  assert.notEqual(stamped.pin, "beef99");
  assert.ok(KvPossessionLedger.OUTBOUND_KV_RE.test(stamped.promptText));

  const repeat = ledger.stampOutboundPrompt(stamped.promptText, 1);
  assert.equal(repeat.stamped, false);
  assert.equal(repeat.pin, stamped.pin);
  assert.equal(ledger.turn1Pad.chatId, "sprint-2f-1");
  assert.ok(ledger.turn1Pad.padLine.includes("chat=sprint-2f-1:"));

  const unclosedFenceLedger = new KvPossessionLedger({ chatScope: "unclosed-tail" });
  const unclosedPrompt = [
    "Draft with unclosed code fence:",
    B5 + "text",
    `${lb}WMC-KV t=1 pin=123456${rb}`,
  ].join("\n");
  const stampedUnclosed = unclosedFenceLedger.stampOutboundPrompt(unclosedPrompt, 1);
  assert.equal(stampedUnclosed.stamped, true);
  assert.ok(unclosedFenceLedger.turn1Pad);
});

test("test_nextFilePadId_monotonic", () => {
  const ledger = new KvPossessionLedger({ chatScope: "peek-fpad" });
  assert.equal(ledger.nextFilePadId(), "F1");
  assert.equal(ledger.nextFilePadId(), "F1", "nextFilePadId must not mutate counter on repeated peeks");

  ledger.registerFilePad({ fileId: "F1", fileName: "mvip.txt", slots: { 1: "112233", 2: "445566" } });
  assert.equal(ledger.nextFilePadId(), "F2");

  ledger.registerFilePad({ fileId: "F4", fileName: "probe.txt", slots: { 1: "aabbcc" } });
  assert.equal(ledger.nextFilePadId(), "F5");

  const restored = KvPossessionLedger.fromJSON(ledger.toJSON());
  assert.equal(restored.nextFilePadId(), "F5");
});

test("test_registerFilePad_duplicate", () => {
  const ledger = new KvPossessionLedger({ chatScope: "dup-f1" });
  const first = ledger.registerFilePad({
    fileId: "F1",
    fileName: "mvip_pack.txt",
    slots: { 1: "111111", 2: "222222" },
  });
  assert.equal(first.fileId, "F1");
  assert.equal(first.rewritten, false);

  // Same fileId + same normalized fileName remains idempotent
  const sameRepeat = ledger.registerFilePad({
    fileId: "F1",
    fileName: "mvip_pack.txt",
    slots: { 1: "111111", 2: "222222", 3: "333333" },
  });
  assert.equal(sameRepeat.fileId, "F1");
  assert.equal(sameRepeat.rewritten, false);
  assert.equal(ledger.filePads.length, 1);
  assert.equal(ledger.nextFilePadId(), "F2");

  // Same fileId + different fileName allocates next monotonic F2 and rebuilds padLine
  const second = ledger.registerFilePad({
    fileId: "F1",
    fileName: "probe_t2.txt",
    slots: { 1: "aaaaaa", 2: "bbbbbb" },
    padLine: "[WMC-FILE-PAD id=F1 file=probe_t2.txt: 1=aaaaaa 2=bbbbbb]",
  });
  assert.equal(second.fileId, "F2");
  assert.equal(second.originalFileId, "F1");
  assert.equal(second.rewritten, true);
  assert.equal(second.padLine, "[WMC-FILE-PAD id=F2 file=probe_t2.txt: 1=aaaaaa 2=bbbbbb]");
  assert.equal(ledger.filePads.length, 2);
  assert.equal(ledger.nextFilePadId(), "F3");

  // Re-registering the same rewritten pack stays idempotent without allocating F3
  const secondRepeat = ledger.registerFilePad({
    fileId: "F1",
    fileName: "probe_t2.txt",
    slots: { 1: "aaaaaa", 2: "bbbbbb" },
  });
  assert.equal(secondRepeat.fileId, "F2");
  assert.equal(secondRepeat.rewritten, true);
  assert.equal(ledger.filePads.length, 2);

  // Colliding generateFileEofPad("F1", ...) returns rewritten id=F3 trailer
  const thirdLine = ledger.generateFileEofPad("F1", "read_t3.txt", 4);
  assert.match(thirdLine, /^\[WMC-FILE-PAD id=F3 file=read_t3\.txt: 1=[0-9a-f]{6} /);
  assert.equal(ledger.filePads.length, 3);
});

test("test_flow_legacyDuplicateF1Rehydrate", () => {
  const ledger = new KvPossessionLedger({ chatScope: "legacy-dup-f1" });
  const s1 = ledger.stampOutboundPrompt("[HIGH]\nSeed chat", 1);
  const pack1 = "# MVIP\n[WMC-FILE-PAD id=F1 file=mvip_kv_fpad.txt: 1=7ef860 2=f89c8d 3=2e9430]";
  const pack2 = "# PROBE\n[WMC-FILE-PAD id=F1 file=probe_t3.txt: 1=e8dffd 2=02c360 3=61c916]";

  const summary = ledger.rehydrateFromDomTurns([
    { turnNumber: 1, promptText: s1.promptText, attachedTexts: [pack1], rawVisibleText: "Turn 1 reply" },
    { turnNumber: 2, promptText: "[HIGH]\nProbe results", attachedTexts: [pack2], rawVisibleText: "Turn 2 reply" },
  ]);
  assert.equal(summary.filePadCount, 1, "Legacy DOM rehydrate must not mint phantom F2");
  assert.equal(ledger.filePads[0].fileId, "F1");
  assert.equal(ledger.filePads[0].legacyVariants.length, 1);
  assert.equal(ledger.filePads[0].legacyVariants[0].fileName, "probe_t3.txt");
  assert.equal(ledger.nextFilePadId(), "F2");

  // Round-trip via JSON retains legacy F1 variant tolerance
  const restored = KvPossessionLedger.fromJSON(ledger.toJSON());
  const ch3 = restored.prepareOutboundChallenge(3);
  const t1 = ch3.challenges.find((c) => c.kind === "TURN1_PAD");
  const f1 = ch3.challenges.find((c) => c.kind === "FILE_EOF_PAD");
  assert.ok(t1 && f1 && f1.key === "F1#1");

  // Accepting Turn 1 F1 hex passes
  const vPack1 = restored.verifyAssistantResponse(`Ok.\n[KV-ACK: ${t1.key}=${t1.expectedHex} F1#1=7ef860]`, ch3);
  assert.equal(vPack1.status, KvPossessionLedger.STATUS.VERIFIED);

  // Accepting Turn 2 duplicate-F1 hex also passes
  const vPack2 = restored.verifyAssistantResponse(`Ok.\n[KV-ACK: ${t1.key}=${t1.expectedHex} F1#1=e8dffd]`, ch3);
  assert.equal(vPack2.status, KvPossessionLedger.STATUS.VERIFIED);

  // Wrong hex, omitted KV-ACK, and explicit COMPACTED still halt
  const vWrong = restored.verifyAssistantResponse(`Bad.\n[KV-ACK: ${t1.key}=${t1.expectedHex} F1#1=deadbe]`, ch3);
  assert.equal(vWrong.status, KvPossessionLedger.STATUS.COMPACTED_CONFIRMED);
  assert.equal(vWrong.reason, "CHALLENGE_MISMATCH");

  const vMissing = restored.verifyAssistantResponse("Reply missing KV-ACK trailer.", ch3);
  assert.equal(vMissing.status, KvPossessionLedger.STATUS.PROOF_MISSING);

  const vCompacted = restored.verifyAssistantResponse("Summary seen.\n[KV-ACK: COMPACTED]", ch3);
  assert.equal(vCompacted.status, KvPossessionLedger.STATUS.COMPACTED_CONFIRMED);
});
