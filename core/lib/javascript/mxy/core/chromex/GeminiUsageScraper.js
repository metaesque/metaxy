/**
 * Resilient parser for Gemini /u/{N}/usage 5-hour and weekly quota snapshots.
 */

const GEMINI_DEFAULT_ORIGIN = "https://gemini.google.com";
const FIVE_HOUR_HEADER_RE =
  /\b(?:5[-\s]*hour|5\s*hr|5h|five[-\s]*hour|rolling\s+window|session\s+(?:usage|limit|quota))\b/i;
const WEEKLY_HEADER_RE =
  /\b(?:weekly|7[-\s]*day|1[-\s]*week|week\s+(?:usage|limit|quota))\b/i;
const WAF_OR_SIGNIN_RE =
  /(?:google\.com\/sorry|ServiceLogin|accounts\.google\.com\/v3\/signin|g-recaptcha|unusual\s+traffic\s+from\s+your\s+computer)/i;

const PCT_TEXT_RE = /(?<![\d.])([+-]?\d{1,3}(?:\.\d+)?)\s*%/g;
const ARIA_NOW_RE = /aria-valuenow\s*=\s*["']([+-]?\d{1,3}(?:\.\d+)?)["']/gi;
const WIDTH_PCT_RE = /width\s*:\s*([+-]?\d{1,3}(?:\.\d+)?)\s*%/gi;

const SCALE_X_RE = /scaleX\(\s*([+-]?\d+(?:\.\d+)?)\s*\)/gi;
const ARIA_MAX_RE = /aria-valuemax\s*=\s*["']([+-]?\d+(?:\.\d+)?)["']/i;
const RATIO_TEXT_RE = /(?<![/\d.])(\d+(?:\.\d+)?)\s*(?:\/|of)\s*(\d+(?:\.\d+)?)\b/gi;
const WIZ_CALLBACK_RE = /AF_initDataCallback\s*\(\s*(\{[\s\S]*?\})\s*\)\s*;?/gi;

const RESET_PHRASE_RE =
  /(?:resets?|renews?|available|try\s+again)\s+(?:in\s+|at\s+|on\s+)?([^\n\r\x3c]{2,64})/gi;
const REL_UNIT_RE =
  /(\d+)\s*(days?|d|hours?|hrs?|hr|h|minutes?|mins?|min|m|seconds?|secs?|sec|s)\b/gi;
const ISO_TS_RE = /\b(20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))\b/;
const WALL_TIME_RE = /\b(tomorrow\s+at\s+|at\s+)?(\d{1,2}):(\d{2})(?:\s*(am|pm))?\b/i;
const MONTH_MAP = Object.freeze({
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
});
const MONTH_DATE_RE =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:,?\s*(?:at\s+)?(\d{1,2}):(\d{2})(?:\s*(am|pm))?)?/i;

function _clampPct(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > 100) return null;
  return Math.round(num * 10) / 10;
}

function _stripMarkupToText(rawHtml = "") {
  const noScripts = String(rawHtml || "")
    .replace(/\x3cscript\b[^\x3e]*\x3e[\s\S]*?\x3c\/script\x3e/gi, " ")
    .replace(/\x3cstyle\b[^\x3e]*\x3e[\s\S]*?\x3c\/style\x3e/gi, " ");
  return noScripts
    .replace(/\x3c[^\x3e]+\x3e/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function _extractFirstPctFromWindow(rawChunk = "", cleanChunk = "") {
  ARIA_NOW_RE.lastIndex = 0;
  const maxMatch = ARIA_MAX_RE.exec(rawChunk);
  const ariaMax = maxMatch ? Number(maxMatch[1]) : 100;
  let am = null;
  while ((am = ARIA_NOW_RE.exec(rawChunk)) !== null) {
    const rawNum = Number(am[1]);
    if (!Number.isFinite(rawNum)) continue;
    const scaled =
      Number.isFinite(ariaMax) && ariaMax > 0 && ariaMax !== 100
        ? (rawNum / ariaMax) * 100
        : rawNum;
    const pct = _clampPct(scaled);
    if (pct !== null) return pct;
  }
  for (const re of [PCT_TEXT_RE, WIDTH_PCT_RE]) {
    re.lastIndex = 0;
    const src = re === PCT_TEXT_RE ? `${cleanChunk} ${rawChunk}` : rawChunk;
    let m = null;
    while ((m = re.exec(src)) !== null) {
      const pct = _clampPct(m[1]);
      if (pct !== null) return pct;
    }
  }
  SCALE_X_RE.lastIndex = 0;
  let sm = null;
  while ((sm = SCALE_X_RE.exec(rawChunk)) !== null) {
    const num = Number(sm[1]);
    if (!Number.isFinite(num) || num < 0 || num > 1) continue;
    const pct = _clampPct(num * 100);
    if (pct !== null) return pct;
  }
  RATIO_TEXT_RE.lastIndex = 0;
  let rm = null;
  while ((rm = RATIO_TEXT_RE.exec(cleanChunk)) !== null) {
    const used = Number(rm[1]);
    const total = Number(rm[2]);
    if (!Number.isFinite(used) || !Number.isFinite(total) || total <= 0 || used > total) continue;
    const pct = _clampPct((used / total) * 100);
    if (pct !== null) return pct;
  }
  return null;
}

function _unescapeWizText(rawText = "") {
  return String(rawText || "")
    .replace(/\\u0022/gi, '"')
    .replace(/\\u0025/gi, "%")
    .replace(/\\u003d/gi, "=")
    .replace(/\\"/g, '"')
    .replace(/\\\//g, "/");
}

function _ratioToPct(rawVal) {
  const num = Number(rawVal);
  if (!Number.isFinite(num) || num < 0) return null;
  if (num <= 1) return _clampPct(num * 100);
  return _clampPct(num);
}

function _parseWizTupleSignals(src = "", nowMs = Date.now()) {
  const out = { fiveHourPct: null, fiveHourResetAt: null, weeklyPct: null, weeklyResetAt: null };
  const tupleDefs = [
    ["fiveHour", /\[\s*(?:18000|300|"5[-\s]*h(?:our|r)?"|"five[-\s]*hour")\s*,\s*([0-9]+(?:\.[0-9]+)?)(?:\s*,\s*(?:"([^"]+)"|(\d{10,13})))?/i],
    ["weekly", /\[\s*(?:604800|168|"weekly"|"7[-\s]*d(?:ay)?")\s*,\s*([0-9]+(?:\.[0-9]+)?)(?:\s*,\s*(?:"([^"]+)"|(\d{10,13})))?/i],
  ];
  for (const [kind, re] of tupleDefs) {
    const m = re.exec(src);
    if (!m) continue;
    const pct = _ratioToPct(m[1]);
    const rst = m[2] || m[3] ? GeminiUsageScraper.parseResetTimestamp(m[2] || m[3], nowMs) : null;
    if (kind === "fiveHour") {
      if (pct !== null) out.fiveHourPct = pct;
      if (rst !== null) out.fiveHourResetAt = rst;
    } else {
      if (pct !== null) out.weeklyPct = pct;
      if (rst !== null) out.weeklyResetAt = rst;
    }
  }
  return out;
}

function _parseStructuredJsonFields(rawText = "", nowMs = Date.now()) {
  const out = { fiveHourPct: null, fiveHourResetAt: null, weeklyPct: null, weeklyResetAt: null };
  const scanSrc = _unescapeWizText(rawText);
  const fhPct = scanSrc.match(/["'](?:fiveHourPct|five_hour_pct|fiveHourUsagePct|shortTermPct|fiveHourPercentUsed)["']\s*:\s*([+-]?\d{1,3}(?:\.\d+)?)/i);
  const fhRatio = !fhPct && scanSrc.match(/["'](?:fiveHourRatio|five_hour_ratio|fiveHourFraction|shortTermRatio)["']\s*:\s*([0-9]+(?:\.\d+)?)/i);
  if (fhPct) out.fiveHourPct = _clampPct(fhPct[1]);
  else if (fhRatio) out.fiveHourPct = _ratioToPct(fhRatio[1]);

  const wkPct = scanSrc.match(/["'](?:weeklyPct|weekly_pct|weeklyUsagePct|longTermPct|weeklyPercentUsed)["']\s*:\s*([+-]?\d{1,3}(?:\.\d+)?)/i);
  const wkRatio = !wkPct && scanSrc.match(/["'](?:weeklyRatio|weekly_ratio|weeklyFraction|longTermRatio)["']\s*:\s*([0-9]+(?:\.\d+)?)/i);
  if (wkPct) out.weeklyPct = _clampPct(wkPct[1]);
  else if (wkRatio) out.weeklyPct = _ratioToPct(wkRatio[1]);

  const fhReset = scanSrc.match(/["'](?:fiveHourResetAt|five_hour_reset_at|shortTermResetAt|fiveHourResetTime)["']\s*:\s*(?:["']([^"']+)["']|(\d{10,13}))/i);
  if (fhReset) out.fiveHourResetAt = GeminiUsageScraper.parseResetTimestamp(fhReset[1] || fhReset[2], nowMs);
  const wkReset = scanSrc.match(/["'](?:weeklyResetAt|weekly_reset_at|longTermResetAt|weeklyResetTime)["']\s*:\s*(?:["']([^"']+)["']|(\d{10,13}))/i);
  if (wkReset) out.weeklyResetAt = GeminiUsageScraper.parseResetTimestamp(wkReset[1] || wkReset[2], nowMs);

  const wizChunks = [];
  WIZ_CALLBACK_RE.lastIndex = 0;
  let wm = null;
  while ((wm = WIZ_CALLBACK_RE.exec(scanSrc)) !== null) wizChunks.push(wm[1]);
  const tupleSrc = wizChunks.length > 0 ? wizChunks.join("\n") : scanSrc;
  const tuples = _parseWizTupleSignals(tupleSrc, nowMs);
  out.fiveHourPct = out.fiveHourPct ?? tuples.fiveHourPct;
  out.fiveHourResetAt = out.fiveHourResetAt ?? tuples.fiveHourResetAt;
  out.weeklyPct = out.weeklyPct ?? tuples.weeklyPct;
  out.weeklyResetAt = out.weeklyResetAt ?? tuples.weeklyResetAt;
  return out;
}

function _extractResetFromChunk(cleanChunk = "", rawChunk = "", nowMs = Date.now()) {
  const isoHit = ISO_TS_RE.exec(rawChunk) || ISO_TS_RE.exec(cleanChunk);
  if (isoHit) {
    const ts = GeminiUsageScraper.parseResetTimestamp(isoHit[1], nowMs);
    if (ts !== null) return ts;
  }
  RESET_PHRASE_RE.lastIndex = 0;
  let m = null;
  while ((m = RESET_PHRASE_RE.exec(cleanChunk)) !== null) {
    const ts = GeminiUsageScraper.parseResetTimestamp(m[0], nowMs);
    if (ts !== null) return ts;
  }
  return null;
}

function _scanSectionWindow(rawHtml, headerRe, stopRe, nowMs) {
  const m = headerRe.exec(rawHtml);
  if (!m) return { pct: null, resetAt: null };
  const tailRaw = rawHtml.slice(m.index, m.index + 3200);
  let boundedRaw = tailRaw;
  if (stopRe) {
    const afterHdr = tailRaw.slice(m[0].length);
    const stopHit = stopRe.exec(afterHdr);
    if (stopHit && stopHit.index > 0) {
      boundedRaw = tailRaw.slice(0, m[0].length + stopHit.index);
    }
  }
  const clean = _stripMarkupToText(boundedRaw);
  return {
    pct: _extractFirstPctFromWindow(boundedRaw, clean),
    resetAt: _extractResetFromChunk(clean, boundedRaw, nowMs),
  };
}

function _applyHourMeridiem(rawHour, ampm) {
  let hr = Number(rawHour);
  if (!Number.isFinite(hr)) return null;
  const mer = String(ampm || "").toLowerCase();
  if (mer === "pm" && hr < 12) hr += 12;
  if (mer === "am" && hr === 12) hr = 0;
  if (hr < 0 || hr > 23) return null;
  return hr;
}

/** Extracts 5-hour and weekly quota percentages and reset epochs from Gemini usage pages. */
export class GeminiUsageScraper {
  /** Extracts non-negative integer /u/{N} account slot from a URL, path, or integer. */
  static extractAccountSlot(urlOrSlot = "", fallbackSlot = 0) {
    if (typeof urlOrSlot === "number" && Number.isInteger(urlOrSlot) && urlOrSlot >= 0) {
      return urlOrSlot;
    }
    const raw = String(urlOrSlot ?? "").trim();
    if (/^\d+$/.test(raw)) return Number(raw);
    const uMatch = raw.match(/\/u\/(\d+)(?:\/|$|\?|#)/i) || raw.match(/[?&]authuser=(\d+)\b/i);
    if (uMatch) return Number(uMatch[1]);
    return Number.isInteger(fallbackSlot) && fallbackSlot >= 0 ? fallbackSlot : 0;
  }

  /** Builds the canonical https://gemini.google.com/u/{N}/usage endpoint URL. */
  static buildUsageUrl(accountSlotOrUrl = 0, origin = GEMINI_DEFAULT_ORIGIN) {
    const slot = GeminiUsageScraper.extractAccountSlot(accountSlotOrUrl, 0);
    const base = String(origin || GEMINI_DEFAULT_ORIGIN).replace(/\/+$/, "");
    return `${base}/u/${slot}/usage`;
  }

  /** Parses a percentage token or number into a clamped [0, 100] value, or null. */
  static parsePercentage(rawVal) {
    if (rawVal === null || rawVal === undefined || rawVal === "") return null;
    if (typeof rawVal === "number") return _clampPct(rawVal);
    const str = String(rawVal).trim();
    if (/^[+-]?\d+(?:\.\d+)?$/.test(str)) return _clampPct(str);
    const m = str.match(/(?<![\d.])([+-]?\d+(?:\.\d+)?)\s*%/);
    return m ? _clampPct(m[1]) : null;
  }

  /** Parses relative countdowns, ISO dates, or wall times into epoch milliseconds. */
  static parseResetTimestamp(rawInput, nowMs = Date.now()) {
    if (rawInput === null || rawInput === undefined || rawInput === "") return null;
    const baseNow = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    if (typeof rawInput === "number" && Number.isFinite(rawInput) && rawInput > 0) {
      return rawInput > 1e11 ? Math.round(rawInput) : Math.round(rawInput * 1000);
    }
    const text = String(rawInput).trim();
    if (!text) return null;
    if (/^\d{10,13}$/.test(text)) {
      const num = Number(text);
      return text.length >= 12 ? num : num * 1000;
    }
    const isoMatch = ISO_TS_RE.exec(text);
    if (isoMatch) {
      const parsed = Date.parse(isoMatch[1]);
      if (Number.isFinite(parsed)) return parsed;
    }

    REL_UNIT_RE.lastIndex = 0;
    let relDeltaMs = 0;
    let relMatched = false;
    let u = null;
    while ((u = REL_UNIT_RE.exec(text)) !== null) {
      const qty = Number(u[1]);
      const unit = u[2].toLowerCase();
      if (!Number.isFinite(qty)) continue;
      relMatched = true;
      if (unit.startsWith("d")) relDeltaMs += qty * 86400000;
      else if (unit.startsWith("h")) relDeltaMs += qty * 3600000;
      else if (unit.startsWith("m")) relDeltaMs += qty * 60000;
      else if (unit.startsWith("s")) relDeltaMs += qty * 1000;
    }
    if (relMatched && relDeltaMs > 0) return baseNow + relDeltaMs;

    const md = MONTH_DATE_RE.exec(text);
    if (md) {
      const mon = MONTH_MAP[md[1].slice(0, 3).toLowerCase()];
      const day = Number(md[2]);
      const hr = md[3] !== undefined ? _applyHourMeridiem(md[3], md[5]) : 0;
      const min = md[4] !== undefined ? Number(md[4]) : 0;
      if (mon !== undefined && hr !== null) {
        const ref = new Date(baseNow);
        let cand = new Date(ref.getFullYear(), mon, day, hr, min, 0, 0).getTime();
        if (cand < baseNow - 30 * 86400000) {
          cand = new Date(ref.getFullYear() + 1, mon, day, hr, min, 0, 0).getTime();
        }
        return cand;
      }
    }

    const wt = WALL_TIME_RE.exec(text);
    if (wt && (wt[1] || wt[4])) {
      const hr = _applyHourMeridiem(wt[2], wt[4]);
      const min = Number(wt[3]);
      if (hr !== null && min >= 0 && min < 60) {
        const d = new Date(baseNow);
        d.setHours(hr, min, 0, 0);
        if (/tomorrow/i.test(wt[1] || "") || d.getTime() <= baseNow) {
          d.setDate(d.getDate() + 1);
        }
        return d.getTime();
      }
    }
    return null;
  }

  /** Returns true when rawHtml indicates a Google /sorry WAF challenge or sign-in redirect. */
  static isSignInOrWafHtml(rawHtml = "", finalUrl = "") {
    return WAF_OR_SIGNIN_RE.test(String(finalUrl || "")) || WAF_OR_SIGNIN_RE.test(String(rawHtml || ""));
  }

  /** Parses a /u/{N}/usage HTML or WIZ response string into a structured quota snapshot. */
  static parseUsageHtml(htmlText = "", opts = {}) {
    const nowMs = Number.isFinite(Number(opts.nowMs)) ? Number(opts.nowMs) : Date.now();
    const accountSlot = GeminiUsageScraper.extractAccountSlot(
      opts.accountSlot !== undefined && opts.accountSlot !== null ? opts.accountSlot : opts.url || "",
      0
    );
    const raw = String(htmlText || "");
    if (GeminiUsageScraper.isSignInOrWafHtml(raw, opts.url || "")) {
      return {
        ok: false,
        wafOrAuthBlocked: true,
        accountSlot,
        fiveHourPct: null,
        fiveHourResetAt: null,
        weeklyPct: null,
        weeklyResetAt: null,
        sampledAt: nowMs,
      };
    }

    const structured = _parseStructuredJsonFields(raw, nowMs);
    const fhSec = _scanSectionWindow(raw, FIVE_HOUR_HEADER_RE, WEEKLY_HEADER_RE, nowMs);
    const wkSec = _scanSectionWindow(raw, WEEKLY_HEADER_RE, FIVE_HOUR_HEADER_RE, nowMs);

    let fiveHourPct = structured.fiveHourPct ?? fhSec.pct;
    let weeklyPct = structured.weeklyPct ?? wkSec.pct;
    const fiveHourResetAt = structured.fiveHourResetAt ?? fhSec.resetAt;
    const weeklyResetAt = structured.weeklyResetAt ?? wkSec.resetAt;

    if (fiveHourPct === null && weeklyPct === null) {
      const fallbackPcts = [];
      const cleanAll = _stripMarkupToText(raw);
      PCT_TEXT_RE.lastIndex = 0;
      let pm = null;
      while ((pm = PCT_TEXT_RE.exec(cleanAll)) !== null && fallbackPcts.length < 2) {
        const p = _clampPct(pm[1]);
        if (p !== null) fallbackPcts.push(p);
      }
      if (fallbackPcts.length >= 1) fiveHourPct = fallbackPcts[0];
      if (fallbackPcts.length >= 2) weeklyPct = fallbackPcts[1];
    }

    return {
      ok: Boolean(fiveHourPct !== null || weeklyPct !== null),
      wafOrAuthBlocked: false,
      accountSlot,
      fiveHourPct,
      fiveHourResetAt,
      weeklyPct,
      weeklyResetAt,
      sampledAt: nowMs,
    };
  }

  /** Extracts a structured quota snapshot from a live or mock DOM Document or Element. */
  static parseUsageDom(doc, opts = {}) {
    const nowMs = Number.isFinite(Number(opts.nowMs)) ? Number(opts.nowMs) : Date.now();
    const locUrl = opts.url || doc?.location?.href || doc?.URL || "";
    const accountSlot = GeminiUsageScraper.extractAccountSlot(
      opts.accountSlot !== undefined && opts.accountSlot !== null ? opts.accountSlot : locUrl,
      0
    );
    if (!doc || typeof doc !== "object") {
      return GeminiUsageScraper.parseUsageHtml("", { ...opts, url: locUrl, accountSlot, nowMs });
    }
    const serializedParts = [];
    if (doc.defaultView?.WIZ_global_data && typeof doc.defaultView.WIZ_global_data === "object") {
      try { serializedParts.push(JSON.stringify(doc.defaultView.WIZ_global_data)); } catch (_) {}
    }
    if (typeof doc.documentElement?.outerHTML === "string") {
      serializedParts.push(doc.documentElement.outerHTML);
    } else if (typeof doc.body?.innerHTML === "string") {
      serializedParts.push(doc.body.innerHTML);
    } else if (typeof doc.outerHTML === "string") {
      serializedParts.push(doc.outerHTML);
    }
    if (typeof doc.querySelectorAll === "function") {
      const sel = '[role="progressbar"], mat-progress-bar, .mdc-linear-progress__bar-inner, progress, [data-usage-card], [data-test-id*="usage" i], section, article, div';
      const nodes = Array.from(doc.querySelectorAll(sel));
      for (const node of nodes.slice(0, 80)) {
        const ariaVal = node?.getAttribute?.("aria-valuenow");
        const ariaMax = node?.getAttribute?.("aria-valuemax");
        const ariaLbl = node?.getAttribute?.("aria-label") || "";
        const styleAttr = String(node?.getAttribute?.("style") || "");
        const styleExtra = [node?.style?.width ? `width:${node.style.width}` : "", node?.style?.transform || ""].filter(Boolean).join(" ");
        const styleTxt = `${styleAttr} ${styleExtra}`.trim();
        const progVal = String(node?.tagName || "").toUpperCase() === "PROGRESS" && Number.isFinite(Number(node?.value))
          ? `aria-valuenow="${node.value}"${Number.isFinite(Number(node?.max)) ? ` aria-valuemax="${node.max}"` : ""}`
          : "";
        const txt = String(node?.innerText || node?.textContent || "").replace(/\s+/g, " ").trim();
        if (ariaVal !== null && ariaVal !== undefined) {
          const maxAttr = ariaMax !== null && ariaMax !== undefined ? ` aria-valuemax="${ariaMax}"` : "";
          serializedParts.push(`${ariaLbl} ${txt} aria-valuenow="${ariaVal}"${maxAttr}`);
        } else if (progVal) {
          serializedParts.push(`${ariaLbl} ${txt} ${progVal}`);
        } else if (styleTxt && /(?:width\s*:|scaleX\()/i.test(styleTxt)) {
          serializedParts.push(`${ariaLbl} ${txt} ${styleTxt}`);
        } else if (txt && (FIVE_HOUR_HEADER_RE.test(txt) || WEEKLY_HEADER_RE.test(txt))) {
          serializedParts.push(txt);
        }
      }
    } else if (typeof doc.textContent === "string") {
      serializedParts.push(doc.textContent);
    }
    return GeminiUsageScraper.parseUsageHtml(serializedParts.join("\n"), {
      ...opts,
      url: locUrl,
      accountSlot,
      nowMs,
    });
  }

  /** Parses an HTML string, DOM root, or plain object into a normalized quota snapshot. */
  static parseUsageSnapshot(input, opts = {}) {
    if (typeof input === "string") return GeminiUsageScraper.parseUsageHtml(input, opts);
    if (
      input &&
      typeof input === "object" &&
      ("fiveHourPct" in input || "weeklyPct" in input || "five_hour_pct" in input)
    ) {
      const nowMs = Number.isFinite(Number(opts.nowMs)) ? Number(opts.nowMs) : Date.now();
      const accountSlot = GeminiUsageScraper.extractAccountSlot(
        input.accountSlot ?? input.account_slot ?? opts.accountSlot ?? opts.url ?? 0,
        0
      );
      const fiveHourPct = GeminiUsageScraper.parsePercentage(
        input.fiveHourPct ?? input.five_hour_pct
      );
      const weeklyPct = GeminiUsageScraper.parsePercentage(input.weeklyPct ?? input.weekly_pct);
      const fiveHourResetAt = GeminiUsageScraper.parseResetTimestamp(
        input.fiveHourResetAt ?? input.five_hour_reset_at,
        nowMs
      );
      const weeklyResetAt = GeminiUsageScraper.parseResetTimestamp(
        input.weeklyResetAt ?? input.weekly_reset_at,
        nowMs
      );
      return {
        ok: Boolean(fiveHourPct !== null || weeklyPct !== null),
        wafOrAuthBlocked: false,
        accountSlot,
        fiveHourPct,
        fiveHourResetAt,
        weeklyPct,
        weeklyResetAt,
        sampledAt: Number(input.sampledAt || input.sampled_at) || nowMs,
      };
    }
    return GeminiUsageScraper.parseUsageDom(input, opts);
  }
}
