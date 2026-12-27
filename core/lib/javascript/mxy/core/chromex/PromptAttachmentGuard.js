const FENCE_LINE_RE = /^[ \t]*(`{3,}|~{3,})(.*)$/;
const BLOCKQUOTE_LINE_RE = /^[ \t]*>/;
const KV_STAMP_RE = /\[(?:WMC-(?:KV(?:-PAD)?|FILE-PAD)\b[^\]]*|KV-ACK:[^\]]*)\]/gi;
const DISAMBIG_PREFIX_RE = /^(?:[A-Za-z0-9.-]+(?:_[A-Za-z0-9.-]+)*__)+/;
const TRAILING_ELLIPSIS_RE = /(?:\.{2,}|\u2026)+$/;
const FILE_EXT_RE = /\.(?=[a-z0-9]{1,8}$)[a-z0-9]*[a-z][a-z0-9]*$/i;
const NEGATION_TAIL_RE =
  /\b(?:not|never|no|without|neither|nor|haven't|hasn't|hadn't|didn't|don't|won't|can't|cannot|forgot\s+to|failed\s+to|unable\s+to)(?:\s+(?:yet|even|having))?\s*$/i;

const COMPOSER_EDITOR_SEL = [
  'rich-textarea div.ql-editor[contenteditable="true"]',
  'div.ql-editor[contenteditable="true"]',
  '[role="textbox"][contenteditable="true"]',
].join(", ");

const SEND_BUTTON_SEL = [
  "button.send-button",
  'button[aria-label*="Send message" i]',
  'button[aria-label*="Send" i]',
  'button[mattooltip*="Send" i]',
  '[data-test-id*="send-button" i]',
].join(", ");

const CHIP_NODE_SEL = [
  "uploader-file-preview",
  '[class*="uploader-file-preview"]',
  '[data-test-id*="file-preview"]',
  ".file-preview-chip",
  ".attachment-chip",
  "[data-file-name]",
  'button[aria-label*="Remove file" i]',
  'button[aria-label*="Remove attachment" i]',
].join(", ");

const GENERIC_PROSE_WORDS = new Set([
  "a", "an", "the", "this", "that", "these", "those", "my", "our", "your",
  "it", "them", "here", "below", "above", "for", "to", "in", "on", "with",
  "and", "or", "as", "is", "are", "was", "were", "be", "been", "also",
  "file", "files", "document", "documents", "doc", "docs", "attachment",
  "attachments", "screenshot", "screenshots", "image", "images", "photo",
  "photos", "pdf", "pdfs", "log", "logs", "archive", "archives", "bundle",
  "bundles", "pack", "packs", "report", "reports", "spec", "specs", "code",
  "patch", "patches", "script", "scripts", "data", "csv", "json", "notes",
  "copy", "version", "draft", "sheet", "spreadsheet", "deck", "slides",
  "context", "output", "results", "summary", "transcript", "details",
]);

const EXTENSIONLESS_FILENAMES = new Set([
  "makefile", "dockerfile", "procfile", "gemfile", "rakefile",
  "justfile", "vagrantfile", "jenkinsfile", "license", "readme",
]);

const NAMED_CLAIM_PATTERNS = [
  /\b(?:i(?:'ve|\s+have)|we(?:'ve|\s+have))\s+attached\s+(?:(?:the|a|an|my|our|these|those|both|\d+)\s+){0,2}(?:(?:files?|documents?|docs?|attachments?|pdfs?|sheets?|spreadsheets?|images?|screenshots?|logs?|archives?|bundles?|packs?|scripts?|patch(?:es)?|reports?|specs?|csvs?|jsons?)(?:\s*:\s*|\s+(?:[=-]\s+)?))?/gi,
  /\b(?:please\s+)?(?:see|check|review|inspect|find|refer\s+to)\s+(?:(?:the|a|an|my|our|these|those|both|\d+)\s+){0,2}attached\s+(?:(?:files?|documents?|docs?|attachments?|pdfs?|sheets?|spreadsheets?|images?|screenshots?|logs?|archives?|bundles?|packs?|scripts?|patch(?:es)?|reports?|specs?|csvs?|jsons?)(?:\s*:\s*|\s+(?:[=-]\s+)?))?/gi,
  /\battached\s+(?:files?|documents?|docs?|attachments?|pdfs?|sheets?|spreadsheets?|images?|screenshots?|logs?|archives?|bundles?|packs?|scripts?|patch(?:es)?|reports?|specs?|csvs?|jsons?)(?:\s*:\s*|\s+(?:[=-]\s+)?)/gi,
  /\battached\s+(?:(?:here|below)\s+)?(?:is|are)\s+(?:(?:the|a|an|my|our|these|those|both|\d+)\s+){0,2}(?:(?:files?|documents?|docs?|attachments?|pdfs?|sheets?|spreadsheets?|images?|screenshots?|logs?|archives?|bundles?|packs?|scripts?|patch(?:es)?|reports?|specs?|csvs?|jsons?)(?:\s*:\s*|\s+(?:[=-]\s+)?))?/gi,
  /(?:^|[\n;(-]|\b(?:files?|documents?|docs?|attachments?|items?|packs?|bundles?|logs?)\s+)[ \t]*attached\s*:\s*/gi,
];

const UNNAMED_CLAIM_PATTERNS = [
  /\b(?:i(?:'ve|\s+have)|we(?:'ve|\s+have))\s+attached\b/gi,
  /\b(?:please\s+)?(?:see|check|review|inspect|find|refer\s+to)\s+(?:(?:the|my|our)\s+)?attached\b/gi,
  /\battached\s+(?:here|below|is\s+(?:the|a|an|my|our)|are\s+(?:the|my|our))\b/gi,
  /\battached\s+(?:file|files|document|documents|doc|docs|pdf|pdfs|screenshot|screenshots|image|images|archive|bundle|pack|log|logs|report|csv|spreadsheet)\b/gi,
];

/** Capture-phase guard preventing composer sends with missing attachments. */
export class PromptAttachmentGuard {
  static MODAL_ID = "wmc-prompt-attach-guard-modal";
  static LABEL_CANCEL = "Cancel & Attach";
  static LABEL_FORCE_SUBMIT = "Force Submit Anyway";
  static MAX_EDIT_DISTANCE = 2;

  /** Bind DOM handles, upload registry, bypass callbacks, and modal state. */
  constructor(opts = {}) {
    this.doc = opts.doc || globalThis.document || null;
    this.win = opts.win !== undefined ? opts.win : globalThis.window || null;
    this.uploadedRegistry = opts.uploadedRegistry || null;
    this.getUploadedRegistry =
      typeof opts.getUploadedRegistry === "function" ? opts.getUploadedRegistry : null;
    this.getChipLabels =
      typeof opts.getChipLabels === "function" ? opts.getChipLabels : null;
    this.getPathScope =
      typeof opts.getPathScope === "function"
        ? opts.getPathScope
        : () => String(this.win?.location?.pathname || "/app");
    this.shouldBypass =
      typeof opts.shouldBypass === "function" ? opts.shouldBypass : null;
    this.onForceSubmit =
      typeof opts.onForceSubmit === "function" ? opts.onForceSubmit : null;
    this.onCancel = typeof opts.onCancel === "function" ? opts.onCancel : null;
    this.enabled = opts.enabled !== false;
    this._bypassOnce = false;
    this._installed = false;
    this._pendingAction = null;
    this._modalBackdrop = null;
    this._seenEvents = typeof WeakSet === "function" ? new WeakSet() : null;
    this._onKeydown = (evt) => this._handleCaptureKeydown(evt);
    this._onClick = (evt) => this._handleCaptureClick(evt);
  }

  /** Strip fenced blocks, blockquotes, and WMC-KV stamps from prompt text. */
  static stripIgnoredRegions(rawText = "") {
    const lines = String(rawText || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    const kept = [];
    let fenceChar = "";
    let fenceLen = 0;

    for (const line of lines) {
      const mFence = line.match(FENCE_LINE_RE);
      if (mFence) {
        const marker = mFence[1];
        const tail = String(mFence[2] || "").trim();
        if (!fenceChar) {
          fenceChar = marker[0];
          fenceLen = marker.length;
          continue;
        }
        if (marker[0] === fenceChar && marker.length >= fenceLen && !tail) {
          fenceChar = "";
          fenceLen = 0;
          continue;
        }
      }
      if (fenceChar || BLOCKQUOTE_LINE_RE.test(line)) continue;
      const cleaned = line.replace(KV_STAMP_RE, " ");
      if (cleaned.trim()) kept.push(cleaned);
    }
    return kept.join("\n");
  }

  /** Strip paths, __ prefixes, and .txt wrappers into {full, stem} tokens. */
  static normalizeAttachmentToken(rawName = "") {
    let tok = String(rawName || "").trim().replace(/^['"`([{<]+|['"`)\]}>,;:!?]+$/g, "").trim();
    if (!tok) return { full: "", stem: "", truncated: false };
    const truncated = TRAILING_ELLIPSIS_RE.test(tok);
    tok = (truncated ? tok.replace(TRAILING_ELLIPSIS_RE, "") : tok.replace(/\.+$/g, ""))
      .replace(/^['"`([{<]+|['"`)\]}>,;:!?]+$/g, "")
      .trim();
    if (!tok) return { full: "", stem: "", truncated: false };
    const hashIdx = tok.indexOf("#");
    if (hashIdx > 0) tok = tok.slice(0, hashIdx);
    const qIdx = tok.indexOf("?");
    if (qIdx > 0) tok = tok.slice(0, qIdx);
    tok = (tok.replace(/\\/g, "/").split("/").pop() || "").replace(DISAMBIG_PREFIX_RE, "");
    if (tok.length > 4 && /\.txt$/i.test(tok)) tok = tok.slice(0, -4);
    const full = tok.toLowerCase().trim();
    if (!full) return { full: "", stem: "", truncated };
    const stem = (full.startsWith(".") && !full.slice(1).includes(".") ? full.slice(1) : full.replace(FILE_EXT_RE, "")) || full;
    return { full, stem, truncated };
  }

  /** Compute Levenshtein edit distance between two strings. */
  static editDistance(a = "", b = "") {
    const s = String(a || "");
    const t = String(b || "");
    if (s === t) return 0;
    if (!s.length) return t.length;
    if (!t.length) return s.length;
    const prev = new Array(t.length + 1);
    const curr = new Array(t.length + 1);
    for (let j = 0; j <= t.length; j++) prev[j] = j;
    for (let i = 1; i <= s.length; i++) {
      curr[0] = i;
      const sCh = s.charCodeAt(i - 1);
      for (let j = 1; j <= t.length; j++) {
        const cost = sCh === t.charCodeAt(j - 1) ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      for (let j = 0; j <= t.length; j++) prev[j] = curr[j];
    }
    return prev[t.length];
  }

  /** Match claim against candidate by stem, prefix, or edit distance <= 2. */
  static doesCandidateMatchClaim(claimName = "", candidateName = "") {
    const claim = PromptAttachmentGuard.normalizeAttachmentToken(claimName);
    const cand = PromptAttachmentGuard.normalizeAttachmentToken(candidateName);
    if (!claim.full || !cand.full) return false;
    if (claim.full === cand.full || (claim.stem && claim.stem === cand.stem)) return true;

    const minFull = Math.min(claim.full.length, cand.full.length);
    if (minFull >= 4 && (cand.full.startsWith(claim.full) || claim.full.startsWith(cand.full))) {
      return true;
    }
    const minStem = Math.min(claim.stem.length, cand.stem.length);
    if (minStem >= 4 && (cand.stem.startsWith(claim.stem) || claim.stem.startsWith(cand.stem))) {
      return true;
    }
    if (minFull >= 4 && Math.abs(claim.full.length - cand.full.length) <= 2) {
      if (PromptAttachmentGuard.editDistance(claim.full, cand.full) <= 2) return true;
    }
    if (minStem >= 4 && Math.abs(claim.stem.length - cand.stem.length) <= 2) {
      if (PromptAttachmentGuard.editDistance(claim.stem, cand.stem) <= 2) return true;
    }
    return false;
  }

  static _isNegatedMatch(text, matchIndex) {
    const prefix = text.slice(Math.max(0, matchIndex - 32), matchIndex);
    return NEGATION_TAIL_RE.test(prefix);
  }

  static _extractCoordinatedFilenames(text, startIdx) {
    const names = [];
    let pos = startIdx, endIdx = startIdx;
    const tokRe = /^(?:'[^'\s,;!?()[\]{}<>]+'|"[^"\s,;!?()[\]{}<>]+"|`[^`\s,;!?()[\]{}<>]+`|\([^\s'"`,;!?()[\]{}<>]+\)|[^\s'"`,;!?()[\]{}<>]+)/;
    const sepRe = /^(?:[ \t]*,[ \t]*(?:\n[ \t]*)?(?:(?:and|or|&)\b[ \t]*)?|[ \t]+(?:and|or|&)[ \t]+)(?:(?:the|a|an|my|our)\b[ \t]+)?(?:(?:files?|documents?|docs?|attachments?|pdfs?|reports?|specs?)[ \t]+)?/i;
    while (pos < text.length) {
      pos += text.slice(pos).match(/^[ \t]*/)[0].length;
      const mTok = text.slice(pos).match(tokRe);
      if (!mTok) break;
      const rawTok = mTok[0], tokEnd = pos + rawTok.length;
      if (names.length > 0 && /^[ \t]+(?:is|are|was|were|has|have)(?:n't|\s+not)\b/i.test(text.slice(tokEnd))) break;
      const filename = PromptAttachmentGuard._cleanFilenameCandidate(rawTok);
      if (!filename) break;
      names.push(filename);
      endIdx = tokEnd;
      const unq = rawTok.replace(/^['"`([{<]+|['"`)\]}>]+$/g, "");
      const endPunct = text.slice(tokEnd).match(/^[ \t]*([.!?;:])/);
      if ((!TRAILING_ELLIPSIS_RE.test(unq) && unq.endsWith(".")) || endPunct) {
        if (endPunct) endIdx = tokEnd + endPunct[0].length;
        break;
      }
      const mSep = text.slice(tokEnd).match(sepRe);
      if (!mSep) break;
      pos = tokEnd + mSep[0].length;
    }
    return { names, endIdx };
  }

  static _cleanFilenameCandidate(rawToken = "") {
    const raw = String(rawToken || "").trim();
    if (!raw) return "";
    const unpunct = raw.replace(/[.,;:!?)]+$/g, "");
    const wasQuoted = /^(['"`]).+\1$/.test(raw) || /^(['"`]).+\1$/.test(unpunct);
    let stripped = raw.replace(/^['"`([{<]+|['"`)\]}>,;:!?]+$/g, "").trim();
    const hasEllipsis = TRAILING_ELLIPSIS_RE.test(stripped);
    if (!hasEllipsis) stripped = stripped.replace(/\.+$/g, "");
    stripped = stripped.replace(/^['"`([{<]+|['"`)\]}>,;:!?]+$/g, "").trim();
    const base = hasEllipsis ? stripped.replace(TRAILING_ELLIPSIS_RE, "") : stripped;
    if (!base || /^https?:\/\//i.test(base) || base.startsWith("@")) return "";
    const leaf = base.replace(/\\/g, "/").split("/").pop() || "";
    const lowLeaf = leaf.toLowerCase();
    if (!leaf || GENERIC_PROSE_WORDS.has(lowLeaf)) return "";
    if (EXTENSIONLESS_FILENAMES.has(lowLeaf) || FILE_EXT_RE.test(leaf)) return stripped;
    if (leaf.startsWith(".") && leaf.length >= 3) return stripped;
    if (base.includes("/") || base.includes("__") || base.includes("_")) return stripped;
    if (wasQuoted && /^[A-Za-z0-9_.-]{2,}$/.test(base)) return stripped;
    if (/^[A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*[A-Z][A-Za-z0-9]*$/.test(leaf)) return stripped;
    return "";
  }

  /** Extract named and 0-chip unnamed attachment claims from prompt text. */
  static extractAttachmentClaims(rawText = "", chipCount = 0) {
    const cleaned = PromptAttachmentGuard.stripIgnoredRegions(rawText);
    if (!cleaned.trim()) return [];
    const rawHits = [], matchedSpans = [], claims = [], seenNamedLow = new Set();
    for (const pattern of NAMED_CLAIM_PATTERNS) {
      const re = new RegExp(pattern.source, pattern.flags);
      let m;
      while ((m = re.exec(cleaned)) !== null) {
        if (PromptAttachmentGuard._isNegatedMatch(cleaned, m.index)) continue;
        const { names, endIdx } = PromptAttachmentGuard._extractCoordinatedFilenames(cleaned, m.index + m[0].length);
        if (!names.length) continue;
        matchedSpans.push([m.index, endIdx]);
        const phrase = cleaned.slice(m.index, endIdx).trim();
        names.forEach((filename, seq) => rawHits.push({ index: m.index, seq, filename, phrase }));
      }
    }
    rawHits.sort((a, b) => a.index - b.index || a.seq - b.seq);
    for (const hit of rawHits) {
      const key = PromptAttachmentGuard.normalizeAttachmentToken(hit.filename).full;
      if (key && !seenNamedLow.has(key)) {
        seenNamedLow.add(key);
        claims.push({ kind: "named", name: hit.filename, phrase: hit.phrase });
      }
    }
    if ((Number(chipCount) || 0) <= 0) {
      for (const pattern of UNNAMED_CLAIM_PATTERNS) {
        const re = new RegExp(pattern.source, pattern.flags);
        let m;
        while ((m = re.exec(cleaned)) !== null) {
          if (PromptAttachmentGuard._isNegatedMatch(cleaned, m.index)) continue;
          if (matchedSpans.some(([s, e]) => m.index >= s && m.index < e)) continue;
          claims.push({ kind: "unnamed", name: "", phrase: m[0].trim() });
          return claims;
        }
      }
    }
    return claims;
  }

  /** Evaluate prompt text against chips and registry for missing files. */
  static evaluatePrompt(rawText = "", { chipLabels = [], registryNames = [] } = {}) {
    const chips = Array.isArray(chipLabels)
      ? chipLabels.map((c) => String(c || "").trim()).filter(Boolean)
      : [];
    const reg = Array.isArray(registryNames)
      ? registryNames.map((r) => String(r || "").trim()).filter(Boolean)
      : [];
    const candidates = [...chips, ...reg];
    const claims = PromptAttachmentGuard.extractAttachmentClaims(rawText, chips.length);
    const missingClaims = [];
    const missingNames = [];

    for (const claim of claims) {
      if (claim.kind === "unnamed") {
        if (chips.length === 0) missingClaims.push(claim);
        continue;
      }
      const matched = candidates.some((cand) =>
        PromptAttachmentGuard.doesCandidateMatchClaim(claim.name, cand)
      );
      if (!matched) {
        missingClaims.push(claim);
        missingNames.push(claim.name);
      }
    }

    const hasUnnamedMissing = missingClaims.some((c) => c.kind === "unnamed");
    const shouldWarn = missingClaims.length > 0;
    return {
      ok: !shouldWarn,
      shouldWarn,
      claims,
      missingClaims,
      missingNames,
      hasUnnamedMissing,
      chipCount: chips.length,
      candidateCount: candidates.length,
    };
  }

  static _extractRegistryEntryNames(entry, out) {
    if (!entry) return;
    if (typeof entry === "string") {
      if (entry.trim()) out.push(entry.trim());
      return;
    }
    if (Array.isArray(entry)) {
      for (const sub of entry) PromptAttachmentGuard._extractRegistryEntryNames(sub, out);
      return;
    }
    if (typeof entry !== "object") return;
    for (const field of ["name", "uploadName", "upload_name", "rel_path", "relPath"]) {
      if (typeof entry[field] === "string" && entry[field].trim()) {
        out.push(entry[field].trim());
      }
    }
    const manifests = entry.manifestEntries || entry.manifest_files || [];
    if (Array.isArray(manifests)) {
      for (const mf of manifests) {
        const mRel = typeof mf === "string" ? mf : mf?.rel_path || mf?.name || "";
        if (mRel) out.push(String(mRel).trim());
      }
    }
    if (Array.isArray(entry.uploadEvents)) {
      for (const ev of entry.uploadEvents) {
        PromptAttachmentGuard._extractRegistryEntryNames(ev, out);
      }
    }
  }

  _collectComposerDomChips() {
    if (typeof this.getChipLabels === "function") {
      return Array.from(this.getChipLabels(this.doc) || []).map(String).filter(Boolean);
    }
    if (typeof this.doc?.querySelectorAll !== "function") return [];
    const nodes = Array.from(this.doc.querySelectorAll(CHIP_NODE_SEL));
    const labels = [];
    const seen = new Set();
    for (const node of nodes) {
      if (
        typeof node?.closest === "function" &&
        node.closest(
          "user-query, model-response, #wmc-gemx-root, [data-gemx-injected], [data-wmc-attach-guard]"
        )
      ) {
        continue;
      }
      const aria = String(node?.getAttribute?.("aria-label") || "").trim();
      const rmMatch = aria.match(/^remove(?:\s+file|\s+attachment)?\s+(.+)$/i);
      const raw =
        (rmMatch && rmMatch[1]) ||
        node?.getAttribute?.("data-file-name") ||
        node?.getAttribute?.("title") ||
        node?.textContent ||
        "";
      const clean = String(raw || "").replace(/\s+/g, " ").trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        labels.push(clean);
      }
    }
    return labels;
  }

  /** Collect live composer chip labels and scoped uploadedRegistry names. */
  collectAvailableAttachments() {
    const chipLabels = this._collectComposerDomChips();
    const regSource = this.getUploadedRegistry
      ? this.getUploadedRegistry()
      : this.uploadedRegistry;
    const rawRegNames = [];
    const activeScope = String(this.getPathScope?.() || "").trim();

    if (regSource instanceof Map) {
      for (const [key, val] of regSource.entries()) {
        if (
          typeof key === "string" &&
          key.startsWith("/") &&
          activeScope &&
          key !== activeScope &&
          !activeScope.startsWith(`${key.replace(/\/+$/, "")}/`)
        ) {
          continue;
        }
        PromptAttachmentGuard._extractRegistryEntryNames(val, rawRegNames);
      }
    } else if (regSource instanceof Set) {
      for (const val of regSource.values()) {
        PromptAttachmentGuard._extractRegistryEntryNames(val, rawRegNames);
      }
    } else if (regSource) {
      PromptAttachmentGuard._extractRegistryEntryNames(regSource, rawRegNames);
    }

    const registryNames = Array.from(new Set(rawRegNames.filter(Boolean)));
    return { chipLabels, registryNames };
  }

  _findComposerEditor(hintEl = null, requireEnclosing = false) {
    const el = typeof hintEl?.closest === "function" ? hintEl : hintEl?.parentElement || null;
    if (el && typeof el.closest === "function") {
      const enclosing = el.closest(COMPOSER_EDITOR_SEL);
      if (enclosing) return enclosing;
    }
    if (requireEnclosing || typeof this.doc?.querySelector !== "function") return null;
    return this.doc.querySelector(COMPOSER_EDITOR_SEL);
  }

  _findSendButton() {
    if (typeof this.doc?.querySelectorAll === "function") {
      for (const btn of this.doc.querySelectorAll(SEND_BUTTON_SEL)) {
        const aria = String(btn?.getAttribute?.("aria-label") || "");
        if (/stop/i.test(aria)) continue;
        if (typeof btn?.closest === "function" && btn.closest("#wmc-gemx-root, [data-wmc-attach-guard]")) {
          continue;
        }
        return btn;
      }
    }
    return typeof this.doc?.querySelector === "function"
      ? this.doc.querySelector(SEND_BUTTON_SEL)
      : null;
  }

  /** Inspect current composer text and attachments and return verdict. */
  inspectCurrentComposer(editorEl = null) {
    const resolvedEditor = editorEl || this._findComposerEditor(this.doc?.activeElement);
    const raw = resolvedEditor
      ? typeof resolvedEditor.innerText === "string"
        ? resolvedEditor.innerText
        : resolvedEditor.textContent || ""
      : "";
    const promptText = String(raw || "").replace(/[\u200b\u00a0]/g, " ").trim();
    const { chipLabels, registryNames } = this.collectAvailableAttachments();
    const verdict = PromptAttachmentGuard.evaluatePrompt(promptText, {
      chipLabels,
      registryNames,
    });
    return {
      ...verdict,
      promptText,
      chipLabels,
      registryNames,
      editorEl: resolvedEditor || null,
    };
  }

  _isBypassedEvent(evt) {
    if (!this.enabled || this._bypassOnce) return true;
    if (evt && evt.isTrusted === false) return true;
    if (this.win?.__WMC_GEMX_REPLAYING_SEND__) return true;
    if (this.doc?.documentElement?.getAttribute?.("data-wmc-gemx-replaying-send") === "1") {
      return true;
    }
    if (typeof this.shouldBypass === "function" && this.shouldBypass(evt)) {
      return true;
    }
    return false;
  }

  _renderConfirmationModal(verdict) {
    if (!this.doc || typeof this.doc.createElement !== "function" || !this.doc.body) {
      return null;
    }
    if (this._modalBackdrop) this._modalBackdrop.remove?.();

    const backdrop = this.doc.createElement("div");
    backdrop.id = PromptAttachmentGuard.MODAL_ID;
    backdrop.setAttribute("data-gemx-injected", "1");
    backdrop.setAttribute("data-wmc-attach-guard", "1");
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.style.cssText =
      "position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;" +
      "justify-content:center;background:rgba(2,6,23,0.72);backdrop-filter:blur(4px);" +
      "font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;";

    const card = this.doc.createElement("div");
    card.style.cssText =
      "width:min(460px,calc(100vw - 32px));padding:18px 20px;border-radius:12px;" +
      "background:#0f172a;border:1px solid rgba(248,113,113,0.65);color:#f8fafc;" +
      "box-shadow:0 20px 44px rgba(0,0,0,0.55);display:flex;flex-direction:column;gap:12px;";

    const title = this.doc.createElement("div");
    title.style.cssText = "font-size:14px;font-weight:700;color:#fca5a5;";
    title.textContent = "Missing Attachment Detected";

    const detail = this.doc.createElement("div");
    detail.style.cssText = "font-size:12.5px;line-height:1.45;color:#e2e8f0;";
    if (verdict.missingNames.length > 0) {
      detail.textContent =
        `Your prompt references unattached file(s): ${verdict.missingNames.join(", ")}. ` +
        "Attach the missing file(s) before sending, or force submit anyway.";
    } else {
      detail.textContent =
        "Your prompt mentions an attachment, but 0 attachment chips are staged in the composer.";
    }

    const actions = this.doc.createElement("div");
    actions.style.cssText = "display:flex;justify-content:flex-end;gap:8px;margin-top:4px;";

    const cancelBtn = this.doc.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.setAttribute("data-guard-action", "cancel");
    cancelBtn.textContent = PromptAttachmentGuard.LABEL_CANCEL;
    cancelBtn.title = "Close dialog and attach missing files (Escape)";
    cancelBtn.style.cssText =
      "padding:6px 12px;border-radius:7px;border:1px solid #38bdf8;" +
      "background:#0284c7;color:#fff;font-size:12px;font-weight:600;cursor:pointer;";
    cancelBtn.addEventListener("click", (ev) => {
      ev?.stopPropagation?.();
      this.dismissModal(true);
      this.onCancel?.(verdict);
    });

    const forceBtn = this.doc.createElement("button");
    forceBtn.type = "button";
    forceBtn.setAttribute("data-guard-action", "force-submit");
    forceBtn.textContent = PromptAttachmentGuard.LABEL_FORCE_SUBMIT;
    forceBtn.title = "Submit prompt without attaching files (Enter)";
    forceBtn.style.cssText =
      "padding:6px 12px;border-radius:7px;border:1px solid #ef4444;" +
      "background:#991b1b;color:#fff;font-size:12px;font-weight:600;cursor:pointer;";
    forceBtn.addEventListener("click", (ev) => {
      ev?.stopPropagation?.();
      void this.forceSubmitPending();
    });

    actions.appendChild(cancelBtn);
    actions.appendChild(forceBtn);
    card.appendChild(title);
    card.appendChild(detail);
    card.appendChild(actions);
    backdrop.appendChild(card);
    backdrop.addEventListener("click", (ev) => {
      if (ev?.target === backdrop) {
        this.dismissModal(true);
        this.onCancel?.(verdict);
      }
    });

    this.doc.body.appendChild(backdrop);
    this._modalBackdrop = backdrop;
    forceBtn.focus?.();
    return backdrop;
  }

  _handleCaptureKeydown(evt) {
    if (!evt) return;
    if (this._seenEvents && typeof evt === "object") {
      if (this._seenEvents.has(evt)) return;
      this._seenEvents.add(evt);
    }

    if (this._modalBackdrop) {
      if (evt.key === "Escape") {
        evt.preventDefault?.();
        evt.stopPropagation?.();
        evt.stopImmediatePropagation?.();
        const v = this._pendingAction?.verdict || null;
        this.dismissModal(true);
        this.onCancel?.(v);
        return;
      }
      if (evt.key === "Enter" && !evt.shiftKey && !evt.altKey && !evt.isComposing) {
        evt.preventDefault?.();
        evt.stopPropagation?.();
        evt.stopImmediatePropagation?.();
        const activeAct = this.doc?.activeElement?.getAttribute?.("data-guard-action");
        if (activeAct === "cancel") {
          const v = this._pendingAction?.verdict || null;
          this.dismissModal(true);
          this.onCancel?.(v);
        } else {
          void this.forceSubmitPending();
        }
        return;
      }
      return;
    }

    if (this._isBypassedEvent(evt)) return;
    const isPlainEnter =
      evt.key === "Enter" && !evt.shiftKey && !evt.altKey && !evt.ctrlKey && !evt.metaKey && !evt.isComposing;
    const isModEnter =
      evt.key === "Enter" && (evt.metaKey || evt.ctrlKey) && !evt.shiftKey && !evt.altKey && !evt.isComposing;
    if (!isPlainEnter && !isModEnter) return;

    const rawTarget = evt.target || this.doc?.activeElement || null;
    const targetNode = typeof rawTarget?.closest === "function" ? rawTarget : rawTarget?.parentElement || null;
    if (targetNode?.closest?.("#wmc-gemx-root, [data-gemx-injected], [data-wmc-attach-guard]")) return;
    const editorEl = this._findComposerEditor(targetNode, true);
    if (!editorEl) return;

    const verdict = this.inspectCurrentComposer(editorEl);
    if (!verdict.shouldWarn) return;

    evt.preventDefault?.();
    evt.stopPropagation?.();
    evt.stopImmediatePropagation?.();
    this._pendingAction = {
      kind: "enter",
      editorEl,
      sendBtnEl: this._findSendButton(),
      verdict,
    };
    this._renderConfirmationModal(verdict);
  }

  _handleCaptureClick(evt) {
    if (!evt || this._modalBackdrop) return;
    if (this._seenEvents && typeof evt === "object") {
      if (this._seenEvents.has(evt)) return;
      this._seenEvents.add(evt);
    }
    if (this._isBypassedEvent(evt)) return;
    const rawTarget = evt.target;
    const target = typeof rawTarget?.closest === "function" ? rawTarget : rawTarget?.parentElement || null;
    if (typeof target?.closest !== "function") return;
    if (target.closest("#wmc-gemx-root, [data-gemx-injected], [data-wmc-attach-guard]")) {
      return;
    }
    const sendBtn = target.closest(SEND_BUTTON_SEL);
    if (!sendBtn || /stop/i.test(String(sendBtn.getAttribute?.("aria-label") || ""))) return;

    const verdict = this.inspectCurrentComposer(null);
    if (!verdict.shouldWarn) return;

    evt.preventDefault?.();
    evt.stopPropagation?.();
    evt.stopImmediatePropagation?.();
    this._pendingAction = {
      kind: "click",
      editorEl: verdict.editorEl,
      sendBtnEl: sendBtn,
      verdict,
    };
    this._renderConfirmationModal(verdict);
  }

  /** Close the confirmation modal and return focus to the composer. */
  dismissModal(focusEditor = true) {
    const editorEl = this._pendingAction?.editorEl || null;
    if (this._modalBackdrop) {
      this._modalBackdrop.remove?.();
      this._modalBackdrop = null;
    }
    this._pendingAction = null;
    if (focusEditor) {
      (editorEl || this._findComposerEditor(null))?.focus?.();
    }
  }

  /** Close the modal and submit the pending prompt with guard bypassed. */
  async forceSubmitPending() {
    const pending = this._pendingAction;
    this.dismissModal(false);
    if (!pending) return { ok: false, submitted: false };

    this._bypassOnce = true;
    try {
      if (typeof this.onForceSubmit === "function") {
        await this.onForceSubmit(pending);
        return { ok: true, submitted: true };
      }
      const btn = pending.sendBtnEl || this._findSendButton();
      if (btn && typeof btn.click === "function") {
        btn.click();
        return { ok: true, submitted: true };
      }
      return { ok: false, submitted: false };
    } finally {
      this._bypassOnce = false;
    }
  }

  /** Attach capture-phase keydown and click listeners idempotently. */
  install() {
    if (this._installed) return this;
    if (typeof this.win?.addEventListener === "function") {
      this.win.addEventListener("keydown", this._onKeydown, true);
      this.win.addEventListener("click", this._onClick, true);
    }
    if (typeof this.doc?.addEventListener === "function" && this.doc !== this.win) {
      this.doc.addEventListener("keydown", this._onKeydown, true);
      this.doc.addEventListener("click", this._onClick, true);
    }
    this._installed = true;
    return this;
  }

  /** Remove capture-phase listeners and close any open modal cleanly. */
  uninstall() {
    if (this._installed) {
      this.win?.removeEventListener?.("keydown", this._onKeydown, true);
      this.win?.removeEventListener?.("click", this._onClick, true);
      if (this.doc !== this.win) {
        this.doc?.removeEventListener?.("keydown", this._onKeydown, true);
        this.doc?.removeEventListener?.("click", this._onClick, true);
      }
      this._installed = false;
    }
    this.dismissModal(false);
  }
}
