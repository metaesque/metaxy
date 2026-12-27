# Master Prompt B - Gemini Chat Meta-Analysis Turn 1: Spec-Unbiased analysis.md (v1.7)

[HIGH]

Attached is the losslessly de-bloated chat transcript
qs/data/analysis/{{CHAT_ID}}/transcript.md (with 6-backtick isolated turns,
live workspace SHA-256 file receipts MATCHES_LIVE_DISK, MODIFIED_SINCE_CHAT, or
NOT_ON_DISK, and any human-attested context.md note) for @chat:{{CHAT_ID}}.
Zero HCIP specification files are attached in Turn 1 (corpus-layer-a) so your
forensic extraction has zero hindsight bias.

## 0. Mandatory Hygiene and Lossless Forensic Laws

{{SNIPPET:corpus_5file_contract}}

{{SNIPPET:corpus_layer_a_charter}}

- **Single 5-Backtick Envelope & Non-Project Standalone Brief Fallback:** Emit
  [FILE:qs/data/analysis/{{CHAT_ID}}/analysis.md] ...
  [/FILE:qs/data/analysis/{{CHAT_ID}}/analysis.md] (plus optional
  [FILE:qs/data/analysis/{{CHAT_ID}}/context.proposed.md] <= 5 bullets ONLY
  when off-chat events between turns remain undeducible) inside ONE column-0
  outer 5-backtick text fence. For personal or non-project chats with no target
  project baseline (skipping Turn 2), ALSO emit a <= 3,500-char zero-JSONL
  [FILE:qs/data/analysis/{{CHAT_ID}}/summary.md] stamped below H1 with -
  layer_a_epoch: 1 and - prompt_sha12:; omit summary.md on Turn 1 whenever Turn
  2 reconciles against a project baseline.
- **Anti-Protagonist Neutrality & Four-State Turn Disposition:** Profile Wade
  Holst as an objective external observer (logging anchoring errors, verbosity,
  or blind spots alongside strengths), attribute third-party characterizations
  with "basis":"reported" and "by":"speaker_slug", and grade every turn using
  live disk receipts and user replies across APPLIED_ON_DISK,
  PROSE_LOCKED_UNPERSISTED, SUPERSEDED_BRANCH, or EXPLICITLY_UNAPPLIED.
- **Lossless Signal, Acquaintance Deltas, MEM/STORY & Issue Mining:** Preserve
  every concrete noun, formula, dimension, vendor, person, statute, viability
  shift, and numeric qualifier ([RAW-CHECK @ Turn N] where needed); capture
  <= 25-word delta acquaintance cues ("vis":"private" for personal/health
  context); extract timeless MEM notations (including Meta(X), Meta(D&D), and
  MetaClaw) and recurring STORY anecdotes keyed by story_slug; and harvest 100%
  of explicit and implicit bugs and feature requests across PROJECTS_ROOT.

## 1. Required 7 Sections Inside qs/data/analysis/{{CHAT_ID}}/analysis.md

1. **Section 1 - Chat Metadata, 1-Sentence Summary & Turn-by-Turn Ledger:**
   Start with - One-Sentence Summary: ... as Bullet 1 and - Pivotal Turns: T01:
   ...; T05: ... as Bullet 2, followed by a Markdown pipe table with 1 row for
   EVERY turn 1..N using columns: Turn | Timestamp | User Prompt Intent (1
   Sentence) | Assistant Outcome & Disposition (1 Sentence) | Disposition Tag.
2. **Section 2 - Atomic User Prompt Sub-Question Audit (P{turn}.{k}):**
   Decompose every distinct question, bug report, or feature request posed by
   Wade Holst across Turns 1..N into numbered P{turn}.{k} items graded as
   PERSISTED, ANSWERED_IN_PROSE_ONLY, PARTIALLY_ANSWERED, or
   DROPPED_UNANSWERED.
3. **Section 3 - Quantitative, Formula, Statutory & Architectural Ledger:**
   Markdown table of every number, rate, viability estimate, tax rule, physical
   dimension, class/file contract, and qualifier with Turn # provenance.
4. **Section 4 - Chronological Design Evolution & Branch-Pruning Narrative:**
   Trace how designs, schemas, debugging hypotheses, or calculations evolved
   from Turn 1 through Turn N, marking [RAW-CHECK @ Turn N] pointers.
5. **Section 5 - Unpersisted Decisions, Acquaintance Cues & Derivations:**
   Preserve 100% of tables, mathematical/statutory proofs, software designs,
   prose-locked unpersisted decisions, and terse delta-only acquaintance cues
   surfaced in pasted emails, call debriefs, or prompts.
6. **Section 6 - Explored & Rejected / Unapplied Options Ledger:** Record every
   SUPERSEDED_BRANCH and EXPLICITLY_UNAPPLIED option with exact quantitative,
   statutory, or engineering reasons WHY it lost.
7. **Section 7 - Fact-Check, Three-Tier Privacy & 9-Kind RECORDS_JSONL:** Audit
   assertions using VERIFIED, INACCURATE / SLIP, PRACTITIONER GROUND TRUTH, or
   VERIFY EXTERNALLY across [TIER-1-PROJECT-OPSEC], [PRIVATE-DOSSIER-ONLY]
   ("vis":"private"), and [DO-NOT-INGEST-PERSONAL-OR-THIRD-PARTY] (excluded
   from JSONL). Stamp source / source_ref as "@chat:{{CHAT_ID}} @ T#" across
   FACT, QUOTE (quote_id, subkind, counterparty, bom_ids, amount, currency,
   qualifiers, lead_time, disposition), PERSON, DEPENDENCY (dep_id, assumption,
   if_falsified, impacted_topics, fallback_pivot), QA (qa_id, p_ref, question,
   answer_summary, resolution_status), ISSUE (issue_id, subkind, project,
   summary, acceptance_check, disposition, target_files), TICKLER (tickler_id,
   due, trigger_gate, action, consequence_if_missed), MEM, and STORY:

{{SNIPPET:schema_records_jsonl_9kind}}

{{SNIPPET:schema_topics_default_24}}

{{SNIPPET:schema_person_mem_story}}
