"""Unit tests for mxy.core.sandbox.Linux."""

import signal
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import sandbox  # Interface, Linux, Policy  # noqa: E402


class _FakeProc:
    """Minimal Popen double supporting normal runs and timeout exceptions."""

    def __init__(
        self,
        pid: int = 8100,
        returncode: int = 0,
        stdout: str = "",
        stderr: str = "",
        timeout_once: bool = False,
    ) -> None:
        """Initialize fake subprocess fields."""
        self.pid = pid
        self.returncode = returncode
        self._stdout = stdout
        self._stderr = stderr
        self._timeout_once = timeout_once
        self.killed = False

    def communicate(self, timeout: Optional[float] = None) -> Tuple[str, str]:
        """Return captured streams or raise TimeoutExpired once."""
        if self._timeout_once:
            self._timeout_once = False
            raise subprocess.TimeoutExpired(
                cmd=["bwrap"],
                timeout=float(timeout or 0.0),
                output="head-out",
                stderr="head-err",
            )
        return self._stdout, self._stderr

    def kill(self) -> None:
        """Record fallback proc.kill invocation."""
        self.killed = True


class TestLinux(unittest.TestCase):
    """Verify Linux bubblewrap isolation, fallback execution, and killpg."""

    def test_isSupported(self) -> None:
        """Verify isSupported returns True only on Linux platforms."""
        self.assertTrue(sandbox.Linux(platform_name="linux").isSupported())
        self.assertFalse(sandbox.Linux(platform_name="darwin").isSupported())
        self.assertFalse(sandbox.Linux(platform_name="win32").isSupported())

    def test_activeBackendName(self) -> None:
        """Verify backend_name reports linux-bwrap vs linux-subprocess."""
        with_bwrap = sandbox.Linux(
            platform_name="linux",
            which_fn=lambda name: "/usr/bin/bwrap" if name == "bwrap" else None,
        )
        self.assertTrue(with_bwrap.hasBwrap())
        self.assertEqual(with_bwrap.activeBackendName(), "linux-bwrap")

        no_bwrap = sandbox.Linux(platform_name="linux", which_fn=lambda _: None)
        self.assertFalse(no_bwrap.hasBwrap())
        self.assertEqual(no_bwrap.activeBackendName(), "linux-subprocess")

    def test_buildBwrapCommand(self) -> None:
        """Verify bwrap flags include ro-bind, bind, chdir, and unshare-net."""
        runner = sandbox.Linux(
            platform_name="linux",
            which_fn=lambda _: "/usr/bin/bwrap",
            path_exists_fn=lambda p: p in ("/usr", "/bin"),
        )
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            ro = root / "ro"
            rw = root / "rw"
            pol_no_net = sandbox.Policy(
                read_roots=[ro],
                write_roots=[rw],
                allow_network=False,
                cwd=rw,
            )
            cmd = runner.buildBwrapCommand(["python3", "-V"], pol_no_net)
            self.assertEqual(cmd[0], "/usr/bin/bwrap")
            self.assertIn("--unshare-net", cmd)
            self.assertIn("--ro-bind", cmd)
            self.assertIn(str(ro), cmd)
            self.assertIn("--bind", cmd)
            self.assertIn(str(rw), cmd)
            self.assertIn("--chdir", cmd)
            self.assertEqual(cmd[-3:], ["--", "python3", "-V"])

            pol_net = sandbox.Policy(allow_network=True)
            cmd_net = runner.buildBwrapCommand(["echo", "ok"], pol_net)
            self.assertNotIn("--unshare-net", cmd_net)

    def test_killTree(self) -> None:
        """Verify killTree uses os.killpg and falls back to proc.kill cleanly."""
        calls: List[Tuple[int, int]] = []
        runner = sandbox.Linux(
            platform_name="linux",
            getpgid_fn=lambda pid: pid + 5,
            killpg_fn=lambda pgid, sig: calls.append((pgid, sig)),
        )
        proc = _FakeProc(pid=900)
        self.assertTrue(runner.killTree(proc))
        expected_sig = getattr(signal, "SIGKILL", signal.SIGTERM)
        self.assertEqual(calls, [(905, expected_sig)])

        def _raise_esrch(_pgid: int, _sig: int) -> None:
            raise ProcessLookupError("gone")

        gone = sandbox.Linux(
            platform_name="linux",
            getpgid_fn=lambda pid: pid,
            killpg_fn=_raise_esrch,
        )
        self.assertFalse(gone.killTree(proc))

    def test_execute_bwrap(self) -> None:
        """Verify execute invokes bwrap with setsid and linux-bwrap backend."""
        captured: Dict[str, Any] = {}
        ticks = iter([1.0, 1.05])

        def _fake_popen(cmd: List[str], **kwargs: Any) -> _FakeProc:
            captured["cmd"] = cmd
            captured["kwargs"] = kwargs
            return _FakeProc(returncode=0, stdout="ok\n", stderr="")

        runner = sandbox.Linux(
            popen_fn=_fake_popen,
            which_fn=lambda _: "/usr/bin/bwrap",
            clock_fn=lambda: next(ticks),
            platform_name="linux",
            path_exists_fn=lambda _: False,
        )
        res = runner.execute(["echo", "ok"], sandbox.Policy(env_allowlist=["PATH"]))
        self.assertTrue(res.ok)
        self.assertEqual(res.backend_name, "linux-bwrap")
        self.assertEqual(res.elapsed_ms, 50)
        self.assertEqual(captured["cmd"][0], "/usr/bin/bwrap")
        self.assertTrue(captured["kwargs"]["start_new_session"])

    def test_execute_fallback(self) -> None:
        """Verify execute falls back to env-scrubbed subprocess without bwrap."""
        captured: Dict[str, Any] = {}
        ticks = iter([2.0, 2.02])

        def _fake_popen(cmd: List[str], **kwargs: Any) -> _FakeProc:
            captured["cmd"] = cmd
            captured["kwargs"] = kwargs
            return _FakeProc(returncode=0, stdout="fb\n")

        runner = sandbox.Linux(
            popen_fn=_fake_popen,
            which_fn=lambda _: None,
            clock_fn=lambda: next(ticks),
            platform_name="linux",
        )
        res = runner.execute(["/bin/true"], sandbox.Policy(env_allowlist=["PATH"]))
        self.assertTrue(res.ok)
        self.assertEqual(res.backend_name, "linux-subprocess")
        self.assertEqual(captured["cmd"], ["/bin/true"])
        self.assertTrue(captured["kwargs"]["start_new_session"])
        self.assertEqual(captured["kwargs"]["encoding"], "utf-8")

    def test_execute_timeout(self) -> None:
        """Verify timeout triggers killTree and preserves partial streams."""
        killed: List[int] = []
        ticks = iter([3.0, 4.2])
        proc = _FakeProc(pid=612, stdout="-tail", timeout_once=True)
        runner = sandbox.Linux(
            popen_fn=lambda cmd, **kw: proc,
            which_fn=lambda _: None,
            getpgid_fn=lambda pid: pid,
            killpg_fn=lambda pgid, sig: killed.append(pgid),
            clock_fn=lambda: next(ticks),
            platform_name="linux",
        )
        res = runner.execute(["sleep", "9"], sandbox.Policy(timeout_sec=1.0))
        self.assertTrue(res.timed_out)
        self.assertEqual(res.exit_code, 124)
        self.assertEqual(res.stdout, "head-out-tail")
        self.assertEqual(res.stderr, "head-err")
        self.assertEqual(res.backend_name, "linux-subprocess")
        self.assertEqual(killed, [612])

    def test_flow_forCurrentOs(self) -> None:
        """Verify Interface.forCurrentOs instantiates real Linux backend."""
        runner = sandbox.Interface.forCurrentOs(
            platform_name="linux", which_fn=lambda _: None
        )
        self.assertIsInstance(runner, sandbox.Linux)
        self.assertEqual(runner.activeBackendName(), "linux-subprocess")


if __name__ == "__main__":
    unittest.main()
