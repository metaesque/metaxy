#!/usr/bin/env python3
"""Zero-CWD static verifier for prompt DRY hygiene, shingles, and conflicts."""

import argparse
import ast
import json
import os
from pathlib import Path
import re
import sys
from typing import Any, Dict, List, Mapping, Optional, Sequence, Set, Tuple

_COMMON_LIB = Path(__file__).resolve().parents[3]
if _COMMON_LIB.is_dir() and str(_COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(_COMMON_LIB))

from mxy.core import workspace  # BaseWorkspacePaths, PromptLoader  # noqa: E402
BaseWorkspacePaths, PromptLoader = workspace.BaseWorkspacePaths, workspace.PromptLoader


class PromptDryVerifier:
    """Audits hardcoded prompts, snippet bounds, shingles, and cap conflicts."""

    SNIPPET_MIN_BYTES = 150
    SNIPPET_MAX_BYTES = 600
    WRAPPER_MAX_BYTES = 100
    SHINGLE_LINES = 3
    SHINGLE_MIN_LINE_CHARS = 32
    RETIRED_SNIPPETS = frozenset(
        { "metaclaw_tooling_invariants", "telemetry_and_effort_gate",
        "sprint_schema_and_test_rigor", }
    )
    SCAN_SUBDIRS = ("bin", "lib", "ext")
    MOM_RE = re.compile(
        r"\b(?:MOM|MoM)\b|\bmixture[- ]of[- ]models\b", re.IGNORECASE
    )
    MOM_EXACT_RE = re.compile(r"\b(?:MOM|MoM)\b")
    MIX_MODELS_RE = re.compile(r"\bmixture[- ]of[- ]models\b", re.IGNORECASE)
    HTML_OR_SBPL_RE = re.compile(
        r"\x3c(?:div|span|style|table|tr|td|th|button|input|section|header"
        r"|html|body|svg|form|label|select|option)\b"
        r"|\(version\s+1\)|\(allow\s+file-|\(deny\s+default\)",
        re.IGNORECASE,
    )
    GEAR_HEAD_RE = re.compile(
        r"^\s*\[(?:XHIGH|HIGH|MED|LOW)\]\s*\n", re.MULTILINE
    )
    ROLE_HEAD_RE = re.compile(
        r"(?:^|\n)\s*(?:You are (?:an?|the)\b|Act as (?:an?|the)\b"
        r"|Follow Master Prompts?\b|Synthesize 5-file\b"
        r"|Pass-1 Oversized Source Part\b"
        r"|### (?:AUTO-SPRINT|SPRINT AUTOMATED|IMMEDIATE TASK)\b)",
    )
    PROMPT_SIGNAL_RE = re.compile(
        r"(?:Emit|Output|Return|Write)\s+\[(?:FILE|PATCH|APPEND|SPRINT"
        r"|PROBE|READ|ATTACH|RFQ)\b"
        r"|zero inline backticks|0 inline backticks|0 backticks,\s*0 em-dashes"
        r"|\[RECORDS_JSONL\]|Sprint Velocity Scorecard",
        re.IGNORECASE,
    )
    JS_TEMPLATE_RE = re.compile(r"\x60((?:\\.|[^\x60\\])*)\x60", re.DOTALL)
    JS_CONCAT_STR_RE = re.compile(
        r"(?:(?:\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*')\s*\+\s*){2,}"
        r"(?:\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*')"
    )
    MODE_B_TAG_ONLY_RE = re.compile(r"^\[/?[A-Z][A-Z0-9_]*(?::[^\]]+)?\]$")
    TIER1_NOMENCLATURE_RE = re.compile(
        r"\bpaige\s+fletcher\b|\bmiddle\s+name\s+martin\b", re.IGNORECASE
    )
    CAP_PATTERNS: Tuple[Tuple[str, re.Pattern[str]], ...] = (
        (
            "xhigh_ceiling_kb",
            re.compile(
                r"<=\s*(\d+-\d+)\s*KB\s+(?:in\s+)?\[?XHIGH\]?", re.IGNORECASE
            ),
        ),
        (
            "high_ceiling_kb",
            re.compile(
                r"<=\s*(\d+-\d+)\s*KB\s+(?:in\s+)?\[?HIGH\]?", re.IGNORECASE
            ),
        ),
        (
            "med_ceiling_kb",
            re.compile(
                r"<=\s*(\d+-\d+)\s*KB\s+(?:in\s+)?\[?MED\]?", re.IGNORECASE
            ),
        ),
        (
            "probe_max_steps",
            re.compile(
                r"(?:up to|<=\s*)(\d+)\s+pipe-free\s+allowlisted\s+cmd:",
                re.IGNORECASE,
            ),
        ),
        (
            "read_max_slices",
            re.compile(r"Requests\s+1\.\.(\d+)\s+safe\s+paths", re.IGNORECASE),
        ),
        (
            "root_agents_max_kb",
            re.compile(
                r"Root\s+AGENTS\.md\s*\(<=\s*(\d+)\s*KB", re.IGNORECASE
            ),
        ),
        (
            "thinking_outline_lines",
            re.compile(
                r"internal\s+reasoning\s+(?:strictly\s+)?<=\s*(\d+)\s+terse",
                re.IGNORECASE,
            ),
        ),
    )

    def __init__(self, projects_root: Optional[str | Path] = None) -> None:
        """Anchor verifier to PROJECTS_ROOT without Path.cwd()."""
        self.paths = BaseWorkspacePaths(
            anchor_file=__file__, projects_root=projects_root
        )
        self.projects_root: Path = self.paths.projects_root
        self.prompts_dir: Path = self.projects_root / "config" / "prompts"
        self.snippets_dir: Path = self.prompts_dir / "snippets"
        self.profiles_dir: Path = self.prompts_dir / "profiles"
        self.loader = PromptLoader(
            projects_root=self.projects_root, prompts_dir=self.prompts_dir
        )

    def discoverProjects(self) -> List[str]:
        """Return sorted formal sibling project names under projects_root."""
        return BaseWorkspacePaths.discoverFormalProjects(self.projects_root)

    def _hasPendingManualPrune(self) -> bool:
        """Return True while an active sprint queues sync_prompts --prune."""
        cand_files: List[Path] = []
        active_p = self.projects_root / "tasks" / "data" / "active_sprint.json"
        if active_p.is_file():
            cand_files.append(active_p)
        sprints_dir = self.projects_root / "tasks" / "data" / "sprints"
        if sprints_dir.is_dir():
            cand_files.extend(sorted(sprints_dir.glob("*.json")))
        inactive = {"COMPLETED", "ABORTED", "CANCELLED"}
        for path in cand_files:
            try:
                doc = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            if not isinstance(doc, dict):
                continue
            records: List[Mapping[str, Any]] = [doc]
            for val in doc.values():
                if isinstance(val, dict):
                    records.extend(
                        r for r in val.values() if isinstance(r, dict)
                    )
            for rec in records:
                if str(rec.get("status") or "").upper() in inactive:
                    continue
                actions = list(rec.get("manual_actions") or ())
                if isinstance(rec.get("manifest"), Mapping):
                    actions.extend(rec["manifest"].get("manual_actions") or ())
                for act in actions:
                    cmd = str((act or {}).get("command") or "")
                    if "sync_prompts.py" in cmd and "--prune" in cmd:
                        return True
        return False

    def _iterPromptMarkdownFiles(
        self, include_retired: bool = False
    ) -> List[Tuple[str, Path, str]]:
        """Return sorted (rel_path, abs_path, raw_text) under config/prompts."""
        entries: List[Tuple[str, Path, str]] = []
        for folder in (self.prompts_dir, self.profiles_dir, self.snippets_dir):
            if not folder.is_dir():
                continue
            for cand in sorted(folder.iterdir(), key=lambda p: p.name):
                if PromptLoader.isIgnoredPromptFile(cand.name):
                    continue
                if cand.is_symlink() or not cand.is_file() or cand.suffix.lower() != ".md":
                    continue
                if (
                    not include_retired
                    and folder == self.snippets_dir
                    and cand.stem in self.RETIRED_SNIPPETS
                ):
                    continue
                rel = cand.resolve().relative_to(self.projects_root).as_posix()
                txt = cand.read_text(encoding="utf-8", errors="replace").replace(
                    "\r\n", "\n"
                )
                entries.append((rel, cand, txt))
        return entries

    @classmethod
    def _isHardcodedPromptText(cls, text: str) -> bool:
        """Return True when a multi-line literal matches LLM prompt structure."""
        norm = text.replace("\r\n", "\n").strip()
        nl_count = norm.count("\n")
        if nl_count < 2 or len(norm) < 100 or cls.HTML_OR_SBPL_RE.search(norm):
            return False
        if norm.startswith(("# METACLAW", "=== ", "[OK]", "[FAIL]", "[WARN]")):
            return False
        if cls.ROLE_HEAD_RE.search(norm):
            return True
        signals = len(
            set(m.group(0).lower() for m in cls.PROMPT_SIGNAL_RE.finditer(norm))
        )
        if cls.GEAR_HEAD_RE.search(norm) and (
            signals >= 1 or re.search(r"\n(?:\d+\.|[-*]|###)\s+\S", norm)
        ):
            return True
        return nl_count >= 3 and len(norm) >= 180 and signals >= 2

    @staticmethod
    def _collectDocstringNodeIds(tree: ast.AST) -> Set[int]:
        """Collect id() of AST Expr value nodes serving as Python docstrings."""
        doc_ids: Set[int] = set()
        for node in ast.walk(tree):
            if isinstance(
                node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)
            ):
                if (
                    node.body
                    and isinstance(node.body[0], ast.Expr)
                    and isinstance(node.body[0].value, ast.Constant)
                    and isinstance(node.body[0].value.value, str)
                ):
                    doc_ids.add(id(node.body[0].value))
        return doc_ids

    def _scanPythonFile(self, rel_path: str, src: str) -> List[Dict[str, Any]]:
        """Inspect one Python file AST for multi-line hardcoded prompt literals."""
        try:
            tree = ast.parse(src)
        except SyntaxError:
            return []
        doc_ids = self._collectDocstringNodeIds(tree)
        joined_children: Set[int] = set()
        violations: List[Dict[str, Any]] = []
        for node in ast.walk(tree):
            if isinstance(node, ast.JoinedStr):
                for val in node.values:
                    joined_children.add(id(val))
        for node in ast.walk(tree):
            if id(node) in doc_ids or id(node) in joined_children:
                continue
            cand_txt: Optional[str] = None
            if isinstance(node, ast.Constant) and isinstance(node.value, str):
                cand_txt = node.value
            elif isinstance(node, ast.JoinedStr):
                parts = [
                    v.value if isinstance(v, ast.Constant) and isinstance(v.value, str) else "{VAR}"
                    for v in node.values
                ]
                cand_txt = "".join(parts)
            if cand_txt and self._isHardcodedPromptText(cand_txt):
                ln = getattr(node, "lineno", 1)
                violations.append(
                    {
                        "code": "HARDCODED_PROMPT_LITERAL",
                        "rel_path": rel_path,
                        "line": ln,
                        "message": f"{rel_path}:{ln} contains multi-line hardcoded prompt literal.",
                    }
                )
        return violations

    @staticmethod
    def _stripJsComments(src: str) -> str:
        """Blank JS comments while preserving physical newline offsets."""
        pattern = re.compile(
            r"(\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*'|\x60(?:\\.|[^\x60\\])*\x60)"
            r"|(/\*[\s\S]*?\*/|//[^\n]*)"
        )
        return pattern.sub(
            lambda m: m.group(1) if m.group(1) is not None else re.sub(r"[^\n]", " ", m.group(2)),
            src,
        )

    def _scanJsFile(self, rel_path: str, src: str) -> List[Dict[str, Any]]:
        """Inspect one JS module for multi-line hardcoded prompt literals."""
        cleaned = self._stripJsComments(src)
        violations: List[Dict[str, Any]] = []
        for match in self.JS_TEMPLATE_RE.finditer(cleaned):
            body = match.group(1).replace("\\n", "\n")
            if self._isHardcodedPromptText(body):
                ln = cleaned.count("\n", 0, match.start()) + 1
                violations.append(
                    {
                        "code": "HARDCODED_PROMPT_LITERAL",
                        "rel_path": rel_path,
                        "line": ln,
                        "message": f"{rel_path}:{ln} contains multi-line JS template prompt literal.",
                    }
                )
        for match in self.JS_CONCAT_STR_RE.finditer(cleaned):
            raw_expr = match.group(0)
            unquoted = re.sub(r"['\"]\s*\+\s*['\"]", "", raw_expr).replace("\\n", "\n")
            if self._isHardcodedPromptText(unquoted):
                ln = cleaned.count("\n", 0, match.start()) + 1
                violations.append(
                    {
                        "code": "HARDCODED_PROMPT_LITERAL",
                        "rel_path": rel_path,
                        "line": ln,
                        "message": f"{rel_path}:{ln} contains multi-line concatenated JS prompt.",
                    }
                )
        return violations

    def scanCodePrompts(
        self, project_names: Optional[Sequence[str]] = None
    ) -> List[Dict[str, Any]]:
        """Scan Python and JS source files across formal projects for prompts."""
        projs = (
            [str(p).strip() for p in project_names if str(p).strip()]
            if project_names is not None
            else self.discoverProjects()
        )
        skip_dirs = {"__pycache__", "node_modules", ".venv", "venv", ".git"}
        self_abs = Path(__file__).resolve()
        violations: List[Dict[str, Any]] = []
        for proj in projs:
            for sub in self.SCAN_SUBDIRS:
                sub_dir = self.projects_root / proj / sub
                if not sub_dir.is_dir():
                    continue
                for cur_root, dirs, files in os.walk(sub_dir):
                    cur_p = Path(cur_root)
                    dirs[:] = sorted(
                        d
                        for d in dirs
                        if d not in skip_dirs
                        and not (
                            proj != "core"
                            and d == "core"
                            and cur_p.name == "mxy"
                        )
                    )
                    for fname in sorted(files):
                        ext = Path(fname).suffix.lower()
                        if ext not in (".py", ".js", ".mjs", ".cjs"):
                            continue
                        raw_p = cur_p / fname
                        if raw_p.is_symlink() or raw_p.resolve() == self_abs:
                            continue
                        rel = (
                            raw_p.resolve()
                            .relative_to(self.projects_root)
                            .as_posix()
                        )
                        src = raw_p.read_text(
                            encoding="utf-8", errors="replace"
                        )
                        if ext == ".py":
                            violations.extend(self._scanPythonFile(rel, src))
                        else:
                            violations.extend(self._scanJsFile(rel, src))
        return violations

    def checkSnippetBounds(self) -> List[Dict[str, Any]]:
        """Enforce 150-600 B snippet bounds (<=100 B root/macro wrapper exempt)."""
        if not self.snippets_dir.is_dir():
            return []
        pending_prune = self._hasPendingManualPrune()
        referenced = {
            PromptLoader.normalizeStem(m.group(1))
            for _, _, txt in self._iterPromptMarkdownFiles(include_retired=False)
            for m in PromptLoader.SNIPPET_MACRO_RE.finditer(txt)
        }
        violations: List[Dict[str, Any]] = []
        for cand in sorted(self.snippets_dir.iterdir(), key=lambda p: p.name):
            if (
                PromptLoader.isIgnoredPromptFile(cand.name)
                or cand.is_symlink()
                or not cand.is_file()
                or cand.suffix.lower() != ".md"
            ):
                continue
            rel = cand.resolve().relative_to(self.projects_root).as_posix()
            if cand.stem in self.RETIRED_SNIPPETS:
                if cand.stem not in referenced and not pending_prune:
                    violations.append(
                        {
                            "code": "RETIRED_SNIPPET_PRESENT",
                            "rel_path": rel,
                            "line": 1,
                            "message": (
                                f"{rel} is retired and unreferenced; prune via "
                                "sync_prompts.py."
                            ),
                        }
                    )
                continue
            raw = cand.read_text(encoding="utf-8", errors="replace")
            raw_b = len(raw.encode("utf-8"))
            strip_b = len(raw.strip().encode("utf-8"))
            is_wrap = strip_b <= self.WRAPPER_MAX_BYTES and (
                "{{SNIPPET:" in raw or "AGENTS.md" in raw
            )
            if strip_b > self.SNIPPET_MAX_BYTES or (
                raw_b < self.SNIPPET_MIN_BYTES and not is_wrap
            ):
                violations.append(
                    {
                        "code": "SNIPPET_BYTE_BOUNDS_EXCEEDED",
                        "rel_path": rel,
                        "line": 1,
                        "message": (
                            f"{rel} is {strip_b}B stripped / {raw_b}B raw "
                            f"(expected {self.SNIPPET_MIN_BYTES}-"
                            f"{self.SNIPPET_MAX_BYTES}B or "
                            f"<={self.WRAPPER_MAX_BYTES}B wrapper)."
                        ),
                    }
                )
        return violations

    def checkPromptTypography(self) -> List[Dict[str, Any]]:
        """Enforce 0 inline backticks, 0 em-dashes, and 0 MOM refs in prompts."""
        violations: List[Dict[str, Any]] = []
        for rel, _, txt in self._iterPromptMarkdownFiles(include_retired=False):
            for idx, line in enumerate(txt.splitlines(), 1):
                if "\x60" in line:
                    violations.append(
                        {
                            "code": "INLINE_BACKTICK_FORBIDDEN",
                            "rel_path": rel,
                            "line": idx,
                            "message": f"{rel}:{idx} contains forbidden backtick.",
                        }
                    )
                if "\u2014" in line:
                    violations.append(
                        {
                            "code": "EM_DASH_FORBIDDEN",
                            "rel_path": rel,
                            "line": idx,
                            "message": f"{rel}:{idx} contains forbidden em-dash.",
                        }
                    )
                if self.MOM_EXACT_RE.search(line) or self.MIX_MODELS_RE.search(line):
                    violations.append(
                        {
                            "code": "FORBIDDEN_MOM_REFERENCE",
                            "rel_path": rel,
                            "line": idx,
                            "message": f"{rel}:{idx} contains retired MOM reference.",
                        }
                    )
        return violations

    @classmethod
    def _extractShingleRuns(cls, text: str) -> List[List[Tuple[int, str]]]:
        """Split Markdown text into contiguous runs of >=32-char prose lines."""
        runs: List[List[Tuple[int, str]]] = []
        cur: List[Tuple[int, str]] = []
        for idx, raw_ln in enumerate(text.splitlines(), 1):
            st = raw_ln.strip()
            is_break = (
                not st
                or st.startswith(("#", "<!--"))
                or st == "---"
                or "{{SNIPPET:" in st
                or "{{FIVE_TICKS}}" in st
                or cls.MODE_B_TAG_ONLY_RE.match(st) is not None
                or len(st) < cls.SHINGLE_MIN_LINE_CHARS
            )
            if is_break:
                if len(cur) >= cls.SHINGLE_LINES:
                    runs.append(cur)
                cur = []
                continue
            norm = " ".join(st.lower().split())
            cur.append((idx, norm))
        if len(cur) >= cls.SHINGLE_LINES:
            runs.append(cur)
        return runs

    def checkShingleDedup(self) -> List[Dict[str, Any]]:
        """Detect >=3-line duplicated prose shingles across config/prompts."""
        seen: Dict[Tuple[str, str, str], Tuple[str, int]] = {}
        violations: List[Dict[str, Any]] = []
        reported: Set[Tuple[str, str]] = set()
        for rel, _, txt in self._iterPromptMarkdownFiles(include_retired=False):
            for run in self._extractShingleRuns(txt):
                for idx in range(len(run) - self.SHINGLE_LINES + 1):
                    win = run[idx : idx + self.SHINGLE_LINES]
                    key = (win[0][1], win[1][1], win[2][1])
                    ln = win[0][0]
                    if key not in seen:
                        seen[key] = (rel, ln)
                        continue
                    prev_rel, prev_ln = seen[key]
                    if prev_rel == rel and abs(ln - prev_ln) < self.SHINGLE_LINES:
                        continue
                    pair = (prev_rel, rel)
                    if pair in reported:
                        continue
                    reported.add(pair)
                    violations.append(
                        {
                            "code": "DUPLICATE_PROMPT_SHINGLE",
                            "rel_path": rel,
                            "line": ln,
                            "message": (
                                f"{rel}:{ln} duplicates >=3-line prose shingle "
                                f"from {prev_rel}:{prev_ln}."
                            ),
                        }
                    )
        return violations

    def checkTier1Restatements(self) -> List[Dict[str, Any]]:
        """Flag Tier-1 root AGENTS.md restatements inside config/prompts."""
        root_p = self.projects_root / "AGENTS.md"
        if not root_p.is_file():
            return []
        root_txt = root_p.read_text(encoding="utf-8", errors="replace").replace(
            "\r\n", "\n"
        )
        root_shingles: Dict[Tuple[str, str, str], int] = {}
        for run in self._extractShingleRuns(root_txt):
            for idx in range(len(run) - self.SHINGLE_LINES + 1):
                win = run[idx : idx + self.SHINGLE_LINES]
                root_shingles.setdefault((win[0][1], win[1][1], win[2][1]), win[0][0])

        violations: List[Dict[str, Any]] = []
        for rel, _, txt in self._iterPromptMarkdownFiles(include_retired=False):
            if rel.endswith("/gemini_saved_info_anti_gag_override.md"):
                continue
            hit_shingle = False
            for run in self._extractShingleRuns(txt):
                for idx in range(len(run) - self.SHINGLE_LINES + 1):
                    win = run[idx : idx + self.SHINGLE_LINES]
                    key = (win[0][1], win[1][1], win[2][1])
                    if key in root_shingles:
                        violations.append(
                            {
                                "code": "TIER1_AGENTS_RESTATEMENT",
                                "rel_path": rel,
                                "line": win[0][0],
                                "message": (
                                    f"{rel}:{win[0][0]} restates >=3-line Tier-1 "
                                    f"AGENTS.md:{root_shingles[key]} directive."
                                ),
                            }
                        )
                        hit_shingle = True
                        break
                if hit_shingle:
                    break
            m_nom = self.TIER1_NOMENCLATURE_RE.search(txt)
            if m_nom:
                ln = txt.count("\n", 0, m_nom.start()) + 1
                violations.append(
                    {
                        "code": "TIER1_AGENTS_RESTATEMENT",
                        "rel_path": rel,
                        "line": ln,
                        "message": (
                            f"{rel}:{ln} restates Tier-1 AGENTS.md nomenclature rule."
                        ),
                    }
                )
        return violations

    @classmethod
    def _extractNumericCaps(cls, text: str) -> Dict[str, str]:
        """Extract canonical numeric cap values from a governance/prompt doc."""
        flat = " ".join(text.split())
        caps: Dict[str, str] = {}
        for key, pat in cls.CAP_PATTERNS:
            m = pat.search(flat)
            if m:
                caps[key] = m.group(1).strip()
        return caps

    def _checkCorpusEpochConflicts(
        self, expanded_docs: Sequence[Tuple[str, str]]
    ) -> List[Dict[str, Any]]:
        """Check Layer-A/Layer-B epoch bindings and co-attached epoch literals."""
        neg_re = re.compile(
            r"\b(?:never|not|zero|without|forbid|forbidden|omit)\b", re.I
        )
        violations: List[Dict[str, Any]] = []
        la_epochs: Dict[str, str] = {}
        lb_epochs: Dict[str, str] = {}
        for rel, txt in expanded_docs:
            for idx, line in enumerate(txt.splitlines(), 1):
                low = line.lower()
                if neg_re.search(low):
                    continue
                if "summary.md" in low and "layer_a_epoch:" in low and "analysis.md" not in low:
                    violations.append({
                        "code": "COATTACHED_EPOCH_CONFLICT", "rel_path": rel, "line": idx,
                        "message": f"{rel}:{idx} binds summary.md to layer_a_epoch.",
                    })
                if (
                    "analysis.md" in low
                    and "layer_b_epoch:" in low
                    and "summary.md" not in low
                    and "details.md" not in low
                ):
                    violations.append({
                        "code": "COATTACHED_EPOCH_CONFLICT", "rel_path": rel, "line": idx,
                        "message": f"{rel}:{idx} binds analysis.md to layer_b_epoch.",
                    })
                m_la = re.search(r"\blayer_a_epoch:\s*(\d+)\b", low)
                if m_la and rel not in la_epochs:
                    la_epochs[rel] = m_la.group(1)
                m_lb = re.search(r"\blayer_b_epoch:\s*(\d+)\b", low)
                if m_lb and rel not in lb_epochs:
                    lb_epochs[rel] = m_lb.group(1)
        for label, ep_map in (("layer_a_epoch", la_epochs), ("layer_b_epoch", lb_epochs)):
            if len(set(ep_map.values())) > 1:
                items = sorted(ep_map.items())
                base_rel, base_v = items[0]
                for other_rel, other_v in items[1:]:
                    if other_v != base_v:
                        violations.append({
                            "code": "COATTACHED_EPOCH_CONFLICT", "rel_path": other_rel, "line": 1,
                            "message": f"{other_rel} sets {label}={other_v} vs {base_rel} ({base_v}).",
                        })
        return violations

    def checkCoattachmentConflicts(self) -> List[Dict[str, Any]]:
        """Detect numeric cap and Layer-A/B epoch conflicts across co-attachments."""
        violations: List[Dict[str, Any]] = []
        raw_snips = self.loader.loadSnippets()
        docs: List[Tuple[str, str]] = []
        root_p = self.projects_root / "AGENTS.md"
        if root_p.is_file():
            docs.append(("AGENTS.md", root_p.read_text(encoding="utf-8", errors="replace")))
        for rel, _, txt in self._iterPromptMarkdownFiles(include_retired=False):
            expanded = self.loader.expandSnippets(txt, snippets=raw_snips, strict=False)
            docs.append((rel, expanded))

        baseline_caps: Dict[str, Tuple[str, str]] = {}
        for rel, expanded in docs:
            caps = self._extractNumericCaps(expanded)
            for cap_key, val in caps.items():
                if cap_key not in baseline_caps:
                    baseline_caps[cap_key] = (rel, val)
                elif baseline_caps[cap_key][1] != val:
                    src_rel, src_val = baseline_caps[cap_key]
                    violations.append(
                        {
                            "code": "COATTACHED_NUMERIC_CONFLICT",
                            "rel_path": rel,
                            "line": 1,
                            "message": (
                                f"{rel} cap {cap_key}={val!r} conflicts with "
                                f"co-attached {src_rel} ({src_val!r})."
                            ),
                        }
                    )
        violations.extend(self._checkCorpusEpochConflicts(docs))
        return violations

    def verifyWorkspace(
        self, project_names: Optional[Sequence[str]] = None
    ) -> Dict[str, Any]:
        """Run all 6 prompt DRY, shingle, Tier-1, and conflict checks."""
        violations: List[Dict[str, Any]] = []
        violations.extend(self.scanCodePrompts(project_names=project_names))
        violations.extend(self.checkSnippetBounds())
        violations.extend(self.checkPromptTypography())
        violations.extend(self.checkShingleDedup())
        violations.extend(self.checkTier1Restatements())
        violations.extend(self.checkCoattachmentConflicts())
        return {
            "ok": len(violations) == 0,
            "violation_count": len(violations),
            "violations": violations,
        }

    @classmethod
    def formatReport(cls, result: Mapping[str, Any]) -> str:
        """Render an <=80-col CI/human report without inline backticks."""
        if result.get("ok"):
            return "[OK] PromptDryVerifier passed (0 hardcoded prompts, 0 DRY conflicts)."
        items = list(result.get("violations") or ())
        lines = [f"[FAIL] PromptDryVerifier found {len(items)} violation(s):"]
        for v in items:
            lines.append(f"- [{v['code']}] {v['rel_path']}:{v.get('line', 1)} - {v['message']}")
        return "\n".join(lines)

    @staticmethod
    def buildParser() -> argparse.ArgumentParser:
        """Build zero-CWD CLI parser for PromptDryVerifier."""
        ap = argparse.ArgumentParser(
            description="Verify workspace prompt DRY hygiene and cap parity."
        )
        ap.add_argument(
            "--projects-root",
            default=None,
            help="Explicit PROJECTS_ROOT directory (defaults to file anchor).",
        )
        ap.add_argument(
            "projects",
            nargs="*",
            default=None,
            help="Optional project slugs for hardcoded-prompt source scan.",
        )
        return ap

    @classmethod
    def runCli(cls, argv: Optional[Sequence[str]] = None) -> int:
        """Execute PromptDryVerifier CLI and return POSIX exit code."""
        args = cls.buildParser().parse_args(argv)
        verifier = cls(projects_root=args.projects_root)
        scope = args.projects if args.projects else None
        result = verifier.verifyWorkspace(project_names=scope)
        report = cls.formatReport(result)
        print(report, file=sys.stdout if result["ok"] else sys.stderr)
        return 0 if result["ok"] else 1

    @classmethod
    def main(cls, argv: Optional[Sequence[str]] = None) -> int:
        """Backward-compatible CLI entrypoint alias on PromptDryVerifier."""
        return cls.runCli(argv)

    # Legacy snake_case compatibility aliases.
    discover_projects = discoverProjects
    scan_code_prompts = scanCodePrompts
    check_snippet_bounds = checkSnippetBounds
    check_prompt_typography = checkPromptTypography
    check_shingle_dedup = checkShingleDedup
    check_tier1_restatements = checkTier1Restatements
    check_coattachment_conflicts = checkCoattachmentConflicts
    verify_workspace = verifyWorkspace
    format_report = formatReport


def buildParser() -> argparse.ArgumentParser:
    """Delegate module-level parser builder to PromptDryVerifier.buildParser."""
    return PromptDryVerifier.buildParser()


build_parser = buildParser


def main(argv: Optional[Sequence[str]] = None) -> int:
    """Delegate module-level CLI execution to PromptDryVerifier.runCli."""
    return PromptDryVerifier.runCli(argv)


if __name__ == "__main__":
    raise SystemExit(main())
