# Projects In Meta<Claw>

Welcome to the MetaClaw Projects subsystem. This directory serves as the
meta-level framework for how individual software projects are instantiated,
structured, and managed by both human operators and autonomous AI agent
swarms.

## Meta-Level Documentation Architecture

To satisfy the differing cognitive requirements of human engineers and LLM
agents, the governance of this subsystem is split across three distinct
documents:

*   **`DESIGN.md` (This File):** The human-centric entry point. It explains
    the philosophy of the project system and provides high-level narrative
    context.
*   **`AGENTS.md`:** The machine-centric rulebook. This file strips away all
    narrative and provides strict, deterministic constraints (directory
    structures, OOP mandates) that the OpenClaw agents must follow to
    prevent hallucination and semantic bleed.
*   **`DECISIONS.md`:** The Architecture Decision Records (ADRs). It captures
    the historical context regarding *why* specific engineering standards
    were chosen and tracks the alternatives that were rejected.

## Project-Level Documentation Architecture

When a new project is created within this directory (e.g.,
`src/projects/kasa`), it inherits the rules defined in `AGENTS.md`.

To ensure the autonomous software team functions efficiently and avoids
context window bloat, each individual project must maintain a strict
5-document structure within its `docs/` directory:

1.  **`DESIGN.md`:** (Written by Humans/Leads) Defines the "What & Why". It
    contains business logic, narrative requirements, and broad constraints.
2.  **`AGENTS.md`:** (Written by PMs) The "Rules". A distilled, token-optimized
    extraction of the `DESIGN.md` file, stripped of narrative and formatted
    as strict bullet points for developer agents to read.
3.  **`IMPLEMENTATION.md`:** (Written by Architects) Defines the "How". It
    contains database schemas, API specifications, and planned class
    hierarchies based on the AGENTS rules.
4.  **`ROADMAP.md`:** (Written by Orchestrators/PMs) Defines the "When". It
    tracks current sprint state, checklists, and active milestones.
5.  **`CHANGELOG.md`:** (Written by Developers) Defines the "History". It is
    an append-only ledger of what features have been successfully shipped.

## Hybrid Tiered Workspace Environment

Dependency management across dozens of agentic projects poses a unique
challenge. MetaClaw utilizes a Hybrid Tiered Workspace Model managed by the
`bin/project.py` utility.

1.  **Shared Global Layer:** A base Python environment containing universal
    tools (`requests`, `psutil`) is preferred to prevent disk exhaustion and
    fractured state.
2.  **Local Isolation:** If projects have conflicting dependencies, they define
    their needs in `requirements.txt`. Agents run `project.py prepare <name>`,
    which programmatically detects conflicts and spins up an isolated `.venv`
    only if mathematically necessary.

## Python OOP Architecture (Agent-Optimized)

Standard Python conventions often group multiple related classes into a
single module file. However, this is catastrophic for Large Language Models.
Large files cause "Context Window Bloat," leading to attention drift and
frequent diff-application failures when the agent attempts to patch the file.

To ensure maximum agent autonomy and minimize API token burn, all Python code
must adhere to the **Strict One-Class-Per-File** architecture.

### Implementation Mandates

*   **File Scope:** Every class (including small helper classes) MUST reside
    in its own dedicated file, named exactly after the class (e.g.,
    `Device.py`).
*   **Dynamic Imports:** The `__init__.py` file within a package must NOT
    rely on hardcoded static imports. It must utilize dynamic module loading
    (e.g., via `importlib` or `pkgutil`) to automatically expose all classes
    defined in its directory.

### Testing Architecture (Parity Strategy)

Agents struggle with deep directory traversal. To prevent path hallucination,
unit tests must perfectly mirror the production code structure.

*   **Location:** Test files must reside in a `tests/` root directory that
    perfectly mirrors the `lib/` directory structure.
    *   *Implementation:* `<project_root>/lib/python/wmc/kasa/Device.py`
    *   *Test:* `<project_root>/tests/python/wmc/kasa/TestDevice.py`
*   **Derivation:** This allows the agent to compute the test path using a
    simple string substitution (`s/lib/tests/`).
