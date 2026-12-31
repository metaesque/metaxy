# Metaxy Workspace Federated Work-Item & Playbook Index

- Updated: 2026-12-30
- Owner: Wade Holst, PhD (Metaxy Research Inc.)
- Scope: Post-14-repo-split Project Mission Control router indexing active work
  cards, handoff capsules, prompt playbooks, and legacy backlog migration items
  across core, tasks, chatx, agent, qs, hcip, hays, mail, audio, media,
  finance, food, learn, node, trawler, and config.

## 1. Governance & Two-Level Triage Gates

- **Level-1 Execution Modality Gate (12 Modalities):** Evaluate Direct Patch
  (1-6 files), Transactional Host Script (--dry-run / --stage / --commit),
  AST/CST Codemod, Hybrid Codemod+Tail, Declarative Codegen, Verifier --fix,
  Architectural Indirection, Local-Farm Map-Reduce (spark1+spark2 256 GB and
  compute 128 GB via LiteLLM), Ingest Canonicalizers, Differential Harnesses,
  and AST Micro-Calls BEFORE approving a Multi-Batch LLM Sprint.
- **Level-2 Ecosystem & Half-Life Gate:** Evaluate official subscription
  CLIs/harnesses (Google Antigravity agy CLI & ACP, agy Mobile, agy agentview,
  /teamwork, google-antigravity LocalOpenAIAgentConfig.lightweight() SDK,
  Claude Code, Codex CLI) and self-hosted runtimes (OpenClaw v2026.12+ ACPX,
  Hermes Agent, MCP, and .agents/hooks.json) so custom code focuses on durable
  moats (qs archive/ROI, progressive context routers, deterministic verifiers,
  4-role OPSEC, and browser-native FORM / EMAIL_DRAFT / multi-LLM harvesting).
- **Two-Regime Context Budget & Option B Backticks:** Target <= 160k-180k
  tokens (<= 15-20 turns) for iterative coding and Mission Control sessions;
  use 200k-750k clean Turn 1-2 windows on Carbon/Neon High for 1-to-6-turn
  static cross-corpus audits. Enforce BacktickPolicy (inline backticks strictly
  on space-bearing multi-token CLI commands or queries <= 3% of prose).
- **Playbooks & Handoffs:** config/docs/PROMPT_CRAFT.md;
  config/work/handoffs/mc_20261230_pm.md;
  config/work/handoffs/agy_gcal_pilot_20261229.md; config/SPRINTS_BACKLOG.md.

## 2. Active Post-Split Work Cards (Ready Now)

- **GCAL-BENCH** (feature/benchmark | P1 ready -- HARNESS-BOOT complete |
  tasks | modality: benchmark_3lane |
  card: config/work/active/tasks/GCAL-BENCH.md): Live 3-lane benchmark (agy CLI
  vs. LiteLLM local farm vs. hybrid Architect+Farm) implementing TicklerLoader,
  <= 45L GcalSyncer with mxyPayloadHash diffing & stale hcipManaged=true
  pruning, --gcal-dry-run, and tasks/Makefile gcal-dry.
- **FARM-CONDUITS** (ops/feature | P1 ready -- HARNESS-BOOT complete | agent |
  modality: hybrid_harness_and_script |
  card: config/work/active/agent/FARM-CONDUITS.md): 200GbE ConnectX-7 MTU 9000
  / RoCEv2 active_mtu 4096, perftest/iperf3/fio setup, 10.99.0.x NFSv4
  nconnect=8, audit_conduits.py lsusb -t / --usb-reset / fio / WAN probes, and
  transactional METACLAW_CONFIG hardware MB/s normalizer.
- **BRIDGE-EXEC-LOG** (bug | P1 ready | tasks, chatx | modality: direct_patch |
  card: config/work/active/tasks/BRIDGE-EXEC-LOG.md): Suppress 1.5s
  /composer-queue & /exec-queue peek banner spam in chatx-bridge.log, strip
  terminal file_specs.content from 1.97 MB composer_queue.json, add tab_id ->
  chat_scope fallback for `mxy exec --run`, and deduplicate BridgeHandler.py
  header imports.
- **RUNNER-MODELS** (bug | P1 verify-applied | agent | modality: direct_patch |
  card: config/work/active/agent/RUNNER-MODELS.md): 5-file provider-agnostic
  `make -C agent models` delegation via services/runner emitted in Turn 17
  (verify applied in `git -C agent status` or apply from card).
- **MXY-MCP-HOOKS** (feature | P1 ready | core, tasks, agent | modality:
  direct_patch_2turn | card: config/work/active/core/MXY-MCP-HOOKS.md): Expose
  4-tier progressive context routers over local stdio MCP and wire absolute-path
  .agents/hooks.json (PreToolUse, PostToolUse, Stop) for agy, Claude, Codex,
  and OpenClaw.
- **WORK-PORTFOLIO-1** (feature | P1 ready | core, tasks, config | modality:
  transactional_script | card: config/work/active/general/WORK-PORTFOLIO-1.md):
  Transactional --dry-run/--stage/--commit SPRINTS_BACKLOG.md splitter,
  `mxy work {intake,list,next,groom,lint}` 4-slot MWIS solver, and
  config/docs/* + WORKSPACE_PROMPTS.md indexers.
- **QS-MODALITY-ROI** (feature | P2 ready | qs, core, tasks, config | modality:
  direct_patch_2repo | card: config/work/active/qs/QS-MODALITY-ROI.md):
  ModalityScorer + WorkModalityLinter (`make -C qs modality-audit`), agy/CLI
  transcript ingestion + closed-loop playbook distillation, and Turn-0 Modality
  & Half-Life Gate prompt patches.
- **OPENCLAW-1HOP** (refactor | P2 ready | agent, qs | modality:
  hybrid_codemod_tail | card: config/work/active/agent/OPENCLAW-1HOP.md):
  Stabilize OpenClaw -> LiteLLM -> Ollama tool calling, flatten 4-hop persona
  relays into 1-hop domain leads, cut software personas over to ACP subagents,
  and project dynamic HardwareRegistry + qs Story Weaver context.
- **AGENT-3LANE** (feature | P2 after GCAL-BENCH | agent, core, qs | modality:
  design_then_impl | card: config/work/active/agent/AGENT-3LANE.md): Quota-aware
  3-lane General Contractor router (`agy usage --json` + LiteLLM `spend-24`)
  and Friends-and-Family affordable hybrid web/OpenClaw portal + Gemini Skills.
- **CHATX-SLIM** (refactor | P2 after GCAL-BENCH & BRIDGE-EXEC-LOG | chatx,
  tasks, qs | modality: hybrid_codemod_tail |
  card: config/work/active/chatx/CHATX-SLIM.md): Retire unattended browser
  code-sprint loops post-pilot, port ADRs D-TODO-04..06 into tasks/docs/,
  update Helium/Argon/Neon/Carbon picker catalog support, and generalize
  WebChatSiteAdapter harvesting across Gemini, Claude, ChatGPT, and Grok Web.

## 3. Completed Post-Split Work Items (2026-12-29 to 2026-12-30)

- **HARNESS-BOOT** (completed 2026-12-30, 5/5 batches | core, agent, chatx |
  card: config/work/active/core/HARNESS-BOOT.md).
- **OPTION-B-BACKTICKS & PROMPT-BAK-FIX** (completed 2026-12-30 | core, tasks,
  chatx, config): BacktickPolicy.py, prompt .bak prevention/pruning, and
  stateless full-fence interactive repair revert (`ENABLE_QUARANTINE_OVERLAY_UI
  = false`).
- **QUAR-SELF-HEAL** (completed 2026-12-30, 9/9 batches | tasks, chatx | card:
  config/work/active/chatx/QUAR-SELF-HEAL.md; merged INGEST-RECEIPTS).
