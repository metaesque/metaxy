"""Unit tests for mxy.core.sandbox.MacOs."""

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

from mxy.core import sandbox  # MacOs, Policy, Result  # noqa: E402


class _FakeProc:
    """Minimal Popen double supporting normal completion and timeouts."""

    def __init__(
        self,
        pid: int = 4242,
        returncode: int = 0,
        stdout: str = "",
        stderr: str = "",
        timeout_once: bool = False,
    ) -> None:
        """Initialize fake subprocess attributes and call log."""
        self.pid = pid
        self.returncode = returncode
        self._stdout = stdout
        self._stderr = stderr
        self._timeout_once = timeout_once
        self.killed = False
        self.timeouts: List[Optional[float]] = []

    def communicate(self, timeout: Optional[float] = None) -> Tuple[str, str]:
        """Return captured output or raise TimeoutExpired on first call."""
        self.timeouts.append(timeout)
        if self._timeout_once:
            self._timeout_once = False
            raise subprocess.TimeoutExpired(
                cmd=["sandbox-exec"],
                timeout=float(timeout or 0.0),
                output="partial-out",
                stderr="partial-err",
            )
        return self._stdout, self._stderr

    def kill(self) -> None:
        """Record fallback proc.kill invocation."""
        self.killed = True


class TestMacOs(unittest.TestCase):
    """Verify macOS Seatbelt SBPL generation, wrapping, and killpg."""

    def test_isSupported(self) -> None:
        """Verify isSupported checks darwin platform and sandbox-exec."""
        ok = sandbox.MacOs(
            platform_name="darwin",
            which_fn=lambda _: "/usr/bin/sandbox-exec",
        )
        self.assertTrue(ok.isSupported())

        no_bin = sandbox.MacOs(platform_name="darwin", which_fn=lambda _: None)
        self.assertFalse(no_bin.isSupported())

        non_mac = sandbox.MacOs(
            platform_name="linux",
            which_fn=lambda _: "/usr/bin/sandbox-exec",
        )
        self.assertFalse(non_mac.isSupported())

    def test_escapeSbpl(self) -> None:
        """Verify escapeSbpl escapes quotes/backslashes and rejects controls."""
        self.assertEqual(sandbox.MacOs.escapeSbpl('a"b\\c'), 'a\\"b\\\\c')
        with self.assertRaises(ValueError):
            sandbox.MacOs.escapeSbpl("bad\npath")

    def test_buildProfile_readonly(self) -> None:
        """Verify read-only SBPL allows read_roots and denies network."""
        runner = sandbox.MacOs(
            platform_name="darwin",
            which_fn=lambda _: "/usr/bin/sandbox-exec",
        )
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            ro = root / "ro"
            rw = root / "rw"
            pol = sandbox.Policy(
                read_roots=[ro],
                write_roots=[rw],
                allow_network=False,
            )
            profile = runner.buildProfile(pol)
            for needle in (
                "(version 1)",
                "(deny default)",
                f'(allow file-read* (subpath "{ro}"))',
                f'(allow file-read* file-write* (subpath "{rw}"))',
                "(deny network*)",
            ):
                self.assertTrue(
                    needle in profile,
                    f"Missing {needle!r} in {len(profile)}B SBPL profile",
                )

    def test_buildProfile_network(self) -> None:
        """Verify allow_network=True emits (allow network*) in SBPL."""
        runner = sandbox.MacOs(
            platform_name="darwin",
            which_fn=lambda _: "/usr/bin/sandbox-exec",
        )
        profile = runner.buildProfile(sandbox.Policy(allow_network=True))
        self.assertTrue(
            "(allow network*)" in profile,
            f"Missing network allow in {len(profile)}B profile",
        )

    def test_buildCommand(self) -> None:
        """Verify buildCommand wraps argv with sandbox-exec -p <profile>."""
        runner = sandbox.MacOs(
            platform_name="darwin",
            which_fn=lambda _: "/usr/bin/sandbox-exec",
        )
        cmd = runner.buildCommand(["/bin/echo", "hi"], sandbox.Policy())
        self.assertEqual(cmd[0], "/usr/bin/sandbox-exec")
        self.assertEqual(cmd[1], "-p")
        self.assertTrue("(version 1)" in cmd[2])
        self.assertEqual(cmd[3:], ["/bin/echo", "hi"])

        missing = sandbox.MacOs(platform_name="darwin", which_fn=lambda _: None)
        with self.assertRaises(RuntimeError):
            missing.buildCommand(["/bin/echo", "hi"], sandbox.Policy())

    def test_killTree(self) -> None:
        """Verify killTree signals process group and handles ESRCH cleanly."""
        calls: List[Tuple[int, int]] = []
        runner = sandbox.MacOs(
            platform_name="darwin",
            getpgid_fn=lambda pid: pid + 10,
            killpg_fn=lambda pgid, sig: calls.append((pgid, sig)),
        )
        proc = _FakeProc(pid=500)
        self.assertTrue(runner.killTree(proc))
        expected_sig = getattr(signal, "SIGKILL", signal.SIGTERM)
        self.assertEqual(calls, [(510, expected_sig)])

        def _raise_esrch(_pgid: int, _sig: int) -> None:
            raise ProcessLookupError("gone")

        gone_runner = sandbox.MacOs(
            platform_name="darwin",
            getpgid_fn=lambda pid: pid,
            killpg_fn=_raise_esrch,
        )
        self.assertFalse(gone_runner.killTree(proc))

    def test_execute_success(self) -> None:
        """Verify execute runs with setsid, scrubbed env, and elapsed_ms."""
        captured: Dict[str, Any] = {}
        ticks = iter([10.0, 10.125])

        def _fake_popen(cmd: List[str], **kwargs: Any) -> _FakeProc:
            captured["cmd"] = cmd
            captured["kwargs"] = kwargs
            return _FakeProc(returncode=0, stdout="hello\n", stderr="")

        runner = sandbox.MacOs(
            popen_fn=_fake_popen,
            which_fn=lambda _: "/usr/bin/sandbox-exec",
            clock_fn=lambda: next(ticks),
            platform_name="darwin",
        )
        with tempfile.TemporaryDirectory() as td:
            work = Path(td).resolve()
            pol = sandbox.Policy(
                read_roots=[work],
                timeout_sec=7.5,
                env_allowlist=["PATH"],
                cwd=work,
            )
            res = runner.execute(["echo", "hello"], pol)

        self.assertTrue(res.ok)
        self.assertEqual(res.stdout, "hello\n")
        self.assertEqual(res.elapsed_ms, 125)
        self.assertEqual(res.backend_name, "macos-seatbelt")
        self.assertEqual(captured["kwargs"]["cwd"], str(work))
        self.assertTrue(captured["kwargs"]["start_new_session"])
        self.assertEqual(captured["kwargs"]["encoding"], "utf-8")
        self.assertEqual(captured["kwargs"]["errors"], "replace")
        self.assertEqual(set(captured["kwargs"]["env"].keys()) - {"PATH"}, set())

    def test_execute_timeout(self) -> None:
        """Verify execute kills process group on timeout with exit 124."""
        killed_groups: List[int] = []
        ticks = iter([5.0, 6.5])
        fake_proc = _FakeProc(
            pid=777,
            stdout="-tail",
            stderr="",
            timeout_once=True,
        )
        runner = sandbox.MacOs(
            popen_fn=lambda cmd, **kw: fake_proc,
            which_fn=lambda _: "/usr/bin/sandbox-exec",
            getpgid_fn=lambda pid: pid,
            killpg_fn=lambda pgid, sig: killed_groups.append(pgid),
            clock_fn=lambda: next(ticks),
            platform_name="darwin",
        )
        res = runner.execute(["sleep", "99"], sandbox.Policy(timeout_sec=1.5))
        self.assertFalse(res.ok)
        self.assertTrue(res.timed_out)
        self.assertEqual(res.exit_code, 124)
        self.assertEqual(res.elapsed_ms, 1500)
        self.assertEqual(res.stdout, "partial-out-tail")
        self.assertEqual(res.stderr, "partial-err")
        self.assertEqual(killed_groups, [777])


if __name__ == "__main__":
    unittest.main()
