"""Unit tests for mxy.core.harness.HarnessSpec."""

from pathlib import Path
import sys
import unittest

_CORE_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if _CORE_LIB.is_dir() and str(_CORE_LIB) not in sys.path:
    sys.path.insert(0, str(_CORE_LIB))

from mxy.core import harness  # HarnessSpec  # noqa: E402
from mxy.core import workspace  # PackageExports  # noqa: E402


class TestHarnessSpec(unittest.TestCase):
    """Verify provider catalog, binary detection, request normalization, and I/O."""

    def test_listProviders(self) -> None:
        """Return all five vendor-neutral providers with isolated copies."""
        specs = harness.HarnessSpec.listProviders()
        ids = [item["id"] for item in specs]
        self.assertEqual(
            ids, ["agy", "claude", "codex", "gemini", "local_farm"]
        )
        specs[0]["transports"].append("mutated")
        fresh = harness.HarnessSpec.getProvider("agy")
        self.assertEqual(fresh["transports"], ["acp", "print"])
        self.assertEqual(fresh["print_args"], ["--output-format", "json"])
        codex = harness.HarnessSpec.getProvider("codex")
        self.assertEqual(codex["print_args"], ["exec", "--json"])

    def test_getProvider_invalid(self) -> None:
        """Raise ValueError when requesting an unregistered provider."""
        with self.assertRaises(ValueError):
            harness.HarnessSpec.getProvider("unknown_vendor")

    def test_resolveBinary_acp(self) -> None:
        """Resolve provider ACP vs print binary names via injected which_fn."""
        fake_bins = {
            "agy": "/opt/homebrew/bin/agy",
            "claude": "/usr/local/bin/claude",
            "claude-agent-acp": "/usr/local/bin/claude-agent-acp",
            "codex": "/usr/local/bin/codex",
        }
        which_fn = lambda name: fake_bins.get(name)
        self.assertEqual(
            harness.HarnessSpec.resolveBinary("claude", "print", which_fn=which_fn),
            "/usr/local/bin/claude",
        )
        self.assertEqual(
            harness.HarnessSpec.resolveBinary("claude", "acp", which_fn=which_fn),
            "/usr/local/bin/claude-agent-acp",
        )
        self.assertIsNone(
            harness.HarnessSpec.resolveBinary("codex", "acp", which_fn=which_fn)
        )
        self.assertIsNone(
            harness.HarnessSpec.resolveBinary("local_farm", "openai_http", which_fn=which_fn)
        )

    def test_detectProviders_offline(self) -> None:
        """Report readiness accurately from injected binaries and farm config."""
        fake_bins = {"agy": "/opt/homebrew/bin/agy", "gemini": "/opt/homebrew/bin/gemini"}
        rows = harness.HarnessSpec.detectProviders(
            which_fn=lambda name: fake_bins.get(name),
            farm_config={
                "endpoint": "http://100.64.0.1:4000/v1",
                "has_api_key": True,
                "sdk_available": False,
            },
        )
        by_id = {row["id"]: row for row in rows}
        self.assertTrue(by_id["agy"]["ready"])
        self.assertEqual(by_id["agy"]["available_transports"], ["acp", "print"])
        self.assertFalse(by_id["claude"]["ready"])
        self.assertTrue(by_id["local_farm"]["ready"])
        self.assertEqual(by_id["local_farm"]["available_transports"], ["openai_http"])
        self.assertTrue(by_id["local_farm"]["has_api_key"])

    def test_normalizeRequest_defaults(self) -> None:
        """Normalize minimal request with default provider transport and timeout."""
        req = harness.HarnessSpec.normalizeRequest(
            {
                "provider": "AGY",
                "prompt": "  Inspect repo  ",
                "add_dirs": ["core", "core", "agent"],
                "sandbox": True,
            }
        )
        self.assertEqual(req["provider"], "agy")
        self.assertEqual(req["transport"], "acp")
        self.assertEqual(req["prompt"], "Inspect repo")
        self.assertEqual(req["add_dirs"], ["core", "agent"])
        self.assertTrue(req["sandbox"])
        self.assertEqual(req["timeout_sec"], harness.HarnessSpec.DEFAULT_TIMEOUT_SEC)

    def test_normalizeRequest_invalid(self) -> None:
        """Reject empty prompts, unsupported transports, and invalid timeouts."""
        with self.assertRaises(ValueError):
            harness.HarnessSpec.normalizeRequest({"provider": "agy", "prompt": "   "})
        with self.assertRaises(ValueError):
            harness.HarnessSpec.normalizeRequest(
                {"provider": "local_farm", "transport": "acp", "prompt": "hi"}
            )
        with self.assertRaises(ValueError):
            harness.HarnessSpec.normalizeRequest(
                {"provider": "agy", "prompt": "hi", "timeout_sec": 0}
            )

    def test_buildResult(self) -> None:
        """Build canonical JSON-serializable result dict with clamped duration."""
        res = harness.HarnessSpec.buildResult(
            provider="agy",
            transport="print",
            ok=True,
            output="done",
            exit_code=0,
            duration_ms=-5,
            parsed_json={"status": "ok"},
            meta={"model": "default"},
        )
        self.assertTrue(res["ok"])
        self.assertEqual(res["duration_ms"], 0)
        self.assertEqual(res["parsed_json"], {"status": "ok"})
        self.assertEqual(res["meta"]["model"], "default")

    def test_flow_lazyExports(self) -> None:
        """Verify mxy.core.harness uses PEP 549/562 lazy PackageExports."""
        self.assertIsInstance(harness, workspace.PackageExports.ExportModule)
        self.assertTrue("HarnessSpec" in harness.__all__)
        self.assertTrue("PostRunVerifier" in harness.__all__)
        self.assertIsInstance(harness.HarnessSpec, type)


if __name__ == "__main__":
    unittest.main()
