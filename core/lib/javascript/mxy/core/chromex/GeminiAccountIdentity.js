/** Verified Google account identity extractor and account-scoped Gemini URL builder. */

const _installMainWorldAccountIdentity = function installMainWorldAccountIdentity() {
  const EMAIL_EXTRACT_RE = /\b([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})\b/i;
  const GAIA_ID_RE = /^\d{10,25}$/;
  const USER_PATH_INDEX_RE = /\/u\/(\d+)(?:\/|$)/i;
  const BASE_ORIGIN = "https://gemini.google.com";
  const EXCLUDED_TAGS = new Set([
    "USER-QUERY", "MODEL-RESPONSE", "MESSAGE-CONTENT", "MODEL-THOUGHTS",
    "CODE-BLOCK", "EXECUTABLE-CODE", "CODE-EXECUTION", "CODE-EXECUTION-RESULT",
    "TOOL-CODE", "PRE", "CODE", "SCRIPT", "STYLE", "SVG", "PATH", "NOSCRIPT",
    "RICH-TEXTAREA", "TEXTAREA", "UPLOADER-FILE-PREVIEW", "FILE-PREVIEW", "ATTACHMENT-CHIP",
  ]);
  const OGB_SEL =
    'a[aria-label*="Google Account" i], button[aria-label*="Google Account" i], [data-ogsr-up] [aria-label*="@"], header [aria-label*="@"], [data-email], [data-identifier]';

  function extractEmail(raw) {
    const m = String(raw || "").match(EMAIL_EXTRACT_RE);
    return m && m[1] ? m[1].toLowerCase() : "";
  }

  function parseGeminiUrlParts(rawInput) {
    const raw = String(rawInput || "").trim() || "/app";
    let origin = BASE_ORIGIN, rest = raw, hash = "", queryStr = "";
    const mOrigin = raw.match(/^(https?:\/\/[^/?#]+)(.*)$/i);
    if (mOrigin) {
      origin = mOrigin[1];
      rest = mOrigin[2] || "/app";
    }
    const hIdx = rest.indexOf("#");
    if (hIdx >= 0) {
      hash = rest.slice(hIdx);
      rest = rest.slice(0, hIdx);
    }
    const qIdx = rest.indexOf("?");
    if (qIdx >= 0) {
      queryStr = rest.slice(qIdx + 1);
      rest = rest.slice(0, qIdx);
    }
    let pathname = rest || "/app";
    if (!pathname.startsWith("/")) pathname = "/" + pathname;
    const params = [];
    for (const pair of queryStr ? queryStr.split("&") : []) {
      if (!pair) continue;
      const eq = pair.indexOf("=");
      const k = eq >= 0 ? pair.slice(0, eq) : pair;
      const v = eq >= 0 ? pair.slice(eq + 1) : "";
      let decK = k, decV = v;
      try { decK = decodeURIComponent(k.replace(/\+/g, " ")); } catch (_) {}
      try { decV = decodeURIComponent(v.replace(/\+/g, " ")); } catch (_) {}
      params.push([decK, decV]);
    }
    return {
      origin,
      pathname,
      hash,
      getParam(name) {
        const hit = params.find((p) => p[0] === name);
        return hit ? hit[1] : "";
      },
      setParam(name, val) {
        const idx = params.findIndex((p) => p[0] === name);
        if (idx >= 0) params[idx][1] = String(val);
        else params.push([name, String(val)]);
      },
      deleteParam(name) {
        for (let i = params.length - 1; i >= 0; i--) {
          if (params[i][0] === name) params.splice(i, 1);
        }
      },
      format() {
        const qs = params.map((p) => encodeURIComponent(p[0]) + "=" + encodeURIComponent(p[1])).join("&");
        return this.origin + this.pathname + (qs ? "?" + qs : "") + this.hash;
      },
    };
  }

  function isExcludedIdentityNode(el) {
    for (let cur = el; cur && typeof cur === "object"; cur = cur.parentElement || cur.parent || null) {
      const tag = String(cur.tagName || "").toUpperCase();
      if (EXCLUDED_TAGS.has(tag)) return true;
      const cls = String((cur.getAttribute && cur.getAttribute("class")) || cur.className || "").toLowerCase();
      if (cls.includes("ql-editor") || cls.includes("ql-container") || cls.includes("markdown") || cls.includes("thoughts-container") || cls.includes("file-preview") || cls.includes("attachment-chip")) return true;
      if (typeof cur.getAttribute === "function") {
        if (cur.getAttribute("id") === "wmc-gemx-root" || cur.getAttribute("data-gemx-injected") !== null) return true;
        if (String(cur.getAttribute("contenteditable") || "").toLowerCase() === "true") return true;
        if (String(cur.getAttribute("role") || "").toLowerCase() === "textbox") return true;
        if (tag === "INPUT" && String(cur.getAttribute("type") || "").toLowerCase() === "file") return true;
      }
    }
    return false;
  }

  function extractVerifiedAccountIdentity(doc, win, urlStr) {
    const effUrl = String(urlStr || "") || (win?.location && typeof win.location.href === "string" ? win.location.href : "");
    let userIndex = null, authuserParam = "", wizEmail = "", gaiaId = "", ogbEmail = "", ogbGaiaId = "";
    if (effUrl) {
      const parsed = parseGeminiUrlParts(effUrl);
      const mIdx = parsed.pathname.match(USER_PATH_INDEX_RE);
      if (mIdx && mIdx[1] !== undefined) userIndex = parseInt(mIdx[1], 10);
      authuserParam = parsed.getParam("authuser").trim();
    }
    const wiz = win?.WIZ_global_data && typeof win.WIZ_global_data === "object" ? win.WIZ_global_data : null;
    if (wiz) {
      if (typeof wiz.oPEP7c === "string") wizEmail = extractEmail(wiz.oPEP7c);
      for (const gKey of ["S06Grb", "QrtxK", "gaiaId", "ds28e"]) {
        const cand = wiz[gKey] !== undefined && wiz[gKey] !== null ? String(wiz[gKey]).trim() : "";
        if (GAIA_ID_RE.test(cand)) { gaiaId = cand; break; }
      }
    }
    if (doc && typeof doc.querySelectorAll === "function") {
      let nodes = [];
      try { nodes = Array.from(doc.querySelectorAll(OGB_SEL)); } catch (_) {}
      for (const el of nodes) {
        if (!el || isExcludedIdentityNode(el) || typeof el.getAttribute !== "function") continue;
        const found = extractEmail(el.getAttribute("data-email") || el.getAttribute("data-identifier") || "") || extractEmail(el.getAttribute("aria-label") || "");
        if (found && !ogbEmail) ogbEmail = found;
        const dGaia = String(el.getAttribute("data-gaia-id") || el.getAttribute("data-obfuscated-id") || "").trim();
        if (GAIA_ID_RE.test(dGaia) && !ogbGaiaId) ogbGaiaId = dGaia;
      }
    }
    if (!gaiaId && ogbGaiaId) gaiaId = ogbGaiaId;
    const sources = [];
    if (wizEmail) sources.push("wiz_oPEP7c");
    if (ogbEmail) sources.push("one_google_bar");
    if (userIndex !== null) sources.push("url_u_index");
    const conflict = Boolean(wizEmail && ogbEmail && wizEmail !== ogbEmail);
    const email = conflict ? "" : wizEmail || ogbEmail;
    return { verified: Boolean(!conflict && email), conflict, email, gaiaId, userIndex, authuserParam, sources };
  }

  function applyDirectUserIndexPath(urlObj, idx) {
    let basePath = urlObj.pathname.replace(/^\/u\/\d+(?=\/|$)/i, "") || "/app";
    if (!basePath.startsWith("/")) basePath = "/" + basePath;
    urlObj.pathname = "/u/" + String(idx) + basePath;
    urlObj.deleteParam("authuser");
    return urlObj.format();
  }

  function buildAccountScopedGeminiUrl(targetUrlOrPath, identityOrEmail, fallbackUrlStr) {
    const urlObj = parseGeminiUrlParts(targetUrlOrPath || "/app");
    let email = "", conflict = false, userIndex = null;
    if (typeof identityOrEmail === "string") {
      email = extractEmail(identityOrEmail);
    } else if (identityOrEmail && typeof identityOrEmail === "object") {
      conflict = Boolean(identityOrEmail.conflict);
      if (!conflict && identityOrEmail.email) email = extractEmail(identityOrEmail.email);
      if (Number.isInteger(identityOrEmail.userIndex) && identityOrEmail.userIndex >= 0) {
        userIndex = identityOrEmail.userIndex;
      }
    }
    if (!conflict && userIndex !== null && userIndex >= 0) {
      return applyDirectUserIndexPath(urlObj, userIndex);
    }
    if (email && !conflict) {
      urlObj.pathname = urlObj.pathname.replace(/^\/u\/\d+(?=\/|$)/i, "") || "/app";
      if (!urlObj.pathname.startsWith("/")) urlObj.pathname = "/" + urlObj.pathname;
      urlObj.setParam("authuser", email);
      return urlObj.format();
    }
    if (fallbackUrlStr) {
      const fb = parseGeminiUrlParts(fallbackUrlStr);
      const mFb = fb.pathname.match(USER_PATH_INDEX_RE);
      if (mFb && userIndex === null) userIndex = parseInt(mFb[1], 10);
      if (!conflict && userIndex !== null && userIndex >= 0) {
        return applyDirectUserIndexPath(urlObj, userIndex);
      }
      const fbAuth = extractEmail(fb.getParam("authuser"));
      if (fbAuth && !conflict) {
        urlObj.pathname = urlObj.pathname.replace(/^\/u\/\d+(?=\/|$)/i, "") || "/app";
        if (!urlObj.pathname.startsWith("/")) urlObj.pathname = "/" + urlObj.pathname;
        urlObj.setParam("authuser", fbAuth);
        return urlObj.format();
      }
    }
    if (userIndex !== null && userIndex >= 0) {
      return applyDirectUserIndexPath(urlObj, userIndex);
    }
    return urlObj.format();
  }

  const exported = { extractVerifiedAccountIdentity, buildAccountScopedGeminiUrl };
  if (typeof window !== "undefined" && window) {
    window.__WMC_GEMINI_PICKER_IDENTITY__ = Object.assign(window.__WMC_GEMINI_PICKER_IDENTITY__ || {}, exported);
    const rt = window.__WMC_GEMINI_RUNTIME__;
    if (rt && typeof rt === "object") {
      rt.extractVerifiedAccountIdentity = (urlOverride) =>
        extractVerifiedAccountIdentity(typeof document !== "undefined" ? document : null, window, urlOverride || window.location?.href || "");
      rt.buildAccountScopedGeminiUrl = (targetUrl, idOrEmail, fbUrl) => buildAccountScopedGeminiUrl(targetUrl, idOrEmail, fbUrl);
    }
  }
  return exported;
};

const _IDENTITY_KERNEL = _installMainWorldAccountIdentity();

/** Extracts verified Google account identity and constructs account-scoped Gemini URLs. */
export class GeminiAccountIdentity {
  /** Extracts verified Google account email, Gaia ID, and /u/N index from OneGoogleBar and WIZ_global_data. */
  static extractVerifiedAccountIdentity(doc = globalThis.document, win = globalThis.window, urlStr = "") {
    return _IDENTITY_KERNEL.extractVerifiedAccountIdentity(doc, win, urlStr);
  }

  /** Builds an account-scoped Gemini URL preferring same-origin /u/N paths with ?authuser=email fallback. */
  static buildAccountScopedGeminiUrl(targetUrlOrPath = "/app", identityOrEmail = null, fallbackUrlStr = "") {
    return _IDENTITY_KERNEL.buildAccountScopedGeminiUrl(targetUrlOrPath, identityOrEmail, fallbackUrlStr);
  }

  /** Returns the self-contained MAIN-world bootstrap function with zero ES6 module closures. */
  static getMainWorldBootstrap() {
    return _installMainWorldAccountIdentity;
  }

  /** Installs verified account identity helpers onto window and runtime in the current context. */
  static installInCurrentContext() {
    return _installMainWorldAccountIdentity();
  }
}

/** Extracts verified Google account email, Gaia ID, and /u/N index from OneGoogleBar and WIZ_global_data. */
export function extractVerifiedAccountIdentity(doc = globalThis.document, win = globalThis.window, urlStr = "") {
  return GeminiAccountIdentity.extractVerifiedAccountIdentity(doc, win, urlStr);
}

/** Builds an account-scoped Gemini URL preferring same-origin /u/N paths with ?authuser=email fallback. */
export function buildAccountScopedGeminiUrl(targetUrlOrPath = "/app", identityOrEmail = null, fallbackUrlStr = "") {
  return GeminiAccountIdentity.buildAccountScopedGeminiUrl(targetUrlOrPath, identityOrEmail, fallbackUrlStr);
}
