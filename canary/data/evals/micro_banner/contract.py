"""Held-out acceptance scorer for the micro_banner harness evaluation case."""

from pathlib import Path
import tempfile

from mxy import canary  # CanaryProbe


def verifyContract() -> None:
    """Assert CanaryProbe.formatBanner obeys seed lookup and whitespace rules."""
    probe = canary.CanaryProbe()
    assert probe.formatBanner() == "canary:ready"
    assert probe.formatBanner("smoke") == "canary:smoke"
    assert probe.formatBanner("   ") == "canary:ready"

    with tempfile.TemporaryDirectory() as td:
        bad_root = Path(td).resolve()
        (bad_root / "data").mkdir(parents=True)
        (bad_root / "data" / "seed.json").write_text('{"project":"wrong"}', "utf-8")
        try:
            canary.CanaryProbe(project_root=bad_root).formatBanner()
        except ValueError:
            return
        raise AssertionError("Expected ValueError on malformed seed.json")


if __name__ == "__main__":
    verifyContract()
