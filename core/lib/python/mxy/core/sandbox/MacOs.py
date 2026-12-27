"""macOS Apple Seatbelt (sandbox-exec) sandbox runner implementation."""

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


class MacOs(Interface):
    """Runs commands under dynamic Seatbelt SBPL profiles with killpg."""

    BACKEND_NAME = "macos-seatbelt"
    SANDBOX_EXEC_BIN = "/usr/bin/sandbox-exec"
    SYSTEM_READ_ROOTS: Tuple[str, ...] = (
        "/System",
        "/usr",
        "/bin",
        "/sbin",
        "/Library",
        "/private/etc",
        "/private/var/db",
        "/private/tmp",
        "/dev",
        "/opt/homebrew",
    )

    def __init__(
        self,
        popen_fn: Optional[Callable[..., Any]] = None,
        which_fn: Optional[Callable[[str], Optional[str]]] = None,
        killpg_fn: Optional[Callable[[int, int], Any]] = None,
        getpgid_fn: Optional[Callable[[int], int]] = None,
        clock_fn: Optional[Callable[[], float]] = None,
        platform_name: Optional[str] = None,
        sandbox_exec_path: Optional[str] = None,
    ) -> None:
        """Initialize macOS Seatbelt runner with optional injected seams."""
        self._popen_fn = subprocess.Popen if popen_fn is None else popen_fn
        self._custom_which = which_fn is not None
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
        self._sandbox_exec_path = sandbox_exec_path

    def _findSandboxExec(self) -> Optional[str]:
        """Locate sandbox-exec via override, PATH, or default macOS path."""
        if self._sandbox_exec_path is not None:
            cand = str(self._sandbox_exec_path).strip()
            return cand or None
        found = self._which_fn("sandbox-exec")
        if found:
            return str(found)
        if not self._custom_which and Path(self.SANDBOX_EXEC_BIN).is_file():
            return self.SANDBOX_EXEC_BIN
        return None

    def isSupported(self) -> bool:
        """Return True on darwin hosts where sandbox-exec is available."""
        if not self._platform_name.lower().startswith("darwin"):
            return False
        return self._findSandboxExec() is not None

    @staticmethod
    def escapeSbpl(value: str) -> str:
        """Escape a path string for safe SBPL double-quoted literals."""
        text = str(value)
        if "\x00" in text or "\n" in text or "\r" in text:
            raise ValueError(f"Unsafe control character in SBPL path: {value!r}")
        return text.replace("\\", "\\\\").replace('"', '\\"')

    def buildProfile(self, policy: Policy) -> str:
        """Generate a dynamic Seatbelt SBPL profile enforcing policy bounds."""
        eff = self._resolvePolicy(policy)
        lines: List[str] = [
            "(version 1)",
            "(deny default)",
            "(allow process*)",
            "(allow sysctl-read)",
            "(allow mach-lookup)",
            "(allow signal (target same-sandbox))",
            "(allow file-read-metadata)",
            '(allow file-read* (literal "/"))',
        ]
        seen_reads: List[str] = []
        read_candidates = (
            *self.SYSTEM_READ_ROOTS,
            *(str(p) for p in eff.effectiveReadRoots()),
        )
        for raw in read_candidates:
            if raw not in seen_reads:
                seen_reads.append(raw)
                esc = self.escapeSbpl(raw)
                lines.append(f'(allow file-read* (subpath "{esc}"))')

        lines.append('(allow file-write* (literal "/dev/null"))')
        for root in eff.write_roots:
            esc = self.escapeSbpl(str(root))
            lines.append(f'(allow file-read* file-write* (subpath "{esc}"))')

        lines.append("(allow network*)" if eff.allow_network else "(deny network*)")
        return "\n".join(lines) + "\n"

    def buildCommand(
        self,
        argv: Sequence[str],
        policy: Policy,
    ) -> List[str]:
        """Construct the sandbox-exec command vector wrapping argv."""
        cmd_argv = self._normalizeArgv(argv)
        sb_bin = self._findSandboxExec()
        if not sb_bin:
            raise RuntimeError("sandbox-exec binary is unavailable on host")
        profile = self.buildProfile(policy)
        return [sb_bin, "-p", profile, *cmd_argv]

    def killTree(self, proc: Any) -> bool:
        """Terminate proc process group via os.killpg or fallback kill."""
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
        """Run argv in sandbox-exec with setsid session and timeout guard."""
        eff = self._resolvePolicy(policy)
        full_argv = self.buildCommand(argv, eff)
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
                backend_name=self.BACKEND_NAME,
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
                backend_name=self.BACKEND_NAME,
            )
