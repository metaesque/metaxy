/** Stateless idempotent normalizer and queue merger for dynamic [SPRINT_UPDATE] directives. */

/** Normalizes, deduplicates, and applies [SPRINT_UPDATE] payloads without expanding control-plane pre-auth. */
export class SprintUpdateNormalizer {
  /** Derives the 1:1 s/lib/tests/ Test* mirror path for a workspace lib module, or null. */
  static deriveTestMirrorPath(rawPath, isSafePathFn, normalizePathFn) {
    if (typeof isSafePathFn === "function" && !isSafePathFn(rawPath)) return null;
    const norm = typeof normalizePathFn === "function" ? normalizePathFn(rawPath) : String(rawPath || "").trim();
    const parts = norm.split("/");
    if (parts.length < 3 || parts[1] !== "lib") return null;
    const leafMatch = parts[parts.length - 1].match(/^([A-Za-z0-9_]+)\.(py|js|mjs|cjs)$/);
    if (!leafMatch || leafMatch[1].startsWith("Test")) return null;
    return [parts[0], "tests", ...parts.slice(2, -1), `Test${leafMatch[1]}.${leafMatch[2]}`].join("/");
  }

  static _deriveCounterpartPath(rawPath, isSafePathFn = null, normalizePathFn = null) {
    const mirror = SprintUpdateNormalizer.deriveTestMirrorPath(rawPath, isSafePathFn, normalizePathFn);
    if (mirror) return { mirror, isTestInput: false };
    if (typeof isSafePathFn === "function" && !isSafePathFn(rawPath)) return null;
    const norm =
      typeof normalizePathFn === "function"
        ? normalizePathFn(rawPath)
        : String(rawPath || "").trim().replace(/^(?:\.\/)+/, "");
    const parts = norm.split("/");
    if (parts.length < 3 || parts[1] !== "tests") return null;
    const leaf = parts[parts.length - 1];
    const testPrefix = leaf.match(/^Test([A-Za-z0-9_]+)\.(py|js|mjs|cjs)$/);
    if (testPrefix && testPrefix[1]) {
      return {
        mirror: [parts[0], "lib", ...parts.slice(2, -1), `${testPrefix[1]}.${testPrefix[2]}`].join("/"),
        isTestInput: true,
      };
    }
    const dotTest = leaf.match(/^([A-Za-z0-9_]+)\.test\.(js|mjs|cjs)$/);
    if (dotTest && dotTest[1]) {
      return {
        mirror: [parts[0], "lib", ...parts.slice(2, -1), `${dotTest[1]}.${dotTest[2]}`].join("/"),
        isTestInput: true,
      };
    }
    return null;
  }

  /** Groups expected_files in FIFO order keeping 1:1 (Class, TestClass) pairs together. */
  static pairFilesWithTestMirrors(files = [], opts = {}) {
    const normFn =
      typeof opts?.normalizePathFn === "function"
        ? opts.normalizePathFn
        : (p) => String(p ?? "").trim().replace(/^(?:\.\/)+/, "");
    const safeFn = typeof opts?.isSafePathFn === "function" ? opts.isSafePathFn : null;
    const cleanList = [];
    const byLow = new Map();
    for (const raw of Array.isArray(files) ? files : []) {
      const clean = normFn(raw);
      if (!clean) continue;
      const low = clean.toLowerCase();
      if (!byLow.has(low)) {
        byLow.set(low, clean);
        cleanList.push(clean);
      }
    }
    const units = [];
    const consumed = new Set();
    for (const pathItem of cleanList) {
      const low = pathItem.toLowerCase();
      if (consumed.has(low)) continue;
      const cp = SprintUpdateNormalizer._deriveCounterpartPath(pathItem, safeFn, normFn);
      const cpLow = cp?.mirror ? cp.mirror.toLowerCase() : "";
      if (cpLow && cpLow !== low && byLow.has(cpLow) && !consumed.has(cpLow)) {
        consumed.add(low);
        consumed.add(cpLow);
        const partner = byLow.get(cpLow);
        units.push(cp.isTestInput ? [partner, pathItem] : [pathItem, partner]);
      } else {
        consumed.add(low);
        units.push([pathItem]);
      }
    }
    return units;
  }

  /** Partitions 7..12 expected_files into balanced <=6-file chunks keeping 1:1 pairs together. */
  static partitionBatchFiles(files = [], opts = {}) {
    const maxPerBatch = Math.max(2, Math.trunc(Number(opts?.maxFilesPerBatch) || 6));
    const maxAutoSplit = Math.max(maxPerBatch, Math.trunc(Number(opts?.maxAutoSplitFiles) || 12));
    const units = SprintUpdateNormalizer.pairFilesWithTestMirrors(files, opts);
    const totalFiles = units.reduce((sum, u) => sum + u.length, 0);
    if (totalFiles > maxAutoSplit) {
      return {
        ok: false,
        chunks: null,
        totalFiles,
        error: `Batch has ${totalFiles} expected_files, exceeding max ${maxAutoSplit} for 0-token auto-split.`,
      };
    }
    if (totalFiles <= maxPerBatch) {
      return { ok: true, chunks: [units.flat()], totalFiles, error: null };
    }
    const chunks = [];
    let cur = [];
    let remFiles = totalFiles;
    let remBuckets = Math.max(2, Math.ceil(totalFiles / maxPerBatch));
    for (const unit of units) {
      const target = Math.min(maxPerBatch, Math.ceil((cur.length + remFiles) / remBuckets));
      const wouldExceedMax = cur.length > 0 && cur.length + unit.length > maxPerBatch;
      const canCloseBalanced =
        cur.length >= target && remFiles <= (remBuckets - 1) * maxPerBatch;
      if (wouldExceedMax || (cur.length > 0 && remBuckets > 1 && canCloseBalanced)) {
        chunks.push(cur);
        cur = [];
        remBuckets = Math.max(1, Math.ceil(remFiles / maxPerBatch));
      }
      cur.push(...unit);
      remFiles -= unit.length;
    }
    if (cur.length > 0) chunks.push(cur);
    return { ok: true, chunks, totalFiles, error: null };
  }

  static _mintSubBatchIds(baseId, count, reservedIdsLower, maxIdLen = 24) {
    const rawStem = String(baseId || "b").trim() || "b";
    const out = [];
    for (let i = 0; i < count; i++) {
      const letter = String.fromCharCode(97 + (i % 26));
      const idxSuffix = i < 26 ? letter : `${letter}${Math.floor(i / 26) + 1}`;
      let cand = `${rawStem.slice(0, Math.max(1, maxIdLen - idxSuffix.length))}${idxSuffix}`;
      let bump = 2;
      while (reservedIdsLower.has(cand.toLowerCase())) {
        const altSfx = `_${idxSuffix}${bump}`;
        cand = `${rawStem.slice(0, Math.max(1, maxIdLen - altSfx.length))}${altSfx}`;
        bump += 1;
      }
      reservedIdsLower.add(cand.toLowerCase());
      out.push(cand);
    }
    return out;
  }

  static _cloneSubBatchInputs(inputFiles) {
    if (!Array.isArray(inputFiles)) return undefined;
    return inputFiles.map((it) => (it && typeof it === "object" && !Array.isArray(it) ? { ...it } : it));
  }

  /** Auto-splits 7..12-file batches in a list into <=6-file sub-batches ('{id}a', '{id}b', ...). */
  static autoSplitBatches(batches = [], opts = {}) {
    const list = Array.isArray(batches) ? batches : [];
    const maxPerBatch = Math.max(2, Math.trunc(Number(opts?.maxFilesPerBatch) || 6));
    const maxAutoSplit = Math.max(maxPerBatch, Math.trunc(Number(opts?.maxAutoSplitFiles) || 12));
    const checkCapFn = typeof opts?.checkCapFn === "function" ? opts.checkCapFn : null;
    const reserved = new Set(
      opts?.reservedIdsLower instanceof Set
        ? Array.from(opts.reservedIdsLower, (s) => String(s).toLowerCase())
        : []
    );
    for (const b of list) {
      if (b?.id) reserved.add(String(b.id).trim().toLowerCase());
    }
    const expanded = [];
    for (let i = 0; i < list.length; i++) {
      const batch = list[i];
      const files = Array.isArray(batch?.expected_files) ? batch.expected_files : [];
      const lbl = `${opts?.labelPrefix || "batches"}[${i}] (${batch?.id || i})`;
      const withinCap = checkCapFn
        ? Boolean(checkCapFn(files, lbl)?.ok)
        : files.length <= maxPerBatch;
      if (withinCap) {
        expanded.push(batch);
        continue;
      }
      if (files.length > maxAutoSplit) {
        return {
          ok: false,
          batches: null,
          error: `${lbl} 'expected_files' has ${files.length} files, exceeding max ${maxAutoSplit} for 0-token auto-split.`,
        };
      }
      const partRes = SprintUpdateNormalizer.partitionBatchFiles(files, {
        ...opts,
        maxFilesPerBatch: maxPerBatch,
        maxAutoSplitFiles: maxAutoSplit,
      });
      if (!partRes.ok) return { ok: false, batches: null, error: `${lbl}: ${partRes.error}` };
      reserved.delete(String(batch.id || "").trim().toLowerCase());
      const subIds = SprintUpdateNormalizer._mintSubBatchIds(batch.id, partRes.chunks.length, reserved);
      for (let k = 0; k < partRes.chunks.length; k++) {
        const partTag = `(${k + 1}/${partRes.chunks.length})`;
        const baseTitle = String(batch.title || batch.name || batch.id).trim();
        const clonedInputs = SprintUpdateNormalizer._cloneSubBatchInputs(batch.input_files);
        expanded.push({
          ...batch,
          id: subIds[k],
          title: `${baseTitle} ${partTag}`,
          ...(batch.name ? { name: `${String(batch.name).trim()} ${partTag}` } : {}),
          expected_files: partRes.chunks[k],
          ...(clonedInputs !== undefined ? { input_files: clonedInputs } : {}),
        });
      }
    }
    return { ok: true, batches: expanded, error: null };
  }

  /** Auto-splits 7..12-file current_batch and insert_batches inside a split_current update. */
  static autoSplitSplitCurrent(update, opts = {}) {
    if (!update || typeof update !== "object" || !update.current_batch) {
      return { ok: false, update: null, error: "[SPRINT_UPDATE] invalid split_current payload." };
    }
    const maxPerBatch = Math.max(2, Math.trunc(Number(opts?.maxFilesPerBatch) || 6));
    const maxAutoSplit = Math.max(maxPerBatch, Math.trunc(Number(opts?.maxAutoSplitFiles) || 12));
    const checkCapFn = typeof opts?.checkCapFn === "function" ? opts.checkCapFn : null;
    const reserved = new Set();
    for (const b of update.insert_batches || []) {
      if (b?.id) reserved.add(String(b.id).trim().toLowerCase());
    }
    const cur = update.current_batch;
    const curFiles = Array.isArray(cur.expected_files) ? cur.expected_files : [];
    const curLbl = `current_batch (${cur.id})`;
    const curOk = checkCapFn ? Boolean(checkCapFn(curFiles, curLbl)?.ok) : curFiles.length <= maxPerBatch;
    let nextCur = cur;
    const leadInserts = [];
    if (!curOk) {
      if (curFiles.length > maxAutoSplit) {
        return {
          ok: false,
          update: null,
          error: `${curLbl} 'expected_files' has ${curFiles.length} files, exceeding max ${maxAutoSplit} for 0-token auto-split.`,
        };
      }
      const partRes = SprintUpdateNormalizer.partitionBatchFiles(curFiles, {
        ...opts,
        maxFilesPerBatch: maxPerBatch,
        maxAutoSplitFiles: maxAutoSplit,
      });
      if (!partRes.ok) return { ok: false, update: null, error: `${curLbl}: ${partRes.error}` };
      const subIds = SprintUpdateNormalizer._mintSubBatchIds(cur.id, partRes.chunks.length, reserved);
      const baseTitle = String(cur.title || cur.name || cur.id).trim();
      nextCur = {
        ...cur,
        id: subIds[0],
        splitFromId: cur.id,
        ...(cur.title ? { title: `${baseTitle} (1/${partRes.chunks.length})` } : {}),
        ...(cur.name ? { name: `${String(cur.name).trim()} (1/${partRes.chunks.length})` } : {}),
        expected_files: partRes.chunks[0],
      };
      const defTests = typeof opts?.defaultRunTests === "boolean" ? opts.defaultRunTests : true;
      const defHook = typeof opts?.defaultPostBatchHook === "string" ? opts.defaultPostBatchHook : "";
      for (let k = 1; k < partRes.chunks.length; k++) {
        const clonedInputs = SprintUpdateNormalizer._cloneSubBatchInputs(cur.input_files);
        const effHook = cur.post_batch_hook || defHook;
        leadInserts.push({
          id: subIds[k],
          title: `${baseTitle} (${k + 1}/${partRes.chunks.length})`,
          ...(cur.name ? { name: `${String(cur.name).trim()} (${k + 1}/${partRes.chunks.length})` } : {}),
          gear: cur.gear || "MED",
          ...(cur.tier ? { tier: cur.tier } : {}),
          ...(cur.model ? { model: cur.model } : {}),
          expected_files: partRes.chunks[k],
          ...(clonedInputs && clonedInputs.length > 0 ? { input_files: clonedInputs } : {}),
          run_tests: typeof cur.run_tests === "boolean" ? cur.run_tests : defTests,
          ...(effHook ? { post_batch_hook: effHook } : {}),
          prompt:
            cur.prompt ||
            `Implement auto-split sub-batch ${subIds[k]} (${partRes.chunks[k].length} files) and 1:1 tests.`,
          autoSplitOverflowFrom: String(cur.id).toLowerCase(),
        });
      }
    } else {
      reserved.add(String(cur.id).trim().toLowerCase());
    }
    const insRes = SprintUpdateNormalizer.autoSplitBatches(update.insert_batches || [], {
      ...opts,
      labelPrefix: "insert_batches",
      maxFilesPerBatch: maxPerBatch,
      maxAutoSplitFiles: maxAutoSplit,
      reservedIdsLower: reserved,
    });
    if (!insRes.ok) return { ok: false, update: null, error: insRes.error };
    return {
      ok: true,
      error: null,
      update: {
        ...update,
        current_batch: nextCur,
        insert_batches: [...leadInserts, ...insRes.batches],
      },
    };
  }

  /** Deduplicates a batch list in FIFO order by case-insensitive batch.id while normalizing expected_files. */
  static dedupeBatchesById(batches = [], normalizePathFn = null, cloneBatchFn = null) {
    const normPath =
      typeof normalizePathFn === "function"
        ? normalizePathFn
        : (p) => String(p ?? "").trim().replace(/^(?:\.\/)+/, "");
    const out = [];
    const byLow = new Map();
    for (const rawB of Array.isArray(batches) ? batches : []) {
      if (!rawB || typeof rawB !== "object") continue;
      const low = String(rawB.id || "").trim().toLowerCase();
      if (!low) continue;
      const cleanFiles = [];
      for (const f of rawB.expected_files || []) {
        const clean = normPath(f);
        if (clean && !cleanFiles.includes(clean)) cleanFiles.push(clean);
      }
      if (byLow.has(low)) {
        const prev = out[byLow.get(low)];
        const merged = Array.isArray(prev.expected_files) ? prev.expected_files.slice() : [];
        for (const f of cleanFiles) if (!merged.includes(f)) merged.push(f);
        prev.expected_files = merged;
        continue;
      }
      const baseClone = typeof cloneBatchFn === "function" ? cloneBatchFn(rawB) : { ...rawB };
      baseClone.expected_files = cleanFiles;
      byLow.set(low, out.length);
      out.push(baseClone);
    }
    return out;
  }

  /** Validates and normalizes a split_current update, merging repeated current_batch.id entries. */
  static normalizeSplitCurrent(obj, curPatch, appendManualActions, reason, validateBatchFn) {
    if (!Array.isArray(obj.insert_batches) || (obj.insert_batches.length === 0 && !obj.selfMerged)) {
      return {
        ok: false,
        update: null,
        error: "[SPRINT_UPDATE] split_current requires a non-empty 'insert_batches' array.",
      };
    }
    const curLow = curPatch.id.toLowerCase();
    const insertBatches = [];
    const insByLow = new Map();
    let selfMerged = Boolean(obj.selfMerged);
    for (let i = 0; i < obj.insert_batches.length; i++) {
      const bRes = validateBatchFn(obj.insert_batches[i], `insert_batches[${i}]`);
      if (!bRes.ok) return { ok: false, update: null, error: bRes.error };
      const b = bRes.batch;
      const low = b.id.toLowerCase();
      if (low === curLow) {
        selfMerged = true;
        for (const f of b.expected_files) {
          if (!curPatch.expected_files.includes(f)) curPatch.expected_files.push(f);
        }
        if (!curPatch.title && b.title) curPatch.title = b.title;
        if (!curPatch.gear && b.gear) curPatch.gear = b.gear;
        if (curPatch.run_tests === undefined) curPatch.run_tests = b.run_tests;
        if (!curPatch.prompt && b.prompt) curPatch.prompt = b.prompt;
        continue;
      }
      if (insByLow.has(low)) {
        const prev = insByLow.get(low);
        for (const f of b.expected_files) {
          if (!prev.expected_files.includes(f)) prev.expected_files.push(f);
        }
        continue;
      }
      insByLow.set(low, b);
      insertBatches.push(b);
    }
    return {
      ok: true,
      error: null,
      update: {
        op: "split_current",
        reason,
        current_batch: curPatch,
        insert_batches: insertBatches,
        append_manual_actions: appendManualActions,
        ...(selfMerged ? { selfMerged: true } : {}),
      },
    };
  }

  /** Validates and deduplicates batches[] in insert_next, append, or replace_remaining updates. */
  static dedupeUpdateBatches(rawBatches, validateBatchFn) {
    const batches = [];
    const seenByLow = new Map();
    for (let i = 0; i < rawBatches.length; i++) {
      const bRes = validateBatchFn(rawBatches[i], `batches[${i}]`);
      if (!bRes.ok) return { ok: false, batches: null, error: bRes.error };
      const b = bRes.batch;
      const low = b.id.toLowerCase();
      if (seenByLow.has(low)) {
        const prev = seenByLow.get(low);
        for (const f of b.expected_files) {
          if (!prev.expected_files.includes(f)) prev.expected_files.push(f);
        }
        continue;
      }
      seenByLow.set(low, b);
      batches.push(b);
    }
    return { ok: true, batches, error: null };
  }

  /** Clones and deduplicates existing runtime plan batches while tracking currentBatchIndex shifts. */
  static _dedupePlanBatches(planBatches, rawCurIdx, cloneBatchFn, normalizePathFn) {
    const existingBatches = [];
    const existingByLow = new Map();
    let curIdx = rawCurIdx;
    planBatches.forEach((rawB, idx) => {
      const cloned = cloneBatchFn(rawB);
      const low = String(cloned.id || "").toLowerCase();
      if (existingByLow.has(low)) {
        const prev = existingBatches[existingByLow.get(low)];
        for (const f of cloned.expected_files || []) {
          const clean = normalizePathFn(f);
          if (clean && !prev.expected_files.includes(clean)) prev.expected_files.push(clean);
        }
        if (idx < rawCurIdx) curIdx = Math.max(0, curIdx - 1);
        return;
      }
      existingByLow.set(low, existingBatches.length);
      existingBatches.push(cloned);
    });
    return {
      existingBatches,
      existingByLow,
      curIdx: Math.min(curIdx, Math.max(0, existingBatches.length - 1)),
    };
  }

  /** Applies an idempotent split_current rescope and novel insert_batches splice. */
  static _applySplitQueue(existingBatches, existingByLow, curIdx, update, cloneBatchFn, sameFiles) {
    const curLow = update.current_batch.id.toLowerCase();
    const origLow = String(update.current_batch.splitFromId || "").trim().toLowerCase();
    const matchedExisting = existingByLow.has(curLow);
    const targetIdx = matchedExisting
      ? existingByLow.get(curLow)
      : origLow && existingByLow.has(origLow)
      ? existingByLow.get(origLow)
      : curIdx;
    const active = existingBatches[targetIdx];
    const activeLow = String(active?.id || origLow).toLowerCase();
    const mergedFiles = update.current_batch.expected_files.slice();
    const novelInserts = [];
    for (const b of update.insert_batches) {
      const bLow = b.id.toLowerCase();
      if (bLow === curLow) {
        for (const f of b.expected_files) if (!mergedFiles.includes(f)) mergedFiles.push(f);
      } else if (existingByLow.has(bLow)) {
        const exB = existingBatches[existingByLow.get(bLow)];
        for (const f of b.expected_files) if (!exB.expected_files.includes(f)) exB.expected_files.push(f);
      } else {
        const enriched = { ...b };
        if (b.autoSplitOverflowFrom && b.autoSplitOverflowFrom === activeLow) {
          if (!update.current_batch.gear && active?.gear) enriched.gear = active.gear;
          if (!update.current_batch.prompt && active?.prompt) enriched.prompt = active.prompt;
          if (!update.current_batch.tier && active?.tier) enriched.tier = active.tier;
          if (!update.current_batch.model && active?.model) enriched.model = active.model;
        }
        novelInserts.push(cloneBatchFn(enriched));
      }
    }
    const rescopedCurrent = {
      ...active,
      id: matchedExisting ? active.id : update.current_batch.id,
      title: update.current_batch.title || active.title,
      gear: update.current_batch.gear || active.gear,
      expected_files: mergedFiles,
      run_tests: update.current_batch.run_tests !== undefined ? update.current_batch.run_tests : active.run_tests,
      prompt: update.current_batch.prompt || active.prompt,
    };
    const isNoop = novelInserts.length === 0 && matchedExisting && sameFiles(active, rescopedCurrent);
    return {
      ok: true,
      curIdx,
      isNoop,
      nextBatches: [...existingBatches.slice(0, targetIdx), rescopedCurrent, ...novelInserts, ...existingBatches.slice(targetIdx + 1)],
    };
  }

  /** Applies insert_next, append, or replace_remaining onto existingBatches with collision checks. */
  static _applyBatchListOp(existingBatches, existingByLow, curIdx, update, cloneBatchFn, sameFiles) {
    if (update.op === "insert_next" || update.op === "append") {
      const novel = [];
      for (const b of update.batches) {
        const low = b.id.toLowerCase();
        if (existingByLow.has(low)) {
          if (!sameFiles(existingBatches[existingByLow.get(low)], b)) {
            return { ok: false, error: `[SPRINT_UPDATE] batch id '${b.id}' collides with an existing batch in the sprint queue.` };
          }
        } else {
          novel.push(cloneBatchFn(b));
        }
      }
      const nextBatches =
        update.op === "insert_next"
          ? [...existingBatches.slice(0, curIdx + 1), ...novel, ...existingBatches.slice(curIdx + 1)]
          : [...existingBatches, ...novel];
      return { ok: true, curIdx, isNoop: novel.length === 0, nextBatches };
    }
    if (update.op === "replace_remaining") {
      const prefix = existingBatches.slice(0, curIdx + 1);
      const prefixByLow = new Map(prefix.map((b, i) => [b.id.toLowerCase(), i]));
      const tail = [];
      for (const b of update.batches) {
        const low = b.id.toLowerCase();
        if (low === prefix[curIdx].id.toLowerCase()) {
          for (const f of b.expected_files) if (!prefix[curIdx].expected_files.includes(f)) prefix[curIdx].expected_files.push(f);
        } else if (prefixByLow.has(low)) {
          if (!sameFiles(prefix[prefixByLow.get(low)], b)) {
            return { ok: false, error: `[SPRINT_UPDATE] batch id '${b.id}' collides with an existing batch in the sprint queue.` };
          }
        } else {
          tail.push(cloneBatchFn(b));
        }
      }
      return { ok: true, curIdx, isNoop: false, nextBatches: [...prefix, ...tail] };
    }
    return { ok: true, curIdx, isNoop: false, nextBatches: existingBatches };
  }

  /** Computes idempotent queue transition for a validated [SPRINT_UPDATE] directive. */
  static applyValidatedUpdate(planState, update, rawCurIdx, cloneBatchFn, normalizePathFn) {
    const { existingBatches, existingByLow, curIdx } = SprintUpdateNormalizer._dedupePlanBatches(
      planState.batches,
      rawCurIdx,
      cloneBatchFn,
      normalizePathFn
    );
    const sameFiles = (a, b) => (a?.expected_files || []).join("|") === (b?.expected_files || []).join("|");
    if (update.op === "split_current") {
      return SprintUpdateNormalizer._applySplitQueue(
        existingBatches,
        existingByLow,
        curIdx,
        update,
        cloneBatchFn,
        sameFiles
      );
    }
    return SprintUpdateNormalizer._applyBatchListOp(
      existingBatches,
      existingByLow,
      curIdx,
      update,
      cloneBatchFn,
      sameFiles
    );
  }
}
