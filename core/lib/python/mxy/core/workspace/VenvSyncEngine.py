"""Unified .venv bootstrapper, uv compile/sync engine, and stamp gate."""

import hashlib
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence

from .AtomicFileWriter import AtomicFileWriter
from .BaseWorkspacePaths import BaseWorkspacePaths

CmdRunner = Callable[..., subprocess.CompletedProcess[str]]
WhichFn = Callable[[str], Optional[str]]


class VenvSyncEngine:
    """Manages PROJECTS_ROOT/.venv creation, uv/pip sync, and SHA-256 stamps."""

    DEFAULT_PROMPT: str = "mxy"
    VENV_DIRNAME: str = ".venv"
    LOCK_FILENAME: str = "requirements.lock.txt"
    STAMP_FILENAME: str = "requirements.stamp"

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        venv_root: Optional[str | Path] = None,
        prompt: str = DEFAULT_PROMPT,
        which_fn: Optional[WhichFn] = None,
        run_cmd: Optional[CmdRunner] = None,
        python_executable: Optional[str | Path] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> None:
        """Bind workspace root, target .venv, prompt, and injectable seams."""
        self.environ: Mapping[str, str] = (
            os.environ if environ is None else environ
        )
        self.projects_root: Path = BaseWorkspacePaths.resolveWorkspaceRoot(
            projects_root=projects_root,
            environ=self.environ,
        )
        self.venv_root: Path = (
            Path(venv_root).expanduser().resolve()
            if venv_root is not None
            else (self.projects_root / self.VENV_DIRNAME).resolve()
        )
        self.prompt: str = str(prompt or self.DEFAULT_PROMPT).strip()
        self._which: WhichFn = shutil.which if which_fn is None else which_fn
        self._run_cmd: Optional[CmdRunner] = run_cmd
        self._base_python: str = (
            str(Path(python_executable).expanduser())
            if python_executable is not None
            else sys.executable
        )

    def venvPythonPath(self) -> Path:
        """Return target Python executable path inside self.venv_root."""
        win_py = self.venv_root / "Scripts" / "python.exe"
        if win_py.is_file() or (self.venv_root / "Scripts").is_dir():
            return win_py
        bin_dir = self.venv_root / "bin"
        for name in ("python3", "python"):
            cand = bin_dir / name
            if cand.is_file() or cand.is_symlink():
                return cand
        return bin_dir / "python3"

    def lockPath(self) -> Path:
        """Return path to compiled .venv/requirements.lock.txt."""
        return self.venv_root / self.LOCK_FILENAME

    def stampPath(self) -> Path:
        """Return path to .venv/requirements.stamp SHA-256 digest file."""
        return self.venv_root / self.STAMP_FILENAME

    def _venvExists(self) -> bool:
        """Return True when pyvenv.cfg exists inside self.venv_root."""
        return (self.venv_root / "pyvenv.cfg").is_file()

    def _invoke(self, argv: Sequence[str]) -> subprocess.CompletedProcess[str]:
        """Run one subprocess command via injected run_cmd or subprocess.run."""
        cmd = [str(part) for part in argv]
        env = dict(self.environ)
        if self._run_cmd is not None:
            return self._run_cmd(cmd, cwd=str(self.projects_root), env=env)
        return subprocess.run(
            cmd,
            cwd=str(self.projects_root),
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )

    @staticmethod
    def _formatProcError(
        proc: subprocess.CompletedProcess[str], label: str
    ) -> str:
        """Format concise non-zero subprocess error text from stdout/stderr."""
        raw = ((proc.stderr or "") + "\n" + (proc.stdout or "")).strip()
        tail = "\n".join(raw.splitlines()[-12:]) if raw else "no output"
        return f"{label} failed (rc={proc.returncode}): {tail}"

    def discoverRequirements(self) -> List[Path]:
        """Discover sorted <project>/requirements.txt files across siblings."""
        if not self.projects_root.is_dir():
            return []
        found: List[Path] = []
        for child in sorted(self.projects_root.iterdir(), key=lambda p: p.name):
            if (
                child.is_symlink()
                or not child.is_dir()
                or child.name.startswith((".", "_"))
            ):
                continue
            req = child / "requirements.txt"
            if req.is_file():
                found.append(req.resolve())
        return found

    def computeRequirementsSha256(
        self, req_files: Optional[Sequence[Path]] = None
    ) -> str:
        """Compute deterministic SHA-256 over discovered requirements.txt."""
        files = (
            list(req_files)
            if req_files is not None
            else self.discoverRequirements()
        )
        hasher = hashlib.sha256()
        for req_path in sorted(files, key=lambda p: p.as_posix()):
            try:
                rel = req_path.resolve().relative_to(self.projects_root).as_posix()
            except ValueError:
                rel = req_path.as_posix()
            raw_text = req_path.read_text(encoding="utf-8", errors="replace")
            norm_lines = [
                ln.rstrip()
                for ln in raw_text.replace("\r\n", "\n").replace("\r", "\n").splitlines()
            ]
            block = f"FILE:{rel}\n" + "\n".join(norm_lines) + "\n"
            hasher.update(block.encode("utf-8"))
        return hasher.hexdigest()

    def ensureVenv(self) -> Dict[str, Any]:
        """Create PROJECTS_ROOT/.venv with '--prompt mxy' if absent."""
        py_path = self.venvPythonPath()
        if self._venvExists():
            return {
                "ok": True,
                "created": False,
                "backend": "existing",
                "venv_root": self.venv_root.as_posix(),
                "python": py_path.as_posix(),
                "command": [],
                "error": None,
            }
        uv_bin = self._which("uv")
        if uv_bin:
            cmd = [uv_bin, "venv", "--prompt", self.prompt, str(self.venv_root)]
            backend = "uv"
        else:
            cmd = [
                self._base_python,
                "-m",
                "venv",
                "--prompt",
                self.prompt,
                str(self.venv_root),
            ]
            backend = "venv"
        proc = self._invoke(cmd)
        ok = int(proc.returncode) == 0
        return {
            "ok": ok,
            "created": ok,
            "backend": backend,
            "venv_root": self.venv_root.as_posix(),
            "python": self.venvPythonPath().as_posix(),
            "command": cmd,
            "error": None if ok else self._formatProcError(proc, f"{backend} venv"),
        }

    def checkStamp(self) -> Dict[str, Any]:
        """Compare live requirements SHA-256 against .venv/requirements.stamp."""
        req_files = self.discoverRequirements()
        expected = self.computeRequirementsSha256(req_files)
        stamp_p = self.stampPath()
        actual: Optional[str] = None
        if stamp_p.is_file():
            actual = stamp_p.read_text(encoding="utf-8", errors="replace").strip()
        venv_exists = self._venvExists()
        in_sync = bool(venv_exists and actual == expected)
        return {
            "ok": in_sync,
            "in_sync": in_sync,
            "venv_exists": venv_exists,
            "expected_sha256": expected,
            "actual_sha256": actual,
            "stamp_path": stamp_p.as_posix(),
            "requirements_files": [
                p.relative_to(self.projects_root).as_posix() for p in req_files
            ],
        }

    def _runUvCompileAndSync(
        self, uv_bin: str, py_exe: Path, req_files: Sequence[Path]
    ) -> Dict[str, Any]:
        """Run uv pip compile -> lock file and uv pip sync via injected seam."""
        lock_p = self.lockPath()
        lock_p.parent.mkdir(parents=True, exist_ok=True)
        compile_cmd = [
            uv_bin,
            "pip",
            "compile",
            "--python",
            str(py_exe),
            "-o",
            str(lock_p),
            *[str(p) for p in req_files],
        ]
        c_proc = self._invoke(compile_cmd)
        if int(c_proc.returncode) != 0:
            return {
                "ok": False,
                "backend": "uv",
                "commands": [compile_cmd],
                "error": self._formatProcError(c_proc, "uv pip compile"),
            }
        sync_cmd = [uv_bin, "pip", "sync", "--python", str(py_exe), str(lock_p)]
        s_proc = self._invoke(sync_cmd)
        if int(s_proc.returncode) != 0:
            return {
                "ok": False,
                "backend": "uv",
                "commands": [compile_cmd, sync_cmd],
                "error": self._formatProcError(s_proc, "uv pip sync"),
            }
        return {
            "ok": True,
            "backend": "uv",
            "commands": [compile_cmd, sync_cmd],
            "error": None,
        }

    def _runPipFallback(
        self, py_exe: Path, req_files: Sequence[Path]
    ) -> Dict[str, Any]:
        """Install requirements via stdlib venv pip when uv is unavailable."""
        pip_cmd = [str(py_exe), "-m", "pip", "install"]
        for req_p in req_files:
            pip_cmd.extend(["-r", str(req_p)])
        proc = self._invoke(pip_cmd)
        ok = int(proc.returncode) == 0
        return {
            "ok": ok,
            "backend": "pip",
            "commands": [pip_cmd],
            "error": None if ok else self._formatProcError(proc, "pip install"),
        }

    def syncRequirements(self, force: bool = False) -> Dict[str, Any]:
        """Ensure .venv, compile/sync sibling requirements, and write stamp."""
        venv_res = self.ensureVenv()
        if not venv_res["ok"]:
            return {
                "ok": False,
                "synced": False,
                "skipped": False,
                "backend": venv_res["backend"],
                "venv": venv_res,
                "stamp_sha256": None,
                "lock_path": self.lockPath().as_posix(),
                "stamp_path": self.stampPath().as_posix(),
                "requirements_files": [],
                "commands": [venv_res["command"]] if venv_res["command"] else [],
                "error": venv_res["error"],
            }
        req_files = self.discoverRequirements()
        req_rels = [
            p.relative_to(self.projects_root).as_posix() for p in req_files
        ]
        expected_sha = self.computeRequirementsSha256(req_files)
        stamp_p = self.stampPath()
        if not force and stamp_p.is_file():
            cur_sha = stamp_p.read_text(encoding="utf-8", errors="replace").strip()
            if cur_sha == expected_sha:
                return {
                    "ok": True,
                    "synced": False,
                    "skipped": True,
                    "backend": "cached",
                    "venv": venv_res,
                    "stamp_sha256": expected_sha,
                    "lock_path": self.lockPath().as_posix(),
                    "stamp_path": stamp_p.as_posix(),
                    "requirements_files": req_rels,
                    "commands": [],
                    "error": None,
                }
        if not req_files:
            AtomicFileWriter.writeTextAtomic(stamp_p, expected_sha + "\n")
            return {
                "ok": True,
                "synced": False,
                "skipped": False,
                "backend": "none",
                "venv": venv_res,
                "stamp_sha256": expected_sha,
                "lock_path": self.lockPath().as_posix(),
                "stamp_path": stamp_p.as_posix(),
                "requirements_files": [],
                "commands": [],
                "error": None,
            }
        py_exe = self.venvPythonPath()
        uv_bin = self._which("uv")
        run_res = (
            self._runUvCompileAndSync(uv_bin, py_exe, req_files)
            if uv_bin
            else self._runPipFallback(py_exe, req_files)
        )
        if run_res["ok"]:
            AtomicFileWriter.writeTextAtomic(stamp_p, expected_sha + "\n")
        return {
            "ok": bool(run_res["ok"]),
            "synced": bool(run_res["ok"]),
            "skipped": False,
            "backend": run_res["backend"],
            "venv": venv_res,
            "stamp_sha256": expected_sha if run_res["ok"] else None,
            "lock_path": self.lockPath().as_posix(),
            "stamp_path": stamp_p.as_posix(),
            "requirements_files": req_rels,
            "commands": run_res["commands"],
            "error": run_res["error"],
        }

    def ensureSynced(self, create_if_missing: bool = False) -> Dict[str, Any]:
        """Re-sync requirements automatically when requirements.stamp drifts."""
        if not self._venvExists() and not create_if_missing:
            return {
                "ok": True,
                "synced": False,
                "skipped": True,
                "reason": "no_venv",
                "venv_root": self.venv_root.as_posix(),
                "error": None,
            }
        stamp = self.checkStamp()
        if stamp["in_sync"]:
            return {
                "ok": True,
                "synced": False,
                "skipped": True,
                "reason": "stamp_match",
                "stamp_sha256": stamp["expected_sha256"],
                "venv_root": self.venv_root.as_posix(),
                "error": None,
            }
        return self.syncRequirements(force=True)
