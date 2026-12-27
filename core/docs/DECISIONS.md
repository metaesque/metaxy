# common Architectural Decisions

This ledger records settled architectural choices and rejected alternatives
for the shared wmc.common library.

## D-COM-01: Domain-Agnostic Sub-Packages & PEP 549/562 PackageExports

- **Decision**: Partition wmc.common into bounded 5-to-10-file Python
  sub-packages (workspace, archive, pdf, web) and JavaScript sub-packages
  (chromex, markdown, sprint), binding leaf Python __init__.py files via
  PackageExports (PEP 549 ExportModule + PEP 562 lazy __getattr__) while
  keeping wmc/ and lib/python/ free of __init__.py files.
- **Evaluated & Rejected Options**:
  - **Flat wmc.common Directory**: Rejected once shared primitives exceeded a
    dozen classes because flat directories obscure domain boundaries and
    inflate import blast radius.
  - **Eager Subpackage Imports in __init__.py**: Rejected because importing
    one lightweight helper (such as BaseWorkspacePaths) would eagerly load
    pypdf, HTTP server, and tokenizer dependencies and suffered from
    submodule shadowing whenever callers imported wmc.common.web.Class
    before wmc.common.web.

## D-COM-02: SHA-256 Pinned Vendor-Sync for Chrome MV3 Extensions

- **Decision**: Copy shared ES6 modules from common/lib/javascript/wmc/common
  into downstream MV3 extensions via VendorSyncEngine with 2-line SHA-256
  provenance headers, per-project --target pinning, and --prune cleanup.
- **Evaluated & Rejected Options**:
  - **Relative Parent Imports Above manifest.json**: Rejected because Chrome
    Load unpacked blocks ES6 module loads escaping the extension root.
  - **Filesystem Symlinks Inside Extension Trees**: Rejected because git
    status, packagers, and cross-tab hot-edits silently mutate every
    extension simultaneously with zero per-extension rollback pin.

## D-COM-03: Four-Stage Zero-Closure MAIN-World Runtime

- **Decision**: Decompose GeminiPageRuntime into four self-contained stages
  (GeminiMainWorldKernel, GeminiModalAndPickerRuntime,
  GeminiComposerUploader, GeminiStreamAndStopRuntime) mounted on
  window.__WMC_GEMINI_RUNTIME__ with CustomEvent hidden-tab sleep routing
  and CDP focus/upload escalation in CdpTabKeepAwake.
- **Evaluated & Rejected Options**:
  - **Single Monolithic Page Bootstrap**: Rejected because a single > 1,500L
    bootstrap violated Deep-Module class ceilings and risked LLM truncation.
  - **ES6 Module Closures Inside executeScript Functions**: Rejected because
    chrome.scripting.executeScript serializes functions via .toString(),
    causing ReferenceError crashes on any outer module binding in MAIN world.
  - **Overwriting window.setTimeout Globally**: Rejected because hijacking
    page globals breaks Angular change detection and triggers WAF anomalies.

## D-COM-04: Pure-Rust Offline Token Counting Without PyTorch

- **Decision**: Count Gemini and Gemma-4 tokens in GeminiTokenCounter using
  the standalone Rust tokenizers.Tokenizer wheel (staged into
  todo/data/.tokenizers/) with deterministic UTF-8 byte-divisor and stdlib
  REST countTokens fallbacks.
- **Evaluated & Rejected Options**:
  - **Importing transformers.AutoTokenizer / PyTorch**: Rejected because
    importing torch adds > 800 ms cold-start latency and hundreds of MB of
    RAM overhead to lightweight bridge and CLI processes.

## D-COM-05: Read-Only 0444 Content-Addressable Archival With Gateway Links

- **Decision**: Store immutable Takeout and corpus blobs once in
  CasArchiveStore at mode 0444 with CasContentSniffer magic-byte + UTF-8
  extension detection, append-only .jsonl provenance sidecars, and relative
  symlinks routed through a single project link_gateway symlink.
- **Evaluated & Rejected Options**:
  - **Trusting Raw Google Takeout File Extensions**: Rejected because Takeout
    exports Graphviz .dot files with .doc suffixes and appends -16hex turn
    tokens that break downstream MIME and parser routing.
  - **Absolute Symlinks Direct to External SSD Mounts**: Rejected because
    renaming or relocating EXTERNAL_DRIVE_PATH would break thousands of leaf
    symlinks instead of updating one gateway symlink.

## D-COM-06: Pure-Python PDF Overlay Engine & Borg Multi-Role Web Stack

- **Decision**: Standardize flat-PDF inspection, camera-signature alpha
  matting, and slotted Helvetica form overlays in wmc.common.pdf (using only
  pypdf and stdlib zlib/struct) and standardize civic/research portals on
  wmc.common.web (RolePolicyEngine, OidcAndMagicLinkAuth, BlobStoreAdapter,
  BorgWebServer, PortalBundlePublisher, CloudRunPortalDeployer).
- **Evaluated & Rejected Options**:
  - **Heavy Native PDF/Image Libraries (Pillow, ReportLab, Cairo)**: Rejected
    to keep Seatbelt test runs and slim Cloud Run containers zero-C-build
    and fast to provision.
  - **Rebuilding Docker Images on Content Updates**: Rejected in favor of
    PortalBundlePublisher staging catalog/artifacts.json to GCS via
    checksums-only gcloud storage rsync so artifact refreshes deploy in
    seconds within Cloud Run Always-Free tier limits.

## D-COM-07: Option 1B Orwellian Naming, Compatibility Aliases, & Gitignore

- **Decision**: Enable style.module_imports and style.option_1b in
  common/project.json (v1.13.27), enforcing camelCase methods with TitleCase
  acronyms, relative sibling imports, module-qualified cross-subpackage
  imports, class-level snake_case aliases for unmigrated sibling callers,
  and explicit common/.gitignore rules verified by GitignoreHygieneVerifier.
- **Evaluated & Rejected Options**:
  - **Abrupt Removal of Legacy snake_case Method Names**: Rejected because
    sibling projects migrate to Option 1B in independent sprints; 2-line
    class aliases preserve 100% backward compatibility at near-zero line
    cost.
  - **Relying Solely on Workspace Root .gitignore**: Rejected because
    per-project common/.gitignore ownership prevents editor backups (*~),
    data/.trash/ rotations, secrets, and common_bundle*.txt files from
    leaking into commits when operating inside common/.
