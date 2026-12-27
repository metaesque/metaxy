"""Unit tests for mxy.core.sandbox.Windows."""

import subprocess
import sys
import tempfile
import types
import unittest
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import sandbox  # Interface, Policy, Windows  # noqa: E402


class _FakeProc:
    """Minimal Popen double supporting normal completion and timeouts."""

    def __init__(
        self,
        pid: int = 3300,
        returncode: int = 0,
        stdout: str = "",
        stderr: str = "",
        timeout_once: bool = False,
    ) -> None:
        """Initialize fake Windows subprocess state."""
        self.pid = pid
        self.returncode = returncode
        self._stdout = stdout
        self._stderr = stderr
        self._timeout_once = timeout_once
        self.killed = False

    def communicate(self, timeout: Optional[float] = None) -> Tuple[str, str]:
        """Return streams or raise TimeoutExpired once."""
        if self._timeout_once:
            self._timeout_once = False
            raise subprocess.TimeoutExpired(
                cmd=["python.exe"],
                timeout=float(timeout or 0.0),
                output="win-head",
                stderr="win-err",
            )
        return self._stdout, self._stderr

    def kill(self) -> None:
        """Record fallback proc.kill invocation."""
        self.killed = True


class _FakeKernel32:
    """Deterministic stub for Win32 Job Object kernel32 functions."""

    def __init__(self, fail_assign: bool = False) -> None:
        """Initialize call trace flags."""
        self.fail_assign = fail_assign
        self.terminated: List[Tuple[int, int]] = []
        self.closed: List[int] = []
        self.assigned: List[Tuple[int, int]] = []

    def CreateJobObjectW(self, _attrs: Any, _name: Any) -> int:
        """Return synthetic job handle."""
        return 101

    def SetInformationJobObject(
        self, _job: int, info_class: int, _info_ptr: Any, size: int
    ) -> int:
        """Validate extended limit info class and positive struct size."""
        return 1 if info_class == 9 and size > 0 else 0

    def OpenProcess(self, _access: int, _inherit: bool, pid: int) -> int:
        """Return synthetic process handle derived from pid."""
        return 200 + pid

    def AssignProcessToJobObject(self, job: int, proc_h: int) -> int:
        """Record process-to-job assignment."""
        self.assigned.append((job, proc_h))
        return 0 if self.fail_assign else 1

    def TerminateJobObject(self, job: int, exit_code: int) -> int:
        """Record Win32 job termination."""
        self.terminated.append((job, exit_code))
        return 1

    def CloseHandle(self, handle: int) -> int:
        """Record Win32 handle closure."""
        self.closed.append(handle)
        return 1


class TestWindows(unittest.TestCase):
    """Verify Windows process-group launch, UTF-8 pipes, Job, and taskkill."""

    def test_isSupported(self) -> None:
        """Verify isSupported accepts Windows-family platforms only."""
        self.assertTrue(sandbox.Windows(platform_name="win32").isSupported())
        self.assertTrue(sandbox.Windows(platform_name="msys").isSupported())
        self.assertFalse(sandbox.Windows(platform_name="linux").isSupported())
        self.assertFalse(sandbox.Windows(platform_name="darwin").isSupported())

    def test_resolveCwd(self) -> None:
        """Verify resolveCwd prefers cwd, then write_roots, then read_roots."""
        runner = sandbox.Windows(platform_name="win32")
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            ro = root / "ro"
            rw = root / "rw"
            work = root / "work"
            self.assertEqual(
                runner.resolveCwd(
                    sandbox.Policy(read_roots=[ro], write_roots=[rw], cwd=work)
                ),
                str(work),
            )
            self.assertEqual(
                runner.resolveCwd(sandbox.Policy(read_roots=[ro], write_roots=[rw])),
                str(rw),
            )
            self.assertEqual(
                runner.resolveCwd(sandbox.Policy(read_roots=[ro])),
                str(ro),
            )
            self.assertIsNone(runner.resolveCwd(sandbox.Policy()))

    def test_killTree_taskkill(self) -> None:
        """Verify killTree runs taskkill /PID /T /F and falls back to kill."""
        seen: List[List[str]] = []

        def _fake_run(cmd: List[str], **_kw: Any) -> Any:
            seen.append(cmd)
            return types.SimpleNamespace(returncode=0)

        runner = sandbox.Windows(
            run_fn=_fake_run,
            which_fn=lambda _: "C:\\Windows\\System32\\taskkill.exe",
            platform_name="win32",
            use_job_object=False,
        )
        proc = _FakeProc(pid=444)
        self.assertTrue(runner.killTree(proc))
        self.assertEqual(
            seen, [["C:\\Windows\\System32\\taskkill.exe", "/PID", "444", "/T", "/F"]]
        )

        fail_runner = sandbox.Windows(
            run_fn=lambda cmd, **kw: types.SimpleNamespace(returncode=1),
            which_fn=lambda _: None,
            platform_name="win32",
            use_job_object=False,
        )
        self.assertTrue(fail_runner.killTree(proc))
        self.assertTrue(proc.killed)

    def test_killTree_job(self) -> None:
        """Verify killTree terminates and closes an attached Win32 Job handle."""
        k32 = _FakeKernel32()
        runner = sandbox.Windows(platform_name="win32", kernel32=k32)
        self.assertTrue(runner.killTree(_FakeProc(pid=55), job_handle=101))
        self.assertEqual(k32.terminated, [(101, 1)])
        self.assertEqual(k32.closed, [101])

    def test_execute_job(self) -> None:
        """Verify execute uses CREATE_NEW_PROCESS_GROUP, UTF-8, and Win32 Job."""
        captured: Dict[str, Any] = {}
        k32 = _FakeKernel32()
        ticks = iter([20.0, 20.08])

        def _fake_popen(cmd: List[str], **kwargs: Any) -> _FakeProc:
            captured["cmd"] = cmd
            captured["kwargs"] = kwargs
            return _FakeProc(pid=70, returncode=0, stdout="utf8-ok\n")

        runner = sandbox.Windows(
            popen_fn=_fake_popen,
            clock_fn=lambda: next(ticks),
            platform_name="win32",
            kernel32=k32,
        )
        with tempfile.TemporaryDirectory() as td:
            work = Path(td).resolve()
            pol = sandbox.Policy(
                write_roots=[work], env_allowlist=["PATH"], timeout_sec=5.0
            )
            res = runner.execute(["python.exe", "-c", "print(1)"], pol)

        self.assertTrue(res.ok)
        self.assertEqual(res.backend_name, "windows-job")
        self.assertEqual(res.elapsed_ms, 80)
        self.assertEqual(captured["kwargs"]["cwd"], str(work))
        self.assertEqual(captured["kwargs"]["encoding"], "utf-8")
        self.assertEqual(captured["kwargs"]["errors"], "replace")
        self.assertEqual(captured["kwargs"]["env"]["PYTHONUTF8"], "1")
        self.assertEqual(
            captured["kwargs"]["creationflags"],
            sandbox.Windows.CREATE_NEW_PROCESS_GROUP,
        )
        self.assertEqual(k32.assigned, [(101, 270)])
        self.assertIn(101, k32.closed)

    def test_execute_taskkill(self) -> None:
        """Verify fallback to windows-taskkill and /T /F cleanup on timeout."""
        tk_cmds: List[List[str]] = []
        ticks = iter([5.0, 6.0])
        proc = _FakeProc(pid=88, stdout="-tail", timeout_once=True)
        runner = sandbox.Windows(
            popen_fn=lambda cmd, **kw: proc,
            run_fn=lambda cmd, **kw: (
                tk_cmds.append(cmd) or types.SimpleNamespace(returncode=0)
            ),
            which_fn=lambda _: "taskkill",
            clock_fn=lambda: next(ticks),
            platform_name="win32",
            kernel32=_FakeKernel32(fail_assign=True),
        )
        res = runner.execute(["ping", "127.0.0.1"], sandbox.Policy(timeout_sec=1.0))
        self.assertTrue(res.timed_out)
        self.assertEqual(res.exit_code, 124)
        self.assertEqual(res.backend_name, "windows-taskkill")
        self.assertEqual(res.stdout, "win-head-tail")
        self.assertEqual(tk_cmds, [["taskkill", "/PID", "88", "/T", "/F"]])

    def test_flow_forCurrentOs(self) -> None:
        """Verify Interface.forCurrentOs instantiates real Windows backend."""
        runner = sandbox.Interface.forCurrentOs(
            platform_name="win32", use_job_object=False
        )
        self.assertIsInstance(runner, sandbox.Windows)
        self.assertTrue(runner.isSupported())


if __name__ == "__main__":
    unittest.main()
