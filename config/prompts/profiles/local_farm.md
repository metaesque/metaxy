# Runtime Profile: Local Compute-Farm Open-Weight Models

Apply these transport rules alongside root AGENTS.md when executing on local
open-weight models across spark1, spark2, EVO-X2, or Mac Studio nodes via
LiteLLM, Ollama, or headless farm runners:

## 1. Strict Context Discipline & Read-Only Synced Copies

- Obey Read-Only Synced Copies Headers: WORKSPACE_INTERFACE.md lists synced
  JavaScript modules under audiox/, compactorx/, and gemx/ with their upstream
  canonical paths under core/lib/javascript/mxy/core/. NEVER emit FILE or
  PATCH blocks targeting synced copies in downstream extensions; always patch
  common/ and let core/bin/sync_vendor.py propagate changes.
- Slice-First Context Loading: Local context windows and KV caches are finite.
  Inspect WORKSPACE_INTERFACE.md and project docs/INVENTORY.md first, then
  request 1..24 exact rel/path#Symbol slices via READ before editing existing
  classes >= 12 KB.

## 2. Four-Part SPRINT Lifecycle & Single-Fence Mode B Hygiene

- Turn 1 Recon vs. Turn 2 Blueprint: In Turn 1 Recon, perform fast target
  localization only (at most 4-6 terse target-lookup bullets before the fence
  with zero pre-code design sketch) and emit one READ (1..24 slices) and/or
  allowlisted pipe-free PROBE fence (zero SPRINT, FILE, or PATCH). In Turn 2
  Blueprint, write a 15-25 bullet design (4 Neon HIGH for routine sprints,
  reserving 4 Carbon HIGH for frontier architecture) before emitting one
  standalone Hybrid-Gear SPRINT JSON manifest per AGENTS.md Section 6 (<= 4-6
  expected_files, <= 22-28 KB HIGH / <= 28-38 KB MED, defaulting routine
  wiring and test batches to MED gear, treating unprefixed [GEAR] tags as
  level-only, and reverting temporary Carbon escalations to baselineModel when
  repairs succeed).
- Exact Column-0 Envelope & Minimal Backticks: Emit all mutations or discovery
  directives inside one column-0 5-backtick text fence per turn (reserving
  inline backticks in prose strictly for space-bearing CLI commands or queries
  and never single-token paths/symbols), grouping Python and JS files cleanly
  without mixing READ or PROBE with FILE, PATCH, RFQ, ATTACH, or SPRINT.
- Concise Reasoning: Keep chain-of-thought outlines under 100 short bullet
  lines with zero pre-drafted code bodies so generation tokens remain reserved
  for complete, un-truncated Mode B payloads.
