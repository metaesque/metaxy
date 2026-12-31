# WORK-ITEM: MXY-MCP-HOOKS -- 4-Tier Progressive Context MCP & Lifecycle Hooks

- id: MXY-MCP-HOOKS
- kind: feature
- status: ready
- touch_projects: core, tasks, agent
- after: HARNESS-BOOT
- hold_until: none
- urgency: 4
- impact: 5
- effort: M
- est_files: 8
- homomorphism: low
- ambiguity: low
- modality: direct_patch_2turn
- modality_rationale: Thin stdio MCP server + deterministic hooks.json wrapper reusing existing InterfaceGenerator, ReadSliceExtractor, and verifiers

## 1. Goal & Architectural Context

Repackage Metaxy's progressive context routers and southbound verification gates
so unmodified subscription CLIs (Antigravity agy, Claude Code, Codex CLI) and
local-farm SDK workers inherit sub-file context discipline and deterministic
safety checks without browser-DOM pack files.

## 2. Mandatory Deliverables

1. **Four-Tier Progressive Context MCP Server (mxy.core / mxy.tasks):** Expose
   read-only stdio MCP tools serving Tier 0 (AGENTS.md), Tier 1
   (PROJECT/docs/{AGENTS,INTERFACE,CLI}.md + PROMPTS_INDEX.md), Tier 2
   (rel/path#Symbol slices, CollaboratorAstCardBuilder 1-line contracts, and
   HardwareRegistry facts), and Tier 3 (< 12 KB full files), with timeoutSeconds
   configured cleanly in .agents/mcp_config.json.
2. **Deterministic Lifecycle Hooks (.agents/hooks.json + CLI Wrapper):**
   Enforce absolute script paths, positive integer timeouts, and exit-code-0
   top-level JSON responses across PreToolUse (blocking ~/.config/mxy/agent/
   secrets/, ~/.config/wmc/vault/, and OPSEC leaks), PostToolUse
   (OrwStyleVerifier + OoGranularityVerifier with 1-line fix hints), and Stop
   (scoped SeatbeltTestRunner + qs transcript archival), verifying hook parity
   across direct agy CLI and agy acp.
