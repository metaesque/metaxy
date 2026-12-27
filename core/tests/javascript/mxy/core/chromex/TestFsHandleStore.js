import test from "node:test";
import assert from "node:assert/strict";
import { FsHandleStore } from "../../../../../lib/javascript/mxy/core/chromex/FsHandleStore.js";

class MockIdbFactory {
  constructor() {
    this.stores = new Map();
  }
  open() {
    const self = this;
    const req = {};
    queueMicrotask(() => {
      const db = {
        createObjectStore(name) {
          if (!self.stores.has(name)) self.stores.set(name, new Map());
        },
        transaction(name) {
          if (!self.stores.has(name)) self.stores.set(name, new Map());
          const map = self.stores.get(name);
          const tx = {
            objectStore() {
              return {
                put(val, key) {
                  map.set(key, val);
                  queueMicrotask(() => tx.oncomplete && tx.oncomplete());
                },
                get(key) {
                  const gReq = { result: map.get(key) };
                  queueMicrotask(() => gReq.onsuccess && gReq.onsuccess());
                  return gReq;
                },
              };
            },
          };
          return tx;
        },
      };
      req.result = db;
      if (req.onupgradeneeded) req.onupgradeneeded();
      if (req.onsuccess) req.onsuccess();
    });
    return req;
  }
}

class MemDirHandle {
  constructor(name, perm = "prompt", throwOnRequest = false) {
    this.kind = "directory";
    this.name = name;
    this.perm = perm;
    this.throwOnRequest = throwOnRequest;
    this.requestCalls = 0;
    this.entries = new Map();
  }
  async queryPermission() {
    return this.perm;
  }
  async requestPermission() {
    this.requestCalls++;
    if (this.throwOnRequest) {
      throw new Error("SecurityError: User activation is required to request permissions.");
    }
    this.perm = "granted";
    return this.perm;
  }
  async getDirectoryHandle(name, opts = {}) {
    if (this.entries.has(name)) return this.entries.get(name);
    if (opts.create) {
      const d = new MemDirHandle(name, "granted");
      this.entries.set(name, d);
      return d;
    }
    throw new Error("NotFoundError");
  }
  async getFileHandle(name, opts = {}) {
    if (this.entries.has(name)) return this.entries.get(name);
    if (opts.create) {
      let text = "";
      const fh = {
        kind: "file",
        name,
        async getFile() {
          const encoded = new TextEncoder().encode(text);
          return {
            size: encoded.byteLength,
            async text() {
              return text;
            },
            async arrayBuffer() {
              return encoded.buffer.slice(
                encoded.byteOffset,
                encoded.byteOffset + encoded.byteLength
              );
            },
          };
        },
        async createWritable() {
          let buf = "";
          return {
            async write(chunk) {
              buf += String(chunk);
            },
            async close() {
              text = buf;
            },
          };
        },
      };
      this.entries.set(name, fh);
      return fh;
    }
    throw new Error("NotFoundError");
  }
  async removeEntry(name) {
    this.entries.delete(name);
  }
}

test("FsHandleStore persists handles, guards permissions without user activation, and reads text + base64 binary", async () => {
  const store = new FsHandleStore({ dbName: "test_db" });
  const idb = new MockIdbFactory();
  const root = new MemDirHandle("projects");

  assert.equal(await store.loadHandle("k1", null), null);
  await store.saveHandle(root, "k1", idb);
  const loaded = await store.loadHandle("k1", idb);
  assert.equal(loaded, root);

  assert.equal(await FsHandleStore.verifyPermission(null), false);
  assert.equal(await FsHandleStore.verifyPermission(root, false, false), false);
  assert.equal(root.requestCalls, 0);

  const noGestureHandle = new MemDirHandle("locked", "prompt", true);
  assert.equal(await FsHandleStore.verifyPermission(noGestureHandle, true, true), false);
  assert.equal(noGestureHandle.requestCalls, 1);

  assert.equal(await FsHandleStore.verifyPermission(root, true, true), true);
  assert.equal(root.requestCalls, 1);

  await FsHandleStore.writeTextFile(root, "hcip/data/note.md", "hello-audio");
  assert.equal(await FsHandleStore.readTextFile(root, "./hcip/data/note.md"), "hello-audio");

  const bin = await FsHandleStore.readBinaryBase64(root, "hcip/data/note.md", 1024);
  assert.equal(bin.sizeBytes, 11);
  assert.equal(Buffer.from(bin.base64, "base64").toString("utf8"), "hello-audio");

  assert.equal(await FsHandleStore.removeEntryIfExists(root, "hcip/data/note.md"), true);
});
