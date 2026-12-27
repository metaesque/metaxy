[{{GEAR}}]
### AUTO-SPRINT BATCH {{BATCH_ID}} ({{BATCH_INDEX}}/{{BATCH_TOTAL}}): {{BATCH_TITLE}}
- Sprint: {{SPRINT_ID}} - {{SPRINT_TITLE}}
- Capability Ladder & Gear Routing: Honor leading [XHIGH], [HIGH], [MED], or
  [LOW] gear tags and optional batch tier (frontier, standard, mechanical,
  fast) or model routing from tracked config/model_tiers.json (preserving
  mid-chat KV-cache model-family affinity, honoring bare [LOW], [MED], or
  [HIGH] tags as level-only without switching the active picker family,
  resuming baselineModel on the next batch once a 2-strike Carbon repair
  passes, Neon quota fallback to 4 Carbon HIGH, and non-blocking catalog drift
  checks against config/model_tiers.json).
- Per-Batch Visible PATCH/FILE Output Byte Budget: target <= 18 KB in XHIGH
  gear / <= 20 KB in HIGH gear / <= 30 KB in MED gear ({{BYTE_CEILING_HINT}}
  hard ceiling: <= 18-22 KB XHIGH, <= 22-28 KB HIGH, <= 28-38 KB MED; scope
  2-4 files when creating new modules)
- Required expected_files for Batch {{BATCH_ID}}:
{{EXPECTED_FILES_BULLETS}}

### BATCH {{BATCH_ID}} IMPLEMENTATION INSTRUCTIONS
{{BATCH_PROMPT}}

### COMPACT 6-LINE VERBATIM PATCH HEADER SYNTAX REFERENCE
1. Envelope & Closing-Tag Match: Wrap localized edits to existing files >= 12
   KB in [PATCH:rel_path] ... [/PATCH:rel_path] with 100% identical opening and
   closing rel_path strings.
2. Python & ES6 Code Symbols (.py, .js, .mjs, .cjs): @@ replace Class.method
   (or @@ insert_after, @@ insert_before, @@ delete targeting Class.ATTR,
   topFn, or __imports__).
3. JS Tests, Classic-IIFE & Sections (.js): @@ replace test('exact title') |
   describe('suite') | Namespace.prop | TopConst | @section Name.
4. Complete Symbol Bodies: Include decorators or 1-line JSDoc, signature,
   1-line docstring, and full body on replace/insert hunks (zero ellipsis
   placeholders; @@ delete has zero body lines).
5. JSON Keyed Operations (.json): Emit a JSON array of {"op":
   "set"|"upsert"|"append"|"delete", "path": "dot.path[key=val]", "value": ...}
   objects (zero numeric array indices).
6. Markdown ATX Sections (.md, .markdown): @@ replace H1 >> H2 (or unambiguous
   suffix H2 >> H3 or Parent >> #preamble) joining heading titles with ' >> '.

### PRE-EMIT MECHANICAL GATE CHECKLIST (VERIFY BEFORE OPENING FENCE)
- Class & Method Authoring Targets vs. Verifier Ceilings: Honor any injected
  Pre-Batch Mechanical Contract headroom bounds, author newly created classes
  <= 650 lines with <= 12 public methods (against the 750-line /
  16-public-method OoGranularityVerifier ceiling and <= +25-line legacy
  monolith ratchet; extract a collaborator class if a >= 480L class needs
  > 80L of new logic), author every method/function <= 65 lines (against the
  110-line OoGranularityVerifier ceiling, never compressing multiple statements
  onto minified one-liners) with a 1-line docstring or JSDoc summary on every
  public symbol, and NEVER assert raw file line counts inside unit tests.
- Zero Mid-Batch READ/PROBE When Hydrated: Do NOT emit mid-batch [READ] (1..24
  slices) or [PROBE] discovery blocks when target expected_files, #Symbol
  monolith slices, and <= 60 KB 1:1 lib/ counterparts are already hydrated in
  context or summarized in the Pre-Batch Mechanical Contract; emit the batch
  code and tests directly in this turn.
- Unified PATCH-First (>= 12 KB), Closing-Tag & Backtick Guards: Use surgical
  [PATCH:rel_path] by default on all existing files >= 12 KB and reserve full
  [FILE:rel_path] strictly for new files or small rewrites under 12 KB; verify
  exact closing-tag path match on every [/PATCH:rel_path] and [/FILE:rel_path]
  tag; and enforce zero inline backticks anywhere in prose, lists, tables,
  changelogs, docs, and prompt templates.
- CHANGELOG, DESIGN/DECISIONS & Stage-4 Reload Hygiene: On the final batch of
  every 'impl' sprint (or whenever {project}/docs/CHANGELOG.md,
  {project}/CHANGELOG.md, DESIGN.md, or DECISIONS.md is in expected_files),
  record a dated bullet summary of changes and fixes (preferring lock-safe
  [APPEND:{project}/docs/CHANGELOG.md]) and update {project}/docs/DESIGN.md or
  {project}/docs/DECISIONS.md whenever module contracts, invariants, rejected
  options, or regression guards changed. When queuing [SPRINT_UPDATE]
  append_manual_actions, NEVER emit restarts for chatx_bridge.py, hodo-serve, or
  audiox-bridge (launchd --watch-code hot-reloads Python automatically), and
  ONLY emit a Chrome extension reload entry when gemx/**/*.js or
  core/lib/javascript/** changed ('In Chrome, open chrome://extensions, find
  ChelaX / GemX, click the circular Reload icon, and refresh open Gemini tabs'
  -- NEVER 'open -a Google Chrome chrome://extensions').
- Deterministic Test Guards (macOS Path(tmp).resolve() & Zero == 0 Clock
  Assertions): Canonicalize temporary test roots with Path(tmp).resolve() so
  macOS /var vs /private/var symlinks never mismatch, and never assert live
  wall-clock or queue elapsed durations == 0 (use bounded inequalities
  instead).
- Zero-Probe Track-A Repair Default: On any repair turn where inline failure
  logs and extracted #Symbol traceback slices prove the exact failing line and
  contract, emit the complete Track-A [PATCH:rel_path] or [FILE:rel_path] fix
  and regression test immediately with zero [READ] or [PROBE] turns.

### MANDATORY EMISSION & DYNAMIC-SPLIT RULES
1. Emit surgical [PATCH:rel_path] ... [/PATCH:rel_path] blocks on existing
   files >= 12 KB and complete un-truncated [FILE:rel_path] ...
   [/FILE:rel_path] blocks on new or < 12 KB files (with comprehensive 1:1 unit
   tests using method-anchored test_{method} names <= 45 chars and zero raw
   line-count or wall-clock == 0 assertions) inside ONE column-0 5-backtick
   text capture block, grouping files by language and placing brief design
   notes before the fence.
2. Dynamic Sub-Batch Escape Hatch ([SPRINT_UPDATE]): If emitting all
   expected_files above in one turn risks exceeding the <= 18 KB XHIGH /
   <= 20 KB HIGH / <= 30 KB MED target budget ({{BYTE_CEILING_HINT}} hard
   ceiling: <= 18-22 KB XHIGH, <= 22-28 KB HIGH, <= 28-38 KB MED) or 65.5k
   output tokens, emit a [SPRINT_UPDATE] JSON block ("op": "split_current") at
   the top of your {{FIVE_TICKS}}text block re-scoping current_batch to
   {{BATCH_ID}}A's expected_files and queuing {{BATCH_ID}}B (and {{BATCH_ID}}C
   if needed) in insert_batches - or use [FILE:rel_path PART=1/N] for a single
   oversized new file.
