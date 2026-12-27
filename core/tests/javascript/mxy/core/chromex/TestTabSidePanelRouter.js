import test from "node:test";
import assert from "node:assert/strict";
import { TabSidePanelRouter } from "../../../../../lib/javascript/mxy/core/chromex/TabSidePanelRouter.js";

test("TabSidePanelRouter pins sidepanel to clicked tab synchronously and reloads on message", () => {
  let installedFn = null;
  let clickedFn = null;
  let messageFn = null;
  const events = [];

  const mockChrome = {
    runtime: {
      onInstalled: { addListener: (fn) => (installedFn = fn) },
      onMessage: { addListener: (fn) => (messageFn = fn) },
    },
    action: {
      onClicked: { addListener: (fn) => (clickedFn = fn) },
    },
    sidePanel: {
      setOptions: (opts) => events.push({ op: "setOptions", opts }),
      open: (opts) => events.push({ op: "open", opts }),
    },
    tabs: {
      reload: (tabId, _props, cb) => {
        events.push({ op: "reload", tabId });
        cb();
      },
    },
  };

  assert.equal(TabSidePanelRouter.install({}, null), false);
  assert.equal(TabSidePanelRouter.install({}, mockChrome), true);

  installedFn();
  assert.deepEqual(events[0], { op: "setOptions", opts: { enabled: false } });

  clickedFn({ id: 77 });
  assert.deepEqual(events[1], {
    op: "setOptions",
    opts: { tabId: 77, path: "ext/sidepanel.html?tabId=77", enabled: true },
  });
  assert.deepEqual(events[2], { op: "open", opts: { tabId: 77 } });

  let ack = null;
  const keepChannel = messageFn(
    { type: "RELOAD_GEMINI_TAB", tabId: 77 },
    {},
    (resp) => (ack = resp)
  );
  assert.equal(keepChannel, true);
  assert.deepEqual(ack, { ok: true });
});

test("TabSidePanelRouter isolates concurrent live tabs and adopts closed-tab orphans cleanly", async () => {
  const openTabs = new Set([10, 20]);
  const memStorage = {};

  const mockChrome = {
    tabs: {
      async get(tabId) {
        if (openTabs.has(tabId)) return { id: tabId, url: "https://gemini.google.com/app" };
        throw new Error("No tab");
      },
      async query() {
        return [{ id: 20, url: "https://gemini.google.com/app" }];
      },
    },
    storage: {
      local: {
        async get(k) {
          if (k === null) return { ...memStorage };
          return { [k]: memStorage[k] };
        },
        async set(obj) {
          Object.assign(memStorage, obj);
        },
        async remove(keys) {
          for (const k of Array.isArray(keys) ? keys : [keys]) {
            delete memStorage[k];
          }
        },
      },
    },
  };

  // Tab #10 is actively running a batch
  await TabSidePanelRouter.saveIsolatedTabState(
    "audioxRunState_",
    10,
    {
      schemaVersion: 16,
      status: "BATCH_RUNNING",
      batchQueueNames: ["ep1", "ep2"],
    },
    mockChrome
  );

  // Opening Side Panel in live Tab #20 must stay isolated in IDLE without stealing Tab #10's queue
  const tab20Load = await TabSidePanelRouter.loadIsolatedTabState(
    {
      keyPrefix: "audioxRunState_",
      legacyKey: "audioxRunState",
      tabId: 20,
      schemaVersion: 16,
      defaultState: { status: "IDLE", batchQueueNames: [] },
      busyStatuses: ["RUNNING", "BATCH_RUNNING", "CHUNKING"],
      hasMeaningfulProgressFn: (st) =>
        (st.batchQueueNames && st.batchQueueNames.length > 0) || st.status === "BATCH_RUNNING",
    },
    mockChrome
  );
  assert.equal(tab20Load.liveRunningTabId, 10);
  assert.equal(tab20Load.state.status, "IDLE");
  assert.deepEqual(tab20Load.state.batchQueueNames, []);
  assert.ok(memStorage.audioxRunState_10);

  // Now close Tab #10 -> opening Tab #30 adopts the orphaned batch in PAUSED state
  openTabs.delete(10);
  openTabs.add(30);
  const tab30Load = await TabSidePanelRouter.loadIsolatedTabState(
    {
      keyPrefix: "audioxRunState_",
      legacyKey: "audioxRunState",
      tabId: 30,
      schemaVersion: 16,
      defaultState: { status: "IDLE", batchQueueNames: [] },
      busyStatuses: ["RUNNING", "BATCH_RUNNING", "CHUNKING"],
      hasMeaningfulProgressFn: (st) =>
        (st.batchQueueNames && st.batchQueueNames.length > 0) || st.status === "BATCH_RUNNING",
    },
    mockChrome
  );
  assert.equal(tab30Load.adoptedFromTabId, 10);
  assert.equal(tab30Load.state.status, "PAUSED");
  assert.equal(tab30Load.state.ownerTabId, 30);
  assert.deepEqual(tab30Load.state.batchQueueNames, ["ep1", "ep2"]);
  assert.equal(memStorage.audioxRunState_10, undefined);
});
