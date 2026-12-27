[{{GEAR}}]
### BATCH {{BATCH_ID}} ({{BATCH_TITLE}}) INCOMPLETE expected_files CHECK
hodo applied [{{VERIFIED_FILES_LIST}}] cleanly, and the following declared expected_files for Batch {{BATCH_ID}} have not been emitted yet:
{{MISSING_FILES_BULLETS}}

Emit 100% complete [FILE:<rel_path>] ... [/FILE:<rel_path>] or surgical [PATCH:<rel_path>] ... [/PATCH:<rel_path>] blocks for the missing file(s) above inside ONE column-0 5-backtick text capture block so gemx can run the Batch {{BATCH_ID}} verification suite (or, if these files should move into a subsequent sub-batch, emit an explicit [SPRINT_UPDATE] directive).

{{SNIPPET:telemetry_and_effort_gate}}
