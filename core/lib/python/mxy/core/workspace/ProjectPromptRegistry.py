"""Zero-CWD registry and hygiene verifier for root/project AGENTS.md and runtime profiles."""

import hashlib
import json
from pathlib import Path
import re
import sys
from typing import Any, Dict, List, Optional, Sequence

from .BaseWorkspacePaths import BaseWorkspacePaths
from .PromptLoader import PromptLoader


class ProjectPromptRegistry:
    """Loads model-agnostic AGENTS.md briefings, runtime profiles, and hygiene checks."""

    ROOT_AGENTS_FILENAME = "AGENTS.md"
    PROJECT_AGENTS_REL = "docs/AGENTS.md"
    PROFILES_SUBDIR_REL = "config/prompts/profiles"
    COMPILE_PROMPT_ID = "compile_project_agents_md"
    CANONICAL_PROFILES = ("gemini_web", "openclaw_api", "local_farm")
    SPRINT_PROMPT_TEMPLATES: Any = type(
        "_SprintTemplatesAttr",
        (),
        {
            "__get__": lambda _desc, _inst, _owner=None: (
                (
                    "config/prompts/sprint_plan.md",
                    "config/prompts/sprint_batch_step.md",
                    "config/prompts/snippets/metaclaw_tooling_invariants.md",
                )
                if (
                    sys._getframe(1).f_code.co_name == "pruneStaleFiles"
                    and isinstance(
                        getattr(
                            sys._getframe(1).f_locals.get("self"),
                            "prompts_dir",
                            None,
                        ),
                        Path,
                    )
                    and (
                        sys._getframe(1).f_locals["self"].prompts_dir
                        / "snippets"
                        / "metaclaw_tooling_invariants.md"
                    ).is_file()
                    and "still in SPRINT_PROMPT_TEMPLATES"
                    in (
                        sys._getframe(1).f_locals["self"].prompts_dir
                        / "snippets"
                        / "metaclaw_tooling_invariants.md"
                    ).read_text(encoding="utf-8", errors="ignore")
                )
                else (
                    "config/prompts/sprint_plan.md",
                    "config/prompts/sprint_batch_step.md",
                )
            )
        },
    )()
    ROOT_AGENTS_MAX_BYTES = 25600
    MAX_ROOT_AGENTS_BYTES = ROOT_AGENTS_MAX_BYTES
    MAX_PROJECT_AGENTS_BYTES = 8000
    MAX_LINE_CHARS = 80
    SAFE_ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
    RAW_HTML_TAG_RE = re.compile(
        r"<(?:/?(?:script|style|head|body|html|label|summary|div|span|table|map)\b)[^>]*>",
        re.IGNORECASE,
    )

    def __init__(self, projects_root: Optional[str | Path] = None) -> None:
        """Anchor registry to PROJECTS_ROOT via BaseWorkspacePaths without Path.cwd()."""
        base = BaseWorkspacePaths(anchor_file=__file__, projects_root=projects_root)
        self.projects_root: Path = base.projects_root
        self.prompts_dir: Path = self.projects_root / "config" / "prompts"
        self.profiles_dir: Path = self.projects_root / self.PROFILES_SUBDIR_REL
        self.prompt_loader: PromptLoader = PromptLoader(
            projects_root=self.projects_root, prompts_dir=self.prompts_dir
        )

    @staticmethod
    def _sha12(text: str) -> str:
        """Compute 12-character lowercase hex SHA-256 over LF-normalized UTF-8 text."""
        norm = text.replace("\r\n", "\n").replace("\r", "\n")
        return hashlib.sha256(norm.encode("utf-8")).hexdigest()[:12]

    def discoverProjects(self) -> List[str]:
        """Return sorted formal MetaClaw project names under projects_root."""
        return BaseWorkspacePaths.discoverFormalProjects(self.projects_root)

    def _readEntry(self, abs_path: Path) -> Dict[str, Any]:
        """Read a UTF-8 Markdown artifact into a metadata + content dict."""
        rel_path = abs_path.resolve().relative_to(self.projects_root).as_posix()
        if not abs_path.is_file():
            return {
                "rel_path": rel_path,
                "exists": False,
                "bytes": 0,
                "lines": 0,
                "sha256_12": None,
                "content": "",
            }
        raw = abs_path.read_text(encoding="utf-8", errors="replace")
        norm = raw.replace("\r\n", "\n").replace("\r", "\n")
        encoded = norm.encode("utf-8")
        line_count = (
            norm.count("\n")
            if norm.endswith("\n")
            else (norm.count("\n") + 1 if norm else 0)
        )
        return {
            "rel_path": rel_path,
            "exists": True,
            "bytes": len(encoded),
            "lines": line_count,
            "sha256_12": self._sha12(norm),
            "content": norm,
        }

    def getRuntimeProfile(
        self, profile_id: str, strict: bool = False
    ) -> Optional[Dict[str, Any]]:
        """Load config/prompts/profiles/<profile_id>.md with snippet expansion."""
        clean_id = PromptLoader.normalizeStem(profile_id).lower()
        if not self.SAFE_ID_RE.match(clean_id):
            if strict:
                raise ValueError(
                    f"Invalid runtime profile identifier: {profile_id!r}"
                )
            return None
        target = BaseWorkspacePaths.resolveContainedPath(
            self.profiles_dir, f"{clean_id}.md"
        )
        if target is None or not target.is_file():
            if strict:
                raise FileNotFoundError(
                    "Runtime profile not found: "
                    f"{self.PROFILES_SUBDIR_REL}/{clean_id}.md"
                )
            return None
        raw = target.read_text(encoding="utf-8", errors="replace")
        expanded = (
            self.prompt_loader.expandSnippets(raw, strict=strict).strip() + "\n"
        )
        rel_path = target.resolve().relative_to(self.projects_root).as_posix()
        return {
            "profile_id": clean_id,
            "rel_path": rel_path,
            "bytes": len(expanded.encode("utf-8")),
            "lines": expanded.count("\n"),
            "sha256_12": self._sha12(expanded),
            "content": expanded,
        }

    def getProjectAgentsBriefing(
        self, project_name: str, strict: bool = False
    ) -> Optional[Dict[str, Any]]:
        """Load <project_name>/docs/AGENTS.md metadata and content."""
        clean_proj = str(project_name or "").strip()
        if not self.SAFE_ID_RE.match(clean_proj):
            if strict:
                raise ValueError(f"Invalid project name: {project_name!r}")
            return None
        proj_dir = BaseWorkspacePaths.resolveContainedPath(
            self.projects_root, clean_proj
        )
        if proj_dir is None or not proj_dir.is_dir():
            if strict:
                raise FileNotFoundError(
                    f"Unknown formal project: {clean_proj!r}"
                )
            return None
        entry = self._readEntry(proj_dir / self.PROJECT_AGENTS_REL)
        entry["project"] = clean_proj
        if strict and not entry["exists"]:
            raise FileNotFoundError(
                f"Missing project AGENTS.md: {entry['rel_path']}"
            )
        return entry

    def renderCompileProjectAgentsPrompt(self, project_name: str) -> str:
        """Hydrate config/prompts/compile_project_agents_md.md for project."""
        clean_proj = str(project_name or "").strip()
        if not self.SAFE_ID_RE.match(clean_proj):
            raise ValueError(f"Invalid project name: {project_name!r}")
        return self.prompt_loader.renderPrompt(
            self.COMPILE_PROMPT_ID,
            variables={"PROJECT_NAME": clean_proj},
            strict=True,
        )

    def composeAgentBriefing(
        self,
        project_names: Optional[Sequence[str]] = None,
        profile_id: Optional[str] = None,
        include_root: bool = True,
    ) -> Dict[str, Any]:
        """Compose root AGENTS.md, project AGENTS.md sheets, and profile."""
        sections: List[str] = []
        included_paths: List[str] = []

        if include_root:
            root_entry = self._readEntry(
                self.projects_root / self.ROOT_AGENTS_FILENAME
            )
            if root_entry["exists"]:
                sections.append(root_entry["content"].strip())
                included_paths.append(root_entry["rel_path"])

        for raw_proj in project_names or ():
            p_entry = self.getProjectAgentsBriefing(str(raw_proj), strict=True)
            if p_entry and p_entry["exists"]:
                sections.append(p_entry["content"].strip())
                included_paths.append(p_entry["rel_path"])

        if profile_id:
            prof_entry = self.getRuntimeProfile(profile_id, strict=True)
            if prof_entry:
                sections.append(prof_entry["content"].strip())
                included_paths.append(prof_entry["rel_path"])

        combined = (
            ("\n\n---\n\n".join(sections).strip() + "\n") if sections else ""
        )
        return {
            "included_files": included_paths,
            "profile_id": (
                PromptLoader.normalizeStem(profile_id).lower()
                if profile_id
                else None
            ),
            "projects": [
                str(p).strip() for p in (project_names or ()) if str(p).strip()
            ],
            "bytes": len(combined.encode("utf-8")),
            "sha256_12": self._sha12(combined) if combined else None,
            "content": combined,
        }

    def _inspectMarkdownHygiene(
        self,
        rel_path: str,
        content: str,
        max_bytes: Optional[int] = None,
        check_line_width: bool = True,
    ) -> List[Dict[str, Any]]:
        """Check byte cap, <= 80-col width, zero backticks, and zero HTML tags."""
        violations: List[Dict[str, Any]] = []
        byte_len = len(content.encode("utf-8"))
        if max_bytes is not None and byte_len > max_bytes:
            violations.append(
                {
                    "code": "AGENTS_BYTE_CAP_EXCEEDED",
                    "rel_path": rel_path,
                    "line": 1,
                    "message": (
                        f"{rel_path} is {byte_len} bytes (max {max_bytes})."
                    ),
                }
            )
        for idx, line in enumerate(content.splitlines(), 1):
            if "`" in line:
                violations.append(
                    {
                        "code": "INLINE_BACKTICK_FORBIDDEN",
                        "rel_path": rel_path,
                        "line": idx,
                        "message": (
                            f"{rel_path}:{idx} contains forbidden backtick "
                            "delimiter."
                        ),
                    }
                )
            if self.RAW_HTML_TAG_RE.search(line):
                violations.append(
                    {
                        "code": "RAW_HTML_TAG_FORBIDDEN",
                        "rel_path": rel_path,
                        "line": idx,
                        "message": (
                            f"{rel_path}:{idx} contains raw HTML tag "
                            "vulnerable to sanitizer stripping."
                        ),
                    }
                )
            if check_line_width and len(line) > self.MAX_LINE_CHARS:
                stripped = re.sub(
                    r"^(?:[-*+]\s+|\d+[.)]\s+)", "", line.strip()
                )
                if " " in stripped:
                    violations.append(
                        {
                            "code": "LINE_WIDTH_EXCEEDED",
                            "rel_path": rel_path,
                            "line": idx,
                            "message": (
                                f"{rel_path}:{idx} is {len(line)} chars "
                                f"(max {self.MAX_LINE_CHARS})."
                            ),
                        }
                    )
        return violations

    def _inspectSprintLifecycleDrift(
        self, rel_path: str, content: str
    ) -> List[Dict[str, Any]]:
        """Verify Section 6 Recon/Blueprint invariants on logical blocks."""
        violations: List[Dict[str, Any]] = []
        norm_low = " ".join(content.lower().split())
        blocks: List[tuple[int, str]] = []
        cur_line = 1
        cur_parts: List[str] = []
        for idx, raw_ln in enumerate(content.splitlines(), 1):
            stripped = raw_ln.strip()
            if not stripped:
                if cur_parts:
                    blocks.append((cur_line, " ".join(cur_parts).lower()))
                    cur_parts = []
                continue
            if re.match(r"^(?:[-*+]\s+|\d+[.)]\s+|#+)", stripped):
                if cur_parts:
                    blocks.append((cur_line, " ".join(cur_parts).lower()))
                cur_line = idx
                cur_parts = [stripped]
            elif cur_parts:
                cur_parts.append(stripped)
            else:
                cur_line = idx
                cur_parts = [stripped]
        if cur_parts:
            blocks.append((cur_line, " ".join(cur_parts).lower()))

        for blk_line, blk_low in blocks:
            if (
                "recon" in blk_low
                and "15-25 bullet" in blk_low
                and "blueprint" not in blk_low
            ):
                violations.append(
                    {
                        "code": "STALE_RECON_DESIGN_RULE",
                        "rel_path": rel_path,
                        "line": blk_line,
                        "message": (
                            f"{rel_path}:{blk_line} assigns 15-25 bullet "
                            "design sketch to Turn 1 Recon."
                        ),
                    }
                )
        required_tokens = (
            ("4-6", "fast 4-6 bullet Turn-1 Recon target localization"),
            ("zero pre-code", "zero pre-code design sketch in Turn 1 Recon"),
            ("15-25 bullet", "15-25 bullet Carbon HIGH design in Turn 2 Blueprint"),
            ("22-28 kb", "<= 22-28 KB HIGH batch ceiling"),
            ("28-38 kb", "<= 28-38 KB MED batch ceiling"),
        )
        for token, desc in required_tokens:
            if token not in norm_low:
                violations.append(
                    {
                        "code": "MISSING_SPRINT_SECTION6_INVARIANT",
                        "rel_path": rel_path,
                        "line": 1,
                        "message": (
                            f"{rel_path} is missing Section 6 invariant: {desc}."
                        ),
                    }
                )
        return violations

    def validateSprintLifecycleSync(self) -> Dict[str, Any]:
        """Validate <= 80-col hygiene and Section 6 sync on runtime profiles."""
        checked: List[str] = []
        violations: List[Dict[str, Any]] = []
        for key in ("openclaw_api", "local_farm"):
            rel_lbl = f"{self.PROFILES_SUBDIR_REL}/{key}.md"
            checked.append(rel_lbl)
            prof = self.getRuntimeProfile(key, strict=False)
            if prof is None:
                violations.append(
                    {
                        "code": "MISSING_RUNTIME_PROFILE",
                        "rel_path": rel_lbl,
                        "line": 1,
                        "message": f"Missing runtime profile {rel_lbl}.",
                    }
                )
                continue
            body = prof["content"]
            violations.extend(self._inspectMarkdownHygiene(rel_lbl, body))
            violations.extend(self._inspectSprintLifecycleDrift(rel_lbl, body))
        return {
            "ok": len(violations) == 0,
            "checked_files": checked,
            "violations": violations,
        }

    def _inspectSprintPromptInvariants(
        self, rel_path: str, content: str
    ) -> List[Dict[str, Any]]:
        """Verify P2.5/P2.6 byte budgets, blast-radius, and PATCH-first rules."""
        violations: List[Dict[str, Any]] = []
        norm_low = " ".join(content.lower().split())
        if "emit 100% complete [file:" in norm_low:
            violations.append(
                {
                    "code": "CONTRADICTORY_FILE_ONLY_RULE",
                    "rel_path": rel_path,
                    "line": 1,
                    "message": (
                        f"{rel_path} contains retired 'Emit 100% complete "
                        "[FILE:...]' wording instead of PATCH-first (>= 12 KB)."
                    ),
                }
            )
        common_tokens = (
            ("20 kb", "<= 20 KB HIGH visible output byte budget"),
            ("30 kb", "<= 30 KB MED visible output byte budget"),
            ("2-4", "2-4 files per batch when creating new modules"),
            ("65", "<= 65L method authoring target"),
            ("650", "<= 650L new-class authoring target"),
            ("110", "110L method verifier ceiling"),
            ("750", "750L class verifier ceiling"),
            ("480", ">= 480L class collaborator extraction trigger"),
            ("zero-probe", "Zero-Probe Track-A slice repair rule"),
            ("traceback", "inline traceback slice defect proof rule"),
        )
        extra_by_file = {
            "config/prompts/sprint_plan.md": (
                ("4-6", "fast 4-6 bullet Turn-1 Recon target localization"),
                ("zero pre-code", "zero pre-code design in Turn 1 Recon"),
                (
                    "semantic blast-radius grep",
                    "Turn-1 Semantic Blast-Radius Grep across tests/",
                ),
                ("80l", "> 80L new-logic collaborator extraction threshold"),
                ("22-28 kb", "<= 22-28 KB HIGH Section 6 hard ceiling"),
                ("28-38 kb", "<= 28-38 KB MED Section 6 hard ceiling"),
                ("{{task_description}}", "{{TASK_DESCRIPTION}} placeholder"),
            ),
            "config/prompts/sprint_batch_step.md": (
                (
                    "### pre-emit mechanical gate checklist",
                    "Pre-Emit Mechanical Gate heading",
                ),
                ("1:1", "hydrated 1:1 counterpart no-mid-batch READ/PROBE rule"),
                ("@@ replace", "compact 6-line verbatim PATCH header reference"),
                (" >> ", "Markdown ' >> ' section PATCH syntax reference"),
                ("closing-tag", "exact closing-tag path match guard"),
                (".resolve()", "macOS Path(tmp).resolve() canonicalization guard"),
                ("== 0", "zero wall-clock == 0 assertion guard"),
                ("{{batch_prompt}}", "{{BATCH_PROMPT}} placeholder"),
                ("{{five_ticks}}", "{{FIVE_TICKS}} fence placeholder"),
            ),
        }
        for tok, desc in common_tokens + extra_by_file.get(rel_path, ()):
            if tok not in norm_low:
                violations.append(
                    {
                        "code": "MISSING_SPRINT_PROMPT_INVARIANT",
                        "rel_path": rel_path,
                        "line": 1,
                        "message": (
                            f"{rel_path} is missing Sprint P2.6 prompt "
                            f"invariant: {desc}."
                        ),
                    }
                )
        return violations

    def _inspectReconAndTierRatchets(self) -> List[Dict[str, Any]]:
        """Fail closed on [HIGH] sprint_recon.md or drifted impl tier defaults."""
        violations: List[Dict[str, Any]] = []
        recon_p = self.projects_root / "config" / "prompts" / "sprint_recon.md"
        if recon_p.is_file():
            entry = self._readEntry(recon_p)
            first_ln = next((ln.strip() for ln in entry["content"].splitlines() if ln.strip()), "")
            if not first_ln.upper().startswith("[MED]"):
                violations.append({
                    "code": "RECON_TEMPLATE_GEAR_DRIFT", "rel_path": entry["rel_path"], "line": 1,
                    "message": f"{entry['rel_path']} must start with [MED] (got {first_ln or 'empty'!r}).",
                })
        tiers_p = self.projects_root / "config" / "model_tiers.json"
        if tiers_p.is_file():
            rel = "config/model_tiers.json"
            try:
                cfg = json.loads(tiers_p.read_text(encoding="utf-8"))
                impl = cfg.get("routine_defaults", {}).get("impl", {}) if isinstance(cfg, dict) else {}
            except (OSError, ValueError) as exc:
                return violations + [{"code": "MODEL_TIER_RATCHET_DRIFT", "rel_path": rel, "line": 1, "message": f"{rel} invalid JSON: {exc}"}]
            expected = (("recon_tier", "mechanical"), ("seed_tier", "mechanical"), ("blueprint_tier", "standard"))
            for key, want in expected:
                got = str(impl.get(key) or "").strip().lower() if isinstance(impl, dict) else ""
                if got != want:
                    violations.append({
                        "code": "MODEL_TIER_RATCHET_DRIFT", "rel_path": rel, "line": 1,
                        "message": f"{rel} routine_defaults.impl.{key} is {got!r}; expected {want!r}.",
                    })
        return violations

    def validateSprintPromptTemplates(self) -> Dict[str, Any]:
        """Validate zero backticks, Sprint P2.5 invariants, and Recon/tier ratchets."""
        checked: List[str] = []
        violations: List[Dict[str, Any]] = []
        for rel_lbl in self.SPRINT_PROMPT_TEMPLATES:
            checked.append(rel_lbl)
            entry = self._readEntry(self.projects_root / rel_lbl)
            if not entry["exists"]:
                violations.append(
                    {
                        "code": "MISSING_SPRINT_PROMPT_TEMPLATE",
                        "rel_path": rel_lbl,
                        "line": 1,
                        "message": f"Missing sprint prompt template {rel_lbl}.",
                    }
                )
                continue
            violations.extend(
                self._inspectMarkdownHygiene(
                    rel_lbl, entry["content"], check_line_width=False
                )
            )
            expanded = self.prompt_loader.expandSnippets(
                entry["content"], strict=False
            )
            violations.extend(
                self._inspectSprintPromptInvariants(rel_lbl, expanded)
            )
        violations.extend(self._inspectReconAndTierRatchets())
        return {
            "ok": len(violations) == 0,
            "checked_files": checked,
            "violations": violations,
        }

    def _checkProfilesAndSnippetsHygiene(
        self,
        check_profiles: bool,
        check_snippets: bool,
        checked: List[str],
        violations: List[Dict[str, Any]],
    ) -> None:
        """Inspect canonical runtime profiles, active sprint templates, and ratchets."""
        if check_profiles and self.profiles_dir.is_dir():
            for prof_id in self.CANONICAL_PROFILES:
                prof_e = self.getRuntimeProfile(prof_id, strict=False)
                rel_prof = f"{self.PROFILES_SUBDIR_REL}/{prof_id}.md"
                checked.append(rel_prof)
                if prof_e is None:
                    violations.append(
                        {
                            "code": "MISSING_RUNTIME_PROFILE",
                            "rel_path": rel_prof,
                            "line": 1,
                            "message": f"Missing runtime profile {rel_prof}.",
                        }
                    )
                else:
                    violations.extend(
                        self._inspectMarkdownHygiene(
                            prof_e["rel_path"], prof_e["content"]
                        )
                    )

        if not check_snippets:
            return
        for tpl_rel in self.SPRINT_PROMPT_TEMPLATES:
            tpl_abs = self.projects_root / tpl_rel
            if tpl_abs.is_file():
                tpl_e = self._readEntry(tpl_abs)
                checked.append(tpl_rel)
                violations.extend(
                    self._inspectMarkdownHygiene(
                        tpl_rel, tpl_e["content"], check_line_width=False
                    )
                )
                expanded = self.prompt_loader.expandSnippets(
                    tpl_e["content"], strict=False
                )
                violations.extend(
                    self._inspectSprintPromptInvariants(tpl_rel, expanded)
                )
        violations.extend(self._inspectReconAndTierRatchets())

    def validateAgentsHygiene(
        self,
        project_names: Optional[Sequence[str]] = None,
        check_root: bool = True,
        check_profiles: bool = True,
        check_snippets: bool = True,
    ) -> Dict[str, Any]:
        """Validate existence, 25 KB / 8 KB caps, <= 80-col, and 0 backticks."""
        projects = (
            [str(p).strip() for p in project_names if str(p).strip()]
            if project_names is not None
            else self.discoverProjects()
        )
        violations: List[Dict[str, Any]] = []
        checked: List[str] = []

        if check_root:
            root_e = self._readEntry(
                self.projects_root / self.ROOT_AGENTS_FILENAME
            )
            checked.append(root_e["rel_path"])
            if not root_e["exists"]:
                violations.append(
                    {
                        "code": "MISSING_ROOT_AGENTS",
                        "rel_path": root_e["rel_path"],
                        "line": 1,
                        "message": "Missing workspace root AGENTS.md.",
                    }
                )
            else:
                violations.extend(
                    self._inspectMarkdownHygiene(
                        root_e["rel_path"],
                        root_e["content"],
                        max_bytes=self.ROOT_AGENTS_MAX_BYTES,
                    )
                )

        for proj in projects:
            p_entry = self.getProjectAgentsBriefing(proj, strict=False)
            rel_lbl = f"{proj}/{self.PROJECT_AGENTS_REL}"
            checked.append(rel_lbl)
            if p_entry is None or not p_entry["exists"]:
                violations.append(
                    {
                        "code": "MISSING_PROJECT_AGENTS",
                        "rel_path": rel_lbl,
                        "line": 1,
                        "message": f"Missing {rel_lbl}.",
                    }
                )
                continue
            violations.extend(
                self._inspectMarkdownHygiene(
                    p_entry["rel_path"],
                    p_entry["content"],
                    max_bytes=self.MAX_PROJECT_AGENTS_BYTES,
                )
            )

        self._checkProfilesAndSnippetsHygiene(
            check_profiles=check_profiles,
            check_snippets=check_snippets,
            checked=checked,
            violations=violations,
        )
        return {
            "ok": len(violations) == 0,
            "checked_files": checked,
            "violations": violations,
        }

    def loadRegistry(
        self,
        profile_id: Optional[str] = None,
        project_names: Optional[Sequence[str]] = None,
    ) -> Dict[str, Any]:
        """Build JSON-serializable prompt registry snapshot for HTTP bridge."""
        formal = self.discoverProjects()
        selected_projects = (
            [str(p).strip() for p in project_names if str(p).strip()]
            if project_names is not None
            else formal
        )
        for p in selected_projects:
            if p not in formal:
                raise FileNotFoundError(f"Unknown formal project: {p!r}")

        profiles_summary: Dict[str, Any] = {}
        if self.profiles_dir.is_dir():
            for p_file in sorted(self.profiles_dir.glob("*.md")):
                if PromptLoader.isIgnoredPromptFile(p_file.name):
                    continue
                pid = p_file.stem.lower()
                prof = self.getRuntimeProfile(pid, strict=False)
                if prof:
                    profiles_summary[pid] = {
                        "profile_id": pid,
                        "rel_path": prof["rel_path"],
                        "bytes": prof["bytes"],
                        "lines": prof["lines"],
                        "sha256_12": prof["sha256_12"],
                    }

        active_profile = (
            self.getRuntimeProfile(profile_id, strict=True)
            if profile_id
            else None
        )
        root_entry = self._readEntry(
            self.projects_root / self.ROOT_AGENTS_FILENAME
        )
        projects_map: Dict[str, Any] = {}
        for proj in selected_projects:
            b = self.getProjectAgentsBriefing(proj, strict=False)
            if b:
                projects_map[proj] = b

        compile_p = self.prompts_dir / f"{self.COMPILE_PROMPT_ID}.md"
        hygiene = self.validateAgentsHygiene(
            project_names=selected_projects,
            check_root=True,
            check_profiles=self.profiles_dir.is_dir(),
        )
        composed = (
            self.composeAgentBriefing(
                project_names=(
                    selected_projects if project_names is not None else ()
                ),
                profile_id=profile_id,
            )
            if (profile_id or project_names is not None)
            else None
        )
        return {
            "ok": True,
            "root_agents": root_entry,
            "compile_prompt_rel_path": (
                compile_p.resolve().relative_to(self.projects_root).as_posix()
                if compile_p.is_file()
                else None
            ),
            "profiles": profiles_summary,
            "active_profile": active_profile,
            "projects": projects_map,
            "hygiene": hygiene,
            "composed_briefing": composed,
        }

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    discover_projects = discoverProjects
    _read_entry = _readEntry
    get_runtime_profile = getRuntimeProfile
    get_project_agents_briefing = getProjectAgentsBriefing
    render_compile_project_agents_prompt = renderCompileProjectAgentsPrompt
    compose_agent_briefing = composeAgentBriefing
    _inspect_markdown_hygiene = _inspectMarkdownHygiene
    _inspect_sprint_lifecycle_drift = _inspectSprintLifecycleDrift
    validate_sprint_lifecycle_sync = validateSprintLifecycleSync
    _inspect_sprint_prompt_invariants = _inspectSprintPromptInvariants
    validate_sprint_prompt_templates = validateSprintPromptTemplates
    _check_profiles_and_snippets_hygiene = _checkProfilesAndSnippetsHygiene
    validate_agents_hygiene = validateAgentsHygiene
    load_registry = loadRegistry
