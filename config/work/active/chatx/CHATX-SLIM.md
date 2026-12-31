# WORK-ITEM: CHATX-SLIM -- Post-Pilot ChatX Refocus, Multi-Web Adapter & Docs

- id: CHATX-SLIM
- kind: refactor
- status: ready
- touch_projects: chatx, tasks, qs
- after: GCAL-BENCH, BRIDGE-EXEC-LOG
- hold_until: none
- urgency: 3
- impact: 4
- effort: M
- est_files: 12
- homomorphism: low
- ambiguity: low
- modality: hybrid_codemod_tail
- modality_rationale: Retire/freeze browser code-sprint bloat post-pilot while preserving browser-unique HUD capabilities and porting governance ADRs

## 1. Mandatory Deliverables

1. **Freeze/Retire Unattended Browser Code-Sprint Loop:** Once GCAL-BENCH and
   MXY-MCP-HOOKS confirm native agy + local-farm coding parity, archive/retire
   multi-batch browser-DOM SprintController background keep-awake and chip-retry
   machinery (leaving interactive QuarantineView.ENABLE_QUARANTINE_OVERLAY_UI
   off unless redesigned) so chatx stays lightweight and resilient to DOM churn.
2. **Refocus on Browser-Unique Capabilities & Multi-Chatbot Harvesting:**
   Preserve and polish human-confirmed `mode=stage` pack/prompt staging, KV
   Guard, MFA-authenticated external grant/vendor Portal Form Assist (FORM),
   human-gated OPSEC EMAIL_READ/EMAIL_DRAFT cards, 1-click Mode B apply, and
   WebChatSiteAdapter conversation/thinking harvesting into qs across Gemini Web
   (updating picker catalog support for Helium, Argon, Neon, and Carbon),
   Claude Web, ChatGPT Web, and Grok Web.
3. **Post-Split Governance Doc Sync (tasks + chatx):** Port Turn-3 ADRs
   D-TODO-04..06 (12 modalities, federated work cards, sub-180k rotation, direct
   GCal sync) into post-split tasks/docs/{DESIGN,DECISIONS}.md and scrub
   residual pre-split gemx/todo path references in chatx/docs/*.md.
