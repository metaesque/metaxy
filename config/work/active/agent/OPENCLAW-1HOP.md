# WORK-ITEM: OPENCLAW-1HOP -- 1-Hop Domain Leads & Local-LLM Tool Determinism

- id: OPENCLAW-1HOP
- kind: refactor
- status: ready
- touch_projects: agent, qs
- after: HARNESS-BOOT
- hold_until: none
- urgency: 3
- impact: 4
- effort: M
- est_files: 8
- homomorphism: med
- ambiguity: low
- modality: hybrid_codemod_tail
- modality_rationale: Deterministic YAML/Markdown persona script for ~60 roles paired with targeted LiteLLM/OpenClaw routing fixes

## 1. Mandatory Deliverables

1. **Stabilize OpenClaw -> LiteLLM -> Local-Farm Tool Calling (agent):** Audit
   and lock drop_params=true, explicit supports_function_calling=true, bounded
   32k-64k num_ctx, minimal per-role tool schemas, ToolCallInterceptor declared-
   tool intersection, and thread-sticky predictive routing across spark1+spark2
   (DeepSeek V4 Flash) and compute (Llama 4 Scout 109B).
2. **Flatten 4-Hop Relays Into 1-Hop Domain Coordinators:** Retire intermediate
   orchestrator_{chat,code,image,video} relays and merge {domain}_lead +
   {domain}_orchestrator pairs across finance, health, self, research, media,
   social, and sre while preserving adversarial specialist checks (Munger risk
   inversion, Bright renal vetoes, Socratic Mirror/Simulator, and SFW/NSFW +
   private/public airgaps).
3. **Software Team Cutover & Dynamic Memory Projection:** Replace the 5-agent
   software message loop with OpenClaw v2026.12+ ACPX delegation to agy acp /
   claude / codex (retaining software/auditor Gibson for daily CVE and LiteLLM
   spend HEARTBEAT.md sweeps), and replace stale 2-node static MEMORY.md prose
   with generated mxy.agent.hardware.HardwareRegistry and qs Story Weaver views.
