# `common` Roadmap

## Completed Milestones

* [x] **v1.0.0:** Initial `BaseWorkspacePaths`, `AtomicFileWriter`,
  `VendorSyncEngine`, `WorkerTimer`, `FsHandleStore`, and `TabSidePanelRouter`.
* [x] **v1.1.0:** Added passive `allowPrompt` permission guards,
  `readBinaryBase64`, and basic tab/state helpers.
* [x] **v1.2.0:** Categorized into `mxy.core.{workspace,chromex,markdown}`
  sub-packages with subpath-preserving `VendorSyncEngine --prune`, recursive
  sub-package test discovery, per-tab state/lock isolation,
  `MarkdownFenceCodec`, and `MAIN`-world `GeminiPageRuntime`.
* [x] **v1.3.0:** Added thinking-level-only `<gem-menu>` selector, quota-wall
  fast-model detection, and cross-world replay-send DOM flags.
* [x] **v1.4.0:** Added `PromptLoader`, `mxy.core.sprint.SprintPlanReducer`,
  and baseline-anchored `GeminiPageRuntime` turn stream polling.

## Future Milestones

* [ ] Evaluate shared cross-project `[ADD]` / `[TODO]` schema validators if
  needed by additional MetaClaw projects.
