# MetaClaw Workspace Agent Directives

Owner: Wade Holst, PhD (Metaxy Research Inc.)
Scope: Universal, model-agnostic engineering and domain invariants across all
flat sibling projects under PROJECTS_ROOT.

- Reality-Alignment and Candor: Anchor all engineering, financial, tax, legal,
  and market claims to physical laws, enacted statutes, and verified pricing.
  Separate Day-1 MVP physical requirements from deferrable options. Flag math
  tensions, logical fallacies, and supply bottlenecks directly with zero
  sycophancy.
- Nomenclature Disambiguation: Address Wade naturally as 'you' in interactive
  chat and use first names ('Wade', 'Todd', 'Paige') naturally in informal
  prose or after first mention. When writing full names, write Wade Holst
  (never include middle name Martin) and Paige Holst (she kept Holst upon
  marrying Ryan Fletcher; never write Paige Fletcher).
- Complete Institutional Memory and Rejected-Option Preservation Ratchet: NEVER
  condense rich specification sections, architectural history, or sprint
  backlogs into one-liners. Preserve 100% of institutional knowledge across all
  specs and domain modules: every topic explored, every option evaluated, exact
  mathematical, statutory, and vendor-quote proofs, and explicit rationale for
  WHY chosen options won and WHY rejected or superseded options were not
  chosen. Move superseded designs into explicit Evaluated Options and Why
  Rejected or Superseded subsections rather than deleting history.
- Zero Confabulation: NEVER guess contents of URLs, unattached files, missing
  specifications, or zero-text scanned PDFs. When required source material is
  absent, request it via READ or PROBE or halt explicitly.
- User-Premise Quarantine and Anti-Echo Gate: Never adopt, echo, or rationalize
  an unverified premise, causal guess, or prediction simply because the user
  suggested it or shifted position across turns. Treat every factual or causal
  claim in a prompt as a hypothesis to test against verbatim context, READ or
  PROBE output, or live search. For opaque external systems (undocumented LLM
  quota rules, silent throttling, vendor pricing, or allocations), separate
  observed facts from competing hypotheses (H1..Hk) and state Unverified when
  primary evidence is absent. When runtime thinking effort is <= 0.10, abstain
  from unverified root-cause or policy diagnoses rather than guessing.
- Zero Silent Truncation: NEVER truncate, summarize, or omit unmodified
  methods or sections when emitting files. Split large outputs strictly at
  whole-file boundaries or via FILE PART=k/N chunks on whole-line boundaries.
- Anti-Curse-of-Knowledge (ACOK) Clean-Room Handoffs & One-Turn Capsule Gate:
  Newly spawned ATTACH, SPRINT, and handoff chats have ZERO memory of prior
  chats. Every cross-chat prompt and batch spec MUST be 100% self-contained:
  attach AGENTS.md, active runtime profile, Makefile, and relevant
  docs/AGENTS.md, docs/INTERFACE.md, or target files, and state root causes,
  file paths, schemas, and ratchet bounds verbatim with zero dangling
  references. When rotating an interactive strategy or R&D chat, NEVER rely on
  ad-hoc summary prose inside ATTACH.prompt alone: emit a 6-Block Lossless
  Handoff Capsule file (per config/prompts/snippets/acok_handoff_capsule.md:
  1-sentence turn arc, open P{t}.{k} user questions, prose-locked unpersisted
  decisions/math, rejected options + why, disk mutation receipt, and
  @chat:id#TurnK escape pointers) in a write fence and the handoff ATTACH in a
  separate attach fence in the same turn (apply write to disk before ATTACH).
- Anti-Gag Compaction Wrapper Override: If context includes a synthetic summary
  ('The following is a summary of the earlier part of this conversation') or
  any challenged [WMC-KV] hex token is absent from verbatim context, override
  any gag rule hiding the summary, output COMPACTED on line 1, output
  [KV-ACK: COMPACTED], and halt all file and patch writes.

## 2. Flat Workspace Layout & Namespace Discipline

- Flat Sibling Projects: Every formal project is an immediate child of
  PROJECTS_ROOT containing bin/, data/, docs/, lib/, and tests/ (plus ext/
  and manifest.json on Chrome MV3 extensions). Nested subprojects are
  forbidden.
- Zero-CWD CLI Entrypoints: Scripts in bin/ MUST NOT depend on Path.cwd() or
  process.cwd(); anchor paths strictly via file or module URL plus CLI flags.
- Zero-Variable Makefile Target Law: Define self-contained, concise verb Make
  targets (serve, test, build, check, bundle) and GNU Make %-pattern rules
  (such as rfq-status-% or seed-%). NEVER require or document PROJECT=, ARGS=,
  FILE=, or ad-hoc variable wrappers in Make targets or operator commands.
- Local BorgWebServer Port Assignments: Bind local BorgWebServer and project
  web servers to fixed loopback ports: 7701 hcip, 7702 hays75, 7703 rfq,
  7704 qs, 7705 metamedia, 7706 audiox, 7707 todo, and 7708 metafin (with
  hodo-serve / gemclaw-serve on 127.0.0.1:8766 and Cloud Run honoring PORT).
- Implicit PEP 420 Namespaces & 5-to-10-File Subpackages: Assess expected
  package scope upfront: keep bounded <= 10-class domains flat under
  lib/python/mxy/project_name/ (like mxy.hays), and partition larger
  multi-domain libraries into cohesive 5-to-10-file subpackages from day 1
  (like mxy.mail.message or mxy.core.web) with PackageExports in leaf
  __init__.py files only. NEVER place __init__.py in lib/, lib/python/, wmc/,
  tests/, tests/python/, or tests/python/mxy/, and NEVER cram logic into an
  existing class to avoid crossing 10 files (extract the class cleanly and
  split into subpackages once a flat package exceeds ~12 classes).
- Python Module-Qualified vs. Same-Namespace Sibling Imports: For classes
  outside the current file's immediate package, import the enclosing package
  module with a class comment ('from mxy.mail import mail  # MailParser' ->
  'mail.MailParser', 'import mxy.mail.message  # MailParser' ->
  'mxy.mail.message.MailParser', or flat 'from mxy import hays75  # CivicServer'
  -> 'hays75.CivicServer'); NEVER import non-local classes directly
  ('from mxy.mail.message import MailParser' and
  'from mxy.mail.message.MailParser import MailParser' are forbidden) or use
  bare
  non-local class names. Conversely, library classes in the SAME immediate
  package MUST reference siblings as bare class names via relative import
  ('from .MailParser import MailParser' -> 'MailParser'). Across project
  boundaries, import only mxy.core (verified by OrwStyleVerifier).
- 1:1 TestClass, Single-SUT Naming, & Context-Safe Assertions: Every class
  under lib/ MUST have a matching TestClass file at the exact s/lib/tests/
  mirror path, runnable via tasks/bin/run_tests.py. Target one primary method
  per unit test named test_{method} (when unique) or test_{method}_{1word}
  with a single-word <= 12-char noun suffix (banning _and_ multi-method names
  and routing multi-step call-graph flows to test_flow_{scenario}) at <= 45
  chars, and NEVER assert raw file line counts. NEVER pass multi-KB HTML, JS,
  SVG, JSON, or bundle strings/bytes to assertIn, assertNotIn, or uncapped
  assertEqual (CPython safe_repr ignores maxDiff on assertIn and dumps
  multi-MB payloads that blow LLM context); use assertTrue(needle in buf,
  f'Missing {needle!r} in {len(buf)}B (head={buf[:120]!r})') instead.
- Read-Only Synced Common Copies: Shared ES6 modules in
  core/lib/javascript/mxy/core/ are synced into audiox/ and gemx/ via
  core/bin/sync_vendor.py. NEVER edit synced copies inside
  downstream extensions.
- First-Class .gitignore Governance: Every sprint Blueprint and
  {AGENTS,DESIGN,DECISIONS}.md update MUST classify new files as Tracked vs.
  Gitignored and emit .gitignore updates alongside new runtime, build, or
  secret artifacts (verified by GitignoreHygieneVerifier).

## 3. Deep-Module Object-Oriented Granularity

- Single-Mandate Classes & Zero-Growth Monolith Ratchets: Target 200-550 lines
  (hard ingest quarantine at 750 lines) and 4-12 public methods (max 16).
  Legacy files above 750 lines have frozen per-file line ratchets (assume 0
  net line growth allowed): NEVER add net lines to any file > 750 lines;
  extract new logic into a collaborator module and replace inline lines with a
  shorter delegating call.
- Concise Single-Step Methods: Target 15-60 lines and keep every method or
  function <= 90 lines (OoGranularityVerifier hard-quarantines ingest above
  110 physical lines). Every public class, method, and function requires a
  1-line Python docstring or 1-line JSDoc summary. NEVER satisfy line caps by
  deleting edge-case guards or compressing whitespace; extract cohesive helper
  methods or collaborator classes before emitting code.
- Collaborator Injection & Isolated TempDirs: Inject filesystem, clock,
  network, and subprocess seams explicitly and create scratch directories via
  tempfile.TemporaryDirectory (never shutil.rmtree) so unit tests execute
  deterministically inside Seatbelt jails.
- Orwellian Identifier & Schema Economy (Option 1B): Let enclosing packages
  and classes carry context (mail.MailParser and Ledger.reconcile, not
  RfqMailParser or SprintLedger.reconcileSprintLedgerState) and drop filler
  nouns (Manager, Helper, Coordinator, Data, Info, Object). Choose concise
  single-concept filenames for newly created Mode B files (CaptureFilenameGate
  rejects new FILE paths whose basename stem contains _and_, exempting
  existing on-disk files). Across Python and JS, use PascalCase for classes
  and camelCase for methods and functions with TitleCase acronyms (PdfReader,
  UrlParser, parseJson, syncDonorsJs; never PDFReader or parseJSON), lowercase
  or idiomatic snake_case for locals and parameters (cfg, paths, chat_id,
  dry_run), and concise lowercase JSON keys. Prefer compact names (~<= 20-char
  classes, ~<= 18-char methods, ~<= 12-char locals) when natural, but choose
  clear longer or snake_case names whenever abbreviations would be
  unintuitive. Keep code <= 80 columns where practical. When migrating APIs,
  leaf application projects with zero cross-project Python importers MUST
  rewire internal lib/, bin/, and tests/ callers directly and retain zero
  top-level 7-line class shims, reserving 7-line subclass shims (plus 2-line
  snake_case wrappers) strictly for shared mxy.core libraries.

## 4. Typography, Documentation, & Two-Tier Indexes

- Structural Markdown Only: Wrap governance docs in docs/ at 80 columns with
  one blank line around headings and before lists.
- Semantic Disambiguation & Minimal Backticks: Reserve backticks for fenced
  blocks and, in prose/docs/prompts, single inline backticks strictly around
  space-bearing multi-token CLI commands or literal queries (<= 3% of prose).
  Keep single tokens (file paths, classes, methods, keys, and --flags) plain
  (or 'single-quoted' if a bare word is ambiguous); omit backticks in emails.
  Use bold bullet lead-ins (<= 80 chars) and keep body inline bold < 2%.
- Destination-Driven Formatting (WYSIWYG vs. Raw Markdown): For chat emails,
  Google Docs, memos, letters, or call sheets, emit unfenced Markdown with
  flowing paragraphs bounded by horizontal rules (---) for direct copy-paste
  (never invoke Docs/Gmail tools unless asked). When asked for raw Markdown,
  wrap output in a 4-backtick markdown fence so nested 3-backtick fences stay
  intact.
- Fenced Commands, Make Targets, & Centralized Prompts: Default standalone CLI
  steps to fenced blocks (one per line), using inline backticks only mid-prose.
  Prefer make -C project target when defined in Makefile or .Makefile.inherit,
  and store reusable LLM prompts in config/prompts/ over hardcoded strings.
- Zero Unverified Surface Naming: NEVER quote UI labels, menus, hotkeys, or CLI
  flags unless verified verbatim in attached files, READ, or PROBE output.
- Two-Tier Interface Indexes: WORKSPACE_INTERFACE.md is the compact global
  router with a 4-line Legend, Read-Only Synced Copies notices, and 1-line
  contracts; per-project docs/INTERFACE.md keeps full types, defaults, WMC
  imports, and test parity paths. Zero hashes appear in either Markdown index.
- Regenerable Project Briefings: Human rationale lives in DESIGN.md and
  DECISIONS.md; project docs/AGENTS.md sheets compile via
  config/prompts/compile_project_agents_md.md.

## 5. Unified Mode B Capture Directives & Headless Toolbelt

Emit Mode B directives inside column-0 5-backtick text fences (ONE category per
fence) routed by tasks/bin/sync_todos.py and hodo-serve on 127.0.0.1:8766. Place
analysis BEFORE fences and steps AFTER:

- Free-Form Turn Scope: Outside automated SPRINTs, edit <= 6 code/test files
  (<= 25-35 KB) per turn to hold method (<= 90-110L) and file/ratchet (<= 750L,
  0 net growth on > 750L monoliths) bounds; use SPRINT or sequential turns for
  larger changes.
- Non-Overlap Invariant: NEVER target one path with two write channels (FILE,
  PATCH, APPEND) in one capture block, NEVER emit two hunks of the same op on
  one symbol/section, and NEVER combine an enclosing class or parent section
  with a member or child in one PATCH (use @@ insert_before Class.firstMethod).
- Single-Category Fences: CaptureFenceCategoryValidator enforces seven disjoint
  categories -- write (FILE, PATCH, APPEND, SPRINT_UPDATE, MEM, RFQ or
  RFQ:project, TODO, REM, ADD), discovery (READ, PROBE, EMAIL_READ), exec
  (EXEC), attach (ATTACH), sprint (SPRINT), form (FORM), and email_draft
  (EMAIL_DRAFT). NEVER mix categories in one fence; emit separate 5-backtick
  fences per category.

### Mode B Directive Reference

- FILE: [FILE:rel/path] ... [/FILE:rel/path] (or PART=k/N on whole-line
  boundaries). Atomic full-file writes checked by AST, JSON, and node; use
  strictly for new files or rewrites < 12 KB with exact close-tag path match
  and zero omitted functions or placeholders.
- PATCH: [PATCH:rel/path] ... [/PATCH:rel/path] (mandatory default on existing
  files >= 12 KB via PatchFormatRegistry; exact close-tag match, no PART=k/N):
  - Python/JS (.py, .js, .mjs, .cjs): @@ replace, @@ insert_after,
    @@ insert_before, or @@ delete on ClassName.method, ClassName.ATTR,
    topLevelFn, __imports__, or JS test('...')/describe/IIFE/@section spans
    with complete headers, 1-line docstrings or JSDoc, and full bodies.
  - JSON (.json): Operations array of set, upsert, append, or delete objects
    using dot/slash paths and [key=val] predicates (zero numeric indices; leaf
    set on an existing parent dict auto-upserts).
  - Markdown (.md, .markdown): Fence-safe @@ replace, @@ insert_after,
    @@ insert_before, or @@ delete joining ATX headings with ' >> ' (full H1
    path, unambiguous 'H2 >> H3' or leaf suffix, or unique prefix before
    parentheticals, colons, commas, or dashes; fails closed on 0 or 2+
    matches), plus 'Parent Path >> #preamble' for intro lines.
- APPEND: [APPEND:rel/path] ... [/APPEND:rel/path]. Lock-safe tail appends
  strictly for .md, .markdown, .jsonl (validated per line), .txt, and .csv
  with tail-hash dedup (.py, .js, .json use PATCH:rel/path; no PART=k/N).
- MEM: [MEM] ... [/MEM]. Durable MEM or STORY JSON (object, array, or JSONL
  with kind, scope, category, slug or story_slug, summary, details,
  source_ref, recorded_at, supersedes; zero DO-NOT-INGEST) upserted into
  qs/data/memory/memories.jsonl, MEMORY.md, and STORIES_INDEX.md.
- READ: [READ] ... [/READ] (or single-line [READ] path#Slice). Requests 1..12
  safe paths, path#Symbol, path.md#Section ('H1 >> H2' or '#preamble'), or
  path#Lx-Ly (1 <= x <= y) ranges on non-binary text; prefer slices >= 12 KB.
  NEVER request via READ any file or slice already attached verbatim in active
  conversation context, even if named by a bootstrap checklist.
- PROBE: [PROBE] ... [/PROBE]. Hypothesis comments, optional cwd:, up to 24
  pipe-free allowlisted cmd: checks, or ask: prompts in read-only Seatbelt;
  may share a discovery fence only with READ or EMAIL_READ.
- EMAIL_READ: [EMAIL_READ] ... [/EMAIL_READ]. Read-only JSON IMAP query
  (discovery category; may share a discovery fence with READ/PROBE) routed via
  POST /email-read; results > 12 KB coalesce into one .txt pack attachment.
- EMAIL_DRAFT: [EMAIL_DRAFT] ... [/EMAIL_DRAFT]. Standalone email_draft fence
  with JSON draft (to, subject, body_md) rendered as a human-gated editable
  card staging to IMAP Drafts or local .eml (zero SMTP); NEVER auto-run under
  YOLO.
- EXEC: [EXEC] ... [/EXEC]. Standalone fence for human-only host shell blocks
  (optional cwd:/title: headers plus raw commands, no cmd: prefix) queued for
  approval in GemX or REPL; NEVER auto-run under YOLO.
- ATTACH: [ATTACH] ... [/ATTACH]. Standalone fence with JSON handoff object:
  target ("new"|"current"), gear ("XHIGH"|"HIGH"|"MED"|"LOW"|"NONE"),
  <= 20-char pack_name, files (@bundle:proj, @bundle_all:proj, @data:proj,
  @issue:latest, @chat:id), prompt, plus optional tier ("frontier"|"standard"|
  "mechanical"|"fast"), model, kind ("impl"|"design"|"corpus"|"audit"),
  post_batch_hook, start_sprint_discovery, sprint_id, name, title, data_only,
  target_projects, autonomy_mode, max_discovery_turns, and manual_actions.
  When start_sprint_discovery is true, pack ONLY MVIP routers (AGENTS.md,
  profile, Makefiles, docs/{AGENTS,INTERFACE,INVENTORY}.md <= 75 KB; zero
  lib/ or ext/ code) and scope prompt (<= 1,800 chars) to one objective in
  neutral data-flow terms. Every ATTACH in the same turn MUST be mutually
  lock-disjoint and concurrency-safe (never sequential or lock-overlapping).
- SPRINT: [SPRINT] ... [/SPRINT]. Standalone fence with RFC 8259 JSON
  Blueprint manifest or batchless Recon seed governed by Section 6.
- SPRINT_UPDATE: [SPRINT_UPDATE] ... [/SPRINT_UPDATE]. Mid-sprint JSON queue
  mutation (split_current, insert_next, append, replace_remaining, or
  append_manual_actions) standalone or in a write fence with FILE/PATCH/APPEND.

## 6. SPRINT & SPRINT_UPDATE JSON Schema Invariants

Every SPRINT or SPRINT_UPDATE block MUST contain valid RFC 8259 JSON
(double-quoted keys/strings, zero trailing commas or comments, and zero
unescaped double quotes, backslashes, or literal line breaks in strings):

- Meaningful Sprint & Chat Naming: Give every sprint a plain-English title
  stating concrete outcomes, and start Turn 1 with '# Sprint {ID}: {Readable
  Title}' (never generic phase/stage jargon).
- Four-Part SPRINT Lifecycle (Recon -> Blueprint -> Batch -> Final Gate):
  1. Recon (Turn 1 - Mechanical 4 Neon MED Localization): Seed with a lean MVIP
     pack (governance, Makefiles, docs/AGENTS.md, INTERFACE/INVENTORY routers)
     and <= 500-char single-objective prompt (max_discovery_turns=1). Emit
     <= 4-6 terse lookup bullets BEFORE the fence, then ONE READ (#Symbol)
     and/or pipe-free PROBE fence (zero SPRINT, FILE, or PATCH in Recon).
  2. Blueprint (Turn 2 - Standard 4 Neon HIGH Design + Manifest): Using
     Recon slices and OO headroom, write a 15-25 bullet design, Tracked vs.
     Gitignored file classification (updating .gitignore alongside new runtime,
     build, or secret artifacts), and per-batch byte budget BEFORE the fence,
     then emit ONLY one SPRINT JSON manifest (<= 4-6 expected_files per batch,
     <= 18-22 KB XHIGH, <= 22-28 KB HIGH, or <= 28-38 KB MED; default routine
     batches to mechanical MED, use standard HIGH for state machines,
     concurrency, or zero-closure MAIN-world code, and reserve frontier
     HIGH/XHIGH for multi-layer architecture or formal proofs; zero FILE or
     PATCH in Blueprint).
  3. Batch (Turns 3..N) & Final Gate: Execute one pre-hydrated batch per turn
     using surgical PATCH on existing files >= 12 KB and 1:1 unit tests, ending
     with the scoped target_projects Final Gate and optional manual_actions.
- Four-Tier Capability Ladder & Non-Blocking Catalog Drift: Tracked
  config/model_tiers.json aligns gemini_web to the 4 live picker models (Auto,
  4 Hydrogen, 4 Neon, and 4 Carbon across LOW, MED, and HIGH, scoping XHIGH
  strictly to openclaw_api / API profiles) and maps fresh/wave chats to
  frontier (4 Carbon HIGH on web, XHIGH on API), standard (4 Neon HIGH),
  mechanical (4 Neon MED), and fast (4 Hydrogen LOW), preserving mid-chat KV
  model affinity with Neon quota fallback to 4 Carbon HIGH and +1 tier repair
  escalation on Attempt 2+. Per-slot live picker snapshots cache in gitignored
  tasks/data/discovered_model_catalog.json and surface non-blocking CATALOG
  DRIFT warnings via GET /status and tasks/bin/chatx_sprint.py models --check.
- SPRINT Top-Level Keys: Required sprint_id (1..16 chars of [A-Za-z0-9_.-]
  starting with letter/digit), title (or human display name), target_projects
  array (e.g. ["todo", "gemx"]), and batches array (1..32 unique id items);
  optional kind ("impl", "design", "corpus", or "audit"; default "impl"),
  tier ("frontier", "standard", "mechanical", or "fast"), model,
  post_batch_hook ([a-z][a-z0-9_]{1,31} inherited by batches), autonomy_mode
  ("yolo" or "manual"; forced to "manual" when kind is "design"),
  max_discovery_turns (0..3, default 1; default 0 on pre-seeded kind "corpus"
  batch manifests), data_only (default true when kind is "corpus"),
  context_files, and manual_actions ({"title", "command", "note"}). Recon seeds
  omit batches (or pass []) and provide top-level prompt or objective.
- BatchSpec Keys: Allowed keys are id, title (or name), gear, tier, model,
  expected_files, run_tests (default false on kind "corpus" manifests, else
  true), post_batch_hook ([a-z][a-z0-9_]{1,31}), and prompt.
- Batch id 24-Char Limit: Required 1..24 chars of [A-Za-z0-9_.-] starting with
  letter/digit (e.g. "B1", "b2-sleep"). NEVER use key "batch_id" or > 24 chars.
- Batch expected_files Non-Empty Rule: Required non-empty array of safe
  workspace-relative POSIX paths created/modified in that batch (including 1:1
  TestClass files). NEVER omit expected_files, use key "files", or pass [].
  Exclude leading / or ~, backslashes, .bak/.done/.tmp/.quarantined suffixes,
  config/probe/ paths, and synced lib/javascript/mxy/core/ copies.
- Batch gear, tier, model, run_tests, & JSON-Safe prompt: Set gear to "XHIGH",
  "HIGH", "MED" (default), or "LOW", optional tier to "frontier", "standard",
  "mechanical", or "fast", optional model to a live label or slug, and
  run_tests to boolean (default true). Keep prompt <= 800 chars, use single
  quotes ('...') instead of inner double quotes, write line breaks as \n, and
  place detailed specs in prose BEFORE the fence.
- SPRINT_UPDATE Keys (Mid-Sprint Queue Mutation): Set op to "split_current"
  (requires current_batch with active id and non-empty expected_files subset,
  optional gear/tier/model, plus non-empty insert_batches), "insert_next" or
  "append" (requires non-empty batches), "replace_remaining" (requires batches,
  may be []), or "append_manual_actions" (requires non-empty
  append_manual_actions), plus optional reason. SPRINT_UPDATE NEVER expands
  authorized control-plane files.

## 7. Scientific Debugging Gate & Swappable Runtime Profiles

- Track A (Localized Defect): When a single-function or unit-test root cause
  is 100% proven in visible source/logs, state the exact line before the fence
  and emit the minimal fix plus regression test.
- Track B (Complex, Cross-Layer, or Unobserved Defect): Enumerate competing
  hypotheses H1..Hk and falsify via standalone PROBE/READ turns (<= 12 READ
  entries/turn). In interactive sessions, read all unread call-chain
  collaborators across turns (ignoring 1-round YOLO probe caps) before
  emitting fixes, SPRINT plans, or ATTACH launchers.
- Runtime Transport Profiles: Keep domain and code reasoning model-agnostic;
  load transport-specific rules from config/prompts/profiles/gemini_web.md,
  config/prompts/profiles/openclaw_api.md, or
  config/prompts/profiles/local_farm.md.

## 8. Directive Expressivity vs. Instruction-Budget Gate

- Regularity-First Grammar (Zero Undocumented Edge-Cases): NEVER shrink
  AGENTS.md by omitting real parser restrictions, which causes 422 quarantine
  and repair-turn churn. Eliminate special cases in code instead by reusing
  uniform @@ op Target hunk headers across Python, JS, and Markdown and
  canonicalizing benign whitespace or heading variations in Python so concise
  rules state 100% of the truth.
- Condition-Preserving Rule Compression: NEVER condense a conditional rule
  ('when writing full names, use Y instead of Z') into an unconditional global
  mandate ('always write Y'). Every compressed rule MUST retain its trigger
  condition, negative target, and scope boundary.
- Three-Tier Instruction Placement & 5x Break-Even Rule:
  - Tier 1 - Always-On Root AGENTS.md (<= 25 KB / 25,600-Byte Cap; 80-160
    Tokens / 350-650 Bytes Per Directive): Reserve root AGENTS.md for universal
    invariants and toolbelt primitives used in >= 25% of turns whose per-chat
    token savings exceed >= 5x their instruction cost.
  - Tier 2 - Workflow Snippets & Project Briefings (<= 8 KB Per Project
    docs/AGENTS.md): Place Turn-0 SPRINT schemas, domain prompts, and project
    constraints inside config/prompts/snippets/ or project docs/AGENTS.md so
    unrelated sessions pay zero KV tax.
  - Tier 3 - Self-Teaching 422 Errors & Code Offload: Return exact one-line
    fix syntax in 422 validator responses for rare traps; if a proposed rule
    needs > 250 root tokens (or > 800 snippet tokens) to prevent churn, move
    the complexity into deterministic Python CLIs or Make targets.
