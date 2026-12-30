"""Unit tests for mxy.canary.CanaryProbe and canary_cli.py."""

import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest

PROJECT_ROOT = Path(__file__).resolve().parents[4]
PROJECTS_ROOT = PROJECT_ROOT.parent
for _lib in (
    PROJECT_ROOT / "lib" / "python",
    PROJECTS_ROOT / "core" / "lib" / "python",
):
    if _lib.is_dir() and str(_lib) not in sys.path:
        sys.path.insert(0, str(_lib))

from mxy import canary  # CanaryProbe  # noqa: E402


class TestCanaryProbe(unittest.TestCase):
    """Verifies zero-CWD CanaryProbe seed loading, ping verdicts, and CLI."""

    def test_projectRoot(self) -> None:
        """Infer canonical canary project directory without Path.cwd()."""
        probe = canary.CanaryProbe()
        self.assertEqual(probe.projectRoot(), PROJECT_ROOT)

    def test_seedPath(self) -> None:
        """Resolve data/seed.json under explicit or inferred project root."""
        probe = canary.CanaryProbe()
        self.assertEqual(probe.seedPath(), PROJECT_ROOT / "data" / "seed.json")
        self.assertTrue(probe.seedPath().is_file())

    def test_loadSeed(self) -> None:
        """Load tracked seed.json and reject malformed project payloads."""
        seed = canary.CanaryProbe().loadSeed()
        self.assertEqual(seed["project"], "canary")
        self.assertEqual(seed["status"], "ready")

        with tempfile.TemporaryDirectory() as td:
            bad_root = Path(td).resolve()
            (bad_root / "data").mkdir(parents=True)
            (bad_root / "data" / "seed.json").write_text(
                json.dumps({"project": "wrong"}), encoding="utf-8"
            )
            with self.assertRaises(ValueError):
                canary.CanaryProbe(project_root=bad_root).loadSeed()

    def test_evaluatePing(self) -> None:
        """Combine tracked seed status with normalized ping labels."""
        res = canary.CanaryProbe().evaluatePing(label="smoke")
        self.assertTrue(res["ok"])
        self.assertEqual(res["project"], "canary")
        self.assertEqual(res["label"], "smoke")
        self.assertGreaterEqual(res["check_count"], 3)

    def test_flow_cli(self) -> None:
        """Execute canary_cli.py in-process across check and JSON flags."""
        cli_path = PROJECT_ROOT / "bin" / "canary_cli.py"
        spec = importlib.util.spec_from_file_location("_canary_cli", cli_path)
        assert spec is not None and spec.loader is not None
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        self.assertEqual(mod.runCli(["--check", "--label", "harness"]), 0)
        self.assertEqual(mod.runCli(["--check", "--json"]), 0)


if __name__ == "__main__":
    unittest.main()
