"""Cross-OS clipboard, URL/file opener, and optional editor launcher."""

import os
from pathlib import Path
import shlex
import subprocess
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from .OsAdapter import OsAdapter


class DesktopLauncher:
    """Runs OS clipboard, opener, and editor helpers without hard crashes."""

    ALLOWED_URL_SCHEMES: Tuple[str, ...] = (
        "http://",
        "https://",
        "mailto:",
        "file://",
    )

    def __init__(
        self,
        os_adapter: Optional[OsAdapter] = None,
        run_fn: Optional[Callable[..., Any]] = None,
        popen_fn: Optional[Callable[..., Any]] = None,
        startfile_fn: Optional[Callable[[str], Any]] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> None:
        """Initialize desktop launcher with optional injected OS seams."""
        self.os_adapter = OsAdapter() if os_adapter is None else os_adapter
        self._run_fn = subprocess.run if run_fn is None else run_fn
        self._popen_fn = subprocess.Popen if popen_fn is None else popen_fn
        self._startfile_fn = (
            getattr(os, "startfile", None)
            if startfile_fn is None
            else startfile_fn
        )
        self._environ: Mapping[str, str] = (
            os.environ if environ is None else environ
        )

    def _runCommand(
        self,
        argv: Sequence[str],
        tool: str,
        input_text: Optional[str] = None,
        timeout_sec: float = 5.0,
    ) -> Dict[str, Any]:
        """Run a short-lived desktop utility and return structured status."""
        family = self.os_adapter.osFamily()
        try:
            proc = self._run_fn(
                list(argv),
                input=input_text,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=timeout_sec,
                check=False,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            return {
                "ok": False,
                "tool": tool,
                "os_family": family,
                "stdout": "",
                "error": str(exc),
            }
        code = int(getattr(proc, "returncode", 1))
        out = str(getattr(proc, "stdout", "") or "")
        err = str(getattr(proc, "stderr", "") or "").strip()
        return {
            "ok": code == 0,
            "tool": tool,
            "os_family": family,
            "stdout": out,
            "error": "" if code == 0 else (err or f"exit code {code}"),
        }

    def _clipboardCopySpec(self) -> Optional[Tuple[str, List[str]]]:
        """Resolve first available OS clipboard copy binary and argv."""
        family = self.os_adapter.osFamily()
        candidates: List[Tuple[str, List[str]]] = []
        if family == OsAdapter.OS_MACOS:
            candidates = [("pbcopy", [])]
        elif family == OsAdapter.OS_LINUX:
            candidates = [
                ("wl-copy", []),
                ("xclip", ["-selection", "clipboard"]),
                ("xsel", ["--clipboard", "--input"]),
            ]
        elif family == OsAdapter.OS_WINDOWS:
            candidates = [
                ("clip", []),
                ("clip.exe", []),
                (
                    "powershell",
                    ["-NoProfile", "-Command", "Set-Clipboard -Value $input"],
                ),
            ]
        for binary, args in candidates:
            found = self.os_adapter.findExecutable(binary)
            if found:
                return binary, [found, *args]
        return None

    def copyToClipboard(
        self,
        text: str,
        timeout_sec: float = 5.0,
    ) -> Dict[str, Any]:
        """Copy text to the OS clipboard without crashing if tools lack."""
        family = self.os_adapter.osFamily()
        spec = self._clipboardCopySpec()
        if spec is None:
            return {
                "ok": False,
                "tool": None,
                "os_family": family,
                "error": f"No clipboard copy utility found for {family}",
            }
        tool, argv = spec
        res = self._runCommand(
            argv, tool=tool, input_text=str(text), timeout_sec=timeout_sec
        )
        return {
            "ok": res["ok"],
            "tool": tool,
            "os_family": family,
            "error": res["error"],
        }

    def _clipboardReadSpec(self) -> Optional[Tuple[str, List[str]]]:
        """Resolve first available OS clipboard read binary and argv."""
        family = self.os_adapter.osFamily()
        candidates: List[Tuple[str, List[str]]] = []
        if family == OsAdapter.OS_MACOS:
            candidates = [("pbpaste", [])]
        elif family == OsAdapter.OS_LINUX:
            candidates = [
                ("wl-paste", ["--no-newline"]),
                ("xclip", ["-selection", "clipboard", "-o"]),
                ("xsel", ["--clipboard", "--output"]),
            ]
        elif family == OsAdapter.OS_WINDOWS:
            candidates = [
                ("powershell", ["-NoProfile", "-Command", "Get-Clipboard"]),
            ]
        for binary, args in candidates:
            found = self.os_adapter.findExecutable(binary)
            if found:
                return binary, [found, *args]
        return None

    def readClipboard(self, timeout_sec: float = 5.0) -> Dict[str, Any]:
        """Read text from the OS clipboard, failing gracefully if absent."""
        family = self.os_adapter.osFamily()
        spec = self._clipboardReadSpec()
        if spec is None:
            return {
                "ok": False,
                "tool": None,
                "text": "",
                "os_family": family,
                "error": f"No clipboard read utility found for {family}",
            }
        tool, argv = spec
        res = self._runCommand(argv, tool=tool, timeout_sec=timeout_sec)
        return {
            "ok": res["ok"],
            "tool": tool,
            "text": res["stdout"] if res["ok"] else "",
            "os_family": family,
            "error": res["error"],
        }

    def _openTarget(self, target: str) -> Dict[str, Any]:
        """Open a URL or local path using OS-native launcher utilities."""
        family = self.os_adapter.osFamily()
        if family == OsAdapter.OS_WINDOWS:
            if callable(self._startfile_fn):
                try:
                    self._startfile_fn(target)
                    return {
                        "ok": True,
                        "tool": "os.startfile",
                        "os_family": family,
                        "error": "",
                    }
                except OSError as exc:
                    return {
                        "ok": False,
                        "tool": "os.startfile",
                        "os_family": family,
                        "error": str(exc),
                    }
            ps_bin = self.os_adapter.findExecutable("powershell")
            if ps_bin:
                safe = target.replace("'", "''")
                argv = [
                    ps_bin,
                    "-NoProfile",
                    "-Command",
                    f"Start-Process '{safe}'",
                ]
                return self._runCommand(argv, tool="powershell")
            return {
                "ok": False,
                "tool": None,
                "os_family": family,
                "error": "No Windows opener available (startfile/powershell)",
            }

        tool_name = "open" if family == OsAdapter.OS_MACOS else "xdg-open"
        found = self.os_adapter.findExecutable(tool_name)
        if not found:
            return {
                "ok": False,
                "tool": None,
                "os_family": family,
                "error": f"Opener utility {tool_name} not found on PATH",
            }
        return self._runCommand([found, target], tool=tool_name)

    def openUrl(self, url: str) -> Dict[str, Any]:
        """Open an HTTP(S), mailto, or file URL in the user default handler."""
        clean = str(url or "").strip()
        low = clean.lower()
        if not clean or not low.startswith(self.ALLOWED_URL_SCHEMES):
            return {
                "ok": False,
                "tool": None,
                "os_family": self.os_adapter.osFamily(),
                "error": f"Unsupported or empty URL: {url!r}",
            }
        return self._openTarget(clean)

    def openPath(self, target_path: str | Path) -> Dict[str, Any]:
        """Open a local file or directory in the OS file handler."""
        clean = str(target_path or "").strip()
        if not clean:
            return {
                "ok": False,
                "tool": None,
                "os_family": self.os_adapter.osFamily(),
                "error": "Target path must be non-empty",
            }
        return self._openTarget(clean)

    def launchEditor(
        self,
        target_path: str | Path,
        editor: Optional[str] = None,
        wait: bool = False,
    ) -> Dict[str, Any]:
        """Launch an optional text editor for target_path without crashing."""
        family = self.os_adapter.osFamily()
        target_str = str(target_path or "").strip()
        if not target_str:
            return {
                "ok": False,
                "tool": None,
                "os_family": family,
                "error": "Target path must be non-empty",
            }

        raw_candidates: List[str] = []
        if editor:
            raw_candidates.append(str(editor).strip())
        for env_key in ("VISUAL", "EDITOR"):
            env_val = str(self._environ.get(env_key) or "").strip()
            if env_val:
                raw_candidates.append(env_val)
        if family == OsAdapter.OS_WINDOWS:
            raw_candidates.extend(["code", "notepad.exe"])
        else:
            raw_candidates.extend(["code", "nano", "vi"])

        for spec in raw_candidates:
            parts = shlex.split(spec, posix=(family != OsAdapter.OS_WINDOWS))
            if not parts:
                continue
            found = self.os_adapter.findExecutable(parts[0])
            if not found:
                continue
            full_argv = [found, *parts[1:], target_str]
            if wait:
                res = self._runCommand(full_argv, tool=parts[0], timeout_sec=3600.0)
                return {
                    "ok": res["ok"],
                    "tool": parts[0],
                    "argv": full_argv,
                    "os_family": family,
                    "error": res["error"],
                }
            try:
                proc = self._popen_fn(full_argv)
                return {
                    "ok": True,
                    "tool": parts[0],
                    "argv": full_argv,
                    "pid": getattr(proc, "pid", None),
                    "os_family": family,
                    "error": "",
                }
            except OSError as exc:
                return {
                    "ok": False,
                    "tool": parts[0],
                    "argv": full_argv,
                    "os_family": family,
                    "error": str(exc),
                }

        return {
            "ok": False,
            "tool": None,
            "os_family": family,
            "error": f"No configured or fallback editor found for {family}",
        }
