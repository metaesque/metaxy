[{{GEAR}}]
### SPRINT SYNTAX / SCHEMA QUARANTINE SELF-HEAL - BATCH {{BATCH_ID}} (ATTEMPT {{REPAIR_ATTEMPT}}/{{MAX_REPAIR_ATTEMPTS}})

hodo unpacked your capture into {{QUARANTINE_FILES_DIR}}/ and halted before
disk promotion due to the following pre-flight syntax or schema error(s):

{{FIVE_TICKS}}text
{{ERROR_SUMMARY}}
{{FIVE_TICKS}}

### SELF-HEAL OVERLAY INSTRUCTIONS (merge_quarantine=true)

1. State the exact syntax, escaping, or schema defect at the reported file(s)
   and line number(s) before the code fence.
2. All clean companion files from this batch are already preserved inside
   {{QUARANTINE_FILES_DIR}}/. Emit ONLY the corrected surgical [PATCH:rel/path]
   (>= 12 KB) or complete [FILE:rel/path] (< 12 KB) block(s) (or corrected
   [SPRINT_UPDATE] / [RFQ] block) for the broken item(s) above inside ONE
   column-0 5-backtick text capture block so hodo overlays and promotes the
   batch atomically.
