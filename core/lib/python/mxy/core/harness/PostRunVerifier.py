"""Post-run syntax, style/OO verifier hooks, and scoped test execution."""

import ast
from pathlib import Path
import shutil
import subprocess
import sys
from typing import Any, Callable, Dict, List, Optional, Sequence

CmdRunner = Callable[
    [Sequence[str], Path, float], subprocess.CompletedProcess[str]
]
WhichFn = Callable[[str], Optional[str]]


class PostRunVerifier:
    """Runs syntax checks, optional workspace verifiers, and scoped tests."""

    DEFAULT_TIMEOUT_SEC: float = 120.0
    JS_SUFFIXES: tuple[str, ...] = (".js", ".mjs", ".cjs")
    VERIFIER_CANDIDATES: Dict[str, tuple[str, ...]] = {
        "orw_style": (
            "core/lib/python/mxy/core/workspace/OrwStyleVerifier.py",
            "tasks/lib/python/mxy/tasks/OrwStyleVerifier.py",
            "tasks/lib/python/mxy/tasks/verify/OrwStyleVerifier.py",
        ),
        "oo_granularity": (
            "core/lib/python/mxy/core/workspace/OoGranularityVerifier.py",
            "tasks/lib/python/mxy/tasks/OoGranularityVerifier.py",
            "tasks/lib/python/mxy/tasks/verify/OoGranularityVerifier.py",
        ),
    }

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        cmd_runner: Optional[CmdRunner] = None,
        which_fn: Optional[WhichFn] = None,
        python_exe: Optional[str] = None,
        timeout_sec: float = DEFAULT_TIMEOUT_SEC,
    ) -> None:
        """Bind workspace root and injectable subprocess and binary seams."""
        default_root = Path(__file__).resolve().parents[6]
        self.projects_root: Path = (
            Path(projects_root).expanduser().resolve()
            if projects_root is not None
            else default_root
        )
        self._cmd_runner: CmdRunner = cmd_runner or self._defaultRun
        self._which_fn: WhichFn = which_fn or shutil.which
        self.python_exe: str = str(python_exe or sys.executable)
        self.timeout_sec: float = float(timeout_sec)

    @staticmethod
    def _defaultRun(
        cmd: Sequence[str], cwd: Path, timeout_sec: float
    ) -> subprocess.CompletedProcess[str]:
        """Execute subprocess command with captured UTF-8 output and timeout."""
        try:
            return subprocess.run(
                list(cmd),
                cwd=str(cwd),
                capture_output=True,
                text=True,
                timeout=timeout_sec,
                check=False,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            return subprocess.CompletedProcess(list(cmd), 127, "", str(exc))

    def _resolveSafePath(self, rel_path: str) -> Path:
        """Resolve a workspace-relative path and reject root escape attempts."""
        clean = str(rel_path or "").strip().replace("\\", "/")
        if not clean or clean.startswith("/") or ".." in clean.split("/"):
            raise ValueError(f"Unsafe workspace relative path: {rel_path!r}")
        resolved = (self.projects_root / clean).resolve()
        if not resolved.is_relative_to(self.projects_root):
            raise ValueError(f"Path escapes projects_root: {rel_path!r}")
        return resolved

    def checkPythonSyntax(self, rel_paths: Sequence[str]) -> Dict[str, Any]:
        """Parse modified Python files via ast.parse and collect syntax errors."""
        checked: List[str] = []
        errors: List[str] = []
        for rel in rel_paths:
            if not str(rel).endswith(".py"):
                continue
            try:
                target = self._resolveSafePath(rel)
            except ValueError as exc:
                errors.append(str(exc))
                continue
            if not target.is_file():
                errors.append(f"Missing Python file: {rel}")
                continue
            checked.append(str(rel))
            try:
                src = target.read_text(encoding="utf-8")
                ast.parse(src, filename=str(rel))
            except (OSError, SyntaxError) as exc:
                errors.append(f"{rel}: {exc}")
        return {"ok": not errors, "checked": checked, "errors": errors}

    def checkJsSyntax(self, rel_paths: Sequence[str]) -> Dict[str, Any]:
        """Validate modified JS files via node --check when node is on PATH."""
        js_rels = [str(r) for r in rel_paths if str(r).endswith(self.JS_SUFFIXES)]
        if not js_rels:
            return {"ok": True, "checked": [], "skipped": False, "errors": []}
        node_bin = self._which_fn("node")
        if not node_bin:
            return {
                "ok": True,
                "checked": [],
                "skipped": True,
                "reason": "node binary not on PATH",
                "errors": [],
            }
        checked: List[str] = []
        errors: List[str] = []
        for rel in js_rels:
            try:
                target = self._resolveSafePath(rel)
            except ValueError as exc:
                errors.append(str(exc))
                continue
            if not target.is_file():
                errors.append(f"Missing JS file: {rel}")
                continue
            checked.append(rel)
            res = self._cmd_runner(
                [str(node_bin), "--check", str(target)],
                self.projects_root,
                self.timeout_sec,
            )
            if res.returncode != 0:
                detail = (res.stderr or res.stdout or "").strip()
                errors.append(f"{rel}: {detail or f'exit {res.returncode}'}")
        return {"ok": not errors, "checked": checked, "skipped": False, "errors": errors}

    def _findVerifierScript(self, key: str) -> Optional[Path]:
        """Return first existing verifier script path for key under projects_root."""
        for rel in self.VERIFIER_CANDIDATES.get(key, ()):
            cand = (self.projects_root / rel).resolve()
            if cand.is_file():
                return cand
        return None

    def checkWorkspaceVerifiers(self, rel_paths: Sequence[str]) -> Dict[str, Any]:
        """Run discovered OrwStyle and OoGranularity verifiers on changed files."""
        clean_rels = [str(r).strip() for r in rel_paths if str(r).strip()]
        details: Dict[str, Any] = {}
        errors: List[str] = []
        for key in ("orw_style", "oo_granularity"):
            script = self._findVerifierScript(key)
            if script is None:
                details[key] = {"ok": True, "skipped": True, "reason": "script absent"}
                continue
            cmd = [self.python_exe, str(script), *clean_rels]
            res = self._cmd_runner(cmd, self.projects_root, self.timeout_sec)
            ok = res.returncode == 0
            out_txt = (res.stderr or res.stdout or "").strip()
            details[key] = {
                "ok": ok,
                "skipped": False,
                "script": str(script.relative_to(self.projects_root)),
                "exit_code": res.returncode,
                "output": out_txt[:400],
            }
            if not ok:
                errors.append(f"{key} failed (rc={res.returncode}): {out_txt[:200]}")
        return {"ok": not errors, "verifiers": details, "errors": errors}

    def runAffectedTests(
        self,
        rel_paths: Sequence[str],
        projects: Optional[Sequence[str]] = None,
    ) -> Dict[str, Any]:
        """Run scoped tasks/bin/run_tests.py --affected --no-log via cmd_runner."""
        runner_script = (self.projects_root / "tasks" / "bin" / "run_tests.py").resolve()
        if not runner_script.is_file():
            return {
                "ok": True,
                "skipped": True,
                "reason": "tasks/bin/run_tests.py absent",
                "exit_code": 0,
                "output": "",
                "errors": [],
            }
        clean_rels = [str(r).strip() for r in rel_paths if str(r).strip()]
        clean_projs = [str(p).strip() for p in (projects or ()) if str(p).strip()]
        if not clean_rels and not clean_projs:
            return {
                "ok": True,
                "skipped": True,
                "reason": "No changed files or projects specified",
                "exit_code": 0,
                "output": "",
                "errors": [],
            }
        cmd = [
            self.python_exe,
            str(runner_script),
            "--projects-root",
            str(self.projects_root),
            "--no-log",
            "--no-banner",
        ]
        if clean_rels:
            cmd.extend(["--affected", *clean_rels])
        if clean_projs:
            cmd.extend(clean_projs)
        res = self._cmd_runner(cmd, self.projects_root, self.timeout_sec)
        ok = res.returncode == 0
        tail = ((res.stdout or "") + "\n" + (res.stderr or "")).strip()
        errors = [] if ok else [f"run_tests failed (rc={res.returncode})"]
        return {
            "ok": ok,
            "skipped": False,
            "command": cmd,
            "exit_code": res.returncode,
            "output": tail[-600:],
            "errors": errors,
        }

    def verifyAll(
        self,
        rel_paths: Sequence[str],
        run_tests: bool = True,
        projects: Optional[Sequence[str]] = None,
    ) -> Dict[str, Any]:
        """Run syntax, optional workspace verifiers, and optional scoped tests."""
        py_res = self.checkPythonSyntax(rel_paths)
        js_res = self.checkJsSyntax(rel_paths)
        ws_res = self.checkWorkspaceVerifiers(rel_paths)
        test_res = (
            self.runAffectedTests(rel_paths, projects=projects)
            if run_tests
            else {"ok": True, "skipped": True, "reason": "disabled", "errors": []}
        )
        checks = {
            "python_syntax": py_res,
            "js_syntax": js_res,
            "workspace_verifiers": ws_res,
            "tests": test_res,
        }
        errors: List[str] = []
        for chk in checks.values():
            errors.extend(chk.get("errors") or [])
        return {"ok": all(chk["ok"] for chk in checks.values()), "checks": checks, "errors": errors}
