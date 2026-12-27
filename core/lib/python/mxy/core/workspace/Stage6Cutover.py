"""Declarative Stage-6 directory, subpackage, and text cutover planner."""

import ast
import hashlib
import json
import os
import re
import shutil
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence, Set, Tuple

from .BaseWorkspacePaths import BaseWorkspacePaths
from .NamespaceCodemod import NamespaceCodemod


class Stage6Cutover:
    """Plans, transforms, and validates Stage-6 folder and package cutovers."""

    PRUNE_DIRS = frozenset(
        { ".git", ".archive", "__pycache__", "node_modules", ".venv", ".pytest_cache",
        ".mypy_cache", ".ruff_cache", "_legacy_archive", "metaxy", "bin", "Downloads", }
    )
    ELIGIBLE_EXTS = frozenset({".py", ".js", ".mjs", ".cjs", ".json", ".md", ".el", ".sh", ".bat"})
    ELIGIBLE_LEAVES = frozenset({"Makefile", ".Makefile.inherit", ".gitignore", "Dockerfile"})
    SUBPATH_TAILS = (
        "bin|data|docs|lib|tests|ext|web|app|Makefile|\\.gitignore|"
        "project\\.json|manifest\\.json|package\\.json|Dockerfile|Start-ChelaX\\.bat"
    )
    ROOT_VARS = (
        "projects_root|PROJECTS_ROOT|DEFAULT_PROJECTS_ROOT|_PROJECTS_ROOT|"
        "PROJECTS_ROOT_DEFAULT|ws_root|sub_root|iso_root|repo_root|cand_root|_ROOT|root"
    )

    def __init__(
        self, projects_root: Optional[str | Path] = None, rules: Optional[Mapping[str, Any]] = None
    ) -> None:
        """Bind workspace root, cutover ruleset, and compiled regex patterns."""
        self.paths = BaseWorkspacePaths(anchor_file=__file__, projects_root=projects_root)
        self.projects_root: Path = self.paths.projects_root
        cfg = dict(rules or {})
        self.project_map: Dict[str, str] = {
            str(k): str(v) for k, v in (cfg.get("project_map") or {}).items()
        }
        self.inner_subpkg_moves: List[Dict[str, Any]] = [
            dict(item) for item in (cfg.get("inner_subpkg_moves") or ())
        ]
        self.data_subdir_moves: List[Tuple[str, str]] = [
            (str(a), str(b)) for a, b in (cfg.get("data_subdir_moves") or ())
        ]
        self.file_moves: List[Tuple[str, str]] = [
            (str(a), str(b)) for a, b in (cfg.get("file_moves") or ())
        ]
        self.file_moves_map: Dict[str, str] = dict(self.file_moves)
        self.file_deletes: Set[str] = {str(p) for p in (cfg.get("file_deletes") or ())}
        self.symbol_map: Dict[str, str] = {
            str(k): str(v) for k, v in (cfg.get("symbol_map") or {}).items()
        }
        self.script_name_map: Dict[str, str] = {
            str(k): str(v) for k, v in (cfg.get("script_name_map") or {}).items()
        }
        self.exact_replacements: List[Tuple[str, str]] = [
            (str(a), str(b)) for a, b in (cfg.get("exact_replacements") or ())
        ]
        self.regex_replacements: List[Tuple[re.Pattern[str], str]] = [
            (re.compile(str(pat), re.MULTILINE), str(rep))
            for pat, rep in (cfg.get("regex_replacements") or ())
        ]
        self.pre_scoped_replacements: Dict[str, List[Tuple[str, str]]] = {
            str(k): [(str(a), str(b)) for a, b in vals]
            for k, vals in (cfg.get("pre_scoped_replacements") or {}).items()
        }
        self.post_scoped_replacements: Dict[str, List[Tuple[str, str]]] = {
            str(k): [(str(a), str(b)) for a, b in vals]
            for k, vals in (cfg.get("post_scoped_replacements") or {}).items()
        }
        self.file_overrides: Dict[str, str] = {
            str(k): str(v) for k, v in (cfg.get("file_overrides") or {}).items()
        }
        self.allowed_data_rels: Set[str] = {str(p) for p in (cfg.get("allowed_data_rels") or ())}
        self.preserve_slug_rels: Set[str] = {str(p) for p in (cfg.get("preserve_slug_rels") or ())}
        self.import_only_rels: Set[str] = {str(p) for p in (cfg.get("import_only_rels") or ())}
        self.excluded_doc_names: Set[str] = set(
            cfg.get("excluded_doc_names")
            or (
                "CHANGELOG.md", "DECISIONS.md", "INTERFACE.md", "INVENTORY.md",
                "CLI.md", "WORKSPACE_INTERFACE.md", "WORKSPACE_INVENTORY.md",
                "WORKSPACE_CLI.md", "WORKSPACE_CHATS.md", "SPRINTS_BACKLOG.md",
                "SPRINTS_COMPLETED.md", "LOOKAT.md", "project_state.json",
                "workspace_scan.md", "INDEX", "index.html",
            )
        )
        self._compilePatterns()

    def _compilePatterns(self) -> None:
        """Compile bounded regexes for mxy packages, paths, and symbols."""
        old_keys = sorted(self.project_map.keys(), key=len, reverse=True)
        new_vals = sorted(set(self.project_map.values()), key=len, reverse=True)
        alt = "|".join(re.escape(k) for k in old_keys) if old_keys else "__NONE__"
        new_alt = "|".join(re.escape(v) for v in new_vals) if new_vals else "__NONE__"
        no_hm = [k for k in old_keys if k != "hostmon"]
        alt_no_hm = "|".join(re.escape(k) for k in no_hm) if no_hm else "__NONE__"

        self._re_import_mxy = re.compile(
            rf"^([ \t]*(?:from|import)[ \t]+mxy\.)({alt})\b", re.MULTILINE
        )
        self._re_pkg_seg = re.compile(
            rf"^([^/]+/(?:lib|tests)/(?:python|javascript)/mxy/)({alt})(?=/|$)"
        )
        self._re_mxy_slash_pkg = re.compile(
            rf"((?:lib|tests)/(?:python|javascript)/mxy/)({alt})(?=/|\\|$|['\"\s,\)\]\}}*])"
        )
        self._re_mxy_esc_pkg = re.compile(
            rf"((?:lib|tests)(?:\\/|\\\\)(?:python|javascript)(?:\\/|\\\\)mxy(?:\\/|\\\\))"
            rf"({alt})(?=(?:\\/|\\\\)|$|['\"\s,\)\]\}}])"
        )
        self._re_pathlib_mxy_pkg = re.compile(rf"(['\"]mxy['\"][ \t]*/[ \t]*['\"])({alt})(['\"])")
        self._re_tuple_mxy_pkg = re.compile(rf"(['\"]mxy['\"][ \t]*,[ \t]*['\"])({alt})(['\"])")
        self._re_mxy_dot = re.compile(rf"(?<![A-Za-z0-9_])mxy\.({alt})\b")
        self._re_from_mxy = re.compile(
            r"^(?P<ind>[ \t]*from[ \t]+mxy[ \t]+import[ \t]+)(?P<items>[^\n#]+)", re.MULTILINE
        )
        self._re_data_subpath = re.compile(r"(/data/)(rfq|audiox|todo)(?=/|\\|=|$|['\"\s,\)\]\}}*])")
        self._re_proj_subpath = re.compile(
            rf"(?:(?<![A-Za-z0-9_.-])|(?<=\\n)|(?<=\\r)|(?<=\\t))({alt})"
            rf"(/(?:{self.SUBPATH_TAILS})(?=/|\\|=|$|['\"\s,\)\]\}}:]))"
        )
        self._re_bundle_name = re.compile(rf"\b({alt})(_bundle(?:\*|_all)?\.txt|_data\.txt)\b")
        self._re_bundle_dir_pair = re.compile(
            rf"(?<![A-Za-z0-9_.-])({alt})(/(?:{new_alt})_(?:bundle(?:\*|_all)?|data)\.txt\b)"
        )
        self._re_npm_scope = re.compile(rf"(@mxy/)({alt})\b")
        self._re_attach_short = re.compile(rf"(@(?:bundle_all|bundle|data):)({alt})\b")
        self._re_pathlib_sub = re.compile(
            rf"(/\s*['\"])({alt})(['\"]\s*/\s*['\"](?:bin|data|docs|lib|tests|ext|web|Makefile|\.gitignore|project\.json|manifest\.json|package\.json)['\"])"
        )
        self._re_pathlib_any = re.compile(
            rf"(?:(?<=[A-Za-z0-9_)\]'\"])|(?<=^)[ \t]*)(?P<op>[ \t]*/[ \t]*)(?P<q>['\"])(?P<slug>{alt_no_hm})(?P=q)(?!\s*\+)",
            re.MULTILINE,
        )
        self._re_pathlib_hostmon = re.compile(
            r"(?:(?<=[A-Za-z0-9_)\]'\"])|(?<=^)[ \t]*)(?P<op>[ \t]*/[ \t]*)(?P<q>['\"])hostmon(?P=q)(?!\s*\+)",
            re.MULTILINE,
        )
        self._re_kw_proj = re.compile(
            rf"\b(project_name|PROJECT_NAME|domain_project)(\s*=\s*['\"])({alt})(['\"])"
        )
        self._re_json_proj = re.compile(
            rf"(['\"](?:project|project_slug)['\"]\s*:\s*['\"])({alt})(['\"])"
        )
        self._re_rfq_tag = re.compile(r"(\[/?RFQ:)(hays75)(\])", re.IGNORECASE)
        self._re_str_token = re.compile(rf"(['\"])({alt})\1")
        self._re_for_proj_loop = re.compile(
            r"(\bfor\s+[A-Za-z_][A-Za-z0-9_]*\s+in\s*[\(\[])([^\)\]]+)([\)\]])"
        )
        self._re_proj_list_assign = re.compile(
            r"(\b(?:PRIORITY_SIBLINGS|DEFAULT_PROJECTS|KNOWN_PROJECTS|DEFAULT_TARGETS|"
            r"MV3_VENDOR_CONSUMERS|VENDOR_SYNC_TRIGGER_PROJECTS|ALLOWED_PROJECTS|"
            r"target_projects|targetProjects|project_names|only_projects|repo_ids|"
            r"failed_projects|syncCommonTargets|projects)\b['\"]?(?:[ \t]*:[ \t]*[^\n=:]+"
            r"[ \t]*=|[ \t]*[:=])[ \t]*(?:frozenset\s*\(\s*)?[\(\[\{])([^\)\]\}]+)([\)\]\}])"
        )
        self._re_proj_call_arg = re.compile(
            rf"(\b(?:checkProjectVersion|check_project_version|initManifest|init_manifest|"
            rf"loadManifest|load_manifest|readTargetVersions|read_target_versions|"
            rf"bumpVersion|bump_version|latestGitTag|computeGitDelta|compute_git_delta|"
            rf"stagePreflightReport|stage_preflight_report|createReleaseTag|create_release_tag|"
            rf"auditRepo|getRepo|unregisterRepo|defaultForProject|is_valid_project_slug|"
            rf"resolveProjectCaps)\s*\(\s*['\"])"
            rf"({alt})(['\"])"
        )
        self._re_dict_proj_idx = re.compile(
            rf"(\b(?:by_proj|project_results|manifests)\[\s*['\"])({alt})(['\"]\s*\])"
        )
        sym_keys = sorted(self.symbol_map.keys(), key=len, reverse=True)
        self._re_symbols = (
            re.compile(r"\b(" + "|".join(re.escape(k) for k in sym_keys) + r")\b")
            if sym_keys else None
        )
        scr_keys = sorted(self.script_name_map.keys(), key=len, reverse=True)
        self._re_scripts = (
            re.compile(
                r"(?<![A-Za-z0-9_-])(" + "|".join(re.escape(k) for k in scr_keys) + r")(?![A-Za-z0-9_])"
            )
            if scr_keys else None
        )

    @staticmethod
    def _sha256(text: str) -> str:
        """Compute 64-char lowercase UTF-8 SHA-256 hex digest."""
        return hashlib.sha256(text.encode("utf-8")).hexdigest()

    def mapPostMovePath(self, rel_path: str) -> str:
        """Map pre-cutover workspace-relative path to its post-cutover path."""
        raw = str(rel_path or "").strip().replace("\\", "/")
        while raw.startswith("./"):
            raw = raw[2:]
        norm = raw.lstrip("/")
        if not norm:
            return norm
        if norm in self.file_moves_map:
            return self.file_moves_map[norm]
        out = norm
        for old_d, new_d in self.data_subdir_moves:
            if out == old_d:
                return new_d
            if out.startswith(f"{old_d}/"):
                out = f"{new_d}/{out[len(old_d) + 1 :]}"
                break
        for spec in self.inner_subpkg_moves:
            proj = str(spec["project"])
            tgt_proj = self.project_map.get(proj, proj)
            old_sub, new_sub = str(spec["old_sub"]), str(spec["new_sub"])
            for top in ("lib", "tests"):
                for lang in ("python", "javascript"):
                    old_pfx = f"{proj}/{top}/{lang}/mxy/{proj}/{old_sub}"
                    new_pfx = f"{tgt_proj}/{top}/{lang}/mxy/{tgt_proj}/{new_sub}"
                    if out == old_pfx:
                        return new_pfx
                    if out.startswith(f"{old_pfx}/"):
                        return f"{new_pfx}/{out[len(old_pfx) + 1 :]}"
        out = self._re_pkg_seg.sub(
            lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}", out
        )
        parts = out.split("/", 1)
        if parts[0] in self.project_map:
            mapped_top = self.project_map[parts[0]]
            out = mapped_top if len(parts) == 1 else f"{mapped_top}/{parts[1]}"
        return out

    def _stepCurrentRel(
        self, pre_rel: str, executed: Sequence[Tuple[str, str]]
    ) -> str:
        """Advance pre_rel through already-planned outer directory moves."""
        cur = pre_rel
        for src, dst in executed:
            if cur == src:
                cur = dst
            elif cur.startswith(f"{src}/"):
                cur = f"{dst}/{cur[len(src) + 1 :]}"
        return cur

    def planMoves(self) -> List[Tuple[str, str]]:
        """Plan ordered outer-to-inner (src_rel, dst_rel) moves on disk."""
        moves: List[Tuple[str, str]] = []
        for old_p, new_p in sorted(self.project_map.items()):
            if old_p != new_p and (self.projects_root / old_p).is_dir():
                moves.append((old_p, new_p))

        formal = BaseWorkspacePaths.discoverFormalProjects(self.projects_root)
        for proj in formal:
            for top in ("lib", "tests"):
                for lang in ("python", "javascript"):
                    mxy_dir = self.projects_root / proj / top / lang / "mxy"
                    if not mxy_dir.is_dir():
                        continue
                    for child in sorted(mxy_dir.iterdir(), key=lambda p: p.name):
                        if child.is_dir() and child.name in self.project_map:
                            pre_sub = f"{proj}/{top}/{lang}/mxy/{child.name}"
                            cur_src = self._stepCurrentRel(pre_sub, moves)
                            cur_dst = (
                                f"{cur_src.rsplit('/', 1)[0]}/"
                                f"{self.project_map[child.name]}"
                            )
                            if cur_src != cur_dst:
                                moves.append((cur_src, cur_dst))

        for spec in self.inner_subpkg_moves:
            proj = str(spec["project"])
            old_sub, new_sub = str(spec["old_sub"]), str(spec["new_sub"])
            for top in ("lib", "tests"):
                for lang in ("python", "javascript"):
                    pre_in = f"{proj}/{top}/{lang}/mxy/{proj}/{old_sub}"
                    if (self.projects_root / pre_in).is_dir():
                        cur_src = self._stepCurrentRel(pre_in, moves)
                        cur_dst = f"{cur_src.rsplit('/', 1)[0]}/{new_sub}"
                        if cur_src != cur_dst:
                            moves.append((cur_src, cur_dst))

        for old_d, new_d in self.data_subdir_moves:
            if (self.projects_root / old_d).is_dir():
                cur_src = self._stepCurrentRel(old_d, moves)
                if cur_src != new_d:
                    moves.append((cur_src, new_d))

        for old_f, new_f in self.file_moves:
            if (self.projects_root / old_f).is_file():
                cur_src = self._stepCurrentRel(old_f, moves)
                if cur_src != new_f:
                    moves.append((cur_src, new_f))
        return moves

    def shouldTransformFile(self, pre_rel: str) -> bool:
        """Return True when pre_rel is eligible for Stage-6 text codemods."""
        raw = str(pre_rel or "").strip().replace("\\", "/")
        while raw.startswith("./"):
            raw = raw[2:]
        norm = raw.lstrip("/")
        if not norm or norm in self.file_deletes:
            return False
        if norm in self.file_overrides or norm in self.allowed_data_rels:
            return True
        if norm in self.pre_scoped_replacements or norm in self.import_only_rels:
            return True
        parts = norm.split("/")
        if any(p in self.PRUNE_DIRS for p in parts[:1]) or any(
            p in self.PRUNE_DIRS - {"bin"} for p in parts
        ):
            return False
        leaf = parts[-1]
        if leaf in self.excluded_doc_names:
            return False
        if len(parts) >= 2 and parts[1] == "data":
            return leaf == ".gitignore"
        if parts[0] == "config" and len(parts) >= 2 and parts[1] in ("archive", "local"):
            return False
        if leaf in self.ELIGIBLE_LEAVES:
            return True
        return Path(leaf).suffix.lower() in self.ELIGIBLE_EXTS

    def _rewritePythonImports(
        self, pre_rel: str, text: str, include_inner: bool = True
    ) -> str:
        """Rewrite flat mxy imports, module refs, and inner subpackages."""
        out = text
        if include_inner:
            for spec in self.inner_subpkg_moves:
                proj = str(spec["project"])
                tgt_proj = self.project_map.get(proj, proj)
                old_sub, new_sub = str(spec["old_sub"]), str(spec["new_sub"])
                re_from_inner = re.compile(
                    rf"^([ \t]*from[ \t]+mxy\.{re.escape(proj)}[ \t]+import[ \t]+)([^\n#]+)",
                    re.MULTILINE,
                )
                had_unaliased = False

                def _subInner(m: re.Match[str]) -> str:
                    nonlocal had_unaliased
                    updated_items: List[str] = []
                    for raw_tok in m.group(2).split(","):
                        if raw_tok.strip() == old_sub:
                            had_unaliased = True
                            raw_tok = re.sub(
                                rf"\b{re.escape(old_sub)}\b", new_sub, raw_tok
                            )
                        updated_items.append(raw_tok)
                    return f"{m.group(1)}{','.join(updated_items)}"

                out = re_from_inner.sub(_subInner, out)
                out = re.sub(
                    rf"\bmxy\.{re.escape(proj)}\.{re.escape(old_sub)}\b",
                    f"mxy.{tgt_proj}.{new_sub}",
                    out,
                )
                inner_classes = [str(c) for c in (spec.get("classes") or ())]
                if had_unaliased and inner_classes:
                    cls_alt = "|".join(re.escape(c) for c in inner_classes)
                    out = re.sub(
                        rf"(?<!common_)(?<![A-Za-z0-9_.]){re.escape(old_sub)}\.({cls_alt})\b",
                        rf"{new_sub}.\1",
                        out,
                    )

        flat_bound: Set[str] = set()

        def _subFromMxy(m: re.Match[str]) -> str:
            items_str = m.group("items")
            if "(" in items_str:
                return m.group(0)
            rebuilt: List[str] = []
            for raw_item in items_str.split(","):
                tok = raw_item.strip()
                if tok in self.project_map:
                    flat_bound.add(tok)
                    raw_item = re.sub(
                        rf"\b{re.escape(tok)}\b", self.project_map[tok], raw_item
                    )
                elif " as " in tok:
                    src_tok = tok.split(" as ", 1)[0].strip()
                    if src_tok in self.project_map:
                        raw_item = re.sub(
                            rf"^\s*{re.escape(src_tok)}\b",
                            lambda hm: hm.group(0).replace(
                                src_tok, self.project_map[src_tok]
                            ),
                            raw_item,
                        )
                rebuilt.append(raw_item)
            return f"{m.group('ind')}{','.join(rebuilt)}"

        out = self._re_from_mxy.sub(_subFromMxy, out)
        for old_p in sorted(flat_bound, key=len, reverse=True):
            new_p = self.project_map[old_p]
            out = re.sub(
                rf"(?<![A-Za-z0-9_./]){re.escape(old_p)}\.(?=[A-Za-z_])",
                f"{new_p}.",
                out,
            )
            out = re.sub(
                rf"(\b(?:getattr|setattr|hasattr)\(\s*){re.escape(old_p)}\b",
                rf"\1{new_p}",
                out,
            )
        return out

    def _rewriteSlugCollection(self, body: str, skip_hostmon: bool = False) -> str:
        """Map project slug literals inside a matched collection body."""
        if '"version"' in body or "'version'" in body:
            return body
        return self._re_str_token.sub(
            lambda m: (
                m.group(0)
                if (skip_hostmon and m.group(2) == "hostmon")
                else f"{m.group(1)}{self.project_map[m.group(2)]}{m.group(1)}"
            ),
            body,
        )

    def _applyPythonPathlibRewrites(self, pre_rel: str, text: str) -> str:
        """Rewrite Python imports and Pathlib project/subpackage segments."""
        out = self._rewritePythonImports(pre_rel, text)
        out = self._re_pathlib_sub.sub(
            lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}{m.group(3)}",
            out,
        )
        out = self._re_pathlib_mxy_pkg.sub(
            lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}{m.group(3)}",
            out,
        )
        if "hostmon" in self.project_map and not pre_rel.startswith("qs/"):
            hm_tgt = self.project_map["hostmon"]
            out = self._re_pathlib_hostmon.sub(
                lambda m: f"{m.group('op')}{m.group('q')}{hm_tgt}{m.group('q')}",
                out,
            )
        return self._re_pathlib_any.sub(
            lambda m: (
                f"{m.group('op')}{m.group('q')}"
                f"{self.project_map[m.group('slug')]}{m.group('q')}"
            ),
            out,
        )

    def _applyStructuredSlugRewrites(self, pre_rel: str, text: str) -> str:
        """Rewrite keyword, JSON, loop, list, call, and dict slugs."""
        skip_hm = pre_rel.startswith("qs/")
        out = self._re_kw_proj.sub(
            lambda m: f"{m.group(1)}{m.group(2)}{self.project_map[m.group(3)]}{m.group(4)}",
            text,
        )
        out = self._re_json_proj.sub(
            lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}{m.group(3)}", out
        )
        out = self._re_for_proj_loop.sub(
            lambda m: f"{m.group(1)}{self._rewriteSlugCollection(m.group(2), skip_hm)}{m.group(3)}",
            out,
        )
        out = self._re_proj_list_assign.sub(
            lambda m: f"{m.group(1)}{self._rewriteSlugCollection(m.group(2), skip_hm)}{m.group(3)}",
            out,
        )
        out = self._re_proj_call_arg.sub(
            lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}{m.group(3)}", out
        )
        return self._re_dict_proj_idx.sub(
            lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}{m.group(3)}", out
        )

    @staticmethod
    def _isWidthCheckedDoc(rel_path: str) -> bool:
        """Return True for width-enforced governance docs and prompts."""
        return (
            rel_path == "AGENTS.md"
            or rel_path.endswith(("/docs/AGENTS.md", "/docs/WEB.md", "/docs/DESIGN.md"))
            or (rel_path.startswith("config/prompts/") and rel_path.endswith(".md"))
        )

    @staticmethod
    def _reflowOverlongMdLines(
        orig_text: str, new_text: str, max_cols: int = 80
    ) -> str:
        """Wrap newly overlong non-fenced prose/bullet lines within max_cols."""
        if not any(len(ln) > max_cols for ln in new_text.splitlines()):
            return new_text
        was_over = {
            ln for ln in orig_text.splitlines() if len(ln) > max_cols
        }
        out_lines: List[str] = []
        in_fence = False
        bullet_re = re.compile(r"^(\s*(?:[-*+]\s+|\d+[.)]\s+))")
        for line in new_text.splitlines():
            stripped = line.lstrip()
            if stripped.startswith(("```", "~~~")):
                in_fence = not in_fence
                out_lines.append(line)
                continue
            if (
                in_fence
                or len(line) <= max_cols
                or line in was_over
                or stripped.startswith(("#", "|"))
            ):
                out_lines.append(line)
                continue
            m_bul = bullet_re.match(line)
            cont_indent = (
                " " * len(m_bul.group(1))
                if m_bul
                else " " * (len(line) - len(stripped))
            )
            cur = line
            while len(cur) > max_cols:
                cut = cur.rfind(" ", len(cont_indent) + 1, max_cols + 1)
                if cut <= len(cont_indent):
                    break
                out_lines.append(cur[:cut].rstrip())
                cur = cont_indent + cur[cut + 1 :].lstrip()
            out_lines.append(cur)
        suffix = "\n" if new_text.endswith("\n") else ""
        return "\n".join(out_lines) + suffix

    def _applyInnerSubpkgTextRewrites(self, text: str) -> str:
        """Rewrite dotted and slash mxy inner subpackage paths across all files."""
        out = text
        for spec in self.inner_subpkg_moves:
            proj = str(spec["project"])
            tgt_proj = self.project_map.get(proj, proj)
            old_sub, new_sub = str(spec["old_sub"]), str(spec["new_sub"])
            out = re.sub(
                rf"\bmxy\.{re.escape(proj)}\.{re.escape(old_sub)}\b",
                f"mxy.{tgt_proj}.{new_sub}",
                out,
            )
            out = re.sub(
                rf"\bmxy/{re.escape(proj)}/{re.escape(old_sub)}\b",
                f"mxy/{tgt_proj}/{new_sub}",
                out,
            )
        return out

    def transformText(self, pre_rel: str, post_rel: str, text: str) -> str:
        """Transform one file's source text from Stage-5 to Stage-6."""
        if pre_rel in self.file_overrides:
            return self.file_overrides[pre_rel]
        if post_rel in self.file_overrides:
            return self.file_overrides[post_rel]

        out = text
        for old_s, new_s in self.pre_scoped_replacements.get(pre_rel, ()):
            out = out.replace(old_s, new_s)
        if pre_rel in self.import_only_rels:
            if pre_rel.endswith(".py"):
                out = self._rewritePythonImports(
                    pre_rel, out, include_inner=False
                )
            out = self._re_import_mxy.sub(
                lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}", out
            )
            for old_s, new_s in self.post_scoped_replacements.get(post_rel, ()):
                out = out.replace(old_s, new_s)
            return out

        if pre_rel.endswith(".py"):
            out = self._applyPythonPathlibRewrites(pre_rel, out)

        out = self._applyInnerSubpkgTextRewrites(out)
        out = self._re_mxy_dot.sub(lambda m: f"mxy.{self.project_map[m.group(1)]}", out)
        out = self._re_mxy_slash_pkg.sub(lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}", out)
        out = self._re_mxy_esc_pkg.sub(lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}", out)
        out = self._re_tuple_mxy_pkg.sub(
            lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}{m.group(3)}", out
        )
        for old_f, new_f in sorted(self.file_moves, key=lambda pair: len(pair[0]), reverse=True):
            if old_f in out:
                out = out.replace(old_f, new_f)
        for old_d, new_d in sorted(self.data_subdir_moves, key=lambda pair: len(pair[0]), reverse=True):
            if old_d in out:
                out = out.replace(old_d, new_d)

        data_sub_map = {"rfq": "mail", "audiox": "audio", "todo": "tasks"}
        out = self._re_data_subpath.sub(lambda m: f"{m.group(1)}{data_sub_map[m.group(2)]}", out)
        if pre_rel.endswith((".js", ".mjs", ".cjs")):
            out = out.replace('"../common/', '"../core/').replace("'../common/", "'../core/")

        out = self._re_proj_subpath.sub(lambda m: f"{self.project_map[m.group(1)]}{m.group(2)}", out)
        out = self._re_bundle_name.sub(lambda m: f"{self.project_map[m.group(1)]}{m.group(2)}", out)
        out = self._re_bundle_dir_pair.sub(lambda m: f"{self.project_map[m.group(1)]}{m.group(2)}", out)
        out = self._re_npm_scope.sub(lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}", out)
        out = self._re_attach_short.sub(lambda m: f"{m.group(1)}{self.project_map[m.group(2)]}", out)

        if pre_rel not in self.preserve_slug_rels and pre_rel.endswith(
            (".py", ".js", ".mjs", ".cjs", ".json")
        ):
            out = self._applyStructuredSlugRewrites(pre_rel, out)

        if "hays75" in self.project_map:
            out = self._re_rfq_tag.sub(rf"\g<1>{self.project_map['hays75']}\3", out)
        if self._re_symbols is not None:
            out = self._re_symbols.sub(lambda m: self.symbol_map[m.group(1)], out)
        if self._re_scripts is not None:
            out = self._re_scripts.sub(lambda m: self.script_name_map[m.group(1)], out)
        for old_lit, new_lit in self.exact_replacements:
            if old_lit in out:
                out = out.replace(old_lit, new_lit)
        for pat, rep in self.regex_replacements:
            out = pat.sub(rep, out)
        for old_s, new_s in self.post_scoped_replacements.get(post_rel, ()):
            out = out.replace(old_s, new_s)
        if out != text and self._isWidthCheckedDoc(post_rel):
            out = self._reflowOverlongMdLines(text, out)
        return out

    def _iterCandidateFiles(self) -> List[str]:
        """Collect sorted eligible workspace-relative files for text planning."""
        found: List[str] = []
        for top_item in sorted(self.projects_root.iterdir(), key=lambda p: p.name):
            if top_item.is_symlink():
                continue
            if top_item.is_file():
                if self.shouldTransformFile(top_item.name):
                    found.append(top_item.name)
                continue
            if not top_item.is_dir() or top_item.name.startswith((".", "_")):
                continue
            if top_item.name in self.PRUNE_DIRS:
                continue
            for dirpath, dirnames, filenames in os.walk(top_item, followlinks=False):
                cur = Path(dirpath)
                dirnames[:] = [
                    d
                    for d in sorted(dirnames)
                    if d not in (self.PRUNE_DIRS - {"bin"})
                    and not (cur / d).is_symlink()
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
        """Build complete in-memory Stage-6 move, delete, and rewrite plan."""
        moves = self.planMoves()
        deletes = sorted(
            rel for rel in self.file_deletes if (self.projects_root / rel).is_file()
        )
        rewrites: Dict[str, Dict[str, str]] = {}
        scanned = 0
        for pre_rel in self._iterCandidateFiles():
            scanned += 1
            raw = (self.projects_root / pre_rel).read_text(encoding="utf-8")
            post_rel = self.mapPostMovePath(pre_rel)
            updated = self.transformText(pre_rel, post_rel, raw)
            if updated != raw:
                rewrites[pre_rel] = {
                    "post_rel": post_rel,
                    "pre_sha256": self._sha256(raw),
                    "post_sha256": self._sha256(updated),
                    "new_text": updated,
                }
        return {
            "moves": moves,
            "deletes": deletes,
            "file_rewrites": rewrites,
            "scanned_files": scanned,
        }

    def validatePlan(
        self, plan: Mapping[str, Any], check_node: bool = True
    ) -> Dict[str, Any]:
        """Validate virtual post-move collisions, Python AST, JSON, and JS."""
        errors: List[str] = []
        seen_post: Dict[str, str] = {}
        rewrites: Mapping[str, Mapping[str, str]] = plan.get("file_rewrites") or {}
        node_bin = shutil.which("node") if check_node else None
        js_buffers: List[Tuple[str, str]] = []

        for pre_rel, entry in sorted(rewrites.items()):
            post_rel = str(entry["post_rel"])
            if post_rel in seen_post:
                errors.append(
                    f"Post-move collision on {post_rel}: "
                    f"{seen_post[post_rel]} vs {pre_rel}"
                )
            seen_post[post_rel] = pre_rel
            body = str(entry["new_text"])
            if post_rel.endswith(".py"):
                try:
                    ast.parse(body, filename=post_rel)
                except SyntaxError as exc:
                    errors.append(f"Python syntax error in {post_rel}: {exc}")
            elif post_rel.endswith(".json"):
                try:
                    json.loads(body)
                except ValueError as exc:
                    errors.append(f"JSON syntax error in {post_rel}: {exc}")
            elif post_rel.endswith((".js", ".mjs", ".cjs")) and node_bin:
                js_buffers.append((post_rel, body))

        if js_buffers and node_bin:
            errors.extend(
                NamespaceCodemod._validateJsBuffers(node_bin, js_buffers)
            )
        return {
            "ok": len(errors) == 0,
            "checked_moves": len(plan.get("moves") or ()),
            "checked_rewrites": len(rewrites),
            "checked_js": len(js_buffers),
            "errors": errors,
        }
