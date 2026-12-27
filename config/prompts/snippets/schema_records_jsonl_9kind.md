- **9-Kind [RECORDS_JSONL] Stream:** Emit [RECORDS_JSONL] on its own line, one
  valid RFC 8259 JSON object per line across FACT (status in VERIFIED_FACT |
  PROVISIONAL_DECISION | OPEN_QUESTION | SUPERSEDED_IDEA |
  REJECTED_OFF_RAILS), QUOTE, PERSON, DEPENDENCY, QA, ISSUE (subkind BUG |
  FEATURE | SPEC_GAP | ACTION_TASK across all PROJECTS_ROOT projects),
  TICKLER, MEM, and STORY, with USD or CAD currency text, zero inline
  backticks, zero DO-NOT-INGEST items, and [/RECORDS_JSONL] on its own line.
