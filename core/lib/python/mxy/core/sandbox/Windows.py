"""Windows Win32 Job Object and taskkill bounded sandbox implementation."""

import ctypes
import shutil
import subprocess
import sys
import time
from typing import Any, Callable, List, Optional, Sequence

from .Interface import Interface
from .Policy import Policy
from .Result import Result


class Windows(Interface):
    """Runs Windows commands with process-group, UTF-8, and Job cleanup."""

    BACKEND_JOB = "windows-job"
    BACKEND_TASKKILL = "windows-taskkill"
    CREATE_NEW_PROCESS_GROUP = getattr(
        subprocess, "CREATE_NEW_PROCESS_GROUP", 0x00000200
    )
    JOB_EXTENDED_LIMIT_CLASS = 9
    JOB_LIMIT_KILL_ON_CLOSE = 0x2000
    PROCESS_SET_QUOTA = 0x0100
    PROCESS_TERMINATE = 0x0001

    def __init__(
        self,
        popen_fn: Optional[Callable[..., Any]] = None,
        run_fn: Optional[Callable[..., Any]] = None,
        which_fn: Optional[Callable[[str], Optional[str]]] = None,
        clock_fn: Optional[Callable[[], float]] = None,
        platform_name: Optional[str] = None,
        use_job_object: bool = True,
        kernel32: Any = None,
    ) -> None:
        """Initialize Windows sandbox runner with optional injected seams."""
        self._popen_fn = subprocess.Popen if popen_fn is None else popen_fn
        self._run_fn = subprocess.run if run_fn is None else run_fn
        self._which_fn = shutil.which if which_fn is None else which_fn
        self._clock_fn = time.monotonic if clock_fn is None else clock_fn
        self._platform_name = (
            sys.platform if platform_name is None else str(platform_name)
        )
        self._use_job_object = bool(use_job_object)
        self._kernel32 = kernel32

    def isSupported(self) -> bool:
        """Return True on Windows-family platforms."""
        norm = self._platform_name.lower()
        return norm.startswith(("win", "cygwin", "msys"))

    def resolveCwd(self, policy: Policy) -> Optional[str]:
        """Return confined working directory from cwd, write, or read roots."""
        eff = self._resolvePolicy(policy)
        if eff.cwd is not None:
            return str(eff.cwd)
        if eff.write_roots:
            return str(eff.write_roots[0])
        if eff.read_roots:
            return str(eff.read_roots[0])
        return None

    def _getKernel32(self) -> Any:
        """Return injected or native ctypes kernel32 handle when enabled."""
        if not self._use_job_object:
            return None
        if self._kernel32 is not None:
            return self._kernel32
        if not self._platform_name.lower().startswith("win"):
            return None
        windll = getattr(ctypes, "windll", None)
        return getattr(windll, "kernel32", None) if windll is not None else None

    @classmethod
    def _configureJobLimits(cls, kernel32: Any, job_handle: Any) -> bool:
        """Enable KILL_ON_JOB_CLOSE on job_handle via SetInformationJobObject."""

        class _BasicLimit(ctypes.Structure):
            _fields_ = [
                ("PerProcessUserTimeLimit", ctypes.c_int64),
                ("PerJobUserTimeLimit", ctypes.c_int64),
                ("LimitFlags", ctypes.c_uint32),
                ("MinimumWorkingSetSize", ctypes.c_size_t),
                ("MaximumWorkingSetSize", ctypes.c_size_t),
                ("ActiveProcessLimit", ctypes.c_uint32),
                ("Affinity", ctypes.c_size_t),
                ("PriorityClass", ctypes.c_uint32),
                ("SchedulingClass", ctypes.c_uint32),
            ]

        class _IoCounters(ctypes.Structure):
            _fields_ = [
                ("ReadOperationCount", ctypes.c_uint64),
                ("WriteOperationCount", ctypes.c_uint64),
                ("OtherOperationCount", ctypes.c_uint64),
                ("ReadTransferCount", ctypes.c_uint64),
                ("WriteTransferCount", ctypes.c_uint64),
                ("OtherTransferCount", ctypes.c_uint64),
            ]

        class _ExtendedLimit(ctypes.Structure):
            _fields_ = [
                ("BasicLimitInformation", _BasicLimit),
                ("IoInfo", _IoCounters),
                ("ProcessMemoryLimit", ctypes.c_size_t),
                ("JobMemoryLimit", ctypes.c_size_t),
                ("PeakProcessMemoryUsed", ctypes.c_size_t),
                ("PeakJobMemoryUsed", ctypes.c_size_t),
            ]

        info = _ExtendedLimit()
        info.BasicLimitInformation.LimitFlags = cls.JOB_LIMIT_KILL_ON_CLOSE
        ok = kernel32.SetInformationJobObject(
            job_handle,
            cls.JOB_EXTENDED_LIMIT_CLASS,
            ctypes.byref(info),
            ctypes.sizeof(info),
        )
        return bool(ok)

    def _attachJobObject(self, pid: int) -> Any:
        """Create a Win32 Job Object and assign pid to it, or return None."""
        k32 = self._getKernel32()
        if k32 is None:
            return None
        job = None
        try:
            job = k32.CreateJobObjectW(None, None)
            if not job:
                return None
            if not self._configureJobLimits(k32, job):
                k32.CloseHandle(job)
                return None
            rights = self.PROCESS_SET_QUOTA | self.PROCESS_TERMINATE
            proc_h = k32.OpenProcess(rights, False, int(pid))
            if not proc_h:
                k32.CloseHandle(job)
                return None
            try:
                assigned = k32.AssignProcessToJobObject(job, proc_h)
            finally:
                k32.CloseHandle(proc_h)
            if not assigned:
                k32.CloseHandle(job)
                return None
            return job
        except (AttributeError, OSError, ctypes.ArgumentError):
            if job:
                try:
                    k32.CloseHandle(job)
                except OSError:
                    pass
            return None

    def _closeJob(self, job_handle: Any) -> None:
        """Close an open Win32 Job Object handle safely."""
        k32 = self._getKernel32()
        if job_handle is not None and k32 is not None:
            try:
                k32.CloseHandle(job_handle)
            except (AttributeError, OSError):
                pass

    def killTree(self, proc: Any, job_handle: Any = None) -> bool:
        """Terminate child tree via Win32 Job Object or taskkill /T /F."""
        k32 = self._getKernel32()
        if job_handle is not None and k32 is not None:
            try:
                ok = bool(k32.TerminateJobObject(job_handle, 1))
                k32.CloseHandle(job_handle)
                if ok:
                    return True
            except (AttributeError, OSError):
                pass

        pid = getattr(proc, "pid", None)
        if pid is not None:
            tk_bin = self._which_fn("taskkill") or "taskkill"
            try:
                res = self._run_fn(
                    [tk_bin, "/PID", str(int(pid)), "/T", "/F"],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    check=False,
                    timeout=5.0,
                )
                if getattr(res, "returncode", 1) == 0:
                    return True
            except (OSError, subprocess.SubprocessError):
                pass

        kill_fn = getattr(proc, "kill", None)
        if callable(kill_fn):
            try:
                kill_fn()
                return True
            except OSError:
                return False
        return False

    def execute(
        self,
        argv: Sequence[str],
        policy: Optional[Policy] = None,
    ) -> Result:
        """Run argv with CREATE_NEW_PROCESS_GROUP, UTF-8 pipes, and cleanup."""
        cmd_argv = self._normalizeArgv(argv)
        eff = self._resolvePolicy(policy)
        env = eff.buildEnv(
            extra_env={
                "PYTHONUTF8": "1",
                "PYTHONIOENCODING": "utf-8:replace",
            }
        )
        cwd_str = self.resolveCwd(eff)
        start = self._clock_fn()
        proc = self._popen_fn(
            cmd_argv,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            stdin=subprocess.DEVNULL,
            cwd=cwd_str,
            env=env,
            text=True,
            encoding="utf-8",
            errors="replace",
            creationflags=self.CREATE_NEW_PROCESS_GROUP,
        )
        job_handle = (
            self._attachJobObject(proc.pid)
            if getattr(proc, "pid", None) is not None
            else None
        )
        backend_name = (
            self.BACKEND_JOB if job_handle is not None else self.BACKEND_TASKKILL
        )
        job_closed = False
        try:
            raw_out, raw_err = proc.communicate(timeout=eff.timeout_sec)
            elapsed_ms = max(0, int(round((self._clock_fn() - start) * 1000.0)))
            code = int(proc.returncode if proc.returncode is not None else 0)
            return Result(
                exit_code=code,
                stdout=self._coerceText(raw_out),
                stderr=self._coerceText(raw_err),
                elapsed_ms=elapsed_ms,
                timed_out=False,
                backend_name=backend_name,
            )
        except subprocess.TimeoutExpired as exc:
            self.killTree(proc, job_handle=job_handle)
            job_closed = job_handle is not None
            tail_out, tail_err = "", ""
            try:
                post_out, post_err = proc.communicate(timeout=1.0)
                tail_out = self._coerceText(post_out)
                tail_err = self._coerceText(post_err)
            except (subprocess.TimeoutExpired, OSError):
                pass
            elapsed_ms = max(0, int(round((self._clock_fn() - start) * 1000.0)))
            return Result(
                exit_code=124,
                stdout=self._joinPartial(self._coerceText(exc.stdout), tail_out),
                stderr=self._joinPartial(self._coerceText(exc.stderr), tail_err),
                elapsed_ms=elapsed_ms,
                timed_out=True,
                backend_name=backend_name,
            )
        finally:
            if job_handle is not None and not job_closed:
                self._closeJob(job_handle)
