"""Unit tests for mxy.core.harness.PrintDriver."""

"""Unit tests for mxy.core.harness.PrintDriver."""

import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from typing import Any, List, Sequence

_CORE_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if _CORE_LIB.is_dir() and str(_CORE_LIB) not in sys.path:
    sys.path.insert(0, str(_CORE_LIB))

from mxy.core import harness  # PrintDriver  # noqa: E402

"""Unit tests for mxy.core.harness.PrintDriver."""

"""Unit tests for mxy.core.harness.PrintDriver."""

import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from typing import Any, List, Sequence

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

    def test_buildCommand_stream(self) -> None:
        """Select stream-json output format on agy when stream is enabled."""
        drv = harness.PrintDriver()
        cmd = drv.buildCommand(
            {"provider": "agy", "prompt": "Check", "stream": True},
            binary_path="/opt/homebrew/bin/agy",
        )
        self.assertEqual(
            cmd,
            ["/opt/homebrew/bin/agy", "--output-format", "stream-json", "--print=Check"],
        )

    def test_formatStreamEvent(self) -> None:
        """Format init, tool_info, response delta, and completion events."""
        init_txt = harness.PrintDriver.formatStreamEvent(
            {"type": "init", "conversation_id": "bcaa224b-c5e2-4320"}
        )
        self.assertEqual(init_txt, "session started (bcaa224b)")
        tool_txt = harness.PrintDriver.formatStreamEvent(
            {
                "type": "step_update",
                "step": {
                    "status": "ACTIVE",
                    "tool_info": {"name": "Read", "parameters": {"path": "tasks/Makefile"}},
                },
            }
        )
        self.assertEqual(tool_txt, "tool Read (active): tasks/Makefile")
        delta_txt = harness.PrintDriver.formatStreamEvent({"text_delta": "chunk"})
        self.assertEqual(delta_txt, "generating response...")
        done_txt = harness.PrintDriver.formatStreamEvent(
            {"status": "SUCCESS", "response": "ok", "usage": {"total_tokens": 120}}
        )
        self.assertEqual(done_txt, "completed (SUCCESS, tokens=120)")

    def test_parseJsonOutput_stream(self) -> None:
        """Unwrap terminal summary dict from agy stream-json NDJSON output."""
        ndjson = "\n".join(
            [
                json.dumps({"type": "init", "conversation_id": "abc12345"}),
                json.dumps({"text_delta": "partial"}),
                json.dumps(
                    {
                        "conversation_id": "abc12345",
                        "status": "SUCCESS",
                        "response": "final summary",
                        "usage": {"total_tokens": 500},
                    }
                ),
            ]
        )
        parsed, text_out = harness.PrintDriver.parseJsonOutput(ndjson)
        self.assertIsInstance(parsed, dict)
        self.assertEqual(parsed["conversation_id"], "abc12345")
        self.assertEqual(text_out, "final summary")

    def test_run_streaming(self) -> None:
        """Stream live NDJSON progress lines, deduplicate deltas, and parse result."""
        lines = [
            json.dumps({"type": "init", "conversation_id": "deadbeef-1111"}) + "\n",
            json.dumps({"step": {"status": "ACTIVE", "tool_info": {"name": "Bash"}}}) + "\n",
            json.dumps({"text_delta": "a"}) + "\n",
            json.dumps({"text_delta": "b"}) + "\n",
            json.dumps({"status": "SUCCESS", "response": "streamed-ok", "usage": {"total_tokens": 99}}) + "\n",
        ]

        class _FakeStreamProc:
            def __init__(self) -> None:
                self.stdout = io.StringIO("".join(lines))
                self.stderr = io.StringIO("")

            def poll(self) -> int:
                return 0

            def wait(self) -> int:
                return 0

            def kill(self) -> None:
                pass

        progress: List[str] = []
        with tempfile.TemporaryDirectory() as td:
            drv = harness.PrintDriver(
                popen_fn=lambda *_a, **_kw: _FakeStreamProc(),
                which_fn=lambda _n: "/opt/homebrew/bin/agy",
                progress_fn=progress.append,
            )
            res = drv.run(
                {"provider": "agy", "prompt": "Go", "cwd": td, "stream": True}
            )
        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "streamed-ok")
        self.assertEqual(res["parsed_json"]["status"], "SUCCESS")
        gen_lines = [p for p in progress if "generating response..." in p]
        self.assertEqual(len(gen_lines), 1)
        self.assertTrue(any("tool Bash (active)" in p for p in progress))

    def test_parseJsonOutput_nestedAgy(self) -> None:
        """Unwrap agy 1.6.5 nested step_update and result NDJSON envelopes."""
        step_ev = {
            "event": "step_update",
            "step_update": {
                "state": "ACTIVE",
                "tool_name": "run_command",
                "tool_info": {
                    "name": "run_command",
                    "parameters": {"CommandLine": "make test"},
                },
            },
        }
        self.assertEqual(
            harness.PrintDriver.formatStreamEvent(step_ev),
            "tool run_command (active): make test",
        )
        res_ev = {
            "event": "result",
            "result": {
                "conversation_id": "afd9bef6",
                "status": "SUCCESS",
                "response": "clean markdown summary",
                "usage": {"total_tokens": 32543},
            },
        }
        ndjson = json.dumps(step_ev) + "\n" + json.dumps(res_ev) + "\n"
        parsed, text_out = harness.PrintDriver.parseJsonOutput(ndjson)
        self.assertEqual(text_out, "clean markdown summary")
        self.assertEqual(parsed["status"], "SUCCESS")
        self.assertEqual(parsed["usage"]["total_tokens"], 32543)

    def test_run_parentMakefileDir(self) -> None:
        """Auto-append parent PROJECTS_ROOT --add-dir when ../.Makefile.inherit exists."""
        seen: List[List[str]] = []

        def fake_run(
            cmd: Sequence[str], _cwd: Path, _timeout: float
        ) -> subprocess.CompletedProcess[str]:
            seen.append(list(cmd))
            return subprocess.CompletedProcess(
                list(cmd), 0, json.dumps({"response": "ok"}), ""
            )

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            (root / ".Makefile.inherit").write_text("# root\n", encoding="utf-8")
            proj = root / "canary"
            proj.mkdir()
            drv = harness.PrintDriver(
                cmd_runner=fake_run,
                which_fn=lambda _n: "/opt/homebrew/bin/agy",
            )
            res = drv.run({"provider": "agy", "prompt": "Test", "cwd": str(proj)})
        self.assertTrue(res["ok"])
        self.assertTrue("--add-dir" in seen[0])
        self.assertTrue(str(root) in seen[0])

    def test_formatStreamEvent_tokens(self) -> None:
        """Relativize sandbox paths and emit per-turn LLM token usage lines."""
        cwd = Path("/tmp/evals/run1/02_agy/canary")
        read_done = {
            "event": "step_update",
            "step_update": {
                "state": "DONE",
                "duration_seconds": 0.85,
                "tool_info": {
                    "name": "read_file",
                    "parameters": {
                        "Path": "/tmp/evals/run1/02_agy/canary/lib/python/mxy/canary/CanaryProbe.py"
                    },
                },
            },
        }
        self.assertEqual(
            harness.PrintDriver.formatStreamEvent(read_done, cwd=cwd),
            "tool read_file (done, 0.8s): lib/python/mxy/canary/CanaryProbe.py",
        )
        llm_done = {
            "event": "step_update",
            "step_update": {
                "step_index": 5,
                "state": "DONE",
                "step_type": "agent_response",
                "duration_seconds": 11.55,
                "usage": {
                    "input_tokens": 3970,
                    "output_tokens": 1054,
                    "thinking_tokens": 480,
                },
            },
        }
        self.assertEqual(
            harness.PrintDriver.formatStreamEvent(llm_done, cwd=cwd),
            "step 5 llm (11.6s): in=3970 out=1054 think=480",
        )


if __name__ == "__main__":
    unittest.main()
