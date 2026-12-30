# WORK-ITEM: RUNNER-MODELS -- Provider-Agnostic make models Delegation

- id: RUNNER-MODELS
- kind: bug
- status: ready
- touch_projects: agent
- after: HARNESS-BOOT
- hold_until: none
- urgency: 4
- impact: 4
- effort: XS
- est_files: 5
- homomorphism: low
- ambiguity: low
- modality: direct_patch
- modality_rationale: Self-contained 5-file Makefile delegation + 1-method regression test in agent (~2-3 KB net diff); faster and cleaner as a 1-turn Direct Mode B Patch than a multi-batch sprint

## 1. Problem Observed (2026-12-29 Phase 4 Bring-Up)

In asymmetric multi-node cluster topologies (control and compute running
bare-metal services/runners/ollama, while spark1 and spark2 run containerized
TP=2 services/runners/vllm), invoking make models or make cluster-models from
PROJECTS_ROOT/agent runs a hardcoded Ollama-only probe against 127.0.0.1:11434.
On spark1 and spark2, this falsely reports:

- Ollama daemon is not responding on 127.0.0.1:11434.

Meanwhile, agent/services/runners/vllm/Makefile already implements a
provider-native models target distinguishing Rank-0 OpenAI HTTP servers
(http://VLLM_API_HOST:8000/v1/models + VLLM_SPECIALTY_MODELS) from Rank-1+
headless tensor-parallel workers (10.99.0.1:29500).

## 2. Required Changes (agent)

1. **Standardize Provider-Level models Targets:**
   - Ensure agent/services/runners/ollama/Makefile exposes a self-contained
     models target reading OLLAMA_HOST and OLLAMA_PORT from evacuated
     AGENT_STATE_DIR / SERVICE_ENV_FILE (state/agent/...) to list installed
     GGUF tags (ollama list) and VRAM-resident models (ollama ps).
   - Keep agent/services/runners/vllm/Makefile models target aligned with the
     same TERM=dumb-safe output conventions.
   - Provide a collision-safe default no-op models fallback in
     agent/services/.Makefile.service for unimplemented runner stubs (ensuring
     single-colon vs. double-colon target declarations stay uniform across
     .Makefile.service, ollama/Makefile, and vllm/Makefile so GNU Make does not
     abort on mixed : and :: rules).
2. **Delegate Top-Level agent/Makefile models & cluster-models:**
   - Replace the hardcoded Ollama 127.0.0.1:11434 recipe in agent/Makefile
     models with delegation through the active services/runner symlink: when
     services/runner/Makefile exists, invoke
     $(MAKE) --no-print-directory -C services/runner models; otherwise print
     No active LLM runner assigned to {hostname}. and exit 0 (supporting
     Execution-only or Archive-only hosts).
   - Update ## help docstrings on models and cluster-models in agent/Makefile
     so regenerated agent/docs/CLI.md (via make -C agent index) reflects
     provider-agnostic LLM runner inspection.
3. **Regression Test Coverage (1:1 TestClass Safe):**
   - Add a single-SUT / flow regression test method (<= 45-char identifier)
     inside agent/tests/python/mxy/agent/services/TestServiceProbe.py (201/750L
     headroom, preserving 1:1 TestClass parity) verifying that both
     ollama/Makefile and vllm/Makefile expose models, .Makefile.service
     provides a compatible fallback, and top-level agent/Makefile delegates via
     services/runner without hardcoding 127.0.0.1:11434.

## 3. Verification & Acceptance Gates

- make -C agent test passes in offline Seatbelt; make -C agent index updates
  agent/docs/CLI.md cleanly; and live make -C agent cluster-models dispatches
  Ollama inspection on control/compute, vLLM Rank-0/Rank-1 inspection on
  spark1/spark2, and clean exit-0 messages on runner-less nodes.
