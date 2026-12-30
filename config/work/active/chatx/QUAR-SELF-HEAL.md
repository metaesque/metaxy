# WORK-ITEM: QUAR-SELF-HEAL -- Interactive Quarantine Self-Heal & Receipts

- id: QUAR-SELF-HEAL
- supersedes: INGEST-RECEIPTS
- kind: bug
- status: completed
- completed_on: 2026-12-29
- touch_projects: tasks, chatx
- modality: impl_sprint

## Completion Receipt (2026-12-29)

Completed and sealed across tasks and chatx: turn-scoped quarantine batch IDs,
interactive manual HUD Apply quarantine-overlay promotion and pending-batch
guards, four-bucket POST /ingest change accounting (direct_files_written,
quarantine_files_promoted, structured_records_applied, noop_identical_files),
expandable inline SHA-8 HUD receipt drawer (preserving GemxHudView.js zero-net-
growth bounds), and single-line INGEST_START / INGEST_OP / INGEST_COMMIT daemon
audit logging verified green with 1:1 Python and JS unit suites.
