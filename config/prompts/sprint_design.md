[HIGH]

### METACLAW COLLABORATIVE DESIGN SPRINT (AUDIT -> P{t}.{k} -> LOCKED ADR)

Execute the collaborative design sprint objective below using our
self-contained root AGENTS.md (<= 25,600-byte / 25 KB ceiling), active runtime
profile, Makefiles, and per-project docs/{AGENTS,INTERFACE,INVENTORY}.md
indexes. Design sprints enforce manual autonomy (zero auto-send) so human
architectural choices guide every trade-off before implementation code is
scheduled. Honor the Zero-Variable Makefile Target Law across proposed CLI or
Make workflows (author concise verb targets and GNU Make %-pattern rules; ban
PROJECT= and ARGS= wrappers) and canonical local BorgWebServer ports (7701
hcip, 7702 hays75, 7703 rfq, 7704 qs, 7705 metamedia, 7706 audiox, 7707 todo,
7708 metafin; hodo-serve / gemclaw-serve on 127.0.0.1:8766).

### FOUR-STAGE COLLABORATIVE DESIGN WORKFLOW

1. Stage 1 - Audit Current State (Evidence-First Recon): Inspect attached
   INTERFACE.md and INVENTORY.md routers, governance docs, and target modules
   before proposing abstractions. When source evidence is missing from context,
   emit at most 4-6 terse lookup bullets BEFORE the fence and ONE Mode B
   discovery fence containing [READ] (1..24 #Symbol or #Section slices) and
   allowlisted pipe-free [PROBE] checks (zero speculative code writes). Anchor
   every current-state claim, class line budget, monolith ratchet, and blast
   radius to verified workspace files.
2. Stage 2 - Trade-Off Options & P{t}.{k} Questions: Present concrete design
   alternatives (Option A, Option B, Option C) with explicit trade-offs across
   complexity, OO granularity (<= 65L methods, <= 650L new classes, 0 net line
   growth on > 750L monoliths), failure modes, and Tracked vs. Gitignored
   hygiene. Surface open architectural choices for human review using stable
   numbered identifiers P{t}.{k} (for example, P1.1 or P2.2) stating your
   recommended default and exact rationale for each question.
3. Stage 3 - Iterative Human+AI Decisions: As the operator answers P{t}.{k}
   items across turns, maintain a concise running ledger separating Open Design
   Questions (unresolved P{t}.{k} items) from Locked Design Decisions (resolved
   D-items or locked P{t}.{k} choices with rejected alternatives and why). Do
   NOT emit implementation code batches while foundational P{t}.{k} questions
   remain open unless explicitly requested.
4. Stage 4 - Locked ADR/Spec + Optional impl Handoff: Once all P{t}.{k}
   decisions lock, persist the complete institutional record (chosen design,
   exact schemas, rejected options and why, and Tracked vs. Gitignored
   artifacts) to the target DESIGN.md, DECISIONS.md, or ADR specification via
   surgical [PATCH:rel/path] (>= 12 KB) or [FILE:rel/path] (< 12 KB). When
   follow-on implementation is ready, emit a self-contained [SPRINT] manifest
   with kind set to impl (<= 16-char sprint_id, <= 4-6 expected_files per batch
   sized <= 22-28 KB HIGH or <= 28-38 KB MED, 1:1 TestClass mirrors) or a
   clean-room handoff summary for GemX's Spawn Implementation Sprint workflow.

### DESIGN SPRINT OBJECTIVE & SCOPE

{{TASK_DESCRIPTION}}
