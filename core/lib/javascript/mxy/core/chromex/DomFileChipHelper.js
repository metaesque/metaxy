/** Generic zero-closure MAIN-world DOM file-chip matcher, tray inspector, and drop-target helper. */

const _NATIVE_FN_TO_STRING = Function.prototype.toString;

function _installChipNameStage(targetRt) {
  const dCh = String.fromCharCode(36), lBr = String.fromCharCode(91), rBr = String.fromCharCode(93);
  const extRe = new RegExp("\\." + lBr + "^." + rBr + "+" + dCh);
  const wrapTxtRe = new RegExp("\\.(?:dot|json)\\.txt" + dCh, "i");
  const escRe = new RegExp(lBr + ".*+?^" + dCh + "{}()|\\" + lBr + "\\" + rBr + "\\\\" + rBr, "g");
  const gluedBadgeRe = /(\.\.\.|\u2026)([A-Z]{2,8})(?=\s|$)/g;
  const bBefore = "(?:^|" + lBr + "^a-z0-9_" + rBr + ")";
  const bAfter = "(?!\\.\\.\\.|\\u2026)(?:" + dCh + "|" + lBr + "^a-z0-9_" + rBr + ")";
  const midEllRe = new RegExp("(" + lBr + "a-z0-9_.-" + rBr + "{3,})(?:\\.\\.\\.|\\u2026)(" + lBr + "a-z0-9_.-" + rBr + "{2,})", "gi");
  const tailEllRe = new RegExp("(" + lBr + "a-z0-9_.-" + rBr + "{6,})(?:\\.\\.\\.|\\u2026)(?!" + lBr + "a-z0-9_.-" + rBr + ")", "gi");
  const retryTailRe = /(?:^|[_.-])(?:try|attempt|rev)\d+$|\s*\(\d+\)$/i;
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const bId = ["wmc", "gemx", "stage", "error", "banner"].join("-");
  const normChipStr = (raw) => String(raw || "").replace(gluedBadgeRe, "$1 $2").replace(/\s+/g, " ").trim().toLowerCase();
  const toSafeUploadName = (raw) => {
    const c = String(raw || "").split("/").pop().trim() || "attachment.txt";
    return /\.(?:dot|json)$/i.test(c) ? c + ".txt" : c;
  };
  const extractUploadStem = (safe) => {
    const low = String(safe || "").toLowerCase();
    return (wrapTxtRe.test(low) ? low.slice(0, -4) : low).replace(extRe, "");
  };
  const clearStageBanner = (d) => {
    const doc = d || (typeof document !== "undefined" ? document : win?.document || null);
    const b = doc?.getElementById?.(bId) || doc?.querySelector?.("#" + bId) || Array.from(doc?.body?.children || []).find((c) => c?.id === bId);
    if (b && typeof b.remove === "function") { b.remove(); return true; }
    return false;
  };
  const normSpec = (it) => {
    const safeName = toSafeUploadName(it && typeof it === "object" ? it.safeName || it.uploadName || it.name || "" : it);
    const stem = it && typeof it === "object" && it.stem ? String(it.stem).toLowerCase() : extractUploadStem(safeName);
    return it && typeof it === "object" ? Object.assign({}, it, { safeName, stem }) : { safeName, stem };
  };
  const hasCutRetry = (stem, sLim, eLim) => {
    const rm = retryTailRe.exec(stem);
    return Boolean(rm && rm.index + rm[0].length > sLim && rm.index < eLim);
  };
  const classifyChipMatch = (chipLabel, rawSpec, allowShortUnique = false) => {
    const label = normChipStr(chipLabel); if (!label || !rawSpec) return 0;
    const spec = rawSpec.safeName && rawSpec.stem ? rawSpec : normSpec(rawSpec);
    const safeLow = String(spec.safeName || "").toLowerCase(), stem = String(spec.stem || "").toLowerCase();
    const esc = (s) => s.replace(escRe, (c) => "\\" + c);
    if (!safeLow && !stem) return 0;
    if ((safeLow && new RegExp(bBefore + esc(safeLow) + bAfter, "i").test(label)) || (stem && new RegExp(bBefore + esc(stem) + bAfter, "i").test(label))) return 3;
    midEllRe.lastIndex = 0; let m;
    while ((m = midEllRe.exec(label)) !== null) {
      const pre = m[1].toLowerCase(), suf = m[2].toLowerCase(); if (pre.length + suf.length < 6) continue;
      const tgt = safeLow.startsWith(pre) && safeLow.endsWith(suf) && safeLow.length >= pre.length + suf.length ? safeLow : (stem.startsWith(pre) && stem.endsWith(suf) && stem.length >= pre.length + suf.length ? stem : "");
      if (tgt && !hasCutRetry(stem, pre.length, tgt.length - suf.length)) return 2;
    }
    tailEllRe.lastIndex = 0;
    while ((m = tailEllRe.exec(label)) !== null) {
      const pre = m[1].toLowerCase(), numSplit = pre.length < 24 && pre.length < stem.length && /\d$/.test(pre) && /^\d+$/.test(stem.slice(pre.length));
      if (!(safeLow.startsWith(pre) || stem.startsWith(pre)) || stem.length < 6 || numSplit || hasCutRetry(stem, pre.length, Infinity)) continue;
      if (Math.min(pre.length, stem.length) >= 10) return 1;
      else if (allowShortUnique && pre.length >= 6) return 0.5;
    }
    return 0;
  };
  rt._chipMatch = Object.assign(rt._chipMatch || {}, { normChipStr, normSpec, clearStageBanner, classifyChipMatch });
  return Object.assign(rt, {
    toSafeUploadName, extractUploadStem,
    doesChipEntryMatchSpec: (lbl, s, opts = null) => classifyChipMatch(lbl, s, Boolean(opts?.unique)) > 0,
  });
}

function _installChipMatchStage(targetRt) {
  const lBr = String.fromCharCode(91), rBr = String.fromCharCode(93);
  const tokScanRe = new RegExp(lBr + "a-z0-9_.-" + rBr + "{3,}", "gi");
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const cm = rt._chipMatch || {};
  const { normChipStr, normSpec, classifyChipMatch } = cm;
  const findNewChipForSpec = (preLabels, curLabels, rawSpec) => {
    const spec = normSpec(rawSpec), safeLow = spec.safeName.toLowerCase();
    const minPre = spec.stem.length >= 6 ? 6 : Math.min(10, spec.stem.length || 6);
    if ((!safeLow && !spec.stem) || !curLabels?.length) return null;
    const preCounts = new Map(), curCounts = new Map();
    for (const p of preLabels || []) { const k = normChipStr(p); if (k) preCounts.set(k, (preCounts.get(k) || 0) + 1); }
    for (const c of curLabels || []) { const k = normChipStr(c); if (k) curCounts.set(k, (curCounts.get(k) || 0) + 1); }
    for (const [entry, total] of curCounts.entries()) {
      if (total <= (preCounts.get(entry) || 0)) continue;
      if (classifyChipMatch(entry, spec, true) > 0) return { entry, minCount: total };
      tokScanRe.lastIndex = 0; let tm;
      while ((tm = tokScanRe.exec(entry)) !== null) {
        const tok = tm[0].replace(/\.+$/, "");
        if (tok.length >= minPre && (safeLow.startsWith(tok) || spec.stem.startsWith(tok))) return { entry, minCount: total };
      }
    }
    return null;
  };
  const matchSpecsAgainstChipEntries = (specs, chipLabels, stepVerified = null) => {
    const entries = (chipLabels || []).map(normChipStr).filter(Boolean);
    if (!specs?.length || !entries.length) return (specs || []).slice();
    const indexed = specs.map((spec, origIdx) => ({ spec: normSpec(spec), origIdx })).sort((a, b) => b.spec.stem.length - a.spec.stem.length);
    const claimed = new Set(), matched = new Set();
    for (const item of Array.isArray(stepVerified) && stepVerified.length ? indexed : []) {
      const rec = stepVerified.find((r) => r.safeKey === item.spec.safeName.toLowerCase());
      const cIdx = rec ? entries.findIndex((e, i) => !claimed.has(i) && e === rec.entry) : -1;
      if (cIdx >= 0 && entries.filter((e) => e === rec.entry).length >= rec.minCount) { claimed.add(cIdx); matched.add(item.origIdx); }
    }
    for (const tier of [3, 2, 1, 0.5]) for (const item of indexed) {
      if (matched.has(item.origIdx)) continue;
      for (let cIdx = 0; cIdx < entries.length; cIdx++) {
        if (claimed.has(cIdx) || classifyChipMatch(entries[cIdx], item.spec, tier === 0.5) !== tier) continue;
        if (tier === 0.5 && indexed.filter((cand) => classifyChipMatch(entries[cIdx], cand.spec, true) > 0).length !== 1) continue;
        if (tier === 1) {
          const comp = new Set();
          for (const cand of indexed) if (!matched.has(cand.origIdx) && classifyChipMatch(entries[cIdx], cand.spec) >= 1) comp.add(cand.spec.safeName.toLowerCase());
          if (comp.size > 1 && entries.filter((lbl, i) => !claimed.has(i) && Array.from(comp).every((sn) => classifyChipMatch(lbl, sn) >= 1)).length < comp.size) continue;
        }
        claimed.add(cIdx); matched.add(item.origIdx); break;
      }
    }
    return specs.filter((_, idx) => !matched.has(idx));
  };
  rt._chipMatch = Object.assign(cm, { findNewChipForSpec, matchSpecsAgainstChipEntries });
  return Object.assign(rt, {
    hasNewChipForSpec: (p, c, s) => Boolean(findNewChipForSpec(p, c, s)),
    findMissingSpecsAgainstChips: (ns, ls, sv = null) => matchSpecsAgainstChipEntries((ns || []).map((n) => normSpec(n)), ls, sv),
  });
}

function _installChipDomCoreStage(targetRt) {
  const chipExclSel = ".ql-editor, bard-mode-switcher, gem-menu, .cdk-overlay-container, \x5bpopover\x5d, user-query, model-response";
  const chipRmSel = 'button\x5baria-label*="remove" i\x5d, \x5brole="button"\x5d\x5baria-label*="remove" i\x5d, \x5baria-label*="remove file" i\x5d, \x5baria-label*="remove audio" i\x5d, \x5baria-label*="remove media" i\x5d, \x5baria-label*="remove video" i\x5d, button\x5baria-label*="delete" i\x5d, button\x5baria-label*="unattach" i\x5d, button\x5baria-label*="cancel upload" i\x5d, \x5bmat-chip-remove\x5d, \x5bmatchipremove\x5d, button\x5bdata-test-id*="remove" i\x5d, button\x5bdata-test-id*="delete" i\x5d, .mat-mdc-chip-remove';
  const chipNameSel = '\x5bclass*="file-name" i\x5d, \x5bclass*="filename" i\x5d, \x5bclass*="audio-title" i\x5d, \x5bclass*="media-title" i\x5d, \x5bdata-test-id*="file-name" i\x5d, \x5bdata-test-id*="filename" i\x5d, .mdc-evolution-chip__text-label, \x5bdata-file-name\x5d, \x5baria-label*=".m4a" i\x5d, \x5baria-label*=".mp3" i\x5d, \x5baria-label*=".wav" i\x5d, \x5baria-label*=".mp4" i\x5d, \x5baria-label*=".pdf" i\x5d';
  const uploadBtnSel = 'button\x5baria-label*="upload" i\x5d, button\x5baria-label*="add file" i\x5d, button\x5baria-label*="attach" i\x5d, button\x5baria-label*="add content" i\x5d, \x5brole="button"\x5d\x5baria-label*="upload" i\x5d, \x5brole="button"\x5d\x5baria-label*="add file" i\x5d, \x5brole="button"\x5d\x5baria-label*="attach" i\x5d, \x5bdata-test-id*="upload" i\x5d, \x5bdata-test-id*="add-file" i\x5d, .upload-card-button';
  const shellTags = new Set(["UPLOADER", "XAP-FILE-UPLOADER", "MAT-ICON"]), skipSubTags = new Set(["MAT-ICON", "SVG", "STYLE", "SCRIPT"]);
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const nowTs = () => (typeof rt.stateMonitor?.nowFn === "function" ? rt.stateMonitor.nowFn() : Date.now());
  const docOf = (d) => d || (typeof document !== "undefined" ? document : win?.document || null);
  const tHost = typeof win?.setTimeout === "function" ? win : globalThis, stFn = tHost?.setTimeout;
  const sleepMs = (ms) => (typeof rt.sleep === "function" ? rt.sleep(ms) : new Promise((r) => (typeof stFn === "function" ? stFn.call(tHost, r, Math.max(0, Number(ms) || 0)) : setTimeout(r, Math.max(0, Number(ms) || 0)))));
  const isInj = (el) => (typeof rt.isGemxInjectedElement === "function" ? rt.isGemxInjectedElement(el) : Boolean(el?.id === "wmc-gemx-root" || el?.hasAttribute?.("data-gemx-injected") || el?.closest?.("#wmc-gemx-root, \x5bdata-gemx-injected\x5d")));
  const isVis = (el, vFn) => (typeof vFn === "function" ? vFn(el) : typeof rt.isVisibleRect === "function" ? rt.isVisibleRect(el) : Boolean(el && !el.hidden));
  const isMountedInTray = (el, zone = null) => {
    if (!el || el.isConnected === false) return false;
    for (let cur = el, inZ = true; cur; cur = cur.parentElement || cur.parent || null) {
      if (cur === zone) inZ = false;
      let cs = null; try { cs = cur.nodeType === 1 ? win?.getComputedStyle?.(cur) : null; } catch (_) {}
      if (cur.isConnected === false || cur.hidden === true || cur.hasAttribute?.("hidden") || (inZ && String(cur.getAttribute?.("aria-hidden") || "").toLowerCase() === "true") || cur.style?.display === "none" || cur.style?.visibility === "hidden" || cs?.display === "none" || cs?.visibility === "hidden") return false;
    }
    return true;
  };
  const isDisabledNode = (el) => Boolean(!el || el.disabled === true || el.hasAttribute?.("disabled") || String(el.getAttribute?.("aria-disabled") || "").toLowerCase() === "true");
  const isFileInputEl = (el) => Boolean(el && String(el.tagName || "").toUpperCase() === "INPUT" && String(el.type || el.getAttribute?.("type") || "").toLowerCase() === "file" && !isInj(el) && !isDisabledNode(el));
  const getComposerZone = (doc) => doc?.querySelector?.("input-container, .input-area-container, .input-area, .text-input-field, chat-input") || doc?.querySelector?.("rich-textarea")?.parentElement || doc?.body || null;
  const inExclTree = (el, checkBtn = false) => {
    if (el?.closest?.(chipExclSel)) return true;
    for (let cur = el; cur; cur = cur.parentElement || cur.parent || null) {
      const tag = String(cur.tagName || "").toUpperCase(), cls = String(cur.getAttribute?.("class") || "");
      if (cur.id === "wmc-gemx-root" || cur.hasAttribute?.("data-gemx-injected") || cls.includes("ql-editor") || cls.includes("cdk-overlay") || ["BARD-MODE-SWITCHER", "GEM-MENU", "USER-QUERY", "MODEL-RESPONSE"].includes(tag) || (checkBtn && (tag === "BUTTON" || cur.getAttribute?.("role") === "button"))) return true;
    }
    return false;
  };
  const isEnabledUploadBtn = (el, vFn) => Boolean(el && !isInj(el) && !inExclTree(el) && !isDisabledNode(el) && !shellTags.has(String(el.tagName || "").toUpperCase()) && isVis(el, vFn));
  const spacedTxt = (nd) => {
    if (!nd || isInj(nd) || skipSubTags.has(String(nd.tagName || "").toUpperCase()) || String(nd.getAttribute?.("aria-hidden") || "").toLowerCase() === "true") return "";
    if (nd.nodeType === 3) return String(nd.nodeValue || "");
    if (nd.childNodes?.length) return Array.from(nd.childNodes).map(spacedTxt).filter(Boolean).join(" ");
    const own = String(nd.textContent || ""), kids = Array.from(nd.children || []).map(spacedTxt).filter(Boolean).join(" ");
    return own && kids && own !== kids ? own + " " + kids : (kids || own);
  };
  const cleanNodeLbl = (el, cFn) => {
    if (!el) return "";
    let base = ""; if (typeof cFn === "function") { try { base = cFn(el) || ""; } catch (_) {} }
    return rt._chipMatch.normChipStr([spacedTxt(el), base, el.getAttribute?.("aria-label") || "", el.getAttribute?.("title") || "", el.getAttribute?.("data-file-name") || ""].join(" "));
  };
  const priOf = (el, rm) => {
    const nm = el?.querySelector?.(chipNameSel);
    return rt._chipMatch.normChipStr(el?.getAttribute?.("data-file-name") || el?.getAttribute?.("title") || (nm ? nm.getAttribute?.("data-file-name") || nm.getAttribute?.("aria-label") || nm.getAttribute?.("title") || spacedTxt(nm) : "") || rm?.getAttribute?.("aria-label")?.replace(/^remove\s+(?:file|audio|media|video|attachment)?\s*/i, "") || spacedTxt(el));
  };
  const queryTop = (root, sel, pred) => { const raw = Array.from(root?.querySelectorAll?.(sel) || []).filter(pred); return raw.filter((el) => !raw.some((o) => o !== el && o.contains?.(el))); };
  rt._chipDom = Object.assign(rt._chipDom || {}, {
    nowTs, docOf, sleepMs, isInj, isVis, isMountedInTray, isDisabledNode, isFileInputEl, getComposerZone,
    inExclTree, isEnabledUploadBtn, cleanNodeLbl, priOf, queryTop, uploadBtnSel, chipRmSel, chipNameSel, shellTags,
  });
  return rt;
}

function _installChipTrayStage(targetRt) {
  const dCh = String.fromCharCode(36), lBr = String.fromCharCode(91), rBr = String.fromCharCode(93);
  const fileTokenRe = new RegExp("^" + lBr + "a-z0-9_.-" + rBr + "{2,96}(?:\\." + lBr + "a-z0-9" + rBr + "{1,8}(?:\\.txt)?|(?:\\.\\.\\.|\\u2026)" + lBr + "a-z0-9_.-" + rBr + "{0,24})" + dCh, "i");
  const wrapTrayRe = /(?:^|[-_\s])(?:tray|list|container|wrapper|strip|scroller|group|bar|items)(?:$|[-_\s])/i;
  const chipContSel = "uploader-file-preview, xap-file-upload-preview, audio-preview, media-preview, video-preview, xap-audio-preview, xap-media-upload-preview, xap-video-preview, mat-chip, mat-chip-row, mat-chip-option, .mdc-evolution-chip, .file-preview-chip, .file-preview, .file-chip, .audio-chip, .media-chip, .video-chip, .attachment-preview, .attachment-chip, " +
    "\x5bclass*='file-preview' i\x5d, \x5bclass*='audio-preview' i\x5d, \x5bclass*='media-preview' i\x5d, \x5bclass*='video-preview' i\x5d, \x5bclass*='file-chip' i\x5d, \x5bclass*='audio-chip' i\x5d, \x5bclass*='media-chip' i\x5d, \x5bclass*='video-chip' i\x5d, \x5bclass*='attachment-chip' i\x5d, \x5bdata-test-id*='file-preview' i\x5d, \x5bdata-test-id*='audio-preview' i\x5d, \x5bdata-test-id*='media-preview' i\x5d, \x5bdata-test-id*='video-preview' i\x5d, \x5bdata-test-id*='attachment' i\x5d, \x5bdata-test-id*='file-chip' i\x5d, \x5bdata-test-id*='audio-chip' i\x5d";
  const uploadHostSel = "\x5bxapfileselectordropzone\x5d, file-drop-zone, input\x5btype='file'\x5d";
  const dropPrioritySels = ["\x5bxapfileselectordropzone\x5d", "file-drop-zone", "rich-textarea", "input-container", ".input-area"];
  const spinSel = "uploader-file-preview mat-progress-spinner, uploader-file-preview mat-spinner, xap-file-upload-preview mat-progress-spinner, audio-preview mat-progress-spinner, media-preview mat-progress-spinner, video-preview mat-progress-spinner, mat-progress-spinner, mat-spinner, mat-progress-bar, \x5brole='progressbar'\x5d, .upload-progress, .uploading-spinner, \x5bdata-test-id*='upload-progress' i\x5d, \x5bdata-test-id*='uploading' i\x5d, \x5baria-label*='uploading' i\x5d, \x5bclass*='spinner' i\x5d";
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const D = rt._chipDom, M = rt._chipMatch;
  const collectChipsFromDoc = (doc, _visFn, cleanFn) => {
    const rootZone = D.getComposerZone(doc); if (!rootZone?.querySelectorAll) return { topChipCount: 0, entries: [], items: [] };
    const okNode = (el, noBtn = false) => Boolean(el && !D.isInj(el) && !D.inExclTree(el, noBtn) && D.isMountedInTray(el, rootZone));
    const rawConts = Array.from(rootZone.querySelectorAll(chipContSel) || []).filter((el) => okNode(el));
    const singleConts = rawConts.filter((el) => { const kids = rawConts.filter((o) => o !== el && el.contains?.(o)); return !kids.some((a) => kids.some((b) => a !== b && !a.contains?.(b) && !b.contains?.(a))) && D.queryTop(el, D.chipRmSel, (b) => okNode(b)).length <= 1 && !(kids.length > 0 && ["DIV", "SECTION", "UL"].includes(String(el.tagName || "").toUpperCase()) && wrapTrayRe.test(String(el.getAttribute?.("class") || "") + " " + String(el.getAttribute?.("data-test-id") || ""))); });
    const topConts = singleConts.filter((el) => !singleConts.some((o) => o !== el && o.contains?.(el))), claimed = topConts.slice(), entries = [], items = [];
    const isClaimed = (el) => claimed.some((c) => c === el || c.contains?.(el) || el.contains?.(c));
    for (const chip of topConts) {
      const rmBtn = chip.querySelector?.(D.chipRmSel) || null, sub = Array.from(chip.querySelectorAll?.("\x5btitle\x5d, \x5bdata-file-name\x5d, \x5baria-label\x5d") || []).map((n) => D.cleanNodeLbl(n, cleanFn)).join(" ");
      const lbl = M.normChipStr(D.cleanNodeLbl(chip, cleanFn) + " " + (rmBtn ? D.cleanNodeLbl(rmBtn, cleanFn) : "") + " " + sub) || String(chip.tagName || "").toLowerCase();
      if (lbl) { entries.push(lbl); items.push({ el: chip, rmBtn, label: lbl, primary: D.priOf(chip, rmBtn) || lbl }); }
    }
    for (const btn of Array.from(rootZone.querySelectorAll(D.chipRmSel) || []).filter((el) => okNode(el) && !isClaimed(el))) {
      const p = btn.parentElement || btn.parent, useP = Boolean(p && p !== rootZone && D.queryTop(p, D.chipRmSel, (b) => okNode(b)).length <= 1 && !D.isInj(p) && !D.inExclTree(p) && !p.querySelector?.(".ql-editor, rich-textarea, bard-mode-switcher")), anchor = useP ? p : btn;
      if (!isClaimed(anchor)) { claimed.push(anchor); const lbl = M.normChipStr((useP ? D.cleanNodeLbl(p, cleanFn) + " " : "") + D.cleanNodeLbl(btn, cleanFn)); if (lbl) { entries.push(lbl); items.push({ el: anchor, rmBtn: btn, label: lbl, primary: D.priOf(anchor, btn) }); } }
    }
    for (const nm of D.queryTop(rootZone, D.chipNameSel, (el) => okNode(el) && !isClaimed(el))) { claimed.push(nm); const lbl = D.cleanNodeLbl(nm, cleanFn), rm = nm.parentElement?.querySelector?.(D.chipRmSel) || null; if (lbl) { entries.push(lbl); items.push({ el: nm, rmBtn: rm, label: lbl, primary: D.priOf(nm, rm) }); } }
    if (!entries.length) for (const leaf of Array.from(rootZone.querySelectorAll("span, div, a") || [])) {
      const txt = String(leaf?.textContent || "").trim();
      if (okNode(leaf, true) && !isClaimed(leaf) && !(leaf.children?.length > 0) && txt.length >= 3 && txt.length <= 120 && fileTokenRe.test(txt)) { const lbl = M.normChipStr(txt); claimed.push(leaf); entries.push(lbl); items.push({ el: leaf, rmBtn: null, label: lbl, primary: lbl }); }
    }
    return { topChipCount: entries.length, entries, items };
  };
  const hasUploadAffordanceInDoc = (doc, visFn) => {
    const d = D.docOf(doc), zone = D.getComposerZone(d) || d; if (!d?.querySelectorAll) return false;
    const isHost = (el) => Boolean(el && !D.isInj(el) && !D.inExclTree(el) && !D.shellTags.has(String(el.tagName || "").toUpperCase()) && (D.isFileInputEl(el) || ((Boolean(el.hasAttribute?.("xapfileselectordropzone")) || String(el.tagName || "").toUpperCase() === "FILE-DROP-ZONE") && !el.hidden && String(el.getAttribute?.("aria-hidden") || "").toLowerCase() !== "true")));
    return Array.from(zone.querySelectorAll?.(D.uploadBtnSel) || []).some((el) => D.isEnabledUploadBtn(el, visFn)) || Array.from(d.querySelectorAll(uploadHostSel) || []).some(isHost);
  };
  const collectPriorityDropTargets = (doc, editorEl) => {
    const d = D.docOf(doc), out = [];
    for (const sel of dropPrioritySels) for (const el of Array.from(d?.querySelectorAll?.(sel) || [])) if (el && !D.isInj(el) && !el.hidden && !out.includes(el) && !D.shellTags.has(String(el.tagName || "").toUpperCase()) && !el.closest?.("user-query, model-response, gem-menu, .cdk-overlay-container")) out.push(el);
    if (editorEl && !out.includes(editorEl)) out.push(editorEl);
    return out;
  };
  const isFileUploadInProgress = () => {
    const zone = D.getComposerZone(D.docOf(null));
    return Boolean(zone?.querySelectorAll && Array.from(zone.querySelectorAll(spinSel)).some((sp) => !D.isInj(sp) && !D.inExclTree(sp) && D.isMountedInTray(sp, zone)));
  };
  Object.assign(D, { collectChipsFromDoc, hasUploadAffordanceInDoc });
  return Object.assign(rt, {
    hasUploadAffordance: (docArg) => hasUploadAffordanceInDoc(D.docOf(docArg), rt.isVisibleRect),
    collectPriorityDropTargets, isFileUploadInProgress,
    collectAttachmentChipEntries: () => collectChipsFromDoc(D.docOf(null), rt.isVisibleRect, rt.getCleanElementLabel),
    findMissingFilesInDom: (ns) => {
      if (!ns?.length) return [];
      const { topChipCount, entries } = rt.collectAttachmentChipEntries();
      if (topChipCount === 0 || !entries?.length) { rt._stepVerifiedChips = []; return ns.slice(); }
      rt._stepVerifiedChips = (rt._stepVerifiedChips || []).filter((r) => entries.filter((e) => e === r.entry).length >= r.minCount);
      return rt.findMissingSpecsAgainstChips(ns, entries, rt._stepVerifiedChips);
    },
  });
}

const _CHIP_STAGES = [_installChipNameStage, _installChipMatchStage, _installChipDomCoreStage, _installChipTrayStage];

function _buildSerializedChipSource() {
  const calls = _CHIP_STAGES.map((fn) => "  (" + _NATIVE_FN_TO_STRING.call(fn) + ")(rt);");
  return "function installMainWorldDomFileChipHelper(targetRt) {\n  const rt = targetRt || ((typeof window !== 'undefined' && window) ? (window.__WMC_GEMINI_RUNTIME__ = window.__WMC_GEMINI_RUNTIME__ || {}) : {});\n" + calls.join("\n") + "\n  return rt;\n}";
}

Object.defineProperty(_installChipNameStage, "toString", { configurable: true, value: _buildSerializedChipSource });
const _LOCAL_CHIP_RT = _CHIP_STAGES.reduce((acc, stageFn) => { stageFn(acc); return acc; }, {});

/** Encapsulates generic DOM file-chip matching, tray inspection, and drop-target discovery. */
export class DomFileChipHelper {
  /** Normalizes a filename for attachment trays, wrapping .json and .dot with .txt. */
  static toSafeUploadName(rawName) { return _LOCAL_CHIP_RT.toSafeUploadName(rawName); }

  /** Extracts the lowercase stem of a safe upload filename for chip comparisons. */
  static extractUploadStem(safeName) { return _LOCAL_CHIP_RT.extractUploadStem(safeName); }

  /** Returns true when a rendered attachment chip label matches a normalized spec. */
  static doesChipEntryMatchSpec(chipLabel, spec, opts = null) { return _LOCAL_CHIP_RT.doesChipEntryMatchSpec(chipLabel, spec, opts); }

  /** Returns true when curLabels contains a newly appeared chip matching spec. */
  static hasNewChipForSpec(preLabels, curLabels, spec) { return _LOCAL_CHIP_RT.hasNewChipForSpec(preLabels, curLabels, spec); }

  /** Returns normalized specs from fileNames without a matching chip in chipLabels. */
  static findMissingSpecsAgainstChips(fileNames, chipLabels, stepVerified = null) {
    return _LOCAL_CHIP_RT.findMissingSpecsAgainstChips(fileNames, chipLabels, stepVerified);
  }

  /** Returns true when doc exposes an enabled upload button, file input, or dropzone. */
  static hasUploadAffordanceInDoc(doc = globalThis.document, visFn = null) {
    return _LOCAL_CHIP_RT._chipDom.hasUploadAffordanceInDoc(doc, visFn);
  }

  /** Collects visible attachment chip entries and metadata from doc's composer zone. */
  static collectAttachmentChips(doc = globalThis.document, visFn = null, cleanFn = null) {
    return _LOCAL_CHIP_RT._chipDom.collectChipsFromDoc(doc, visFn, cleanFn);
  }

  /** Collects prioritized dropzone and composer targets from doc for file dispatch. */
  static collectPriorityDropTargets(doc = globalThis.document, editorEl = null) {
    return _LOCAL_CHIP_RT.collectPriorityDropTargets(doc, editorEl);
  }

  /** Returns the self-contained MAIN-world chip-helper bootstrap function. */
  static getMainWorldBootstrap() { return _installChipNameStage; }

  /** Returns the ordered array of native zero-closure MAIN-world stage functions. */
  static getMainWorldBootstraps() { return _CHIP_STAGES.slice(); }

  /** Installs all chip-matching and tray-DOM runtime helpers onto targetRt or window. */
  static installInCurrentContext(targetRt = null) {
    const rt = targetRt || (typeof globalThis.window !== "undefined" && globalThis.window ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {}) : {});
    for (const stageFn of _CHIP_STAGES) stageFn(rt);
    return rt;
  }
}
