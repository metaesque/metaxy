/**
 * IndexedDB FileSystemDirectoryHandle store, permission verifier, relative
 * directory-chain text file helpers, and chunk-safe binary base64 reader shared
 * across Chrome MV3 extensions.
 */

export class FsHandleStore {
  static DEFAULT_BASE64_SLICE_BYTES = 0x8000;

  constructor(opts = {}) {
    this.dbName = String(opts.dbName || "wmc_fs_handle_db");
    this.dbVersion = Number(opts.dbVersion) || 1;
    this.storeName = String(opts.storeName || "handles");
    this.defaultKey = String(opts.defaultKey || "dir_handle");
  }

  open(idbFactory = globalThis.indexedDB) {
    if (!idbFactory) {
      return Promise.reject(new Error("IndexedDB is unavailable in this environment."));
    }
    return new Promise((resolve, reject) => {
      const req = idbFactory.open(this.dbName, this.dbVersion);
      req.onupgradeneeded = () => req.result.createObjectStore(this.storeName);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async saveHandle(
    handle,
    key = this.defaultKey,
    idbFactory = globalThis.indexedDB
  ) {
    const db = await this.open(idbFactory);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, "readwrite");
      tx.objectStore(this.storeName).put(handle, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async loadHandle(
    key = this.defaultKey,
    idbFactory = globalThis.indexedDB
  ) {
    if (!idbFactory) return null;
    try {
      const db = await this.open(idbFactory);
      return await new Promise((resolve) => {
        const tx = db.transaction(this.storeName, "readonly");
        const req = tx.objectStore(this.storeName).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      return null;
    }
  }

  static async verifyPermission(handle, readWrite = true, allowPrompt = true) {
    if (!handle) return false;
    const opts = { mode: readWrite ? "readwrite" : "read" };
    try {
      if ((await handle.queryPermission(opts)) === "granted") return true;
    } catch (_) {
      return false;
    }
    if (!allowPrompt) return false;
    if (typeof handle.requestPermission === "function") {
      try {
        if ((await handle.requestPermission(opts)) === "granted") return true;
      } catch (_) {
        return false;
      }
    }
    return false;
  }

  static splitRelPath(relPath) {
    const clean = String(relPath || "")
      .replace(/^\.\/+/, "")
      .replace(/^\/+/, "")
      .trim();
    const parts = clean
      .split("/")
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) {
      return { dirs: [], baseName: "" };
    }
    return {
      dirs: parts.slice(0, parts.length - 1),
      baseName: parts[parts.length - 1],
    };
  }

  static async resolveDirChain(rootDirHandle, dirs, createDirs = false) {
    if (!rootDirHandle) {
      throw new Error("Directory handle is not initialized.");
    }
    let cur = rootDirHandle;
    if (Array.isArray(dirs)) {
      for (const seg of dirs) {
        if (!seg || seg === ".") continue;
        cur = await cur.getDirectoryHandle(seg, { create: !!createDirs });
      }
    }
    return cur;
  }

  static async readTextFile(rootDirHandle, relPath) {
    const { dirs, baseName } = FsHandleStore.splitRelPath(relPath);
    if (!baseName) throw new Error("Invalid empty file path.");
    const dir = await FsHandleStore.resolveDirChain(rootDirHandle, dirs, false);
    const fh = await dir.getFileHandle(baseName);
    const file = await fh.getFile();
    return await file.text();
  }

  static async readBinaryBase64(
    rootDirHandle,
    relPath,
    sliceBytes = FsHandleStore.DEFAULT_BASE64_SLICE_BYTES
  ) {
    const { dirs, baseName } = FsHandleStore.splitRelPath(relPath);
    if (!baseName) throw new Error("Invalid empty file path.");
    const dir = await FsHandleStore.resolveDirChain(rootDirHandle, dirs, false);
    const fh = await dir.getFileHandle(baseName);
    const file = await fh.getFile();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const step = Math.max(1024, Number(sliceBytes) || FsHandleStore.DEFAULT_BASE64_SLICE_BYTES);
    const chunks = [];
    for (let i = 0; i < bytes.length; i += step) {
      chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + step)));
    }
    const binaryStr = chunks.join("");
    const base64 =
      typeof globalThis.btoa === "function"
        ? globalThis.btoa(binaryStr)
        : Buffer.from(bytes).toString("base64");
    return { base64, sizeBytes: file.size };
  }

  static async writeTextFile(rootDirHandle, relPath, content) {
    const { dirs, baseName } = FsHandleStore.splitRelPath(relPath);
    if (!baseName) throw new Error("Invalid empty file path.");
    const dir = await FsHandleStore.resolveDirChain(rootDirHandle, dirs, true);
    const fh = await dir.getFileHandle(baseName, { create: true });
    const writable = await fh.createWritable();
    await writable.write(content);
    await writable.close();
  }

  static async removeEntryIfExists(rootDirHandle, relPath) {
    if (!rootDirHandle) return false;
    try {
      const { dirs, baseName } = FsHandleStore.splitRelPath(relPath);
      if (!baseName) return false;
      const dir = await FsHandleStore.resolveDirChain(rootDirHandle, dirs, false);
      await dir.removeEntry(baseName);
      return true;
    } catch (_) {
      return false;
    }
  }
}
