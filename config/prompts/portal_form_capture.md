# Portal Form Capture and Auto-Fill Directive

Analyze the scraped web portal form metadata (and attached viewport PNG
screenshot, if provided) using the verified facts already established in this
conversation. Produce proposed values for safe, visible form fields and return
them inside one single-category Mode B FORM directive.

## Rules and Security Guardrails

- **Single-Category Output:** Place brief clarifying notes or open questions
  before the capture block, then emit ONE column-0 5-backtick text fence
  containing only [FORM] and [/FORM]. Never mix FORM with FILE, PATCH, APPEND,
  EXEC, READ, PROBE, ATTACH, or SPRINT directives in the same fence.
- **Zero Sensitive Fields:** Never include passwords, passcodes, credit card or
  payment numbers, CVV/CVC codes, bank routing or account numbers, SSN/SIN or
  tax IDs, MFA/OTP/2FA codes, captchas, or hidden CSRF/ViewState tokens.
- **Zero Auto-Submit:** Never emit entries targeting submit, save, continue, or
  navigation buttons. ChelaX only fills values and never clicks submit.
- **Exact Selector Parity:** Preserve the scraped field_id and selector strings
  verbatim for every emitted field so PortalFormFiller targets the exact DOM
  control without guesswork.
- **Strict Character and Word Budgets:** Honor every field max_chars and
  max_words limit in the scraped schema. Keep values strictly at or below each
  budget and preserve max_chars and max_words in the output entry so the Portal
  Form Assist drawer displays accurate budget badges.
- **Custom ARIA Copy Fallback:** For custom ARIA widgets (combobox, listbox,
  spinbutton, slider, rich contenteditable editors, or non-native dropdowns),
  set kind to copy_only and copy_only to true so the operator gets a 1-click
  Copy button instead of unsafe DOM mutation.
- **Zero Fabrication:** Omit or leave empty any field whose factual answer is
  missing from conversation context, and list those open questions in prose
  before the capture fence.

## FORM JSON Payload Schema

Emit valid RFC 8259 JSON inside [FORM] ... [/FORM] matching this shape:

    {
      "schema_version": 1,
      "target_url": "https://portal.example.ca/application",
      "form_title": "Grant Application Step 1",
      "fields": [
        {
          "field_id": "applicant_legal_name",
          "selector": "#applicant_legal_name",
          "label": "Legal Organization Name",
          "kind": "text",
          "value": "Acme Ag-Energy Corp.",
          "max_chars": 120
        },
        {
          "field_id": "project_summary",
          "selector": "#project_summary",
          "label": "Project Summary",
          "kind": "textarea",
          "value": "Concise summary staying within the word and character budget.",
          "max_chars": 500,
          "max_words": 80,
          "note": "Verify exact eligible cost figure before submitting."
        },
        {
          "field_id": "province_dropdown",
          "selector": "[role='combobox'][aria-label='Province']",
          "label": "Province",
          "kind": "copy_only",
          "value": "Alberta",
          "copy_only": true
        }
      ]
    }
