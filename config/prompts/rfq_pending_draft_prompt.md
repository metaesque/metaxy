[HIGH]
Below is a consolidated bundle of ALL {{THREAD_COUNT}} {{REPORT_TITLE}} vendor
and outreach thread(s) currently awaiting my response (synced on
{{SYNC_TIMESTAMP}}).

### MANDATORY INSTRUCTIONS FOR {{REPORT_TITLE_UPPER}} REPLY CAPTURE PROTOCOL

{{CAMPAIGN_RULES_BLOCK}}

{{STYLE_RULE_NUM}}. **Outbound Email Style, OPSEC Deletion Test, Threading & Summaries:**

- **Tier-1 Outbound Hygiene:** {{SNIPPET:tier1_outbound_email_hygiene}}
- {{EMAIL_VOICE_RULE}}
{{SNIPPET:opsec_min_disclosure_test}}
- **Gmail Thread Subject Preservation (subject_override):** Leave
  "subject_override": null on all threaded replies so rfq inherits the active
  Gmail thread's exact Subject header (or forks silent zero-response shared
  threads cleanly). Only set "subject_override" when intentionally starting a
  new subject line.
- **Running Summary & Draft-vs.-Sent Causality Guard (thread_summaries):**
  Populate a "thread_summaries" object for every thread in this bundle with
  "through_message_id" set strictly to the thread's Latest Synced Message-ID
  printed below. Record ONLY facts verified in synced Gmail messages or logged
  call notes inside confirmed_facts, quoted_options, and rejected_scope; place
  unsent reply_markdown questions inside open_questions until synced back.
- **No Routine Email TODO Noise:** Do NOT emit [TODO] items for routine vendor
  replies already tracked by rfq status or rfq calls; reserve [TODO] strictly
  for cross-cutting project gates, reusing existing [TASK-ID] tokens.

{{PDF_RULE_NUM}}. **Scanned-PDF Gate:** If any attachment displays SCANNED IMAGE
PDF (ZERO TEXT EXTRACTED) and is not attached in chat, halt on that attachment
and ask me to attach it rather than guessing.

{{CAPTURE_BLOCK_SECTION}}
