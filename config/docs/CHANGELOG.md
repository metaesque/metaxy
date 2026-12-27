# config Changelog

## 2026-12-23 (Sprint BACKLOG-DRY)

- **Section 0 Rule 4 Completed Backlog Archive & Ledger Sync:** Archived 27
  verified completed Section 3 sprint specifications verbatim into
  config/archive/sprints_completed_full_2026_12b.md, recorded chronological
  2-to-4-line summaries for 19 Dec 22-23 completed sprints in
  config/SPRINTS_COMPLETED.md, and pruned only those verified-archived H3
  blocks from config/SPRINTS_BACKLOG.md without summarizing or altering
  remaining pending, recurring, or superseded specifications.

## v1.13.30 - 2026-12-14

- **Canonical docs/CHANGELOG.md Governance:** Aligned sprint_plan.md Turn-1
  Recon, Turn-2 Blueprint, and Turn-3..N batch upkeep directives strictly to
  {project}/docs/CHANGELOG.md, retiring root {project}/CHANGELOG.md fallback
  references across sprint prompt guidance.
- **Three-Way Daemon and MV3 Reload Policy:** Codified the 3-way Stage-4
  manual_actions rule in sprint_plan.md: zero manual actions for watched Python
  library edits hot-reloaded by launchd --watch-code after --self-check,
  wmc_services.py restart gemx (or install gemx on plist edits) when launchd
  plist limits or bin CLI flags change (banning foreground make hodo-serve),
  and plain-English chrome://extensions circular Reload steps when MV3 JS
  modules change.
