/**
 * Shared Chrome MV3 per-tab sidepanel router, sidepanel-side tab resolver,
 * multi-account URL conserver, and per-tab isolated `chrome.storage.local`
 * state manager with live-tab verification and closed-tab orphan recovery.
 */

export class TabSidePanelRouter {
  static install(opts = {}, chromeApi = globalThis.chrome) {
    const sidePanelPath = String(opts.sidePanelPath || "ext/sidepanel.html");
    const reloadMessageType = String(opts.reloadMessageType || "RELOAD_GEMINI_TAB");

    if (!chromeApi || !chromeApi.runtime || !chromeApi.sidePanel) {
      return false;
    }

    if (chromeApi.runtime.onInstalled) {
      chromeApi.runtime.onInstalled.addListener(() => {
        chromeApi.sidePanel.setOptions({ enabled: false });
      });
    }

    if (chromeApi.action && chromeApi.action.onClicked) {
      chromeApi.action.onClicked.addListener((tab) => {
        if (!tab || !tab.id) return;
        chromeApi.sidePanel.setOptions({
          tabId: tab.id,
          path: `${sidePanelPath}?tabId=${tab.id}`,
          enabled: true,
        });
        chromeApi.sidePanel.open({ tabId: tab.id });
      });
    }

    if (chromeApi.runtime.onMessage && chromeApi.tabs) {
      chromeApi.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (msg && msg.type === reloadMessageType && msg.tabId) {
          chromeApi.tabs.reload(msg.tabId, {}, () => {
            sendResponse({ ok: true });
          });
          return true;
        }
        return false;
      });
    }

    return true;
  }

  static parseTabIdFromSearch(locationSearch = "") {
    try {
      const params = new URLSearchParams(String(locationSearch || ""));
      const raw = params.get("tabId");
      if (!raw) return null;
      const parsed = parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  static deriveAccountScopedUrl(
    currentTabUrl,
    origin,
    defaultUrl,
    appPathSuffix = "/app"
  ) {
    const cleanOrigin = String(origin || "");
    const urlStr = String(currentTabUrl || "");
    if (cleanOrigin && urlStr.startsWith(cleanOrigin)) {
      const pathPart = urlStr.slice(cleanOrigin.length);
      const uMatch = pathPart.match(/^(\/u\/\d+)\b/i);
      if (uMatch) {
        return `${cleanOrigin}${uMatch[1]}${appPathSuffix}`;
      }
    }
    return String(defaultUrl || cleanOrigin);
  }

  static async isTabOpen(tabId, chromeApi = globalThis.chrome) {
    const numId = Number(tabId);
    if (!Number.isFinite(numId) || numId <= 0) return false;
    if (!chromeApi || !chromeApi.tabs || typeof chromeApi.tabs.get !== "function") {
      return false;
    }
    try {
      const tab = await chromeApi.tabs.get(numId);
      return !!tab;
    } catch (_) {
      return false;
    }
  }

  static async resolveInitialTabId(initialTabId, origin = "", chromeApi = globalThis.chrome) {
    if (initialTabId && (await TabSidePanelRouter.isTabOpen(initialTabId, chromeApi))) {
      return Number(initialTabId);
    }
    if (chromeApi && chromeApi.tabs && typeof chromeApi.tabs.query === "function") {
      try {
        const active = await chromeApi.tabs.query({ active: true, currentWindow: true });
        if (
          active &&
          active[0] &&
          active[0].id &&
          (!origin || String(active[0].url || "").startsWith(origin))
        ) {
          return active[0].id;
        }
      } catch (_) {}
    }
    return Number(initialTabId) || null;
  }

  static async resolveLockedTab(opts = {}, chromeApi = globalThis.chrome) {
    const origin = String(opts.origin || "");
    const urlQueryPattern = String(opts.urlQueryPattern || `${origin}/*`);
    const hostLabel = String(opts.hostLabel || origin || "target");
    const lockedTabId = Number(opts.lockedTabId) || null;

    if (!chromeApi || !chromeApi.tabs) {
      throw new Error("chrome.tabs API is unavailable in this environment.");
    }

    if (lockedTabId) {
      try {
        const tab = await chromeApi.tabs.get(lockedTabId);
        if (tab && tab.url && (!origin || tab.url.startsWith(origin))) {
          return { tab, tabId: tab.id };
        }
      } catch (_) {}
    }

    const active = await chromeApi.tabs.query({ active: true, currentWindow: true });
    if (active && active[0] && active[0].url && (!origin || active[0].url.startsWith(origin))) {
      return { tab: active[0], tabId: active[0].id };
    }

    const matching = await chromeApi.tabs.query({ url: urlQueryPattern });
    if (matching && matching.length > 0) {
      return { tab: matching[0], tabId: matching[0].id };
    }

    throw new Error(`Open a ${hostLabel} tab first.`);
  }

  static formatTabStateKey(keyPrefix, tabId = null) {
    const cleanPrefix = String(keyPrefix || "wmcRunState_").endsWith("_")
      ? String(keyPrefix || "wmcRunState_")
      : `${String(keyPrefix || "wmcRunState")}_`;
    const numId = Number(tabId);
    return Number.isFinite(numId) && numId > 0
      ? `${cleanPrefix}${numId}`
      : `${cleanPrefix}unpinned`;
  }

  static _isStatusBusy(status, busyStatuses = []) {
    if (!status) return false;
    const statusStr = String(status);
    if (typeof busyStatuses === "function") {
      return Boolean(busyStatuses(statusStr));
    }
    if (Array.isArray(busyStatuses)) {
      return busyStatuses.some((entry) =>
        entry.endsWith("_") ? statusStr.startsWith(entry) : statusStr === entry
      );
    }
    return false;
  }

  static _cloneDefaultState(defaultState, schemaVersion, tabId) {
    const raw = typeof defaultState === "function" ? defaultState() : { ...(defaultState || {}) };
    if (schemaVersion !== null && schemaVersion !== undefined) {
      raw.schemaVersion = schemaVersion;
    }
    raw.ownerTabId = Number(tabId) || null;
    return raw;
  }

  /**
   * Loads isolated per-tab run state (`<keyPrefix><tabId>`) with live-tab verification:
   * - Restores this tab's own saved state if present (normalizing interrupted busy states to `pausedStatus`).
   * - If another OPEN tab has a live busy session, keeps this tab cleanly isolated in `defaultState` (`IDLE`).
   * - If no other tab is running and a CLOSED tab left meaningful progress behind, adopts the newest orphan
   *   into this tab and prunes stale keys.
   */
  static async loadIsolatedTabState(opts = {}, chromeApi = globalThis.chrome) {
    const rawPrefix = String(opts.keyPrefix || "wmcRunState_");
    const normPrefix = rawPrefix.endsWith("_") ? rawPrefix : `${rawPrefix}_`;
    const legacyKey = opts.legacyKey ? String(opts.legacyKey) : "";
    const tabId = Number(opts.tabId) || null;
    const schemaVersion = opts.schemaVersion !== undefined ? opts.schemaVersion : null;
    const busyStatuses = opts.busyStatuses || [];
    const pausedStatus = String(opts.pausedStatus || "PAUSED");
    const hasProgressFn =
      typeof opts.hasMeaningfulProgressFn === "function"
        ? opts.hasMeaningfulProgressFn
        : (st) => Boolean(st && st.status && st.status !== "IDLE" && st.status !== "DONE");

    const base = TabSidePanelRouter._cloneDefaultState(opts.defaultState, schemaVersion, tabId);
    const myKey = TabSidePanelRouter.formatTabStateKey(normPrefix, tabId);

    if (!chromeApi || !chromeApi.storage || !chromeApi.storage.local) {
      return {
        storageKey: myKey,
        state: base,
        restored: null,
        hadInProgress: false,
        liveRunningTabId: null,
        adoptedFromTabId: null,
      };
    }

    let allItems = {};
    try {
      allItems = (await chromeApi.storage.local.get(null)) || {};
    } catch (_) {
      allItems = {};
    }

    const matchesSchema = (st) =>
      schemaVersion === null ||
      schemaVersion === undefined ||
      st.schemaVersion === undefined ||
      st.schemaVersion === schemaVersion;

    const normalizeRestored = (stored) => {
      const merged = { ...base, ...stored, ownerTabId: tabId };
      if (schemaVersion !== null && schemaVersion !== undefined) {
        merged.schemaVersion = schemaVersion;
      }
      let wasInterruptedBusy = false;
      if (TabSidePanelRouter._isStatusBusy(merged.status, busyStatuses)) {
        merged.status = pausedStatus;
        wasInterruptedBusy = true;
      }
      return { merged, wasInterruptedBusy };
    };

    const directStored = allItems[myKey];
    if (directStored && typeof directStored === "object" && matchesSchema(directStored)) {
      const { merged, wasInterruptedBusy } = normalizeRestored(directStored);
      return {
        storageKey: myKey,
        state: merged,
        restored: merged,
        hadInProgress: hasProgressFn(directStored),
        wasInterruptedBusy,
        liveRunningTabId: null,
        adoptedFromTabId: null,
      };
    }

    const stateEntries = [];
    for (const k of Object.keys(allItems)) {
      if ((legacyKey && k === legacyKey) || k.startsWith(normPrefix)) {
        const val = allItems[k];
        if (val && typeof val === "object" && matchesSchema(val)) {
          let inferredOwner = Number(val.ownerTabId) || null;
          if (!inferredOwner && k.startsWith(normPrefix)) {
            const parsedId = parseInt(k.slice(normPrefix.length), 10);
            if (Number.isFinite(parsedId) && parsedId > 0) {
              inferredOwner = parsedId;
            }
          }
          stateEntries.push({ key: k, state: val, ownerTabId: inferredOwner });
        }
      }
    }

    let liveRunningTabId = null;
    const orphanedCandidates = [];
    const staleKeysToRemove = [];

    for (const item of stateEntries) {
      const isLive = item.ownerTabId
        ? await TabSidePanelRouter.isTabOpen(item.ownerTabId, chromeApi)
        : false;
      if (isLive && item.ownerTabId !== tabId) {
        if (TabSidePanelRouter._isStatusBusy(item.state.status, busyStatuses)) {
          liveRunningTabId = item.ownerTabId;
        }
        continue;
      }
      if (!isLive) {
        if (hasProgressFn(item.state)) {
          orphanedCandidates.push(item);
        } else if (item.key !== myKey) {
          staleKeysToRemove.push(item.key);
        }
      }
    }

    if (staleKeysToRemove.length > 0 && typeof chromeApi.storage.local.remove === "function") {
      try {
        await chromeApi.storage.local.remove(staleKeysToRemove);
      } catch (_) {}
    }

    if (liveRunningTabId) {
      return {
        storageKey: myKey,
        state: base,
        restored: null,
        hadInProgress: false,
        wasInterruptedBusy: false,
        liveRunningTabId,
        adoptedFromTabId: null,
      };
    }

    if (orphanedCandidates.length > 0) {
      orphanedCandidates.sort((a, b) => (b.state.savedAt || 0) - (a.state.savedAt || 0));
      const adopted = orphanedCandidates[0];
      const removeKeys = orphanedCandidates.map((c) => c.key).filter((k) => k !== myKey);
      if (removeKeys.length > 0 && typeof chromeApi.storage.local.remove === "function") {
        try {
          await chromeApi.storage.local.remove(removeKeys);
        } catch (_) {}
      }
      const { merged, wasInterruptedBusy } = normalizeRestored(adopted.state);
      return {
        storageKey: myKey,
        state: merged,
        restored: merged,
        hadInProgress: true,
        wasInterruptedBusy,
        liveRunningTabId: null,
        adoptedFromTabId: adopted.ownerTabId || "legacy",
      };
    }

    return {
      storageKey: myKey,
      state: base,
      restored: null,
      hadInProgress: false,
      wasInterruptedBusy: false,
      liveRunningTabId: null,
      adoptedFromTabId: null,
    };
  }

  static async saveIsolatedTabState(
    keyPrefix,
    tabId,
    stateObj,
    chromeApi = globalThis.chrome
  ) {
    const storageKey = TabSidePanelRouter.formatTabStateKey(keyPrefix, tabId);
    if (!chromeApi || !chromeApi.storage || !chromeApi.storage.local) {
      return { saved: false, storageKey };
    }
    const payload = {
      ...(stateObj || {}),
      ownerTabId: Number(tabId) || null,
      savedAt: Date.now(),
    };
    await chromeApi.storage.local.set({ [storageKey]: payload });
    return { saved: true, storageKey };
  }

  static async loadVersionedState(
    storageKey,
    schemaVersion,
    defaultState = {},
    busyStatuses = [],
    pausedStatus = "PAUSED",
    chromeApi = globalThis.chrome
  ) {
    const base = { ...defaultState, schemaVersion };
    if (!chromeApi || !chromeApi.storage || !chromeApi.storage.local) {
      return base;
    }
    try {
      const saved = await chromeApi.storage.local.get(storageKey);
      const stored = saved && saved[storageKey];
      if (stored && stored.schemaVersion === schemaVersion) {
        const merged = { ...base, ...stored };
        if (TabSidePanelRouter._isStatusBusy(merged.status, busyStatuses)) {
          merged.status = pausedStatus;
        }
        return merged;
      }
    } catch (_) {}
    return base;
  }

  static async saveVersionedState(
    storageKey,
    stateObj,
    chromeApi = globalThis.chrome
  ) {
    if (!chromeApi || !chromeApi.storage || !chromeApi.storage.local) {
      return false;
    }
    await chromeApi.storage.local.set({ [storageKey]: stateObj });
    return true;
  }
}
