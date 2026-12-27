# common Agent Directives

Agents modifying common MUST enforce these project-specific invariants:

- **Functional Sub-Package Taxonomy**: Organize domain-agnostic primitives
  into cohesive sub-packages under mxy.core across Python
  (mxy.core.workspace, mxy.core.archive, mxy.core.ledger,
  mxy.core.log, mxy.core.mail, mxy.core.pdf, mxy.core.platform,
  mxy.core.sandbox, mxy.core.token, and mxy.core.web) and JavaScript
  (mxy.core.chromex, mxy.core.markdown, mxy.core.prompts, and
  mxy.core.sprint) with PackageExports in leaf Python __init__.py files
  only.
- **Option 1B Style & Module-Qualified Imports**: Enforce PascalCase classes
  and camelCase methods/functions with TitleCase acronyms (PdfFormFiller,
  OidcAndMagicLinkAuth, computeFileSha256, createHttpServer) verified via
  core/project.json and OrwStyleVerifier. Use relative imports for
  same-subpackage siblings, import enclosing subpackages for cross-package
  collaborators, and retain 2-line snake_case aliases for downstream callers.
- **Share Mechanisms, Never Domain Policies**: Only settled, domain-agnostic
  mechanisms belong in common (including generic DwellSynthesizer,
  EventLedger, CasBlobStore, ByteWatermark, MultiModelTokenCounter, cross-OS
  sandbox backends, and platform adapters). Keep compactorx sentinel rules,
  audiox Turn1Pad/PackEof/timestamp stitching policies, and campaign-specific
  RFQ or civic rules strictly inside their owning sibling projects.
- **Cross-OS Sandbox & Platform Seam Discipline**: Route OS detection, path
  normalization, atomic UTF-8/LF file IO, clipboard/editor launching, and
  launchd/systemd/Windows service rendering through mxy.core.platform, and
  route read-only or bounded subprocess execution through
  mxy.core.sandbox.Interface.forCurrentOs() (MacOs Seatbelt, Linux
  Bubblewrap/fallback, Windows Job/taskkill) with explicit seam injection so
  all unit suites stay deterministic across macOS, Linux, and Windows.
- **MV3 MAIN-World Serialization & Tab Mutex Discipline**: Functions passed
  into chrome.scripting.executeScript serialize via
  Function.prototype.toString() and CANNOT close over ES6 module imports.
  Mount zero-closure helpers onto window.__WMC_GEMINI_RUNTIME__ via
  GeminiPageRuntime stages, have ensureThinkingLevelOnlyStrictIdle await
  waitUntilGeminiIdle before reporting EDITOR_BUSY, and coordinate exclusive
  extension tab ownership leases via TabOwnerMutex.
- **Upstream Source of Truth & Cross-OS Sync Discipline**: Downstream
  projects treat common/ and synced lib/javascript/mxy/core/ trees as
  read-only. Modify common/ in a dedicated pass, run unit suites, and
  propagate via pure-Python UTF-8/LF core/bin/sync_vendor.py --apply
  --prune. Optional targets in core/data/vendor_targets.json (such as
  metalearn) skip cleanly when absent on disk.
- **One-Class-Per-File, Zero-CWD, & Gitignore Hygiene**: Keep one class per
  file (< 750L, methods <= 90L) with 1:1 TestClass suites under
  core/tests/ using Path(tmp).resolve() TemporaryDirectory roots, anchor
  paths via BaseWorkspacePaths without Path.cwd(), wrap core/docs/ at 80
  columns with zero backticks, and keep transient shards, data/.trash/,
  secrets, and regenerable core_bundle*.txt artifacts gitignored.
