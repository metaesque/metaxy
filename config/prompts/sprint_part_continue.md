[{{GEAR}}]
hodo staged PART={{RECEIVED_PART}}/{{TOTAL_PARTS}} of {{REL_PATH}} cleanly for Batch {{BATCH_ID}} (live file untouched until PART={{TOTAL_PARTS}}/{{TOTAL_PARTS}} validates).

Emit [FILE:{{REL_PATH}} PART={{NEXT_PART}}/{{TOTAL_PARTS}}] ... [/FILE:{{REL_PATH}}] inside ONE column-0 5-backtick text capture block, continuing on the exact next line after PART={{RECEIVED_PART}}/{{TOTAL_PARTS}} with zero duplicated overlap lines and zero omitted code.{{REMAINING_BATCH_FILES_NOTE}}

{{SNIPPET:telemetry_and_effort_gate}}
