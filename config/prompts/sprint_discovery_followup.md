[{{GEAR}}]
### SPRINT TURN-0 DISCOVERY RESULTS (ROUND {{DISCOVERY_ROUND}} OF {{MAX_DISCOVERY_TURNS}} - {{REMAINING_DISCOVERY_TURNS}} REMAINING)

{{DISCOVERY_RESULTS}}

---
### NEXT STEP - CONVERGE ON VALIDATED [SPRINT] JSON MANIFEST

{{FINAL_DISCOVERY_DIRECTIVE}}

- **Single-Round Discovery Default (1/1):** Place your architectural design
  notes and per-batch byte budget (<= 18-22 KB XHIGH, <= 22-28 KB HIGH, <=
  28-38 KB MED) BEFORE the capture fence, then emit ONLY ONE column-0
  5-backtick text fence containing [SPRINT] ... [/SPRINT] (or one consolidated
  1..24 slice [READ] / <= 24 pipe-free cmd: [PROBE] fence if remaining rounds
  allow), never mixing [SPRINT] with FILE, PATCH, READ, PROBE, or ATTACH.
- **Mandatory [SPRINT] JSON Checklist (per AGENTS.md Section 6):**
  1. **Strict RFC 8259 JSON:** Double-quoted keys and strings, zero trailing
     commas or comments, and zero unescaped newlines, backslashes, or quotes.
  2. **Top-Level Keys:** Required sprint_id (1..16 chars of [A-Za-z0-9_.-]),
     title, target_projects array, and non-empty batches array (1..32 items),
     plus optional kind, tier, model, post_batch_hook, autonomy_mode,
     max_discovery_turns (0..3), context_files, and manual_actions.
  3. **Batch id & expected_files:** Every batches[i].id MUST be 1..24 unique
     chars (never key "batch_id"), and expected_files MUST list >= 1 safe
     workspace-relative POSIX path (excluding synced lib/javascript/mxy/core/
     copies, .bak/.done/.tmp suffixes, and config/probe/ paths).
  4. **Concise JSON-Safe Batch prompt:** Keep every batches[i].prompt <= 800
     chars using single quotes ('...') and \n line breaks.
