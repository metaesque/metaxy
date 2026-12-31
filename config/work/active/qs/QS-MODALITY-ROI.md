# WORK-ITEM: QS-MODALITY-ROI -- Modality ROI Auditor, CLI Logs & Turn-0 Gates

- id: QS-MODALITY-ROI
- kind: feature
- status: ready
- touch_projects: qs, core, tasks, config
- after: HARNESS-BOOT
- hold_until: none
- urgency: 3
- impact: 4
- effort: M
- est_files: 10
- homomorphism: low
- ambiguity: low
- modality: direct_patch_2repo
- modality_rationale: Two focused <= 480L collaborators in qs plus byte/shingle-verified Turn-0 Modality & Half-Life Gate prompt patches

## 1. Mandatory Deliverables

1. **ModalityScorer & WorkModalityLinter in qs (`make -C qs modality-audit`):**
   Join WorkImpactScorer, SprintEpisodeLedger, and ThrashDetector to compute
   AST-homomorphism vs. control-flow ratios, cross-batch prompt 3-gram
   similarity, and counterfactual hours/USD saved across optimal modalities,
   while linting pending work cards (2E-4, 2F-2, 2F-3 / CLEAN-*, 2G) for
   Script, Codemod+Tail, or Verifier --fix execution.
2. **Unified Subscription-CLI Session Archival & Playbook Distillation (qs):**
   Ingest Antigravity CLI (~/.gemini/antigravity-cli/), Claude Code, Codex, and
   OpenClaw JSONL transcripts alongside web chat harvests in qs, surfacing
   recurring verifier misses as candidate 0-token ingest normalizers, --fix
   autofixers, or config/docs/ playbook updates.
3. **Turn-0 Level-1 Modality & Level-2 Half-Life Gate Prompts (core + config):**
   Patch root AGENTS.md (<= 25,600 B), config/presets/chat_presets.json,
   config/prompts/sprint_recon.md, and config/prompts/sprint_plan.md with
   ProjectPromptRegistry and PromptDryVerifier green.
