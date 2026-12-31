# WORK-ITEM: BRIDGE-EXEC-LOG -- Quiet Bridge Peek Logs & Fast EXEC Staging

- id: BRIDGE-EXEC-LOG
- kind: bug
- status: ready
- touch_projects: tasks, chatx
- after: none
- hold_until: none
- urgency: 4
- impact: 4
- effort: XS
- est_files: 6
- homomorphism: low
- ambiguity: low
- modality: direct_patch
- modality_rationale: Localized 4-module fix + 1:1 tests across tasks and chatx eliminating 1.5s log spam and composer_queue.json bloat

## 1. Root Causes Diagnosed (2026-12-30 Turns 26-28)

1. **Log Rename & Idle /composer-queue Peek Banner Flood:** Active launchd
   bridge output moved from legacy gemx-bridge.log (frozen 2026-12-26) to
   tasks/data/logs/chatx-bridge.log. BackgroundComposerRelay polls POST
   /composer-queue (action=peek) every 1.5s, emitting ~40 START/DONE banner
   pairs per minute that drown out real a..Z| probe, ingest, and test output.
2. **1.97 MB composer_queue.json Bloat & Stale tab_id Match on mxy exec --run:**
   Delivered composer items retain full inline file_specs.content strings inside
   tasks/data/.composer_queue/composer_queue.json (1.97 MB), slowing every peek
   and claim read/write, while BridgeComposerQueueService._match_open_tab_for_item
   returns (False, None) when want_tab is stale instead of falling back to
   want_scope.
3. **Duplicate Header Block in chatx BridgeHandler.py:** BridgeHandler.py sits
   at 747/750L with duplicated module docstrings and import blocks at lines 1-38.

## 2. Deliverables & Verification Gates

1. **Silent Idle Peeks (tasks):** Suppress BridgeRequestLogFormatter START/DONE
   banners when POST /composer-queue or POST /exec-queue has action=peek (or
   empty claim) while keeping enqueue, claim-hit, receipt, run, and probe
   logging intact.
2. **Slim Terminal Composer Queue & Scope Fallback (tasks):** Strip bulky
   file_specs[*].content bodies once an item transitions to DELIVERED, FAILED,
   or CANCELED (retaining metadata and sha256_12), fall back from unmatched
   tab_id to chat_scope in _match_open_tab_for_item, and print staged item_id
   plus target scope in tasks/bin/chatx_exec.py.
3. **BridgeHandler Header Deduplication (chatx):** Remove the duplicated top
   docstring/import lines in chatx/lib/python/mxy/chatx/server/BridgeHandler.py
   and verify 1:1 Python unit tests pass in tasks and chatx.
