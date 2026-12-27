/**
- Shared domain-agnostic Markdown and code fence utilities for outer fence unwrapping,
- LaTeX pipe-escape normalization, bracketed trailer stripping, and chunk deduplication.
 */

const DOL = String.fromCharCode(36);
const LB = String.fromCharCode(91);
const RB = String.fromCharCode(93);
const PIPE_ESCAPE_LITERAL = "\\" + "vert{}";

/** Provides outer code-fence unwrapping, stream pipe-escape repair, and chunk overlap joining. */
export class MarkdownFenceCodec {
  static DEFAULT_FENCE_LANGS =
    "(?:hcip_extracted|markdown|md|html|css|javascript|js|typescript|ts|python|py|json|dot|graphviz|svg|txt|text)?";

  static DEFAULT_TRAILER_TAGS = Object.freeze([
    "Canary",
    "Sentinels",
    "HeadSentinel",
    "Turn1Pad",
    "PackEof",
    "KV-ACK",
    "WMC-KV",
    "WMC-BLOCK-RECEIPTS",
  ]);

  /** Returns true when text contains Gemini's LaTeX pipe-escape corruption sequence. */
  static hasSanitizerCorruption(text) {
    return String(text || "").includes(PIPE_ESCAPE_LITERAL);
  }

  /** Replaces all LaTeX pipe-escape sequences with ASCII | characters. */
  static normalizePipeEscapes(text) {
    const src = String(text || "");
    if (!src.includes(PIPE_ESCAPE_LITERAL)) return src;
    return src.split(PIPE_ESCAPE_LITERAL).join("|");
  }

  /** Strips configured bracketed trailer tags and telemetry footers. */
  static stripBracketTrailers(text, trailerTags = MarkdownFenceCodec.DEFAULT_TRAILER_TAGS) {
    let out = String(text || "");
    const tags = Array.isArray(trailerTags) && trailerTags.length > 0 ? trailerTags : [];
    const upperTags = new Set(tags.map((t) => String(t || "").toUpperCase()));
    if (upperTags.has("WMC-KV")) {
      const wmcLineRe = new RegExp(
        "^\\s*\\" + LB + "WMC-(?:KV|KV-PAD|FILE-PAD)\\b[^\\r\\n]*\\" + RB + "\\s*" + DOL,
        "gim"
      );
      out = out.replace(wmcLineRe, "");
    }
    if (upperTags.has("WMC-BLOCK-RECEIPTS")) {
      const receiptLineRe = new RegExp(
        "(?:\\r?\\n)?^[ \\t]*\\" + LB + "WMC-BLOCK-RECEIPTS\\b[^\\r\\n]*\\" + RB + "[ \\t]*" + DOL,
        "gim"
      );
      out = out.replace(receiptLineRe, "");
    }
    if (tags.length > 0) {
      const joinedTags = tags.join("|");
      const notRb = LB + "^\\" + RB + RB;
      const lineRe = new RegExp(
        "^\\s*\\" + LB + "(?:" + joinedTags + "):" + notRb + "*\\" + RB + "\\s*" + DOL,
        "gim"
      );
      const inlineRe = new RegExp(
        "\\" + LB + "(?:" + joinedTags + "):" + notRb + "*\\" + RB,
        "gi"
      );
      out = out.replace(lineRe, "").replace(inlineRe, "");
    }
    const telemetryLineRe = new RegExp(
      "^\\s*\\uD83D\\uDCCA\\s*Context Telemetry:.*" + DOL,
      "gim"
    );
    return out.replace(telemetryLineRe, "");
  }

  /** Unwraps an outer 3..6-backtick fence, strips trailers, and repairs pipe escapes for code payloads. */
  static unwrapOuterFence(rawResponse, opts = {}) {
    const rawStr = String(rawResponse || "");
    if (!rawStr.trim()) return "";

    const shouldUnDefangUrls = Boolean(opts.unDefangUrls);
    const isNonMarkdownCode = Boolean(opts.isNonMarkdownCode);
    const shouldNormalizePipes =
      opts.normalizePipeEscapes !== undefined
        ? Boolean(opts.normalizePipeEscapes)
        : isNonMarkdownCode;
    const dominanceRatio = Number(opts.dominanceRatio) || 0.6;
    const maxOutsideChars = Number(opts.maxOutsideChars) || 1200;
    const trailerTags = opts.trailerTags || MarkdownFenceCodec.DEFAULT_TRAILER_TAGS;

    const lines = rawStr.replace(/\r\n/g, "\n").split("\n");
    const langPat = MarkdownFenceCodec.DEFAULT_FENCE_LANGS;
    const extractedTagRe = new RegExp("^\\x60{4}hcip_extracted\\s*" + DOL, "i");
    const openHighRe = new RegExp("^(\\x60{4,6})" + langPat + "\\s*" + DOL, "i");
    const open3Re = new RegExp("^(\\x60{3})" + langPat + "\\s*" + DOL, "i");
    const defangDotRe = new RegExp("\\" + LB + "\\.\\" + RB, "g");

    let extracted = "";
    let usedSyntheticWrapper = false;

    if (lines.length >= 2 && extractedTagRe.test(lines[0].trim())) {
      const close4Re = new RegExp("^\\x60{4,6}\\s*" + DOL);
      for (let i = lines.length - 1; i > 0; i--) {
        if (close4Re.test(lines[i].trim())) {
          extracted = lines.slice(1, i).join("\n").trim();
          usedSyntheticWrapper = true;
          break;
        }
      }
      if (usedSyntheticWrapper && extracted) {
        const innerLines = extracted.split("\n");
        const mInner = innerLines.length >= 2 ? innerLines[0].trim().match(openHighRe) : null;
        if (mInner) {
          const tickLen = mInner[1].length;
          const closeInnerRe = new RegExp("^\\x60{" + tickLen + ",6}\\s*" + DOL);
          if (closeInnerRe.test(innerLines[innerLines.length - 1].trim())) {
            extracted = innerLines.slice(1, innerLines.length - 1).join("\n").trim();
          }
        } else if (isNonMarkdownCode && innerLines.length >= 2) {
          const mInner3 = innerLines[0].trim().match(open3Re);
          const close3Re = new RegExp("^\\x60{3}\\s*" + DOL);
          if (mInner3 && close3Re.test(innerLines[innerLines.length - 1].trim())) {
            extracted = innerLines.slice(1, innerLines.length - 1).join("\n").trim();
          }
        }
      }
    }

    if (!usedSyntheticWrapper) {
      let firstFence = -1;
      let lastFence = -1;
      let openTicks = 0;

      for (let i = 0; i < lines.length; i++) {
        const m = lines[i].trim().match(openHighRe);
        if (m) {
          firstFence = i;
          openTicks = m[1].length;
          break;
        }
      }

      if (firstFence !== -1) {
        const closeHighRe = new RegExp("^\\x60{" + openTicks + ",6}\\s*" + DOL);
        for (let i = lines.length - 1; i > firstFence; i--) {
          if (closeHighRe.test(lines[i].trim())) {
            lastFence = i;
            break;
          }
        }
      }

      if (firstFence === -1 || lastFence <= firstFence) {
        firstFence = -1;
        lastFence = -1;
        for (let i = 0; i < lines.length; i++) {
          if (open3Re.test(lines[i].trim())) {
            firstFence = i;
            break;
          }
        }
        if (firstFence !== -1) {
          const close3Re = new RegExp("^\\x60{3}\\s*" + DOL);
          for (let i = lines.length - 1; i > firstFence; i--) {
            if (close3Re.test(lines[i].trim())) {
              lastFence = i;
              break;
            }
          }
        }
      }

      if (firstFence !== -1 && lastFence > firstFence) {
        const candidate = lines.slice(firstFence + 1, lastFence).join("\n").trim();
        const beforeProse = MarkdownFenceCodec.stripBracketTrailers(
          lines.slice(0, firstFence).join("\n"),
          trailerTags
        ).trim();
        const afterProse = MarkdownFenceCodec.stripBracketTrailers(
          lines.slice(lastFence + 1).join("\n"),
          trailerTags
        ).trim();
        const outsideLen = beforeProse.length + afterProse.length;
        const rawTrimLen = rawStr.trim().length;

        if (
          outsideLen <= maxOutsideChars &&
          (outsideLen <= 280 || candidate.length >= rawTrimLen * dominanceRatio)
        ) {
          extracted = candidate;
        }
      }

      if (!extracted) {
        extracted = rawStr.replace(
          new RegExp("^\\x60{4,6}" + langPat + "\\s*" + DOL, "gim"),
          ""
        );
        if (isNonMarkdownCode) {
          const trimmedLines = extracted.trim().split("\n");
          const closeAnyRe = new RegExp("^\\x60{3,6}\\s*" + DOL);
          if (trimmedLines.length > 0 && open3Re.test(trimmedLines[0].trim())) {
            trimmedLines.shift();
          }
          if (
            trimmedLines.length > 0 &&
            closeAnyRe.test(trimmedLines[trimmedLines.length - 1].trim())
          ) {
            trimmedLines.pop();
          }
          extracted = trimmedLines.join("\n");
        }
      }
    }

    extracted = MarkdownFenceCodec.stripBracketTrailers(extracted, trailerTags);
    if (opts.extraStripRegex instanceof RegExp) {
      extracted = extracted.replace(opts.extraStripRegex, "");
    }
    extracted = extracted.trim();

    if (shouldNormalizePipes) {
      extracted = MarkdownFenceCodec.normalizePipeEscapes(extracted);
    }

    if (shouldUnDefangUrls) {
      extracted = extracted.replace(defangDotRe, ".");
    }

    const middleName = "Wade " + "Martin " + "Holst";
    if (!isNonMarkdownCode || extracted.includes(middleName)) {
      extracted = extracted.replace(new RegExp(middleName, "g"), "Wade Holst");
    }

    return extracted;
  }

  /** Strips duplicated boundary lines between two adjacent continuation chunks. */
  static stripDuplicatedLineOverlap(prevTrim, nextTrim, minMatchChars = 60, maxLines = 30) {
    const prevLines = String(prevTrim || "").split("\n");
    const nextLines = String(nextTrim || "").split("\n");
    const maxK = Math.min(maxLines, prevLines.length, nextLines.length);
    for (let k = maxK; k >= 2; k--) {
      const tailSlice = prevLines.slice(prevLines.length - k).join("\n").trim();
      const headSlice = nextLines.slice(0, k).join("\n").trim();
      if (tailSlice.length >= minMatchChars && tailSlice === headSlice) {
        return nextLines.slice(k).join("\n").trimStart();
      }
    }
    return nextTrim;
  }

  /** Joins multi-turn text or code chunks while deduplicating overlapping boundary lines. */
  static smartJoinChunks(chunks, explicitSeparator, dedupeCodeOverlap = true) {
    if (!Array.isArray(chunks) || chunks.length === 0) return "";
    if (chunks.length === 1) return chunks[0];

    let acc = chunks[0] || "";
    for (let i = 1; i < chunks.length; i++) {
      const prevTrim = acc.trimEnd();
      let nextTrim = (chunks[i] || "").trimStart();
      if (!nextTrim) continue;

      if (dedupeCodeOverlap && prevTrim.length >= 400 && nextTrim.length >= prevTrim.length * 0.9) {
        const probeLen = Math.min(240, prevTrim.length, nextTrim.length);
        if (prevTrim.slice(0, probeLen) === nextTrim.slice(0, probeLen)) {
          acc = nextTrim;
          continue;
        }
      }

      if (dedupeCodeOverlap) {
        nextTrim = MarkdownFenceCodec.stripDuplicatedLineOverlap(prevTrim, nextTrim);
      }

      if (explicitSeparator !== undefined) {
        acc = prevTrim + explicitSeparator + nextTrim;
      } else {
        const prevLastLine = prevTrim.split("\n").pop() || "";
        const nextFirstLine = nextTrim.split("\n")[0] || "";
        const isPipeTableContinuation =
          prevLastLine.trim().endsWith("|") && nextFirstLine.trim().startsWith("|");
        acc = prevTrim + (isPipeTableContinuation ? "\n" : "\n\n") + nextTrim;
      }
    }
    return acc;
  }
}
