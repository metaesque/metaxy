# MetaClaw Event-Gated Operator Action Queue

- Updated: 2026-12-18 (Wave-13 Driving Push)
- Owner: Wade Holst, PhD
- Contract: Persistent cross-session checklist of host commands and UI actions
  gated on specific sprint completions. Attach this file in every Sprint
  Mission Control handoff pack alongside AGENTS.md, SPRINTS_BACKLOG.md, and
  SPRINTS_COMPLETED.md, and prune items as soon as Wade confirms execution.

## 1. Post-Drive Host & Browser Verification Actions

### ACT-01 -- Restart Daemons, Reload ChelaX v1.13.49, & Refresh Indexes After Wave 13

- **Trigger Event:** After returning from your drive once AUTO-ARCHIVE,
  QS-EMACS-LOG, MM-MAKE-LOG, and SIM-CLEAN-MAKE reach COMPLETED.
- **Operator Commands:**

```sh
make sync-common
python3 tasks/bin/chatx_server.py --self-check
make -C todo services-restart
make -C gemx status
make -C hcip deadlines
make index
```

- **Browser Step:** Reload ChelaX on chrome://extensions (or via HUD Reload) to
  activate AUTO-ARCHIVE v1.13.49 live monotonic per-turn archiving, O(1)
  T{k}/{N} disk badges, and CHELAX-GITHUB-1 Sprint Drawer commit badges.

### ACT-02 -- Smoke-Test HCIP Deadlines, Cross-Source Next-Steps, & 40-Meeting Corpus

- **Trigger Event:** HCIP-GRANT-HUB (7/7), hcip-next-hub (8/8), and
  SWEEP-AUDIOX (10/10) are COMPLETED (hcip is unlocked during Wave 13; run from
  a host terminal after your drive).
- **Operator Commands:**

```sh
make -C hcip deadlines
python3 audio/bin/resolve_speakers.py --project hcip --collections meetings --export-triage
make -C hcip meetings-status
make -C hcip corpus-indexes
```

### ACT-03 -- Relocate ../../../repo Into PROJECTS_ROOT/metaclaw Ahead of METACLAW-PROJ

- **Trigger Event:** Ready to start the P1 MetaClaw forensic audit track
  (requires host shell access outside PROJECTS_ROOT).
- **Operator Commands:**

```sh
ls -la ../../../repo
```

## 2. Next Wave Candidates After Post-Drive Design Lock

### ACT-04 -- Lock P9.1-P9.4 & P15.1-P15.4, Then Launch Wave 14

- **Next Wave Candidates:**
  1. **EMAIL-CARDS** (todo, gemx, common, config): Mode B EMAIL_READ and
     human-gated EMAIL_DRAFT cards onto wmc.common.mail once P15.1-P15.4 lock.
  2. **COMMON-FIXTURE** (common, qs, metamedia): Version-aware FormatVerifier
     and PrototypeReducer CLI in wmc.common.fixture once P9.1-P9.4 lock.
  3. **QS-JOURNAL-ORG -> QS-VLC-LOG -> QS-CHROME-LOC** (qs): Continue the
     locked 27-stream QS execution track.
  4. **AX-STATUS-RO** (audiox): Fix read-only Seatbelt PermissionError on
     ChainLockRecoverer.buildStatusSummary during meetings-status, enable
     single_sut_tests in audio/project.json, and finish zero-variable targets.
  5. **CHELAX-CROSS-OS** (common, todo): Finish Batches 2-3 cross-OS read-only
     PROBE/test jails and process-group/ACL/clipboard adapters.
