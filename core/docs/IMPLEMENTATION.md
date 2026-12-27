# `common` Technical Architecture (`v1.5.0`)

## Sub-Package Layout

* `common/Makefile`, `package.json`, & `data/vendor_targets.json` — Build/test
  targets (`sync-vendor`, `check-vendor`, `check-vendor-strict`) and subpath
  sync manifest.
* `core/bin/sync_vendor.py` — Zero-CWD CLI wrapper around `VendorSyncEngine`
  supporting `--apply`, `--prune`, `--check`, `--allow-pinned`, and `--target`.
* `core/lib/python/mxy/core/workspace/` — Python workspace mechanisms:
  * `BaseWorkspacePaths` — Depth-invariant zero-CWD `PROJECTS_ROOT` anchor,
    formal project discovery, relative formatting, and path containment.
  * `AtomicFileWriter` — `.tmp` + `.bak` atomic UTF-8 text and JSON writer.
  * `PromptLoader` — Zero-CWD `config/prompts/*.md` and `snippets/*.md` loader
    with cycle-safe recursive `{{SNIPPET:name}}` and single-pass `{{VAR}}`
    hydration.
  * `VendorSyncEngine` — Subpath-preserving SHA-256 vendor-sync copier, stale
    vendored-file pruner, and drift/tamper verifier.
* `core/lib/python/mxy/core/archive/` — Content-addressable archive:
  * `CasProvenanceEntry` — Validated provenance model (`sha256`, `md5`,
    `size_bytes`, `canonical_ext`, `account`, `snapshot_id`, `rel_path`,
    `original_name`, `logical_name`, `turn_token`) for `.jsonl` sidecars.
  * `CasArchiveStore` — Streaming SHA-256 + MD5 hasher, magic-byte/UTF-8
    extension sniffer, read-only `0444` sharded CAS writer, idempotent sidecar
    appender, and crash-safe relative gateway symlink replacer.
* `core/lib/javascript/mxy/core/chromex/` — Chrome MV3 mechanisms:
  * `WorkerTimer` — Unthrottled Blob Worker `sleep(ms)` and per-tab Web Locks.
  * `FsHandleStore` — IndexedDB directory handle store, passive permission
    guards, relative text I/O, and chunked `readBinaryBase64`.
  * `TabSidePanelRouter` — Per-tab Side Panel activator, locked-tab resolver,
    and per-tab isolated `chrome.storage.local` state + orphan recovery.
  * `GeminiPageRuntime` — Self-contained `MAIN`-world bootstrap mounting
    `window.__WMC_GEMINI_RUNTIME__` (`<gem-menu>`, Quill editor, chip matching,
    baseline stream polling, and trailing sentinel extraction).
* `core/lib/javascript/mxy/core/markdown/` — Markdown mechanisms:
  * `MarkdownFenceCodec` — Outer `3..6`-backtick unwrapping, `\vert{}`
    corruption guard, trailer sentinel stripping, and overlap-safe chunk joins.
* `core/lib/javascript/mxy/core/sprint/` — Safe-branch sprint mechanisms:
  * `SprintPlanReducer` — Pure ES6 `[SPRINT]` / `[SPRINT_UPDATE]` schema
    validator, immutable dynamic queue reducer, and `expected_files` tracker.
