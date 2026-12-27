[HIGH]

# Project Architecture, Gitignore, & Autonomy Sweep (4th-Slot Audit)

Perform a structured architectural, repository-hygiene, and test-performance
sweep of the target project using its docs/INTERFACE.md, docs/INVENTORY.md,
project.json, .gitignore, and source modules. Anchor all findings to verified
files and line counts.

## 1. Module Cohesion, Zero-Shim, & Granularity Audit

- **Oversized Classes and Methods:** Identify modules approaching or exceeding
  local class or method line ceilings and extract focused <= 350-line
  collaborators before files enter the >= 680-line danger zone.
- **Leaf Zero-Shim and Naming Hygiene:** On leaf projects with no external
  Python importers, rewire internal callers directly and purge retired 7-line
  top-level compatibility shims and leftover .bak files. Verify OrwStyleVerifier
  and single_sut_tests compliance plus TextTable and Output path receipts.
- **Path and Identifier Single-Source-of-Truth:** Audit lib/, bin/, and tests/
  for hardcoded storage path literals, stream slugs, or repeated config
  constants. Centralize canonical paths and identifiers in one Paths or Spec
  module (enforced by style-audit AST checks) so future renames require a
  single-constant cutover plus an atomic on-disk PathMigrator.
- **Cross-Sibling OO Base-Class Extraction:** Inspect sibling stream, store,
  CLI, and adapter packages for duplicated boilerplate (watermarks, daily
  ledger I/O, host or account scoping, TextTable rendering, and shared CLI
  flags). Extract shared abstract base classes into the enclosing parent
  package whenever two or more siblings repeat identical lifecycle code.

## 2. Bidirectional .gitignore & Repository Tracking Audit

- **Tracked Files That Should Be Ignored:** Inspect git ls-files across the
  project to flag runtime caches, personal data, local secrets or config
  overrides, regenerable build/corpus outputs, or backup artifacts that should
  be untracked and covered by .gitignore.
- **Untracked or Over-Ignored Files That Belong in Git:** Inspect git status
  --ignored -s to identify declarative docs/bundles/*.json manifests, reduced
  test fixture prototypes, project.json metadata, or governance docs that are
  untracked or masked by overly broad ignore rules and should be tracked.

## 3. Non-Privileged Test Seams & Hard Anti-Lobotomy Guard

- **Eliminate Avoidable Security-Gate Pauses in Tests:** Scan production and
  test modules against BridgeSecurityGateInspector high-risk triggers
  (shutil.rmtree, os.system, os.exec*, subprocess with shell=True or privileged
  binaries such as sudo, rm, launchctl, diskutil, or bash/sh, and JS execSync
  or recursive rmSync). Refactor unit tests to use tempfile.TemporaryDirectory
  and dependency-injected command, clock, network, and filesystem seams so
  offline Seatbelt suites run autonomously without human confirmation pauses.
- **Preserve Legitimate Operations and Never Delete Tests:** When production
  code genuinely requires a privileged host command, retain it cleanly behind
  an injectable runner seam and document live verification in manual_actions.
  Never satisfy autonomy or speed goals by deleting unit tests, dropping edge
  cases, or weakening assertions; post-sweep public-method test coverage must
  remain at least equal to the pre-sweep baseline.

## 4. Per-Class Parallel Readiness & Top-10 Slow-Test Optimization

- **Hotspot Profiling:** Profile per-class and per-method test timings in Recon
  Turn 1 and refactor the slowest 5 to 10 test classes using shared read-only
  setUpClass fixtures, bounded simulation iterations, and zero real sleeps so
  every class runs deterministically in parallel worker pools.
