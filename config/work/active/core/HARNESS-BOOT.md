# WORK-ITEM: HARNESS-BOOT -- Vendor-Neutral Execution Harness Bootstrap

- id: HARNESS-BOOT
- kind: feature
- status: ready
- touch_projects: core, agent, chatx
- after: QUAR-SELF-HEAL
- hold_until: none
- urgency: 5
- impact: 5
- effort: M
- est_files: 14
- homomorphism: low
- ambiguity: low
- modality: impl_sprint
- modality_rationale: Cross-project driver, CLI, and host-only HTTP route bootstrap across core, agent, and chatx with 1:1 offline Seatbelt tests; excludes tasks Phase 2 GCal sync

## 1. Verified Host & Codebase Discovery Baseline (Do Not Re-Probe)

- **Host CLI Baseline (peridot):** Homebrew agy 1.5.10 (/opt/homebrew/bin/agy),
  gemini 0.46.0, and gws 0.7.0 are installed on host PATH. claude, codex,
  openclaw, and acpx are not installed on the macOS host. agy 1.5.10 is
  currently signed out on host and requires a one-time interactive login
  (agy acp --login) in Stage-4 post-sprint manual_actions.
- **Verified agy 1.5.10 Dual Transports:**
  1. *ACP v1 stdio server:* agy acp --stdio --process-per-session --add-dir
     (JSON-RPC 2.0 over stdio, shared protocol family with
     gemini --experimental-acp, claude-agent-acp, and codex-acp).
  2. *Headless single-turn print mode:* agy --print --output-format json
     --effort --mode --add-dir --json-schema --sandbox. Invoke strictly
     unmodified CLI binaries on bounded agentic tasks (Dec 2026 Antigravity
     Terms of Service Section 6(b) compliance), and map codex headless calls to
     codex exec --json rather than -p (which selects a profile on codex).
- **Python 3.14 Venv & Local-Farm SDK Seam:** google-api-python-client 2.201.0
  and google-auth-oauthlib 1.5.0 are installed; the alpha google-antigravity
  wheel is absent. The local-farm driver uses google.antigravity
  LocalOpenAIAgentConfig(...).lightweight() when importable and falls back
  cleanly to stdlib urllib OpenAI-compatible /v1/chat/completions against
  litellm-proxy (MESH_BIND_IP:4000/v1 authenticated via mode 0600 SecretStore
  ACTIVE_PROXY_KEY from evacuated METACLAW_PARENT/state/agent/ dotenvs and
  scopes).

## 2. Mandatory Engineering Deliverables (Phase 1 Only: core, agent, chatx)

1. **Shared Vendor-Neutral Harness Package (mxy.core.harness):**
   - Because OrwStyleVerifier permits cross-project imports from mxy.core only,
     place shared vendor-neutral task/provider specs, post-run verifier hooks
     (Python/JS syntax/AST + OrwStyleVerifier + OoGranularityVerifier + scoped
     tasks/bin/run_tests.py), and the three transport drivers (ACP v1 stdio
     JSON-RPC 2.0 driver, headless JSON print driver supporting agy, gemini,
     claude, and codex exec --json, and LocalFarmDriver supporting optional
     google.antigravity LocalOpenAIAgentConfig.lightweight() with stdlib urllib
     OpenAI-compatible /v1/chat/completions fallback) inside
     core/lib/python/mxy/core/harness/.
   - Export via PackageExports.bindPackage with eager=False, Option 1B
     camelCase identifiers, <= 55L methods, <= 550L classes, injected
     subprocess/HTTP/filesystem seams, and 1:1 Seatbelt tests under
     core/tests/python/mxy/core/harness/.
2. **Meta(Agent) Service & CLI Integration (agent):**
   - Build agent/lib/python/mxy/agent/services/HarnessService.py (+ 1:1
     TestHarnessService.py and services/__init__.py export) resolving
     litellm-proxy MESH_BIND_IP:4000/v1 endpoints and mode 0600 SecretStore
     ACTIVE_PROXY_KEY credentials via HostPaths and SecretStore from
     ~/.config/mxy/agent/secrets/ and METACLAW_PARENT/state/agent/.
   - Patch agent/bin/magent.py (~461/750L) to expose the harness subcommand
     supporting doctor, list, and run verbs (+ unit tests and <= 80-col
     TextTable / JSON output).
3. **ChatX Server Host-Only Route Collaborator (chatx):**
   - Because chatx/lib/python/mxy/chatx/server/BridgeHandler.py sits in the OO
     danger zone (~733/750L, 15/16 public methods), implement GET /harness
     (provider readiness and transport discovery) and POST /harness (host-only
     task dispatch failing closed with HTTP 403 whenever browser Origin or
     Sec-Fetch-Site headers are present) in a new
     chatx/lib/python/mxy/chatx/server/HarnessRoute.py collaborator (+ 1:1
     TestHarnessRoute.py and server/__init__.py export), adding zero new public
     methods and minimal 1-to-2-line delegation in BridgeHandler.do_GET and
     BridgeHandler.do_POST.
4. **Artifact Hygiene & Stage-4 Manual Actions:**
   - Keep all new library, CLI, test, and CHANGELOG files tracked; write zero
     in-tree secrets or state files inside PROJECTS_ROOT; and emit a Stage-4
     manual_actions entry for one-time interactive host authentication
     (agy acp --login) followed by magent.py harness doctor verification.
   - Explicitly exclude all tasks / Google Calendar sync edits from Phase 1 so
     Phase 2 (GCAL-BENCH) remains untouched for the live 3-lane benchmark.

## 3. Verification & Acceptance Gates

- Mocked offline Seatbelt unit tests pass across core, agent, and chatx with
  zero live network or external binary execution required in unit tests.
- OrwStyleVerifier, OoGranularityVerifier (BridgeHandler.py <= 750L and <= 16
  public methods), and GitignoreHygieneVerifier pass across touched projects.
- POST /harness rejects browser Origin and Sec-Fetch-Site headers with HTTP 403
  while accepting local host CLI/daemon requests.
