# Architecture Decision Records (ADRs)

This document captures the historical context, rejected alternatives, and
ultimate justifications for the architectural standards enforced within the
MetaClaw `projects/` subsystem.

## ADR 1: Python OOP Class Structure for Autonomous Agents

**Context:**
Idiomatic Python encourages grouping multiple related classes into a single
module file (e.g., `models.py` containing `User`, `Account`, and `Profile`).
However, LLMs possess limited context windows and struggle with "attention
drift" when editing files longer than 400 lines, leading to frequent
diff-application failures.

**Alternatives Considered:**

1.  **Idiomatic Python (Grouped Modules):**
    *   *Pros:* Standard ecosystem alignment.
    *   *Cons:* Catastrophic context bloat. Agents frequently hallucinate
        entire missing classes when asked to modify just one class within a
        grouped file.
2.  **One Class Per File (Static Imports):**
    *   *Pros:* Surgical edits; small context footprint.
    *   *Cons:* The agent must remember to update the `__init__.py` manifest
        every time it creates a class. Failure to do so results in cascading
        `ImportError` crashes.

**Decision:**
We enforce **Strict One Class Per File with Dynamic `__init__.py`**.

**Justification:**
This maximizes agent autonomy. By utilizing a dynamic loader in `__init__.py`,
the agent simply drops `Device.py` into the folder and the framework handles
the rest. This eliminates an entire category of hallucinated import errors
and keeps file sizes well within the optimal LLM editing threshold.

## ADR 2: Unit Test Directory Architecture

**Context:**
For an agent to implement Test-Driven Development (TDD), it must know exactly
where to place test files. If the pathing rules are ambiguous, the agent will
hallucinate locations or bundle test code with production code.

**Alternatives Considered:**

1.  **Same File (`lib/python/wmc/kasa/Device.py`):**
    *   *Pros:* Zero path traversal required.
    *   *Cons:* Violates the "Keep Files Small" mandate and pollutes
        production binaries with test harnesses.
2.  **Adjacent Module (`lib/python/wmc/kasa_test/TestDevice.py`):**
    *   *Pros:* Keeps tests physically close to the source.
    *   *Cons:* Pollutes the primary `lib/python` namespace with test packages.
3.  **Language Nested Inside Tests (`tests/python/wmc/kasa/TestDevice.py`):**
    *   *Pros:* Isolates tests perfectly at the project root while mimicking
        the `lib/python/...` structure exactly.

**Decision:**
We enforce the **Language Nested (`tests/python/...`)** parity structure.

**Justification:**
This structure provides 100% namespace parity with the `lib/` directory. For
an agent, generating the test path is a deterministic string replacement
(`s/lib/tests/`). This eliminates path hallucination, requires zero recursive
directory searching, and keeps the production `lib/` directory sterile.
