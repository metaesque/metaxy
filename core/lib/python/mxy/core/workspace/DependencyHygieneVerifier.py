"""AST import hygiene, Node >= 22, and stray node_modules verifier."""

import argparse
import ast
import importlib.metadata
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Set, Tuple

_CORE_LIB = Path(__file__).resolve().parents[3]
if _CORE_LIB.is_dir() and str(_CORE_LIB) not in sys.path:
    sys.path.insert(0, str(_CORE_LIB))

from mxy.core import workspace  # BaseWorkspacePaths  # noqa: E402

DistMapFn = Callable[[], Mapping[str, Sequence[str]]]
WhichFn = Callable[[str], Optional[str]]
CmdRunner = Callable[..., subprocess.CompletedProcess[str]]


class DependencyHygieneVerifier:
    """Verifies AST imports against requirements.txt, Node >= 22, and node_modules."""

    MIN_NODE_MAJOR: int = 22
    SKIP_WALK_DIRS: frozenset[str] = frozenset(
        {".git", ".venv", "__pycache__", "_legacy_archive", ".mypy_cache"}
    )
    DEFAULT_ALLOWED_CROSS_IMPORTS: Dict[str, frozenset[str]] = {
        "tasks": frozenset({"mail"}),
    }
    REQ_NAME_RE = re.compile(r"^\s*([A-Za-z0-9][A-Za-z0-9._-]*)")
    NODE_VER_RE = re.compile(r"v?(\d+)(?:\.(\d+))?(?:\.(\d+))?")

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        dist_map_fn: Optional[DistMapFn] = None,
        which_fn: Optional[WhichFn] = None,
        run_cmd: Optional[CmdRunner] = None,
        min_node_major: int = MIN_NODE_MAJOR,
        allowed_cross_imports: Optional[Mapping[str, Sequence[str]]] = None,
    ) -> None:
        """Bind workspace root and injectable metadata, lookup, and runner seams."""
        self.projects_root: Path = workspace.BaseWorkspacePaths.resolveWorkspaceRoot(
            anchor_file=Path(__file__),
            projects_root=projects_root,
        )
        self._dist_map_fn: DistMapFn = (
            importlib.metadata.packages_distributions
            if dist_map_fn is None
            else dist_map_fn
        )
        self._which: WhichFn = shutil.which if which_fn is None else which_fn
        self._run_cmd: Optional[CmdRunner] = run_cmd
        self.min_node_major: int = int(min_node_major)
        raw_cross = (
            self.DEFAULT_ALLOWED_CROSS_IMPORTS
            if allowed_cross_imports is None
            else allowed_cross_imports
        )
        self._allowed_cross: Dict[str, Set[str]] = {
            str(k).strip(): {str(v).strip() for v in vals if str(v).strip()}
            for k, vals in raw_cross.items()
            if str(k).strip()
        }

    @staticmethod
    def normalizeDistName(raw_name: str) -> str:
        """Normalize a Python distribution or package name per PEP 503."""
        return re.sub(r"[-_.]+", "-", str(raw_name or "").strip()).lower()

    @classmethod
    def parseRequirements(cls, req_path: Path) -> Set[str]:
        """Parse normalized distribution names from a requirements.txt file."""
        if not req_path.is_file():
            return set()
        dists: Set[str] = set()
        raw_text = req_path.read_text(encoding="utf-8", errors="replace")
        for raw_line in raw_text.splitlines():
            line = raw_line.split("#", 1)[0].strip()
            if not line or line.startswith("-"):
                continue
            head = line.split(";", 1)[0].strip()
            match = cls.REQ_NAME_RE.match(head)
            if match:
                dists.add(cls.normalizeDistName(match.group(1)))
        return dists

    @staticmethod
    def _isImportErrorHandler(handler: ast.ExceptHandler) -> bool:
        """Return True when handler catches ImportError, ModuleNotFoundError, or all."""
        if handler.type is None:
            return True
        names: Set[str] = set()
        if isinstance(handler.type, ast.Name):
            names.add(handler.type.id)
        elif isinstance(handler.type, ast.Tuple):
            for elt in handler.type.elts:
                if isinstance(elt, ast.Name):
                    names.add(elt.id)
        return bool(names & {"ImportError", "ModuleNotFoundError", "Exception"})

    @classmethod
    def _collectRequiredImports(
        cls, tree: ast.AST
    ) -> List[Tuple[int, str, str]]:
        """Collect (lineno, top_pkg, full_target) for non-optional imports."""
        found: List[Tuple[int, str, str]] = []

        def _visit(node: ast.AST, optional: bool) -> None:
            if isinstance(node, ast.Try):
                is_opt = optional or any(
                    cls._isImportErrorHandler(h) for h in node.handlers
                )
                for stmt in node.body:
                    _visit(stmt, is_opt)
                for handler in node.handlers:
                    for stmt in handler.body:
                        _visit(stmt, optional)
                for stmt in node.orelse:
                    _visit(stmt, optional)
                for stmt in node.finalbody:
                    _visit(stmt, optional)
                return
            if isinstance(node, ast.If):
                test = node.test
                if (
                    isinstance(test, ast.Name) and test.id == "TYPE_CHECKING"
                ) or (
                    isinstance(test, ast.Attribute)
                    and test.attr == "TYPE_CHECKING"
                ):
                    return
            if not optional and isinstance(node, ast.Import):
                for alias in node.names:
                    full = str(alias.name or "").strip()
                    if full:
                        found.append((int(node.lineno), full.split(".")[0], full))
                return
            if not optional and isinstance(node, ast.ImportFrom):
                if int(node.level or 0) > 0 or not node.module:
                    return
                mod = str(node.module).strip()
                top = mod.split(".")[0]
                if mod == "mxy":
                    for alias in node.names:
                        sub = str(alias.name or "").strip()
                        if sub and sub != "*":
                            found.append((int(node.lineno), "mxy", f"mxy.{sub}"))
                else:
                    found.append((int(node.lineno), top, mod))
                return
            for child in ast.iter_child_nodes(node):
                _visit(child, optional)

        _visit(tree, False)
        return found

    def _localModuleStems(self, project_name: str, file_path: Path) -> Set[str]:
        """Collect local top-level Python module stems inside project lib/bin."""
        stems: Set[str] = set()
        proj_root = self.projects_root / project_name
        for base in (proj_root / "lib" / "python", proj_root / "bin", file_path.parent):
            if not base.is_dir():
                continue
            for item in base.iterdir():
                if item.is_file() and item.suffix == ".py":
                    stems.add(item.stem)
                elif (
                    item.is_dir()
                    and not item.name.startswith((".", "_"))
                    and item.name != "mxy"
                ):
                    stems.add(item.name)
        return stems

    def _isImportAllowed(
        self,
        project_name: str,
        top_pkg: str,
        full_target: str,
        declared_dists: Set[str],
        pkg_dists: Mapping[str, Sequence[str]],
        local_stems: Set[str],
    ) -> bool:
        """Return True when an imported module satisfies workspace hygiene rules."""
        if top_pkg == "mxy":
            if full_target == "mxy":
                return True
            parts = full_target.split(".")
            allowed_siblings = self._allowed_cross.get(project_name, set())
            return len(parts) >= 2 and parts[1] in (
                {"core", project_name} | allowed_siblings
            )
        stdlib = set(sys.stdlib_module_names) | set(sys.builtin_module_names) | {"__future__"}
        if top_pkg in stdlib or top_pkg in local_stems:
            return True
        if self.normalizeDistName(top_pkg) in declared_dists:
            return True
        mapped = pkg_dists.get(top_pkg) or ()
        return any(self.normalizeDistName(d) in declared_dists for d in mapped)

    def inspectPythonFile(
        self,
        project_name: str,
        file_path: Path,
        declared_dists: Set[str],
        pkg_dists: Mapping[str, Sequence[str]],
    ) -> List[Dict[str, Any]]:
        """Inspect one Python file in <project>/{lib,bin} for undeclared imports."""
        rel = file_path.resolve().relative_to(self.projects_root).as_posix()
        try:
            source = file_path.read_text(encoding="utf-8", errors="replace")
            tree = ast.parse(source, filename=rel)
        except (OSError, SyntaxError) as exc:
            return [{"file": rel, "line": 1, "import": "", "reason": f"parse_error: {exc}"}]
        local_stems = self._localModuleStems(project_name, file_path)
        violations: List[Dict[str, Any]] = []
        seen: Set[Tuple[int, str]] = set()
        for lineno, top_pkg, full_target in self._collectRequiredImports(tree):
            if self._isImportAllowed(
                project_name, top_pkg, full_target, declared_dists, pkg_dists, local_stems
            ):
                continue
            key = (lineno, full_target)
            if key in seen:
                continue
            seen.add(key)
            violations.append(
                {
                    "project": project_name,
                    "file": rel,
                    "line": lineno,
                    "import": full_target,
                    "top_package": top_pkg,
                    "reason": (
                        f"Undeclared import '{full_target}' not in stdlib, mxy.core, "
                        f"mxy.{project_name}, or {project_name}/requirements.txt"
                    ),
                }
            )
        return violations

    def verifyProject(
        self,
        project_name: str,
        only_files: Optional[Sequence[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Verify AST imports across <project>/{lib,bin} Python modules."""
        proj_root = (self.projects_root / project_name).resolve()
        if not proj_root.is_dir():
            return []
        declared = self.parseRequirements(proj_root / "requirements.txt")
        pkg_dists = dict(self._dist_map_fn() or {})
        targets: List[Path] = []
        if only_files:
            for raw_rel in only_files:
                norm = str(raw_rel or "").strip().replace("\\", "/").lstrip("./")
                if not norm.startswith(f"{project_name}/") or not norm.endswith(".py"):
                    continue
                sub = norm.split("/", 2)[1] if "/" in norm else ""
                if sub not in ("lib", "bin"):
                    continue
                cand = (self.projects_root / norm).resolve()
                if cand.is_file():
                    targets.append(cand)
        else:
            for sub in ("lib", "bin"):
                sub_dir = proj_root / sub
                if sub_dir.is_dir():
                    targets.extend(sorted(sub_dir.rglob("*.py")))
        violations: List[Dict[str, Any]] = []
        for py_path in targets:
            if "__pycache__" in py_path.parts or ".venv" in py_path.parts:
                continue
            violations.extend(
                self.inspectPythonFile(project_name, py_path, declared, pkg_dists)
            )
        return violations

    def checkNodeVersion(self) -> Dict[str, Any]:
        """Verify .node-version and active node --version are >= min_node_major."""
        errors: List[str] = []
        nv_file = self.projects_root / ".node-version"
        file_ver: Optional[str] = None
        if nv_file.is_file():
            file_ver = nv_file.read_text(encoding="utf-8", errors="replace").strip()
            match = self.NODE_VER_RE.search(file_ver)
            if not match:
                errors.append(f"Invalid .node-version value: {file_ver!r}")
            elif int(match.group(1)) < self.min_node_major:
                errors.append(
                    f".node-version {file_ver!r} is below required Node >= {self.min_node_major}"
                )
        node_bin = self._which("node")
        runtime_ver: Optional[str] = None
        if node_bin:
            cmd = [node_bin, "--version"]
            if self._run_cmd is not None:
                proc = self._run_cmd(cmd, cwd=str(self.projects_root))
            else:
                proc = subprocess.run(
                    cmd, cwd=str(self.projects_root), capture_output=True, text=True, check=False
                )
            runtime_ver = (proc.stdout or proc.stderr or "").strip()
            match = self.NODE_VER_RE.search(runtime_ver)
            if int(proc.returncode) != 0 or not match:
                errors.append(f"Unable to parse node --version output: {runtime_ver!r}")
            elif int(match.group(1)) < self.min_node_major:
                errors.append(
                    f"Active node {runtime_ver} is below required Node >= {self.min_node_major}"
                )
        elif file_ver is None:
            errors.append(
                f"Neither .node-version nor node binary found (need Node >= {self.min_node_major})"
            )
        return {
            "ok": len(errors) == 0,
            "min_major": self.min_node_major,
            "node_version_file": file_ver,
            "runtime_version": runtime_ver,
            "node_bin": node_bin,
            "errors": errors,
        }

    def findStrayNodeModules(self) -> List[str]:
        """Return sorted relative paths of any stray node_modules directories."""
        stray: List[str] = []
        if not self.projects_root.is_dir():
            return stray
        for cur_root, dirs, _files in os.walk(self.projects_root, topdown=True):
            cur_path = Path(cur_root)
            kept: List[str] = []
            for d_name in sorted(dirs):
                if d_name == "node_modules":
                    rel = (cur_path / d_name).resolve().relative_to(self.projects_root).as_posix()
                    stray.append(rel)
                    continue
                if d_name in self.SKIP_WALK_DIRS:
                    continue
                kept.append(d_name)
            dirs[:] = kept
        return sorted(stray)

    def verifyWorkspace(
        self,
        project_names: Optional[Sequence[str]] = None,
        only_files: Optional[Sequence[str]] = None,
        check_node: bool = False,
    ) -> Dict[str, Any]:
        """Run AST import hygiene and optional Node/node_modules checks."""
        projects = (
            list(project_names)
            if project_names
            else workspace.BaseWorkspacePaths.discoverFormalProjects(self.projects_root)
        )
        violations: List[Dict[str, Any]] = []
        for proj in projects:
            violations.extend(self.verifyProject(proj, only_files=only_files))
        node_check = self.checkNodeVersion() if check_node else None
        stray_nm = self.findStrayNodeModules() if check_node else []
        ok = len(violations) == 0 and (
            not check_node or (bool(node_check and node_check["ok"]) and len(stray_nm) == 0)
        )
        return {
            "ok": ok,
            "projects_root": self.projects_root.as_posix(),
            "projects": projects,
            "import_violations": violations,
            "node_check": node_check,
            "stray_node_modules": stray_nm,
        }

    @classmethod
    def formatReport(cls, result: Mapping[str, Any]) -> str:
        """Render a concise zero-backtick CLI report for dependency hygiene."""
        status = "OK" if result.get("ok") else "FAIL"
        violations = result.get("import_violations") or []
        lines = [
            f"[{status}] DependencyHygieneVerifier ({len(violations)} import violations)"
        ]
        for item in violations:
            lines.append(
                f"  - {item.get('file')}:{item.get('line')} {item.get('reason')}"
            )
        node_chk = result.get("node_check")
        if isinstance(node_chk, dict):
            n_stat = "OK" if node_chk.get("ok") else "FAIL"
            lines.append(
                f"  node_version  : {n_stat} "
                f"(file={node_chk.get('node_version_file') or 'none'}, "
                f"runtime={node_chk.get('runtime_version') or 'none'})"
            )
            for err in node_chk.get("errors") or []:
                lines.append(f"  node_error    : {err}")
        stray = result.get("stray_node_modules") or []
        if stray:
            lines.append(f"  stray_nm      : {', '.join(stray)}")
        return "\n".join(lines)

    @staticmethod
    def buildParser() -> argparse.ArgumentParser:
        """Build zero-CWD CLI argument parser for DependencyHygieneVerifier."""
        parser = argparse.ArgumentParser(
            description="Verify Python AST imports, Node >= 22, and zero stray node_modules."
        )
        parser.add_argument(
            "projects", nargs="*", help="Formal project slugs to verify (default: all)."
        )
        parser.add_argument(
            "--projects-root", default=None, help="Explicit PROJECTS_ROOT override."
        )
        parser.add_argument(
            "--files", default=None, help="Comma-separated workspace-relative files to check."
        )
        parser.add_argument(
            "--check-node",
            action="store_true",
            help="Also verify .node-version >= 22 and zero stray node_modules.",
        )
        parser.add_argument(
            "--json", action="store_true", help="Emit JSON verification output."
        )
        return parser

    @classmethod
    def runCli(cls, argv: Optional[Sequence[str]] = None) -> int:
        """Execute DependencyHygieneVerifier CLI and return POSIX exit code."""
        args = cls.buildParser().parse_args(argv)
        only_files = (
            [tok.strip() for tok in str(args.files).split(",") if tok.strip()]
            if args.files
            else None
        )
        verifier = cls(projects_root=args.projects_root)
        res = verifier.verifyWorkspace(
            project_names=args.projects or None,
            only_files=only_files,
            check_node=bool(args.check_node),
        )
        if args.json:
            print(json.dumps(res, indent=2))
        else:
            stream = sys.stdout if res["ok"] else sys.stderr
            print(cls.formatReport(res), file=stream)
        return 0 if res["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(DependencyHygieneVerifier.runCli())
