# WORK-ITEM: INGEST-RECEIPTS -- Quarantine-Overlay & Non-File Mutation Receipts

- id: INGEST-RECEIPTS
- kind: feature
- status: ready
- touch_projects: chatx, tasks
- after: none
- hold_until: none
- urgency: 4
- impact: 4
- effort: S
- est_files: 8
- homomorphism: low
- ambiguity: low
- modality: direct_patch_2repo
- modality_rationale: Clean 2-repo contract split (4 southbound Python bridge/hodo files in tasks + chatx/server, then 4 northbound HUD/drawer JS files in chatx with 1:1 unit tests; zero multi-batch browser sprint required)

## 1. Problem Statement & Observed Operator Ambiguity

When a multi-file Mode B capture hits pre-flight syntax or schema quarantine
(for example, six clean FILE and PATCH edits paired with one invalid MEM
category staged under tasks/data/.quarantine/gemx_{id}/files/) and the
follow-up self-heal turn emits only the corrected delta block:

1. Clicking Apply via hodo on the self-heal turn renders a green HUD badge
   reading Applied (0 changes) even when write and index timings run for
   several seconds.
2. Non-file Mode B mutations (MEM, TODO, REM, ADD, SPRINT_UPDATE, RFQ) and
   files promoted from a quarantine overlay directory are not itemized in the
   HUD status label, leaving the operator unable to tell whether the earlier
   quarantined FILE and PATCH edits actually promoted to disk or remained
   stranded in tasks/data/.quarantine/.
3. The bridge daemon log (tasks/data/logs/gemx-bridge.log and active ChatX
   bridge logs) records HTTP request envelopes without emitting per-file
   FILE, PATCH, APPEND, MEM, or quarantine-overlay promotion receipts, forcing
   manual git diff inspection to verify disk state after an interrupted flow.

## 2. Requested Improvements (chatx + tasks)

- **Explicit Multi-Channel Change Accounting in Bridge Responses:**
  - Extend the POST /ingest (and hodo apply) JSON response schema to return
    disjoint, non-ambiguous counts and path lists across four buckets:
    direct_files_written (FILE, PATCH, APPEND in current fence),
    quarantine_files_promoted (overlay files merged from
    tasks/data/.quarantine/{batch_id}/files/ including source batch_id),
    structured_records_applied (MEM, TODO, REM, ADD, SPRINT_UPDATE, RFQ counts
    plus target ledger path), and noop_identical_files (blocks whose post-apply
    SHA-256 matched pre-existing disk state).
  - Compute total_mutations as the sum of direct files, promoted quarantine
    files, and structured record upserts so Applied (0 changes) is reserved
    strictly for genuine zero-mutation no-ops.
- **Interactive Manual Apply Quarantine-Merge Guard in ChatX Mode B HUD:**
  - When tasks/data/.quarantine/ holds an unpromoted batch from an earlier turn
    in the same chat and the operator clicks Apply via hodo manually on a
    self-heal turn, detect the pending quarantine batch and either pass
    merge_quarantine=true with an explicit HUD confirmation label (Apply +
    Promote N Quarantined Files from {batch_id}) or display an unmistakable
    amber warning banner if pending quarantine files were NOT merged.
  - Render an expandable inline receipt drawer under the Applied badge listing
    every mutated relative path, channel tag (FILE, PATCH, OVERLAY, MEM, TODO),
    net line delta, and 8-hex post-write SHA-256 digest.
- **Per-Operation Audit Receipts in Bridge Daemon Logs:**
  - Emit structured single-line audit entries to the active bridge log on every
    ingest transaction:
  - INGEST_START with request_id, chat_id, turn, merge_quarantine flag, and
    source quarantine_id.
  - One INGEST_OP line per mutated artifact reporting op (FILE, PATCH,
    OVERLAY_PROMOTE, MEM_UPSERT, TODO_SYNC), rel_path, pre_sha, post_sha, and
    line_delta.
  - INGEST_COMMIT (or INGEST_QUARANTINE) summary line matching the exact
    counts returned to the ChatX HUD.

## 3. Acceptance Criteria

1. Reproducing a multi-file capture with one broken MEM block followed by a
   1-block MEM self-heal promotes all staged files plus the MEM record, and the
   ChatX HUD displays exact counts (for example: Applied 7 changes: 6 promoted
   from quarantine + 1 MEM) with expandable file paths.
2. Bridge logs contain verbatim INGEST_OP lines for every promoted FILE, PATCH,
   and MEM target.
3. Unit tests in tasks and chatx cover standalone apply, quarantine-overlay
   promotion, manual Apply via hodo with pending quarantine state, and true
   zero-delta no-op captures.
