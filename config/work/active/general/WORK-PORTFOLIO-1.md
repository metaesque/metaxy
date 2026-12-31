# WORK-ITEM: WORK-PORTFOLIO-1 -- Backlog Splitter, Intake CLI & 4-Slot Solver

- id: WORK-PORTFOLIO-1
- kind: feature
- status: ready
- touch_projects: core, tasks, config
- after: HARNESS-BOOT
- hold_until: none
- urgency: 4
- impact: 5
- effort: M
- est_files: 8
- homomorphism: med
- ambiguity: low
- modality: transactional_script
- modality_rationale: Deterministic --dry-run/--stage/--commit splitter for 225 KB SPRINTS_BACKLOG.md plus stdlib MWIS 4-slot solver and prompt router stitcher

## 1. Goal & Scope

Replace the ~225 KB monolithic config/SPRINTS_BACKLOG.md triage tax with
federated per-item Markdown cards (private config/work/active/{general,PROJECT}/
plus optional OPSEC-verified PROJECT/docs/work/active/), frictionless idea/bug
intake, config/prompts router indexing, and programmatic 4-slot scheduling.

## 2. Mandatory Deliverables

1. **Transactional Backlog Splitter (--dry-run / --stage / --commit):** Split
   config/SPRINTS_BACKLOG.md at H3 boundaries into structured cards with
   non-whitespace byte-conservation verification and standing architecture
   preserved in config/WORK_ARCHITECTURE.md.
2. **Prompt & Config Inventory Stitcher:** Include config/docs/* in
   WORKSPACE_INVENTORY.md and compile a compact WORKSPACE_PROMPTS.md router
   listing 1-line triggers and {{VARIABLES}} for config/prompts/** and
   config/docs/PROMPT_CRAFT.md.
3. **Portfolio Solver & Intake CLI (mxy work {intake,list,next,groom,lint}):**
   Accept rough notes, bug reports, or legacy repo pointers via `mxy work intake`
   (applying Level-1 Modality and Level-2 Half-Life tagging), expand transitive
   core vendor-sync and live :8766 tab locks, and solve Maximum-Weight
   Independent Set packing for 4 conflict-free concurrent activities.
