# WORK-ITEM: GCAL-BENCH -- Direct Google Calendar Sync 3-Lane Live Benchmark

- id: GCAL-BENCH
- kind: feature
- status: blocked
- touch_projects: tasks
- after: HARNESS-BOOT
- hold_until: none
- urgency: 4
- impact: 4
- effort: S
- est_files: 6
- homomorphism: low
- ambiguity: low
- modality: benchmark_3lane
- modality_rationale: Deferred intentionally until HARNESS-BOOT completes so Phase 2 runs as a controlled 3-lane benchmark comparing agy CLI, LiteLLM local compute farm, and hybrid Architect+Farm execution

## 1. Benchmark Objective & Post-Split Inputs

Execute direct Google Calendar API v3 idempotent upsert and stale-event pruning
in tasks as a live 3-lane benchmark (Lane A: agy CLI; Lane B: LiteLLM local
compute farm on spark1+spark2 / compute; Lane C: 1-turn Gemini Architect +
local-farm worker) syncing scheduled DAG TaskItems alongside post-split HCIP
ticklers:

- hcip/data/tasks/curated_ticklers.json (4 founder-curated haysinnovation.ca
  items).
- hcip/data/tasks/FUTURE_TICKLERS.md (10 dated obligations, 4 overlapping IDs
  with curated_ticklers.json).

## 2. Mandatory Engineering Deliverables (tasks Only)

1. **TicklerLoader Deduplication Collaborator:** Extract
   tasks/lib/python/mxy/tasks/TicklerLoader.py (+ 1:1 TestTicklerLoader.py)
   loading and deduplicating curated_ticklers.json and FUTURE_TICKLERS.md by
   tickler_id without data loss.
2. **Decomposed Idempotent GcalSyncer:** Refactor GcalSyncer.sync_tasks
   (currently 119L) into <= 45L Option 1B methods supporting mode 0600
   ~/.config/mxy/ OAuth credential and token lookup (with backward-compatible
   fallback to ~/.config/hcip/), SHA-256
   extendedProperties.private.mxyPayloadHash diffing to skip unchanged HTTP
   PATCH calls, stale hcipManaged=true event pruning, dry-run planning, and
   mocked 1:1 offline unit tests in TestGcalSyncer.py.
3. **Heredoc-Safe CLI & Zero-Variable Make Target:** Add --gcal-dry-run to
   heredoc-safe tasks/bin/sync_todos.py (zero literal backslashes, backticks,
   or dollar signs) and add a zero-variable gcal-dry target to tasks/Makefile.

## 3. Benchmark Scoring Metrics

- Compare active wall-clock seconds, verifier/test repair iterations to green
  run_tests.py tasks, 5-hour and weekly quota burn, and LiteLLM / qs calibrated
  cost across Lanes A, B, and C.
