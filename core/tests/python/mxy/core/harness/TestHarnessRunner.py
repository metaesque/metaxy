"""Unit tests for mxy.core.harness.HarnessRunner."""

from pathlib import Path
import sys
import tempfile
import unittest
from typing import Any, Dict, Mapping

_CORE_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if _CORE_LIB.is_dir() and str(_CORE_LIB) not in sys.path:
    sys.path.insert(0, str(_CORE_LIB))

from mxy.core import harness  # HarnessRunner, HarnessSpec, LocalFarmDriver  # noqa: E402


class _StubDriver:
    """Deterministic transport driver double recording incoming requests."""

    def __init__(self, transport: str, ok: bool = True, output: str = "ok") -> None:
        self.transport = transport
        self.ok = ok
        self.output = output
        self.last_request: Dict[str, Any] = {}

    def run(self, request: Mapping[str, Any]) -> Dict[str, Any]:
        self.last_request = dict(request)
        return harness.HarnessSpec.buildResult(
            provider=str(request["provider"]),
            transport=self.transport,
            ok=self.ok,
            output=self.output,
        )


class _StubVerifier:
    """Deterministic PostRunVerifier double for orchestration tests."""

    def __init__(self, ok: bool = True) -> None:
        self.ok = ok
        self.called_with: list[str] = []

    def verifyAll(self, rel_paths: list[str], run_tests: bool = True) -> Dict[str, Any]:
        self.called_with = list(rel_paths)
        return {
            "ok": self.ok,
            "checks": {},
            "errors": [] if self.ok else ["syntax error"],
        }


class TestHarnessRunner(unittest.TestCase):
    """Verify provider discovery, doctor summary, transport routing, and checks."""

    def test_listProviders_doctor(self) -> None:
        """Merge CLI binary detection with local_farm readiness in doctor report."""
        farm = harness.LocalFarmDriver(
            endpoint="http://100.64.0.10:4000/v1",
            api_key="sk-test",
            sdk_loader=lambda: None,
        )
        runner = harness.HarnessRunner(
            which_fn=lambda name: "/opt/homebrew/bin/agy" if name == "agy" else None,
            farm_driver=farm,
        )
        report = runner.doctor()
        self.assertTrue(report["ok"])
        self.assertEqual(report["ready_count"], 2)
        self.assertEqual(report["ready_providers"], ["agy", "local_farm"])
        self.assertEqual(len(runner.listProviders()), 5)

    def test_runTask_acp(self) -> None:
        """Route ACP requests to acp_driver and default cwd to projects_root."""
        acp = _StubDriver("acp", output="acp-done")
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            runner = harness.HarnessRunner(projects_root=root, acp_driver=acp)
            res = runner.runTask({"provider": "agy", "transport": "acp", "prompt": "Hi"})
            self.assertTrue(res["ok"])
            self.assertEqual(res["output"], "acp-done")
            self.assertEqual(acp.last_request["cwd"], str(root))

    def test_runTask_print(self) -> None:
        """Route print requests to print_driver."""
        prn = _StubDriver("print", output="print-done")
        runner = harness.HarnessRunner(print_driver=prn)
        res = runner.runTask({"provider": "codex", "transport": "print", "prompt": "Run"})
        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "print-done")
        self.assertEqual(prn.last_request["provider"], "codex")

    def test_runTask_farm(self) -> None:
        """Route local_farm requests to farm_driver."""
        farm = _StubDriver("openai_http", output="farm-done")
        runner = harness.HarnessRunner(farm_driver=farm)  # type: ignore[arg-type]
        res = runner.runTask({"provider": "local_farm", "prompt": "Summarize"})
        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "farm-done")

    def test_runTask_verify(self) -> None:
        """Invoke PostRunVerifier when verify=True and fail closed on errors."""
        prn = _StubDriver("print", output="edited")
        ver_ok = _StubVerifier(ok=True)
        runner_ok = harness.HarnessRunner(
            print_driver=prn, verifier=ver_ok  # type: ignore[arg-type]
        )
        res_ok = runner_ok.runTask(
            {
                "provider": "agy",
                "transport": "print",
                "prompt": "Fix",
                "verify": True,
                "changed_files": ["core/a.py"],
            }
        )
        self.assertTrue(res_ok["ok"])
        self.assertEqual(ver_ok.called_with, ["core/a.py"])
        self.assertTrue(res_ok["verification"]["ok"])

        ver_bad = _StubVerifier(ok=False)
        runner_bad = harness.HarnessRunner(
            print_driver=prn, verifier=ver_bad  # type: ignore[arg-type]
        )
        res_bad = runner_bad.runTask(
            {
                "provider": "agy",
                "transport": "print",
                "prompt": "Fix",
                "verify": True,
                "changed_files": ["core/bad.py"],
            }
        )
        self.assertFalse(res_bad["ok"])
        self.assertTrue("verification failed" in res_bad["error"].lower())


if __name__ == "__main__":
    unittest.main()
