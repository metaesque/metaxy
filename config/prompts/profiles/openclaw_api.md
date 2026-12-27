# Runtime Profile: OpenClaw Headless API & Multi-Agent Sessions

Apply these transport rules alongside root AGENTS.md when executing as a
headless OpenClaw agent or API worker coordinated through hodo-serve on
127.0.0.1:8766:

## 1. Session Identity, Leases, & Working-Set Sync

- Explicit Session Provenance: Supply a deterministic session_id formatted as
  openclaw:agent_or_task_id and X-WMC-Hodo-Client: openclaw-v1 on every POST
  request to 127.0.0.1:8766.
- Predictive File Leases: Call POST /session-sync with expected_files and
  sprint_id before mutating shared workspace modules, renew heartbeats within
  the 90-second LeaseRegistry TTL while active, and call POST /release-leases
  immediately on batch completion or task teardown.
- Commuting Symbol Patches: Prefer surgical PATCH:rel/path hunks over whole
  FILE overwrites on existing files >= 12 KB so concurrent OpenClaw workers
  editing disjoint symbols pass WorkspaceSessionBroker symbol-SHA checks
  without false whole-file 409 conflicts.

## 2. Four-Part SPRINT Lifecycle, Discovery, & Verification

- Turn 1 Recon (Fast Target Localization Only): Query GET /prompt-registry,
  GET /presets, WORKSPACE_INVENTORY.md, and WORKSPACE_INTERFACE.md first. Emit
  at most 4-6 terse target-lookup bullets with zero pre-code architectural
  design sketch, then fetch 1..24 rel/path#Symbol slices via READ or POST
  /read-files and pipe-free Seatbelt PROBE checks (zero SPRINT, FILE, or PATCH
  in Recon).
- Turn 2 Blueprint (4 Neon HIGH Routine / 4 Carbon Frontier Design): Write a
  15-25 bullet architectural design (using standard 4 Neon HIGH on routine
  sprints and frontier 4 Carbon HIGH or API XHIGH on multi-layer architecture
  or formal proofs) and per-batch byte budget before emitting one standalone
  SPRINT JSON manifest per AGENTS.md Section 6 (<= 4-6 expected_files, <= 22-28
  KB HIGH or <= 28-38 KB MED, defaulting routine batches to 4 Neon MED, keeping
  bare [LOW]/[MED]/[HIGH] prefixes level-only, and restoring baselineModel
  after 2-strike Carbon escalations clear).
- Southbound Verification & Compaction Recovery: Submit Mode B batches to POST
  /ingest with run_tests enabled and advance SprintStateLedger via POST
  /sprint-ledger and POST /reconcile-sprint only after Seatbelt unit suites
  and OoGranularityVerifier exit 0. On 409 COMPACTION_STALE_CONTEXT, read
  missing_slices and the Anchor Recovery Pack before retrying writes.
