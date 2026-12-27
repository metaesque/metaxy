import { DomFileChipHelper } from "./DomFileChipHelper.js";
import { HumanPaceClock } from "./HumanPaceClock.js";
import { UploadSpinnerTimeoutHelper } from "./UploadSpinnerTimeoutHelper.js";

/** Self-contained Chrome MV3 MAIN-world Stage-3 Quill composer, draft guard, and binary/media uploader. */

const _NATIVE_FN_TO_STRING = Function.prototype.toString;

function _installChipMatcherStage(targetRt) {
  return DomFileChipHelper.installInCurrentContext(targetRt);
}

function _installFileTransferStage(targetRt) {
  const lBr = String.fromCharCode(91), rBr = String.fromCharCode(93), KV_TAIL_RE = new RegExp("\\n*\\" + lBr + "WMC-KV\\b" + lBr + "^\\" + rBr + rBr + "*\\" + rBr + "\\s*$", "i");
  const DRAFT_KEY = "wmcGemxDraftRescue_v1", MAX_SLOTS = 10, MIN_CHARS = 8, BIN_EXT_RE = /\.(?:m4a|mp3|wav|mp4|ogg|opus|flac|aac|webm|mov|pdf|png|jpe?g|webp|gif|bmp|ico|zip|gz|tgz|tar|7z|xlsx?|docx?|pptx?|bin)$/i, DEFAULT_BRIDGE_URL = "http://127.0.0.1:8766";
  const BIN_MIMES = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".bmp": "image/bmp", ".ico": "image/x-icon", ".zip": "application/zip", ".gz": "application/gzip", ".tgz": "application/gzip", ".tar": "application/x-tar", ".7z": "application/x-7z-compressed", ".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".aac": "audio/aac", ".wav": "audio/wav", ".ogg": "audio/ogg", ".opus": "audio/opus", ".flac": "audio/flac", ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  const TEXT_EXT_RE = /\.(?:el|sh|bash|zsh|org|meta|log|jsonl|toml|ya?ml|sql|proto|mk|conf|ini|py|js|mjs|cjs|ts|tsx|jsx|dart|md|markdown|txt|text|json|dot|csv|xml|html|css|ics|gitignore)$/i, TEXT_NAME_RE = /^(?:makefile|\.makefile\.inherit|dockerfile|\.gitignore|license|readme)$/i;
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {}), D = rt._chipDom, M = rt._chipMatch;
  const cleanStr = (s) => String(s ?? "").replace(/[\u200b\ufeff]/g, ""), normDraft = (s) => cleanStr(s).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const normBotKey = (s) => { const base = cleanStr(s).replace(KV_TAIL_RE, ""); return rt._quillHelpers?.stripListMd ? rt._quillHelpers.stripListMd(base) : normDraft(base); };
  const readLiveEd = (ed) => rt._quillHelpers?.readEdDom ? rt._quillHelpers.readEdDom(ed) : cleanStr(rt.getEditorPlainText ? rt.getEditorPlainText(ed) : (ed?.innerText ?? ed?.textContent ?? ""));
  const markDispatched = (rawSpec, via) => { const sp = M.normSpec(rawSpec), k = sp.safeName.toLowerCase(); if (!k) return; rt._dispatchedTransfers = rt._dispatchedTransfers || {}; rt._dispatchedTransfers[k] = { safeName: sp.safeName, stem: sp.stem, via: String(via || "dispatch"), ts: D.nowTs() }; };
  const hasDispatchedFileTransfer = (rawSpec) => { const k = rawSpec && rt._dispatchedTransfers ? M.normSpec(rawSpec).safeName.toLowerCase() : ""; return Boolean(k && rt._dispatchedTransfers[k]); }, getDispatchedFileTransfers = () => Object.values(rt._dispatchedTransfers || {});
  const isBinarySpec = (f) => { const nm = String(f && typeof f === "object" ? f.safeName || f.uploadName || f.upload_name || f.name || f.rel_path || "" : f || "").trim(); if (BIN_EXT_RE.test(nm)) return true;
    if (!f || typeof f !== "object") return false; const mime = String(f.mimeType || f.mime_type || f.file?.type || f.blob?.type || "").trim().toLowerCase(), leaf = nm.replace(/\\/g, "/").split("/").pop();
    return Boolean((mime && !mime.startsWith("text/") && !TEXT_EXT_RE.test(leaf) && !TEXT_NAME_RE.test(leaf) && !/^application\/(?:json|javascript|ecmascript|xml|x-sh|x-shellscript|x-yaml|toml|x-elisp)/.test(mime)) || f.is_binary || f.isBinary || f.raw_url || f.rawUrl || f.encoding === "base64" || f.isBase64 || f.bytes instanceof Uint8Array || f.content instanceof Uint8Array || f.blob || f.file); };
  const estimateSpecBytes = (f) => { if (!f || typeof f !== "object") return 0; const direct = Number(f.bytes ?? f.size ?? f.size_bytes ?? f.sizeBytes ?? f.file?.size ?? f.blob?.size ?? f.bytes?.byteLength ?? f.content?.byteLength ?? f.content?.size ?? 0);
    if (Number.isFinite(direct) && direct > 0) return direct; const len = typeof f.content === "string" ? f.content.length : (typeof f.base64 === "string" ? f.base64.length : 0); return (f.encoding === "base64" || f.isBase64) ? Math.floor(len * 0.75) : len; };
  const orderUploadSpecs = (specs) => (Array.isArray(specs) ? specs : []).map((f, idx) => { const sp = M.normSpec(f), bin = isBinarySpec(sp), bytes = estimateSpecBytes(sp); return { sp, idx, rank: !bin ? (bytes >= 1048576 ? 1 : 0) : 2 }; }).sort((a, b) => (a.rank - b.rank) || (a.idx - b.idx)).map((x) => x.sp);
  const getDraftRescueRing = () => { try { const raw = (win?.localStorage || globalThis?.localStorage)?.getItem?.(DRAFT_KEY), arr = raw ? JSON.parse(raw) : null; if (Array.isArray(arr)) return arr.filter((x) => x && typeof x.text === "string" && x.text.trim().length >= MIN_CHARS).slice(0, MAX_SLOTS); } catch (_) {} return Array.isArray(rt._draftRescueRing) ? rt._draftRescueRing.slice(0, MAX_SLOTS) : []; };
  const writeDraftRing = (items) => { const out = items.slice(0, MAX_SLOTS); rt._draftRescueRing = out; try { (win?.localStorage || globalThis?.localStorage)?.setItem?.(DRAFT_KEY, JSON.stringify(out)); } catch (_) {} return out; };
  const snapshotDraftToRescueBuffer = (edOrText = null, reason = "mutation") => { const raw = typeof edOrText === "string" ? edOrText : readLiveEd(edOrText || rt.getPromptEditor?.()), cleaned = cleanStr(raw).replace(/\r\n?/g, "\n").trim(); if (cleaned.length < MIN_CHARS) return null;
    const entry = { text: cleaned, ts: D.nowTs(), reason: String(reason || "mutation") }, prev = getDraftRescueRing().filter((it) => normDraft(it.text) !== normDraft(cleaned)); writeDraftRing([entry].concat(prev)); rt._draftRestoreCursor = 0; return entry; };
  const recordBotPrompt = (rawText, edAfter = null) => { const list = Array.isArray(rt._botPromptKeys) ? rt._botPromptKeys.slice() : []; for (const cand of [normBotKey(rawText), edAfter ? normBotKey(readLiveEd(edAfter)) : ""]) if (cand && !list.includes(cand)) list.unshift(cand); rt._botPromptKeys = list.slice(0, 24); };
  const doesDraftMatchBotPrompt = (ed = null, explicitExpected = "") => { const tEd = ed || rt.getPromptEditor?.(), domKey = tEd ? normBotKey(readLiveEd(tEd)) : ""; return Boolean(domKey && ((Array.isArray(rt._botPromptKeys) && rt._botPromptKeys.includes(domKey)) || (explicitExpected && normBotKey(explicitExpected) === domKey))); };
  const isHumanDraftInEditor = (ed = null, expectedExisting = "") => { const tEd = ed || rt.getPromptEditor?.(); return Boolean(tEd && cleanStr(readLiveEd(tEd)).trim() && !doesDraftMatchBotPrompt(tEd, expectedExisting)); };
  const isColdZeroTurnDoc = (d) => !D.docOf(d)?.querySelector?.("user-query, model-response") && (rt.getUserQueryElements?.()?.length || 0) === 0 && (rt.getModelResponses?.()?.length || 0) === 0;
  const waitForUploadAffordance = async (maxMs = 4000, pollMs = 120, docArg = null) => { const cap = Math.max(0, Number(maxMs) || 0), step = Math.max(10, Number(pollMs) || 120), t0 = D.nowTs(); while (true) { rt.dismissWellnessBreakModal?.(docArg); const ok = rt.hasUploadAffordance(docArg), el = Math.max(0, D.nowTs() - t0); if (ok || el >= cap) return { ok, waitedMs: el }; await D.sleepMs(Math.min(step, Math.max(10, cap - el))); } };
  const waitForEditorReady = async (optsOrMs = 15000) => {
    const opts = typeof optsOrMs === "number" ? { maxWaitMs: optsOrMs } : (optsOrMs || {}), maxWaitMs = Number.isFinite(Number(opts.maxWaitMs)) ? Math.max(0, Number(opts.maxWaitMs)) : 15000, pollMs = Math.max(10, Number(opts.pollMs) || 200), start = D.nowTs(), wantUp = Boolean(opts.waitForUploadAffordance || opts.forUpload), settleMs = Number.isFinite(Number(opts.coldHydrationSettleMs)) ? Math.max(0, Number(opts.coldHydrationSettleMs)) : 120;
    while (true) {
      rt.dismissWellnessBreakModal?.(); const ed = rt.getPromptEditor?.();
      if (ed && ed.isConnected !== false && String(ed.getAttribute?.("contenteditable") || "true").toLowerCase() !== "false" && D.isVis(ed)) {
        let affReady = rt.hasUploadAffordance(); if (!affReady && wantUp) affReady = (await waitForUploadAffordance(Math.min(Math.max(0, maxWaitMs - Math.max(0, D.nowTs() - start)), Number.isFinite(Number(opts.affordanceWaitMs)) ? Math.max(0, Number(opts.affordanceWaitMs)) : 4000), Math.min(pollMs, 150))).ok;
        if (settleMs > 0 && isColdZeroTurnDoc(null)) { const rem = Math.max(0, maxWaitMs - Math.max(0, D.nowTs() - start)); if (rem > 0) await D.sleepMs(Math.min(settleMs, rem)); if (wantUp && affReady) rt.__coldUploadHydratedAt = D.nowTs(); }
        const postEd = rt.getPromptEditor?.() || ed; if (postEd && postEd.isConnected !== false && D.isVis(postEd)) return { ok: true, waitedMs: Math.max(0, D.nowTs() - start), uploadAffordanceReady: affReady, pageState: rt.getPageState?.() || "IDLE" };
      }
      const elapsed = Math.max(0, D.nowTs() - start); if (elapsed >= maxWaitMs) return { ok: false, waitedMs: elapsed, pageState: rt.getPageState?.() || "IDLE", error: "Timed out after " + maxWaitMs + "ms waiting for Gemini .ql-editor." };
      await D.sleepMs(Math.min(pollMs, Math.max(10, maxWaitMs - elapsed)));
    }
  };
  const inferUploadMime = (sName, explicitMime, isB64) => {
    const leaf = String(sName || "").replace(/\\/g, "/").split("/").pop().trim(), low = leaf.toLowerCase(), dot = low.lastIndexOf("."), ext = dot > 0 ? low.slice(dot) : "", cleanExp = String(explicitMime || "").split(";")[0].trim().toLowerCase();
    if (ext && BIN_MIMES[ext]) return BIN_MIMES[ext];
    if (TEXT_EXT_RE.test(low) || TEXT_NAME_RE.test(low)) return "text/plain";
    if (!isB64 && (!ext || (low.startsWith(".") && low.indexOf(".", 1) < 0) || !cleanExp || cleanExp === "application/octet-stream" || cleanExp.startsWith("text/") || /^application\/(?:json|javascript|ecmascript|xml|x-sh|x-shellscript|x-yaml|toml|x-elisp)/.test(cleanExp))) return "text/plain";
    return cleanExp || (isB64 ? "application/octet-stream" : "text/plain");
  };
  const resolveRawFileUrl = (f, opts = null) => { const rawRoute = String(f?.raw_url || f?.rawUrl || "").trim(), rel = String(f?.rel_path || f?.relPath || f?.path || "").trim().replace(/^\/+/, ""), base = String(opts?.bridgeBaseUrl || f?.bridgeBaseUrl || DEFAULT_BRIDGE_URL).trim().replace(/\/+$/, "") || DEFAULT_BRIDGE_URL; return (!rawRoute && !rel) ? "" : (/^https?:\/\//i.test(rawRoute) ? rawRoute : (rawRoute ? base + (rawRoute.startsWith("/") ? rawRoute : "/" + rawRoute) : base + "/raw-file?rel_path=" + rel.split("/").filter(Boolean).map((s) => encodeURIComponent(s)).join("/"))); };
  const hydrateRawBinarySpec = async (f, opts = null) => { if (!f || typeof f !== "object" || !isBinarySpec(f)) return f; const w = win || globalThis, BCls = w?.Blob || globalThis.Blob, url = resolveRawFileUrl(f, opts);
    if (!url || f.file || f.blob || f.bytes instanceof Uint8Array || f.content instanceof Uint8Array || (typeof BCls === "function" && f.content instanceof BCls) || (typeof f.content === "string" && f.content.length > 0) || (typeof f.base64 === "string" && f.base64.length > 0)) return f;
    const fetchHost = typeof w?.fetch === "function" ? w : globalThis, fetchFn = typeof opts?.fetchFn === "function" ? opts.fetchFn : (typeof fetchHost?.fetch === "function" ? fetchHost.fetch.bind(fetchHost) : null);
    if (typeof fetchFn !== "function") throw new Error("ATTACHMENT_FAILED: Direct /raw-file fetch unavailable for " + (f.safeName || f.name || url) + ".");
    const resp = await fetchFn(url); if (!resp || !resp.ok) throw new Error("ATTACHMENT_FAILED: Direct /raw-file fetch failed (HTTP " + (resp?.status || 0) + ") for " + (f.safeName || f.name || url) + ".");
    const u8 = new Uint8Array(await resp.arrayBuffer()), hdrMime = String(resp.headers?.get?.("content-type") || "").split(";")[0].trim(), mime = inferUploadMime(f.safeName || f.uploadName || f.upload_name || f.name || f.rel_path || "", f.mimeType || f.mime_type || (hdrMime && hdrMime !== "application/octet-stream" ? hdrMime : ""), true);
    return Object.assign({}, f, { bytes: u8, size_bytes: u8.byteLength, mimeType: mime, mime_type: mime, is_binary: true }); };
  const buildSpecDt = (specs) => {
    const w = win || globalThis, DT = w?.DataTransfer || globalThis.DataTransfer, FCls = w?.File || globalThis.File, BCls = w?.Blob || globalThis.Blob, aHost = typeof w?.atob === "function" ? w : globalThis, decB64 = typeof aHost?.atob === "function" ? (s) => aHost.atob(s) : null;
    const fl = [], dt = typeof DT === "function" ? new DT() : { files: fl, items: { add: (f) => fl.push(f) } }, oneList = Array.isArray(specs) ? specs.slice(0, 1) : (specs ? [specs] : []);
    for (const f of oneList) {
      const sName = f.safeName || rt.toSafeUploadName(f.uploadName || f.upload_name || f.name), isB64 = Boolean(f.encoding === "base64" || f.isBase64), rawBin = f.file || f.blob || (f.bytes instanceof Uint8Array ? f.bytes : null) || ((typeof BCls === "function" && f.content instanceof BCls) || f.content instanceof Uint8Array ? f.content : null);
      const mime = inferUploadMime(sName, f.mimeType || f.mime_type || rawBin?.type, Boolean(isB64 || rawBin || f.is_binary || f.isBinary));
      let body = rawBin || String(f.content ?? ""); if (!rawBin && isB64 && decB64) { const bin = decB64(String(f.content || f.base64 || "")), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); body = u8; }
      const fObj = typeof FCls === "function" ? (f.file instanceof FCls && f.file.name === sName && (!mime || f.file.type === mime) ? f.file : new FCls([body], sName, { type: mime, lastModified: D.nowTs() })) : (f.file && f.file.name === sName ? f.file : { name: sName, size: body?.size ?? body?.byteLength ?? body?.length ?? 0, type: mime });
      if (dt.items?.add) dt.items.add(fObj); else if (Array.isArray(dt.files)) dt.files.push(fObj);
    } return dt;
  };
  const clearFileInput = (inp) => { if (!inp) return; try { inp.multiple = false; inp.removeAttribute?.("multiple"); } catch (_) {} try { inp.value = ""; } catch (_) {} };
  const findFileInput = (doc, composerOnly = false, skipNode = null) => { const zone = D.getComposerZone(doc), all = Array.from(zone?.querySelectorAll?.("input\x5btype='file'\x5d") || []).concat(Array.from(doc?.querySelectorAll?.("input\x5btype='file'\x5d") || []));
    const valid = all.filter((el, i, a) => a.indexOf(el) === i && el?.isConnected !== false && D.isFileInputEl(el) && (!composerOnly || Boolean(el.closest?.("input-container, uploader, xap-file-uploader, file-drop-zone, \x5bxapfileselectordropzone\x5d, .input-area, .input-area-container, chat-input") || (zone && zone !== doc?.body && zone.contains?.(el)))));
    return valid.find((el) => el !== skipNode) || valid[0] || null; };
  const assignInputFiles = (inp, dt, w) => { const EvtCls = w?.Event || globalThis.Event; if (!D.isFileInputEl(inp) || !dt?.files || dt.files.length !== 1) return false; try { clearFileInput(inp); inp.files = dt.files; if (typeof EvtCls === "function") for (const t of ["input", "change"]) inp.dispatchEvent?.(new EvtCls(t, { bubbles: true, cancelable: true, composed: true })); return true; } catch (_) { return false; } };
  const mountAndAssignFileInput = async (doc, editorEl, dt, pollStep, step1Inp, w) => {
    let inp = findFileInput(doc, false, step1Inp), openedUi = false; const zone = D.getComposerZone(doc) || doc, upBtn = !inp ? Array.from(zone?.querySelectorAll?.(D.uploadBtnSel) || []).find((el) => D.isEnabledUploadBtn(el)) : null;
    if (!inp && upBtn) {
      openedUi = true; if (rt.dispatchRealCoordinateClick) rt.dispatchRealCoordinateClick(upBtn); else upBtn.click?.(); await D.sleepMs(Math.min(100, pollStep)); inp = findFileInput(doc, false, step1Inp);
      const isLoc = (el) => { const lb = D.cleanNodeLbl(el, rt.getCleanElementLabel); return !D.isInj(el) && !D.isDisabledNode(el) && D.isVis(el) && /\b(?:upload\s+(?:a\s+)?files?|from\s+(?:computer|device)|local\s+files?|attach\s+files?)\b/i.test(lb) && !/\b(?:drive|photos?|camera|folder|github)\b/i.test(lb); };
      const menuItem = !inp ? Array.from(doc?.querySelectorAll?.('.cdk-overlay-container \x5brole="menuitem"\x5d, .cdk-overlay-container button, \x5brole="menu"\x5d \x5brole="menuitem"\x5d, \x5brole="menu"\x5d button') || []).find(isLoc) : null;
      if (menuItem) { if (rt.dispatchRealCoordinateClick) rt.dispatchRealCoordinateClick(menuItem); else menuItem.click?.(); await D.sleepMs(Math.min(100, pollStep)); inp = findFileInput(doc, false, step1Inp); }
    }
    const chosenInp = inp || step1Inp, ok = assignInputFiles(chosenInp, dt, w), KeyCls = w?.KeyboardEvent || globalThis.KeyboardEvent, menuEl = doc?.querySelector?.('.cdk-overlay-container \x5brole="menu"\x5d, .cdk-overlay-container .mat-mdc-menu-panel, .cdk-overlay-backdrop');
    if ((openedUi || menuEl) && typeof KeyCls === "function") { const esc = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true, composed: true }; for (const k of ["keydown", "keyup"]) (menuEl || doc?.activeElement || doc?.body || editorEl)?.dispatchEvent?.(new KeyCls(k, esc)); } return ok;
  };
  return Object.assign(rt, { _transferHelpers: { isColdZeroTurnDoc, isBinarySpec, inferUploadMime, estimateSpecBytes, orderUploadSpecs, resolveRawFileUrl, hydrateRawBinarySpec, buildSpecDt, clearFileInput, findFileInput, assignInputFiles, mountAndAssignFileInput, normDraft, writeDraftRing, markDispatched }, orderSpecsForUpload: orderUploadSpecs, waitForUploadAffordance, waitForEditorReady, snapshotDraftToRescueBuffer, getDraftRescueRing, recordBotPrompt, doesDraftMatchBotPrompt, isHumanDraftInEditor, hasDispatchedFileTransfer, getDispatchedFileTransfers });
}

function _installAttachFilesStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {}), D = rt._chipDom, T = rt._transferHelpers, M = rt._chipMatch, S = rt._spinnerTimeout, DEFAULT_ACCEPT_POLL_MS = 5000;
  const rawFindMissing = rt._rawFindMissingFilesInDom || rt.findMissingFilesInDom; rt._rawFindMissingFilesInDom = rawFindMissing; const findMissingFilesInDom = (ns) => { const miss = rawFindMissing ? rawFindMissing(ns) : (ns || []).slice(); if (ns?.length > 0 && miss.length === 0) M.clearStageBanner(D.docOf(null)); return miss; };
  const scaleSpecTiming = (spec, baseOpts, s1Ms, acceptMs) => {
    const isBin = Boolean(T.isBinarySpec?.(spec)), mb = (Number(T.estimateSpecBytes?.(spec)) || 0) / 1048576; if (!isBin && mb < 1) return { effOpts: baseOpts, s1: s1Ms, acc: acceptMs, isBin: false };
    const acc = Math.min(60000, Math.max(acceptMs, Math.round((baseOpts.acceptedDispatchPollMs !== undefined ? acceptMs : 8000) + mb * 2500))), upCap = Math.min(180000, Math.max(Number(baseOpts.uploadTimeoutMs) || 45000, Math.round(45000 + mb * 6000)));
    const postMs = baseOpts.postSpinnerSettleMs !== undefined && mb < 1 ? Math.max(0, Number(baseOpts.postSpinnerSettleMs)) : Math.min(20000, Math.max(Number(baseOpts.postSpinnerSettleMs) || 0, Math.round(2500 + mb * 1000))), s1 = baseOpts.pastePollMs === undefined && baseOpts.initialPollMs === undefined && mb >= 1 ? Math.min(12000, Math.round(s1Ms + mb * 600)) : s1Ms;
    return { effOpts: Object.assign({}, baseOpts, { uploadTimeoutMs: upCap, postSpinnerSettleMs: postMs }), s1, acc, isBin: true }; };
  const pollTrayWindow = async (targetSpecs, minChips, winMs, pollStep, fastOnUpload = false, stepSpec = null, preEntries = null, postSpinMs = 0) => { const t0 = D.nowTs(); let sawSpin = false, spinEndTs = 0; while (true) {
      const tray = rt.collectAttachmentChipEntries(); if (stepSpec && preEntries) rt.recordStepVerifiedChip?.(preEntries, tray.entries, stepSpec);
      const missing = rt.findMissingFilesInDom(targetSpecs), up = Boolean(rt.isFileUploadInProgress?.()), now = D.nowTs(), elapsed = Math.max(0, now - t0);
      if (up) { sawSpin = true; spinEndTs = 0; } else if (sawSpin && !spinEndTs) spinEndTs = now; const effWin = spinEndTs > 0 && postSpinMs > 0 ? Math.max(winMs, (spinEndTs - t0) + postSpinMs) : winMs;
      if (((missing.length === 0 && tray.topChipCount >= minChips && !up) || (fastOnUpload && up)) || elapsed >= effWin) return { missing, tray, up, sawSpin }; await D.sleepMs(Math.min(pollStep, Math.max(10, effWin - elapsed))); } };
  const observePasteWindow = async (zone, targetSpecs, minChips, s1Ms, settleMs, acceptMs, pollStep, fastOnUp, spec, preChips, preEntries, accepted0, postSpinMs, w) => {
    let mutated = false, obs = null; const MO = w?.MutationObserver || globalThis.MutationObserver, cnt = () => zone?.querySelectorAll?.("*")?.length || 0, n0 = cnt();
    try { if (zone && typeof MO === "function") { try { obs = new MO(() => { mutated = true; }); obs.observe(zone, { childList: true, subtree: true, attributes: true }); } catch (_) { try { obs?.disconnect?.(); } catch (_e) {} obs = null; } }
      let cur = await pollTrayWindow(targetSpecs, minChips, accepted0 ? Math.max(acceptMs, s1Ms) : s1Ms, pollStep, fastOnUp, spec, preEntries, postSpinMs);
      const hit = () => Boolean(cur.up || cur.sawSpin || cur.tray.topChipCount > preChips || rt.isFileUploadInProgress()), extra = (mutated || cnt() !== n0) ? Math.max(settleMs, 1500) : settleMs;
      if (!accepted0 && !hit() && extra > 0) cur = await pollTrayWindow(targetSpecs, minChips, extra, pollStep, fastOnUp, spec, preEntries, postSpinMs); return { cur, accepted: Boolean(accepted0 || hit()) };
    } finally { try { obs?.disconnect?.(); } catch (_) {} obs = null; } };
  const dispatchPriorityDrops = async (doc, editorEl, dt, targetSpecs, minChips, preChips, preEntries, stepSpec, step2Ms, acceptMs, fastOnUp, pollStep, postSpinMs, w) => {
    const DragCls = w?.DragEvent || globalThis.DragEvent, targets = rt.collectPriorityDropTargets(doc, editorEl), t0 = D.nowTs(); let accepted = false;
    if (typeof DragCls !== "function" || !targets.length) return { missing: rt.findMissingFilesInDom(targetSpecs), tray: rt.collectAttachmentChipEntries(), up: false, sawSpin: false, accepted };
    for (const tgt of targets) { if (typeof tgt?.dispatchEvent !== "function") continue; let dropEv = null; for (const nm of ["dragenter", "dragover", "drop"]) { const ev = new DragCls(nm, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt }); if (nm === "drop") dropEv = ev; tgt.dispatchEvent(ev); }
      if (dropEv?.defaultPrevented || rt.collectAttachmentChipEntries().topChipCount > preChips || rt.isFileUploadInProgress()) { accepted = true; T.markDispatched(stepSpec, "drop"); break; } }
    const polled = await pollTrayWindow(targetSpecs, minChips, accepted ? Math.max(acceptMs, step2Ms) : Math.max(0, step2Ms - Math.max(0, D.nowTs() - t0)), pollStep, fastOnUp, stepSpec, preEntries, postSpinMs);
    if (!accepted && (polled.up || polled.sawSpin || polled.tray.topChipCount > preChips)) { accepted = true; T.markDispatched(stepSpec, "drop"); } return Object.assign({}, polled, { accepted }); };
  const settleActiveUploadSpinner = async (targetSpecs, minChips, opts, pollStep, stepSumMs, stepSpec = null, preEntries = null, sawSpinBefore = false) => {
    const syncTray = () => { const tr = rt.collectAttachmentChipEntries(); if (stepSpec && preEntries) rt.recordStepVerifiedChip?.(preEntries, tr.entries, stepSpec); return tr; };
    const upCap = S ? S.resolveTimeoutMs(opts) : (Number(opts.spinnerTimeoutMs || opts.uploadTimeoutMs) || 25000); let sawSpin = Boolean(sawSpinBefore || rt.isFileUploadInProgress());
    if (opts.waitForUploadComplete !== false) { const spWait = S ? await S.waitForSpinnerOrTimeout(upCap, pollStep * 2, sawSpin) : { timedOut: false, sawSpin, timeoutMs: upCap }; sawSpin = Boolean(sawSpin || spWait.sawSpin);
      if (spWait.timedOut) return { spinnerPending: false, spinnerTimedOut: true, timeoutMs: spWait.timeoutMs };
      const tr = syncTray(), postMs = Number.isFinite(Number(opts.postSpinnerSettleMs)) ? Math.max(0, Number(opts.postSpinnerSettleMs)) : (sawSpin || stepSumMs > 0 ? 1200 : 0), qMs = Number.isFinite(Number(opts.perFileQuiescenceMs)) ? Math.max(0, Number(opts.perFileQuiescenceMs)) : (sawSpin || stepSumMs > 0 ? 150 : 0), q0 = D.nowTs();
      if (postMs > 0 && (rt.findMissingFilesInDom(targetSpecs).length > 0 || tr.topChipCount < minChips)) await pollTrayWindow(targetSpecs, minChips, postMs, pollStep, false, stepSpec, preEntries, postMs);
      while (qMs > 0 && D.nowTs() - q0 < qMs) { if (rt.isFileUploadInProgress()) { const qW = S ? await S.waitForSpinnerOrTimeout(upCap, pollStep, true) : { timedOut: false, timeoutMs: upCap }; syncTray(); if (qW.timedOut) return { spinnerPending: false, spinnerTimedOut: true, timeoutMs: qW.timeoutMs }; break; } await D.sleepMs(Math.min(75, qMs)); syncTray(); }
      return { spinnerPending: false, spinnerTimedOut: false, timeoutMs: upCap }; }
    if (!sawSpin) return { spinnerPending: false, spinnerTimedOut: false, timeoutMs: upCap }; const graceCap = Number.isFinite(Number(opts.spinnerGraceMs)) ? Math.max(0, Number(opts.spinnerGraceMs)) : 6000, tGrace = D.nowTs();
    while (D.nowTs() - tGrace < graceCap && rt.isFileUploadInProgress()) { sawSpin = true; const tr = syncTray(); if (rt.findMissingFilesInDom(targetSpecs).length === 0 && tr.topChipCount >= minChips) return { spinnerPending: false, spinnerTimedOut: false, timeoutMs: upCap }; await D.sleepMs(Math.min(250, pollStep * 2)); }
    const trEnd = syncTray(), postNoWait = Number.isFinite(Number(opts.postSpinnerSettleMs)) ? Math.max(0, Number(opts.postSpinnerSettleMs)) : Math.min(1200, Math.max(600, graceCap));
    if (!rt.isFileUploadInProgress() && postNoWait > 0 && (rt.findMissingFilesInDom(targetSpecs).length > 0 || trEnd.topChipCount < minChips)) await pollTrayWindow(targetSpecs, minChips, postNoWait, pollStep, false, stepSpec, preEntries, postNoWait);
    return { spinnerPending: Boolean(rt.isFileUploadInProgress() && opts.allowActiveSpinnerOnNoWait !== false), spinnerTimedOut: false, timeoutMs: upCap }; };
  const runLadderStep = async (spec, expectedSpecs, minChips, effOpts, doc, editor, s1Ms, pSettleMs, s2Ms, s3Ms, acceptMs, pollStep, restoreFn, prevInp, w) => {
    const upCap = S ? S.resolveTimeoutMs(effOpts) : (Number(effOpts.spinnerTimeoutMs || effOpts.uploadTimeoutMs) || 25000), fastOnUp = effOpts.waitForUploadComplete === false, pSpinMs = fastOnUp ? 0 : (Number.isFinite(Number(effOpts.postSpinnerSettleMs)) ? Math.max(0, Number(effOpts.postSpinnerSettleMs)) : 1200);
    const attemptOnce = async ({ isRetry = false } = {}) => {
      const preW = (!isRetry && S) ? await S.waitForSpinnerOrTimeout(upCap, pollStep * 2, false) : { timedOut: false, sawSpin: false }; if (preW.timedOut && S) S.clearWedgedUploadChips(doc, expectedSpecs);
      let sawSpin = Boolean(preW.sawSpin); const preSnap = rt.collectAttachmentChipEntries(), preChips = preSnap.topChipCount, preEntries = preSnap.entries.slice();
      if (rt.findMissingFilesInDom(expectedSpecs).length === 0 && preChips >= expectedSpecs.length && !rt.isFileUploadInProgress()) return { spinnerPending: false, spinnerTimedOut: false, usedInp: null, sawSpin };
      if (prevInp) T.clearFileInput(prevInp); const effSpec = T.hydrateRawBinarySpec ? await T.hydrateRawBinarySpec(spec, effOpts) : spec; const dt = T.buildSpecDt([effSpec]), step1Inp = T.findFileInput(doc, true, prevInp?.isConnected === false ? prevInp : null), ClipCls = w?.ClipboardEvent || globalThis.ClipboardEvent;
      w?.focus?.(); (rt.getPromptEditor?.() || editor)?.focus?.(); const usedDirectInp = Boolean(step1Inp && T.assignInputFiles(step1Inp, dt, w));
      const pasteEv = !usedDirectInp && typeof ClipCls === "function" ? new ClipCls("paste", { bubbles: true, cancelable: true, composed: true, clipboardData: dt }) : null; if (pasteEv) (rt.getPromptEditor?.() || editor)?.dispatchEvent?.(pasteEv);
      let accepted = Boolean(usedDirectInp || pasteEv?.defaultPrevented || rt.isFileUploadInProgress()), cur = (usedDirectInp || !pasteEv) ? await pollTrayWindow(expectedSpecs, minChips, accepted ? Math.max(acceptMs, s1Ms) : s1Ms, pollStep, fastOnUp, spec, preEntries, pSpinMs) : null;
      if (!cur) { const pOut = await observePasteWindow(D.getComposerZone(doc), expectedSpecs, minChips, s1Ms, pSettleMs, acceptMs, pollStep, fastOnUp, spec, preChips, preEntries, accepted, pSpinMs, w); cur = pOut.cur; accepted = pOut.accepted; }
      sawSpin = Boolean(sawSpin || cur.sawSpin || cur.up || rt.isFileUploadInProgress()); if (accepted || cur.up || cur.sawSpin || cur.tray.topChipCount > preChips || rt.isFileUploadInProgress()) { accepted = true; T.markDispatched(spec, usedDirectInp ? "input:step1" : "paste:step1"); }
      await restoreFn(); const needStep = () => !accepted && (rt.findMissingSpecsAgainstChips(expectedSpecs, cur.tray.entries, rt._stepVerifiedChips).length > 0 || cur.tray.topChipCount < minChips) && cur.tray.topChipCount <= preChips && !rt.isFileUploadInProgress();
      if (needStep() && effOpts.maxRetryDrops !== 0) { cur = await dispatchPriorityDrops(doc, rt.getPromptEditor?.() || editor, dt, expectedSpecs, minChips, preChips, preEntries, spec, s2Ms, acceptMs, fastOnUp, pollStep, pSpinMs, w); accepted = Boolean(cur.accepted); sawSpin = Boolean(sawSpin || cur.sawSpin || cur.up); await restoreFn(); }
      if (needStep() && effOpts.enableFileInputFallback !== false) { if (await T.mountAndAssignFileInput(doc, rt.getPromptEditor?.() || editor, dt, pollStep, usedDirectInp ? step1Inp : null, w)) { accepted = true; T.markDispatched(spec, "input:step3"); const s3Cur = await pollTrayWindow(expectedSpecs, minChips, Math.max(acceptMs, s3Ms), pollStep, fastOnUp, spec, preEntries, pSpinMs); sawSpin = Boolean(sawSpin || s3Cur.sawSpin || s3Cur.up); } await restoreFn(); }
      const spinOut = await settleActiveUploadSpinner(expectedSpecs, minChips, effOpts, pollStep, s1Ms + s2Ms + s3Ms, spec, preEntries, sawSpin); if (!spinOut.spinnerPending && !spinOut.spinnerTimedOut) { T.clearFileInput(step1Inp || T.findFileInput(doc, false, null)); rt.pruneDuplicateAttachmentChips?.(doc, expectedSpecs); }
      await restoreFn(); return { spinnerPending: spinOut.spinnerPending, spinnerTimedOut: spinOut.spinnerTimedOut, timeoutMs: spinOut.timeoutMs, usedInp: step1Inp, accepted, sawSpin }; };
    if (!S?.runWithSpinnerTimeoutRetry) return await attemptOnce(); const rOut = await S.runWithSpinnerTimeoutRetry({ doc, targetSpecs: [spec], maxRetries: effOpts.spinnerTimeoutRetries ?? 1, spinnerTimeoutMs: upCap, settleDelayMs: Math.min(100, pollStep), onAttempt: attemptOnce, onCleared: async () => { await restoreFn(); } });
    if (!rOut.ok && rOut.timedOut) throw new Error(rOut.error); return rOut.result; };
  const attachOrStageFiles = async (fileSpecs, opts = {}) => {
    rt.dismissWellnessBreakModal?.(); if (typeof opts?.prompt === "string" && opts.prompt.trim()) { const preEd = rt.getPromptEditor?.(); if (preEd) await rt.populatePromptEditor(preEd, opts.prompt, undefined, { appendIfNonEmpty: !opts.shouldSend, replaceDraft: Boolean(opts.replaceDraft), expectedExistingPrompt: opts.expectedExistingPrompt || "" }); }
    if (!fileSpecs?.length) return 0; const doc = D.docOf(null), normList = T.orderUploadSpecs ? T.orderUploadSpecs(fileSpecs) : fileSpecs.map((f) => M.normSpec(f)); rt.pruneDuplicateAttachmentChips?.(doc, normList); let tray = rt.collectAttachmentChipEntries();
    if (rt.findMissingFilesInDom(normList).length === 0 && tray.topChipCount >= normList.length && !rt.isFileUploadInProgress()) { M.clearStageBanner(doc); return normList.length; }
    if (!opts?.preserveDispatchedTransfers) rt._dispatchedTransfers = {}; const editor = rt.getPromptEditor?.(); if (!editor) throw new Error("Could not locate Gemini prompt editor box.");
    const liveBefore = String(rt._quillHelpers?.readEdDom?.(editor) || rt.getEditorPlainText?.(editor) || ""), savedPrompt = liveBefore.trim() ? liveBefore : ((typeof opts?.prompt === "string" && opts.prompt.trim()) ? opts.prompt : String(opts?.preservePromptText || ""));
    const restorePrompt = async () => { const curEd = savedPrompt.trim() ? (rt.getPromptEditor?.() || editor) : null; if (curEd && !String(rt.getEditorPlainText?.(curEd) || "").trim()) { try { await rt.populatePromptEditor(curEd, savedPrompt, undefined, { forceReplace: true, skipSnapshot: true }); } catch (_) {} } };
    const w = win || globalThis, pollStep = Math.max(10, Number(opts.pollIntervalMs) || 150), affWait = Number.isFinite(Number(opts.affordanceWaitMs)) ? Math.max(0, Number(opts.affordanceWaitMs)) : 4000, coldBeat = Number.isFinite(Number(opts.coldHydrationSettleMs)) ? Math.max(0, Number(opts.coldHydrationSettleMs)) : (affWait > 0 ? 120 : 0);
    if (affWait > 0 && !rt.hasUploadAffordance(doc)) await rt.waitForUploadAffordance(affWait, Math.min(pollStep, 120), doc); if (coldBeat > 0 && T.isColdZeroTurnDoc(doc) && (!rt.__coldUploadHydratedAt || D.nowTs() - rt.__coldUploadHydratedAt > 2000)) { await D.sleepMs(coldBeat); rt.__coldUploadHydratedAt = D.nowTs(); }
    rt.stateMonitor?.recordTransition?.(rt.PAGE_STATES?.UPLOADING || "UPLOADING"); const customS1 = opts.pastePollMs !== undefined || opts.initialPollMs !== undefined, s1Ms = Number(opts.pastePollMs ?? opts.initialPollMs ?? 2400) || 0, pSettleMs = Number.isFinite(Number(opts.postPasteSettleMs)) ? Math.max(0, Number(opts.postPasteSettleMs)) : (customS1 ? 0 : 1100);
    const s2Ms = Number(opts.dropPollMs ?? opts.retryPollMs ?? 1500) || 0, s3Ms = Number(opts.inputPollMs ?? opts.retryPollMs ?? opts.initialPollMs ?? 1500) || 0, acceptMs = Number.isFinite(Number(opts.acceptedDispatchPollMs)) ? Math.max(0, Number(opts.acceptedDispatchPollMs)) : DEFAULT_ACCEPT_POLL_MS, attempted = new Set(); let spinnerPending = false, prevInp = null, anySpin = false, binSettleOpts = null;
    for (let pass = 0; pass < normList.length; pass++) {
      const liveTray = rt.collectAttachmentChipEntries(), diffMissing = liveTray.entries.length > 0 ? rt.findMissingSpecsAgainstChips(normList, liveTray.entries, rt._stepVerifiedChips) : rt.findMissingFilesInDom(normList); if (diffMissing.length === 0 && liveTray.topChipCount >= normList.length && !rt.isFileUploadInProgress()) break;
      const spec = diffMissing.find((s) => !attempted.has(s.safeName.toLowerCase())); if (!spec) break; attempted.add(spec.safeName.toLowerCase());
      const expectedSoFar = normList.filter((s) => !diffMissing.includes(s)).concat([spec]), minChips = Math.max(liveTray.topChipCount + 1, expectedSoFar.length), baseStepOpts = normList.length === 1 && diffMissing.length <= 1 ? opts : Object.assign({}, opts, { waitForUploadComplete: true }), sc = scaleSpecTiming(spec, baseStepOpts, s1Ms, acceptMs);
      const stepRes = await runLadderStep(spec, expectedSoFar, minChips, sc.effOpts, doc, editor, sc.s1, pSettleMs, s2Ms, s3Ms, sc.acc, pollStep, restorePrompt, prevInp, w); spinnerPending = stepRes.spinnerPending; prevInp = stepRes.usedInp; anySpin = Boolean(anySpin || stepRes.sawSpin); if (sc.isBin && stepRes.accepted) binSettleOpts = sc.effOpts; if (spinnerPending) break; }
    if (spinnerPending) { rt.getPageState?.(); return normList.length; } rt.pruneDuplicateAttachmentChips?.(doc, normList); let stillMissing = rt.findMissingFilesInDom(normList); tray = rt.collectAttachmentChipEntries();
    if ((stillMissing.length > 0 || tray.topChipCount < normList.length) && (anySpin || binSettleOpts || rt.isFileUploadInProgress())) {
      const finSpin = await settleActiveUploadSpinner(normList, normList.length, binSettleOpts || opts, pollStep, 1200, null, null, Boolean(anySpin || binSettleOpts)); if (finSpin?.spinnerTimedOut) { S?.clearWedgedUploadChips?.(doc, normList); throw new Error("ATTACHMENT_FAILED: Upload chip spinner stayed wedged after " + finSpin.timeoutMs + "ms."); }
      rt.pruneDuplicateAttachmentChips?.(doc, normList); stillMissing = rt.findMissingFilesInDom(normList); tray = rt.collectAttachmentChipEntries(); }
    rt.getPageState?.(); if (stillMissing.length > 0 || tray.topChipCount < normList.length) throw new Error("ATTACHMENT_FAILED: Could not verify (" + (stillMissing.length > 0 ? stillMissing.map((f) => f.safeName).join(", ") : "chip count " + tray.topChipCount + "/" + normList.length) + ") in the Gemini prompt tray (saw " + tray.topChipCount + "/" + normList.length + " chips). Focus the Gemini tab and click Continue."); M.clearStageBanner(doc); return normList.length; };
  return Object.assign(rt, { attachOrStageFiles, findMissingFilesInDom });
}

function _installQuillEditorStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {}), D = rt._chipDom;
  const cleanZw = (s) => String(s ?? "").replace(/[\u200b\ufeff]/g, ""), hasEdContent = (ed) => Boolean(cleanZw(rt.getEditorPlainText?.(ed) || "").trim() || ed?.querySelector?.("li, ul, ol, \x5bdata-wmc-kv-trailer\x5d"));
  const stripListMd = (s) => cleanZw(s).replace(/\u00a0/g, " ").replace(/\r\n?/g, "\n").split("\n").map((ln) => ln.replace(/^\s*(?:[-*+\u2022]|\d+[.)])\s+/, "")).join(" ").replace(/\s+/g, " ").trim();
  const emitInput = (ed, evName, inputType, data) => typeof InputEvent === "function" && ed?.dispatchEvent?.(new InputEvent(evName, { bubbles: true, cancelable: true, composed: true, inputType, ...(data !== undefined ? { data } : {}) }));
  const awaitIdleAndUploadClear = async (idleMs = 45000, upMs = 30000, pollMs = 400) => { rt.dismissWellnessBreakModal?.(); if (typeof rt.waitUntilGeminiIdle === "function") await rt.waitUntilGeminiIdle(idleMs); const t0 = D.nowTs(); while (upMs > 0 && D.nowTs() - t0 < upMs && rt.isFileUploadInProgress()) await D.sleepMs(pollMs); };
  const placeCaretAtEnd = (ed) => { try { win?.focus?.(); ed?.focus?.(); const doc = D.docOf(null), sel = win?.getSelection?.(); if (!ed || !sel || typeof doc?.createRange !== "function") return; const range = doc.createRange(); range.selectNodeContents(ed); range.collapse(false); sel.removeAllRanges(); sel.addRange(range); ed.scrollTop = ed.scrollHeight || 0; } catch (_) {} };
  const scrubDomZw = (ed) => { const walk = (n) => { for (const c of Array.from(n?.childNodes || [])) if (c.nodeType === 3 && /[\u200b\ufeff]/.test(c.nodeValue || "")) c.nodeValue = cleanZw(c.nodeValue); else if (c.nodeType === 1 && !/\bql-ui\b/.test(String(c.getAttribute?.("class") || c.className || ""))) walk(c); }; if (ed?.childNodes?.length) walk(ed); else if (typeof ed?.textContent === "string" && /[\u200b\ufeff]/.test(ed.textContent)) { ed.textContent = cleanZw(ed.textContent); if (typeof ed.innerText === "string") ed.innerText = cleanZw(ed.innerText); } };
  const readEdDom = (ed) => {
    const base = cleanZw(rt.getEditorPlainText ? rt.getEditorPlainText(ed) : (ed?.innerText ?? ed?.textContent ?? "")); if (!(ed?.querySelectorAll?.("li")?.length > 0)) return base;
    const isSub = (n) => n.nodeType === 1 && (/^(?:UL|OL)$/i.test(n.tagName || "") || /\bql-ui\b/.test(String(n.getAttribute?.("class") || n.className || ""))), out = [];
    const walk = (node) => { for (const ch of Array.from(node?.children || [])) { const tag = String(ch.tagName || "").toUpperCase(), cls = String(ch.getAttribute?.("class") || ch.className || ""); if (/\bql-ui\b/.test(cls)) continue; if (tag === "UL" || tag === "OL") walk(ch); else if (tag === "LI") { out.push(ch.childNodes?.length ? Array.from(ch.childNodes).filter((n) => !isSub(n)).map((n) => n.textContent || "").join("") : (ch.textContent || "")); walk(ch); } else out.push(ch.textContent || ""); } };
    walk(ed); return out.length ? cleanZw(out.join("\n")) : base;
  };
  const resetEditorDom = (ed, doc) => {
    if (!ed) return; try { const q = rt.getQuillInstance?.(ed); q?.setText?.("", "user"); q?.update?.("user"); } catch (_) {}
    if (hasEdContent(ed) && typeof doc?.execCommand === "function") { try { doc.execCommand("selectAll", false, null); doc.execCommand("delete", false, null); } catch (_) {} }
    if (hasEdContent(ed) && typeof doc?.createRange === "function") { try { const rg = doc.createRange(); rg.selectNodeContents(ed); rg.deleteContents(); if (!ed.childNodes?.length && typeof doc.createElement === "function") { const p = doc.createElement("p"); p.appendChild(doc.createElement("br")); ed.appendChild(p); } } catch (_) {} }
    if (hasEdContent(ed)) { if (Array.isArray(ed.children)) { while (ed.children.length) { const c = ed.children[0]; if (typeof c?.remove === "function") c.remove(); else if (typeof ed.removeChild === "function") ed.removeChild(c); else ed.children.shift(); } } else if (typeof ed.removeChild === "function") { while (ed.firstChild) ed.removeChild(ed.firstChild); } try { ed.textContent = ""; if (typeof ed.innerText === "string") ed.innerText = ""; } catch (_) {} }
  };
  const isEditorOverlayOccluded = (ed) => {
    const doc = D.docOf(null), backdrop = ed && doc ? doc.querySelector?.(".cdk-overlay-backdrop.cdk-overlay-backdrop-showing") : null; if (!ed || !doc) return false; if (backdrop && !D.isInj(backdrop) && D.isVis(backdrop)) return true;
    const r = typeof doc.elementFromPoint === "function" ? (rt.getEffectiveRect?.(ed) || ed.getBoundingClientRect?.()) : null, topEl = r && r.width > 0 && r.height > 0 ? doc.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)) : null;
    return Boolean(topEl && topEl !== ed && !ed.contains?.(topEl) && !D.isInj(topEl));
  };
  const doesEditorMatchTargetText = (ed, promptText, minExpectedLen) => {
    const clean = cleanZw(promptText).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim(), domNorm = cleanZw(rt.getEditorPlainText?.(ed) || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
    if (!clean) return domNorm.length === 0 && !hasEdContent(ed);
    const minLen = minExpectedLen !== undefined ? Math.max(1, Number(minExpectedLen) || 1) : Math.min(25, Math.max(1, Math.floor(clean.length * 0.2))), spanOk = (t, d) => Boolean(t && d.length >= Math.min(minLen, t.length) && d.includes(t.slice(0, Math.min(32, t.length))) && d.includes(t.slice(-Math.min(32, t.length))));
    if (!spanOk(clean, domNorm) && !spanOk(stripListMd(promptText), stripListMd(readEdDom(ed)))) return false;
    try { rt.getQuillInstance?.(ed)?.update?.("user"); } catch (_) {} return true;
  };
  const hasTailPromptMatch = (curRaw, incStr) => {
    if (!incStr || curRaw === incStr || curRaw.endsWith("\n\n" + incStr) || curRaw.endsWith("\n" + incStr)) return true;
    const normLn = (s) => cleanZw(s).replace(/\u00a0/g, " ").replace(/^\s*(?:[-*+\u2022]|\d+[.)])\s+/, "").replace(/\s+/g, " ").trim(), cLns = curRaw.split("\n").map(normLn).filter(Boolean), iLns = incStr.split("\n").map(normLn).filter(Boolean);
    return Boolean(iLns.length > 0 && cLns.length >= iLns.length && iLns.every((ln, k) => cLns[cLns.length - iLns.length + k] === ln));
  };
  const clearPromptEditor = async (maxWaitMs = 45000, opts = {}) => {
    await awaitIdleAndUploadClear(maxWaitMs, 0); const ed = rt.getPromptEditor?.(), doc = D.docOf(null); if (!ed) throw new Error("Gemini prompt editor not found.");
    if (!hasEdContent(ed) && cleanZw(rt.getEditorPlainText(ed)).length === 0) return; if (!opts?.skipSnapshot) rt.snapshotDraftToRescueBuffer?.(ed, "clear");
    const quill = rt.getQuillInstance?.(ed); if (quill) { quill.setText("", "user"); await D.sleepMs(120); if (!hasEdContent(ed) && cleanZw(rt.getEditorPlainText(ed)).length === 0) return; }
    if (!isEditorOverlayOccluded(ed)) ed.click?.(); ed.focus?.(); emitInput(ed, "beforeinput", "deleteContentBackward"); resetEditorDom(ed, doc); emitInput(ed, "input", "deleteContentBackward"); if (typeof Event === "function") ed.dispatchEvent?.(new Event("change", { bubbles: true })); await D.sleepMs(150);
  };
  const populatePromptEditor = async (initialEd, promptText, minExpectedLen, opts = {}) => {
    rt.dismissWellnessBreakModal?.(); let ed = (!initialEd || initialEd.isConnected === false) ? (rt.getPromptEditor?.() || initialEd) : initialEd; if (!ed) throw new Error("Gemini prompt editor not found.");
    const liveEd = () => ((ed = (!ed || ed.isConnected === false) ? (rt.getPromptEditor?.() || ed) : ed)), doc = D.docOf(null), textStr = cleanZw(promptText);
    const curRaw = cleanZw(readEdDom(liveEd())).replace(/\r\n?/g, "\n").replace(/\s+$/, ""), hasCur = Boolean(curRaw.trim()), isPureBot = !hasCur || Boolean(rt.doesDraftMatchBotPrompt?.(liveEd(), opts?.expectedExistingPrompt || ""));
    const wantAppend = Boolean(hasCur && opts?.appendIfNonEmpty && !opts?.forceReplace && !(opts?.replaceDraft === true && isPureBot));
    if (!opts?.skipSnapshot && hasCur) rt.snapshotDraftToRescueBuffer?.(liveEd(), wantAppend ? "append" : "populate");
    if (isEditorOverlayOccluded(liveEd()) && typeof KeyboardEvent === "function") { const esc = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true }; for (const tgt of [doc?.activeElement, doc?.body, doc].filter(Boolean)) { try { tgt.dispatchEvent?.(new KeyboardEvent("keydown", esc)); } catch (_) {} } await D.sleepMs(80); }
    if (wantAppend) {
      const incStr = textStr.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, ""), curHead = stripListMd(curRaw).slice(0, 24); if (!incStr.trim() || hasTailPromptMatch(curRaw, incStr)) { placeCaretAtEnd(liveEd()); return true; }
      const incMin = Math.min(25, Math.max(1, Math.floor(incStr.trim().length * 0.2))), q = rt.getQuillInstance?.(liveEd()), joined = curRaw + "\n\n" + incStr, okApp = () => doesEditorMatchTargetText(liveEd(), incStr, incMin) && (!curHead || stripListMd(readEdDom(liveEd())).includes(curHead));
      if (q) { const qTxt = typeof q.getText === "function" ? cleanZw(q.getText()) : curRaw, at = typeof q.getLength === "function" ? Math.max(0, q.getLength() - (qTxt.endsWith("\n") && !curRaw.endsWith("\n") ? 1 : 0)) : qTxt.length, pre = qTxt.slice(0, at), sep = pre.endsWith("\n\n") ? "" : (pre.endsWith("\n") ? "\n" : "\n\n"); if (typeof q.insertText === "function") q.insertText(at, sep + incStr, "user"); else q.setText(joined, "user"); try { q.update?.("user"); } catch (_) {} scrubDomZw(liveEd()); placeCaretAtEnd(liveEd()); await D.sleepMs(160); if (okApp()) { if (isPureBot) rt.recordBotPrompt?.(readEdDom(liveEd()), liveEd()); return true; } }
      placeCaretAtEnd(liveEd()); if (typeof doc?.execCommand === "function") { try { doc.execCommand("insertText", false, "\n\n" + incStr); } catch (_) {} emitInput(liveEd(), "input", "insertText", "\n\n" + incStr); await D.sleepMs(180); scrubDomZw(liveEd()); }
      if (!okApp()) { if (typeof doc?.createElement === "function" && liveEd().appendChild) { for (const ln of ["", ...incStr.split("\n")]) { const p = doc.createElement("p"); p.appendChild(ln.length > 0 ? doc.createTextNode(ln) : doc.createElement("br")); liveEd().appendChild(p); } } else { liveEd().textContent = joined; if (typeof liveEd().innerText === "string") liveEd().innerText = joined; } emitInput(liveEd(), "input", "insertText", incStr); placeCaretAtEnd(liveEd()); await D.sleepMs(160); }
      if (!okApp()) throw new Error("EDITOR_POPULATE_FAILED: Could not verify non-destructive append in Gemini composer.");
      if (isPureBot) rt.recordBotPrompt?.(readEdDom(liveEd()), liveEd()); return true;
    }
    const trimLen = textStr.trim().length, minLen = minExpectedLen ?? (trimLen === 0 ? 0 : Math.min(25, Math.max(1, Math.floor(trimLen * 0.2)))), doneOk = () => { if (!opts?.isRestore && trimLen > 0) rt.recordBotPrompt?.(textStr, liveEd()); return true; };
    resetEditorDom(liveEd(), doc); const quill = rt.getQuillInstance?.(liveEd());
    if (quill) { quill.setText(textStr, "user"); try { quill.update?.("user"); } catch (_) {} scrubDomZw(liveEd()); placeCaretAtEnd(liveEd()); await D.sleepMs(200); if (doesEditorMatchTargetText(liveEd(), textStr, minLen)) return doneOk(); resetEditorDom(liveEd(), doc); liveEd().focus?.(); try { quill.focus?.(); quill.insertText?.(0, textStr, "user"); quill.update?.("user"); } catch (_) {} scrubDomZw(liveEd()); await D.sleepMs(160); if (doesEditorMatchTargetText(liveEd(), textStr, minLen)) return doneOk(); }
    resetEditorDom(liveEd(), doc); win?.focus?.(); if (!isEditorOverlayOccluded(liveEd())) liveEd().click?.(); liveEd().focus?.(); placeCaretAtEnd(liveEd()); await D.sleepMs(120);
    if (typeof DataTransfer === "function" && typeof ClipboardEvent === "function") { try { const dt = new DataTransfer(); dt.setData("text/plain", textStr); liveEd().dispatchEvent?.(new ClipboardEvent("paste", { bubbles: true, cancelable: true, composed: true, clipboardData: dt })); } catch (_) {} await D.sleepMs(280); scrubDomZw(liveEd()); if (doesEditorMatchTargetText(liveEd(), textStr, minLen)) return doneOk(); }
    if (!doesEditorMatchTargetText(liveEd(), textStr, minLen) && typeof doc?.execCommand === "function") { resetEditorDom(liveEd(), doc); placeCaretAtEnd(liveEd()); try { doc.execCommand("insertText", false, textStr); } catch (_) {} emitInput(liveEd(), "input", "insertText", textStr); await D.sleepMs(280); scrubDomZw(liveEd()); if (doesEditorMatchTargetText(liveEd(), textStr, minLen)) return doneOk(); }
    if (!doesEditorMatchTargetText(liveEd(), textStr, minLen) && typeof doc?.createRange === "function") {
      const tgtEd = liveEd(); emitInput(tgtEd, "beforeinput", "insertFromPaste", textStr); resetEditorDom(tgtEd, doc); const range = doc.createRange(); range.selectNodeContents(tgtEd); range.deleteContents(); const frag = doc.createDocumentFragment();
      for (const ln of textStr.split("\n")) { const p = doc.createElement("p"); p.appendChild(ln.length > 0 ? doc.createTextNode(ln) : doc.createElement("br")); frag.appendChild(p); }
      range.insertNode(frag); tgtEd.classList?.remove?.("ql-blank"); try { rt.getQuillInstance?.(tgtEd)?.update?.("user"); } catch (_) {} emitInput(tgtEd, "input", "insertFromPaste", textStr); if (typeof Event === "function") tgtEd.dispatchEvent?.(new Event("change", { bubbles: true })); if (typeof KeyboardEvent === "function") tgtEd.dispatchEvent?.(new KeyboardEvent("keyup", { key: " ", bubbles: true })); placeCaretAtEnd(tgtEd); await D.sleepMs(350);
    }
    if (!doesEditorMatchTargetText(liveEd(), textStr, minLen)) throw new Error("EDITOR_POPULATE_FAILED: Could not verify prompt insertion in Gemini composer (occluded=" + isEditorOverlayOccluded(liveEd()) + ", unfocused=" + Boolean(doc && doc.activeElement !== liveEd()) + ").");
    return doneOk();
  };
  return Object.assign(rt, { _quillHelpers: { cleanZw, stripListMd, readEdDom, hasEdContent, resetEditorDom, emitInput, awaitIdleAndUploadClear, placeCaretAtEnd, doesEditorMatchTargetText, hasTailPromptMatch }, clearPromptEditor, populatePromptEditor });
}

function _installPromptSendStage(targetRt) {
  const lBr = String.fromCharCode(91), rBr = String.fromCharCode(93), LEADING_GEAR_RE = new RegExp("^\\s*\\" + lBr + "(?:XHIGH|HIGH|MED|LOW|NONE)\\" + rBr + lBr + " \\t" + rBr + "*(?:\\r?\\n)?", "i");
  const TRAIL_STAMP_RE = new RegExp("(?:\\r?\\n)*\\" + lBr + "WMC-(?:KV(?:-PAD)?|BLOCK-RECEIPTS)\\b[^\\r\\n]*\\" + rBr + "\\s*$", "i");
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {}), D = rt._chipDom, Q = rt._quillHelpers, T = rt._transferHelpers;
  const corePrompt = (raw) => { let s = Q.cleanZw(String(raw || "")).replace(/\r\n?/g, "\n").trim().replace(LEADING_GEAR_RE, "").trim(); while (TRAIL_STAMP_RE.test(s)) s = s.replace(TRAIL_STAMP_RE, "").trim(); return T.normDraft(s); };
  const pollBase = (b) => (typeof rt.pollTurnStreamState === "function" ? rt.pollTurnStreamState(b || {}) || {} : {});
  const hasRollbackErr = (b) => { const p = b && typeof b === "object" && ("uploadSessionErrorDetected" in b || "rateBurstDetected" in b) ? b : pollBase(b); return Boolean(p.uploadSessionErrorDetected || p.rateBurstDetected || p.quotaTierDetected || p.quotaErrorDetected || p.streamErrorDetected); };
  const hasTurnOrStreamStarted = (b) => { const p = pollBase(b), ps = String(p.pageState || rt.getPageState?.() || "").toUpperCase(); return !hasRollbackErr(p) && Boolean(p.hasNewUserTurn || p.hasNewModelTurn || p.stopVisible || p.thinkingActive || p.charVelocityActive || ps === "STREAMING" || ps === "THINKING" || rt.isStopButtonVisible?.() || rt.isGeminiStreaming?.() || rt.isThinkingActive?.()); };
  const hasPendingLateMount = (rawTxt = "") => { const p = rt._pendingLateSend; if (!p) return false; if (D.nowTs() - p.ts > 60000) { rt._pendingLateSend = null; return false; } const c = corePrompt(rawTxt); if (c && p.corePrompt && c !== p.corePrompt) { rt._pendingLateSend = null; return false; } if (hasTurnOrStreamStarted(p.baseline)) { rt._pendingLateSend = null; return true; } return false; };
  const restoreLatestDraftInEditor = async (opts = {}) => {
    const ring = rt.getDraftRescueRing?.() || []; if (!ring.length) return { ok: false, restored: false, slotIndex: -1, total: 0, error: "No rescued drafts in buffer." };
    const ed = rt.getPromptEditor?.(); if (!ed) return { ok: false, restored: false, slotIndex: -1, total: ring.length, error: "Gemini prompt editor not found." };
    const curClean = Q.cleanZw(Q.readEdDom(ed)).replace(/\r\n?/g, "\n").trim(), curNorm = T.normDraft(curClean);
    let idx = Number.isInteger(opts?.slotIndex) ? ((opts.slotIndex % ring.length) + ring.length) % ring.length : (Number.isInteger(rt._draftRestoreCursor) ? rt._draftRestoreCursor : 0); if (idx < 0 || idx >= ring.length) idx = 0;
    if (!Number.isInteger(opts?.slotIndex) && curNorm && T.normDraft(ring[idx].text) === curNorm && ring.length > 1) idx = (idx + 1) % ring.length;
    const chosen = ring[idx]; if (curClean.length >= 8 && !ring.some((it) => T.normDraft(it.text) === curNorm)) T.writeDraftRing([{ text: curClean, ts: D.nowTs(), reason: "before_restore" }].concat(ring));
    await rt.populatePromptEditor(ed, chosen.text, undefined, { forceReplace: true, skipSnapshot: true, isRestore: true }); Q.placeCaretAtEnd(rt.getPromptEditor?.() || ed);
    const afterRing = rt.getDraftRescueRing?.() || [], pos = afterRing.findIndex((it) => T.normDraft(it.text) === T.normDraft(chosen.text));
    rt._draftRestoreCursor = afterRing.length > 0 ? ((pos >= 0 ? pos : idx) + 1) % afterRing.length : 0; return { ok: true, restored: true, text: chosen.text, slotIndex: idx, total: afterRing.length };
  };
  const nudgeEditor = async (ed) => { if (!ed) return; Q.placeCaretAtEnd(ed); Q.emitInput(ed, "input", "insertText", " "); if (typeof Event === "function") ed.dispatchEvent?.(new Event("change", { bubbles: true })); await D.sleepMs(180); };
  const stripLeadingGearTagInEditor = async () => {
    const editor = rt.getPromptEditor?.(); if (!editor) throw new Error("Gemini prompt editor not found."); rt.snapshotDraftToRescueBuffer?.(editor, "strip_gear");
    const quill = rt.getQuillInstance?.(editor), m = typeof quill?.getText === "function" ? String(quill.getText() || "").match(LEADING_GEAR_RE) : null;
    if (m?.[0]?.length && typeof quill?.deleteText === "function") { quill.deleteText(0, m[0].length, "user"); await D.sleepMs(140); return rt.getEditorPlainText(editor); }
    const cur = rt.getEditorPlainText(editor), stripped = cur.replace(LEADING_GEAR_RE, "").trimStart();
    if (stripped !== cur) { await rt.clearPromptEditor(45000, { skipSnapshot: true }); if (stripped.length > 0) await rt.populatePromptEditor(rt.getPromptEditor?.() || editor, stripped, undefined, { forceReplace: true, skipSnapshot: true }); }
    return rt.getEditorPlainText(rt.getPromptEditor?.() || editor);
  };
  const waitForSendBtn = async (fallbackEd, promptText, minLen, maxMs, stepMs, repopEvery = 0, guardBase = null) => {
    const w0 = D.nowTs(); let ticks = 0;
    while (D.nowTs() - w0 < maxMs) {
      if (guardBase && hasTurnOrStreamStarted(guardBase)) return null; const cand = rt.getSendButton?.(); if (rt.isSendButtonEnabled?.(cand) && !rt.isFileUploadInProgress?.()) return cand;
      const edNow = repopEvery > 0 && ++ticks % repopEvery === 0 && !rt.isFileUploadInProgress() ? rt.getPromptEditor?.() : null;
      if (edNow) { if (!Q.doesEditorMatchTargetText(edNow, promptText, minLen)) await rt.populatePromptEditor(edNow, promptText, minLen, { forceReplace: true, skipSnapshot: true }); else await nudgeEditor(edNow); } else if (repopEvery <= 0) await nudgeEditor(rt.getPromptEditor?.() || fallbackEd);
      await D.sleepMs(stepMs);
    }
    return null;
  };
  const awaitTurnStart = async (preBase, clickTs, maxMs, pollMs, emptyGraceMs) => {
    while (D.nowTs() - clickTs < maxMs) { await D.sleepMs(pollMs); const poll = pollBase(preBase), edLen = rt.getEditorPlainText(rt.getPromptEditor?.()).length; if (hasTurnOrStreamStarted(preBase) || (!hasRollbackErr(poll) && D.nowTs() - clickTs > emptyGraceMs && edLen === 0)) return true; }
    return hasTurnOrStreamStarted(preBase);
  };
  const triggerCurrentPromptSend = async (opts = {}) => {
    const preEdTxt = rt.getEditorPlainText(rt.getPromptEditor?.());
    if ((opts?.baseline && opts?.abortIfTurnAdvanced && hasTurnOrStreamStarted(opts.baseline)) || hasPendingLateMount(preEdTxt)) { const lEd = rt.getPromptEditor?.(); if (lEd && Q.hasEdContent(lEd) && !rt.isHumanDraftInEditor?.(lEd, preEdTxt)) await rt.clearPromptEditor(5000, { skipSnapshot: true }); return { ok: true, lateTurnMounted: true }; }
    const hadSpin = Boolean(rt.isFileUploadInProgress?.()); await Q.awaitIdleAndUploadClear(45000, 30000, 400); if (opts?.baseline && opts?.abortIfTurnAdvanced && hasTurnOrStreamStarted(opts.baseline)) return { ok: true, lateTurnMounted: true };
    const initEd = rt.getPromptEditor?.(); if (!opts?.skipSnapshot && initEd) rt.snapshotDraftToRescueBuffer?.(initEd, "send"); if (opts?.stripGearTag) await stripLeadingGearTagInEditor();
    if (typeof rt.awaitUploadCommitQuiescence === "function") await rt.awaitUploadCommitQuiescence(Object.assign({}, opts, { hadActiveUpload: hadSpin }));
    const fileCnt = Number(opts?.uploadedCount) || (Array.isArray(opts?.expectedSpecs) ? opts.expectedSpecs.length : 0);
    const coldSettle = opts?.isColdTab && fileCnt > 0 && typeof rt.waitColdTabPostUploadSettle === "function" ? await rt.waitColdTabPostUploadSettle({ isColdTab: true, fileCount: fileCnt, settleMs: opts?.coldTabPostUploadSettleMs }) : null;
    const editor = rt.getPromptEditor?.(); if (!editor) throw new Error("Gemini prompt editor not found."); rt.setReplaySendFlag?.(true);
    const sentCore = corePrompt(rt.getEditorPlainText(editor)), preBase = typeof rt.captureTurnBaseline === "function" ? rt.captureTurnBaseline() : (opts?.baseline || {}), maxMs = Math.max(1200, Number(opts?.turnStartTimeoutMs) || 12000);
    try {
      const btn = await waitForSendBtn(editor, "", 0, 10000, 250, 0); if (!btn) throw new Error("SEND_NOT_ACCEPTED: Send button stayed disabled.");
      const cTs = D.nowTs(); rt.dispatchRealCoordinateClick?.(btn); if (await awaitTurnStart(preBase, cTs, maxMs, 300, 1200)) { rt._pendingLateSend = null; return coldSettle?.waited ? { ok: true, coldTabSettled: true } : { ok: true }; }
      if (!hasRollbackErr(preBase)) rt._pendingLateSend = { baseline: preBase, corePrompt: sentCore, ts: cTs };
      throw Object.assign(new Error("SEND_NOT_ACCEPTED: Send click did not start a new turn."), { sendDispatched: true, preSendBaseline: preBase });
    } finally { rt.setReplaySendFlag?.(false); }
  };
  const injectPromptPreFillOnly = async (promptText, opts = {}) => { await Q.awaitIdleAndUploadClear(45000, 30000, 500); const editor = rt.getPromptEditor?.(); if (!editor) throw new Error("Gemini prompt editor not found."); await rt.populatePromptEditor(editor, promptText, undefined, { appendIfNonEmpty: true, replaceDraft: Boolean(opts?.replaceDraft), expectedExistingPrompt: opts?.expectedExistingPrompt || "" }); Q.placeCaretAtEnd(rt.getPromptEditor?.() || editor); };
  const injectPromptAndSend = async (promptText, opts = {}) => {
    if ((opts?.baseline && opts?.abortIfTurnAdvanced && hasTurnOrStreamStarted(opts.baseline)) || hasPendingLateMount(promptText)) return;
    await Q.awaitIdleAndUploadClear(45000, 30000, 500); const editor = rt.getPromptEditor?.(); if (!editor) throw new Error("Gemini prompt editor not found."); rt.snapshotDraftToRescueBuffer?.(editor, "send");
    const minLen = Math.min(25, Math.max(1, Math.floor(String(promptText || "").trim().length * 0.2))), preBase = typeof rt.captureTurnBaseline === "function" ? rt.captureTurnBaseline() : (opts?.baseline || {}), sentCore = corePrompt(promptText), maxMs = Math.max(1800, Number(opts?.turnStartTimeoutMs) || 12000);
    let sentClicked = false, lastClickTs = 0; rt.setReplaySendFlag?.(true);
    try {
      for (let att = 1; att <= 3; att++) {
        if (att > 1 && hasTurnOrStreamStarted(preBase)) { rt._pendingLateSend = null; return; }
        const curEd = rt.getPromptEditor?.() || editor; if (att > 1 && sentClicked && !rt.getEditorPlainText(curEd).trim() && !hasRollbackErr(preBase)) break;
        if (!Q.doesEditorMatchTargetText(curEd, promptText, minLen)) await rt.populatePromptEditor(curEd, promptText, minLen, { forceReplace: true, skipSnapshot: true }); else if (att > 1) await nudgeEditor(curEd);
        const btn = await waitForSendBtn(curEd, promptText, minLen, 25000, 450, sentClicked ? 0 : 5, sentClicked ? preBase : null);
        if (!btn) { if (sentClicked && hasTurnOrStreamStarted(preBase)) { rt._pendingLateSend = null; return; } if (att === 3) throw new Error("SEND_NOT_ACCEPTED: Send button stayed disabled after 3 attempts (editor chars=" + rt.getEditorPlainText(rt.getPromptEditor?.() || editor).length + ", uploadBusy=" + rt.isFileUploadInProgress() + ")."); await rt.clearPromptEditor(45000, { skipSnapshot: true }); continue; }
        const cTs = D.nowTs(); sentClicked = true; lastClickTs = cTs; rt.dispatchRealCoordinateClick?.(btn);
        if (att >= 2 && !hasTurnOrStreamStarted(preBase)) { await D.sleepMs(250); const edE = rt.getPromptEditor?.(); if (edE && rt.getEditorPlainText(edE).length >= minLen && typeof KeyboardEvent === "function") edE.dispatchEvent?.(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true })); }
        if (await awaitTurnStart(preBase, cTs, maxMs, 400, 1800)) { rt._pendingLateSend = null; return; }
      }
    } finally { rt.setReplaySendFlag?.(false); }
    if (sentClicked && hasTurnOrStreamStarted(preBase)) { rt._pendingLateSend = null; return; } if (sentClicked && !hasRollbackErr(preBase)) rt._pendingLateSend = { baseline: preBase, corePrompt: sentCore, ts: lastClickTs || D.nowTs() };
    throw Object.assign(new Error("SEND_NOT_ACCEPTED: Clicked Send 3 times, but no new user-query or response stream started."), { sendDispatched: sentClicked, preSendBaseline: preBase });
  };
  return Object.assign(rt, { _sendHelpers: { nudgeEditor, corePrompt, hasRollbackErr, hasTurnOrStreamStarted, hasPendingLateMount }, restoreLatestDraftInEditor, stripLeadingGearTagInEditor, triggerCurrentPromptSend, injectPromptPreFillOnly, injectPromptAndSend });
}

function _installAttachFacadeStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null, rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {}), D = rt._chipDom, Q = rt._quillHelpers, DEFAULT_QUIESCE_MS = 750;
  const dupRe = /\s+\(([1-9]\d*)\)(?=\.[a-z0-9]{1,8}(?:\.txt)?\b|\u2026|\.\.\.|\s|$)/i, dupStripRe = /\s+\([1-9]\d*\)(?=\.[a-z0-9]{1,8}(?:\.txt)?\b|\u2026|\.\.\.|\s|$)/gi; delete rt.__sprint2e1bDraftGuard;
  const clearComposerAttachmentChips = (docArg = null) => {
    const d = D.docOf(docArg), items = D.collectChipsFromDoc(d, rt.isVisibleRect, rt.getCleanElementLabel).items || [], removedLabels = [];
    for (const it of items) { if (it.rmBtn && typeof it.rmBtn.click === "function") it.rmBtn.click(); else it.el?.remove?.(); removedLabels.push(it.primary || it.label || ""); } for (const inp of Array.from(d?.querySelectorAll?.("input\x5btype='file'\x5d") || [])) if (D.isFileInputEl(inp)) rt._transferHelpers?.clearFileInput?.(inp);
    rt._stepVerifiedChips = []; rt._dispatchedTransfers = {}; return { removedCount: removedLabels.length, removedLabels };
  };
  const wipeChips = async (docArg = null) => {
    const d = D.docOf(docArg), clr = clearComposerAttachmentChips(d), t0 = D.nowTs(); if (!clr.removedCount) return clr;
    while (D.nowTs() - t0 < 450 && (rt.collectAttachmentChipEntries?.()?.topChipCount || 0) > 0) await D.sleepMs(50);
    for (const it of D.collectChipsFromDoc(d, rt.isVisibleRect, rt.getCleanElementLabel).items || []) it.el?.remove?.(); return clr;
  };
  const pruneDuplicateAttachmentChips = (docArg = null, expectedSpecs = []) => {
    const d = D.docOf(docArg), items = D.collectChipsFromDoc(d, rt.isVisibleRect, rt.getCleanElementLabel).items || [], M = rt._chipMatch; if (items.length < 2) return { removedCount: 0, removedLabels: [] };
    const stripDup = (s) => String(s || "").replace(dupStripRe, "").replace(/\s+/g, " ").trim(), isNum = (it) => dupRe.test(it.primary || "") || dupRe.test(it.label || "");
    const expDups = (Array.isArray(expectedSpecs) ? expectedSpecs : []).map((s) => M.normSpec(s)).filter((s) => dupRe.test(s.safeName)), claimedExp = new Set(), kept = [], removedLabels = [];
    for (const it of items.filter((x) => !isNum(x))) kept.push({ basePri: it.primary || "", baseLbl: it.label || "" });
    for (const it of items.filter(isNum)) {
      const expIdx = expDups.findIndex((sp, idx) => !claimedExp.has(idx) && M.classifyChipMatch(it.label || it.primary, sp) > 0);
      if (expIdx >= 0) { claimedExp.add(expIdx); kept.push({ basePri: it.primary || "", baseLbl: it.label || "" }); continue; }
      const bPri = stripDup(it.primary), bLbl = stripDup(it.label), preM = String(it.primary || it.label || "").match(/^([a-z0-9_.-]{8,})\s+\([1-9]\d*\)/i), pre = preM ? preM[1].toLowerCase() : "";
      const hasBase = kept.some((k) => (bLbl && k.baseLbl === bLbl) || (bPri && k.basePri === bPri) || (bPri && M.classifyChipMatch(k.baseLbl, bPri) > 0) || (k.basePri && M.classifyChipMatch(bLbl, k.basePri) > 0) || (pre && (k.basePri.startsWith(pre) || k.baseLbl.startsWith(pre))));
      if (hasBase) { if (it.rmBtn && typeof it.rmBtn.click === "function") it.rmBtn.click(); else it.el?.remove?.(); removedLabels.push(it.primary || it.label || ""); } else kept.push({ basePri: bPri, baseLbl: bLbl });
    }
    if (removedLabels.length > 0 && !expDups.length) rt._stepVerifiedChips = (rt._stepVerifiedChips || []).filter((r) => !dupRe.test(r.entry || ""));
    return { removedCount: removedLabels.length, removedLabels };
  };
  const recordStepVerifiedChip = (preEntries, curEntries, rawSpec) => {
    if (Array.isArray(rawSpec)) {
      if (rawSpec.length === 1) return recordStepVerifiedChip(preEntries, curEntries, rawSpec[0]);
      let anyHit = false; for (const s of rawSpec) { const spec = rt._chipMatch.normSpec(s), hit = rt._chipMatch.findNewChipForSpec(preEntries, curEntries, spec); if (hit && rt._chipMatch.classifyChipMatch(hit.entry, spec) > 0) { const sk = spec.safeName.toLowerCase(); rt._stepVerifiedChips = (rt._stepVerifiedChips || []).filter((r) => r.safeKey !== sk).concat([{ safeKey: sk, entry: hit.entry, minCount: hit.minCount }]); anyHit = true; } } return anyHit;
    }
    const hit = rt._chipMatch.findNewChipForSpec(preEntries, curEntries, rawSpec), safeKey = hit ? rt._chipMatch.normSpec(rawSpec).safeName.toLowerCase() : ""; if (!hit) return false;
    rt._stepVerifiedChips = (rt._stepVerifiedChips || []).filter((r) => r.safeKey !== safeKey).concat([{ safeKey, entry: hit.entry, minCount: hit.minCount }]); return true;
  };
  const awaitUploadCommitQuiescence = async (opts = {}) => {
    const specs = Array.isArray(opts?.expectedSpecs) ? opts.expectedSpecs.map((f) => rt._chipMatch.normSpec(f)) : []; pruneDuplicateAttachmentChips(D.docOf(null), specs);
    const initCnt = rt.collectAttachmentChipEntries?.()?.topChipCount || 0, reqMs = opts?.uploadCommitQuiescenceMs !== undefined ? Math.max(0, Number(opts.uploadCommitQuiescenceMs) || 0) : DEFAULT_QUIESCE_MS; let minChips = Math.max(specs.length, Number(opts?.expectedChipCount) || 0, initCnt);
    if ((minChips === 0 && !opts?.hadActiveUpload && !rt.isFileUploadInProgress?.()) || reqMs <= 0) return { ok: true, quiescentMs: 0, chipCount: initCnt };
    const maxMs = Math.max(reqMs + 1000, Number(opts?.uploadTimeoutMs) || 30000), stepMs = Math.max(25, Math.min(150, Number(opts?.quiescencePollMs) || 150)), t0 = D.nowTs(); let quietSince = null;
    while (D.nowTs() - t0 < maxMs) {
      if (rt.isFileUploadInProgress?.()) { quietSince = null; await D.sleepMs(stepMs); continue; }
      const pr = pruneDuplicateAttachmentChips(D.docOf(null), specs); if (pr.removedCount > 0) { minChips = Math.max(specs.length, Number(opts?.expectedChipCount) || 0, minChips - pr.removedCount); quietSince = null; }
      const tray = rt.collectAttachmentChipEntries?.() || { topChipCount: 0 }, miss = specs.length ? rt.findMissingFilesInDom(specs) : [];
      if (miss.length > 0 || tray.topChipCount < minChips) { if (quietSince !== null || D.nowTs() - t0 >= Math.max(reqMs, 1200)) throw new Error("ATTACHMENT_FAILED: Upload chip wiped during commit quiescence (saw " + tray.topChipCount + "/" + minChips + " chips)."); quietSince = null; await D.sleepMs(stepMs); continue; }
      const sBtn = rt.getSendButton?.(); if (sBtn && !rt.isSendButtonEnabled?.(sBtn)) { quietSince = null; await rt._sendHelpers?.nudgeEditor?.(rt.getPromptEditor?.()); await D.sleepMs(stepMs); continue; }
      if (quietSince === null) quietSince = D.nowTs(); const qElapsed = Math.max(0, D.nowTs() - quietSince); if (qElapsed >= reqMs) return { ok: true, quiescentMs: qElapsed, chipCount: tray.topChipCount };
      await D.sleepMs(Math.min(stepMs, Math.max(25, reqMs - qElapsed)));
    }
    throw new Error("SEND_NOT_ACCEPTED: Upload commit did not reach " + reqMs + "ms quiescence within " + maxMs + "ms.");
  };
  const rawAttach = rt._rawAttachOrStageFiles || rt.attachOrStageFiles; rt._rawAttachOrStageFiles = rawAttach;
  const attachOrStageFiles = async (fileSpecs, opts = {}) => {
    if (opts?.cleanSlate || opts?.clearExistingChips) await wipeChips(D.docOf(null));
    if (opts?.cleanSlate) { rt._botPromptKeys = []; const cEd = rt.getPromptEditor?.(); if (cEd && (Q.hasEdContent(cEd) || Q.cleanZw(rt.getEditorPlainText?.(cEd) || "").length > 0)) await rt.clearPromptEditor(45000, { skipSnapshot: true }); }
    return await rawAttach(fileSpecs, opts?.cleanSlate ? Object.assign({}, opts, { replaceDraft: true }) : opts);
  };
  const attachAndPopulateOrSendInMainWorld = async (payload = {}) => {
    rt.dismissWellnessBreakModal?.(); const p = payload && typeof payload === "object" ? payload : {}, specs = Array.isArray(p.fileSpecs) ? p.fileSpecs : [], S = rt._sendHelpers;
    const promptStr = Q.cleanZw(typeof p.prompt === "string" ? p.prompt : (typeof p.promptText === "string" ? p.promptText : "")), hasPrompt = promptStr.trim().length > 0, cleanSlate = Boolean(p.cleanSlate); if (cleanSlate) rt._pendingLateSend = null;
    const checkLate = () => Boolean((p.baseline && p.abortIfTurnAdvanced && S?.hasTurnOrStreamStarted?.(p.baseline)) || (!cleanSlate && hasPrompt && S?.hasPendingLateMount?.(promptStr))); let promptPopulated = false, appended = false, uploadedCount = 0, fullStaged = "";
    if (checkLate()) { const lEd = rt.getPromptEditor?.(); if (lEd && Q.hasEdContent(lEd) && !rt.isHumanDraftInEditor?.(lEd, promptStr)) await rt.clearPromptEditor(5000, { skipSnapshot: true }); return { ok: true, staged: false, promptPopulated: false, appended: false, uploadedCount: 0, sent: true, lateTurnMounted: true }; }
    try {
      await Q.awaitIdleAndUploadClear(Number(p.idleTimeoutMs) || 45000, 30000, 300); if (checkLate()) return { ok: true, staged: false, promptPopulated: false, appended: false, uploadedCount: 0, sent: true, lateTurnMounted: true };
      let ed = rt.getPromptEditor?.(); if (!ed) { await rt.waitForEditorReady({ maxWaitMs: Number(p.editorReadyTimeoutMs) || 5000, forUpload: specs.length > 0 }); ed = rt.getPromptEditor?.(); } if (!ed) return { ok: false, staged: false, promptPopulated: false, uploadedCount: 0, sent: false, error: "Gemini prompt editor not found." };
      const hadPre = Boolean(Q.hasEdContent(ed) && Q.cleanZw(Q.readEdDom(ed)).trim()); if (hadPre && !cleanSlate) rt.snapshotDraftToRescueBuffer?.(ed, p.shouldSend ? "send" : "stage");
      const humanDraft = !cleanSlate && hadPre && Boolean(rt.isHumanDraftInEditor?.(ed, p.expectedExistingPrompt || "")), downgraded = Boolean(p.shouldSend && p.isComposerRelay && humanDraft), effSend = Boolean(p.shouldSend && !downgraded);
      if (cleanSlate) { rt._botPromptKeys = []; await wipeChips(D.docOf(null)); if (Q.hasEdContent(ed) || Q.cleanZw(rt.getEditorPlainText?.(ed) || "").length > 0) { await rt.clearPromptEditor(45000, { skipSnapshot: true }); ed = rt.getPromptEditor?.() || ed; } } else if (p.clearExistingChips && (!humanDraft || !p.isComposerRelay)) await wipeChips(D.docOf(null));
      const dwell = async (ph) => (typeof rt.dwellHumanPace === "function" ? await rt.dwellHumanPace(ph, { skipHumanPace: p.skipHumanPace, humanPace: p.humanPace, dwellRangeMs: p.dwellRangeMs, dwellMs: p.dwellMs, rngFn: p.humanPaceRngFn || p.rngFn, onDwell: p.onHumanDwell }) : null);
      if (hasPrompt) { const forceReplace = Boolean(cleanSlate || (effSend && !p.appendBeforeSend)), canReplaceBot = Boolean(cleanSlate || (p.replaceDraft === true && !humanDraft)); appended = Boolean(!cleanSlate && hadPre && !forceReplace && !canReplaceBot); await rt.populatePromptEditor(ed, promptStr, undefined, { appendIfNonEmpty: appended, forceReplace, replaceDraft: Boolean(p.replaceDraft || cleanSlate), expectedExistingPrompt: p.expectedExistingPrompt || "", skipSnapshot: true }); promptPopulated = true; } else if ((p.clearWhenEmpty || cleanSlate) && !humanDraft) await rt.clearPromptEditor(45000, { skipSnapshot: true });
      fullStaged = Q.readEdDom(rt.getPromptEditor?.() || ed); if (specs.length > 0) { if (promptPopulated) await dwell("upload"); uploadedCount = await rt.attachOrStageFiles(specs, Object.assign({}, p, { cleanSlate: false, clearExistingChips: false, shouldSend: effSend, prompt: "", preservePromptText: fullStaged || promptStr })); const postEd = rt.getPromptEditor?.() || ed; if ((fullStaged || promptStr).trim() && postEd && !rt.getEditorPlainText(postEd).trim()) await rt.populatePromptEditor(postEd, fullStaged || promptStr, undefined, { forceReplace: true, skipSnapshot: true }); }
      if (!effSend) return Object.assign({ ok: true, staged: true, promptPopulated, appended, uploadedCount, sent: false }, downgraded ? { downgradedFromSend: true, humanDraftPresent: true, warning: "Unsent human draft detected in composer; appended prompt unsent instead of sending." } : {});
      await dwell("send"); const isColdTab = p.isColdTab !== undefined ? Boolean(p.isColdTab) : Boolean(rt._transferHelpers?.isColdZeroTurnDoc?.(D.docOf(null)));
      const sendOpts = { stripGearTag: Boolean(p.stripGearTag), expectedSpecs: specs, uploadedCount, isColdTab, coldTabPostUploadSettleMs: p.coldTabPostUploadSettleMs, uploadCommitQuiescenceMs: p.uploadCommitQuiescenceMs, turnStartTimeoutMs: p.turnStartTimeoutMs, baseline: p.baseline, abortIfTurnAdvanced: Boolean(p.abortIfTurnAdvanced), skipSnapshot: true };
      if (specs.length === 0 && promptPopulated && !appended && !p.stripGearTag && (rt.collectAttachmentChipEntries?.()?.topChipCount || 0) === 0) { await rt.injectPromptAndSend(fullStaged || promptStr, sendOpts); return { ok: true, staged: true, promptPopulated, appended, uploadedCount, sent: true }; }
      const sRes = await rt.triggerCurrentPromptSend(sendOpts); return sRes?.ok ? Object.assign({ ok: true, staged: true, promptPopulated, appended, uploadedCount, sent: true }, sRes.lateTurnMounted ? { lateTurnMounted: true } : {}, sRes.coldTabSettled ? { coldTabSettled: true } : {}) : { ok: false, staged: true, promptPopulated, appended, uploadedCount, sent: false, error: sRes?.error || "Failed to trigger Send." };
    } catch (err) {
      const chkBase = err?.preSendBaseline || p.baseline || null, recEd = rt.getPromptEditor?.(), recTxt = fullStaged || (promptPopulated ? promptStr : ""); if (err?.sendDispatched && chkBase && S?.hasTurnOrStreamStarted?.(chkBase)) { rt._pendingLateSend = null; return { ok: true, staged: true, promptPopulated, appended, uploadedCount, sent: true, lateTurnMounted: true }; }
      if (!(err?.sendDispatched && !S?.hasRollbackErr?.(chkBase)) && recTxt.trim() && recEd && !rt.getEditorPlainText(recEd).trim()) { try { await rt.populatePromptEditor(recEd, recTxt, undefined, { forceReplace: true, skipSnapshot: true }); } catch (_) {} } return { ok: false, staged: false, promptPopulated, appended, uploadedCount, sent: false, error: String(err?.message || err) };
    }
  };
  return Object.assign(rt, { attachOrStageFiles, clearComposerAttachmentChips, pruneDuplicateAttachmentChips, recordStepVerifiedChip, awaitUploadCommitQuiescence, attachAndPopulateOrSendInMainWorld, attachAndPopulateOrSend: attachAndPopulateOrSendInMainWorld, __sprint2cR3Patched: true, __sprint2cR5Patched: true, __sprint2cR6Patched: true });
}

const _UPLOADER_STAGES = [
  ...DomFileChipHelper.getMainWorldBootstraps(),
  ...HumanPaceClock.getMainWorldBootstraps(),
  ...UploadSpinnerTimeoutHelper.getMainWorldBootstraps(),
  _installFileTransferStage,
  _installAttachFilesStage,
  _installQuillEditorStage,
  _installPromptSendStage,
  _installAttachFacadeStage,
];

function _buildSerializedUploaderSource() {
  const calls = _UPLOADER_STAGES.map((fn) => "  (" + _NATIVE_FN_TO_STRING.call(fn) + ")(rt);");
  return "function installMainWorldComposerUploader(targetRt) {\n  const rt = targetRt || ((typeof window !== 'undefined' && window) ? (window.__WMC_GEMINI_RUNTIME__ = window.__WMC_GEMINI_RUNTIME__ || {}) : {});\n" + calls.join("\n") + "\n  return rt.version || '1.5.0';\n}";
}

Object.defineProperty(_installChipMatcherStage, "toString", { configurable: true, value: _buildSerializedUploaderSource });
const _LOCAL_UPLOADER = _UPLOADER_STAGES.reduce((acc, stageFn) => {
  stageFn(acc);
  return acc;
}, {});

/** Encapsulates Stage-3 MAIN-world Quill composer, user-draft guard, and binary/audio attachment uploader. */
export class GeminiComposerUploader {
  static UPLOAD_COMMIT_QUIESCENCE_MS = 750;
  static COLD_TAB_POST_UPLOAD_SETTLE_MS = UploadSpinnerTimeoutHelper.COLD_TAB_POST_UPLOAD_SETTLE_MS;
  static DRAFT_RESCUE_STORAGE_KEY = "wmcGemxDraftRescue_v1";
  static DRAFT_RESCUE_MAX_SLOTS = 10;
  static DRAFT_RESCUE_MIN_CHARS = 8;

  /** Normalizes a filename for Gemini's attachment tray, wrapping .json and .dot files with .txt. */
  static toSafeUploadName(rawName) { return DomFileChipHelper.toSafeUploadName(rawName); }

  /** Normalizes upload MIME type to text/plain for UTF-8 text/code and canonical binary MIMEs. */
  static inferUploadMime(rawName, explicitMime = "", isBinary = false) { return _LOCAL_UPLOADER._transferHelpers.inferUploadMime(rawName, explicitMime, Boolean(isBinary)); }
  /** Extracts the lowercase stem of a safe upload filename for chip-matching comparisons. */
  static extractUploadStem(safeName) { return DomFileChipHelper.extractUploadStem(safeName); }
  /** Returns true when a rendered Gemini attachment chip label matches a normalized upload spec. */
  static doesChipEntryMatchSpec(chipLabel, spec, opts = null) { return DomFileChipHelper.doesChipEntryMatchSpec(chipLabel, spec, opts); }

  /** Returns true when curLabels contains a newly appeared chip matching spec's stem prefix over preLabels. */
  static hasNewChipForSpec(preLabels, curLabels, spec) { return DomFileChipHelper.hasNewChipForSpec(preLabels, curLabels, spec); }
  /** Returns normalized specs from fileNames that do not yet have a matching chip in chipLabels. */
  static findMissingSpecsAgainstChips(fileNames, chipLabels, stepVerified = null) { return DomFileChipHelper.findMissingSpecsAgainstChips(fileNames, chipLabels, stepVerified); }
  /** Returns true when doc exposes an enabled upload button, file input, or dropzone affordance. */
  static hasUploadAffordanceInDoc(doc = globalThis.document, visFn = null) { return DomFileChipHelper.hasUploadAffordanceInDoc(doc, visFn); }
  /** Click-removes all composer attachment chips and resets file inputs. */
  static clearComposerAttachmentChips(doc = globalThis.document) { return _LOCAL_UPLOADER.clearComposerAttachmentChips(doc); }
  /** Click-removes numbered duplicate (1)/(2) chips when base chip exists. */
  static pruneDuplicateAttachmentChips(doc = globalThis.document, expectedSpecs = []) { return _LOCAL_UPLOADER.pruneDuplicateAttachmentChips(doc, expectedSpecs); }

  /** Returns the self-contained Stage-3 MAIN-world bootstrap function with zero ES6 closures. */
  static getMainWorldBootstrap() { return _installChipMatcherStage; }
  /** Returns the ordered array of native Stage-3 MAIN-world bootstrap functions. */
  static getMainWorldBootstraps() { return _UPLOADER_STAGES.slice(); }
  /** Installs Stage-3 composer and uploader runtime helpers onto targetRt or window. */
  static installInCurrentContext(targetRt = null) {
    const rt = targetRt || (typeof globalThis.window !== "undefined" && globalThis.window ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {}) : {});
    for (const stageFn of _UPLOADER_STAGES) stageFn(rt);
    return rt.version || "1.5.0";
  }
}
