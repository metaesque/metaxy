import test from "node:test";
import assert from "node:assert/strict";

import { TabOwnerMutex } from "../../../../../lib/javascript/mxy/core/chromex/TabOwnerMutex.js";

function makeFakeDoc(initialDataset = {}) {
  return {
    documentElement: {
      dataset: { ...initialDataset },
    },
  };
}

test("test_normalizeOwner", () => {
  assert.equal(TabOwnerMutex.normalizeOwner("ChelaX"), "chelax");
  assert.equal(TabOwnerMutex.normalizeOwner("  MetaLearn  "), "metalearn");
  assert.equal(TabOwnerMutex.normalizeOwner("wmc_ext-2"), "wmc_ext-2");
  assert.equal(TabOwnerMutex.normalizeOwner(""), "");
  assert.equal(TabOwnerMutex.normalizeOwner("1bad"), "");
  assert.equal(TabOwnerMutex.normalizeOwner("has space"), "");
  assert.throws(() => new TabOwnerMutex({ owner: "bad owner!" }));
});

test("test_isLeaseStale", () => {
  assert.equal(TabOwnerMutex.isLeaseStale(null, 5000), true);
  assert.equal(TabOwnerMutex.isLeaseStale({ owner: "" }, 5000), true);
  assert.equal(
    TabOwnerMutex.isLeaseStale({ owner: "chelax", heartbeatMs: 1000, ttlMs: 5000 }, 5500),
    false
  );
  assert.equal(
    TabOwnerMutex.isLeaseStale({ owner: "chelax", heartbeatMs: 1000, ttlMs: 5000 }, 6001),
    true
  );
  assert.equal(TabOwnerMutex.isLeaseStale({ owner: "chelax", heartbeatMs: 0, sinceMs: 0 }, 99999), false);
});

test("test_acquire_fresh", () => {
  const doc = makeFakeDoc();
  let now = 10000;
  const chelax = new TabOwnerMutex({
    owner: "chelax",
    token: "chelax:tok1",
    ttlMs: 30000,
    nowFn: () => now,
    doc,
  });

  const res = chelax.acquire();
  assert.equal(res.ok, true);
  assert.equal(res.acquired, true);
  assert.equal(res.renewed, false);
  assert.equal(res.owner, "chelax");
  assert.equal(doc.documentElement.dataset.wmcOwner, "chelax");
  assert.equal(doc.documentElement.dataset.wmcOwnerToken, "chelax:tok1");
  assert.equal(doc.documentElement.dataset.wmcOwnerSince, "10000");
  assert.equal(doc.documentElement.dataset.wmcOwnerHeartbeat, "10000");
  assert.equal(doc.documentElement.dataset.wmcOwnerTtlMs, "30000");

  const read = chelax.readLease();
  assert.equal(read.owner, "chelax");
  assert.equal(read.stale, false);
});

test("test_acquire_conflict", () => {
  const doc = makeFakeDoc();
  let now = 20000;
  const chelax = new TabOwnerMutex({ owner: "chelax", token: "c1", ttlMs: 30000, nowFn: () => now, doc });
  const metalearn = new TabOwnerMutex({ owner: "metalearn", token: "m1", ttlMs: 30000, nowFn: () => now, doc });

  assert.equal(chelax.acquire().ok, true);
  now = 25000;
  const denied = metalearn.acquire();
  assert.equal(denied.ok, false);
  assert.equal(denied.acquired, false);
  assert.equal(denied.reason, "OWNED_BY_OTHER");
  assert.equal(denied.owner, "chelax");
  assert.equal(doc.documentElement.dataset.wmcOwner, "chelax");
});

test("test_acquire_reentrant", () => {
  const doc = makeFakeDoc();
  let now = 1000;
  const first = new TabOwnerMutex({ owner: "chelax", token: "c1", ttlMs: 10000, nowFn: () => now, doc });
  const second = new TabOwnerMutex({ owner: "chelax", token: "c2", ttlMs: 10000, nowFn: () => now, doc });

  assert.equal(first.acquire().ok, true);
  now = 4000;
  const strictDenied = second.acquire({ allowSameOwnerReentrant: false });
  assert.equal(strictDenied.ok, false);
  assert.equal(strictDenied.reason, "OWNED_BY_OTHER");

  const renewed = first.acquire();
  assert.equal(renewed.ok, true);
  assert.equal(renewed.renewed, true);
  assert.equal(renewed.lease.sinceMs, 1000);
  assert.equal(renewed.lease.heartbeatMs, 4000);
});

test("test_acquire_stale", () => {
  const doc = makeFakeDoc();
  let now = 1000;
  const chelax = new TabOwnerMutex({ owner: "chelax", token: "c1", ttlMs: 5000, nowFn: () => now, doc });
  const metalearn = new TabOwnerMutex({ owner: "metalearn", token: "m1", ttlMs: 10000, nowFn: () => now, doc });

  assert.equal(chelax.acquire().ok, true);
  now = 7001;
  const claimed = metalearn.acquire();
  assert.equal(claimed.ok, true);
  assert.equal(claimed.takenOverStale, true);
  assert.equal(claimed.previousOwner, "chelax");
  assert.equal(doc.documentElement.dataset.wmcOwner, "metalearn");
  assert.equal(doc.documentElement.dataset.wmcOwnerToken, "m1");
});

test("test_heartbeat", () => {
  const doc = makeFakeDoc();
  let now = 5000;
  const chelax = new TabOwnerMutex({ owner: "chelax", token: "c1", ttlMs: 4000, nowFn: () => now, doc });
  const chelaxOther = new TabOwnerMutex({ owner: "chelax", token: "c2", ttlMs: 4000, nowFn: () => now, doc });
  const metalearn = new TabOwnerMutex({ owner: "metalearn", token: "m1", ttlMs: 4000, nowFn: () => now, doc });

  assert.equal(chelax.acquire().ok, true);
  now = 7000;
  assert.equal(chelaxOther.heartbeat().reason, "TOKEN_MISMATCH");
  assert.equal(metalearn.heartbeat().reason, "NOT_OWNER");

  const beat = chelax.heartbeat();
  assert.equal(beat.ok, true);
  assert.equal(beat.renewed, true);
  assert.equal(doc.documentElement.dataset.wmcOwnerHeartbeat, "7000");

  now = 12000;
  const expired = chelax.heartbeat();
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, "LEASE_STALE");
});

test("test_release", () => {
  const doc = makeFakeDoc();
  const chelax = new TabOwnerMutex({ owner: "chelax", token: "c1", nowFn: () => 1000, doc });
  const otherTok = new TabOwnerMutex({ owner: "chelax", token: "c2", nowFn: () => 1000, doc });
  const metalearn = new TabOwnerMutex({ owner: "metalearn", token: "m1", nowFn: () => 1000, doc });

  assert.equal(chelax.release().reason, "ALREADY_FREE");
  assert.equal(chelax.acquire().ok, true);
  assert.equal(metalearn.release().reason, "NOT_OWNER");
  assert.equal(otherTok.release().reason, "TOKEN_MISMATCH");

  const freed = chelax.release();
  assert.equal(freed.ok, true);
  assert.equal(freed.released, true);
  assert.equal(freed.previousOwner, "chelax");
  assert.equal(doc.documentElement.dataset.wmcOwner, undefined);
  assert.equal(doc.documentElement.dataset.wmcOwnerToken, undefined);
});

test("test_forceTakeover", () => {
  const doc = makeFakeDoc();
  let now = 1000;
  const chelax = new TabOwnerMutex({ owner: "chelax", token: "c1", ttlMs: 60000, nowFn: () => now, doc });
  const metalearn = new TabOwnerMutex({ owner: "metalearn", token: "m1", ttlMs: 60000, nowFn: () => now, doc });

  assert.equal(chelax.acquire().ok, true);
  now = 2500;
  const taken = metalearn.forceTakeover();
  assert.equal(taken.ok, true);
  assert.equal(taken.acquired, true);
  assert.equal(taken.forced, true);
  assert.equal(taken.previousOwner, "chelax");
  assert.equal(taken.previousToken, "c1");
  assert.equal(doc.documentElement.dataset.wmcOwner, "metalearn");
  assert.equal(doc.documentElement.dataset.wmcOwnerSince, "2500");
});

test("test_canMountHud", () => {
  const doc = makeFakeDoc();
  let now = 1000;
  const chelax = new TabOwnerMutex({ owner: "chelax", token: "c1", ttlMs: 5000, nowFn: () => now, doc });
  const metalearn = new TabOwnerMutex({ owner: "metalearn", token: "m1", ttlMs: 5000, nowFn: () => now, doc });

  const freeCheck = metalearn.canMountHud();
  assert.equal(freeCheck.allowed, true);
  assert.equal(freeCheck.reason, "UNOWNED");
  assert.equal(doc.documentElement.dataset.wmcOwner, undefined);

  assert.equal(chelax.acquire().ok, true);
  assert.equal(chelax.canMountHud().allowed, true);
  assert.equal(chelax.canMountHud().reason, "HELD_BY_SELF");
  assert.equal(metalearn.canMountHud().allowed, false);
  assert.equal(metalearn.canMountHud().reason, "OWNED_BY_OTHER");

  now = 7000;
  const staleCheck = metalearn.canMountHud();
  assert.equal(staleCheck.allowed, true);
  assert.equal(staleCheck.reason, "STALE_LEASE");

  const legacyDoc = makeFakeDoc({ wmcOwner: "chelax" });
  const legacyCheck = metalearn.canMountHud({ doc: legacyDoc });
  assert.equal(legacyCheck.allowed, false);
  assert.equal(legacyCheck.reason, "OWNED_BY_OTHER");
});

test("test_mainWorldOperate_serial", () => {
  const serialized = TabOwnerMutex.mainWorldOperate.toString();
  const isolatedFn = new Function(
    "document",
    "req",
    `return (${serialized})(req);`
  );
  const doc = makeFakeDoc();
  const acq = isolatedFn(doc, {
    action: "acquire",
    owner: "metalearn",
    token: "m-iso",
    nowMs: 5000,
    ttlMs: 10000,
  });
  assert.equal(acq.ok, true);
  assert.equal(doc.documentElement.dataset.wmcOwner, "metalearn");

  const blocked = isolatedFn(doc, {
    action: "canMountHud",
    owner: "chelax",
    nowMs: 8000,
    ttlMs: 10000,
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, "OWNED_BY_OTHER");
});

test("test_runInTab", async () => {
  const doc = makeFakeDoc();
  const calls = [];
  const fakeChrome = {
    scripting: {
      async executeScript(spec) {
        calls.push(spec);
        const fn = new Function(
          "document",
          "arg",
          `return (${spec.func.toString()})(arg);`
        );
        return [{ result: fn(doc, spec.args[0]) }];
      },
    },
  };
  const chelax = new TabOwnerMutex({ owner: "chelax", token: "c-tab", nowFn: () => 4000 });
  const res = await chelax.runInTab(42, "acquire", { chromeApi: fakeChrome });
  assert.equal(res.ok, true);
  assert.equal(res.owner, "chelax");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].target.tabId, 42);
  assert.equal(calls[0].world, "MAIN");

  const badId = await chelax.runInTab(0, "read", { chromeApi: fakeChrome });
  assert.equal(badId.reason, "INVALID_TAB_ID");

  const noApi = await chelax.runInTab(42, "read", { chromeApi: {} });
  assert.equal(noApi.reason, "SCRIPTING_UNAVAILABLE");

  const failingChrome = {
    scripting: {
      async executeScript() {
        throw new Error("tab closed");
      },
    },
  };
  const errRes = await chelax.runInTab(42, "read", { chromeApi: failingChrome });
  assert.equal(errRes.ok, false);
  assert.equal(errRes.reason, "EXEC_FAILED");
  assert.match(errRes.error, /tab closed/);
});
