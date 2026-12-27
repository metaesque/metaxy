/** Self-contained Chrome MV3 MAIN-world Gemini left-sidebar canonical chat auto-renamer. */

const _NATIVE_FN_TO_STRING = Function.prototype.toString;

function _installSidebarFindStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const SIDENAV_SEL = "bard-sidenav, side-navigation-v2, mat-sidenav, nav, aside, .conversations-container, conversations-list, \x5bdata-test-id*='sidenav' i\x5d, \x5bdata-test-id*='conversation-list' i\x5d";
  const ROW_SEL = "a\x5bhref*='/app/'\x5d, \x5bdata-test-id='conversation'\x5d, \x5bdata-test-id*='conversation-item' i\x5d, .conversation, .conversation-item, \x5brole='listitem'\x5d, li";
  const NON_TITLE_SEL = "button, mat-icon, google-symbols, lumi-symbols, .google-symbols, .material-icons, svg, \x5bdata-gemx-injected\x5d";
  const CHAT_ID_RE = /\/app\/([a-z0-9_-]{6,})/i;
  const docOf = (d) => d || (typeof document !== "undefined" ? document : win?.document || null);
  const isInj = (el) => (typeof rt.isGemxInjectedElement === "function" ? rt.isGemxInjectedElement(el) : Boolean(el?.id === "wmc-gemx-root" || el?.hasAttribute?.("data-gemx-injected") || el?.closest?.("#wmc-gemx-root, \x5bdata-gemx-injected\x5d")));
  const isVis = (el) => {
    if (!el || el.hidden === true || el.isConnected === false) return false;
    if (typeof rt.isVisibleRect === "function") return rt.isVisibleRect(el);
    if (typeof el.getBoundingClientRect === "function") {
      const r = el.getBoundingClientRect();
      return Boolean(r && r.width > 0 && r.height > 0);
    }
    return true;
  };
  const extractChatIdFromUrl = (rawUrl) => {
    const src = String(rawUrl || win?.location?.pathname || win?.location?.href || "").trim();
    const m = src.match(CHAT_ID_RE);
    return m ? m[1].toLowerCase() : "";
  };
  const formatCanonicalSprintTitle = (opts = {}) => {
    const rawList = Array.isArray(opts?.targetProjects) ? opts.targetProjects : Array.isArray(opts?.target_projects) ? opts.target_projects : [];
    const firstProj = rawList.map((p) => String(p || "").trim()).find((p) => p && p.toLowerCase() !== "config") || "";
    const proj = String(opts?.primaryProject || opts?.primary_project || firstProj || "workspace").replace(/[`\u2014\u2013]/g, "").replace(/\s+/g, " ").trim().toLowerCase() || "workspace";
    const sid = String(opts?.sprintId || opts?.sprint_id || "").replace(/[`\u2014\u2013]/g, "").replace(/\s+/g, " ").trim();
    if (!sid) return "";
    return proj + ": Sprint " + sid;
  };
  const readRowTitle = (rowEl) => {
    if (!rowEl) return "";
    const titleNode = rowEl.querySelector?.(".conversation-title, \x5bdata-test-id*='title' i\x5d, span");
    if (titleNode && !isInj(titleNode) && !titleNode.closest?.("button")) {
      const t = String(titleNode.textContent || "").replace(/\s+/g, " ").trim();
      if (t) return t;
    }
    const clone = typeof rowEl.cloneNode === "function" ? rowEl.cloneNode(true) : null;
    if (clone) clone.querySelectorAll?.(NON_TITLE_SEL)?.forEach((n) => n.remove?.());
    return String((clone || rowEl).textContent || "").replace(/\s+/g, " ").trim();
  };
  const findSidebarRoot = (doc) => {
    const d = docOf(doc); if (!d?.querySelectorAll) return null;
    for (const el of Array.from(d.querySelectorAll(SIDENAV_SEL) || [])) {
      if (el && !isInj(el) && isVis(el)) return el;
    }
    return null;
  };
  const findSidebarChatRow = (doc, chatId = "") => {
    const root = findSidebarRoot(doc);
    if (!root) return { mounted: false, rowEl: null, currentTitle: "" };
    const cid = String(chatId || extractChatIdFromUrl("")).trim().toLowerCase();
    const cands = Array.from(root.querySelectorAll?.(ROW_SEL) || []).filter((el) => el && !isInj(el) && isVis(el));
    let hit = null;
    if (cid) {
      hit = cands.find((el) => {
        const href = String(el.getAttribute?.("href") || el.querySelector?.("a\x5bhref\x5d")?.getAttribute?.("href") || "").toLowerCase();
        const dataId = String(el.getAttribute?.("data-chat-id") || el.getAttribute?.("data-conversation-id") || el.getAttribute?.("jslog") || "").toLowerCase();
        return href.includes("/app/" + cid) || dataId.includes(cid);
      }) || null;
    }
    if (!hit) {
      hit = cands.find((el) => {
        const cls = String(el.getAttribute?.("class") || el.className || "").toLowerCase();
        return el.getAttribute?.("aria-current") === "page" || el.getAttribute?.("aria-selected") === "true" || /\b(?:selected|active)\b/.test(cls);
      }) || null;
    }
    const rowEl = hit ? (hit.closest?.("\x5bdata-test-id='conversation'\x5d, \x5bdata-test-id*='conversation-item' i\x5d, .conversation-item, .conversation, \x5brole='listitem'\x5d, li") || hit) : null;
    return { mounted: true, rowEl, currentTitle: rowEl ? readRowTitle(rowEl) : "" };
  };
  rt._sidebarCore = { docOf, isInj, isVis, readRowTitle, findSidebarRoot };
  return Object.assign(rt, { extractChatIdFromUrl, formatCanonicalSprintTitle, findSidebarChatRow });
}

function _installSidebarRenameStage(targetRt) {
  const win = typeof window !== "undefined" ? window : null;
  const rt = targetRt || (win ? (win.__WMC_GEMINI_RUNTIME__ = win.__WMC_GEMINI_RUNTIME__ || {}) : {});
  const S = rt._sidebarCore || {};
  const MORE_SEL = 'button\x5baria-label*="More" i\x5d, button\x5baria-label*="options" i\x5d, button\x5bdata-test-id*="actions-menu" i\x5d, button\x5bdata-test-id*="more" i\x5d, \x5brole="button"\x5d\x5baria-label*="More" i\x5d, button';
  const MENU_ROOT_SEL = ".cdk-overlay-container, \x5brole='menu'\x5d, .mat-mdc-menu-panel, .mat-menu-panel";
  const DLG_SELS = ["mat-dialog-container, \x5brole='dialog'\x5d", ".cdk-overlay-container"];
  const sleepMs = (ms, customSleep) => {
    const n = Math.max(0, Number(ms) || 0);
    if (typeof customSleep === "function") return customSleep(n);
    if (typeof rt.sleep === "function") return rt.sleep(n);
    return new Promise((r) => setTimeout(r, n));
  };
  const clickNode = (el) => {
    if (!el) return;
    if (typeof rt.dispatchRealCoordinateClick === "function") rt.dispatchRealCoordinateClick(el);
    else el.click?.();
  };
  const findMoreButton = (rowEl) => {
    for (const scope of [rowEl, rowEl?.parentElement].filter(Boolean)) {
      for (const btn of Array.from(scope.querySelectorAll?.(MORE_SEL) || [])) {
        if (!btn || S.isInj(btn) || btn.disabled) continue;
        const lbl = (String(btn.getAttribute?.("aria-label") || "") + " " + String(btn.getAttribute?.("data-test-id") || "") + " " + String(btn.textContent || "")).trim().toLowerCase();
        if (/\b(?:more|options|menu|actions)\b|more_vert|more_horiz/.test(lbl)) return btn;
      }
    }
    return null;
  };
  const findMenuRenameItem = (doc) => {
    const roots = Array.from(doc.querySelectorAll?.(MENU_ROOT_SEL) || []);
    for (const root of roots.length ? roots : [doc.body].filter(Boolean)) {
      for (const item of Array.from(root.querySelectorAll?.("button, \x5brole='menuitem'\x5d, a") || [])) {
        if (!item || S.isInj(item) || !S.isVis(item)) continue;
        const txt = (String(item.textContent || "") + " " + String(item.getAttribute?.("aria-label") || "")).replace(/\s+/g, " ").trim();
        if (/^rename\b/i.test(txt) || /\brename\b/i.test(String(item.getAttribute?.("data-test-id") || ""))) return item;
      }
    }
    return null;
  };
  const findRenameDialog = (doc) => {
    for (const sel of DLG_SELS) {
      const dlgs = Array.from(doc.querySelectorAll?.(sel) || []).filter((el) => el && !S.isInj(el) && S.isVis(el));
      for (const dlg of dlgs) {
        const inp = dlg.querySelector?.("input:not(\x5btype='hidden'\x5d), textarea");
        if (inp && !S.isInj(inp)) return { dlg, inp };
      }
    }
    return null;
  };
  const setInputValue = (inp, val) => {
    inp.focus?.();
    const proto = typeof HTMLInputElement !== "undefined" ? HTMLInputElement.prototype : null;
    const desc = proto ? Object.getOwnPropertyDescriptor(proto, "value") : null;
    if (desc?.set) { try { desc.set.call(inp, val); } catch (_) { inp.value = val; } }
    else inp.value = val;
    const Ev = typeof Event === "function" ? Event : null;
    if (typeof inp.dispatchEvent === "function") {
      inp.dispatchEvent(Ev ? new Ev("input", { bubbles: true }) : { type: "input", bubbles: true });
      inp.dispatchEvent(Ev ? new Ev("change", { bubbles: true }) : { type: "change", bubbles: true });
    }
  };
  const renameChatInSidebar = async (opts = {}, docArg = null) => {
    const d = S.docOf(docArg || opts?.doc);
    const delayMs = Number.isFinite(Number(opts?.stepDelayMs)) ? Math.max(0, Number(opts.stepDelayMs)) : 120;
    const title = String(opts?.title || rt.formatCanonicalSprintTitle(opts) || "").trim();
    const chatId = String(opts?.chatId || opts?.chat_id || rt.extractChatIdFromUrl(opts?.url || "")).trim().toLowerCase();
    if (!title) return { ok: false, renamed: false, sidebarMounted: false, chatId, title: "", reason: "empty_title" };
    if (!d?.querySelectorAll) return { ok: false, renamed: false, sidebarMounted: false, chatId, title, reason: "no_document" };
    const found = rt.findSidebarChatRow(d, chatId);
    if (!found.mounted) return { ok: false, renamed: false, sidebarMounted: false, chatId, title, reason: "sidebar_unmounted" };
    if (!found.rowEl) return { ok: false, renamed: false, sidebarMounted: true, chatId, title, reason: "chat_row_not_found" };
    if (found.currentTitle && found.currentTitle === title) {
      return { ok: true, renamed: false, alreadyCanonical: true, sidebarMounted: true, chatId, previousTitle: found.currentTitle, title, reason: "already_canonical" };
    }
    found.rowEl.dispatchEvent?.({ type: "mouseenter", bubbles: true });
    const moreBtn = findMoreButton(found.rowEl);
    if (!moreBtn) return { ok: false, renamed: false, sidebarMounted: true, chatId, previousTitle: found.currentTitle, title, reason: "more_button_not_found" };
    clickNode(moreBtn);
    await sleepMs(delayMs, opts?.sleepFn);
    const renameItem = findMenuRenameItem(d);
    if (!renameItem) return { ok: false, renamed: false, sidebarMounted: true, chatId, previousTitle: found.currentTitle, title, reason: "rename_menu_item_not_found" };
    clickNode(renameItem);
    await sleepMs(delayMs, opts?.sleepFn);
    const dlgInfo = findRenameDialog(d);
    if (!dlgInfo) return { ok: false, renamed: false, sidebarMounted: true, chatId, previousTitle: found.currentTitle, title, reason: "rename_dialog_not_found" };
    setInputValue(dlgInfo.inp, title);
    const confirmBtn = Array.from(dlgInfo.dlg.querySelectorAll?.("button") || []).find((b) => !S.isInj(b) && !b.disabled && String(b.getAttribute?.("role") || "").toLowerCase() !== "menuitem" && /^(?:rename|save|confirm|ok)\b/i.test(String(b.textContent || b.getAttribute?.("aria-label") || "").trim())) || null;
    if (confirmBtn) clickNode(confirmBtn);
    else dlgInfo.inp.dispatchEvent?.({ type: "keydown", key: "Enter", code: "Enter", bubbles: true });
    await sleepMs(delayMs, opts?.sleepFn);
    return { ok: true, renamed: true, alreadyCanonical: false, sidebarMounted: true, chatId, previousTitle: found.currentTitle, title, reason: "renamed" };
  };
  return Object.assign(rt, { renameChatInSidebar });
}

const _SIDEBAR_STAGES = [_installSidebarFindStage, _installSidebarRenameStage];

function _buildSerializedSidebarSource() {
  const calls = _SIDEBAR_STAGES.map((fn) => "  (" + _NATIVE_FN_TO_STRING.call(fn) + ")(rt);");
  return "function installMainWorldGeminiSidebarController(targetRt) {\n  const rt = targetRt || ((typeof window !== 'undefined' && window) ? (window.__WMC_GEMINI_RUNTIME__ = window.__WMC_GEMINI_RUNTIME__ || {}) : {});\n" + calls.join("\n") + "\n  return rt;\n}";
}

Object.defineProperty(_installSidebarFindStage, "toString", { configurable: true, value: _buildSerializedSidebarSource });
const _LOCAL_SIDEBAR = _SIDEBAR_STAGES.reduce((acc, stageFn) => { stageFn(acc); return acc; }, {});

/** Drives Gemini left-sidebar canonical sprint chat renaming with safe collapsed fallback. */
export class GeminiSidebarController {
  /** Formats a canonical '<primary_project>: Sprint <sprint_id>' chat title. */
  static formatCanonicalSprintTitle(opts = {}) {
    return _LOCAL_SIDEBAR.formatCanonicalSprintTitle(opts);
  }

  /** Extracts the lowercase Gemini chatId from a conversation URL or pathname. */
  static extractChatIdFromUrl(urlOrPath = "") {
    return _LOCAL_SIDEBAR.extractChatIdFromUrl(urlOrPath);
  }

  /** Returns true when Gemini's left conversation sidebar is mounted and visible in doc. */
  static isSidebarMounted(doc = globalThis.document) {
    return Boolean(_LOCAL_SIDEBAR._sidebarCore.findSidebarRoot(doc));
  }

  /** Locates the active or chatId-matched conversation row in Gemini's left sidebar. */
  static findChatRowInSidebar(doc = globalThis.document, chatId = "") {
    return _LOCAL_SIDEBAR.findSidebarChatRow(doc, chatId);
  }

  /** Renames the target chat in Gemini's left sidebar via 3-dot More -> Rename idempotently. */
  static async renameChatInSidebar(opts = {}, doc = globalThis.document) {
    return await _LOCAL_SIDEBAR.renameChatInSidebar(opts, doc);
  }

  /** Returns the self-contained MAIN-world sidebar bootstrap function with zero closures. */
  static getMainWorldBootstrap() { return _installSidebarFindStage; }

  /** Returns the ordered array of native zero-closure MAIN-world sidebar stages. */
  static getMainWorldBootstraps() { return _SIDEBAR_STAGES.slice(); }

  /** Installs sidebar discovery and rename runtime helpers onto targetRt or window. */
  static installInCurrentContext(targetRt = null) {
    const rt = targetRt || (typeof globalThis.window !== "undefined" && globalThis.window ? (globalThis.window.__WMC_GEMINI_RUNTIME__ = globalThis.window.__WMC_GEMINI_RUNTIME__ || {}) : {});
    for (const stageFn of _SIDEBAR_STAGES) stageFn(rt);
    return rt;
  }
}
