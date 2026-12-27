Synthesize 5-file outputs via {{MASTER_PROMPT_LABEL}} {{SOURCE_NOTE}} for
{{TARGET_LABEL}} (0 backticks, 0 em-dashes, USD/CAD, 0 DO-NOT-INGEST).
1. [FILE:{{TARGET_DIR}}/analysis.md] FIRST (layer_a_epoch: 1, prompt_sha12;
{{SECTION_NOTE}}7 timeless sections + 9-Kind 24-slug PROJECTS_ROOT
[RECORDS_JSONL]).
2. [FILE:{{TARGET_DIR}}/summary.md] SECOND (project_version: {{VERSION}},
layer_b_epoch: 1, prompt_sha12; 1,500-3,500 char <= 5-min brief, 0 JSONL).
3. If expected, [FILE:{{TARGET_DIR}}/details.md] THIRD (project_version:
{{VERSION}}, layer_b_epoch: 1, prompt_sha12; 8 v{{VERSION}} sections +
[RECORDS_JSONL]{{EXTRA_INDEX_NOTE}}).
4. Optional [FILE:{{TARGET_DIR}}/context.proposed.md] (<= 5 bullets).
