# common Changelog

## 2026-12-20 (Sprint COMMON-SANDBOX-LEDGER)

- **Cross-OS Process Sandbox Subpackage (wmc.common.sandbox):** Added lazy
  PEP 549/562 PackageExports subpackage wmc.common.sandbox containing Policy
  (read/write root validation and sanitized environment construction), Result
  (structured execution outcome and combined output), Interface (abstract
  sandbox contract with forCurrentOs factory), MacOs (Seatbelt SBPL profile
  generator and sandbox-exec runner), Linux (Bubblewrap bwrap isolation with
  graceful fallback), and Windows (Win32 Job Object and taskkill tree
  termination), each backed by 1:1 unit test suites.
- **Cross-OS Platform Adapters Subpackage (wmc.common.platform):** Added lazy
  PEP 549/562 PackageExports subpackage wmc.common.platform containing
  OsAdapter (macOS/Linux/Windows family and user directory resolution),
  PathNormalizer (Windows drive/UNC handling, POSIX conversion, and root
  containment), AtomicUtf8Io (LF-normalized atomic UTF-8 text/bytes/JSON IO
  and line appends), DesktopLauncher (cross-OS clipboard, URL/path open, and
  editor launch), and ServiceUnitRenderer (launchd plist, systemd unit, and
  Windows startup batch/Task Scheduler XML rendering) with 1:1 cross-OS unit
  tests.
- **Shared Ledger & Generic Dwell Subpackage (wmc.common.ledger):** Added
  lazy PEP 549/562 PackageExports subpackage wmc.common.ledger containing
  CasBlobStore (SHA-256 content-addressed blob storage), ByteWatermark
  (file fingerprinting, rotation detection, and incremental line tailing),
  LedgerRecord (canonical event_id validation and JSONL serialization),
  EventLedger (daily partitioned append/read/compress JSONL ledger), and
  domain-agnostic DwellSynthesizer (bounded dwell synthesis, per-host
  interval clamping, dwell rollups, and LedgerRecord conversion) with 1:1
  unit tests.
- **Chrome MV3 Tab Ownership Mutex (wmc.common.chromex):** Added
  TabOwnerMutex with lease acquisition, heartbeat renewal, stale-lease
  detection, release, and forceTakeover backed by Node ESM unit tests
  (downstream extension vendor propagation deferred until parallel sprints
  merge).
- **Cross-OS Pure-Python UTF-8/LF Vendor Sync & Optional metalearn Target:**
  Hardened VendorSyncEngine, AtomicFileWriter, and common/bin/sync_vendor.py
  with UTF-8 stdout/stderr reconfiguration, LF-normalized SHA-256 hashing,
  atomic UTF-8/LF writes, and optional target handling in
  common/data/vendor_targets.json so absent optional sibling targets (such as
  metalearn) skip cleanly with SKIP-OPT reporting.

## v1.13.49 - 2026-12-19 (Sprint AUTO-ARCHIVE)

- **Lockstep v1.13.49 Core Parity:** Bumped common/project.json in atomic
  lockstep to v1.13.49 alongside todo and gemx updates delivering monotonic
  virtual-scroll live per-turn archiving, pre-collapse thought and 4-phase
  stopwatch buffering, attachment-chip and Python dunder Markdown hygiene, O(1)
  T{k}/{N} disk-archive status badges, selector-drift canary alerts, and
  unconditional deep Show-Thinking side-panel harvesting.

## v1.13.46 - 2026-12-17

- **25s Upload Chip-Spinner Timeout & Retry (Sprint HUD-QUOTA-RES-46):** Added
  zero-closure MAIN-world collaborator UploadSpinnerTimeoutHelper (registered
  in common/data/vendor_targets.json and mounted ahead of
  GeminiComposerUploader in GeminiPageRuntime) to detect wedged UPLOADING
  chip spinners after 25s, click-remove stuck chips, reset file inputs, and
  run a bounded 1-shot retry cleanly.
- **macOS Right-Docked Window Bounds Enforcement:** Updated SafeTabSpawner
  right-docked window creation to issue a non-fatal chrome.windows.update call
  with state normal and sanitized bounds (enforcing macOS default left 1128,
  top 0, width 582), synchronized with lockstep v1.13.46.

## v1.13.45 - 2026-12-17

- **Top-Right 3-Dot Share/Files Exclusion & Picker Hardening (Sprint
  PICKER-HARV-45):** Hardened AlternatePickerAdapter and
  GeminiModalAndPickerRuntime to exclude header, top-bar-actions,
  conversation-actions, and aria-label more, options, and share controls from
  trigger discovery, prioritize gem-button bard-mode-menu-button buttons
  directly, and block blind clicking of non-picker submenu items such as Share
  conversation or Files in this chat.
- **Host-Callable Timer & Stream-Poll Binding:** Added receiver-bound host
  callable wrapping across AlternatePickerAdapter, GeminiModalAndPickerRuntime,
  ThinkingIdleGuard, WebTurnReadinessMonitor, GeminiPageStateMonitor,
  GeminiMainWorldKernel, and GeminiStreamAndStopRuntime to eliminate TypeError
  Illegal invocation failures, synchronized with lockstep v1.13.45.

## 2026-12-17 (Sprint SPRINT-FINISHER)

- **DomFileChipHelper Split & Zero-Closure Uploader Slimming:** Extracted
  DomFileChipHelper from GeminiComposerUploader under wmc.common.chromex with
  1:1 unit tests, keeping Stage-3 MAIN-world chip matching, tray inspection,
  and priority drop-target discovery modular and registered in
  common/data/vendor_targets.json.
- **GeminiSidebarController & Passive Stuck-Stop Recovery:** Added
  GeminiSidebarController (wired into GeminiPageRuntime and vendor targets) for
  idempotent left-sidebar canonical sprint chat renaming with safe collapsed
  fallback, and added passive 4-Neon stuck-stop detection and recovery in
  GeminiStreamAndStopRuntime without programmatic Stop clicks.

## v1.13.44 - 2026-12-17

- **Live gem-button Picker DOM Fixes (Sprint PICKER-IPC-HUD):** Updated
  AlternatePickerAdapter and GeminiModalAndPickerRuntime to resolve inner
  gem-button mode-menu triggers with spaced text and aria-label fallbacks,
  honor explicit aria-checked false over stray active classes, and verify bare
  family-only closed pills for LOW effort requests.
- **Direct /raw-file Binary Upload Bypass:** Updated zero-closure Stage-3
  GeminiComposerUploader to fetch lightweight /raw-file descriptors directly,
  bypassing the 64 MiB binary IPC ceiling on multi-chunk media uploads, and
  bumped common/project.json in lockstep to v1.13.44.

## 2026-12-17 (Sprint QUOTA-HUD-FOCUS)

- **Sidenav Picker Exclusion & COMPLETE-Idle Parity (wmc.common.chromex):**
  Hardened AlternatePickerAdapter isInsideChatOrInjected and
  findAlternatePickerTriggers to exclude bard-sidenav, side-navigation-v2,
  mat-sidenav, nav, aside, .conversations-container, and
  .sidenav-with-history-container so fallback aria-haspopup scans never click
  left-sidebar Notebook 3-dot menus, and exposed isPickerIdleState across
  GeminiModalAndPickerRuntime so COMPLETE matches IDLE across picker checks.
- **Phantom stopVis Telemetry Auto-Heal & Unfocused Sleep/rAF Bridge:**
  Extended ThinkingIdleGuard, GeminiPageStateMonitor, and
  GeminiMainWorldKernel so post-turn phantom stopVis latches clear after >= 6s
  of zero character delta when bottom action bar or Context Telemetry footer is
  present, armed CdpTabKeepAwake with optional armSleepBridge CDP persistence,
  and activated the MAIN-world CustomEvent sleep/rAF bridge whenever
  document.hidden is true, !document.hasFocus() holds, or
  data-wmc-gemx-force-sleep-bridge is set.
- **Resilient /u/{N}/usage WIZ & DOM Extraction:** Extended GeminiUsageScraper
  to decode WIZ AF_initDataCallback tuples, escaped JSON ratios, scaleX and
  aria-valuemax progressbars, and live/offscreen DOM cards.

## 2026-12-17 (Sprint COMMON-TABLE-QS)

- **General-Purpose TextTable & Single-Char Dollar Truncation (wmc.common.log):**
  Added TextTable (auto-exposed on wmc.common.log and wmc.common) sharing
  ProgressColumn definitions with left/right alignment, configurable column
  separators, deterministic max_width clamping, static render/renderLines
  formatting, and immediately flushed writeHeader/writeRow/writeRows streaming.
  Updated ProgressColumn to default to single-char '$' truncation (saving two
  visible characters per truncated cell while preserving backtick and dash
  sanitization) and added immutable withWidth cloning.
- **Eager Pre-Loop ProgressTable Header Flushing:** Updated ProgressTable with
  idempotent start(), eager_header=True default (flushing blank line, title,
  1-line column headers, and divider on construction before loop iteration 1
  starts when total > 0 and not quiet), and context-manager __enter__/__exit__
  support, backed by 1:1 TestProgressColumn, TestTextTable, and
  TestProgressTable suites.

## 2026-12-17 (Sprint COMMON-PROG-TBL)

- **Python Logging & Columnar Loop Progress Subpackage (wmc.common.log):**
  Added lazy PEP 549/562 PackageExports subpackage wmc.common.log (auto-exposed
  on wmc.common) containing ProgressColumn (declarative width, alignment,
  sanitization, and index, uid, counter, and elapsed factories), ProgressTable
  (isolated section-local monotonic clock, lazy title and header rendering,
  auto-scaled ~20-row cadence, slow-item heartbeats, periodic and post-note
  header repetition, immediate flush, JSON-mode stderr routing, and quiet/empty
  suppression), and WmcLogger (idempotent flushing stdlib logging wrapper),
  each with 1:1 single-SUT unit tests.

## v1.13.42 - 2026-12-17

- **4-Neon Prefix Normalization and Closed-Pill Verification:** Updated
  zero-closure Stage-2 GeminiModalAndPickerRuntime and AlternatePickerAdapter
  to normalize leading version prefixes and hyphens (4 Neon or 4-neon to Neon,
  4 Carbon to Carbon, and 4 Hydrogen to Hydrogen) across open-menu selection
  and post-click closed-pill or aria-label checks, exclude sidebar navigation
  from inspectCurrentModelState, re-query fresh mode-switcher triggers after
  Angular clicks, and accept Neon, 4 Neon, or effort-only closed pills after
  verified in-menu clicks.
- **Metaclaw Core Lockstep v1.13.42:** Bumped common/project.json in atomic
  lockstep with todo and gemx to v1.13.42 for Sprint PICKER-AUDIO-42.

## v1.13.41 - 2026-12-17

- **Version-Prefix Picker Tokenizer and Fallback Level Preservation:** Updated
  zero-closure Stage-2 GeminiModalAndPickerRuntime with parseModelTarget so
  inspectCurrentModelState and ensureModelSelected strip optional leading
  gemini and numeric version prefixes (4, 4.0, 3.5, 3.1, and 2.5) before
  splitting model family and thinking level, while preserving explicit
  thinking levels on enabled fast-labeled 4 Hydrogen entries.
- **Prompt Tier Header Audit and Lockstep v1.13.41:** Audited runtime
  transport profiles, sprint templates, and fresh routine dev seeds for
  /neon high and /carbon high routing, bare bracketed gear level-only
  semantics, and post-repair baselineModel recovery in lockstep v1.13.41 for
  Sprint PICKER-SCOPE-41.

## v1.13.40 - 2026-12-16

- **Refusal-Stub Detection and Right-Docked Window Spawning:** Updated
  zero-closure Stage-4 GeminiStreamAndStopRuntime to detect short non-code
  refusal stubs (refusalStubDetected) as ERROR_STREAM, and extended
  SafeTabSpawner with sanitizeWindowBounds plus target=window and
  right_docked_window creation via chrome.windows.create.
- **Reusable GeminiResponseActionBar and Lockstep v1.13.40:** Added
  GeminiResponseActionBar under wmc.common.chromex for Copy Raw MD and
  collision-safe 4-Tick Fence turn payload wrapping, registered it in
  common/data/vendor_targets.json for gemx, and prepared lockstep v1.13.40
  release notes for Sprint 2C-2C-SLASH-WIN.

## v1.13.39 - 2026-12-16

- **2-Chip Tray Reliability and Text-First Binary Ordering:** Updated
  zero-closure Stage-3 GeminiComposerUploader to count connected non-hidden
  tray chips in occluded tabs and zero-rect flex overflow containers, stage
  lightweight text packs ahead of binary media (.m4a, .mp3, .wav, .mp4, .pdf),
  and scale per-chip settle timeouts by payload size without early loop breaks.
- **Lazy wmc.common PackageExports and Lockstep v1.13.39:** Replaced eager
  subpackage imports in wmc.common with lazy PEP 562 and PEP 549 alias hooks
  so importing wmc.common.workspace never loads wmc.common.pdf or pypdf, and
  bumped common/project.json in lockstep to v1.13.39 for Wade Holst.

## v1.13.38 - 2026-12-16

- **WebTurnReadinessMonitor and 600s Backstop:** Added provider-agnostic
  WebTurnReadinessMonitor and wired ThinkingIdleGuard plus zero-closure
  Stage-4 GeminiStreamAndStopRuntime so structural busy signals hold turns
  active across zero-output reasoning with a 600s safety backstop.
- **0-Token 7..12-File Sprint Batch Auto-Split:** Upgraded
  SprintUpdateNormalizer and SprintManifestValidator to pair Class and
  1:1 TestClass mirrors and deterministically auto-split 7..12-file
  batches into <= 6-file sub-batches while failing closed above 12 files.
- **Home-Row /{model} {level} Routing Parity:** Documented column-0
  /{model} {level} prompt headers with allowFamilySwitch KV-family
  override in gemini_web.md, synced downstream vendor targets, and bumped
  common/project.json in lockstep to v1.13.38 for Wade Holst.

## v1.13.37 - 2026-12-15

- **ThinkingIdleGuard Pre-Output Hold and 6s Phantom Stop Clearing:**
  Extracted ThinkingIdleGuard and wired GeminiPageStateMonitor plus
  zero-closure Stage-4 GeminiStreamAndStopRuntime so zero-output reasoning
  holds THINKING up to 180s before visible text mounts while settled turns
  with a bottom action bar clear phantom Stop latches after 6s of zero
  delta.
- **COMPLETE Picker Idle Parity and Lockstep v1.13.37:** Updated
  zero-closure Stage-2 GeminiModalAndPickerRuntime and
  AlternatePickerAdapter to treat COMPLETE identically to IDLE during
  pre-checks and 0-click closed-pill verifications instead of returning
  EDITOR_BUSY, and bumped common/project.json in lockstep to v1.13.37 for
  Wade Holst.

## v1.13.36 - 2026-12-15

- **Per-Batch input_files and /raw-file Sprint Schema Support:** Updated
  SprintManifestValidator and SprintPlanReducer under wmc.common.sprint to
  validate, normalize, clone, and preserve per-batch input_files (plus batch
  context_files aliases and localhost /raw-file binary specs) across SPRINT
  manifests, SPRINT_UPDATE split_current mutations, and buildRemainingManifest
  handoffs without expanding authorizedControlPlaneFiles.
- **Unique >= 6-Char Stem Matching, Post-Spinner Settle, and Banner Clear:**
  Upgraded zero-closure Stage-3 GeminiComposerUploader and CdpTabKeepAwake to
  match unambiguous >= 6-character truncated ellipsis chip stems, wait through
  post-spinner settle windows on warm and cold tabs before reporting missing
  chips, and auto-remove wmc-gemx-stage-error-banner once all expected chips
  mount, and bumped common/project.json in lockstep to v1.13.36 for Wade Holst.

## v1.13.35 - 2026-12-15

- **Clean-Slate Pre-Hydrated Draft and Chip Wiping:** Updated zero-closure
  Stage-3 GeminiComposerUploader within the 85-line per-stage MV3
  serialization cap so cleanSlate explicitly clears pre-hydrated /u/N/app
  composer text without polluting the human draft rescue ring and removes
  pre-hydrated attachment chips across attachAndPopulateOrSendInMainWorld and
  attachOrStageFiles.
- **Metaclaw Core Lockstep v1.13.35:** Bumped common/project.json to v1.13.35
  in atomic lockstep with todo and gemx alongside StagePayloadNormalizer
  clean-slate staging, virtual-scroll turn-skip guards, Turn-28 intra-batch
  debug leases, and parent respawn/reclaim recovery for Wade Holst.

## v1.13.34 - 2026-12-15

- **METACLAW_WORKSPACE_ROOT and Virtualenv .pth / PATH Installer:** Added
  METACLAW_WORKSPACE_ROOT environment resolution in BaseWorkspacePaths and
  added WorkspaceEnvInstaller with 1:1 TestWorkspaceEnvInstaller plus
  common/bin/install_workspace_env.py, root Makefile install-env and check-env
  targets, root .gitignore coverage, and metaclaw_env.sh to install
  metaclaw_workspace.pth into active virtualenv site-packages and zero-CWD
  named PATH CLI wrappers into active venv bin/ and gitignored
  PROJECTS_ROOT/bin/.
- **Metaclaw Core Lockstep v1.13.34:** Bumped common/project.json to v1.13.34
  in atomic lockstep with todo and gemx alongside latest-turn historical-skip
  and same-file repair fixes and AttachSubCardHelper multi-ATTACH sub-card
  keying.

## v1.13.33 - 2026-12-14

- **Late-Mount Send-Race and Catch-Recovery Guard:** Widened Stage-3
  zero-closure GeminiComposerUploader turn-start polling to 12,000ms with live
  pollTurnStreamState and active STREAMING or THINKING checks, recorded
  60-second post-click late-send watermarks, and blocked catch-path prompt
  re-population or duplicate retry sends once a delayed turn mounts.
- **Metaclaw Core Lockstep v1.13.33:** Bumped common/project.json in atomic
  lockstep with todo and gemx v1.13.33 and propagated Stage-3 uploader updates
  across downstream MV3 extension vendor copies.

## v1.13.32 - 2026-12-14

- **Clean-Slate Composer Chip Clearing and Duplicate-Chip Guard:** Added
  clearComposerAttachmentChips, pruneDuplicateAttachmentChips, cleanSlate tray
  clearing, and widened post-paste MutationObserver settle windows in
  zero-closure Stage-3 GeminiComposerUploader so fresh automated turns clear
  stale composer chips and prune numbered (1) and (2) duplicate chips.
- **Vendor Sync File Attribution Stamping and Lockstep v1.13.32:** Updated
  common/bin/sync_vendor.py to snapshot pre-sync SHA-256 digests and stamp
  writer_kind sync_vendor records into todo/data/file_attributions.json on
  apply, and bumped common/project.json in lockstep to v1.13.32.

## v1.13.31 - 2026-12-14

- **WMC-BLOCK-RECEIPTS Fence and Trailer Stripping:** Added WMC-BLOCK-RECEIPTS
  to MarkdownFenceCodec.DEFAULT_TRAILER_TAGS and stripBracketTrailers in
  wmc.common.markdown so outer-fence unwrapping and downstream vendor copies
  strip outbound Mode B block disposition receipt lines cleanly.
- **Metaclaw Core Lockstep v1.13.31:** Bumped common/project.json in lockstep
  with todo and gemx v1.13.31 for Sprint SPRINT-AUTONOMY and Sprint
  FENCE-RECEIPTS watchdog reload retries, audible sprint alerts, soft-commit
  OO-trim workflows, Turn-24 repair handoffs, and Mode B block receipts.

## v1.13.30 - 2026-12-14

- **Canonical docs/CHANGELOG.md Resolution:** Updated ProjectVersionManager in
  wmc.common.workspace so synthesized project manifests default strictly to
  {project}/docs/CHANGELOG.md and buildPreflightReport omits legacy root
  CHANGELOG.md fallbacks.
- **Metaclaw Core Lockstep v1.13.30:** Updated common/project.json to version
  1.13.30 and changelog path common/docs/CHANGELOG.md in lockstep with todo and
  gemx.

## v1.5.0 (2026-11-22)

- **Content-Addressable Archive Store:** Added wmc.common.archive
  (CasProvenanceEntry and CasArchiveStore) for streaming SHA-256 and MD5
  hashing, magic-byte and UTF-8 extension sniffing, read-only 0444 sharded CAS
  storage under EXTERNAL_DRIVE_PATH/cas_archive, idempotent provenance
  sidecars, and atomic relative POSIX symlink replacement via
  single-indirection gateway symlinks.

## v1.4.0 (2026-11-20)

- **Zero-CWD Prompt Hydration:** Added PromptLoader (wmc.common.workspace) for
  zero-CWD loading of config/prompts/*.md and cycle-safe recursive SNIPPET plus
  single-pass variable hydration, filtering Emacs backup and lock artifacts.
- **Declarative Sprint Plan Reducer:** Added SprintPlanReducer
  (wmc.common.sprint) for validating SPRINT manifests and SPRINT_UPDATE queue
  mutations (split_current, insert_next, append, replace_remaining) while
  freezing Turn-0 control-plane file pre-authorization.
- **Pre-Mount Stream Baseline Polling:** Upgraded GeminiPageRuntime to 1.4.0
  with captureTurnBaseline and pollTurnStreamState for pre-mount-safe
  MAIN-world stream polling.

## v1.3.0 (2026-11-18)

- **Thinking-Level Picker Synchronization:** Upgraded GeminiPageRuntime
  (window.__WMC_GEMINI_RUNTIME__) to 1.3.0 with ensureThinkingLevelOnly to
  adjust only thinking effort (High, Medium, Low, Minimal) below mat-divider
  without changing the selected model family above mat-divider, while detecting
  closed-button Flash and Lite quota walls and disabled or missing menu items.
- **MAIN-World Prompt Replay Helpers:** Added stripLeadingGearTagInEditor,
  triggerCurrentPromptSend, and cross-world data-wmc-gemx-replaying-send DOM
  replay flags for gemx pre-send interception and 1-click quota-wall overrides.

## v1.2.0 (2026-11-17)

- **Functional Sub-Package Decomposition:** Refactored flat wmc.common into
  functional sub-packages (wmc.common.workspace, wmc.common.chromex, and
  wmc.common.markdown) with backwards-compatible Python package aliases.
- **Strict Vendor Synchronization:** Upgraded VendorSyncEngine and
  sync_vendor.py to preserve relative module subpaths, prune obsolete vendored
  files via --prune, and reject unpruned stale vendored files in
  check-vendor-strict.
- **Per-Tab Storage and Wake-Lock Primitives:** Added per-tab
  chrome.storage.local state isolation and orphan recovery to
  TabSidePanelRouter, per-tab wake locks to WorkerTimer, shared fence and chunk
  utilities in MarkdownFenceCodec, and MAIN-world GeminiPageRuntime.

## v1.1.0 (2026-11-15)

- **Binary Handle Reads and Passive Permissions:** Added
  FsHandleStore.readBinaryBase64 and passive allowPrompt=false permission
  checks, plus initial TabSidePanelRouter tab and state helpers.

## v1.0.0 (2026-11-14)

- **Initial Shared Runtime Release:** Initial release of common (wmc.common and
  wmc/common).

## 2026-12-18 (Sprint PICKER-TOGGLE-46)

- **Single-Click Mode-Menu Mount (GeminiModalAndPickerRuntime):** Removed the
  140ms tick-0 ancestor/child double-click in ensureModeMenuOpen that toggled
  opening menus closed on cold or busy tabs, clicking btn once and polling up
  to 800ms (8 ticks at 100ms) for CDK overlay and gem-menu mount.
- **GEM-BUTTON Visibility & Direct Mode Picker Selector:** Updated
  AlternatePickerAdapter isElementVisible to include zero-rect GEM-BUTTON
  wrappers with visible children and matched button aria-label mode picker
  directly in PRIMARY_TRIGGER_SEL and findNonOrbModeSwitcherTarget.
- **Default macOS Right-Docked Window Bounds:** Added
  SafeTabSpawner.DEFAULT_RIGHT_WINDOW_BOUNDS ({left: 1128, top: 0, width:
  582}) so dedicated right-docked windows always apply chrome.windows.update
  with state normal after chrome.windows.create even when windowBounds is
  omitted.

## 2026-12-18 (Sprint PICKER-SEND-47)

- **Closed & Split Carbon High Pill Resolver (PickerClosedPillResolver):**
  Added zero-closure MAIN-world and ES6 collaborator PickerClosedPillResolver
  under wmc.common.chromex (registered in common/data/vendor_targets.json) to
  recognize 4 Carbon / Carbon paired with sibling thinking-level or segmented
  pills, open-menu aria-checked items, and per-slot/pathname cached verified
  tab picker state invalidated on quota alerts or model-family drift.
- **Exact Picker DOM Diagnostics (GeminiModalAndPickerRuntime &
  AlternatePickerAdapter):** Prepended PickerClosedPillResolver bootstraps and
  delegated closed/split verification plus structured failure diagnostics
  (pillText, pillMounted, menuFound, and activeSlot) at zero net line growth
  while preserving gem-menu conflict checks and 1:1 unit coverage.

## v1.13.47 - 2026-12-18 (Sprint CHELAX-BIN-ENV)

- **Isolated venv/bin/metaxy CLI Wrappers & Legacy Pruning:** Updated
  WorkspaceEnvInstaller, common/bin/install_workspace_env.py, and
  config/shell/metaclaw_env.sh to install all 11 Metaxy workspace CLI wrappers
  into {venv}/bin/metaxy (Scripts/metaxy on Windows), prune old MetaClaw-marked
  wrappers directly inside {venv}/bin without touching third-party binaries,
  verify clean isolation in checkEnv, and prepend {venv}/bin/metaxy ahead of
  {venv}/bin on PATH.
- **Unified chelax Dispatcher & Lockstep v1.13.47:** Routed chelax server,
  sprint, exec, prompt, and status (prepending diagnose to
  todo/bin/wmc_services.py while keeping bridge compatibility) and bumped
  common/project.json in atomic lockstep to v1.13.47.

## v1.13.48 - 2026-12-18 (Sprint TEST-PAR-LOGS-48)

- **Lockstep v1.13.48 Core Parity:** Bumped common/project.json in atomic
  lockstep to v1.13.48 alongside todo and gemx updates delivering 300,000 ms
  explicit TimeoutError bridge aborts, right-window override memory,
  transaction-grouped regex server log search, and the unified 5-to-10-worker
  per-class parallel test runner with Concise AI and Verbose modes.

## 2026-12-18 (Sprint COMMON-MAIL)

- **Shared Campaign-Agnostic Mail Subpackage (wmc.common.mail):** Added lazy
  PEP 549/562 PackageExports subpackage wmc.common.mail (registered lexically
  in wmc.common without eager imports) containing AccountConfig (multi-account
  IMAP settings with 0600 ~/.config/wmc/mail_credentials.json guards, env
  fallbacks, zero hardcoded emails, and zero SMTP fields), ImapClient
  (read-only IMAP search/fetch with uppercase X-GM-RAW/X-GM-THRID wire commands
  and append-only Drafts staging with atomic offline .eml fallback), MimeCodec
  (Gmail-safe HTML compiler with 2-level lists and pipe tables, unfolded
  998-col RFC 5322 MIME DTOs, and leak-safe reply threading), ThreadCleaner
  (RFC 822 parser, DSN/OOO detector, and inline-preserving quote stripper),
  AttachmentReader (stdlib DOCX/PPTX extraction, injectable PDF OCR, 16,384-byte
  inline vs. sidecar gate, and SHA-256 verified sidecars), and OpsecGuard
  (strictest-union outbound substring checks and inbound OTP/JWT/magic-link
  token redaction), backed by 6 single-SUT Test* suites and *.eml ignore rules.

## 2026-12-22 (Sprint PRESET-KV-GUARD)

- **AGENTS.md JSDoc Alignment (GeminiPageStateMonitor):** Replaced the residual
  MOM reference in GeminiPageStateMonitor.isHardStopRefusal with AGENTS.md
  wording and added a regression assertion in TestGeminiPageStateMonitor to
  prevent future whole-word MOM regressions.

## 2026-12-22 (Sprint CHELAX-DOM-HARV)

- **Expandable Thinking Accordion & Closed Pill Span Guards
  (PickerSubmenuHelper, PickerClosedPillResolver,
  GeminiModalAndPickerRuntime):** Recognized Gemini's expandable thinking_level
  accordion rows, prevented triggerGemMenuItem and expandThinkingSubmenu from
  re-clicking .label-container or sending Enter/Space once aria-expanded is
  true, and prioritized rendered .picker-primary-text and
  .picker-secondary-text.conversation-title spans over stale aria-label text to
  eliminate Turn-1 Neon/Carbon picker flicker.

## 2026-12-23 (Sprint CHELAX-WAKE-FIX)

- **Mobile Header Picker Discovery & Sidenav Un-Occlusion:** Extended
  GeminiMainWorldKernel, PickerClosedPillResolver, GeminiModalAndPickerRuntime,
  and AlternatePickerAdapter to resolve zero-rect hyphenated custom wrappers,
  exempt explicit bard-mode-switcher targets from header and container skips,
  scan lr26 mobile pill scopes, and collapse open Close sidebar drawers before
  reading closed pills or opening gem-menu.
- **Priority-Ranked UI Anomaly Snapshots:** Updated GeminiUiAnomalySerializer
  with classifyNodePriority so mode-picker, cdk-overlay, gem-menu, and
  ql-editor nodes sort ahead of repetitive sidebar navigation entries and
  30-node self-test snapshots retain picker state.

## 2026-12-24 (Sprint CHELAX-PACE-IPC)

- **1-in-Flight 4s IPC Breaker & Screencast-Off CDP (TabIpcBreaker,
  CdpTabKeepAwake):** Added TabIpcBreaker with per-tab 1-in-flight gating,
  4,000ms timeouts, hung-tab tick pausing, and automatic debugger detachment,
  and switched CdpTabKeepAwake Page.startScreencast to opt-in (off by default).
- **Human Pacing Dwell Clock & Runtime Wiring (HumanPaceClock,
  UploadSpinnerTimeoutHelper, GeminiComposerUploader, GeminiPageRuntime):**
  Added jittered 1.2-2.6s HumanPaceClock with a zero-closure MAIN-world stage
  registered in common/data/vendor_targets.json, wired dwell delays into
  UploadSpinnerTimeoutHelper and GeminiComposerUploader, and integrated
  HumanPaceClock and TabIpcBreaker into GeminiPageRuntime.

## 2027-01-01 (Sprint SPRINT-STAGE4-RL)

- **Pre-Spawn Right-Docked Window Rate-Limit Gate (SafeTabSpawner):** Added
  _isAutonomousSpawn, _shouldEnforceRateLimit, and _finalizeCreatedTab in
  SafeTabSpawner so automated TAB_SPAWN_RATE_LIMITED sliding-window checks
  default on for target window, spawnMode right_docked_window, and autonomous
  launches strictly before chrome.windows.create (blocking 3rd burst launches
  unless non-autonomous humanOverride is true), covered by
  test_openGeminiTab_windowBurstGate in TestSafeTabSpawner.

## 2027-01-02 (Sprint MC-ROUTING-SEED)

- **Single-Entrypoint CLI Wrapper Targets (CliWrapperCatalog,
  WorkspaceEnvInstaller):** Promoted maudio to audio/bin/audio.py and hcip to
  hcip/bin/hcip.py alongside mmail on mail/bin/dispatch_rfqs.py in
  CliWrapperCatalog.PRIMARY_TARGETS, and synchronized
  WorkspaceEnvInstaller.PRIMARY_TARGETS with pre-cutover fallback isolation so
  bare invocations and flag calls dispatch directly while preserving
  SUBCOMMAND_TARGETS routes.
