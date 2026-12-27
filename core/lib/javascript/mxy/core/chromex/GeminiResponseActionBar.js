/** Reusable response action-bar helpers for raw Markdown extraction, >= 4-tick fencing, and clipboard copy. */

const BACKTICK = String.fromCharCode(96);
const NON_OUTPUT_SEL = [
  "model-thoughts", ".thoughts-container", ".thoughts-header",
  "[data-test-id*='thought' i]", "message-actions", ".code-block-decoration",
  ".code-block-header", "[data-gemx-injected]", "button", "script", "style",
].join(", ");

/** Extracts clean turn Markdown, wraps collision-safe >= 4-tick fences, and builds Copy action descriptors. */
export class GeminiResponseActionBar {
  static ACTION_IDS = Object.freeze({
    COPY_RAW_MD: "copy_raw_md",
    COPY_FENCE_4: "copy_fence_4",
  });

  static LABELS = Object.freeze({
    COPY_RAW_MD: "Copy Raw MD",
    COPY_FENCE_4: "Copy 4-Tick Fence",
  });

  /** Returns the length of the longest contiguous backtick run inside text. */
  static findMaxBacktickRun(text = "") {
    const src = String(text ?? "");
    let maxRun = 0;
    let curRun = 0;
    for (let i = 0; i < src.length; i++) {
      if (src.charCodeAt(i) === 96) {
        curRun += 1;
        if (curRun > maxRun) maxRun = curRun;
      } else {
        curRun = 0;
      }
    }
    return maxRun;
  }

  /** Wraps rawMarkdown in a collision-safe >= minTicks (default 4) backtick fence. */
  static wrapMarkdownFence(rawMarkdown = "", opts = {}) {
    const norm = String(rawMarkdown ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    const minTicks = Math.max(4, Math.trunc(Number(opts.minTicks) || 4));
    const lang = opts.lang !== undefined ? String(opts.lang).trim() : "markdown";
    const maxRun = GeminiResponseActionBar.findMaxBacktickRun(norm);
    const fence = BACKTICK.repeat(Math.max(minTicks, maxRun + 1));
    const openLine = lang ? fence + lang : fence;
    if (!norm) return openLine + "\n" + fence;
    return openLine + "\n" + norm + "\n" + fence;
  }

  static _extractFromDomElement(turnEl, opts = {}) {
    if (!turnEl) return "";
    const rt = opts.runtime || null;
    if (typeof rt?.serializeProseTurnWithInlineFences === "function") {
      const ser = String(rt.serializeProseTurnWithInlineFences(turnEl) || "").trim();
      if (ser) return ser;
    }
    const root = turnEl.querySelector?.(".model-response-text, .markdown, message-content") || turnEl;
    const clone = typeof root.cloneNode === "function" ? root.cloneNode(true) : root;
    const doc = opts.doc || turnEl.ownerDocument || globalThis.document || null;
    if (clone !== root && typeof clone.querySelectorAll === "function") {
      for (const el of Array.from(clone.querySelectorAll(NON_OUTPUT_SEL))) {
        el?.remove?.();
      }
      const rawBlocks = Array.from(clone.querySelectorAll("code-block, pre"));
      const topBlocks = rawBlocks.filter((el) => !rawBlocks.some((o) => o !== el && o.contains?.(el)));
      for (const blk of topBlocks) {
        const codeTxt = String(blk.textContent || "").replace(/\r\n/g, "\n").trim();
        if (!codeTxt) {
          blk.remove?.();
          continue;
        }
        const ticks = BACKTICK.repeat(Math.max(3, GeminiResponseActionBar.findMaxBacktickRun(codeTxt) + 1));
        const fenced = "\n\n" + ticks + "\n" + codeTxt + "\n" + ticks + "\n\n";
        if (typeof doc?.createTextNode === "function" && typeof blk.replaceWith === "function") {
          blk.replaceWith(doc.createTextNode(fenced));
        } else if ("textContent" in blk) {
          blk.textContent = fenced;
        }
      }
    }
    return String(clone.textContent || "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  /** Extracts normalized raw Markdown from a string, turn record, or response DOM node. */
  static extractRawMarkdown(turnOrText = "", opts = {}) {
    if (typeof turnOrText === "string") {
      return turnOrText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    }
    if (!turnOrText || typeof turnOrText !== "object") return "";
    if (typeof turnOrText.querySelectorAll === "function" || typeof turnOrText.cloneNode === "function") {
      return GeminiResponseActionBar._extractFromDomElement(turnOrText, opts);
    }
    for (const key of ["rawMarkdown", "markdown", "cleanText", "rawVisibleText"]) {
      if (typeof turnOrText[key] === "string" && turnOrText[key].trim()) {
        return turnOrText[key].replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
      }
    }
    if (turnOrText.responseEl) {
      return GeminiResponseActionBar._extractFromDomElement(turnOrText.responseEl, opts);
    }
    return "";
  }

  /** Builds the clipboard payload for either Copy Raw MD or Copy 4-Tick Fence. */
  static buildCopyPayload(turnOrText = "", actionId = GeminiResponseActionBar.ACTION_IDS.COPY_RAW_MD, opts = {}) {
    const cleanId = String(actionId || GeminiResponseActionBar.ACTION_IDS.COPY_RAW_MD).trim();
    const rawMd = GeminiResponseActionBar.extractRawMarkdown(turnOrText, opts);
    const text =
      cleanId === GeminiResponseActionBar.ACTION_IDS.COPY_FENCE_4
        ? GeminiResponseActionBar.wrapMarkdownFence(rawMd, opts)
        : rawMd;
    const byteLength =
      typeof TextEncoder === "function"
        ? new TextEncoder().encode(text).byteLength
        : Buffer.byteLength(text, "utf8");
    return { actionId: cleanId, text, byteLength, empty: rawMd.length === 0 };
  }

  /** Copies text to the clipboard via navigator.clipboard with textarea execCommand fallback. */
  static async copyTextToClipboard(text = "", opts = {}) {
    const str = String(text ?? "");
    const nav = opts.nav !== undefined ? opts.nav : globalThis.navigator;
    if (nav?.clipboard && typeof nav.clipboard.writeText === "function") {
      try {
        await nav.clipboard.writeText(str);
        return { ok: true, method: "clipboard", chars: str.length };
      } catch (_) {}
    }
    const doc = opts.doc !== undefined ? opts.doc : globalThis.document;
    if (doc && typeof doc.createElement === "function" && typeof doc.execCommand === "function") {
      let ta = null;
      try {
        ta = doc.createElement("textarea");
        ta.value = str;
        if (ta.style) ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
        doc.body?.appendChild?.(ta);
        ta.focus?.();
        ta.select?.();
        const copied = Boolean(doc.execCommand("copy"));
        if (copied) return { ok: true, method: "execCommand", chars: str.length };
      } catch (err) {
        return { ok: false, method: "none", chars: str.length, error: String(err?.message || err) };
      } finally {
        ta?.remove?.();
      }
    }
    return { ok: false, method: "none", chars: str.length, error: "Clipboard API unavailable." };
  }

  /** Builds reusable Copy Raw MD and Copy 4-Tick Fence action descriptors for a turn. */
  static buildActionDescriptors(turnOrText = "", opts = {}) {
    const ids = GeminiResponseActionBar.ACTION_IDS;
    const labels = GeminiResponseActionBar.LABELS;
    const mk = (id, label, title) => ({
      id,
      label,
      title,
      attrValue: id,
      buildPayload: (overrideOpts = {}) =>
        GeminiResponseActionBar.buildCopyPayload(turnOrText, id, { ...opts, ...overrideOpts }),
      copy: async (copyOpts = {}) => {
        const payload = GeminiResponseActionBar.buildCopyPayload(turnOrText, id, { ...opts, ...copyOpts });
        if (payload.empty) return { ok: false, method: "none", chars: 0, empty: true, error: "Nothing to copy." };
        const res = await GeminiResponseActionBar.copyTextToClipboard(payload.text, { ...opts, ...copyOpts });
        return { ...res, actionId: id, byteLength: payload.byteLength };
      },
    });
    return [
      mk(ids.COPY_RAW_MD, labels.COPY_RAW_MD, "Copy raw turn Markdown to clipboard"),
      mk(ids.COPY_FENCE_4, labels.COPY_FENCE_4, "Copy turn Markdown wrapped in a collision-safe >= 4-backtick fence"),
    ];
  }
}
