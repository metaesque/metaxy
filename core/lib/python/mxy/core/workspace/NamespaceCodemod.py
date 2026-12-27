"""Deterministic in-place package namespace codemod from wmc to mxy."""

import ast
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence, Set, Tuple

from .AtomicFileWriter import AtomicFileWriter
from .BaseWorkspacePaths import BaseWorkspacePaths


class NamespaceCodemod:
    """Plans, validates, applies, and rolls back wmc-to-mxy package renames."""

    DEFAULT_OLD_NS = "wmc"
    DEFAULT_NEW_NS = "mxy"
    KNOWN_PROJECTS: Tuple[str, ...] = (
        "common",
        "todo",
        "gemx",
        "audiox",
        "rfq",
        "qs",
        "metafin",
        "metamedia",
        "metalearn",
        "hostmon",
        "metafood",
        "trawler",
        "hcip",
        "hays75",
        "alpha",
        "beta",
        "demo",
    )
    PRUNE_DIRS = frozenset(
        {
            ".git",
            "__pycache__",
            "node_modules",
            ".venv",
            ".pytest_cache",
            ".mypy_cache",
            ".ruff_cache",
            "_legacy_archive",
            "metaxy",
        }
    )
    TEXT_EXTS = frozenset({".py", ".js", ".mjs", ".cjs", ".json", ".md"})
    ROOT_ALLOWED = frozenset({"AGENTS.md", "Makefile", ".Makefile.inherit"})
    EXCLUDED_DOC_NAMES = frozenset(
        {
            "CHANGELOG.md",
            "DECISIONS.md",
            "INTERFACE.md",
            "INVENTORY.md",
            "CLI.md",
            "WORKSPACE_INTERFACE.md",
            "WORKSPACE_INVENTORY.md",
            "WORKSPACE_CLI.md",
            "WORKSPACE_CHATS.md",
            "SPRINTS_BACKLOG.md",
            "SPRINTS_COMPLETED.md",
            "LOOKAT.md",
            "project_state.json",
        }
    )
    ALLOWED_DATA_RELS = frozenset({"common/data/vendor_targets.json"})
    PRESERVED_CONFIG_PREFIXES = ("config/local/", "config/emacs/", "config/shell/")
    FILE_EXT_SUFFIXES = (
        "py|js|mjs|cjs|json|md|txt|sh|el|css|html|csv|log|bak|tmp|ics"
    )

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        old_ns: str = DEFAULT_OLD_NS,
        new_ns: str = DEFAULT_NEW_NS,
        extra_projects: Sequence[str] = (),
    ) -> None:
        """Bind workspace root, source/target namespaces, and compiled regexes."""
        self.paths = BaseWorkspacePaths(
            anchor_file=__file__,
            projects_root=projects_root,
            project_name="common",
        )
        self.projects_root: Path = self.paths.projects_root
        self.old_ns: str = str(old_ns or self.DEFAULT_OLD_NS).strip()
        self.new_ns: str = str(new_ns or self.DEFAULT_NEW_NS).strip()
        if not self.old_ns or not self.new_ns or self.old_ns == self.new_ns:
            raise ValueError("Distinct non-empty old_ns and new_ns required")
        discovered = BaseWorkspacePaths.discoverFormalProjects(self.projects_root)
        projs = list(
            dict.fromkeys([*self.KNOWN_PROJECTS, *discovered, *extra_projects])
        )
        self._proj_alt: str = "|".join(
            re.escape(p) for p in sorted(projs, key=len, reverse=True)
        )
        self._compilePatterns()

    def _compilePatterns(self) -> None:
        """Compile bounded regexes honoring P5.1 wire/DOM and P5.2 CLI guards."""
        old = re.escape(self.old_ns)
        proj = self._proj_alt
        self._re_dotted = re.compile(
            rf"(?<![A-Za-z0-9_.-]){old}\."
            rf"(?!(?:{self.FILE_EXT_SUFFIXES})\b)(?=[a-z_*{{])"
        )
        self._re_quoted_dot = re.compile(rf"(['\"]){old}\.(['\"])")
        self._re_escaped_dot = re.compile(
            rf"(?<![A-Za-z0-9_.-]){old}\\\."
            rf"(?!(?:{self.FILE_EXT_SUFFIXES})\b)"
        )
        self._re_from_bare = re.compile(
            rf"(?<![A-Za-z0-9_])(from[ \t]+){old}([ \t]+import\b)"
        )
        self._re_import_bare = re.compile(
            rf"(?<![A-Za-z0-9_])(import[ \t]+){old}(?=[ \t]*(?:$|#|as\b|,|;))",
            re.MULTILINE,
        )
        self._re_mod_lookup = re.compile(
            rf"((?:sys\.modules\.get|importlib\.import_module)\(\s*['\"])"
            rf"{old}(['\"]\s*\))"
        )
        self._re_posix_pkg = re.compile(
            rf"((?:lib|tests)/(?:python|javascript)/){old}(?=/|$|['\"\s,\)\]\}}])"
        )
        self._re_escaped_pkg = re.compile(
            rf"((?:lib|tests)(?:\\/|\\\\)(?:python|javascript)(?:\\/|\\\\))"
            rf"{old}(?=(?:\\/|\\\\)|$|['\"\s,\)\]\}}])"
        )
        self._re_slash_proj = re.compile(
            rf"(?<![A-Za-z0-9_.-]){old}(/(?:{proj})(?=/|$|['\"\s,\)\]\}}]))"
        )
        self._re_quoted_slash_ns = re.compile(rf"(['\"]/){old}(/['\"])")
        self._re_pathlib_seg = re.compile(rf"(/[ \t]*['\"]){old}(['\"])")
        self._re_js_join = re.compile(
            rf"(['\"](?:python|javascript)['\"]\s*,\s*['\"]){old}(['\"])"
        )
        self._re_arg_seg = re.compile(
            rf"(['\"](?:lib|tests)['\"]\s*,\s*(?:lang|['\"](?:python|javascript)['\"])\s*,\s*['\"])"
            rf"{old}(['\"])"
        )
        self._re_npm_scope = re.compile(rf"(['\"]@){old}(/)")
        self._re_seg_checks = (
            re.compile(rf"(parts\[[^\]]+\]\s*(?:==|!=)\s*['\"]){old}(['\"])"),
            re.compile(rf"(segs\[\s*0\s*\]\s*(?:==|!=)\s*['\"]){old}(['\"])"),
            re.compile(rf"(segs\s*==\s*\[\s*['\"]){old}(['\"]\s*\])"),
            re.compile(
                rf"((?:full_mod|alias\.name|node\.module|cur_p\.name)"
                rf"\s*(?:==|!=)\s*['\"]){old}(['\"])"
            ),
            re.compile(rf"(['\"]){old}(['\"]\s+in\s+parts\b)"),
            re.compile(rf"(parts\.index\(\s*['\"]){old}(['\"]\s*\))"),
            re.compile(
                rf"(joinpath\(\s*['\"](?:lib|tests)['\"]\s*,\s*[^,]+,\s*['\"])"
                rf"{old}(['\"])"
            ),
            re.compile(
                rf"(\[\s*['\"](?:lib|tests)['\"]\s*,\s*"
                rf"['\"](?:python|javascript)['\"]\s*,\s*['\"]){old}(['\"])"
            ),
            re.compile(
                rf"(len\((?:pkg_)?segs\)\s*(?:>=|>)\s*\d+\s+else\s+['\"])"
                rf"{old}(['\"])"
            ),
        )
        self._re_tuple_pair = re.compile(
            rf"([\(\[]\s*['\"]){old}"
            rf"(['\"]\s*,\s*['\"](?:{proj}|{old}\.common|{re.escape(self.new_ns)}\.common)['\"])"
            rf"(?!\s*,\s*['\"]stage['\"])"
        )

    @staticmethod
    def _sha256(text: str) -> str:
        """Return 64-char lowercase UTF-8 SHA-256 hex digest."""
        return hashlib.sha256(text.encode("utf-8")).hexdigest()

    def discoverNamespaceMoves(self) -> List[Tuple[str, str]]:
        """Discover sorted (old_rel, new_rel) package directory rename pairs."""
        moves: List[Tuple[str, str]] = []
        for proj in BaseWorkspacePaths.discoverFormalProjects(self.projects_root):
            for top in ("lib", "tests"):
                for lang in ("python", "javascript"):
                    old_rel = f"{proj}/{top}/{lang}/{self.old_ns}"
                    new_rel = f"{proj}/{top}/{lang}/{self.new_ns}"
                    old_dir = self.projects_root / old_rel
                    if old_dir.is_dir() and not old_dir.is_symlink():
                        moves.append((old_rel, new_rel))
        return sorted(moves)

    def mapPostMovePath(self, rel_path: str) -> str:
        """Rewrite workspace-relative path segment from old_ns to new_ns."""
        norm = str(rel_path or "").strip().replace("\\", "/").lstrip("./")
        return self._re_posix_pkg.sub(rf"\1{self.new_ns}", norm)

    def shouldTransformFile(self, rel_path: str) -> bool:
        """Return True when rel_path is eligible for Stage-5 text codemod."""
        norm = str(rel_path or "").strip().replace("\\", "/").lstrip("./")
        if not norm:
            return False
        parts = norm.split("/")
        if any(p in self.PRUNE_DIRS for p in parts):
            return False
        if norm in self.ROOT_ALLOWED or norm in self.ALLOWED_DATA_RELS:
            return True
        if "/" not in norm:
            return False
        leaf = parts[-1]
        if leaf in self.EXCLUDED_DOC_NAMES:
            return False
        if any(norm.startswith(pfx) for pfx in self.PRESERVED_CONFIG_PREFIXES):
            return False
        if parts[0] == "config":
            return norm.startswith("config/prompts/") and leaf.endswith(".md")
        if len(parts) >= 2 and parts[1] == "data":
            return False
        if leaf in ("Makefile", ".gitignore"):
            return True
        return Path(leaf).suffix.lower() in self.TEXT_EXTS

    def _replacePathlibSegment(self, text: str) -> str:
        """Rewrite Pathlib / 'mxy' joins while preserving .config / 'wmc'."""

        def _sub(match: re.Match[str]) -> str:
            pre = text[max(0, match.start() - 32) : match.start()]
            if ".config" in pre:
                return match.group(0)
            return f"{match.group(1)}{self.new_ns}{match.group(2)}"

        return self._re_pathlib_seg.sub(_sub, text)

    def _replaceSlashProj(self, text: str) -> str:
        """Rewrite wmc/<proj> path fragments while preserving .config/wmc."""

        def _sub(match: re.Match[str]) -> str:
            pre = text[max(0, match.start() - 16) : match.start()]
            if pre.endswith((".config/", "config/")):
                return match.group(0)
            return f"{self.new_ns}{match.group(1)}"

        return self._re_slash_proj.sub(_sub, text)

    def _replaceQuotedSlashNs(self, text: str) -> str:
        """Rewrite quoted '/mxy/' segment literals while preserving .config."""

        def _sub(match: re.Match[str]) -> str:
            pre = text[max(0, match.start() - 24) : match.start()]
            if ".config" in pre:
                return match.group(0)
            return f"{match.group(1)}{self.new_ns}{match.group(2)}"

        return self._re_quoted_slash_ns.sub(_sub, text)

    def transformText(self, rel_path: str, text: str) -> str:
        """Apply deterministic wmc-to-mxy text rewrites to one eligible file."""
        norm = str(rel_path or "").strip().replace("\\", "/").lstrip("./")
        out = text
        if norm.endswith(".gitignore"):
            return self._re_posix_pkg.sub(rf"\1{self.new_ns}", out)
        out = self._re_dotted.sub(f"{self.new_ns}.", out)
        out = self._re_quoted_dot.sub(rf"\1{self.new_ns}.\2", out)
        out = self._re_escaped_dot.sub(f"{self.new_ns}\\.", out)
        out = self._re_from_bare.sub(rf"\1{self.new_ns}\2", out)
        out = self._re_import_bare.sub(rf"\1{self.new_ns}", out)
        out = self._re_mod_lookup.sub(rf"\1{self.new_ns}\2", out)
        out = self._re_posix_pkg.sub(rf"\1{self.new_ns}", out)
        out = self._re_escaped_pkg.sub(rf"\1{self.new_ns}", out)
        out = self._replaceSlashProj(out)
        out = self._replaceQuotedSlashNs(out)
        out = self._replacePathlibSegment(out)
        out = self._re_js_join.sub(rf"\1{self.new_ns}\2", out)
        out = self._re_arg_seg.sub(rf"\1{self.new_ns}\2", out)
        if norm.endswith("package.json"):
            out = self._re_npm_scope.sub(rf"\1{self.new_ns}\2", out)
        for pat in self._re_seg_checks:
            out = pat.sub(rf"\1{self.new_ns}\2", out)
        out = self._re_tuple_pair.sub(rf"\1{self.new_ns}\2", out)
        return out

    def _iterCandidateFiles(self) -> List[str]:
        """Walk workspace returning sorted eligible workspace-relative paths."""
        found: List[str] = []
        for root_name in sorted(self.ROOT_ALLOWED):
            cand = self.projects_root / root_name
            if cand.is_file() and not cand.is_symlink():
                found.append(root_name)
        top_dirs = [
            "config",
            *BaseWorkspacePaths.discoverFormalProjects(self.projects_root),
        ]
        for top in top_dirs:
            top_dir = self.projects_root / top
            if not top_dir.is_dir() or top_dir.is_symlink():
                continue
            for dirpath, dirnames, filenames in os.walk(top_dir, followlinks=False):
                cur = Path(dirpath)
                rel_dir = cur.relative_to(self.projects_root).as_posix()
                dirnames[:] = [
                    d
                    for d in sorted(dirnames)
                    if d not in self.PRUNE_DIRS
                    and not (cur / d).is_symlink()
                    and not (rel_dir == top and d == "data" and top != "common")
                    and not (rel_dir == "config" and d in ("local", "emacs", "shell"))
                ]
                for fname in sorted(filenames):
                    fp = cur / fname
                    if fp.is_symlink() or not fp.is_file():
                        continue
                    rel = fp.relative_to(self.projects_root).as_posix()
                    if self.shouldTransformFile(rel):
                        found.append(rel)
        return sorted(set(found))

    def planWorkspace(self) -> Dict[str, Any]:
        """Compute full in-memory directory move and text rewrite plan."""
        moves = self.discoverNamespaceMoves()
        rewrites: Dict[str, Dict[str, str]] = {}
        scanned = 0
        for rel in self._iterCandidateFiles():
            scanned += 1
            raw = (self.projects_root / rel).read_text(encoding="utf-8")
            updated = self.transformText(rel, raw)
            if updated != raw:
                rewrites[rel] = {
                    "post_rel": self.mapPostMovePath(rel),
                    "pre_sha256": self._sha256(raw),
                    "post_sha256": self._sha256(updated),
                    "new_text": updated,
                }
        return {
            "old_ns": self.old_ns,
            "new_ns": self.new_ns,
            "dir_moves": moves,
            "file_rewrites": rewrites,
            "scanned_files": scanned,
        }

    def validatePlan(
        self, plan: Mapping[str, Any], check_node: bool = True
    ) -> Dict[str, Any]:
        """Validate target collisions, Python AST, JSON, and optional Node JS."""
        errors: List[str] = []
        for old_rel, new_rel in plan.get("dir_moves") or ():
            if not (self.projects_root / old_rel).is_dir():
                errors.append(f"Missing source namespace dir: {old_rel}")
            if (self.projects_root / new_rel).exists():
                errors.append(f"Target namespace dir already exists: {new_rel}")
        rewrites: Mapping[str, Mapping[str, str]] = plan.get("file_rewrites") or {}
        node_bin = shutil.which("node") if check_node else None
        js_buffers: List[Tuple[str, str]] = []
        for pre_rel, entry in sorted(rewrites.items()):
            body = entry["new_text"]
            post_rel = entry["post_rel"]
            if pre_rel.endswith(".py"):
                try:
                    ast.parse(body, filename=post_rel)
                except SyntaxError as exc:
                    errors.append(f"Python syntax error in {post_rel}: {exc}")
            elif pre_rel.endswith(".json"):
                try:
                    json.loads(body)
                except ValueError as exc:
                    errors.append(f"JSON syntax error in {post_rel}: {exc}")
            elif pre_rel.endswith((".js", ".mjs", ".cjs")) and node_bin:
                js_buffers.append((post_rel, body))
        if js_buffers and node_bin:
            errors.extend(self._validateJsBuffers(node_bin, js_buffers))
        return {
            "ok": len(errors) == 0,
            "checked_moves": len(plan.get("dir_moves") or ()),
            "checked_rewrites": len(rewrites),
            "checked_js": len(js_buffers),
            "errors": errors,
        }

    @staticmethod
    def _validateJsBuffers(
        node_bin: str, js_buffers: Sequence[Tuple[str, str]]
    ) -> List[str]:
        """Syntax-check transformed JS buffers in one batched Node vm pass."""
        errors: List[str] = []
        with tempfile.TemporaryDirectory(prefix="mxy_jschk_") as td:
            tmp = Path(td)
            manifest: List[Tuple[str, str]] = []
            for idx, (post_rel, body) in enumerate(js_buffers):
                ext = ".cjs" if post_rel.endswith(".cjs") else ".mjs"
                sp = tmp / f"buf_{idx}{ext}"
                sp.write_text(body, encoding="utf-8")
                manifest.append((post_rel, str(sp)))
            runner = (
                'import fs from "node:fs"; import vm from "node:vm";\n'
                "const items = JSON.parse(fs.readFileSync(0, 'utf8'));\n"
                "const errs = [];\n"
                "for (const [rel, fp] of items) {\n"
                "  const src = fs.readFileSync(fp, 'utf8').replace(/^#![^\\r\\n]*/, '');\n"
                "  try { new vm.SourceTextModule(src, { identifier: rel }); }\n"
                "  catch (e) { errs.push(rel + ': ' + String(e?.message || e)); }\n"
                "}\n"
                "process.stdout.write(JSON.stringify(errs));\n"
            )
            proc = subprocess.run(
                [node_bin, "--no-warnings", "--experimental-vm-modules", "--input-type=module", "-e", runner],
                input=json.dumps(manifest),
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode == 0 and (proc.stdout or "").strip():
                try:
                    errors.extend(json.loads(proc.stdout))
                    return errors
                except ValueError:
                    pass
            for post_rel, sp_str in manifest:
                chk = subprocess.run(
                    [node_bin, "--check", sp_str],
                    capture_output=True,
                    text=True,
                    check=False,
                )
                if chk.returncode != 0:
                    errors.append(f"JS syntax error in {post_rel}: {chk.stderr.strip()}")
        return errors

    def applyPlan(self, plan: Mapping[str, Any]) -> Dict[str, Any]:
        """Verify TOCTOU digests, move namespace dirs, and write rewritten files."""
        rewrites: Mapping[str, Mapping[str, str]] = plan.get("file_rewrites") or {}
        backups: Dict[str, str] = {}
        modes: Dict[str, int] = {}
        for pre_rel, entry in sorted(rewrites.items()):
            fp = self.projects_root / pre_rel
            raw = fp.read_text(encoding="utf-8")
            if self._sha256(raw) != entry["pre_sha256"]:
                raise RuntimeError(f"TOCTOU digest mismatch on {pre_rel}")
            backups[pre_rel] = raw
            modes[pre_rel] = fp.stat().st_mode & 0o777

        moved_dirs: List[Tuple[str, str]] = []
        written_files: List[Tuple[str, str]] = []
        try:
            for old_rel, new_rel in plan.get("dir_moves") or ():
                src = self.projects_root / old_rel
                dst = self.projects_root / new_rel
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(str(src), str(dst))
                moved_dirs.append((old_rel, new_rel))
            for pre_rel, entry in sorted(rewrites.items()):
                post_rel = entry["post_rel"]
                target = self.projects_root / post_rel
                AtomicFileWriter.writeTextAtomic(target, entry["new_text"])
                os.chmod(target, modes[pre_rel])
                written_files.append((pre_rel, post_rel))
        except Exception:
            self.rollbackReceipt(
                {
                    "moved_dirs": moved_dirs,
                    "written_files": written_files,
                    "backups": backups,
                    "modes": modes,
                }
            )
            raise
        return {
            "old_ns": plan.get("old_ns", self.old_ns),
            "new_ns": plan.get("new_ns", self.new_ns),
            "moved_dirs": moved_dirs,
            "written_files": written_files,
            "backups": backups,
            "modes": modes,
        }

    def rollbackReceipt(self, receipt: Mapping[str, Any]) -> Dict[str, Any]:
        """Restore pre-edit contents and reverse moved namespace directories."""
        backups: Mapping[str, str] = receipt.get("backups") or {}
        modes: Mapping[str, int] = receipt.get("modes") or {}
        restored_files = 0
        for pre_rel, post_rel in reversed(list(receipt.get("written_files") or ())):
            if pre_rel in backups:
                target = self.projects_root / post_rel
                if target.is_file():
                    AtomicFileWriter.writeTextAtomic(target, backups[pre_rel])
                    if pre_rel in modes:
                        os.chmod(target, int(modes[pre_rel]))
                    restored_files += 1
        restored_dirs = 0
        for old_rel, new_rel in reversed(list(receipt.get("moved_dirs") or ())):
            src = self.projects_root / new_rel
            dst = self.projects_root / old_rel
            if src.is_dir() and not dst.exists():
                shutil.move(str(src), str(dst))
                restored_dirs += 1
        return {
            "ok": True,
            "restored_files": restored_files,
            "restored_dirs": restored_dirs,
        }
