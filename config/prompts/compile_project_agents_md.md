# Deterministic Compiler Prompt: Regenerate Project docs/AGENTS.md

Compile a dense, machine-targeted constraint sheet for
{{PROJECT_NAME}}/docs/AGENTS.md strictly from the attached governance sources:

- Root AGENTS.md (do NOT repeat generic workspace rules unless specialized)
- {{PROJECT_NAME}}/docs/DESIGN.md
- {{PROJECT_NAME}}/docs/DECISIONS.md (if present)
- {{PROJECT_NAME}}/docs/IMPLEMENTATION.md
- {{PROJECT_NAME}}/docs/INTERFACE.md
- {{PROJECT_NAME}}/Makefile, {{PROJECT_NAME}}/.gitignore, and root .gitignore

## Mandatory Output Constraints (Verified by ProjectPromptRegistry Unit Tests)

1. Byte Ceiling: Total UTF-8 file size MUST be <= 2,500 bytes (<= 2.5 KB),
   while root AGENTS.md is capped at <= 25,600 bytes (25 KB) and project sheets
   enforce an 8,000-byte hard verifier ceiling.
2. Line Width: Every line MUST wrap on word boundaries at <= 80 characters,
   with one blank line before and after headings and before lists.
3. Zero Ornamental Typography: Zero inline backticks, zero em-dashes, zero bold
   around filenames, paths, identifiers, or CLI flags, and zero raw HTML5 tag
   brackets in prose or list items.
4. 100% Model-Agnostic, Make-Clean, & Port-Aligned: Include zero Gemini-Web,
   Claude, or local-farm transport boilerplate; capture strictly
   project-specific architecture, safety gates, Tracked vs. Gitignored artifact
   boundaries (with mandatory .gitignore updates alongside new runtime, build,
   or secret files), Zero-Variable Makefile Target Law compliance (concise verb
   targets and %-pattern rules; ban PROJECT= and ARGS= wrappers), canonical
   local BorgWebServer ports when applicable (7701 hcip, 7702 hays75, 7703 rfq,
   7704 qs, 7705 metamedia, 7706 audiox, 7707 todo, 7708 metafin), data/schema
   rules, CLI contracts, and canonical UI labels.
5. Output Format: Emit one column-0 5-backtick text capture block containing
   [FILE:{{PROJECT_NAME}}/docs/AGENTS.md] ...
   [/FILE:{{PROJECT_NAME}}/docs/AGENTS.md].
