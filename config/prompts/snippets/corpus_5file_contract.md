- **Five-File Corpus Item DAG:** Maintain five separated files stitched in
  reader-priority order (context.md -> summary.md -> details.md -> analysis.md
  -> transcript.md) into conversation.md: (1) human-attested context.md (keep
  LLM guesses in context.proposed.md), (2) immutable source transcript.md, (3)
  Turn-1 project-blind analysis.md with 9-Kind [RECORDS_JSONL], (4) Turn-2
  1,500-3,500 char zero-JSONL summary.md brief, and (5) Turn-2 versioned
  details.md dossier with reconciled [RECORDS_JSONL] and [QA_INDEX].
