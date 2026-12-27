/** Sanitized <= 8 KB UI anomaly DOM skeleton serializer with strict chat and draft redaction. */

const _installMainWorldUiAnomalySerializer = function installMainWorldUiAnomalySerializer() {
  const MAX_SNAPSHOT_BYTES = 8192;
  const MAX_LABEL_CHARS = 80;
  const EMAIL_REDACT_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi;
  const CHAT_SKIP_TAGS = new Set([
    "USER-QUERY", "MODEL-RESPONSE", "MESSAGE-CONTENT", "MODEL-THOUGHTS",
    "CODE-BLOCK", "EXECUTABLE-CODE", "CODE-EXECUTION", "CODE-EXECUTION-RESULT",
    "TOOL-CODE", "PRE", "CODE", "SCRIPT", "STYLE", "SVG", "PATH", "NOSCRIPT",
  ]);
  const ICON_TAGS = new Set(["MAT-ICON", "GEM-ICON", "SVG", "SCRIPT", "STYLE"]);
  const COMPOSER_REDACT_TAGS = new Set(["RICH-TEXTAREA", "TEXTAREA"]);
  const ATTACHMENT_REDACT_TAGS = new Set(["UPLOADER-FILE-PREVIEW", "FILE-PREVIEW", "ATTACHMENT-CHIP"]);
  const PICKER_TAG_SET = new Set([
    "BARD-MODE-SWITCHER", "MODEL-PICKER", "MODEL-SWITCHER", "LUMINOUS-MODE-SWITCHER",
    "CHAT-APP-SIDE-NAV-MENU-BUTTON", "GEM-MENU", "GEM-MENU-ITEM", "PERIODIC-TABLE-EASTER-EGG",
    "MAT-BOTTOM-SHEET-CONTAINER", "SIMPLE-SNACK-BAR", "DIALOG",
  ]);
  const PICKER_ANCESTOR_TAGS = new Set([
    "BARD-MODE-SWITCHER", "MODEL-PICKER", "MODEL-SWITCHER", "LUMINOUS-MODE-SWITCHER",
    "GEM-MENU", "GEM-MENU-ITEM", "PERIODIC-TABLE-EASTER-EGG",
    "MAT-BOTTOM-SHEET-CONTAINER", "SIMPLE-SNACK-BAR", "DIALOG",
  ]);
  const OVERLAY_ROLE_SET = new Set([
    "menu", "menuitem", "menuitemradio", "listbox", "option",
    "radiogroup", "radio", "tablist", "tab", "dialog", "alertdialog", "alert",
  ]);
  const PICKER_CLASS_RE =
    /^(?:mode-picker-in-header|sparkle-in-header|with-pill-ui|picker-primary-text|picker-secondary-text|cdk-overlay-container|cdk-overlay-pane|cdk-overlay-popover|ptable-modal|ptable-header|ptable-inspector|inspector-actions|mat-bottom-sheet-container)$/;
  const PICKER_ANCESTOR_CLASS_RE =
    /^(?:mode-picker-in-header|cdk-overlay-container|cdk-overlay-pane|cdk-overlay-popover|ptable-modal|ptable-header|ptable-inspector|inspector-actions|mat-bottom-sheet-container)$/;
  const PICKER_HINT_RE =
    /(?:bard-mode|(?:mode|model)[-_ ]?(?:picker|switcher|menu|selector|option)|gem-mode-menu|thinking[-_ ]?(?:level|effort|pill)|reasoning[-_ ]?effort)/i;
  const SIDEBAR_TOGGLE_RE = /\b(?:close|open)\s+sidebar\b/i;
  const SEND_STOP_RE = /\b(?:send(?:\s+message)?|stop(?:\s+response|\s+generating)?)\b/i;
  const SIDEBAR_CONTAINER_TAGS = new Set([
    "BARD-SIDENAV", "SIDE-NAVIGATION-V2", "MAT-SIDENAV", "GEM-NAV-LIST-ITEM", "GEM-POPOVER", "NAV", "ASIDE",
  ]);
  const SIDEBAR_CLASS_RE =
    /^(?:gem-nav-list-item|overflow-nav-item|overflow-container|expandable-section-header|expandable-section-content|conversations-container|sidenav-with-history-container|new-badge)$/;
  const CANDIDATE_SELECTORS = [
    "header", "a[aria-label]", "chat-app-side-nav-menu-button", ".with-pill-ui",
    ".mode-picker-in-header", "bard-mode-switcher", "bard-mode-switcher button",
    "model-picker", "model-switcher", "luminous-mode-switcher", "gem-button",
    ".picker-primary-text", ".picker-secondary-text",
    "periodic-table-easter-egg", ".cdk-overlay-container", ".cdk-overlay-pane",
    ".cdk-overlay-popover", ".ptable-modal", ".ptable-header button",
    ".ptable-inspector", ".inspector-actions button", "gem-menu", "gem-menu-item",
    "dialog[open]", '[role="dialog"]', '[role="menu"]', '[role="menuitemradio"]',
    '[role="menuitem"]', '[role="listbox"]', '[role="option"]', '[role="radiogroup"]',
    '[role="radio"]', '[role="tablist"]', '[role="tab"]', '[role="alert"]',
    "mat-bottom-sheet-container", "simple-snack-bar", "input-container",
    "input-container button", ".input-area", ".input-area button",
    "rich-textarea", "div.ql-editor", "button.send-button",
    "button[aria-label]", "[data-test-id]",
  ].join(", ");

  const utf8ByteLen = (str) => {
    const s = String(str || "");
    if (typeof TextEncoder === "function") return new TextEncoder().encode(s).byteLength;
    let b = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c <= 0x7f) b += 1; else if (c <= 0x7ff) b += 2; else if (c >= 0xd800 && c <= 0xdbff) { b += 4; i++; } else b += 3;
    }
    return b;
  };
  const sanitizeShortText = (raw, maxLen = MAX_LABEL_CHARS) => {
    const cap = Number(maxLen) > 0 ? Number(maxLen) : MAX_LABEL_CHARS;
    const s = String(raw || "").replace(/[\u200b\u00a0\r\n\t]+/g, " ").replace(/\s+/g, " ").replace(EMAIL_REDACT_RE, "[redacted-email]").trim();
    return !s ? "" : s.length > cap ? s.slice(0, cap) : s;
  };
  const getClassTokens = (el) => {
    const raw = el && typeof el.getAttribute === "function" ? String(el.getAttribute("class") || "") : typeof el?.className === "string" ? el.className : "";
    return raw.split(/\s+/).filter(Boolean);
  };
  const queryAllSafe = (root, sel) => {
    if (!root || typeof root.querySelectorAll !== "function") return [];
    try { return Array.from(root.querySelectorAll(sel)); } catch (_) { return []; }
  };
  const isDocRoot = (n) => Boolean(n && typeof n === "object" && (n.nodeType === 9 || String(n.tagName || "").toUpperCase() === "DOCUMENT" || (n.documentElement && n !== n.documentElement)));
  const isZeroRectWrapper = (el) => {
    const tag = String(el?.tagName || "").toUpperCase();
    if (el?.displayContents || (tag.includes("-") && !CHAT_SKIP_TAGS.has(tag) && !ICON_TAGS.has(tag))) return true;
    return getClassTokens(el).some((c) => c === "side-nav-menu-button" || c === "with-pill-ui" || c === "mode-picker-in-header");
  };
  const isElementVisible = (el) => {
    if (!el || typeof el !== "object") return false;
    for (let cur = el; cur && typeof cur === "object" && !isDocRoot(cur); cur = cur.parentElement || cur.parent || null) {
      if (cur.visible === false || cur.hidden === true || cur.getAttribute?.("aria-hidden") === "true" || cur.hasAttribute?.("hidden")) return false;
    }
    if (typeof el.getBoundingClientRect !== "function") return true;
    const r = el.getBoundingClientRect();
    if (r && (r.width > 0 || r.height > 0)) return true;
    return Boolean(isZeroRectWrapper(el) && Array.from(el.children || []).some(isElementVisible));
  };
  const isElementDisabled = (el) => Boolean(el && typeof el === "object" && (el.disabled === true || String(el.getAttribute?.("aria-disabled") || "").toLowerCase() === "true" || el.hasAttribute?.("disabled") || getClassTokens(el).some((c) => c === "disabled" || c === "mat-mdc-button-disabled")));
  const isElementSelected = (el) => Boolean(el && typeof el === "object" && (el.checked === true || el.selected === true || ["aria-checked", "aria-selected", "aria-pressed"].some((a) => String(el.getAttribute?.(a) || "").toLowerCase() === "true") || getClassTokens(el).some((c) => c === "selected" || c === "is-selected" || c === "mat-button-toggle-checked" || c === "mdc-segmented-button--selected" || c === "active")));
  const isInsideChatOrInjected = (el) => {
    for (let cur = el; cur && typeof cur === "object"; cur = cur.parentElement || cur.parent || null) {
      if (CHAT_SKIP_TAGS.has(String(cur.tagName || "").toUpperCase()) || cur.getAttribute?.("id") === "wmc-gemx-root" || (cur.getAttribute && cur.getAttribute("data-gemx-injected") !== null) || getClassTokens(cur).some((c) => c === "markdown" || c === "thoughts-container")) return true;
    }
    return false;
  };
  const isComposerNode = (el) => Boolean(el && typeof el === "object" && (COMPOSER_REDACT_TAGS.has(String(el.tagName || "").toUpperCase()) || getClassTokens(el).some((c) => c === "ql-editor" || c === "ql-container") || String(el.getAttribute?.("contenteditable") || "").toLowerCase() === "true" || String(el.getAttribute?.("role") || "").toLowerCase() === "textbox"));
  const isAttachmentNode = (el) => {
    for (let cur = el; cur && typeof cur === "object"; cur = cur.parentElement || cur.parent || null) {
      const tag = String(cur.tagName || "").toUpperCase(), dt = String(cur.getAttribute?.("data-test-id") || "").toLowerCase();
      if (ATTACHMENT_REDACT_TAGS.has(tag) || (tag === "INPUT" && String(cur.getAttribute?.("type") || "").toLowerCase() === "file") || dt.includes("attachment") || dt.includes("file-preview") || dt.includes("upload-preview") || getClassTokens(cur).some((c) => /file-preview|attachment-chip|upload-chip|uploader-file/i.test(c))) return true;
    }
    return false;
  };
  const extractSafeElementText = (el) => {
    if (!el || typeof el !== "object" || isInsideChatOrInjected(el) || isComposerNode(el) || isAttachmentNode(el)) return "";
    const raw = String(el.getAttribute?.("aria-label") || "") || (typeof el.textContent === "string" ? el.textContent : typeof el.innerText === "string" ? el.innerText : "");
    return String(raw || "").replace(/[\u200b\u00a0\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  };

  function classifyNodePriority(el) {
    if (!el || typeof el !== "object") return 3;
    const tag = String(el.tagName || "").toUpperCase(), cls = getClassTokens(el);
    const role = String(el.getAttribute?.("role") || "").toLowerCase();
    const aria = String(el.getAttribute?.("aria-label") || ""), dt = String(el.getAttribute?.("data-test-id") || "");
    if (
      PICKER_TAG_SET.has(tag) || OVERLAY_ROLE_SET.has(role) ||
      (cls.includes("pt-tile") && isElementSelected(el)) ||
      Boolean(el.getAttribute?.("data-mode-id") || el.getAttribute?.("data-orb")) ||
      cls.some((c) => PICKER_CLASS_RE.test(c)) || PICKER_HINT_RE.test(dt + " " + aria)
    ) {
      return 0;
    }
    for (let cur = el.parentElement || el.parent || null; cur && typeof cur === "object" && !isDocRoot(cur); cur = cur.parentElement || cur.parent || null) {
      const cTag = String(cur.tagName || "").toUpperCase(), cCls = getClassTokens(cur);
      const cDt = String(cur.getAttribute?.("data-test-id") || "");
      if (PICKER_ANCESTOR_TAGS.has(cTag) || cCls.some((c) => PICKER_ANCESTOR_CLASS_RE.test(c)) || PICKER_HINT_RE.test(cDt)) return 0;
    }
    if (
      isComposerNode(el) || tag === "INPUT-CONTAINER" ||
      cls.includes("input-area") || cls.includes("input-area-container") || cls.includes("send-button") ||
      SIDEBAR_TOGGLE_RE.test(aria + " " + dt) || (tag === "BUTTON" && SEND_STOP_RE.test(aria + " " + dt))
    ) {
      return 1;
    }
    for (let cur = el.parentElement || el.parent || null; cur && typeof cur === "object" && !isDocRoot(cur); cur = cur.parentElement || cur.parent || null) {
      const cTag = String(cur.tagName || "").toUpperCase(), cCls = getClassTokens(cur);
      if (cTag === "INPUT-CONTAINER" || cTag === "RICH-TEXTAREA" || cCls.includes("input-area") || cCls.includes("input-area-container")) return 1;
    }
    if (
      SIDEBAR_CONTAINER_TAGS.has(tag) || cls.some((c) => SIDEBAR_CLASS_RE.test(c)) ||
      /(?:side-nav-entry-button|overflow-popover-menu|loading-content-spinner)/i.test(dt)
    ) {
      return 3;
    }
    for (let cur = el.parentElement || el.parent || null; cur && typeof cur === "object" && !isDocRoot(cur); cur = cur.parentElement || cur.parent || null) {
      const cTag = String(cur.tagName || "").toUpperCase(), cCls = getClassTokens(cur);
      if (SIDEBAR_CONTAINER_TAGS.has(cTag) || cCls.some((c) => SIDEBAR_CLASS_RE.test(c))) return 3;
    }
    return 2;
  }

  function buildNodeRecord(el) {
    const composerFlag = isComposerNode(el), aria = {};
    if (!composerFlag && el.attributes && typeof el.attributes.length === "number") {
      for (let i = 0; i < el.attributes.length; i++) {
        const a = el.attributes[i];
        if (a && typeof a.name === "string" && a.name.startsWith("aria-")) aria[a.name] = sanitizeShortText(a.value || "", MAX_LABEL_CHARS);
      }
    } else if (!composerFlag && el.attrs && typeof el.attrs === "object") {
      for (const k of Object.keys(el.attrs)) if (k.startsWith("aria-")) aria[k] = sanitizeShortText(el.attrs[k] || "", MAX_LABEL_CHARS);
    }
    const r = typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
    const rect = r ? { x: Math.round(Number(r.left) || 0), y: Math.round(Number(r.top) || 0), w: Math.round(Number(r.height ? r.width : 0) || 0), h: Math.round(Number(r.height) || 0) } : { x: 0, y: 0, w: 0, h: 0 };
    const role = sanitizeShortText(el.getAttribute?.("role") || "", 32);
    const dataTestId = sanitizeShortText(el.getAttribute?.("data-test-id") || el.getAttribute?.("data-mode-id") || el.getAttribute?.("data-orb") || "", 60);
    const classes = getClassTokens(el).slice(0, 6).map((c) => sanitizeShortText(c, 40)).filter(Boolean);
    const label = composerFlag ? "" : sanitizeShortText(extractSafeElementText(el), MAX_LABEL_CHARS);
    const rec = { tag: String(el.tagName || "UNKNOWN").toLowerCase(), visible: isElementVisible(el), disabled: isElementDisabled(el), rect };
    if (role) rec.role = role;
    if (dataTestId) rec.dataTestId = dataTestId;
    if (classes.length > 0) rec.classes = classes;
    if (Object.keys(aria).length > 0) rec.aria = aria;
    if (composerFlag) rec.redactedComposer = true; else if (label) rec.label = label;
    return rec;
  }

  function serializeUiAnomalySnapshot(doc, opts) {
    const options = opts && typeof opts === "object" ? opts : {};
    const maxBytes = Math.min(MAX_SNAPSHOT_BYTES, Math.max(512, Number(options.maxBytes) || MAX_SNAPSHOT_BYTES));
    const maxNodes = Math.max(8, Math.min(90, Number(options.maxNodes) || 64));
    const snapshot = {
      schemaVersion: 1, capturedAt: new Date().toISOString(),
      reason: sanitizeShortText(options.reason || "manual_or_anomaly", 60),
      pageState: sanitizeShortText(options.pageState || "UNKNOWN", 32),
      turnCounts: { user: doc ? queryAllSafe(doc, "user-query").length : 0, model: doc ? queryAllSafe(doc, "model-response").length : 0 },
      truncated: false, nodes: [],
    };
    if (!doc) return snapshot;
    const seen = new Set(), ranked = [];
    for (const el of queryAllSafe(doc, CANDIDATE_SELECTORS)) {
      if (!el || seen.has(el) || isInsideChatOrInjected(el) || isAttachmentNode(el) || (getClassTokens(el).includes("pt-tile") && !isElementSelected(el))) continue;
      seen.add(el);
      ranked.push({ el, prio: classifyNodePriority(el), idx: ranked.length });
    }
    ranked.sort((a, b) => (a.prio - b.prio) || (a.idx - b.idx));
    if (ranked.length > maxNodes) snapshot.truncated = true;
    for (let i = 0; i < ranked.length && snapshot.nodes.length < maxNodes; i++) {
      snapshot.nodes.push(buildNodeRecord(ranked[i].el));
    }
    while (snapshot.nodes.length > 0 && utf8ByteLen(JSON.stringify(snapshot)) > maxBytes) { snapshot.nodes.pop(); snapshot.truncated = true; }
    return snapshot;
  }

  const exported = {
    MAX_SNAPSHOT_BYTES, MAX_LABEL_CHARS, utf8ByteLen, sanitizeShortText, getClassTokens, queryAllSafe,
    isElementVisible, isElementDisabled, isElementSelected, isInsideChatOrInjected, isComposerNode,
    isAttachmentNode, extractSafeElementText, classifyNodePriority, serializeUiAnomalySnapshot,
  };
  if (typeof window !== "undefined" && window) {
    window.__WMC_GEMINI_PICKER_IDENTITY__ = Object.assign(window.__WMC_GEMINI_PICKER_IDENTITY__ || {}, exported);
    const rt = window.__WMC_GEMINI_RUNTIME__;
    if (rt && typeof rt === "object") {
      rt.serializeUiAnomalySnapshot = (opts) =>
        serializeUiAnomalySnapshot(typeof document !== "undefined" ? document : null, Object.assign({ pageState: typeof rt.getPageState === "function" ? rt.getPageState() : "IDLE" }, opts || {}));
    }
  }
  return exported;
};

const _SERIALIZER_KERNEL = _installMainWorldUiAnomalySerializer();

/** Serializes sanitized <= 8 KB UI anomaly DOM skeletons with zero chat or composer leakage. */
export class GeminiUiAnomalySerializer {
  static MAX_SNAPSHOT_BYTES = _SERIALIZER_KERNEL.MAX_SNAPSHOT_BYTES;
  static MAX_LABEL_CHARS = _SERIALIZER_KERNEL.MAX_LABEL_CHARS;

  /** Classifies a candidate DOM element into priority bucket 0..3 for snapshot retention. */
  static classifyNodePriority(el = null) {
    return _SERIALIZER_KERNEL.classifyNodePriority(el);
  }

  /** Serializes a sanitized <= 8 KB DOM skeleton with zero chat prose, composer, or attachment text. */
  static serializeUiAnomalySnapshot(doc = globalThis.document, opts = {}) {
    return _SERIALIZER_KERNEL.serializeUiAnomalySnapshot(doc, opts);
  }

  /** Sanitizes short UI control text, collapsing whitespace and redacting any email literals. */
  static sanitizeShortText(raw = "", maxLen = GeminiUiAnomalySerializer.MAX_LABEL_CHARS) {
    return _SERIALIZER_KERNEL.sanitizeShortText(raw, maxLen);
  }

  /** Computes exact UTF-8 byte length of a string with pure-JS surrogate fallback. */
  static utf8ByteLength(str = "") {
    return _SERIALIZER_KERNEL.utf8ByteLen(str);
  }

  /** Returns the self-contained MAIN-world bootstrap function with zero ES6 module closures. */
  static getMainWorldBootstrap() {
    return _installMainWorldUiAnomalySerializer;
  }

  /** Installs the UI anomaly serializer onto window and runtime in the current context. */
  static installInCurrentContext() {
    return _installMainWorldUiAnomalySerializer();
  }
}

/** Serializes a sanitized <= 8 KB DOM skeleton with zero chat prose, composer, or attachment text. */
export function serializeUiAnomalySnapshot(doc = globalThis.document, opts = {}) {
  return GeminiUiAnomalySerializer.serializeUiAnomalySnapshot(doc, opts);
}
