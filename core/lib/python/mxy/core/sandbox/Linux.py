"""Linux bubblewrap (bwrap) and bounded subprocess sandbox implementation."""

import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import time
from typing import Any, Callable, List, Optional, Sequence, Tuple

from .Interface import Interface
from .Policy import Policy
from .Result import Result


class Linux(Interface):
    """Runs commands under bwrap isolation or env-scrubbed killpg fallback."""

    BACKEND_BWRAP = "linux-bwrap"
    BACKEND_FALLBACK = "linux-subprocess"
    SYSTEM_RO_BINDS: Tuple[str, ...] = (
        "/usr",
        "/lib",
        "/lib64",
        "/bin",
        "/sbin",
        "/etc",
    )

    def __init__(
        self,
        popen_fn: Optional[Callable[..., Any]] = None,
        which_fn: Optional[Callable[[str], Optional[str]]] = None,
        killpg_fn: Optional[Callable[[int, int], Any]] = None,
        getpgid_fn: Optional[Callable[[int], int]] = None,
        clock_fn: Optional[Callable[[], float]] = None,
        platform_name: Optional[str] = None,
        bwrap_path: Optional[str] = None,
        path_exists_fn: Optional[Callable[[str], bool]] = None,
    ) -> None:
        """Initialize Linux sandbox runner with optional injected OS seams."""
        self._popen_fn = subprocess.Popen if popen_fn is None else popen_fn
        self._which_fn = shutil.which if which_fn is None else which_fn
        self._killpg_fn = (
            getattr(os, "killpg", None) if killpg_fn is None else killpg_fn
        )
        self._getpgid_fn = (
            getattr(os, "getpgid", None) if getpgid_fn is None else getpgid_fn
        )
        self._clock_fn = time.monotonic if clock_fn is None else clock_fn
        self._platform_name = (
            sys.platform if platform_name is None else str(platform_name)
        )
        self._bwrap_path = bwrap_path
        self._path_exists_fn = (
            (lambda p: Path(p).exists())
            if path_exists_fn is None
            else path_exists_fn
        )

    def _findBwrap(self) -> Optional[str]:
        """Locate bwrap binary via explicit override or PATH lookup."""
        if self._bwrap_path is not None:
            cand = str(self._bwrap_path).strip()
            return cand or None
        found = self._which_fn("bwrap")
        return str(found) if found else None

    def hasBwrap(self) -> bool:
        """Return True when bubblewrap (bwrap) is available on this host."""
        return self._findBwrap() is not None

    def activeBackendName(self) -> str:
        """Return explicit backend_name reflecting bwrap vs fallback mode."""
        return self.BACKEND_BWRAP if self.hasBwrap() else self.BACKEND_FALLBACK

    def isSupported(self) -> bool:
        """Return True on Linux hosts (bwrap or bounded subprocess mode)."""
        return self._platform_name.lower().startswith("linux")

    def buildBwrapCommand(
        self,
        argv: Sequence[str],
        policy: Policy,
        bwrap_bin: Optional[str] = None,
    ) -> List[str]:
        """Build bubblewrap command enforcing read/write binds and net policy."""
        cmd_argv = self._normalizeArgv(argv)
        eff = self._resolvePolicy(policy)
        binary = bwrap_bin or self._findBwrap()
        if not binary:
            raise RuntimeError("bwrap binary is unavailable on this host")

        cmd: List[str] = [
            binary,
            "--die-with-parent",
            "--new-session",
            "--proc",
            "/proc",
            "--dev",
            "/dev",
            "--tmpfs",
            "/tmp",
        ]
        if not eff.allow_network:
            cmd.append("--unshare-net")

        write_strs = {str(p) for p in eff.write_roots}
        seen_ro: List[str] = []
        for sys_dir in self.SYSTEM_RO_BINDS:
            if sys_dir not in write_strs and self._path_exists_fn(sys_dir):
                seen_ro.append(sys_dir)
                cmd.extend(["--ro-bind", sys_dir, sys_dir])

        for root in eff.effectiveReadRoots():
            r_str = str(root)
            if r_str not in write_strs and r_str not in seen_ro:
                seen_ro.append(r_str)
                cmd.extend(["--ro-bind", r_str, r_str])

        for w_root in eff.write_roots:
            w_str = str(w_root)
            cmd.extend(["--bind", w_str, w_str])

        if eff.cwd is not None:
            cmd.extend(["--chdir", str(eff.cwd)])

        cmd.append("--")
        cmd.extend(cmd_argv)
        return cmd

    def buildCommand(
        self,
        argv: Sequence[str],
        policy: Policy,
    ) -> Tuple[List[str], str]:
        """Return (command_argv, backend_name) choosing bwrap or fallback."""
        cmd_argv = self._normalizeArgv(argv)
        eff = self._resolvePolicy(policy)
        bwrap_bin = self._findBwrap()
        if bwrap_bin:
            return self.buildBwrapCommand(cmd_argv, eff, bwrap_bin), self.BACKEND_BWRAP
        return cmd_argv, self.BACKEND_FALLBACK

    def killTree(self, proc: Any) -> bool:
        """Terminate proc process group via os.killpg or fallback proc.kill."""
        pid = getattr(proc, "pid", None)
        if pid is None:
            return False
        sig_kill = getattr(signal, "SIGKILL", signal.SIGTERM)
        if self._killpg_fn is not None:
            try:
                pgid = (
                    int(self._getpgid_fn(int(pid)))
                    if self._getpgid_fn is not None
                    else int(pid)
                )
                self._killpg_fn(pgid, sig_kill)
                return True
            except ProcessLookupError:
                return False
            except OSError:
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
        """Run argv under bwrap or env-scrubbed POSIX session with timeout."""
        eff = self._resolvePolicy(policy)
        full_argv, backend_name = self.buildCommand(argv, eff)
        env = eff.buildEnv()
        start = self._clock_fn()
        proc = self._popen_fn(
            full_argv,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            stdin=subprocess.DEVNULL,
            cwd=str(eff.cwd) if eff.cwd is not None else None,
            env=env,
            text=True,
            encoding="utf-8",
            errors="replace",
            start_new_session=True,
        )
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
            self.killTree(proc)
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
