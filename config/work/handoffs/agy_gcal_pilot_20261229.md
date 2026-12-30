# Handoff Capsule: Meta(Agent) Local-LLM Stabilization, agy ACP Bridge, & Direct GCal Pilot (2026-12-29 PM)

## 1. Turn Arc & Completed Baseline

Across Turns 1-11 of Project Mission Control (@chat mission-control-20261225-29),
we completed post-repo-split reconnaissance of PROJECTS_ROOT/agent (mxy.agent,
port 7713, isolated 0600 SecretStore, evacuated METACLAW_PARENT/state/agent/
runtime tree) and PROJECTS_ROOT/chatx (mxy.chatx.server, port 8766), authored
config/docs/PROMPT_CRAFT.md, recorded config/work/active/chatx/INGEST-RECEIPTS.md,
and selected direct Google Calendar API sync (upgrading GcalSyncer for tasks and
HCIP ticklers) as the live pilot for Meta(Agent) + OpenClaw + Antigravity (agy)
ACP + LiteLLM local-farm routing.

## 2. Open P{t}.{k} Questions & Active Session Objectives

- **Objective 1 (Diagnose & Stabilize OpenClaw -> LiteLLM -> Local-Farm Tool
  Use):** Inspect agent/services/gateways/openclaw/patch_routing.py,
  agent/services/gateways/openclaw/modules/routing/{lexical_predictive,semantic_predictive}.js,
  agent/services/proxies/litellm/config.yaml, and
  agent/services/proxies/litellm/advanced/{generate_router,patch_entrypoint}.py
  alongside Wade's live observations to eliminate transient local-LLM tool-call
  drops (checking drop_params, num_ctx ceilings, tool-schema count,
  ToolCallInterceptor, and thread-sticky tier routing).
- **Objective 2 (Wire Compliant Antigravity agy & Local-Farm SDK Execution
  Lanes):** Verify OpenClaw acpx / agy ACP host setup (oauth-personal auth,
  container vs. host execution boundary, and unmodified agy subagent calls under
  Dec 2026 ToS Section 6) plus google-antigravity LocalOpenAIAgentConfig
  (.lightweight()) against LiteLLM / bare-metal Ollama on spark1+spark2 (256 GB
  DeepSeek V4 Flash) and compute (128 GB Llama 4 Scout 109B), wrapped with
  deterministic Metaxy style/granularity/test hooks.
- **Objective 3 (Execute 3-Lane Live Pilot on Direct Google Calendar Sync):**
  Implement idempotent OAuth2 Google Calendar API v3 upsert and stale-event
  pruning across scheduled DAG tasks and hcip/data/todo/{curated_ticklers.json,
  FUTURE_TICKLERS.md} (splitting GcalSyncer into <= 45L methods with payload
  hash skipping, --dry-run preview, mocked 1:1 unit tests, and zero-variable
  Make targets), comparing agy cloud quota burn vs. local-farm execution.

## 3. Locked Architectural Decisions & Invariants

- **Meta(Agent) as Primary Resource Driver:** Meta(Agent) and OpenClaw own
  vendor-neutral work state, 12-modality triage, and complexity routing,
  delegating coarse, self-contained subagent missions to unmodified subscription
  CLIs (agy, claude, codex) and routing routine/iterative worker turns through
  litellm-proxy to the local compute farm at zero cloud quota cost.
- **Shared LiteLLM Data Plane:** Both OpenClaw conversational/persona sessions
  and direct Meta(Agent) Python batch/SDK workers route local-model traffic
  through litellm-proxy on MESH_BIND_IP for unified GPU load balancing,
  ToolCallInterceptor repair, and Postgres/VictoriaLogs telemetry.
- **chatx Scope Boundary:** Freeze browser-DOM multi-batch code-sprint work in
  chatx; retain chatx for web chat harvesting into qs, KV Guard, Portal Form
  Assist (FORM), human-gated EMAIL_READ/EMAIL_DRAFT cards, and 1-click Mode B
  apply/stage.

## 4. Rejected Options & Rationale

- **Rejected -- Formal kind='design' Sprint Mode for This Session:** Withholding
  code/config edits behind the Sprint Drawer state machine adds unnecessary
  ceremony during live empirical debugging of OpenClaw, LiteLLM, and agy ACP.
- **Rejected -- Using agy CLI as a Raw Stateless Token Proxy:** Prohibited by
  Google Antigravity Dec 2026 Terms of Service Section 6(b); always invoke
  unmodified agy on bounded agentic tasks or via official ACP / hooks / MCP.
- **Rejected -- Static .ics Export as Primary Calendar Workflow:** Replaced by
  direct idempotent Google Calendar API v3 upsert and stale-event pruning on
  dedicated secondary calendars.

## 5. Disk Mutation Receipts From Prior Mission Control Chat

- Created config/docs/PROMPT_CRAFT.md.
- Created config/work/active/chatx/INGEST-RECEIPTS.md.
- Appended 12-modality, federated work-card, and sub-180k context rules to
  pre-split todo/docs/DESIGN.md and todo/docs/DECISIONS.md.

## 6. Historical Escape Pointers

- Post-split agent architecture & ADRs: agent/docs/DESIGN.md,
  agent/docs/DECISIONS.md, agent/docs/INTERFACE.md, agent/docs/CLI.md.
- HCIP tickler inputs: hcip/data/todo/curated_ticklers.json and
  hcip/data/todo/FUTURE_TICKLERS.md.
