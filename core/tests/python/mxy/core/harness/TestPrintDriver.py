"""Unit tests for mxy.core.harness.PrintDriver."""

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from typing import List, Sequence

_CORE_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if _CORE_LIB.is_dir() and str(_CORE_LIB) not in sys.path:
    sys.path.insert(0, str(_CORE_LIB))

from mxy.core import harness  # PrintDriver  # noqa: E402


class TestPrintDriver(unittest.TestCase):
    """Verify headless print CLI flag mapping, JSON/JSONL parsing, and errors."""

    def test_buildCommand_agy(self) -> None:
        """Emit verified agy --print=<prompt> argv after options."""
        drv = harness.PrintDriver()
        cmd = drv.buildCommand(
            {
                "provider": "agy",
                "prompt": "Summarize diff",
                "effort": "high",
                "mode": "plan",
                "add_dirs": ["core", "chatx"],
                "json_schema": {"type": "object"},
                "sandbox": True,
            },
            binary_path="/opt/homebrew/bin/agy",
        )
        self.assertEqual(
            cmd,
            [
                "/opt/homebrew/bin/agy",
                "--output-format",
                "json",
                "--effort",
                "high",
                "--mode",
                "plan",
                "--add-dir",
                "core",
                "--add-dir",
                "chatx",
                "--json-schema",
                '{"type":"object"}',
                "--sandbox",
                "--print=Summarize diff",
            ],
        )

    def test_buildCommand_codex(self) -> None:
        """Map codex headless calls strictly to codex exec --json (never -p)."""
        drv = harness.PrintDriver()
        cmd = drv.buildCommand(
            {"provider": "codex", "prompt": "Audit tests", "model": "o4-mini"},
            binary_path="/usr/local/bin/codex",
        )
        self.assertEqual(
            cmd,
            ["/usr/local/bin/codex", "exec", "--json", "--model", "o4-mini", "Audit tests"],
        )
        self.assertFalse("-p" in cmd)

    def test_buildCommand_gemini(self) -> None:
        """Map gemini and claude print calls to -p --output-format json."""
        drv = harness.PrintDriver()
        gem_cmd = drv.buildCommand(
            {"provider": "gemini", "prompt": "Hello", "sandbox": True},
            binary_path="/opt/homebrew/bin/gemini",
        )
        self.assertEqual(
            gem_cmd,
            ["/opt/homebrew/bin/gemini", "-p", "Hello", "--output-format", "json", "--sandbox"],
        )
        cl_cmd = drv.buildCommand(
            {"provider": "claude", "prompt": "Hello", "add_dirs": ["agent"]},
            binary_path="/usr/local/bin/claude",
        )
        self.assertEqual(
            cl_cmd,
            ["/usr/local/bin/claude", "-p", "Hello", "--output-format", "json", "--add-dir", "agent"],
        )

    def test_parseJsonOutput_jsonl(self) -> None:
        """Parse single JSON objects, JSONL event streams, and plain fallbacks."""
        obj, txt = harness.PrintDriver.parseJsonOutput(json.dumps({"result": "all green"}))
        self.assertEqual(obj, {"result": "all green"})
        self.assertEqual(txt, "all green")

        jsonl = (
            json.dumps({"type": "start"}) + "\n"
            + json.dumps({"type": "done", "item": {"text": "final answer"}}) + "\n"
        )
        events, txt2 = harness.PrintDriver.parseJsonOutput(jsonl)
        self.assertEqual(len(events), 2)
        self.assertEqual(txt2, "final answer")

        none_obj, plain = harness.PrintDriver.parseJsonOutput("plain text fallback")
        self.assertIsNone(none_obj)
        self.assertEqual(plain, "plain text fallback")

    def test_run_success(self) -> None:
        """Execute headless command via injected cmd_runner and parse JSON output."""
        seen: List[List[str]] = []

        def fake_run(
            cmd: Sequence[str], cwd: Path, timeout: float
        ) -> subprocess.CompletedProcess[str]:
            seen.append(list(cmd))
            return subprocess.CompletedProcess(
                list(cmd), 0, json.dumps({"response": "ok-42"}), ""
            )

        ticks = iter([2.0, 2.05])
        with tempfile.TemporaryDirectory() as td:
            cwd = Path(td).resolve()
            drv = harness.PrintDriver(
                cmd_runner=fake_run,
                which_fn=lambda n: "/opt/homebrew/bin/agy" if n == "agy" else None,
                clock_fn=lambda: next(ticks, 2.1),
            )
            res = drv.run({"provider": "agy", "prompt": "Ping", "cwd": str(cwd)})

        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "ok-42")
        self.assertEqual(res["parsed_json"], {"response": "ok-42"})
        self.assertGreaterEqual(res["duration_ms"], 1)
        self.assertEqual(seen[0][0], "/opt/homebrew/bin/agy")

    def test_run_failure(self) -> None:
        """Report missing binaries and non-zero exit codes cleanly."""
        drv_missing = harness.PrintDriver(which_fn=lambda _n: None)
        res_miss = drv_missing.run({"provider": "codex", "prompt": "hi"})
        self.assertFalse(res_miss["ok"])
        self.assertEqual(res_miss["exit_code"], 127)

        drv_err = harness.PrintDriver(
            cmd_runner=lambda c, _d, _t: subprocess.CompletedProcess(list(c), 2, "", "auth failed"),
            which_fn=lambda _n: "/bin/agy",
        )
        res_err = drv_err.run({"provider": "agy", "prompt": "hi"})
        self.assertFalse(res_err["ok"])
        self.assertEqual(res_err["exit_code"], 2)
        self.assertEqual(res_err["error"], "auth failed")

    def test_run_softDenial(self) -> None:
        """Fail closed when agy exits 0 with denied_actions and empty response."""
        payload = {
            "status": "SUCCESS",
            "response": "",
            "denied_actions": [{"action": "command", "display_name": "Bash"}],
        }
        drv = harness.PrintDriver(
            cmd_runner=lambda c, _d, _t: subprocess.CompletedProcess(
                list(c), 0, json.dumps(payload), "tool auto-denied"
            ),
            which_fn=lambda _n: "/opt/homebrew/bin/agy",
        )
        res = drv.run({"provider": "agy", "prompt": "List files"})
        self.assertFalse(res["ok"])
        self.assertEqual(res["exit_code"], 1)
        self.assertEqual(res["output"], "")
        self.assertTrue("Bash" in res["error"])


if __name__ == "__main__":
    unittest.main()
