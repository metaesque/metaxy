import { GeminiComposerUploader } from "./GeminiComposerUploader.js";
import { TabIpcBreaker } from "./TabIpcBreaker.js";
import { UploadSpinnerTimeoutHelper } from "./UploadSpinnerTimeoutHelper.js";
import { WorkerTimer } from "./WorkerTimer.js";

/** Domain-agnostic Chrome MV3 debugger keep-awake manager and CDP attachment upload escalator. */

const ALREADY_ATTACHED_RE = /another debugger is already attached|already attached to (?:the )?(?:tab|target)/i;
const DETACHED_OR_CLOSED_RE = /not attached|no tab with id|target closed|tab was closed|detached/i;
const LARGE_SPEC_WINDOW_STAGE_CHARS = 262144;

const renderFallbackStageErrorBannerInMainWorld = function renderFallbackStageErrorBanner(payload) {
  try {
    const d = typeof document !== "undefined" ? document : null;
    if (!d?.body || typeof d.createElement !== "function") return { ok: false };
    const bannerId = String(payload?.bannerId || "wmc-gemx-stage-error-banner");
    const injectedAttr = String(payload?.injectedAttr || "data-gemx-injected");
    d.getElementById?.(bannerId)?.remove?.();
    const bar = d.createElement("div"), bodySpan = d.createElement("span"), closeBtn = d.createElement("button");
    bar.id = bannerId;
    bar.setAttribute(injectedAttr, "1");
    bar.setAttribute("role", "alert");
    bar.style.cssText =
      "position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483646;max-width:min(780px,94vw);background:#450a0a;color:#fecaca;border:1px solid #ef4444;border-radius:8px;padding:10px 14px;font:600 13px/1.45 system-ui,-apple-system,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,0.45);display:flex;gap:12px;align-items:center;";
    bodySpan.textContent = String(payload?.message || "Failed to stage attachments in this tab.");
    closeBtn.type = "button";
    closeBtn.textContent = "Dismiss";
    closeBtn.setAttribute(injectedAttr, "1");
    closeBtn.style.cssText =
      "background:#7f1d1d;color:#fff;border:1px solid #f87171;border-radius:6px;padding:4px 10px;cursor:pointer;font:600 12px/1.2 system-ui,sans-serif;flex-shrink:0;";
    closeBtn.onclick = () => bar.remove();
    bar.appendChild(bodySpan);
    bar.appendChild(closeBtn);
    d.body.appendChild(bar);
    return { ok: true, fallbackBanner: true };
  } catch (err) {
    return { ok: false, error: String(err?.message || err || "") };
  }
};

const stagePendingCdpSpecsInMainWorld = function stagePendingCdpSpecs(specsList) {
  if (typeof window !== "undefined" && window) window.__WMC_CDP_PENDING_SPECS__ = Array.isArray(specsList) ? specsList : null;
  return true;
};

const STAGE_BANNER_TABS = new Set();

const clearStageErrorBannerInMainWorld = function clearStageErrorBanner() {
  try {
    const d = typeof document !== "undefined" ? document : null, bId = ["wmc", "gemx", "stage", "error", "banner"].join("-");
    const el = d?.getElementById?.(bId) || d?.querySelector?.("#" + bId) || Array.from(d?.body?.children || []).find((c) => c?.id === bId);
    if (el && typeof el.remove === "function") { el.remove(); return { ok: true, removed: true }; }
    return { ok: true, removed: false };
  } catch (_) { return { ok: false, removed: false }; }
};

const readLiveChipLabelsInMainWorld = function readLiveChipLabels() {
  try {
    const d = typeof document !== "undefined" ? document : null;
    const bId = ["wmc", "gemx", "stage", "error", "banner"].join("-");
    const hasBanner = Boolean(d?.getElementById?.(bId) || d?.querySelector?.("#" + bId) || Array.from(d?.body?.children || []).some((c) => c?.id === bId));
    const rt = typeof window !== "undefined" ? window.__WMC_GEMINI_RUNTIME__ : null;
    if (rt && typeof rt.collectAttachmentChipEntries === "function") {
      const tray = rt.collectAttachmentChipEntries();
      const dispatched = typeof rt.getDispatchedFileTransfers === "function"
        ? (rt.getDispatchedFileTransfers() || []).map((r) => String(r?.safeName || r?.stem || "").trim()).filter(Boolean)
        : Object.keys(rt._dispatchedTransfers || {});
      return { chipEntries: Array.isArray(tray?.entries) ? tray.entries.slice() : [], dispatched, uploading: Boolean(rt.isFileUploadInProgress?.()), hasBanner };
    }
    if (!d || typeof d.querySelectorAll !== "function") return { chipEntries: [], dispatched: [], uploading: false, hasBanner };
    const nodes = Array.from(d.querySelectorAll("uploader-file-preview, xap-file-upload-preview, audio-preview, media-preview, .file-preview-chip, [data-file-name]") || []);
    const chipEntries = nodes.map((n) => ((n.textContent || "") + " " + (n.getAttribute?.("data-file-name") || "") + " " + (n.getAttribute?.("aria-label") || ""))
      .replace(/(\.\.\.|\u2026)([A-Z]{2,8})(?=\s|$)/g, "$1 $2").replace(/\s+/g, " ").trim().toLowerCase()).filter(Boolean);
    const uploading = Boolean(d.querySelector?.("input-container mat-progress-spinner, input-container mat-spinner, uploader-file-preview mat-progress-spinner, audio-preview mat-progress-spinner, .uploading-spinner"));
    return { chipEntries, dispatched: [], uploading, hasBanner };
  } catch (_) {
    return { chipEntries: [], dispatched: [], uploading: false, hasBanner: false };
  }
};

/** Manages per-tab chrome.debugger focus/screencast keep-awake and CDP file-input upload escalation. */
export class CdpTabKeepAwake {
  static PROTOCOL_VERSION = "1.3";
  static MSG_SYNC = "WMC_SYNC_TAB_KEEP_AWAKE";
  static MSG_CDP_UPLOAD = "WMC_CDP_UPLOAD_FILES";
  static SCREENCAST_PARAMS = Object.freeze({ format: "jpeg", quality: 1, maxWidth: 64, maxHeight: 64, everyNthFrame: 30 });

  /** Initializes per-tab debugger state, counters, and event listeners. */
  constructor(opts = {}) {
    this.chromeApi = opts.chromeApi || globalThis.chrome || null;
    this.protocolVersion = String(opts.protocolVersion || CdpTabKeepAwake.PROTOCOL_VERSION);
    this.enableScreencast = opts.enableScreencast === true;
    this.nowFn = typeof opts.nowFn === "function" ? WorkerTimer.bindHostFn(opts.nowFn, globalThis) : () => Date.now();
    this.tabs = new Map();
    this.canceledByUserTabs = new Set();
    this._detachingTabs = new Set();
    this._opChains = new Map();
    this._inFlightAcquires = new Map();
    this._boundChromeApi = null;
    this.ipcBreaker = opts.ipcBreaker || CdpTabKeepAwake.createIpcBreaker({ chromeApi: this.chromeApi, keepAwake: this, timeoutMs: opts.ipcTimeoutMs, nowFn: this.nowFn });
    this._onEventFn = (source, method, params) => this._handleDebuggerEvent(source, method, params);
    this._onDetachFn = (source, reason) => this._handleDebuggerDetach(source, reason);
    this._onTabRemovedFn = (tabId) => this._handleTabRemoved(tabId);
    this.handleDebuggerEvent = this._onEventFn;
    this.handleDebuggerDetach = this._onDetachFn;
    this.handleTabRemoved = this._onTabRemovedFn;
    if (this.chromeApi) this.bindChromeApi(this.chromeApi);
  }

  /** Binds chrome.debugger and chrome.tabs listeners idempotently. */
  bindChromeApi(chromeApi = globalThis.chrome) {
    if (!chromeApi || typeof chromeApi !== "object") return this;
    this.chromeApi = chromeApi;
    if (this._boundChromeApi === chromeApi) return this;
    this._boundChromeApi = chromeApi;
    chromeApi.debugger?.onEvent?.addListener?.(this._onEventFn);
    chromeApi.debugger?.onDetach?.addListener?.(this._onDetachFn);
    chromeApi.tabs?.onRemoved?.addListener?.(this._onTabRemovedFn);
    return this;
  }

  /** Returns true when tabId holds an active keep-awake record. */
  isHeld(tabId) {
    const id = CdpTabKeepAwake._normTabId(tabId);
    return id !== null && Boolean(this.tabs.get(id)?.active);
  }

  /** Returns true when user dismissed the debugger banner for tabId. */
  isSuppressedByUser(tabId) {
    const id = CdpTabKeepAwake._normTabId(tabId);
    return id !== null && this.canceledByUserTabs.has(id);
  }

  /** Clears canceled_by_user suppression on tabId upon explicit start. */
  clearUserSuppression(tabId) {
    const id = CdpTabKeepAwake._normTabId(tabId);
    return id !== null ? this.canceledByUserTabs.delete(id) : false;
  }

  /** Returns a shallow status snapshot for tabId and screencast counters. */
  getTabStatus(tabId) {
    const id = CdpTabKeepAwake._normTabId(tabId), entry = id !== null ? this.tabs.get(id) || null : null;
    return {
      tabId: id, active: Boolean(entry?.active), attachedByUs: Boolean(entry?.attachedByUs),
      externalDebugger: Boolean(entry?.externalDebugger), screencastFramesAcked: Number(entry?.screencastFramesAcked) || 0,
      screencastActive: Boolean(entry?.active && entry?.attachedByUs && entry?.screencastActive),
      sleepBridgeArmed: Boolean(entry?.active && entry?.sleepBridgeArmed),
      lastScreencastFrameAt: entry?.lastScreencastFrameAt ?? null,
      suppressedByUser: id !== null ? this.canceledByUserTabs.has(id) : false, reason: entry?.reason || "",
    };
  }

  /** Creates a TabIpcBreaker wired to detach chrome.debugger when a tab hangs. */
  static createIpcBreaker(opts = {}) {
    return new TabIpcBreaker({ ...(opts || {}), chromeApi: opts?.chromeApi || globalThis.chrome || null, keepAwake: opts?.keepAwake || null });
  }

  /** Attaches chrome.debugger to tabId and enables CDP focus (screencast opt-in). */
  async acquire(tabId, opts = {}) {
    const id = CdpTabKeepAwake._normTabId(tabId);
    if (id === null) return { ok: false, attached: false, skipped: true, reason: "invalid_tab_id" };
    const effChrome = opts.chromeApi || this.chromeApi;
    if (effChrome) this.bindChromeApi(effChrome);
    const wantArm = Boolean(opts.armSleepBridge || opts.forceSleepBridge), explicit = opts.explicitStart === true;
    const wantSc = opts.enableScreencast !== undefined ? opts.enableScreencast === true : this.enableScreencast;
    const inFlight = this._inFlightAcquires.get(id);
    if (inFlight && (!wantArm || inFlight.armSleepBridge) && (!wantSc || inFlight.enableScreencast) && (!explicit || inFlight.explicitStart)) return await inFlight.promise;
    const op = this._enqueueTabOp(id, async () => {
      if (explicit) { this.canceledByUserTabs.delete(id); this.ipcBreaker?.resetTab?.(id); }
      if (this.canceledByUserTabs.has(id)) return { ok: false, tabId: id, attached: false, suppressed: true, reason: "canceled_by_user" };
      const dbg = effChrome?.debugger;
      if (!dbg || typeof dbg.attach !== "function" || typeof dbg.sendCommand !== "function") {
        return { ok: false, tabId: id, attached: false, skipped: true, reason: "debugger_unavailable" };
      }
      const existing = this.tabs.get(id) || null;
      if (existing?.active && existing.externalDebugger) {
        existing.reason = String(opts.reason || existing.reason || "already_attached");
        existing.sprintId = String(opts.sprintId ?? existing.sprintId ?? ""); existing.updatedAt = this.nowFn();
        return { ok: true, tabId: id, attached: false, externalDebugger: true, screencastFramesAcked: 0, reason: "already_attached", reused: true };
      }
      if (existing?.active && existing.attachedByUs) {
        if ((wantArm && !existing.sleepBridgeArmed) || (wantSc && !existing.screencastActive)) {
          const armRes = await this._applyActiveCdpState(dbg, id, effChrome, wantArm && !existing.sleepBridgeArmed, true, wantSc && !existing.screencastActive);
          if (!armRes.ok) { this.tabs.delete(id); return { ok: false, tabId: id, attached: false, nonFatal: true, reason: "cdp_detached", error: armRes.error }; }
          if (armRes.sleepBridgeArmed) existing.sleepBridgeArmed = true;
          if (armRes.screencastStarted) existing.screencastActive = true;
        }
        existing.reason = String(opts.reason || existing.reason || "keep_awake");
        existing.sprintId = String(opts.sprintId ?? existing.sprintId ?? ""); existing.updatedAt = this.nowFn();
        return { ok: true, tabId: id, attached: true, externalDebugger: false, screencastActive: Boolean(existing.screencastActive), sleepBridgeArmed: Boolean(existing.sleepBridgeArmed), screencastFramesAcked: Number(existing.screencastFramesAcked) || 0, lastScreencastFrameAt: existing.lastScreencastFrameAt ?? null, reason: "active", reused: true };
      }
      try {
        await CdpTabKeepAwake._invokeDebugger(dbg, "attach", [{ tabId: id }, this.protocolVersion], effChrome);
      } catch (err) {
        const msg = String(err?.message || err || "");
        if (!ALREADY_ATTACHED_RE.test(msg)) return { ok: false, tabId: id, attached: false, nonFatal: true, reason: "attach_failed", error: msg };
        this.tabs.set(id, { tabId: id, active: true, attachedByUs: false, externalDebugger: true, screencastActive: false, screencastFramesAcked: 0, lastScreencastFrameAt: null, reason: String(opts.reason || "already_attached"), sprintId: String(opts.sprintId || ""), updatedAt: this.nowFn() });
        return { ok: true, tabId: id, attached: false, externalDebugger: true, screencastFramesAcked: 0, reason: "already_attached" };
      }
      const cdpOk = await this._applyActiveCdpState(dbg, id, effChrome, wantArm, false, wantSc);
      if (!cdpOk.ok) { this.tabs.delete(id); return { ok: false, tabId: id, attached: false, nonFatal: true, reason: "cdp_detached", error: cdpOk.error }; }
      const acked = Number(existing?.screencastFramesAcked) || 0, lastFrameAt = existing?.lastScreencastFrameAt ?? null, scOn = Boolean(cdpOk.screencastStarted), armed = Boolean(existing?.sleepBridgeArmed || cdpOk.sleepBridgeArmed);
      this.tabs.set(id, { tabId: id, active: true, attachedByUs: true, externalDebugger: false, screencastActive: scOn, sleepBridgeArmed: armed, screencastFramesAcked: acked, lastScreencastFrameAt: lastFrameAt, reason: String(opts.reason || existing?.reason || "keep_awake"), sprintId: String(opts.sprintId ?? existing?.sprintId ?? ""), updatedAt: this.nowFn() });
      return { ok: true, tabId: id, attached: true, externalDebugger: false, screencastActive: scOn, sleepBridgeArmed: armed, screencastFramesAcked: acked, lastScreencastFrameAt: lastFrameAt, reason: "active" };
    });
    const tracked = { promise: op, armSleepBridge: wantArm, enableScreencast: wantSc, explicitStart: explicit };
    this._inFlightAcquires.set(id, tracked);
    try { return await op; } finally { if (this._inFlightAcquires.get(id) === tracked) this._inFlightAcquires.delete(id); }
  }

  /** Acquires keep-awake when active is true and releases when false. */
  async syncActive(tabId, active = true, opts = {}) {
    return active ? await this.acquire(tabId, opts) : await this.release(tabId, opts.reason || "inactive", opts);
  }

  /** Escalates attachment staging sequentially with live tray diff. */
  async uploadFilesViaDebugger(tabId, fileSpecs = [], opts = {}) {
    const id = CdpTabKeepAwake._normTabId(tabId);
    const specs = Array.isArray(fileSpecs) ? fileSpecs.filter((s) => s && typeof s === "object") : [];
    if (id === null || specs.length === 0) {
      return { ok: false, tabId: id, uploadedCount: 0, skipped: true, reason: id === null ? "invalid_tab_id" : "empty_specs" };
    }
    const effChrome = opts.chromeApi || this.chromeApi;
    if (!this.tabs.get(id)?.attachedByUs && !this.tabs.get(id)?.externalDebugger && (!this.canceledByUserTabs.has(id) || opts.explicitStart === true)) {
      await this.acquire(id, { ...opts, chromeApi: effChrome, reason: opts.reason || "cdp_upload" });
    }
    return await this._enqueueTabOp(id, async () => {
      const entry = this.tabs.get(id) || null, dbg = effChrome?.debugger;
      if (!dbg || typeof dbg.sendCommand !== "function" || !entry?.attachedByUs) {
        const why = entry?.externalDebugger ? "external_debugger" : (this.canceledByUserTabs.has(id) ? "canceled_by_user" : "debugger_not_attached");
        return { ok: false, tabId: id, uploadedCount: 0, skipped: true, reason: why };
      }
      let domEnabled = false;
      try {
        const diff = await CdpTabKeepAwake._diffRemainingStageSpecs(id, specs, this, effChrome, {
          pollDispatchedMs: opts.dispatchedPollMs ?? 5000, postSpinnerSettleMs: opts.postSpinnerSettleMs ?? 1200,
          pollStepMs: opts.dispatchedPollIntervalMs ?? 150, nowFn: this.nowFn,
        });
        if (diff.remaining.length === 0) {
          if (opts.prompt) await this._evaluateGestureUpload(dbg, id, [], String(opts.prompt || ""), true, { ...opts, skipInputDispatch: true, expectedMinChips: 0 }, effChrome);
          return { ok: true, tabId: id, uploadedCount: specs.length, skippedAlreadyMounted: true, method: "already_mounted", nodeId: 0 };
        }
        if (diff.undispatched.length === 0) {
          return { ok: false, tabId: id, uploadedCount: 0, skippedAlreadyDispatched: true, reason: "already_dispatched_in_main_world", error: "ATTACHMENT_FAILED: MAIN world already dispatched file transfer without chip mount." };
        }
        domEnabled = true;
        const nodeId = await this._resolveOrMountFileInputNodeId(dbg, id, effChrome);
        const hostPaths = diff.undispatched.map((s) => CdpTabKeepAwake._extractHostPath(s)).filter((p) => p.startsWith("/"));
        if (nodeId > 0 && hostPaths.length === diff.undispatched.length) {
          return await this._uploadHostPathsViaDom(dbg, id, specs, diff.undispatched, diff.chips, nodeId, opts, effChrome);
        }
        return await this._uploadSpecsViaRuntimeLoop(dbg, id, specs, diff.undispatched, nodeId, opts, effChrome);
      } catch (err) {
        return { ok: false, tabId: id, uploadedCount: 0, reason: "cdp_upload_failed", error: String(err?.message || err || "") };
      } finally {
        if (domEnabled) await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [{ tabId: id }, "DOM.disable", {}], effChrome).catch(() => {});
      }
    });
  }

  /** Stops active screencast and detaches debugger without touching DevTools. */
  async release(tabId, reason = "released", opts = {}) {
    const id = CdpTabKeepAwake._normTabId(tabId);
    if (id === null) return { ok: true, released: false, detached: false, reason: "invalid_tab_id" };
    const effChrome = opts.chromeApi || this.chromeApi;
    return await this._enqueueTabOp(id, async () => {
      const entry = this.tabs.get(id) || null;
      this.tabs.delete(id);
      if (!entry || !entry.attachedByUs) return { ok: true, tabId: id, released: Boolean(entry), detached: false, reason };
      const dbg = effChrome?.debugger;
      if (!dbg || typeof dbg.detach !== "function") return { ok: true, tabId: id, released: true, detached: false, reason };
      this._detachingTabs.add(id);
      try {
        if (typeof dbg.sendCommand === "function") {
          if (entry.sleepBridgeArmed) {
            const clrExpr = "(() => { if (typeof window !== 'undefined') delete window.__WMC_GEMX_FORCE_SLEEP_BRIDGE__; try { document?.documentElement?.removeAttribute?.('data-wmc-gemx-force-sleep-bridge'); } catch (_) {} return true; })()";
            await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [{ tabId: id }, "Runtime.evaluate", { expression: clrExpr, returnByValue: true }], effChrome).catch(() => {});
          }
          if (entry.screencastActive) await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [{ tabId: id }, "Page.stopScreencast", {}], effChrome).catch(() => {});
          await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [{ tabId: id }, "Emulation.setFocusEmulationEnabled", { enabled: false }], effChrome).catch(() => {});
        }
        await CdpTabKeepAwake._invokeDebugger(dbg, "detach", [{ tabId: id }], effChrome).catch((err) => { if (!DETACHED_OR_CLOSED_RE.test(String(err?.message || err || ""))) throw err; });
        return { ok: true, tabId: id, released: true, detached: true, screencastFramesAcked: Number(entry.screencastFramesAcked) || 0, reason };
      } catch (err) { return { ok: true, tabId: id, released: true, detached: false, reason, error: String(err?.message || err) }; }
      finally { this._detachingTabs.delete(id); }
    });
  }

  /** Releases all currently tracked keep-awake tabs cleanly. */
  async releaseAll(reason = "dispose", opts = {}) {
    const ids = Array.from(this.tabs.keys());
    for (const id of ids) await this.release(id, reason, opts);
    return { ok: true, releasedCount: ids.length };
  }

  /** Stages files and prompt with CDP escalation and chip settling. */
  static async stageWithColdEscalation(
    tabId,
    { runStageFn, runReadyFn = null, fileSpecs = [], prompt = "", isColdTab = false, editorWaitMs = 15000, keepAwake = null, chromeApi = globalThis.chrome, sleepFn = null, opts = {} } = {}
  ) {
    const slp = CdpTabKeepAwake._bindSleep(sleepFn);
    const settleCold = async (res) => {
      if (res?.ok && isColdTab && fileSpecs.length > 0 && !res.coldTabSettled) {
        await UploadSpinnerTimeoutHelper.waitColdTabPostUploadSettle({ isColdTab, fileCount: fileSpecs.length, settleMs: opts?.coldTabPostUploadSettleMs, sleepFn: slp });
      }
      return res;
    };
    let stageRes = await runStageFn();
    const errStr = String(stageRes?.error || "");
    const isAttachFail = fileSpecs.length > 0 && /ATTACHMENT_FAILED/i.test(errStr);
    const isPopulateFail = Boolean(prompt && prompt.trim()) && /EDITOR_POPULATE_FAILED/i.test(errStr);
    if ((stageRes && stageRes.ok) || (!isAttachFail && !isPopulateFail)) return await settleCold(stageRes);
    const autoTransient = Boolean(opts?.autoCreateKeepAwake && !keepAwake && chromeApi?.debugger);
    const effKeepAwake = keepAwake || (autoTransient ? new CdpTabKeepAwake({ chromeApi }) : null);
    const hasCustomPost = opts?.postSpinnerSettleMs !== undefined;
    const postSpinMs = hasCustomPost ? Math.max(0, Number(opts.postSpinnerSettleMs) || 0) : 1200;
    const cleanSlate = Boolean(isColdTab || opts?.cleanSlate), stageExtra = cleanSlate ? { cleanSlate: true } : {};
    const normId = CdpTabKeepAwake._normTabId(tabId);
    let hasPolled = false, sawBanner = normId !== null && STAGE_BANNER_TABS.has(normId);
    const basePoll = () => ({ postSpinnerSettleMs: postSpinMs, pollStepMs: opts?.dispatchedPollIntervalMs ?? 150, sleepFn: slp, nowFn: opts?.nowFn || effKeepAwake?.nowFn });
    const diffSpecs = async (firstPass = true) => {
      const cfg = firstPass
        ? { ...basePoll(), pollDispatchedMs: hasPolled ? 0 : (opts?.dispatchedPollMs ?? 5000), unconditionalSettleMs: !hasPolled && hasCustomPost ? postSpinMs : 0 }
        : { ...basePoll(), pollDispatchedMs: postSpinMs };
      if (firstPass) hasPolled = true;
      const d = await CdpTabKeepAwake._diffRemainingStageSpecs(tabId, fileSpecs, effKeepAwake, chromeApi, cfg);
      sawBanner = Boolean(sawBanner || d.hasBanner);
      return d;
    };
    const stageWithDiff = (tag, d, empty = false) =>
      runStageFn({ [tag]: true, ...stageExtra, remainingSpecs: empty ? [] : d.undispatched, fileSpecs: empty ? [] : d.undispatched, mountedChipLabels: d.chips });
    const finalizeOk = async (res) => {
      if (res?.ok && fileSpecs.length > 0 && (sawBanner || (normId !== null && STAGE_BANNER_TABS.has(normId)))) {
        await CdpTabKeepAwake.clearStageErrorBannerInTab(tabId, { keepAwake: effKeepAwake, chromeApi });
      }
      return await settleCold(res);
    };
    try {
      if (isPopulateFail && typeof effKeepAwake?.acquire === "function") {
        await effKeepAwake.acquire(tabId, { chromeApi, reason: "cdp_populate_focus", explicitStart: true }).catch(() => null);
        if (typeof runReadyFn === "function") await runReadyFn(Math.min(4000, editorWaitMs)).catch(() => null);
        stageRes = await stageWithDiff("afterCdpFocus", await diffSpecs(true));
        if (stageRes?.ok) return await finalizeOk(stageRes);
      }
      if (fileSpecs.length > 0 && /ATTACHMENT_FAILED/i.test(String(stageRes?.error || ""))) {
        const preCdpDiff = await diffSpecs(true);
        if (preCdpDiff.remaining.length === 0) {
          stageRes = await stageWithDiff("afterCdpUpload", preCdpDiff, true);
          if (stageRes?.ok) return await finalizeOk(stageRes);
        } else if (preCdpDiff.undispatched.length > 0 && typeof effKeepAwake?.uploadFilesViaDebugger === "function") {
          const allSpecNames = fileSpecs.map((s) => String(s?.safeName || s?.uploadName || s?.name || "")).filter(Boolean);
          const cdpRes = await effKeepAwake.uploadFilesViaDebugger(tabId, preCdpDiff.undispatched, { chromeApi, prompt, allSpecNames, ...stageExtra, ...(opts || {}) }).catch(() => null);
          if (cdpRes?.ok) {
            stageRes = await stageWithDiff("afterCdpUpload", await diffSpecs(false));
            if (stageRes?.ok) return await finalizeOk(stageRes);
          }
        }
      }
      if (isColdTab) {
        const preColdDiff = await diffSpecs(true);
        if (fileSpecs.length === 0 || preColdDiff.remaining.length === 0 || preColdDiff.undispatched.length > 0) {
          const delayMs = opts?.coldRetryDelayMs !== undefined ? Math.max(0, Number(opts.coldRetryDelayMs) || 0) : 250;
          if (delayMs > 0 && typeof sleepFn === "function") await slp(delayMs);
          if (typeof runReadyFn === "function") await runReadyFn(Math.min(4000, editorWaitMs)).catch(() => null);
          stageRes = await stageWithDiff("afterColdRetry", await diffSpecs(false));
        }
      }
      return await finalizeOk(stageRes);
    } finally {
      if (autoTransient && effKeepAwake) await effKeepAwake.release(tabId, "transient_cdp_upload", { chromeApi }).catch(() => {});
    }
  }

  /** Surfaces a stage error or warning via HUD notice or MAIN-world banner. */
  static async notifyStageErrorInTab(
    tabId,
    errText,
    { fileSpecs = [], msg = {}, kind = "stage", brandLabel = "MetaClaw", noticeType = "WMC_SHOW_NOTICE", bannerId = "wmc-gemx-stage-error-banner", injectedAttr = "data-gemx-injected", chromeApi = globalThis.chrome, sleepFn = null, keepAwake = null, opts = {} } = {}
  ) {
    if (!tabId || !errText) return { ok: false, delivered: false };
    const isWarn = kind === "warning" || opts?.isError === false, packLbl = CdpTabKeepAwake._formatPackLabel(fileSpecs, msg);
    const head = isWarn ? `⚠️ ${brandLabel} composer guard` : (kind === "handoff" ? `❌ ${brandLabel} sprint handoff stage failed` : `❌ ${brandLabel} stage failed`);
    const message = (packLbl ? `${head} (${packLbl}): ` : `${head}: `) + String(errText);
    const retryMs = opts?.noticeRetryDelayMs !== undefined ? Math.max(0, Number(opts.noticeRetryDelayMs) || 0) : 60;
    const slp = typeof sleepFn === "function" ? CdpTabKeepAwake._bindSleep(sleepFn) : null;
    const brk = opts?.ipcBreaker || keepAwake?.ipcBreaker || CdpTabKeepAwake.createIpcBreaker({ chromeApi, keepAwake, timeoutMs: opts?.ipcTimeoutMs });
    if (chromeApi?.tabs && typeof chromeApi.tabs.sendMessage === "function") {
      for (let attempt = 0; attempt < 2; attempt++) {
        const out = await brk.sendMessage(tabId, { type: noticeType, message, isError: !isWarn }, { chromeApi, timeoutMs: opts?.ipcTimeoutMs });
        if (out?.ok && out.result?.ok) return { ok: true, delivered: true, via: "hud_notice", message };
        if (out?.timedOut || out?.hung) break;
        if (attempt === 0 && retryMs > 0 && slp) await slp(retryMs);
      }
    }
    const ex = await brk.executeScript(tabId, { target: { tabId }, world: "MAIN", func: renderFallbackStageErrorBannerInMainWorld, args: [{ message, bannerId, injectedAttr }] }, { chromeApi, timeoutMs: opts?.ipcTimeoutMs });
    if (ex?.ok) {
      const normId = CdpTabKeepAwake._normTabId(tabId);
      if (normId !== null) STAGE_BANNER_TABS.add(normId);
      return { ok: true, delivered: true, via: "main_world_banner", message };
    }
    return { ok: false, delivered: false, message };
  }

  /** Clears any injected stage-error banner in tabId once chips mount. */
  static async clearStageErrorBannerInTab(tabId, { keepAwake = null, chromeApi = globalThis.chrome, ipcBreaker = null } = {}) {
    const id = CdpTabKeepAwake._normTabId(tabId);
    if (id === null) return { ok: false, removed: false };
    STAGE_BANNER_TABS.delete(id);
    if (keepAwake?.tabs?.get(id)?.attachedByUs && typeof chromeApi?.debugger?.sendCommand === "function") {
      const expr = "(" + Function.prototype.toString.call(clearStageErrorBannerInMainWorld) + ")()";
      const out = await CdpTabKeepAwake._invokeDebugger(chromeApi.debugger, "sendCommand", [{ tabId: id }, "Runtime.evaluate", { expression: expr, returnByValue: true }], chromeApi).catch(() => null);
      return out?.result?.value || { ok: false, removed: false };
    }
    const brk = ipcBreaker || keepAwake?.ipcBreaker || CdpTabKeepAwake.createIpcBreaker({ chromeApi, keepAwake });
    const ex = await brk.executeScript(id, { target: { tabId: id }, world: "MAIN", func: clearStageErrorBannerInMainWorld }, { chromeApi });
    const val = ex?.ok ? ex.results?.[0]?.result : null;
    return val && typeof val === "object" ? val : { ok: Boolean(val), removed: false };
  }

  _handleDebuggerEvent(source, method, params = {}) {
    if (method !== "Page.screencastFrame") return { ok: false, acked: false };
    const id = CdpTabKeepAwake._normTabId(source?.tabId);
    const entry = id !== null ? this.tabs.get(id) || null : null;
    if (!entry || !entry.attachedByUs || this._detachingTabs.has(id)) return { ok: false, acked: false };
    const ts = this.nowFn();
    entry.screencastFramesAcked = (Number(entry.screencastFramesAcked) || 0) + 1;
    entry.lastScreencastFrameAt = ts;
    entry.updatedAt = ts;
    const sessionId = params?.sessionId, dbg = this.chromeApi?.debugger;
    if (sessionId !== undefined && sessionId !== null && typeof dbg?.sendCommand === "function") {
      CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [{ tabId: id }, "Page.screencastFrameAck", { sessionId }], this.chromeApi).catch(() => {});
      return { ok: true, acked: true, tabId: id, screencastFramesAcked: entry.screencastFramesAcked, lastScreencastFrameAt: ts };
    }
    return { ok: true, acked: false, tabId: id, screencastFramesAcked: entry.screencastFramesAcked, lastScreencastFrameAt: ts };
  }

  _handleDebuggerDetach(source, reason = "") {
    const id = CdpTabKeepAwake._normTabId(source?.tabId);
    if (id === null) return;
    this.tabs.delete(id);
    if (String(reason || "").toLowerCase() === "canceled_by_user" && !this._detachingTabs.has(id)) this.canceledByUserTabs.add(id);
  }

  _handleTabRemoved(tabId) {
    const id = CdpTabKeepAwake._normTabId(tabId);
    if (id !== null) { this.tabs.delete(id); this.canceledByUserTabs.delete(id); this._detachingTabs.delete(id); this.ipcBreaker?.clearTab?.(id); }
  }

  async _resolveOrMountFileInputNodeId(dbg, tabId, effChrome, skipEnable = false) {
    const target = { tabId };
    if (!skipEnable) await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [target, "DOM.enable", {}], effChrome).catch(() => {});
    const queryOnce = async () => {
      const doc = await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [target, "DOM.getDocument", { depth: 0, pierce: false }], effChrome);
      const rootId = Number(doc?.root?.nodeId) || 0;
      if (!rootId) return 0;
      const found = await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [target, "DOM.querySelector", { nodeId: rootId, selector: 'input[type="file"]' }], effChrome);
      return Number(found?.nodeId) || 0;
    };
    const initialId = await queryOnce().catch(() => 0);
    if (initialId > 0) return initialId;
    const mountExpr =
      "(() => { const d = document, proto = typeof HTMLInputElement !== 'undefined' ? HTMLInputElement.prototype : null, orig = proto ? proto.click : null; if (proto) proto.click = function () {}; try { const b = d.querySelector('input-container button:not([disabled])[aria-label*=\"upload\" i], input-container button:not([disabled])[aria-label*=\"add file\" i], input-container button:not([disabled])[aria-label*=\"attach\" i], .upload-card-button:not([disabled])'); if (b) b.click(); const m = Array.from(d.querySelectorAll('.cdk-overlay-container [role=\"menuitem\"], [role=\"menu\"] button')).find((e) => /upload\\s+(?:a\\s+)?files?|local\\s+files?|from\\s+(?:computer|device)/i.test(e.textContent || '')); if (m) m.click(); d.body?.dispatchEvent?.(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true })); } finally { if (proto && orig) proto.click = orig; } return Boolean(d.querySelector('input[type=\"file\"]')); })()";
    await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [target, "Runtime.evaluate", { expression: mountExpr, userGesture: true, returnByValue: true }], effChrome).catch(() => {});
    return await queryOnce().catch(() => 0);
  }

  async _queryMountedChipLabels(dbg, tabId, effChrome, includeMeta = false) {
    const expr = "(" + Function.prototype.toString.call(readLiveChipLabelsInMainWorld) + ")()";
    try {
      const out = await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [{ tabId }, "Runtime.evaluate", { expression: expr, returnByValue: true }], effChrome);
      const val = out?.result?.value || {};
      const chips = Array.isArray(val.chipEntries) ? val.chipEntries.map((s) => String(s || "").trim()).filter(Boolean) : [];
      if (!includeMeta) return chips;
      const dispatched = Array.isArray(val.dispatched) ? val.dispatched.map((s) => String(s || "").trim()).filter(Boolean) : [];
      return { chips, dispatched, uploading: Boolean(val.uploading) };
    } catch (_) {
      return includeMeta ? { chips: [], dispatched: [], uploading: false } : [];
    }
  }

  static async _ensureUploaderClass() {
    if (!CdpTabKeepAwake._uploaderCls) CdpTabKeepAwake._uploaderCls = GeminiComposerUploader;
    return CdpTabKeepAwake._uploaderCls;
  }

  static _extractHostPath(spec) {
    const p = String(spec?.localPath || spec?.hostPath || spec?.filePath || spec?.absPath || "").trim();
    if (!p) return "";
    if (typeof spec?.content === "string" && spec.content.length > 0 && !/\.(?:txt|py|md|markdown|pdf|png|jpe?g|gif|webp|zip|gz|tgz|m4a|mp3|aac|wav|ogg|opus|flac|mp4|mov|webm)$/i.test(p)) return "";
    return p;
  }

  static async _diffRemainingStageSpecs(tabId, fileSpecs, keepAwake, chromeApi, pollOpts = null) {
    const specs = Array.isArray(fileSpecs) ? fileSpecs : [];
    if (specs.length === 0) return { chips: [], remaining: [], undispatched: [], dispatched: [], uploading: false, hasBanner: false };
    const id = CdpTabKeepAwake._normTabId(tabId), uploaderCls = await CdpTabKeepAwake._ensureUploaderClass();
    const normList = (arr) => (Array.isArray(arr) ? arr.map((s) => String(s || "").trim()).filter(Boolean) : []);
    const brk = pollOpts?.ipcBreaker || keepAwake?.ipcBreaker || CdpTabKeepAwake.createIpcBreaker({ chromeApi, keepAwake, timeoutMs: pollOpts?.ipcTimeoutMs });
    const readSnap = async () => {
      if (id !== null && keepAwake?.tabs?.get(id)?.attachedByUs && chromeApi?.debugger?.sendCommand) {
        return await keepAwake._queryMountedChipLabels(chromeApi.debugger, id, chromeApi, true);
      }
      if (id !== null && typeof chromeApi?.scripting?.executeScript === "function") {
        const ex = await brk.executeScript(id, { target: { tabId: id }, world: "MAIN", func: readLiveChipLabelsInMainWorld }, { chromeApi, timeoutMs: pollOpts?.ipcTimeoutMs });
        const raw = ex?.ok ? ex.results?.[0]?.result : null;
        if (Array.isArray(raw)) return { chips: normList(raw), dispatched: [], uploading: false, hasBanner: false };
        if (raw && typeof raw === "object") {
          return { chips: normList(raw.chipEntries), dispatched: normList(raw.dispatched), uploading: Boolean(raw.uploading), hasBanner: Boolean(raw.hasBanner) };
        }
      }
      return { chips: [], dispatched: [], uploading: false, hasBanner: false };
    };
    const evalSnap = (snap) => {
      const remaining = snap.chips.length > 0 ? uploaderCls.findMissingSpecsAgainstChips(specs, snap.chips) : specs.slice();
      const undispatched = snap.dispatched.length > 0 ? uploaderCls.findMissingSpecsAgainstChips(remaining, snap.dispatched) : remaining.slice();
      return { chips: snap.chips, remaining, undispatched, dispatched: snap.dispatched, uploading: snap.uploading, hasBanner: Boolean(snap.hasBanner) };
    };
    let cur = evalSnap(await readSnap()), sawBanner = Boolean(cur.hasBanner || (id !== null && STAGE_BANNER_TABS.has(id)));
    const maxMs = pollOpts && Number.isFinite(Number(pollOpts.pollDispatchedMs)) ? Math.max(0, Number(pollOpts.pollDispatchedMs)) : 0;
    const postSpinMs = pollOpts && Number.isFinite(Number(pollOpts.postSpinnerSettleMs)) ? Math.max(0, Number(pollOpts.postSpinnerSettleMs)) : (maxMs > 0 ? 1200 : 0);
    const uncondMs = pollOpts && Number.isFinite(Number(pollOpts.unconditionalSettleMs)) ? Math.max(0, Number(pollOpts.unconditionalSettleMs)) : 0;
    let sawSpin = Boolean(cur.uploading), spinEndAt = 0;
    if (cur.remaining.length > 0 && ((maxMs > 0 && (cur.uploading || cur.undispatched.length < cur.remaining.length)) || (sawSpin && postSpinMs > 0) || uncondMs > 0)) {
      const stepMs = Math.max(20, Number(pollOpts?.pollStepMs) || 150), slp = CdpTabKeepAwake._bindSleep(pollOpts?.sleepFn);
      const now = typeof pollOpts?.nowFn === "function" ? WorkerTimer.bindHostFn(pollOpts.nowFn, globalThis) : () => Date.now(), t0 = now();
      while (cur.remaining.length > 0) {
        const elapsed = Math.max(0, now() - t0);
        const effMax = spinEndAt > 0 && postSpinMs > 0 ? Math.max(maxMs, uncondMs, (spinEndAt - t0) + postSpinMs) : (cur.uploading || cur.undispatched.length < cur.remaining.length ? Math.max(maxMs, uncondMs) : uncondMs);
        if (elapsed >= effMax) break;
        await slp(Math.min(stepMs, Math.max(10, effMax - elapsed)));
        cur = evalSnap(await readSnap());
        sawBanner = Boolean(sawBanner || cur.hasBanner);
        if (cur.uploading) { sawSpin = true; spinEndAt = 0; }
        else if (sawSpin && spinEndAt === 0) spinEndAt = now();
        if (cur.remaining.length === 0) break;
        if (!cur.uploading && cur.undispatched.length === cur.remaining.length && (!sawSpin || (spinEndAt > 0 && Math.max(0, now() - spinEndAt) >= postSpinMs)) && Math.max(0, now() - t0) >= uncondMs) break;
      }
    }
    if (cur.remaining.length === 0 && !cur.uploading && sawBanner && id !== null) await CdpTabKeepAwake.clearStageErrorBannerInTab(id, { keepAwake, chromeApi });
    return cur;
  }

  async _clearPageFileInput(dbg, tabId, effChrome) {
    const expr =
      "(() => { const d = typeof document !== 'undefined' ? document : null; for (const el of Array.from(d?.querySelectorAll?.('input\x5btype=\"file\"\x5d') || \x5b\x5d)) { try { el.multiple = false; el.removeAttribute?.('multiple'); } catch (_) {} try { if ('value' in el) el.value = ''; } catch (_) {} } return true; })()";
    await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [{ tabId }, "Runtime.evaluate", { expression: expr, returnByValue: true }], effChrome).catch(() => {});
  }

  async _uploadSpecsViaRuntimeLoop(dbg, id, allSpecs, initMissing, initNodeId, opts, effChrome) {
    const uploaderCls = await CdpTabKeepAwake._ensureUploaderClass();
    const allSpecNames = Array.isArray(opts?.allSpecNames) && opts.allSpecNames.length > 0
      ? opts.allSpecNames
      : allSpecs.map((s) => String(s?.safeName || s?.uploadName || s?.name || "")).filter(Boolean);
    let uploadedTotal = 0, lastMethod = "Runtime.evaluate", deferred = false, nodeId = initNodeId || 0;
    for (let step = 0; step < initMissing.length; step++) {
      const curChips = await this._queryMountedChipLabels(dbg, id, effChrome);
      const remSpecs = curChips.length > 0 ? uploaderCls.findMissingSpecsAgainstChips(allSpecs, curChips) : initMissing.slice(step);
      if (remSpecs.length === 0) {
        if (STAGE_BANNER_TABS.has(id)) await CdpTabKeepAwake.clearStageErrorBannerInTab(id, { keepAwake: this, chromeApi: effChrome });
        break;
      }
      if (step > 0) { await this._clearPageFileInput(dbg, id, effChrome); nodeId = (await this._resolveOrMountFileInputNodeId(dbg, id, effChrome, true)) || nodeId; }
      const spec = remSpecs[0], isLast = remSpecs.length === 1;
      const stepOpts = isLast ? { ...opts, allSpecNames } : { ...opts, allSpecNames, waitForUploadComplete: true, allowDeferredUploadVerify: false };
      const evalRes = await this._evaluateGestureUpload(dbg, id, [spec], isLast ? String(opts.prompt || "") : "", false, stepOpts, effChrome);
      if (!evalRes?.ok) return { ok: false, tabId: id, uploadedCount: uploadedTotal, method: evalRes?.method || lastMethod, nodeId, error: evalRes?.error || "Single-file Runtime.evaluate upload failed." };
      uploadedTotal += Number(evalRes.uploadedCount) || 1; lastMethod = evalRes.method || lastMethod; deferred = Boolean(evalRes.deferredUploadVerify);
      if (deferred) break;
    }
    return { ok: true, tabId: id, uploadedCount: uploadedTotal, deferredUploadVerify: deferred, method: lastMethod, nodeId, error: "" };
  }

  async _uploadHostPathsViaDom(dbg, id, specs, initMissing, initChips, initNodeId, opts, effChrome) {
    const uploaderCls = await CdpTabKeepAwake._ensureUploaderClass();
    const allSpecNames = Array.isArray(opts?.allSpecNames) && opts.allSpecNames.length > 0
      ? opts.allSpecNames
      : specs.map((s) => String(s?.safeName || s?.uploadName || s?.name || "")).filter(Boolean);
    let curChips = initChips.slice(), nodeId = initNodeId, uploadedCount = 0;
    for (let step = 0; step < initMissing.length; step++) {
      if (step > 0) { curChips = await this._queryMountedChipLabels(dbg, id, effChrome); await this._clearPageFileInput(dbg, id, effChrome); nodeId = (await this._resolveOrMountFileInputNodeId(dbg, id, effChrome, true)) || nodeId; }
      const remSpecs = curChips.length > 0 ? uploaderCls.findMissingSpecsAgainstChips(specs, curChips) : initMissing.slice(step);
      if (remSpecs.length === 0) {
        if (STAGE_BANNER_TABS.has(id)) await CdpTabKeepAwake.clearStageErrorBannerInTab(id, { keepAwake: this, chromeApi: effChrome });
        break;
      }
      const spec = remSpecs[0], hostPath = CdpTabKeepAwake._extractHostPath(spec), isLast = remSpecs.length === 1;
      await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [{ tabId: id }, "DOM.setFileInputFiles", { nodeId, files: [hostPath] }], effChrome);
      const evalRes = await this._evaluateGestureUpload(dbg, id, [spec], isLast ? String(opts.prompt || "") : "", true, {
        ...opts, allSpecNames, waitForUploadComplete: isLast ? opts.waitForUploadComplete !== false : true,
        preChipLabels: curChips, expectedMinChips: Math.max(curChips.length + 1, specs.length - remSpecs.length + 1), requireMountedChip: true,
      }, effChrome);
      if (!evalRes?.ok) return { ok: false, tabId: id, uploadedCount, method: "DOM.setFileInputFiles", nodeId, error: evalRes?.error || "DOM.setFileInputFiles verification failed." };
      uploadedCount += 1;
    }
    return { ok: true, tabId: id, uploadedCount, method: "DOM.setFileInputFiles", nodeId };
  }

  static _buildGestureUploadExpression(specs, promptStr, verifyOnly, opts = {}) {
    const wait = opts?.waitForUploadComplete !== false, tmo = Number(opts?.uploadTimeoutMs) || 45000;
    const ps = opts?.postSpinnerSettleMs !== undefined ? Math.max(0, Number(opts.postSpinnerSettleMs) || 0) : 1200;
    const rep = Boolean(opts?.replaceDraft || opts?.cleanSlate), cln = Boolean(opts?.cleanSlate), exp = String(opts?.expectedExistingPrompt || "");
    const dw = opts?.dispatchedPollMs !== undefined ? Math.max(0, Number(opts.dispatchedPollMs) || 0) : 5000;
    const allNames = Array.isArray(opts?.allSpecNames) && opts.allSpecNames.length > 1 ? opts.allSpecNames : null;
    if (verifyOnly) {
      const minChips = opts?.expectedMinChips !== undefined ? Math.max(0, Number(opts.expectedMinChips) || 0) : 1;
      const tgtList = Array.isArray(specs) ? specs.slice(0, 1).map((s) => String(s?.safeName || s?.uploadName || s?.name || "")).filter(Boolean) : [];
      const vJson = JSON.stringify({ p: String(promptStr || ""), min: minChips, tgts: tgtList, all: allNames, pre: Array.isArray(opts?.preChipLabels) ? opts.preChipLabels : null, skip: Boolean(opts?.skipInputDispatch), wait, tmo, ps, rep, cln, exp });
      return (
        "(async () => { const cfg = " + vJson + ", w = typeof window !== 'undefined' ? window : null, rt = w?.__WMC_GEMINI_RUNTIME__, d = typeof document !== 'undefined' ? document : null, inp = !cfg.skip ? d?.querySelector?.('input\x5btype=\"file\"\x5d') : null;" +
        " const clrB = () => { const bId = \x5b'wmc', 'gemx', 'stage', 'error', 'banner'\x5d.join('-'); (d?.getElementById?.(bId) || d?.querySelector?.('#' + bId))?.remove?.(); };" +
        " const normN = (v) => { const r = v?.safeName || v?.uploadName || v?.name || v; return String(rt?.toSafeUploadName ? rt.toSafeUploadName(r) : r).toLowerCase(); };" +
        " const chkMiss = (tr) => { if (cfg.tgts.length && cfg.pre) rt?.recordStepVerifiedChip?.(cfg.pre, tr.entries, cfg.tgts\x5b0\x5d); if (cfg.tgts.length === 1 && cfg.pre && rt?.hasNewChipForSpec?.(cfg.pre, tr.entries, cfg.tgts\x5b0\x5d)) return 0; if (!cfg.tgts.length || !rt?.findMissingFilesInDom) return 0; if (cfg.all && cfg.all.length > 1) { const mAll = rt.findMissingFilesInDom(cfg.all), tSafe = normN(cfg.tgts\x5b0\x5d); if (!mAll.length) clrB(); return mAll.some((x) => normN(x) === tSafe) ? 1 : 0; } const m = rt.findMissingFilesInDom(cfg.tgts); if (!m.length) clrB(); return m.length; };" +
        " if (inp) { try { inp.multiple = false; inp.removeAttribute?.('multiple'); } catch (_) {} for (const k of \x5b'input', 'change'\x5d) inp.dispatchEvent(new Event(k, { bubbles: true })); }" +
        " const slp = (ms) => (rt?.sleep ? rt.sleep(ms) : new Promise((r) => (typeof w?.setTimeout === 'function' ? w.setTimeout(r, ms) : setTimeout(r, ms))));" +
        " if (cfg.min > 0) { for (let i = 0; i < 42; i++) { const tr = rt?.collectAttachmentChipEntries?.() || { topChipCount: 0, entries: \x5b\x5d }, up = Boolean(rt?.isFileUploadInProgress?.()), miss = chkMiss(tr); if ((tr.topChipCount || 0) >= cfg.min && miss === 0 && !up) break; await slp(120); }" +
        " if (cfg.wait) { const sCap = Math.max(10, Math.ceil(cfg.tmo / 150)); for (let s = 0; s < sCap && rt?.isFileUploadInProgress?.(); s++) { await slp(150); const tr = rt?.collectAttachmentChipEntries?.(); if (tr?.entries) chkMiss(tr); }" +
        " for (let p = 0, pCap = Math.max(1, Math.ceil(cfg.ps / 120)); p < pCap; p++) { const tr = rt?.collectAttachmentChipEntries?.() || { topChipCount: 0, entries: \x5b\x5d }, miss = chkMiss(tr); if ((tr.topChipCount || 0) >= cfg.min && miss === 0 && !rt?.isFileUploadInProgress?.()) break; await slp(120); } } }" +
        " if (rt?.findMissingFilesInDom && (cfg.all?.length || cfg.tgts.length) && !rt.findMissingFilesInDom(cfg.all?.length ? cfg.all : cfg.tgts).length) clrB();" +
        " if (inp) { try { if ('value' in inp) inp.value = ''; } catch (_) {} }" +
        " if (cfg.p) { const ed = rt?.getPromptEditor?.(); if (cfg.cln && ed && rt?.populatePromptEditor) await rt.populatePromptEditor(ed, cfg.p, undefined, { forceReplace: true, appendIfNonEmpty: false }); else if (rt?.injectPromptPreFillOnly) await rt.injectPromptPreFillOnly(cfg.p, { replaceDraft: cfg.rep, expectedExistingPrompt: cfg.exp }); else if (ed && !String(rt.getEditorPlainText?.(ed) || '').trim()) await rt.populatePromptEditor(ed, cfg.p); }" +
        " return { ok: true, method: 'DOM.setFileInputFiles' }; })()"
      );
    }
    const def = Boolean(opts?.allowDeferredUploadVerify || !wait), singleSpecs = Array.isArray(specs) ? specs.slice(0, 1) : [];
    const s0 = singleSpecs[0];
    const resolvedMime = s0
      ? GeminiComposerUploader.inferUploadMime(
          s0.safeName || s0.uploadName || s0.name || "file.txt",
          s0.mimeType || s0.mime_type || "",
          Boolean(s0.encoding === "base64" || s0.isBase64 || s0.is_binary || s0.isBinary)
        )
      : "";
    const cfgJson = JSON.stringify({
      ...(opts?.useWindowPendingSpecs ? {} : { s: singleSpecs }), ...(allNames ? { a: allNames } : {}),
      ...(resolvedMime ? { m: resolvedMime } : {}),
      ...(promptStr ? { p: String(promptStr) } : {}), w: wait, d: def, t: tmo, ps, dw,
      ...(rep ? { r: true } : {}), ...(cln ? { c: true } : {}), ...(exp ? { e: exp } : {}),
    });
    return (
      "(async()=>{const c=" + cfgJson + ",w=typeof window<'u'?window:null,raw=(c.s||w?.__WMC_CDP_PENDING_SPECS__||\x5b\x5d).slice(0,1),rt=w?.__WMC_GEMINI_RUNTIME__,d=typeof document<'u'?document:null,qF='input\x5btype=\"file\"\x5d',up=()=>Boolean(rt?.isFileUploadInProgress?.()),bId='wmc-gemx-'+'stage-error-banner',clr=()=>(d?.getElementById?.(bId)||d?.querySelector?.('#'+bId))?.remove?.(),ok=(n,m,df)=>({ok:true,uploadedCount:n,method:'Runtime.evaluate:'+m,...(df?{deferredUploadVerify:true}:{})}),nN=v=>{const r=v?.safeName||v?.uploadName||v?.name||v;return String(rt?.toSafeUploadName?.(r)||r).toLowerCase();};" +
      "const mf=x=>{if(!rt?.findMissingFilesInDom)return x;const m=rt.findMissingFilesInDom(c.a&&x.length===1?c.a:x);if((c.a||x).length&&!m.length)clr();return c.a&&x.length===1?(m.some(y=>nN(y)===nN(x\x5b0\x5d))?x:\x5b\x5d):m;};try{" +
      "const slp=m=>rt?.sleep?rt.sleep(m):new Promise(r=>w?.setTimeout?w.setTimeout(r,m):setTimeout(r,m)),fill=async()=>{if(!c.p)return;const e=rt?.getPromptEditor?.();if(c.c&&e&&rt?.populatePromptEditor)await rt.populatePromptEditor(e,c.p,void 0,{forceReplace:true,appendIfNonEmpty:false});else if(rt?.injectPromptPreFillOnly)await rt.injectPromptPreFillOnly(c.p,{replaceDraft:!!c.r,expectedExistingPrompt:c.e||''});else if(e&&!String(rt.getEditorPlainText?.(e)||'').trim())await rt.populatePromptEditor(e,c.p);};" +
      "const sp=mf(raw);if(!sp.length){if(raw.length&&!c.a)clr();await fill();return ok(0,'alreadyMounted');}const s=sp\x5b0\x5d,one=\x5bs\x5d;" +
      "if(rt?.hasDispatchedFileTransfer?.(s)||up()){let saw=up(),lim=Math.max(1,Math.ceil(c.dw/125)),psN=Math.ceil(c.ps/125);for(let i=0;i<lim||(saw&&!up()&&psN>0);i++){const b=up();if(b)saw=true;else if(saw&&psN>0){lim=i+psN;psN=0;}if(!mf(one).length&&!b){await fill();return ok(0,'polledDispatch');}await slp(125);}return c.d&&up()?ok(1,'polledDispatch',1):{ok:false,uploadedCount:0,skippedAlreadyDispatched:true,error:'ATTACHMENT_FAILED: already dispatched'};}" +
      "try{if(d?.querySelector&&!d.querySelector(qF)){const P=typeof HTMLInputElement<'u'?HTMLInputElement.prototype:null,oc=P?.click;if(P)P.click=()=>{};try{d.querySelector('\x5baria-label*=\"upload\" i\x5d:not(\x5bdisabled\x5d),\x5baria-label*=\"add file\" i\x5d:not(\x5bdisabled\x5d),.upload-card-button:not(\x5bdisabled\x5d)')?.click?.();Array.from(d.querySelectorAll?.('\x5brole=\"menuitem\"\x5d,\x5brole=\"menu\"\x5d button')||\x5b\x5d).find(e=>/upload.*files?|local files?|from (?:computer|device)/i.test(e?.textContent||''))?.click?.();}finally{if(P&&oc)P.click=oc;}}}catch(_){}" +
      "if(rt?.attachOrStageFiles){try{const n=await rt.attachOrStageFiles(one,{preservePromptText:c.p||'',waitForUploadComplete:c.w,uploadTimeoutMs:c.t,postSpinnerSettleMs:c.ps,coldHydrationSettleMs:60,pastePollMs:1200,acceptedDispatchPollMs:c.dw,maxRetryDrops:1,inputPollMs:1200});mf(c.a||one);await fill();return ok(n,'attachOrStageFiles');}catch(e){const m=String(e?.message||e||'');return c.d&&/ATTACHMENT_FAILED/i.test(m)&&up()?ok(1,'attachOrStageFiles',1):{ok:false,uploadedCount:0,error:m};}}" +
      "if(typeof DataTransfer<'u'&&typeof File<'u'){const nm=s.safeName||s.uploadName||s.name||'file.txt',mt=c.m||'text/plain',b6=String(s.content||s.base64||''),rB=(s.encoding==='base64'||!!s.isBase64)&&(typeof w?.atob==='function'?w.atob(b6):typeof atob==='function'?atob(b6):null),bd=typeof rB==='string'?Uint8Array.from(rB,x=>x.charCodeAt(0)):String(s.content??''),inp=d?.querySelector?.(qF);if(inp){const dt=new DataTransfer();dt.items.add(new File(\x5bbd\x5d,nm,{type:mt}));try{inp.multiple=false;inp.removeAttribute?.('multiple');inp.value='';}catch(_){}inp.files=dt.files;for(const k of\x5b'input','change'\x5d)inp.dispatchEvent(new Event(k,{bubbles:true}));return ok(1,'fileInput');}}return{ok:false,uploadedCount:0,error:'CDP fallback unavailable.'};}finally{if(w)w.__WMC_CDP_PENDING_SPECS__=null;}})()"
    );
  }

  async _evaluateGestureUpload(dbg, tabId, specs, promptStr, verifyOnly, opts, effChrome) {
    const totalChars = (Array.isArray(specs) ? specs : []).reduce((acc, s) => acc + String(s?.content || s?.base64 || "").length, 0);
    let stagedInWindow = false;
    if (!verifyOnly && totalChars > LARGE_SPEC_WINDOW_STAGE_CHARS && typeof effChrome?.scripting?.executeScript === "function") {
      const ex = await this.ipcBreaker.executeScript(tabId, { target: { tabId }, world: "MAIN", func: stagePendingCdpSpecsInMainWorld, args: [specs] }, { chromeApi: effChrome, timeoutMs: opts?.ipcTimeoutMs });
      stagedInWindow = Boolean(ex?.ok);
    }
    const expr = CdpTabKeepAwake._buildGestureUploadExpression(specs, promptStr, verifyOnly, { ...(opts || {}), useWindowPendingSpecs: stagedInWindow });
    const evalOut = await CdpTabKeepAwake._invokeDebugger(
      dbg, "sendCommand", [{ tabId }, "Runtime.evaluate", { expression: expr, userGesture: true, awaitPromise: true, returnByValue: true }], effChrome
    );
    return evalOut?.result?.value || { ok: false, uploadedCount: 0, error: evalOut?.exceptionDetails?.text || "Runtime.evaluate returned empty result." };
  }

  async _applyActiveCdpState(dbg, tabId, effChrome, armSleepBridge = false, armOnly = false, enableScreencast = false) {
    let screencastStarted = false, sleepBridgeArmed = false;
    const cmds = armOnly ? [] : [
      ["Emulation.setFocusEmulationEnabled", { enabled: true }], ["Page.enable", {}],
      ["Page.setWebLifecycleState", { state: "active" }],
    ];
    if (enableScreencast) cmds.push(["Page.startScreencast", { ...CdpTabKeepAwake.SCREENCAST_PARAMS }]);
    if (armSleepBridge) {
      const armExpr = "(() => { const w = typeof window !== 'undefined' ? window : null, d = typeof document !== 'undefined' ? document : null; if (w) w.__WMC_GEMX_FORCE_SLEEP_BRIDGE__ = true; const setA = () => { try { d?.documentElement?.setAttribute?.('data-wmc-gemx-force-sleep-bridge', '1'); } catch (_) {} }; setA(); if (!d?.documentElement && typeof d?.addEventListener === 'function') d.addEventListener('DOMContentLoaded', setA, { once: true }); return true; })()";
      cmds.push(["Page.addScriptToEvaluateOnNewDocument", { source: armExpr }], ["Runtime.evaluate", { expression: armExpr, returnByValue: true }]);
    }
    for (const [method, params] of cmds) {
      try {
        await CdpTabKeepAwake._invokeDebugger(dbg, "sendCommand", [{ tabId }, method, params], effChrome);
        if (method === "Page.startScreencast") screencastStarted = true;
        if (method === "Page.addScriptToEvaluateOnNewDocument" || method === "Runtime.evaluate") sleepBridgeArmed = true;
      } catch (err) { if (DETACHED_OR_CLOSED_RE.test(String(err?.message || err || ""))) return { ok: false, error: String(err?.message || err || "") }; }
    }
    return { ok: true, screencastStarted, sleepBridgeArmed };
  }

  _enqueueTabOp(tabId, asyncFn) {
    const next = (this._opChains.get(tabId) || Promise.resolve()).catch(() => {}).then(asyncFn);
    const tracked = next.finally(() => { if (this._opChains.get(tabId) === tracked) this._opChains.delete(tabId); });
    this._opChains.set(tabId, tracked);
    return next;
  }

  static _formatPackLabel(fileSpecs = [], msg = {}) {
    const names = (Array.isArray(fileSpecs) ? fileSpecs : []).map((s) => String((s && (s.uploadName || s.safeName || s.name)) || "").trim()).filter(Boolean);
    return names.length === 1 ? names[0] : (names.length > 1 ? `${names[0]} +${names.length - 1} more` : String((msg && (msg.packName || msg.pack_name)) || "").trim());
  }

  static _bindSleep(sleepFn) {
    if (typeof sleepFn === "function") return WorkerTimer.bindHostFn(sleepFn, globalThis);
    const st = WorkerTimer.bindHostFn(globalThis.setTimeout, globalThis);
    return (ms) => new Promise((r) => st(r, Math.max(0, Number(ms) || 0)));
  }

  static _normTabId(rawTabId) {
    const num = Number(rawTabId);
    return Number.isInteger(num) && num > 0 ? num : null;
  }

  static _invokeDebugger(dbg, method, args, chromeApi) {
    const fn = dbg[method];
    if (fn.length <= args.length) return Promise.resolve(fn.call(dbg, ...args));
    return new Promise((resolve, reject) => {
      try {
        let settled = false;
        const maybe = fn.call(dbg, ...args, (res) => {
          settled = true;
          const lastErr = chromeApi?.runtime?.lastError;
          if (lastErr) reject(new Error(lastErr.message || String(lastErr))); else resolve(res);
        });
        if (maybe && typeof maybe.then === "function") maybe.then((v) => { if (!settled) resolve(v); }, (e) => { if (!settled) reject(e); });
      } catch (err) { reject(err); }
    });
  }
}

/** Installs MV3 runtime.onMessage handlers for CdpTabKeepAwake messages. */
export function installCdpTabKeepAwakeRouter(keepAwake, chromeApi = globalThis.chrome) {
  if (!keepAwake || !chromeApi?.runtime?.onMessage?.addListener) return false;
  keepAwake.bindChromeApi(chromeApi);
  chromeApi.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    const type = String(msg?.type || ""), tabId = msg?.tabId || sender?.tab?.id || null;
    const reply = (p) => p.then((res) => sendResponse(res)).catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    if (type === CdpTabKeepAwake.MSG_SYNC || type === "GEMX_SYNC_TAB_KEEP_AWAKE") {
      reply(keepAwake.syncActive(tabId, msg?.active !== false, { chromeApi, reason: msg?.reason || "sync_msg", explicitStart: Boolean(msg?.explicitStart), enableScreencast: msg?.enableScreencast }));
      return true;
    }
    if (type !== CdpTabKeepAwake.MSG_CDP_UPLOAD) return false;
    reply(keepAwake.uploadFilesViaDebugger(tabId, msg?.fileSpecs || [], {
      chromeApi, prompt: String(msg?.prompt || ""), explicitStart: Boolean(msg?.explicitStart),
      waitForUploadComplete: msg?.waitForUploadComplete !== false, allowDeferredUploadVerify: Boolean(msg?.allowDeferredUploadVerify),
      cleanSlate: Boolean(msg?.cleanSlate), reason: msg?.reason || "cdp_upload_msg",
    }));
    return true;
  });
  return true;
}
