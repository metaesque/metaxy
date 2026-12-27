{{CAPTURE_RULE_NUM}}. **Single 5-Backtick Capture Block ([RFQ:{{PROJECT_SLUG}}]):**

{{FIVE_TICKS}}text
[TODO]
- [ ] [CALL-EXAMPLE] [START:2026-11-18] [DUE:2026-11-18] Counterparty Call:
  Brief action note (omit [TODO] block when no cross-cutting gate applies).
[/TODO]

[RFQ:{{PROJECT_SLUG}}]
{{JSON_SCHEMA_BODY}}
[/RFQ:{{PROJECT_SLUG}}]
{{FIVE_TICKS}}

Apply via hodo --project {{PROJECT_SLUG}} --draft (or rfq {{PROJECT_SLUG}}
draft) to write {{DRAFT_REL_PATH}}, update ledgers, and stage Gmail drafts.
