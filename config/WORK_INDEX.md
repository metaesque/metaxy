# Metaxy Workspace Federated Work-Item & Playbook Index

- Updated: 2026-12-29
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
- **Level-2 Ecosystem & Half-Life Gate:** Before building custom infrastructure,
  evaluate official subscription CLIs/harnesses (Google Antigravity agy CLI &
  ACP, google-antigravity LocalOpenAIAgentConfig SDK, Claude Code, Codex CLI)
  and self-hosted runtimes (OpenClaw v2026.12+ ACPX, Hermes Agent, MCP, and
  hooks.json) so custom code focuses on durable domain moats (qs archive/ROI,
  progressive context routers, deterministic verifiers, 4-role OPSEC, and
  browser-native FORM / EMAIL_DRAFT / multi-LLM chat harvesting).
- **Two-Regime Context Budget:** Target <= 160k-180k tokens (<= 15-20 turns)
  for iterative coding and Mission Control chats; reserve 200k-750k windows on
  Carbon/Neon High for 1-to-6-turn clean static cross-corpus reference audits.
- **Playbooks:** config/docs/PROMPT_CRAFT.md (meta-prompting & model-family
  calibration); config/SPRINTS_BACKLOG.md (full historical & active backlog
  pending deterministic card extraction via WORK-PORTFOLIO-1).

## 2. Active Post-Split Work Cards & Benchmarks

- **HARNESS-BOOT** (feature | P0 active/staged | core, agent, chatx | modality:
  impl_sprint | card: config/work/active/core/HARNESS-BOOT.md): Phase 1
  vendor-neutral harness bootstrap building mxy.core.harness (specs, verifier
  hooks, ACP v1 stdio driver, headless JSON print driver, and LocalFarmDriver
  against LiteLLM MESH_BIND_IP:4000/v1), mxy.agent.services.HarnessService +
  magent.py harness (doctor, list, run), and host-only mxy.chatx.server
  HarnessRoute (GET/POST /harness).
- **RUNNER-MODELS** (bug | P1 ready direct patch | agent | modality:
  direct_patch | card: config/work/active/agent/RUNNER-MODELS.md): Delegate
  top-level agent/Makefile models & cluster-models through active
  services/runner symlink across ollama/Makefile, vllm/Makefile, and
  services/.Makefile.service with regression test in TestServiceProbe.py.
- **GCAL-BENCH** (feature/benchmark | P1 held after HARNESS-BOOT | tasks |
  modality: benchmark_3lane | card: config/work/active/tasks/GCAL-BENCH.md):
  Phase 2 live 3-lane benchmark (agy CLI vs. LiteLLM local farm vs. hybrid)
  implementing TicklerLoader + <= 45L GcalSyncer idempotent upsert,
  mxyPayloadHash diffing, stale hcipManaged=true pruning, --gcal-dry-run, and
  tasks/Makefile gcal-dry across DAG tasks and hcip/data/tasks/ ticklers.
- **FARM-CONDUITS** (ops/feature | P1 held after HARNESS-BOOT | agent |
  modality: hybrid_harness_and_script | card:
  config/work/active/agent/FARM-CONDUITS.md): Remediate 200GbE ConnectX-7 DAC
  MTU 9000 / RoCEv2 active_mtu 4096, provision perftest/iperf3/fio, tune
  10.99.0.x NFSv4 nconnect=8, add lsusb -t / --usb-reset and multi-queue fio /
  parallel WAN probes in audit_conduits.py, and normalize METACLAW_CONFIG
  hardware throughput units to MB/s.
- **WORK-PORTFOLIO-1** (refactor/feature | P1 ready after HARNESS-BOOT unlocks
  core | core, tasks, config | modality: transactional_script + direct_patch):
  Build deterministic --dry-run/--stage/--commit splitter migrating
  config/SPRINTS_BACKLOG.md into config/work/active/{general,PROJECT}/{ID}.md,
  add config/* + WORKSPACE_PROMPTS.md indexing, and ship 4-slot MWIS solver.
- **QS-MODALITY-ROI** (feature | P2 ready on qs portion | qs, core, tasks,
  config | modality: direct_patch_2turn): Implement ModalityScorer and
  WorkModalityLinter in standalone qs (make -C qs modality-audit) plus
  post-split Turn-0 Modality & Half-Life Gate patches.
- **OPENCLAW-1HOP** (refactor | P2 after HARNESS-BOOT | agent, qs | modality:
  transactional_script + direct_patch): Flatten 4-hop OpenClaw orchestrator_*
  relays into 1-hop domain leads, cut over software persona loop to ACP coding
  subagents, and project dynamic HardwareRegistry and qs Story Weaver context.

## 3. Recently Completed Post-Split Work Cards

- **QUAR-SELF-HEAL** (completed 2026-12-29 | tasks, chatx | card:
  config/work/active/chatx/QUAR-SELF-HEAL.md; merged INGEST-RECEIPTS):
  Turn-scoped quarantine manifests, manual Apply overlay promotion, 4-bucket
  mutation accounting, inline SHA-8 HUD receipt drawer, and INGEST_OP logs.
