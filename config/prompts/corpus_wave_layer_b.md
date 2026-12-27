Reconcile {{TARGET_LABEL}} in {{WAVE_PACK_REL}} via {{MASTER_PROMPT_LABEL}}
against v{{VERSION}} (0 inline backticks, 0 em-dashes, USD/CAD, 0 DO-NOT-INGEST).
1. Emit [FILE:{{TARGET_DIR}}/summary.md] FIRST (project_version: {{VERSION}},
layer_b_epoch: 1, prompt_sha12; 1,500-3,500 chars <= 5-min executive brief with
strictly 0 [RECORDS_JSONL], [QA_INDEX], [CHAT_GEMS_INDEX], or JSONL blocks).
2. Emit [FILE:{{TARGET_DIR}}/details.md] SECOND (project_version: {{VERSION}},
layer_b_epoch: 1, prompt_sha12; 8 v{{VERSION}} stress-test sections + reconciled
9-Kind [RECORDS_JSONL]{{EXTRA_INDEX_NOTE}}).
