# RFQ Draft Output JSON Schema and Auto-Cycle Attach Templates

## Draft Output JSON Schema

{
  "project_slug": "{{PROJECT_SLUG}}",
  "replies_to_stage": [
    {
      "rfq_key": "<exact_rfq_key>",
      "to_override": null,
      "cc_extra": [],
      "subject_override": null,
      "reply_markdown": "Greeting,\n\nClean reply paragraphs.\n\n{{SIGNATURE_EXAMPLE}}"
    }
  ],
  "quotes_extracted": [
    {
{{QUOTE_SCHEMA_SNIPPET}}
    }
  ],
  "facts_extracted": [
    {
      "rfq_key": "<exact_contact_or_vendor_key>",
      "fact_summary": "Verified commitment, constraint, or technical fact",
      "next_step": "Concrete next action or follow-up trigger"
    }
  ],
  "contacts_to_upsert": [
    {
      "category": "<valid_contact_category>",
      "name": "Full Name",
      "org": "Organization Name",
      "emails": ["name@example.com"],
      "phones": "+1-555-0100",
      "roles": ["<optional_secondary_role>"],
      "opsec_note": "Role-scoped disclosure boundary"
    }
  ],
  "thread_summaries": [
    {
{{SNIPPET:rfq_thread_summary_schema}}
    }
  ]
}

## Auto-Cycle Attach Prompt

[HIGH]

Review the attached {{REPORT_TITLE}} ({{PROJECT_SLUG}}) RFQ campaign context
and {{PENDING_PROMPT_REL}} ({{ACTIONABLE_SUMMARY}}).{{SCANNED_PDF_NOTE}}

1. Reconcile every inbound reply, bounce alert, attachment excerpt, and call
   note against VENDOR_QUOTES_VS_BOM.md, CONTACTS_SUMMARY.md, and strictest
   category OPSEC boundaries.
2. Enforce Tier-1 Outbound Human Emails hygiene and the sentence-level minimum
   disclosure deletion test across every reply_markdown body, keeping
   subject_override null on threaded replies and clamping thread_summaries
   strictly to synced through_message_id ground truth.
3. Emit one column-0 5-backtick text capture block targeting
   [RFQ:{{PROJECT_SLUG}}] (or [FILE:{{DRAFT_REL_PATH}}]) so hodo and
   rfq {{PROJECT_SLUG}} draft validate OPSEC and stage Gmail drafts.
