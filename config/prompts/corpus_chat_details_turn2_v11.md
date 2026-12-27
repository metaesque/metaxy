# Master Prompt C - Gemini Chat Meta-Analysis Turn 2: Zero-JSONL summary.md and HCIP details.md (v2.13)

[HIGH]

Building on @chat:{{CHAT_ID}}'s Turn-1 forensic analysis.md and transcript.md
in active context, attached is the live HCIP v{{VERSION}} and workspace
baseline context ({{CONTEXT_ATTACHMENT_LIST}}) for Layer-B reconciliation
(corpus-layer-b).

## 0. Mandatory Hygiene, Five-File Contract, and Metadata Headers

{{SNIPPET:corpus_5file_contract}}

- **Single 5-Backtick Output Order & Three-Tier Privacy Gate:** Emit
  [FILE:qs/data/analysis/{{CHAT_ID}}/summary.md] FIRST and
  [FILE:qs/data/analysis/{{CHAT_ID}}/details.md] SECOND (plus optional
  [FILE:qs/data/analysis/{{CHAT_ID}}/context.proposed.md] ONLY if off-chat
  events remain unresolved) inside ONE column-0 outer 5-backtick text fence.
  Write USD or CAD currency text, emit zero inline backticks and zero
  em-dashes, route stakeholder and memory records across public | trusted |
  private, and exclude all [DO-NOT-INGEST-PERSONAL-OR-THIRD-PARTY] items.

{{SNIPPET:corpus_layer_b_brief_rule}}

{{SNIPPET:corpus_layer_b_h1_meta}}

## 1. Required 8 Sections Inside qs/data/analysis/{{CHAT_ID}}/details.md

1. **Section 1 - Authoritative Answers to All Open P{turn}.{k} Items:**
   Self-contained engineering, statutory, tax, or code answers resolving every
   DROPPED_UNANSWERED and PARTIALLY_ANSWERED P{turn}.{k} item from Turn 1.
2. **Section 2 - Verification of Unpersisted Gems Against HCIP v{{VERSION}}:**
   Filter out PROSE_LOCKED_UNPERSISTED items that already landed in later
   sprints or files versus genuinely unpersisted gems requiring capture into
   live HCIP v{{VERSION}} specs or code.
3. **Section 3 - Rejected-Option Institutional Memory Mapping:** Map every
   SUPERSEDED_BRANCH and EXPLICITLY_UNAPPLIED rationale to its exact target
   hcip/data/spec/ shard or project DECISIONS.md subsection so dead ends are
   never re-litigated.
4. **Section 4 - Spec, Simulator, CPA & CAD Stress-Test (Classes A / B / C):**
   Classify every tension between this chat and live HCIP v{{VERSION}} into (A)
   HCIP Spec / Model Flaw Requiring [D###] Update, (B) Founder Live
   Misstatement Requiring Counterparty Clarification, or (C) Counterparty
   Misunderstanding / Incentive Bias.
5. **Section 5 - BOM, Vendor RFQ, 3-Tier Acquaintance Dossiers & ASKs:**
   Reconcile pricing and lead times against VENDOR_QUOTES_VS_BOM.md, separating
   (a) [PRIVATE-DOSSIER-ONLY] Acquaintance Deltas ("vis":"private"), (b)
   [TIER-1-PROJECT-OPSEC] Co-Founder Strategy ("vis":"trusted"), and (c)
   Curated Spec Bios & ASKs ("vis":"public" for hcip/data/spec/topics/
   people.md) with zero DO-NOT-INGEST rumors.
6. **Section 6 - MetaClaw Workflow, Prompt & Tooling Improvements Surfaced:**
   Reconcile every explicit and implicit BUG, FEATURE, SPEC_GAP, and
   ACTION_TASK across PROJECTS_ROOT against WORKSPACE_INVENTORY.md.
7. **Section 7 - Deduplicated Multi-Project [TASK-ID] Actions & Deltas:**
   Route actionable tasks across hcip, hays75, family, and metaclaw while
   preserving chosen and rejected option rationales.
8. **Section 8 - Trailing 9-Kind RECORDS_JSONL, CHAT_GEMS_INDEX, & QA_INDEX:**
   Emit reconciled 9-Kind [RECORDS_JSONL] ... [/RECORDS_JSONL] (source_ref
   "@chat:{{CHAT_ID}} @ T#"), followed by standalone [CHAT_GEMS_INDEX] and
   [QA_INDEX] JSON arrays:

{{SNIPPET:schema_records_jsonl_9kind}}

{{SNIPPET:schema_person_mem_story}}

{{SNIPPET:schema_topics_default_24}}

{{SNIPPET:schema_qa_and_gems_index}}
