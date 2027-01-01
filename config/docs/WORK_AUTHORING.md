# Metaxy Federated Work-Card Authoring Guide

Attach this guide alongside root AGENTS.md and your active WORK_INDEX.md
(config/local/work/WORK_INDEX.md) whenever asking a chat to create or update
tracked work items.

## 1. Storage Location & Bucket Routing

- Monolithic config/SPRINTS_BACKLOG.md and config/local/WORK_BACKLOG.md are
  retired as live authoring targets. Emit every new work item as an individual
  Markdown card under config/local/work/active/ inside a write-category Mode B
  fence:
  - Single-project item: config/local/work/active/{project}/{ID}.md
  - Multi-project (2+) or workspace-wide item:
    config/local/work/active/general/{ID}.md
- IDs match [A-Za-z0-9][A-Za-z0-9_.-]{0,63} (keep sprint-bound IDs <= 16 chars
  so they also satisfy SPRINT.sprint_id limits; avoid _and_ in filenames).

## 2. Canonical Post-Split Project Slugs

List canonical post-split repository slugs in target_projects:

- common -> core
- todo or hodo -> tasks
- gemx, chelax, or compactorx -> chatx
- metaclaw -> agent
- rfq -> mail
- audiox -> audio
- hays75 -> hays
- metamedia -> media
- metafin -> finance
- metafood -> food
- metalearn -> learn
- hostmon or metanode -> node
- hcip_sim -> hcip
- Unchanged slugs: hcip, qs, trawler

## 3. Required YAML Frontmatter Schema

Start every card at line 1 with YAML frontmatter parsed by
mxy.tasks.WorkCardCodec:

```yaml
---
id: SHORT-WORK-ID
title: "Concrete Plain-English Outcome Title"
status: ready
priority: P1
modality: sprint
target_projects:
  - tasks
after: []
---
```

- **status:** ready | blocked | in_progress | completed | superseded
- **priority:** P0 (weight 100) | P1 (70) | P2 (40) | P3 (20) | P4 (10)
- **after:** YAML list of prerequisite work card IDs (or [] when unblocked)
- **modality (12-Modality Level-1 Gate — prefer deterministic options over LLM
  file-streaming sprints whenever practical):**
  1. verifier_autofix — extend an existing verifier with --fix
  2. ast_codemod — deterministic Python/JS AST or CST syntax rewrite
  3. transactional_script — host CLI with --dry-run, --stage, and --commit
  4. declarative_codegen — compile JSON/Markdown specs into derived artifacts
  5. architectural_indirection — fix one shared core/inherit seam once
  6. ingest_canonicalizer — normalize benign input variations in parser code
  7. differential_harness — benchmark contenders in isolated clones (runcmp)
  8. direct_patch — 1-to-6-file surgical patch or single harness run
  9. hybrid_codemod_tail — deterministic bulk script + small LLM semantic tail
  10. ast_micro_call — symbol-sliced micro prompts on fast/local models
  11. farm_map_reduce — parallel chunk processing via LiteLLM Dual-Spark pool
  12. sprint — multi-batch Recon -> Blueprint -> Batch -> Final Gate workflow

## 4. Card Body Structure & Typography Hygiene

- Include concise sections for Goal, Root Causes & Context, Mandatory
  Engineering Deliverables (naming exact packages, collaborator classes within
  <= 750L / <= 90L caps, and 1:1 TestClass files), and Verification Gates.
- Obey BacktickPolicy: do not wrap single tokens (paths, filenames, class or
  method names, or --flags) in inline backticks; reserve inline backticks
  strictly for space-bearing multi-token CLI commands (<= 3% of prose).
- After applying new cards to disk, run `mxy work index` to refresh
  config/local/work/WORK_INDEX.md and `mxy work next` to verify wave locks.
