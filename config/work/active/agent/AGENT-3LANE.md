# WORK-ITEM: AGENT-3LANE -- 3-Lane Quota Router & Friends-and-Family Portal

- id: AGENT-3LANE
- kind: feature
- status: ready
- touch_projects: agent, core, qs
- after: GCAL-BENCH
- hold_until: none
- urgency: 3
- impact: 5
- effort: M
- est_files: 10
- homomorphism: low
- ambiguity: med
- modality: design_then_impl
- modality_rationale: Combine empirical GCAL-BENCH latency/quota numbers with quota-aware 3-lane routing and ToS-safe multi-user friends/family portal UX

## 1. Goal & Economic Architecture

Establish Meta(Agent) as the vendor-neutral General Contractor driving three
execution lanes while delivering affordable, non-technical AI leverage for
friends and family without 28 CAD/mo AI Pro 10-minute 5-hour quota exhaustion or
Terms-of-Service credential pooling.

## 2. Mandatory Deliverables

1. **Three-Lane Task Dispatcher & Quota Scheduler (mxy.agent):** Route tasks
   across Lane 0 (deterministic scripts, AST codemods, verifier --fix), Lane 1
   (litellm-proxy -> spark1+spark2 256 GB and compute 128 GB via OpenClaw or
   google-antigravity LocalOpenAIAgentConfig.lightweight() with 1-to-2-strike
   AST/test escalation), and Lane 2 (coarse bounded missions to unmodified agy,
   claude, and codex subagents), pacing concurrency via `agy usage --json` and
   `make -C agent spend-24`.
2. **Friends-and-Family Two-Path Experience:** Pair zero-maintenance onboarding
   (curated Gemini Skills, Gemini Task Mode, Google Workspace Studio, and
   NotebookLM guides) with a clean zero-CDN Borg / OpenClaw web portal where
   each user's own Free/Pro login or a budgeted API key handles 1-2 Architect
   turns while local-farm runners execute iterative drafting, Whisper/Kokoro
   audio, ComfyUI media, and SearXNG/Crawl4AI research at zero subscription
   quota drain.
