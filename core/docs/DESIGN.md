# common: Categorized MetaClaw Sub-Packages & Pinned MV3 Vendor-Sync

common provides reusable, domain-agnostic Python (mxy.core.workspace,
mxy.core.archive, mxy.core.ledger, mxy.core.log, mxy.core.mail,
mxy.core.pdf, mxy.core.platform, mxy.core.sandbox, mxy.core.web) and
JavaScript (mxy.core.chromex, mxy.core.markdown, mxy.core.prompts,
mxy.core.sprint) mechanisms across MetaClaw sibling projects while
preserving blast-radius safety during parallel human-agent and multi-agent
runs.

## Core Design Principles

1. **Chrome MV3 Root Containment With Cross-OS Vendor-Sync**: Chrome Load
   unpacked forbids ES6 imports from traversing above an extension's
   manifest.json directory. VendorSyncEngine (core/bin/sync_vendor.py
   --apply --prune) performs pure-Python UTF-8/LF copies of canonical
   core/lib/javascript/mxy/core/{subpkg}/{Class}.js modules into each
   target extension's lib/javascript/mxy/core/{subpkg}/ tree with a 2-line
   LF-normalized SHA-256 provenance header, generates WorkspaceRootPolicy.js
   from core/data/workspace_root_policy.json, prunes obsolete vendored
   files, stamps sync_vendor file attributions, and skips absent optional
   targets (such as metalearn) cleanly with SKIP-OPT reporting.
2. **Blast-Radius Pinning**: Passing --target {proj} syncs a common update
   to one extension first while leaving sibling extensions on their last
   verified SHA-256 pin; --check --allow-pinned catches manual downstream
   tampering while strict checks enforce exact upstream HEAD parity and zero
   stale vendored modules.
3. **Staged MAIN-World DOM Bootstrap, Tab Mutex, & Pure Reducers**:
   GeminiPageRuntime composes four zero-closure stages
   (GeminiMainWorldKernel, GeminiModalAndPickerRuntime,
   GeminiComposerUploader, and GeminiStreamAndStopRuntime) plus picker
   adapters, KvPossessionLedger, CdpTabKeepAwake, and SafeTabSpawner on
   window.__WMC_GEMINI_RUNTIME__ without violating MV3 .toString() closure
   rules. TabOwnerMutex provides lease-based chrome.storage.local tab
   ownership arbitration (acquire, heartbeat, release, stale lease detection,
   and forceTakeover) across MV3 extensions. SprintManifestValidator,
   SprintPlanReducer, and SprintUpdateNormalizer centralize deterministic
   SPRINT and SPRINT_UPDATE state transitions.
4. **Workspace Governance, Offline Tokenizing, & Style Codemods**:
   BaseWorkspacePaths, AtomicFileWriter, WorkspaceStagingCleaner,
   PromptLoader, ProjectPromptRegistry, and ProjectVersionManager provide
   zero-CWD path containment, symlink-free data/.trash/ rotation, recursive
   prompt hydration, 25 KB / 8 KB AGENTS.md hygiene checks, and lockstep
   SemVer release preflights. GeminiTokenCounter counts tokens via pure-Rust
   tokenizers without importing PyTorch, PackageExports binds PEP 549/562
   lazy class exports, and core/bin/codemod_style.py automates module-only
   import and Option 1B identifier migrations.
5. **Content-Addressable Read-Only Archival (mxy.core.archive)**:
   CasArchiveStore, CasContentSniffer, and CasProvenanceEntry deduplicate
   immutable media and document blobs under
   EXTERNAL_DRIVE_PATH/cas_archive/{sha3}/{sha}{ext} with mode 0444,
   magic-byte and UTF-8 extension sniffing (disambiguating Graphviz .dot vs
   OLE2 .doc and Takeout 16-hex suffixes), append-only .{sha}{ext}.jsonl
   provenance sidecars, and relative POSIX symlinks routed through a single
   project gateway symlink.
6. **Pure-Python PDF Layout & Form Engine (mxy.core.pdf)**:
   PdfFontMetrics, PdfPngSignatureCodec, PdfStreamPainter, PdfPageBuilder,
   PdfDocumentReader, PdfFormFiller, and core/bin/fill_pdf.py inspect
   stepped underlines and ballot boxes, matte uneven camera-paper PNG
   signatures into RGB + SMask XObjects, pack variable-width Helvetica text
   slots, and append compliance schedule pages without external C libraries.
7. **Multi-Role Borg Web & Cloud Run Portals (mxy.core.web)**:
   RolePolicyEngine, OidcAndMagicLinkAuth, BlobStoreAdapter, BorgWebServer,
   PortalBundlePublisher, and CloudRunPortalDeployer provide union RBAC with
   zero-leakage catalog filtering, Google OIDC + HMAC magic-link + read-only
   preview + HS256 session tokens, local/GCS Range streaming, /healthz,
   /statusz, /artifactz, and /actionz endpoints, and zero-rebuild gcloud
   storage rsync publishing.
8. **Cross-OS Process Sandbox Backends (mxy.core.sandbox)**:
   Policy and Result define immutable, JSON-serializable execution contracts
   (read/write roots, network toggle, timeout, environment sanitization, and
   combined stdout/stderr capture), while Interface.forCurrentOs() selects
   MacOs (Seatbelt SBPL profile escaping and sandbox-exec), Linux
   (Bubblewrap bwrap isolation with explicit fallback), or Windows (Win32
   Job Object assignment and taskkill process-tree termination).
9. **Cross-OS Platform Adapters & Service Renderers (mxy.core.platform)**:
   OsAdapter detects macOS, Linux, and Windows user config/cache/home
   locations; PathNormalizer normalizes drive letters, UNC roots, POSIX
   separators, and root-containment checks; AtomicUtf8Io performs atomic
   UTF-8/LF writes, JSON persistence, and line appends; DesktopLauncher
   mediates clipboard, URL/path opening, and editor launches; and
   ServiceUnitRenderer renders launchd plists, systemd units, and Windows
   startup batch or Task Scheduler XML descriptors.
10. **Shared Event Ledger & Generic Dwell Primitives (mxy.core.ledger)**:
    CasBlobStore stores SHA-256 content-addressed byte, text, and file blobs;
    ByteWatermark persists file fingerprints, rotation detection, and byte
    offsets for incremental tailing; LedgerRecord validates and serializes
    deterministic event_id JSONL records; EventLedger manages daily
    partitioned JSONL logs with gzip compression and iteration; and
    DwellSynthesizer provides a domain-agnostic bounded dwell state machine
    with deduplication, per-host monotonic interval clamping, rollup
    summaries, and LedgerRecord conversion.

## Tracked vs. Gitignored Artifacts

- **Tracked Source, Tests, & Declarative Policy**: core/Makefile,
  core/project.json, core/package.json, core/.gitignore,
  core/bin/*.py, core/lib/{python,javascript}/mxy/common/**,
  core/tests/{python,javascript}/mxy/common/**, core/docs/*.md,
  core/data/vendor_targets.json, and
  core/data/workspace_root_policy.json.
- **Gitignored Transients, Secrets, & Bundles**: __pycache__/, node_modules/,
  editor swap/backup files (*~, *.bak, *.tmp, .#*), partial and quarantine
  shards, core/data/.trash/, local credentials and secret keys, and
  regenerable core_bundle.txt, core_bundle_all.txt, and core_data.txt
  upload packs enforced by core/.gitignore and GitignoreHygieneVerifier.
