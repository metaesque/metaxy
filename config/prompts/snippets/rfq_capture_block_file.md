{{CAPTURE_RULE_NUM}}. **Single 5-Backtick Capture Block ([FILE:{{DRAFT_REL_PATH}}]):**

{{FIVE_TICKS}}text
[FILE:{{DRAFT_REL_PATH}}]
{{JSON_SCHEMA_BODY}}
[/FILE:{{DRAFT_REL_PATH}}]
{{FIVE_TICKS}}

Apply {{DRAFT_REL_PATH}} via hodo and run rfq {{PROJECT_SLUG}} draft (or
make -C {{PROJECT_SLUG}} draft) to stage Gmail reply drafts and update ledgers.
