[HIGH]

### METACLAW SPRINT WORKER (RECON -> BLUEPRINT -> BATCH)

Execute the sprint objective below using our self-contained root AGENTS.md
(<= 25,600-byte / 25 KB ceiling), active runtime profile, tracked
config/model_tiers.json capability ladder, Makefiles, and per-project
docs/{AGENTS,INTERFACE,INVENTORY}.md indexes. Enforce the Zero-Variable
Makefile Target Law across all Make targets and manual_actions (author
self-contained concise verb targets and GNU Make %-pattern rules; ban PROJECT=
and ARGS= wrappers) and honor canonical local BorgWebServer loopback ports
(7701 hcip, 7702 hays75, 7703 rfq, 7704 qs, 7705 metamedia, 7706 audiox,
7707 todo, 7708 metafin; hodo-serve / gemclaw-serve on 127.0.0.1:8766).

### SPRINT LIFECYCLE DELIVERABLES

1. Turn 1 - Recon (Fast [MED] Localization, Live-Corpus Verifier Calibration &
   Zero Pre-Code Design; see config/prompts/sprint_recon.md): Run Turn 1 in
   mechanical 4 Neon MED with max_discovery_turns=1, a <= 500-char
   single-objective prompt, and target {project}/docs/AGENTS.md attached.
   Localize exact symbols, OO ceilings, and sibling base classes with zero
   pre-code design sketch (emit at most 4-6 terse lookup bullets BEFORE the
   fence, then ONE discovery fence with 1..12 [READ] slices and/or pipe-free
   [PROBE] checks; zero [SPRINT], [FILE:...], or [PATCH:...]). Run a Turn-1
   Semantic Blast-Radius Grep across tests/ in [PROBE] on changed behaviors,
   flags, or constants, and calibrate stricter verifiers against the live
   corpus, scoping new checks to candidate deltas.
2. Turn 2 - Blueprint (Standard 4 Neon HIGH Plan, Byte Budgets, 4-Tier
   Routing, CHANGELOG/Docs Upkeep, Accurate Stage-4 manual_actions &
   Declarative [SPRINT] Manifest Only): Using the verbatim Recon code slices
   and PROBE outputs, write 6-10 concise architectural bullets (<= 1,500 chars
   total, or 15-25 bullets on multi-subsystem designs) BEFORE the fence stating
   explicit per-batch visible output byte budgets (target <= 18 KB XHIGH /
   <= 20 KB HIGH / <= 30 KB MED against the <= 18-22 KB XHIGH / <= 22-28 KB
   HIGH / <= 28-38 KB MED hard ceilings, scoping 2-4 expected_files per batch
   when creating new modules), Tracked vs. Gitignored classification for all
   new files (scheduling .gitignore updates alongside any new runtime, build,
   cache, or secret artifacts such as gitignored
   tasks/data/discovered_model_catalog.json while keeping
   config/model_tiers.json tracked, and updating {AGENTS,DESIGN,DECISIONS}.md
   accordingly), Path and Identifier Single-Source-of-Truth centralization
   (banning hardcoded storage paths or stream slugs in favor of Paths/Spec
   constants plus an atomic PathMigrator when renaming on-disk dirs),
   Cross-Sibling OO Base-Class Extraction (extracting shared parent base
   classes whenever 2+ siblings repeat store, stream, or CLI lifecycle logic),
   <= 65L method and <= 650L new-class authoring targets against the 110L/750L
   OoGranularityVerifier ceilings, collaborator extraction whenever an existing
   >= 480L class needs > 80L of new logic, >= 12 KB surgical [PATCH:...] vs
   < 12 KB [FILE:...] modes, Zero-Variable Makefile targets and BorgWebServer
   port parity when touching Makefiles or servers, 1:1 single-SUT +
   blast-radius test couplings, and direct internal caller rewires (zero
   7-line class shims on leaf apps). Plan the final batch of every 'impl'
   sprint to update {project}/docs/CHANGELOG.md strictly at that canonical path
   (preferring lock-safe [APPEND:{project}/docs/CHANGELOG.md] with a dated
   bullet summary of changes and fixes) and update {project}/docs/DESIGN.md or
   {project}/docs/DECISIONS.md whenever module contracts, invariants, rejected
   options, or regression guards change. Then immediately emit ONE column-0
   5-backtick text [SPRINT] ... [/SPRINT] JSON manifest enforcing
   MAX_EXPECTED_FILES = 6 per batch (2-4 files when creating new modules;
   up to 8 when >= 3 entries are .json, .md, or .markdown config/doc files),
   assigning gear (XHIGH, HIGH, MED, or LOW) and optional tier (frontier,
   standard, mechanical, or fast) and model overrides per
   config/model_tiers.json (defaulting routine kind 'impl' seeds, Turn-1 Recon,
   and routine implementation/test batches to mechanical 4 Neon MED while
   routing Turn-2 Blueprint, complex state machines, concurrency, and
   zero-closure MAIN-world batches to standard 4 Neon HIGH so mid-chat KV-cache
   model-family affinity keeps routine sprints off Carbon, reserving explicit
   frontier 4 Carbon HIGH or API XHIGH for multi-layer architecture, formal
   proofs, 2-strike repair escalation, or Neon quota fallback, treating bare
   [LOW], [MED], and [HIGH] headers lacking a /model prefix as level-only
   picker updates, plus non-blocking python3 tasks/bin/chatx_sprint.py
   models --check drift audits), with a meaningful name or title, <= 16-char
   sprint_id and <= 24-char batch IDs, complete expected_files including 1:1
   TestClass mirrors and final-batch CHANGELOG/docs paths, <= 800-char
   single-quoted prompts, mandatory Stage-4 manual_actions, and zero [FILE:...]
   or [PATCH:...] blocks. Every 'impl' Blueprint MUST populate top-level
   manual_actions with 2-4 concrete Stage-4 operator verification or
   feature-discovery CLI commands (for example, targeted test runs, dry-run or
   --help/--check smoke probes, or 'python3 tasks/bin/chatx_sprint.py actions'
   inspection) so SprintCompletionFinisher persists them into
   LAST_SPRINT_ACTIONS.md and OperatorRunbookStore on Stage-4 completion.
   Alongside those verification commands, enforce the 3-way daemon restart
   rule: (a) emit 0 daemon restart manual_actions for watched Python lib edits
   because launchd --watch-code hot-reloads chatx_bridge.py, hodo-serve, and
   audiox-bridge automatically after passing --self-check; (b) emit 'python3
   tasks/bin/mxy_services.py restart gemx' (or 'python3
   tasks/bin/mxy_services.py install gemx' on plist edits) ONLY when launchd
   plist limits or bin CLI flags change, and NEVER emit foreground 'make
   hodo-serve'; and (c) emit a Chrome extension reload entry ONLY when
   gemx/**/*.js, chatx/**/*.js, or core/lib/javascript/** files are modified,
   using clear plain-English browser steps ('In Chrome, open
   chrome://extensions, find ChelaX / GemX, click the circular Reload icon, and
   refresh open Gemini tabs' -- NEVER 'open -a Google Chrome
   chrome://extensions'). NEVER hand-type compiler output JSON artifacts or put
   generated compiler output .json paths into batch expected_files; modify
   upstream compiler classes or source inputs instead and regenerate compiled
   JSON artifacts deterministically via CLI or zero-variable Make targets in
   manual_actions or [EXEC].
3. Turns 3..N - Pre-Hydrated One-Shot Batches & Zero-Probe Track-A Repairs:
   Execute one pre-hydrated batch per turn obeying the injected Pre-Batch
   Mechanical Contract without mid-batch [READ] or [PROBE] turns when targets
   and 1:1 lib/ counterparts are hydrated, authoring methods <= 65L (verifier
   ceiling 110L) and new classes <= 650L (verifier ceiling 750L; extracting a
   collaborator when a >= 480L class needs > 80L), never emitting hand-typed
   compiler output JSON files, emitting strictly one Mode B category per
   5-backtick fence, using surgical [PATCH:...] hunks on existing files >= 12
   KB and lock-safe [APPEND:...] on {project}/docs/CHANGELOG.md ledgers,
   writing single-SUT unit tests targeting one primary method via
   test_{method} or test_{method}_{1word} with a <= 12-char single-word noun
   suffix at <= 45 chars (forbidding _and_ multi-method names and placing
   multi-step call-graph scenarios under test_flow_{scenario}), rewiring
   internal lib/, bin/, and tests/ callers directly with zero top-level 7-line
   class shims on leaf application projects lacking external Python importers
   (keeping 7-line shims exclusively in shared mxy.core), and executing
   Zero-Probe Track-A repairs immediately whenever inline failure logs and
   extracted #Symbol traceback slices prove the defect (with automatic
   escalation to frontier 4 Carbon HIGH after 2 consecutive test or 422 repair
   strikes, returning to baselineModel via /neon med or /neon high with
   allowFamilySwitch=true after a repaired batch passes, and Neon quota
   fallback to 4 Carbon HIGH).

### SPRINT OBJECTIVE & SCOPE

{{TASK_DESCRIPTION}}
