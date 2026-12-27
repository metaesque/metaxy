import test from "node:test";
import assert from "node:assert/strict";
import { WorkerTimer } from "../../../../../lib/javascript/mxy/core/chromex/WorkerTimer.js";

test("WorkerTimer.sleep resolves cleanly in Node fallback mode and disposes cleanly", async () => {
  const timer = new WorkerTimer({ preferWorker: false });
  const t0 = Date.now();
  await timer.sleep(15);
  assert.ok(Date.now() - t0 >= 10);
  timer.dispose();
  WorkerTimer.resetSharedInstance();
});

test("WorkerTimer skips blob: Worker creation on https:/http: web origins to prevent worker-src CSP errors while enabling chrome-extension: sidepanels", async () => {
  let workerCalls = 0;
  let createdUrls = 0;
  const revokedUrls = [];

  class FakeBlob {
    constructor(parts, opts) {
      this.parts = parts;
      this.type = opts?.type || "";
    }
  }

  class FakeWorker {
    constructor(url) {
      workerCalls += 1;
      this.url = url;
      this.onmessage = null;
      this.onerror = null;
      this.terminated = false;
    }
    postMessage(data) {
      setTimeout(() => {
        if (!this.terminated && typeof this.onmessage === "function") {
          this.onmessage({ data });
        }
      }, data.ms);
    }
    terminate() {
      this.terminated = true;
    }
  }

  const makeEnv = (protocol) => ({
    location: protocol ? { protocol } : undefined,
    Blob: FakeBlob,
    URL: {
      createObjectURL: () => `blob:${protocol || "null"}/id-${++createdUrls}`,
      revokeObjectURL: (u) => revokedUrls.push(u),
    },
    Worker: FakeWorker,
  });

  const httpsEnv = makeEnv("https:");
  assert.equal(WorkerTimer.canUseBlobWorker({ globalObj: httpsEnv }), false);
  const webTimer = new WorkerTimer({ globalObj: httpsEnv });
  assert.equal(workerCalls, 0);
  assert.equal(createdUrls, 0);
  await webTimer.sleep(10);
  webTimer.dispose();

  const httpEnv = makeEnv("http:");
  assert.equal(WorkerTimer.canUseBlobWorker({ globalObj: httpEnv }), false);
  assert.equal(
    WorkerTimer.canUseBlobWorker({ globalObj: httpEnv, allowWebOriginWorker: true }),
    true
  );

  const extEnv = makeEnv("chrome-extension:");
  assert.equal(WorkerTimer.canUseBlobWorker({ globalObj: extEnv }), true);
  const extTimer = new WorkerTimer({ globalObj: extEnv });
  assert.equal(workerCalls, 1);
  assert.equal(createdUrls, 1);
  await extTimer.sleep(10);
  extTimer.dispose();
  assert.deepEqual(revokedUrls, ["blob:chrome-extension:/id-1"]);
});

test("WorkerTimer revokes blob URL on synchronous SecurityError and drains pending sleeps via setTimeout on async worker.onerror", async () => {
  const revoked = [];

  const syncThrowEnv = {
    location: { protocol: "chrome-extension:" },
    Blob: class {},
    URL: {
      createObjectURL: () => "blob:sync-throw-1",
      revokeObjectURL: (u) => revoked.push(u),
    },
    Worker: class {
      constructor() {
        throw new Error("SecurityError: worker-src blocked");
      }
    },
  };
  const tSync = new WorkerTimer({ globalObj: syncThrowEnv });
  assert.equal(tSync._worker, null);
  assert.equal(tSync._blobUrl, null);
  assert.deepEqual(revoked, ["blob:sync-throw-1"]);
  await tSync.sleep(5);

  let lastWorker = null;
  let prevented = false;
  const asyncErrEnv = {
    location: { protocol: "chrome-extension:" },
    Blob: class {},
    URL: {
      createObjectURL: () => "blob:async-err-2",
      revokeObjectURL: (u) => revoked.push(u),
    },
    Worker: class {
      constructor() {
        lastWorker = this;
        this.onmessage = null;
        this.onerror = null;
        this.terminated = false;
      }
      postMessage() {}
      terminate() {
        this.terminated = true;
      }
    },
  };
  const tAsync = new WorkerTimer({ globalObj: asyncErrEnv });
  const sleepPromise = tAsync.sleep(15);
  lastWorker.onerror({
    preventDefault() {
      prevented = true;
    },
  });
  await sleepPromise;
  assert.equal(prevented, true);
  assert.equal(lastWorker.terminated, true);
  assert.equal(tAsync._worker, null);
  assert.deepEqual(revoked, ["blob:sync-throw-1", "blob:async-err-2"]);
});

test("WorkerTimer.runWithTabWakeLock scopes Web Locks per tabId so concurrent tabs never block each other", async () => {
  const acquired = [];
  const fakeLocks = {
    async request(name, fn) {
      acquired.push(name);
      return await fn();
    },
  };

  assert.equal(WorkerTimer.formatTabLockName("audiox_pipeline_lock", 42), "audiox_pipeline_lock_42");
  assert.equal(
    WorkerTimer.formatTabLockName("compactorx_lock_", null),
    "compactorx_lock_unpinned"
  );

  const [v1, v2] = await Promise.all([
    WorkerTimer.runWithTabWakeLock("audiox_pipeline_lock", 101, async () => "tab101", fakeLocks),
    WorkerTimer.runWithTabWakeLock("audiox_pipeline_lock", 202, async () => "tab202", fakeLocks),
  ]);
  assert.equal(v1, "tab101");
  assert.equal(v2, "tab202");
  assert.deepEqual(acquired, ["audiox_pipeline_lock_101", "audiox_pipeline_lock_202"]);
});

test("test_bindHostFn_preventsIllegalInvocation", async () => {
  assert.equal(WorkerTimer.bindHostFn(null), null);

  const strictUrl = {
    tag: "HostURL",
    revoked: [],
    createObjectURL() {
      if (this !== strictUrl) throw new TypeError("Illegal invocation");
      return "blob:strict-url-1";
    },
    revokeObjectURL(u) {
      if (this !== strictUrl) throw new TypeError("Illegal invocation");
      this.revoked.push(u);
    },
  };
  const strictEnv = {
    location: { protocol: "chrome-extension:" },
    setTimeout(cb, ms) {
      if (this !== strictEnv) throw new TypeError("Illegal invocation");
      return globalThis.setTimeout(cb, ms);
    },
    Blob: class {},
    URL: strictUrl,
    Worker: class {
      constructor() {
        throw new Error("force setTimeout fallback");
      }
    },
  };

  const boundFetch = WorkerTimer.bindHostFn(function strictFetch(path) {
    if (this !== strictEnv) throw new TypeError("Illegal invocation");
    return `ok:${path}`;
  }, strictEnv);
  assert.equal(WorkerTimer.bindHostFn(boundFetch, {}), boundFetch);
  const holder = { fn: boundFetch };
  assert.equal(holder.fn("/ping"), "ok:/ping");

  const timer = new WorkerTimer({ globalObj: strictEnv });
  await timer.sleep(5);
  timer.dispose();
  assert.deepEqual(strictUrl.revoked, ["blob:strict-url-1"]);

  const strictLocks = {
    marker: "NavigatorLocks",
    async request(name, cb) {
      if (this !== strictLocks) throw new TypeError("Illegal invocation");
      return `${name}:${await cb()}`;
    },
  };
  const lockOut = await WorkerTimer.runWithWakeLock("wmc_lock", async () => "done", strictLocks);
  assert.equal(lockOut, "wmc_lock:done");
});
