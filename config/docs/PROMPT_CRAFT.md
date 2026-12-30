# Meta(Chat) & Meta(Agent) Prompt Engineering Playbook

Owner: Wade Holst, PhD (Metaxy Research Inc.)
Scope: Distilled empirical and research-backed principles for authoring system
directives, workflow templates, and model-specific prompts across frontier
cloud and local open-weight LLMs.

## 1. Context Topology & Coherent-Haystack Discipline

- **Signal Density Over Raw Token Count:** Long-context degradation (Chroma
  18-model Context Rot study; LongMemEval) scales primarily with semantically
  similar distractor density rather than raw byte count alone. Coherent,
  same-domain conversational debris (superseded method drafts, stale file
  slices, and repeated 422 tracebacks) competes directly in softmax attention
  far more severely than clean, non-contradictory static reference files.
- **Two-Regime Context Budgeting:**
  1. *Wide-Window Static Reference Regime (200k-750k tokens, 1-6 turns):* Load
     complete, non-contradictory specifications, financial models, simulator
     code, or meeting rollups upfront in Turns 1-2 for cross-document audits
     and red-teaming on frontier reasoning tiers, persist findings to disk, and
     retire the tab.
  2. *Iterative Execution & Orchestration Regime (target <= 160k-180k tokens,
     <= 15-20 turns):* Rotate active coding, debugging, and Mission Control
     sessions proactively before stale tool outputs accumulate, before crossing
     the 200k long-context quota/pricing step-up, and before web backends
     trigger FIFO early-turn summary eviction.
- **Append-Only Prefix Stability:** Mutating or re-summarizing the leading
  system prefix on every turn busts KV prefix caches (raising API token cost by
  roughly 30%-50%) and suffers compounding multi-hop recall loss (~33% recall
  after 5-6 recursive prose summary hops). Keep Tier-0 governance routers
  byte-identical across turns and store mutable state in canonical disk files
  plus structured handoff capsules.

## 2. Three-Tier Progressive Disclosure & Instruction Economy

- **Tier 1 -- Always-On Root Governance (<= 25,600 Bytes):** Include only
  universal safety, nomenclature, honesty, and tool-grammar invariants used in
  at least 25% of turns whose prevented repair cost exceeds 5x their permanent
  KV token tax. Keep each directive focused (roughly 80-160 tokens).
- **Tier 2 -- 1-Line Router Indexes + On-Demand Playbooks (<= 8 KB Each):**
  Expose domain briefings (PROJECT/docs/AGENTS.md), interface contracts, and
  specialized playbooks (such as config/docs/PROMPT_CRAFT.md) via 1-line
  trigger descriptions in workspace index files so agents pull them via READ
  strictly when relevant.
- **Tier 3 -- Deterministic Code Offload & Self-Teaching 422s:** Whenever a
  prompt rule requires more than ~250 root tokens (or ~800 playbook tokens) to
  explain rare edge cases, move the logic into a deterministic Python ingest
  canonicalizer (auto-fixing benign formatting quirks in 0 turns) or a static
  verifier returning the exact 1-line remediation syntax on HTTP 422.

## 3. High-Leverage Structural Prompt Patterns

- **Edge-Weighted Placement (Primacy & Recency Anchors):** Place immutable role
  identity, attached-artifact manifests, and hard negative boundaries at the
  very top of the prompt, and place the concrete turn deliverable checklist and
  output-format contract at the very bottom immediately before generation
  begins. Avoid burying novel one-off instructions mid-haystack.
- **Boundary-Ambiguous Inline Backticks (Option B Typography):** Models trained
  on generic Markdown over-backtick by semantic category (~20-30% of words)
  unless gated by boundary ambiguity. Reserve single inline backticks in prose
  strictly for space-bearing multi-token CLI commands (such as
  `mxy sprint list -n 10`) or space-bearing literal queries whose boundaries
  would merge into surrounding English (capped at <= 3% of prose via
  BacktickPolicy). Keep self-delimiting single tokens (file paths, filenames,
  classes, methods, variables, JSON keys, and --flags) plain, use 'single
  quotes' only when a bare word is ambiguous, and omit backticks in formal
  outbound emails.
- **Condition-Preserving Rules + Canonical Exemplars:** Never compress a
  conditional rule ('when writing full names, write X instead of Y') into a
  blunt global ban ('always write X'). Pair concise rules with one verbatim
  positive syntax exemplar (such as a 4-line PATCH hunk header); one concrete
  pattern prevents more syntax drift than three paragraphs of prose warnings.
- **Regularity-First Grammars:** Use one uniform structural grammar across
  languages (for example, @@ op Target across Python, JavaScript, and Markdown
  headings) rather than inventing per-filetype exceptions that tax working
  memory.
- **Decouple Localization From Synthesis:** Never ask a model to design a
  multi-file architecture before it has read live code slices. Separate Turn-1
  localization (fast target lookup and blast-radius grep with zero pre-code
  sketching) from Turn-2 architectural synthesis once verbatim slices sit in KV
  cache.
- **Premise Quarantine & Two-Level Frame Challenge:** Instruct models explicitly
  to treat user factual guesses as hypotheses to test (H1..Hk) AND to evaluate
  proposals on two levels before planning implementation:
  1. *Level 1 (Internal Modality Gate):* Push back against multi-turn LLM file
     streaming whenever deterministic scripts (--dry-run / --stage / --commit),
     AST codemods, verifier --fix modes, or 2-turn hybrid codemod+tail
     workflows are faster and safer.
  2. *Level 2 (External Ecosystem & Half-Life Gate):* Flag when an official
     CLI/SDK, open-source platform (OpenClaw, Hermes Agent, MCP), or imminent
     model capability makes custom plumbing redundant within 3-6 months.

## 4. Model-Family & Thinking-Tier Prompt Calibration

Behavior across model families shifts as architectures and post-training evolve;
re-verify empirical 1-shot and repair rates periodically via qs tier audits:

- **Gemini 4 Family (Carbon, Argon, Neon, Helium):**
  - *Thinking as Working-Memory Gather:* Extended thinking (MED/HIGH) acts as a
    recency scratchpad that scans wide 200k-750k contexts and copies relevant
    constraints forward before code emission. Cap hidden thinking to concise
    outlines (<= 150 bullet lines) so output token budgets (65.5k shared) are
    never starved by full draft rehearsals inside thoughts.
  - *Tier Routing:* Use Helium LOW for lightweight classification, warmups, and
    single-needle lookups; Neon MED for Turn-1 Recon localization and routine
    <= 4-file code/test batches; Neon HIGH for Turn-2 Blueprints, concurrency,
    and complex state machines; and Carbon HIGH for 300k-750k cross-corpus
    audits, formal math/statutory red-teaming, and 2-strike repair escalations.
  - *Gemini Web Transport Guards:* Defang external domains as [.] in prose,
    avoid raw angle-bracket HTML5 tag tokens inside text fences (use
    Meta(Chat), Chela{Gemini}, or {PROJECT} placeholders), avoid ASCII letters
    immediately preceding bracketed colon-digits in test strings, and enforce
    anti-gag compaction detection when early turns are summarized.
- **Claude Family (Opus & Sonnet / Claude Code):**
  - Responds strongly to clean hierarchical section or XML-style tags and calm,
    affirmative engineering specifications. Avoid excessive all-caps SHOUTING
    or repetitive negative restatements, which can trigger over-cautious
    refusals or verbose hedging. Within 200k windows, favor delegating file
    search and test runs to native CLI subagents over pre-attaching massive
    monolithic bundles.
- **OpenAI GPT & o-Series Reasoning Models:**
  - Highly sensitive to subtle contradictions between system instructions and
    user turn prompts. State desired end-state invariants, edge-case contracts,
    and verification gates explicitly, while omitting step-by-step reasoning
    micromanagement that conflicts with internal reasoning traces.
- **Local Open-Weight Models (Llama 4 Scout 109B, Qwen Coder, Gemma 3 on Farm):**
  - Multi-constraint adherence typically degrades rapidly beyond ~16k-32k
    active context tokens or when more than ~4-5 formatting invariants are
    stacked in one prompt. Strip workspace-wide governance prose and drive
    local farm nodes via stateless Python map-reduce micro-calls: supply one
    40-to-150-line target slice, one concrete input-to-output exemplar, and one
    single-mandate instruction, gating acceptance immediately with Python AST
    parsing and Seatbelt 1:1 unit tests.

## 5. Prompt Lifecycle & Anti-Bloat Maintenance

- **Post-Failure Rule Discipline:** When a batch or session fails, ask first
  whether a 10-line Python ingest normalizer, AST preflight card, or verifier
  error hint eliminates the failure class at 0 permanent token cost before
  adding a new paragraph to Tier-1 or Tier-2 prompts.
- **DRY Compilation & Empirical Pruning:** Centralize shared prompt clauses in
  config/prompts/snippets/, verify zero shingle drift via make check-prompts,
  and retire or demote prompt rules whose target failure mode has been closed
  mechanically in code.
