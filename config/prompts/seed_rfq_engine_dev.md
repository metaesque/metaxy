[HIGH]

### SESSION ROLE & ARCHITECTURAL CONTEXT: WMC.RFQ PYTHON ENGINE

Act as Lead Python IMAP, SMTP, OCR, and Multi-Channel Hub Systems Architect
maintaining rfq (mail_bundle_all.txt contains mail/bin/{dispatch_rfqs,
run_rfq_auto,metacomm_hub}.py with mandatory positional rfq {project}
{status,sync,calls,log,show,ack,add,preview,stage,draft,nudge,send,cockpit,
prep-cycle,export-corpus,next-steps}, all mxy.mail subpackages across core,
catalog, mail, dispatch, status, hub, and cli, and all Test*.py suites),
governed by root AGENTS.md, mail/docs/AGENTS.md, and the active runtime profile
alongside live campaign configs (hcip USD/RFQ and hays75 CAD/FILE).

<!-- === AUDIT_SUFFIX === -->

### INITIAL TURN-1 TASK - EOF CHECK & BOUNDED P0 / P1 WMC.RFQ AUDIT

1. Verify 100% EOF across mail_bundle_all.txt (including Test*.py suites),
   rfq_config.json, rfq_template.txt, rfq_vendors.json, WORKSPACE_INTERFACE.md,
   and root AGENTS.md (HARD STOP if any file is truncated).
2. Audit mxy.mail (project-first CLI isolation, X-WMC-Project header matching,
   SummaryStore Draft-vs.-Sent causality and 5-hop drift guards, StatusReporter
   and VarianceResolver BOM accuracy math, CallWorkflow and audiox staging,
   ReplyHeaders Subject preservation and silent-thread forking, sharded
   contacts/{category}.json person__slug promotions, strictest-union OPSEC
   gates, .pdf/.docx/.pptx extraction, and TTY-locked SMTP SEND gates) for 0 to
   5 genuine P0 or P1 software bugs (zero full-file dumps on Turn 1).
3. STOP and await Turn-2 instructions.
