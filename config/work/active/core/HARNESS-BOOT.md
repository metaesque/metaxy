# WORK-ITEM: HARNESS-BOOT -- Vendor-Neutral Execution Harness Bootstrap

- id: HARNESS-BOOT
- kind: feature
- status: completed
- completed_on: 2026-12-30
- touch_projects: core, agent, chatx
- after: QUAR-SELF-HEAL
- modality: impl_sprint

## Completion Receipt (2026-12-30)

Completed 5/5 batches (chat b25aefe3) across core, agent, and chatx: shipped
mxy.core.harness (specs, post-run AST/style/granularity/test verifier hooks,
ACP v1 stdio driver, headless JSON print driver with codex exec --json mapping,
and LocalFarmDriver targeting litellm-proxy MESH_BIND_IP:4000/v1 with
SecretStore ACTIVE_PROXY_KEY), mxy.agent.services.HarnessService + `magent.py
harness {doctor,list,run}`, and host-only mxy.chatx.server.HarnessRoute
(GET/POST /harness rejecting browser Origin/Sec-Fetch-Site headers) with 1:1
Seatbelt tests green. Next operator step before GCAL-BENCH: one-time
`agy acp --login`.
