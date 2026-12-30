"""Unit tests for mxy.core.harness.AcpDriver."""

import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from typing import Any, Dict, List

_CORE_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if _CORE_LIB.is_dir() and str(_CORE_LIB) not in sys.path:
    sys.path.insert(0, str(_CORE_LIB))

from mxy.core import harness  # AcpDriver  # noqa: E402


class _FakeAcpProc:
    """In-memory subprocess.Popen double for ACP stdio JSON-RPC tests."""

    def __init__(self, stdout_lines: List[str], stderr_text: str = "") -> None:
        self.stdin = io.StringIO()
        self.stdout = io.StringIO("".join(stdout_lines))
        self.stderr = io.StringIO(stderr_text)
        self.terminated: bool = False
        self.killed: bool = False
        self._rc: int | None = None

    def poll(self) -> int | None:
        return self._rc

    def terminate(self) -> None:
        self.terminated = True
        self._rc = 0

    def kill(self) -> None:
        self.killed = True
        self._rc = -9

    def wait(self, timeout: float = 0.0) -> int:
        if self._rc is None:
            self._rc = 0
        return self._rc


class TestAcpDriver(unittest.TestCase):
    """Verify ACP v1 command building, JSON-RPC framing, errors, and timeouts."""

    def test_buildCommand_providers(self) -> None:
        """Build unmodified ACP argv for agy, gemini, claude, and codex."""
        drv = harness.AcpDriver()
        agy_cmd = drv.buildCommand(
            {"provider": "agy", "add_dirs": ["core", "agent"]},
            binary_path="/opt/homebrew/bin/agy",
        )
        self.assertEqual(
            agy_cmd,
            [
                "/opt/homebrew/bin/agy",
                "acp",
                "--stdio",
                "--process-per-session",
                "--add-dir",
                "core",
                "--add-dir",
                "agent",
            ],
        )
        self.assertEqual(
            drv.buildCommand({"provider": "gemini"}, binary_path="/bin/gemini"),
            ["/bin/gemini", "--experimental-acp"],
        )
        self.assertEqual(
            drv.buildCommand({"provider": "claude"}, binary_path="/bin/claude-agent-acp"),
            ["/bin/claude-agent-acp"],
        )
        self.assertEqual(
            drv.buildCommand({"provider": "codex"}, binary_path="/bin/codex-acp"),
            ["/bin/codex-acp"],
        )

    def test_encodeRpc_parse(self) -> None:
        """Encode valid JSON-RPC 2.0 lines and ignore non-JSON stdout noise."""
        wire = harness.AcpDriver.encodeRpc("initialize", {"protocolVersion": 1}, req_id=1)
        self.assertTrue(wire.endswith("\n"))
        parsed = harness.AcpDriver.parseRpcLine(wire)
        self.assertIsNotNone(parsed)
        self.assertEqual(parsed["id"], 1)
        self.assertEqual(parsed["method"], "initialize")
        self.assertIsNone(harness.AcpDriver.parseRpcLine("debug: starting up"))
        self.assertIsNone(harness.AcpDriver.parseRpcLine("{not valid json"))

    def test_run_handshake(self) -> None:
        """Complete initialize, session/new, streamed updates, and shutdown."""
        responses = [
            "banner log line ignored\n",
            json.dumps({"jsonrpc": "2.0", "id": 1, "result": {"protocolVersion": 1}}) + "\n",
            json.dumps({"jsonrpc": "2.0", "id": 2, "result": {"sessionId": "sess-42"}}) + "\n",
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "method": "session/update",
                    "params": {"update": {"content": {"text": "Hello "}}},
                }
            ) + "\n",
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "method": "session/update",
                    "params": {"update": {"content": {"text": "world"}}},
                }
            ) + "\n",
            json.dumps({"jsonrpc": "2.0", "id": 3, "result": {"stopReason": "end_turn"}}) + "\n",
        ]
        fake_proc = _FakeAcpProc(responses)
        spawned: List[List[str]] = []

        def fake_popen(cmd: List[str], **_kw: Any) -> _FakeAcpProc:
            spawned.append(list(cmd))
            return fake_proc

        ticks = iter([10.0, 10.01, 10.02, 10.03, 10.04, 10.05, 10.06, 10.07, 10.08, 10.12])
        with tempfile.TemporaryDirectory() as td:
            cwd = Path(td).resolve()
            drv = harness.AcpDriver(
                popen_fn=fake_popen,
                which_fn=lambda n: "/opt/homebrew/bin/agy" if n == "agy" else None,
                clock_fn=lambda: next(ticks, 10.2),
            )
            res = drv.run({"provider": "agy", "prompt": "Say hello", "cwd": str(cwd)})

        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "Hello world")
        self.assertEqual(res["meta"]["session_id"], "sess-42")
        self.assertGreaterEqual(res["duration_ms"], 1)
        self.assertTrue(fake_proc.terminated)
        self.assertEqual(spawned[0][0], "/opt/homebrew/bin/agy")

    def test_run_missing(self) -> None:
        """Return exit_code 127 when ACP binary is absent from PATH."""
        drv = harness.AcpDriver(which_fn=lambda _n: None)
        res = drv.run({"provider": "agy", "prompt": "hi"})
        self.assertFalse(res["ok"])
        self.assertEqual(res["exit_code"], 127)
        self.assertTrue("not found" in res["error"])

    def test_run_rpcError(self) -> None:
        """Surface JSON-RPC error objects and terminate child process cleanly."""
        fake_proc = _FakeAcpProc(
            [json.dumps({"jsonrpc": "2.0", "id": 1, "error": {"code": -32000, "message": "auth required"}}) + "\n"]
        )
        drv = harness.AcpDriver(
            popen_fn=lambda *_a, **_kw: fake_proc,
            which_fn=lambda _n: "/bin/agy",
        )
        res = drv.run({"provider": "agy", "prompt": "hi"})
        self.assertFalse(res["ok"])
        self.assertTrue("auth required" in res["error"])
        self.assertTrue(fake_proc.terminated)

    def test_run_timeout(self) -> None:
        """Abort stalled session on deadline expiry and terminate child process."""
        fake_proc = _FakeAcpProc([])
        ticks = iter([0.0, 5.0, 5.1])
        drv = harness.AcpDriver(
            popen_fn=lambda *_a, **_kw: fake_proc,
            which_fn=lambda _n: "/bin/agy",
            clock_fn=lambda: next(ticks, 6.0),
        )
        res = drv.run({"provider": "agy", "prompt": "hi", "timeout_sec": 1.0})
        self.assertFalse(res["ok"])
        self.assertTrue("timed out" in res["error"])
        self.assertTrue(fake_proc.terminated)


if __name__ == "__main__":
    unittest.main()
