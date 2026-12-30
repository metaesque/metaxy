"""Zero-CWD proving-ground probe validating seed fixtures and harness edits."""

from pathlib import Path
from typing import Any, Dict, Optional

from mxy.core import platform  # AtomicUtf8Io


class CanaryProbe:
    """Loads tracked canary seed metadata and returns deterministic pings."""

    DEFAULT_SEED_REL: str = "data/seed.json"

    def __init__(self, project_root: Optional[str | Path] = None) -> None:
        """Bind explicit project_root or infer canary root from module path."""
        self._project_root: Path = (
            Path(project_root).expanduser().resolve()
            if project_root is not None
            else Path(__file__).resolve().parents[4]
        )

    def projectRoot(self) -> Path:
        """Return resolved canary project root directory."""
        return self._project_root

    def seedPath(self) -> Path:
        """Return resolved path to canary/data/seed.json."""
        return self._project_root / self.DEFAULT_SEED_REL

    def loadSeed(self) -> Dict[str, Any]:
        """Load and validate canary seed dictionary from seedPath."""
        payload = platform.AtomicUtf8Io.readJson(
            self.seedPath(), default={}, missing_ok=False
        )
        if not isinstance(payload, dict) or payload.get("project") != "canary":
            raise ValueError("Invalid canary seed.json payload.")
        return payload

    def evaluatePing(self, label: str = "ok") -> Dict[str, Any]:
        """Return readiness verdict combining seed metadata with label."""
        seed = self.loadSeed()
        clean_label = str(label or "ok").strip() or "ok"
        checks = list(seed.get("checks") or [])
        return {
            "ok": seed.get("status") == "ready" and bool(checks),
            "project": seed["project"],
            "label": clean_label,
            "check_count": len(checks),
        }
