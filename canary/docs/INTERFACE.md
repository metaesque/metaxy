# canary Project Interface Index

Auto-generated interface index. Attach alongside CLI scripts or WORKSPACE_INTERFACE.md
so AI collaborators can pinpoint exact class files before requesting source.

## 1. CLI Entrypoints (bin/)

- See canary/docs/CLI.md and WORKSPACE_CLI.md for CLI flags, subcommands, and Make targets.
- Entrypoints (1): canary_cli.py

## 2. Python Library Classes (lib/python/mxy/)

### canary/lib/python/mxy/canary/CanaryProbe.py (49 lines, 1,854 bytes | Test: OK (canary/tests/python/mxy/canary/TestCanaryProbe.py))

- Summary: Zero-CWD proving-ground probe validating seed fixtures and harness edits.
- WMC Imports: mxy.core (platform)
- Class CanaryProbe - Loads tracked canary seed metadata and returns deterministic pings.
  - __init__(self, project_root: Optional[str | Path] = None) -> None - Bind explicit project_root or infer canary root from module path.
  - projectRoot(self) -> Path - Return resolved canary project root directory.
  - seedPath(self) -> Path - Return resolved path to canary/data/seed.json.
  - loadSeed(self) -> Dict[str, Any] - Load and validate canary seed dictionary from seedPath.
  - evaluatePing(self, label: str = 'ok') -> Dict[str, Any] - Return readiness verdict combining seed metadata with label.
