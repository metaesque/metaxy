/** CSPRNG multi-anchor Proof-of-KV-Possession pad, turn-pin, and KV-ACK verification ledger. */

const LB = String.fromCharCode(91);
const RB = String.fromCharCode(93);
const HEX_ALPHABET = "0123456789abcdef";

const FENCED_BLOCK_RE = /(?:^|\n)[ \t]*(`{3,6}|~{3,6})[^\n]*\n[\s\S]*?\n[ \t]*\1[ \t]*(?=\n|$)/g;
const UNCLOSED_FENCE_RE = /(?:^|\n)[ \t]*(`{3,6}|~{3,6})[^\n]*\n[\s\S]*$/;
const INLINE_DOUBLE_TICK_RE = /``(?!`)[^\n]*?``(?!`)/g;
const INLINE_SINGLE_TICK_RE = /`(?!`)[^\n`]+?`(?!`)/g;

const TAIL_OUTBOUND_KV_RE = /(?:^|\n)[ \t]*\[WMC-KV\s+t=(\d+)\s+pin=([0-9a-fA-F]{4,16})([^\r\n]*)\][ \t]*$/i;
const TAIL_PAD_BLOCK_RE =
  /(?:^|\n)[ \t]*\[WMC-KV-PAD\s+v1\s+chat=([A-Za-z0-9_.-]+)(?:\s+(?:anchor_turn=|anchor=T?)(\d+))?:\s*([0-9a-fA-F=\s]+)\][ \t]*(?:\n[ \t]*\[WMC-KV\s+t=\d+\s+pin=[0-9a-fA-F]{4,16}[^\r\n]*\][ \t]*)?$/i;

const OUTBOUND_KV_RE = TAIL_OUTBOUND_KV_RE;
const TURN1_PAD_RE = TAIL_PAD_BLOCK_RE;
const TAIL_FILE_PAD_RE =
  /(?:^|\n)[ \t]*\[WMC-FILE-PAD\s+id=(F\d+)\s+file=([^\s:\]]+):\s*([0-9a-fA-F=\s]+)\][ \t]*$/i;

const STANDALONE_KV_ACK_LINE_RE = /(?:^|\n)[ \t]*\[KV-ACK:\s*([^\r\n\]]*)\][ \t]*(?=\n|$)/gi;
const STANDALONE_KV_ACK_COMPACTED_RE = /(?:^|\n)[ \t]*\[KV-ACK:\s*COMPACTED(?:\s*!+)?\s*\][ \t]*(?=\n|$)/i;
const INLINE_KV_ACK_RE = /\[KV-ACK:\s*([^\r\n\]]*)\]/gi;
const KV_ACK_HEX_BODY_RE = /^(?:\s*(?:T\d+(?:#\d+)?|F\d+#\d+)\s*=\s*[0-9a-fA-F]{4,16}\s*)+$/i;
const COMPACTED_TOP_LINE_RE =
  /^(?:\uD83D\uDD34\s*\uD83D\uDEA8\s*|\uD83D\uDEA8\s*)?COMPACTED(?:\s*!+|\s*[-—:](?:\s.*)?|\s*$)/;

/** Sanitizes a raw identifier into a bounded alphanumeric/underscore slug. */
function sanitizeIdentifier(rawVal, fallback = "chat", maxLen = 48) {
  const cleaned = String(rawVal || "")
    .trim()
    .replace(/[^A-Za-z0-9_.-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, maxLen);
  return cleaned || fallback;
}

/** Formats a 1-based slot number with leading zero-padding below 100. */
function formatSlotNumber(slotNum, padWidth = 2) {
  const n = Math.max(1, Math.trunc(Number(slotNum) || 1));
  return padWidth > 1 && n < 100 ? String(n).padStart(padWidth, "0") : String(n);
}

/** Normalizes a challenge key such as T1#02, F1#03, or T05 into canonical uppercase form. */
function normalizeChallengeKey(rawKey) {
  const raw = String(rawKey || "").trim().toUpperCase();
  const mPad = raw.match(/^(T\d+|F\d+)#0*(\d+)$/);
  if (mPad) return `${mPad[1]}#${Number(mPad[2])}`;
  const mTurn = raw.match(/^T0*(\d+)$/);
  if (mTurn) return `T${Number(mTurn[1])}`;
  return raw;
}

/** Parses whitespace-separated slot=hex pairs from a pad body string into a 1-based slot object. */
function parseSlotPairs(rawPairsText = "") {
  const slots = {};
  const pairRe = /(\d+)\s*=\s*([0-9a-fA-F]{4,16})/g;
  let m = null;
  while ((m = pairRe.exec(String(rawPairsText || ""))) !== null) {
    const idx = Number(m[1]);
    if (Number.isFinite(idx) && idx >= 1) slots[idx] = m[2].toLowerCase();
  }
  return slots;
}

/** Masks fenced (closed or unclosed) and inline code spans with non-whitespace sentinels for tail scans. */
function maskPromptCodeSpans(rawPrompt = "") {
  return String(rawPrompt || "")
    .replace(/\r\n?/g, "\n")
    .replace(FENCED_BLOCK_RE, "\n[CODE_BLOCK]\n")
    .replace(UNCLOSED_FENCE_RE, "\n[CODE_BLOCK]\n")
    .replace(INLINE_DOUBLE_TICK_RE, "[INLINE_CODE]")
    .replace(INLINE_SINGLE_TICK_RE, "[INLINE_CODE]")
    .trimEnd();
}

/** Tracks CSPRNG multi-anchor Proof-of-KV-Possession pads, per-turn pins, and KV-ACK verification. */
export class KvPossessionLedger {
  static DEFAULT_TURN1_SLOTS = 40;
  static DEFAULT_FILE_SLOTS = 8;
  static DEFAULT_HEX_LEN = 6;
  static TURN_AMBER_THRESHOLD = 20;
  static TURN_RED_THRESHOLD = 24;

  static STATUS = Object.freeze({
    VERIFIED: "VERIFIED",
    COMPACTED_CONFIRMED: "COMPACTED_CONFIRMED",
    PROOF_MISSING: "PROOF_MISSING",
    UNARMED: "UNARMED",
  });

  /** Initializes a per-chat KV-possession ledger with optional crypto, chatScope, and maxKnownTurn bindings. */
  constructor(opts = {}) {
    this.chatScope = sanitizeIdentifier(opts.chatScope || "chat", "chat", 48);
    this.cryptoApi = opts.cryptoApi || globalThis.crypto;
    this.turn1Pad = null;
    this.filePads = [];
    this.turnPins = new Map();
    this.challengedTurnPins = new Set();
    this.outboundChallengesByTurn = new Map();
    this.maxKnownTurn = Math.max(0, Math.trunc(Number(opts.maxKnownTurn) || 0));
    this._filePadCursor = 0;
    this._maxFilePadNumber = 0;
    this.lastVerification = null;
  }

  static TURN1_PAD_RE = TURN1_PAD_RE;
  static OUTBOUND_KV_RE = OUTBOUND_KV_RE;

  /** Classifies turnCount into GREEN (0-19), YELLOW (20-23), or RED (24+) compaction-risk bands. */
  static classifyTurnBand(turnCount = 0) {
    const turns = Math.max(0, Math.trunc(Number(turnCount) || 0));
    if (turns >= KvPossessionLedger.TURN_RED_THRESHOLD) return "RED";
    return turns >= KvPossessionLedger.TURN_AMBER_THRESHOLD ? "YELLOW" : "GREEN";
  }

  /** Generates a lowercase hexadecimal CSPRNG secret of hexLen characters via WebCrypto. */
  static generateHexSecret(hexLen = KvPossessionLedger.DEFAULT_HEX_LEN, cryptoApi = globalThis.crypto) {
    const count = Math.max(4, Math.trunc(Number(hexLen) || 6));
    if (!cryptoApi || typeof cryptoApi.getRandomValues !== "function") {
      throw new Error("CSPRNG_UNAVAILABLE: crypto.getRandomValues is required for KvPossessionLedger.");
    }
    const bytes = new Uint8Array(count);
    cryptoApi.getRandomValues(bytes);
    let out = "";
    for (let i = 0; i < count; i++) out += HEX_ALPHABET[bytes[i] & 0x0f];
    return out;
  }

  /** Strips 3..6-backtick/tilde fenced blocks and inline backtick code spans so literals never spoof KV-ACK tags. */
  static stripFencedCodeBlocks(rawText = "") {
    return String(rawText || "")
      .replace(/\r\n?/g, "\n")
      .replace(FENCED_BLOCK_RE, "\n")
      .replace(UNCLOSED_FENCE_RE, "\n")
      .replace(INLINE_DOUBLE_TICK_RE, " ")
      .replace(INLINE_SINGLE_TICK_RE, " ");
  }

  /** Allocates or normalizes a monotonic F{n} file-pad identifier without colliding with prior file pads. */
  allocateFilePadId(preferredId = null) {
    if (typeof preferredId === "number" && Number.isFinite(preferredId) && Math.trunc(preferredId) >= 1) {
      const n = Math.trunc(preferredId);
      this._maxFilePadNumber = Math.max(this._maxFilePadNumber, n);
      return `F${n}`;
    }
    const m = String(preferredId ?? "").trim().toUpperCase().match(/^F?0*([1-9]\d*)$/);
    if (m) {
      const n = Number(m[1]);
      this._maxFilePadNumber = Math.max(this._maxFilePadNumber, n);
      return `F${n}`;
    }
    this._maxFilePadNumber += 1;
    return `F${this._maxFilePadNumber}`;
  }

  /** Peeks the next unused monotonic F{n} file-pad identifier without mutating ledger state. */
  nextFilePadId() {
    let maxNum = this._maxFilePadNumber;
    for (const fp of this.filePads) {
      const m = String(fp?.fileId || "").match(/^F([1-9]\d*)$/i);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    return `F${maxNum + 1}`;
  }

  /** Mints and stores a 1-line 40-slot Turn-1 or late-bootstrap anchor_turn=k pad where each slot is used once. */
  generateTurn1Pad(chatScope = this.chatScope, slotCount = KvPossessionLedger.DEFAULT_TURN1_SLOTS, opts = {}) {
    const safeChat = sanitizeIdentifier(chatScope || this.chatScope, "chat", 48);
    this.chatScope = safeChat;
    const anchorTurn = Math.max(1, Math.trunc(Number(opts?.anchorTurn) || 1));
    const total = Math.max(4, Math.min(256, Math.trunc(Number(slotCount) || KvPossessionLedger.DEFAULT_TURN1_SLOTS)));
    const slots = {};
    const parts = [];
    for (let i = 1; i <= total; i++) {
      const secret = KvPossessionLedger.generateHexSecret(KvPossessionLedger.DEFAULT_HEX_LEN, this.cryptoApi);
      slots[i] = secret;
      parts.push(`${formatSlotNumber(i, 2)}=${secret}`);
    }
    const anchorAttr = anchorTurn > 1 ? ` anchor_turn=${anchorTurn}` : "";
    const padLine = `${LB}WMC-KV-PAD v1 chat=${safeChat}${anchorAttr}: ${parts.join(" ")}${RB}`;
    this.turn1Pad = { chatId: safeChat, anchorTurn, slotCount: total, slots, challengedSlots: new Set(), padLine };
    this.maxKnownTurn = Math.max(this.maxKnownTurn, anchorTurn);
    return padLine;
  }

  /** Mints and registers an 8-slot attachment EOF pad trailer using monotonic F{n} identifiers. */
  generateFileEofPad(fileId = null, fileName = "attachment.txt", slotCount = KvPossessionLedger.DEFAULT_FILE_SLOTS) {
    const normId = this.allocateFilePadId(fileId);
    const safeFile = sanitizeIdentifier(fileName, "attachment.txt", 64);
    const total = Math.max(1, Math.min(64, Math.trunc(Number(slotCount) || 8)));
    const slots = {};
    const parts = [];
    for (let i = 1; i <= total; i++) {
      const secret = KvPossessionLedger.generateHexSecret(KvPossessionLedger.DEFAULT_HEX_LEN, this.cryptoApi);
      slots[i] = secret;
      parts.push(`${i}=${secret}`);
    }
    const padLine = `${LB}WMC-FILE-PAD id=${normId} file=${safeFile}: ${parts.join(" ")}${RB}`;
    const registered = this.registerFilePad({ fileId: normId, fileName: safeFile, slotCount: total, slots, padLine });
    return registered?.padLine || padLine;
  }

  /** Registers a file-EOF pad, rewriting duplicate F{n} IDs on different fileNames or recording legacy variants. */
  registerFilePad(padSpec = {}, opts = {}) {
    if (!padSpec || typeof padSpec !== "object") return null;
    const slots = {};
    const rawSlots = padSpec.slots && typeof padSpec.slots === "object" ? padSpec.slots : {};
    for (const [k, v] of Object.entries(rawSlots)) {
      const idx = Number(k);
      if (Number.isFinite(idx) && idx >= 1 && typeof v === "string" && /^[0-9a-fA-F]{4,16}$/.test(v.trim())) {
        slots[idx] = v.trim().toLowerCase();
      }
    }
    if (Object.keys(slots).length === 0 && typeof padSpec.padLine === "string") {
      Object.assign(slots, parseSlotPairs(padSpec.padLine));
    }
    const finalKeys = Object.keys(slots).map(Number).sort((a, b) => a - b);
    if (finalKeys.length === 0) return null;

    const rawId = padSpec.fileId || padSpec.id;
    const rawMatch = String(rawId ?? "").trim().toUpperCase().match(/^F?0*([1-9]\d*)$/);
    const reqId = rawMatch ? `F${Number(rawMatch[1])}` : this.allocateFilePadId();
    const safeFile = sanitizeIdentifier(padSpec.fileName || padSpec.file || "attachment.txt", "attachment.txt", 64);
    const rawChallenged = Array.isArray(padSpec.challengedSlots)
      ? padSpec.challengedSlots
      : padSpec.challengedSlots instanceof Set
      ? Array.from(padSpec.challengedSlots)
      : [];
    const buildLine = (id) =>
      `${LB}WMC-FILE-PAD id=${id} file=${safeFile}: ${finalKeys.map((k) => `${k}=${slots[k]}`).join(" ")}${RB}`;
    const existing = this.filePads.find((fp) => fp.fileId === reqId);

    if (existing && existing.fileName === safeFile) {
      existing.slots = { ...existing.slots, ...slots };
      existing.slotCount = Math.max(existing.slotCount, finalKeys[finalKeys.length - 1]);
      for (const s of rawChallenged) existing.challengedSlots.add(Number(s));
      existing.rewritten = false;
      return existing;
    }
    if (existing && existing.fileName !== safeFile) {
      if (opts.preserveDuplicateId === true || padSpec.preserveDuplicateId === true) {
        const line = typeof padSpec.padLine === "string" && padSpec.padLine.trim() ? padSpec.padLine.trim() : buildLine(reqId);
        return this._recordLegacyFilePadVariant(existing, safeFile, slots, line);
      }
      const prev = this.filePads.find((fp) => fp.fileName === safeFile && fp.originalFileId === reqId);
      const conflict = prev && finalKeys.some((k) => prev.slots[k] && prev.slots[k] !== slots[k]);
      if (prev && !conflict) {
        prev.slots = { ...prev.slots, ...slots };
        prev.slotCount = Math.max(prev.slotCount, finalKeys[finalKeys.length - 1]);
        for (const s of rawChallenged) prev.challengedSlots.add(Number(s));
        prev.rewritten = true;
        return prev;
      }
      const newId = this.allocateFilePadId();
      const rewrittenEntry = {
          fileId: newId, originalFileId: reqId, fileName: safeFile,
          slotCount: finalKeys[finalKeys.length - 1], slots,
          challengedSlots: new Set(rawChallenged.map(Number).filter((n) => Number.isFinite(n) && n >= 1)),
          padLine: buildLine(newId), legacyVariants: [], rewritten: true
      };
      this.filePads.push(rewrittenEntry);
      return rewrittenEntry;
    }

    const normId = this.allocateFilePadId(reqId);
    const entry = {
        fileId: normId, originalFileId: padSpec.originalFileId || normId, fileName: safeFile,
        slotCount: finalKeys[finalKeys.length - 1], slots,
        challengedSlots: new Set(rawChallenged.map(Number).filter((n) => Number.isFinite(n) && n >= 1)),
        padLine: typeof padSpec.padLine === "string" && padSpec.padLine.trim() ? padSpec.padLine.trim() : buildLine(normId),
        legacyVariants: [], rewritten: false
    };
    for (const lv of Array.isArray(padSpec.legacyVariants) ? padSpec.legacyVariants : []) {
      if (lv && typeof lv === "object") {
        const lvFile = sanitizeIdentifier(lv.fileName || "attachment.txt", "attachment.txt", 64);
        const lvSlots = parseSlotPairs(
          Object.entries(lv.slots || {}).map(([k, v]) => `${k}=${v}`).join(" ")
        );
        if (Object.keys(lvSlots).length > 0) this._recordLegacyFilePadVariant(entry, lvFile, lvSlots, lv.padLine || "");
      }
    }
    this.filePads.push(entry);
    return entry;
  }

  /** Records or mints the 6-hex breadcrumb pin for positive integer turnIndex and updates maxKnownTurn. */
  recordTurnPin(turnIndex, pinHex = null) {
    const parsed = Math.trunc(Number(turnIndex));
    const t = Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
    this.maxKnownTurn = Math.max(this.maxKnownTurn, t);
    const existing = this.turnPins.get(t);
    if (!pinHex && existing) return existing;
    const cleanPin =
      typeof pinHex === "string" && /^[0-9a-fA-F]{4,16}$/.test(pinHex.trim())
        ? pinHex.trim().toLowerCase()
        : KvPossessionLedger.generateHexSecret(KvPossessionLedger.DEFAULT_HEX_LEN, this.cryptoApi);
    this.turnPins.set(t, cleanPin);
    return cleanPin;
  }

  /** Mints Turn-t pin and selects up to 3 un-echoed historical challenges (T1, midpoint T{m}, F{n}). */
  prepareOutboundChallenge(turnIndex, opts = {}) {
    const t = Math.max(1, Math.trunc(Number(turnIndex) || 1));
    this.maxKnownTurn = Math.max(this.maxKnownTurn, t);
    if (t > 1 && this.outboundChallengesByTurn.has(t) && !opts.regenerate) {
      return this.outboundChallengesByTurn.get(t);
    }
    const pin = this.recordTurnPin(t, opts.pinHex || null);
    const challenges = [];
    if (t >= 2) {
      const t1Pick = this._consumeTurn1Slot(t);
      if (t1Pick) challenges.push(t1Pick);
      const midPick = this._consumeMidpointTurnPin(t);
      if (midPick) challenges.push(midPick);
      const filePick = this._consumeNextFilePadSlot();
      if (filePick) challenges.push(filePick);
    }
    const ackTemplate = challenges.map((c) => `${c.key}={hex}`).join(" ");
    const directive =
      challenges.length > 0
        ? `${LB}WMC-KV t=${t} pin=${pin} | Echo verbatim hex from context as ${LB}KV-ACK: ${ackTemplate}${RB} or ${LB}KV-ACK: COMPACTED${RB} if any token is absent or summarized${RB}`
        : `${LB}WMC-KV t=${t} pin=${pin}${RB}`;
    const spec = { turnIndex: t, pin, armed: challenges.length > 0, challenges, directive };
    this.outboundChallengesByTurn.set(t, spec);
    return spec;
  }

  /** Stamps an outbound user prompt idempotently with Turn-1/anchor_turn=k pad and tail WMC-KV challenge. */
  stampOutboundPrompt(promptText = "", turnIndex = 1, opts = {}) {
    const raw = String(promptText || "");
    const parsedTurn = Math.trunc(Number(turnIndex));
    const t = Number.isFinite(parsedTurn) && parsedTurn >= 1 ? parsedTurn : Math.max(1, this.maxKnownTurn + 1);
    const maskedTail = maskPromptCodeSpans(raw);
    const hasTailPad = TURN1_PAD_RE.test(maskedTail);
    const existingKv = OUTBOUND_KV_RE.test(maskedTail) ? maskedTail.match(OUTBOUND_KV_RE) : null;
    if (existingKv || hasTailPad) {
      this._scanPromptTailForPadsAndPins(raw);
      const stampedTurn = existingKv ? Math.max(1, Math.trunc(Number(existingKv[1]) || t)) : t;
      this.maxKnownTurn = Math.max(this.maxKnownTurn, stampedTurn);
      const pin = existingKv ? existingKv[2].toLowerCase() : this.turnPins.get(stampedTurn) || null;
      return {
          promptText: raw, stamped: false, turnIndex: stampedTurn, padLine: null, pin,
          challenge: this.outboundChallengesByTurn.get(stampedTurn) || null
      };
    }
    if (t === 1) {
      const padLine = this.turn1Pad
        ? this.turn1Pad.padLine
        : this.generateTurn1Pad(opts.chatScope || this.chatScope, opts.slotCount, { anchorTurn: 1 });
      const pin = this.recordTurnPin(1, opts.pinHex || null);
      const footer = `${padLine}\n${LB}WMC-KV t=1 pin=${pin}${RB}`;
      const joined = raw.trimEnd() ? `${raw.trimEnd()}\n\n${footer}` : footer;
      return { promptText: joined, stamped: true, turnIndex: 1, padLine, pin, challenge: null };
    }
    const padLine =
      !this.turn1Pad && opts.bootstrapPad !== false
        ? this.generateTurn1Pad(opts.chatScope || this.chatScope, opts.slotCount, { anchorTurn: t })
        : null;
    const challenge = this.prepareOutboundChallenge(t, opts);
    const footer = padLine ? `${padLine}\n${challenge.directive}` : challenge.directive;
    const joined = raw.trimEnd() ? `${raw.trimEnd()}\n\n${footer}` : footer;
    return { promptText: joined, stamped: true, turnIndex: t, padLine, pin: challenge.pin, challenge };
  }

  /** Verifies a settled assistant response against expectedChallenge outside fenced and inline code spans. */
  verifyAssistantResponse(responseText = "", expectedChallenge = null) {
    const S = KvPossessionLedger.STATUS;
    const prose = KvPossessionLedger.stripFencedCodeBlocks(responseText);
    const firstNonEmpty = prose.split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "";

    if (COMPACTED_TOP_LINE_RE.test(firstNonEmpty)) {
      return this._recordVerdict(S.COMPACTED_CONFIRMED, expectedChallenge, "EXPLICIT_COMPACTED_BANNER",
        this._describeAllChallenged(expectedChallenge, "Turn-1 / Early Context Summary"));
    }
    if (STANDALONE_KV_ACK_COMPACTED_RE.test(prose)) {
      return this._recordVerdict(S.COMPACTED_CONFIRMED, expectedChallenge, "EXPLICIT_KV_ACK_COMPACTED",
        this._describeAllChallenged(expectedChallenge, "Server Summary Gag Override"));
    }
    const challenges = Array.isArray(expectedChallenge?.challenges) ? expectedChallenge.challenges : [];
    if (challenges.length === 0) {
      return this._recordVerdict(S.UNARMED, expectedChallenge, "NO_CHALLENGE_ARMED", []);
    }
    const ackContent = this._extractLastKvAckBody(prose);
    if (ackContent === null) {
      return this._recordVerdict(S.PROOF_MISSING, expectedChallenge, "KV_ACK_OMITTED",
        challenges.map((c) => ({ ...c, actualHex: null })));
    }
    const actualMap = this._parseAckPairs(ackContent);
    const mismatches = [];
    for (const ch of challenges) {
      const got = actualMap.get(normalizeChallengeKey(ch.key)) || null;
      if (!this._matchesChallengeHex(ch, got)) mismatches.push({ ...ch, actualHex: got });
    }
    if (mismatches.length > 0) {
      return this._recordVerdict(S.COMPACTED_CONFIRMED, expectedChallenge, "CHALLENGE_MISMATCH", mismatches);
    }
    return this._recordVerdict(S.VERIFIED, expectedChallenge, "ALL_ANCHORS_VERIFIED", []);
  }

  /** Reconstructs pads, stamped t=N pins, maxKnownTurn, and consumed slots from rendered browser DOM turns. */
  rehydrateFromDomTurns(domTurns = [], opts = {}) {
    if (opts.reset === true) {
      this.turn1Pad = null;
      this.filePads = [];
      this.turnPins.clear();
      this.challengedTurnPins.clear();
      this.outboundChallengesByTurn.clear();
      this.maxKnownTurn = 0;
      this._filePadCursor = 0;
      this._maxFilePadNumber = 0;
    }
    const turns = Array.isArray(domTurns) ? domTurns : [];
    this._pruneUnmountedPhantomsIfRootPrefix(turns, opts);

    let realConversationTurns = 0;
    const scanOpts = { preserveDuplicateId: true };
    for (let i = 0; i < turns.length; i++) {
      const turn = turns[i] || {};
      const promptRaw = String(turn.promptText ?? turn.userText ?? "");
      const asstRaw = String(turn.proseOnlyText ?? turn.rawVisibleText ?? turn.assistantText ?? "");
      if (promptRaw.trim() || asstRaw.trim()) realConversationTurns += 1;

      this._scanPromptTailForPadsAndPins(promptRaw, scanOpts);
      for (const attText of Array.isArray(turn.attachedTexts) ? turn.attachedTexts : []) {
        this._scanAttachmentTailForFilePad(attText, scanOpts);
      }
      const ackBody = this._extractLastKvAckBody(KvPossessionLedger.stripFencedCodeBlocks(asstRaw));
      if (ackBody) {
        for (const key of this._parseAckPairs(ackBody).keys()) this._markChallengeKeyConsumed(key);
      }
    }
    if (realConversationTurns > 0) this.maxKnownTurn = Math.max(this.maxKnownTurn, realConversationTurns);
    return {
        hasTurn1Pad: Boolean(this.turn1Pad), filePadCount: this.filePads.length,
        turnPinCount: this.turnPins.size, maxKnownTurn: this.maxKnownTurn
    };
  }

  /** Serializes ledger pads, stamped pins, monotonic counters, and consumed challenge state to plain JSON. */
  toJSON() {
    const t1 = this.turn1Pad;
    return {
      schemaVersion: 1,
      chatScope: this.chatScope,
      maxKnownTurn: this.maxKnownTurn,
      filePadCursor: this._filePadCursor,
      maxFilePadNumber: this._maxFilePadNumber,
      turn1Pad: t1
        ? {
            chatId: t1.chatId, anchorTurn: t1.anchorTurn, slotCount: t1.slotCount,
            slots: { ...t1.slots }, challengedSlots: Array.from(t1.challengedSlots), padLine: t1.padLine,
          }
        : null,
      filePads: this.filePads.map((fp) => ({
        fileId: fp.fileId, originalFileId: fp.originalFileId || fp.fileId, fileName: fp.fileName,
        slotCount: fp.slotCount, slots: { ...fp.slots }, challengedSlots: Array.from(fp.challengedSlots),
        padLine: fp.padLine,
        legacyVariants: Array.isArray(fp.legacyVariants)
          ? fp.legacyVariants.map((v) => ({ fileName: v.fileName, slots: { ...v.slots }, padLine: v.padLine || "" }))
          : [],
      })),
      turnPins: Object.fromEntries(this.turnPins.entries()),
      challengedTurnPins: Array.from(this.challengedTurnPins),
    };
  }

  /** Hydrates a KvPossessionLedger instance from a serialized toJSON snapshot. */
  static fromJSON(snapshot = {}, opts = {}) {
    const ledger = new KvPossessionLedger({
      chatScope: snapshot?.chatScope || opts.chatScope || "chat",
      cryptoApi: opts.cryptoApi || globalThis.crypto,
      maxKnownTurn: snapshot?.maxKnownTurn || 0,
    });
    if (snapshot?.turn1Pad && snapshot.turn1Pad.slots) {
      const t1 = snapshot.turn1Pad;
      const slots = {};
      for (const [k, v] of Object.entries(t1.slots)) slots[Number(k)] = String(v).toLowerCase();
      const anchorTurn = Math.max(1, Math.trunc(Number(t1.anchorTurn) || 1));
      ledger.turn1Pad = {
          chatId: sanitizeIdentifier(t1.chatId || ledger.chatScope, "chat", 48), anchorTurn,
          slotCount: Number(t1.slotCount) || Object.keys(slots).length, slots,
          challengedSlots: new Set((t1.challengedSlots || []).map(Number)),
          padLine: String(t1.padLine || "")
      };
      ledger.maxKnownTurn = Math.max(ledger.maxKnownTurn, anchorTurn);
    }
    for (const fp of snapshot?.filePads || []) ledger.registerFilePad(fp);
    for (const [k, v] of Object.entries(snapshot?.turnPins || {})) {
      const t = Math.trunc(Number(k));
      if (Number.isFinite(t) && t >= 1 && typeof v === "string" && /^[0-9a-fA-F]{4,16}$/.test(v.trim())) {
        ledger.turnPins.set(t, v.trim().toLowerCase());
        ledger.maxKnownTurn = Math.max(ledger.maxKnownTurn, t);
      }
    }
    for (const m of snapshot?.challengedTurnPins || []) ledger.challengedTurnPins.add(Number(m));
    ledger._filePadCursor = Math.max(0, Math.trunc(Number(snapshot?.filePadCursor) || 0));
    ledger._maxFilePadNumber = Math.max(ledger._maxFilePadNumber, Math.max(0, Math.trunc(Number(snapshot?.maxFilePadNumber) || 0)));
    return ledger;
  }

  _pruneUnmountedPhantomsIfRootPrefix(turns, opts = {}) {
    if (opts.pruneUnmountedPhantoms === false || turns.length === 0 || turns.length >= 14) return;
    if (this.maxKnownTurn > turns.length + 1) return;
    if (!turns.some((tr) => String(tr?.promptText ?? tr?.userText ?? "").trim().length > 0)) return;

    const hasShiftedTag = turns.some((tr, idx) => {
      const m = maskPromptCodeSpans(String(tr?.promptText ?? tr?.userText ?? "")).match(TAIL_OUTBOUND_KV_RE);
      return Boolean(m && Math.trunc(Number(m[1])) !== (Math.trunc(Number(tr?.turnNumber)) || idx + 1));
    });
    if (hasShiftedTag) return;

    const hasVerifiedT1Ack = turns.some((tr) => {
      const ack = this._extractLastKvAckBody(
        KvPossessionLedger.stripFencedCodeBlocks(String(tr?.proseOnlyText ?? tr?.rawVisibleText ?? tr?.assistantText ?? ""))
      );
      return Boolean(ack && /\bT1#\d+=/i.test(ack));
    });

    const firstNo = Math.max(1, Math.trunc(Number(turns[0]?.turnNumber) || 1));
    const anchorTurn = Number(this.turn1Pad?.anchorTurn) || 1;
    if (firstNo === 1 && anchorTurn === 1) {
      const rawT1 = String(turns[0]?.promptText ?? turns[0]?.userText ?? "");
      const t1Masked = maskPromptCodeSpans(rawT1);
      if (t1Masked) {
        const mPad = t1Masked.match(TAIL_PAD_BLOCK_RE);
        if (!mPad && !hasVerifiedT1Ack) this.turn1Pad = null;
        else if (mPad && this.turn1Pad?.padLine && !rawT1.includes(this.turn1Pad.padLine)) this.turn1Pad = null;
      }
    }
    for (let i = 0; i < turns.length; i++) {
      const tNo = Math.max(1, Math.trunc(Number(turns[i]?.turnNumber) || i + 1));
      const masked = maskPromptCodeSpans(String(turns[i]?.promptText ?? turns[i]?.userText ?? ""));
      if (masked && !TAIL_OUTBOUND_KV_RE.test(masked)) {
        this.turnPins.delete(tNo);
        this.outboundChallengesByTurn.delete(tNo);
      }
    }
  }

  _consumeTurn1Slot(turnIndex) {
    if (!this.turn1Pad || !this.turn1Pad.slots) return null;
    const anchorTurn = Number(this.turn1Pad.anchorTurn) || 1;
    if (turnIndex <= anchorTurn) return null;
    const { slots, slotCount, challengedSlots } = this.turn1Pad;
    const preferred = anchorTurn > 1 ? turnIndex - anchorTurn : turnIndex;
    let chosen = preferred >= 1 && preferred <= slotCount && slots[preferred] && !challengedSlots.has(preferred) ? preferred : null;
    if (chosen === null) {
      for (let s = 1; s <= slotCount; s++) {
        if (slots[s] && !challengedSlots.has(s)) { chosen = s; break; }
      }
    }
    if (chosen === null) return null;
    challengedSlots.add(chosen);
    const label = anchorTurn > 1 ? `Anchor-T${anchorTurn} Pad (T1#${chosen})` : `Turn-1 Pad (T1#${chosen})`;
    return { key: `T1#${chosen}`, expectedHex: slots[chosen], kind: "TURN1_PAD", slot: chosen, anchorTurn, label };
  }

  _consumeMidpointTurnPin(turnIndex) {
    const mid = Math.floor(turnIndex / 2);
    let chosen = mid >= 2 && this.turnPins.has(mid) && !this.challengedTurnPins.has(mid) ? mid : null;
    if (chosen === null) {
      for (let k = mid - 1; k >= 2; k--) {
        if (this.turnPins.has(k) && !this.challengedTurnPins.has(k)) { chosen = k; break; }
      }
      if (chosen === null && !this.turn1Pad) {
        const sorted = Array.from(this.turnPins.keys()).sort((a, b) => a - b);
        chosen = sorted.find((k) => k < turnIndex && !this.challengedTurnPins.has(k)) ?? null;
      }
    }
    if (chosen === null) return null;
    this.challengedTurnPins.add(chosen);
    return {
      key: `T${chosen}`, expectedHex: this.turnPins.get(chosen),
      kind: "MID_TURN_PIN", turnNumber: chosen, label: `Mid-Chat Turn #${chosen} (T${chosen})`,
    };
  }

  _consumeNextFilePadSlot() {
    const count = this.filePads.length;
    for (let offset = 0; offset < count; offset++) {
      const idx = (this._filePadCursor + offset) % count;
      const fp = this.filePads[idx];
      for (let s = 1; s <= fp.slotCount; s++) {
        if (fp.slots[s] && !fp.challengedSlots.has(s)) {
          fp.challengedSlots.add(s);
          this._filePadCursor = (idx + 1) % count;
          const key = `${fp.fileId}#${s}`;
          const altExpectedHexes = Array.isArray(fp.legacyVariants)
            ? fp.legacyVariants.map((v) => v.slots?.[s]).filter((h) => Boolean(h) && h !== fp.slots[s])
            : [];
          return {
            key, expectedHex: fp.slots[s], altExpectedHexes, kind: "FILE_EOF_PAD",
            fileId: fp.fileId, fileName: fp.fileName, slot: s, label: `File Pack EOF (${key} ${fp.fileName})`,
          };
        }
      }
    }
    return null;
  }

  _extractLastKvAckBody(cleanProse = "") {
    STANDALONE_KV_ACK_LINE_RE.lastIndex = 0;
    let lastStandalone = null;
    let m = null;
    while ((m = STANDALONE_KV_ACK_LINE_RE.exec(cleanProse)) !== null) lastStandalone = m[1];
    if (lastStandalone !== null) return String(lastStandalone).trim();

    INLINE_KV_ACK_RE.lastIndex = 0;
    let lastInlineHex = null;
    while ((m = INLINE_KV_ACK_RE.exec(cleanProse)) !== null) {
      const body = String(m[1] || "").trim();
      if (body && KV_ACK_HEX_BODY_RE.test(body)) lastInlineHex = body;
    }
    return lastInlineHex;
  }

  _parseAckPairs(ackBody = "") {
    const pairs = new Map();
    const pairRe = /([A-Za-z0-9#_-]+)\s*=\s*([A-Za-z0-9_-]+)/g;
    let m = null;
    while ((m = pairRe.exec(ackBody)) !== null) {
      pairs.set(normalizeChallengeKey(m[1]), m[2].trim().toLowerCase());
    }
    return pairs;
  }

  _describeAllChallenged(expectedChallenge, fallbackLabel) {
    const list = Array.isArray(expectedChallenge?.challenges) ? expectedChallenge.challenges : [];
    if (list.length > 0) return list.map((c) => ({ ...c, actualHex: null }));
    return [{ key: "CONTEXT", kind: "SUMMARY_WRAPPER", label: fallbackLabel, actualHex: null }];
  }

  _recordVerdict(status, expectedChallenge, reason, evictedAnchors = []) {
    const anchors = Array.isArray(evictedAnchors) ? evictedAnchors : [];
    const res = {
      status,
      ok: status === KvPossessionLedger.STATUS.VERIFIED,
      compacted: status === KvPossessionLedger.STATUS.COMPACTED_CONFIRMED,
      proofMissing: status === KvPossessionLedger.STATUS.PROOF_MISSING,
      turnIndex: expectedChallenge?.turnIndex ?? null,
      reason: reason || "",
      evictedAnchors: anchors,
      summary: anchors.map((a) => a.label || a.key).join(", "),
    };
    this.lastVerification = res;
    return res;
  }

  _scanPromptTailForPadsAndPins(rawPrompt = "", opts = {}) {
    const masked = maskPromptCodeSpans(rawPrompt);
    if (!masked) return;

    const mPad = TURN1_PAD_RE.exec(masked);
    if (mPad) {
      const slots = parseSlotPairs(mPad[3]);
      const keys = Object.keys(slots).map(Number).sort((a, b) => a - b);
      if (keys.length > 0) {
        const prevChallenged = this.turn1Pad ? Array.from(this.turn1Pad.challengedSlots) : [];
        const anchorTurn = Math.max(1, Math.trunc(Number(mPad[2]) || 1));
        this.chatScope = sanitizeIdentifier(mPad[1], this.chatScope, 48);
        const rawTrim = String(rawPrompt || "").replace(/\r\n?/g, "\n").trimEnd();
        const rawTailPad = TURN1_PAD_RE.exec(rawTrim);
        const anchorAttr = anchorTurn > 1 ? ` anchor_turn=${anchorTurn}` : "";
        const rawFirstLine = rawTailPad ? rawTailPad[0].trim().split("\n")[0].trim() : "";
        const padLine = rawFirstLine || `${LB}WMC-KV-PAD v1 chat=${this.chatScope}${anchorAttr}: ${mPad[3].trim()}${RB}`;
        this.turn1Pad = {
          chatId: this.chatScope,
          anchorTurn,
          slotCount: keys[keys.length - 1],
          slots,
          challengedSlots: new Set(prevChallenged),
          padLine,
        };
        this.maxKnownTurn = Math.max(this.maxKnownTurn, anchorTurn);
      }
    }

    const mKv = OUTBOUND_KV_RE.exec(masked);
    if (mKv) {
      const stampedTurn = Math.trunc(Number(mKv[1]));
      if (Number.isFinite(stampedTurn) && stampedTurn >= 1) {
        this.recordTurnPin(stampedTurn, mKv[2]);
        const keyRe = /\b((?:T1|F\d+)#\d+|T\d+)\s*=/gi;
        let kc = null;
        while ((kc = keyRe.exec(String(mKv[3] || ""))) !== null) this._markChallengeKeyConsumed(kc[1]);
      }
    }
    this._scanAttachmentTailForFilePad(masked, opts);
  }

  _scanAttachmentTailForFilePad(rawAttachment = "", opts = {}) {
    const trimmed = String(rawAttachment || "").replace(/\r\n?/g, "\n").trimEnd();
    if (!trimmed) return;
    const mf = trimmed.match(TAIL_FILE_PAD_RE);
    if (mf) {
      const padLineMatch = trimmed.match(/\[WMC-FILE-PAD\s+id=F\d+\s+file=[^\s:\]]+:\s*[0-9a-fA-F=\s]+\]$/i);
      this.registerFilePad(
        {
          fileId: mf[1], fileName: mf[2], slots: parseSlotPairs(mf[3]),
          padLine: padLineMatch ? padLineMatch[0] : mf[0].trim(),
        },
        { preserveDuplicateId: Boolean(opts.preserveDuplicateId) }
      );
    }
  }

  _recordLegacyFilePadVariant(entry, fileName, slots, padLine = "") {
    if (!Array.isArray(entry.legacyVariants)) entry.legacyVariants = [];
    const prev = entry.legacyVariants.find((v) => v.fileName === fileName);
    if (prev) {
      prev.slots = { ...prev.slots, ...slots };
      if (padLine) prev.padLine = padLine;
    } else {
      entry.legacyVariants.push({ fileName, slots: { ...slots }, padLine });
    }
    entry.rewritten = false;
    return entry;
  }

  _markChallengeKeyConsumed(rawKey) {
    const norm = normalizeChallengeKey(rawKey);
    const mT1 = norm.match(/^T1#(\d+)$/);
    if (mT1 && this.turn1Pad) { this.turn1Pad.challengedSlots.add(Number(mT1[1])); return; }
    const mFile = norm.match(/^(F\d+)#(\d+)$/);
    if (mFile) {
      const fp = this.filePads.find((item) => item.fileId === mFile[1]);
      if (fp) fp.challengedSlots.add(Number(mFile[2]));
      return;
    }
    const mTurn = norm.match(/^T(\d+)$/);
    if (mTurn) {
      const t = Number(mTurn[1]);
      this.challengedTurnPins.add(t);
      if (Number.isFinite(t) && t >= 1) this.maxKnownTurn = Math.max(this.maxKnownTurn, t + 1);
    }
  }

  _matchesChallengeHex(ch, got) {
    if (!got) return false;
    if (got === String(ch.expectedHex || "").toLowerCase()) return true;
    if (Array.isArray(ch.altExpectedHexes) && ch.altExpectedHexes.includes(got)) return true;
    if (ch.kind !== "FILE_EOF_PAD" || !ch.fileId || !ch.slot) return false;
    const fp = this.filePads.find((item) => item.fileId === ch.fileId);
    if (!fp) return false;
    if (fp.slots?.[ch.slot] === got) return true;
    return Array.isArray(fp.legacyVariants) && fp.legacyVariants.some((v) => v.slots?.[ch.slot] === got);
  }
}
