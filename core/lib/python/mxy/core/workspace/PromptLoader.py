"""Zero-CWD config/prompts/*.md loader with recursive snippet hydration."""

import hashlib
import re
from pathlib import Path
from typing import Any, Dict, Mapping, Optional, Tuple

from .BaseWorkspacePaths import BaseWorkspacePaths


class PromptLoader:
    """Loads shared Markdown prompts and snippets with cycle-safe hydration."""

    SNIPPET_MACRO_RE = re.compile(r"\{\{SNIPPET:([A-Za-z0-9_.-]+)\}\}")
    VAR_MACRO_RE = re.compile(r"\{\{([A-Z][A-Z0-9_]*)\}\}")
    DEFAULT_MAX_SNIPPET_DEPTH = 5
    BUILTIN_VARS: Dict[str, str] = {
        "FIVE_TICKS": "`" * 5,
    }

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        prompts_dir: Optional[str | Path] = None,
    ) -> None:
        """Bind workspace root and config/prompts directory without Path.cwd."""
        self.paths = BaseWorkspacePaths(
            anchor_file=__file__, projects_root=projects_root
        )
        self.projects_root: Path = self.paths.projects_root
        default_prompts = (self.projects_root / "config" / "prompts").resolve()
        self.prompts_dir: Path = (
            Path(prompts_dir).expanduser().resolve()
            if prompts_dir is not None
            else default_prompts
        )
        self.snippets_dir: Path = self.prompts_dir / "snippets"
        self._enable_project_prompts: bool = (
            self.prompts_dir.resolve() == default_prompts
        )

    @staticmethod
    def computeSha12Text(text: str) -> str:
        """Compute 12-character lowercase hex SHA-256 digest of UTF-8 text."""
        return hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]

    @staticmethod
    def isIgnoredPromptFile(filename: str) -> bool:
        """Return True if filename is an OS/editor backup, swap, or lock."""
        if not filename:
            return True
        low = filename.lower()
        if filename.startswith((".", "#")) or filename.endswith("~"):
            return True
        return low.endswith(
            (".bak", ".tmp", ".swp", ".swo", ".orig", ".done", ".quarantined")
        )

    @staticmethod
    def normalizeStem(name_or_stem: str) -> str:
        """Strip optional trailing .md extension and whitespace from a key."""
        clean = str(name_or_stem or "").strip()
        if clean.lower().endswith(".md"):
            clean = clean[:-3].strip()
        return clean

    def _projectPromptDirs(self) -> Tuple[Path, ...]:
        """Return sorted <project>/data/prompts fallback directories."""
        if not self._enable_project_prompts or not self.projects_root.is_dir():
            return ()
        found = []
        for child in sorted(
            self.projects_root.iterdir(), key=lambda p: p.name
        ):
            if (
                not child.is_dir()
                or child.is_symlink()
                or child.name.startswith((".", "_"))
                or child.name == "config"
            ):
                continue
            p_dir = child / "data" / "prompts"
            if p_dir.is_dir() and not p_dir.is_symlink():
                found.append(p_dir)
        return tuple(found)

    def _resolvePromptPath(self, stem: str) -> Optional[Path]:
        """Resolve <stem>.md in config/prompts first, then project fallbacks."""
        for base_dir in (self.prompts_dir, *self._projectPromptDirs()):
            cand = base_dir / f"{stem}.md"
            if (
                not self.isIgnoredPromptFile(cand.name)
                and not cand.is_symlink()
                and cand.is_file()
            ):
                return cand
        return None

    def loadSnippets(self) -> Dict[str, str]:
        """Load raw Markdown snippets with config/prompts/snippets precedence."""
        snippets: Dict[str, str] = {}
        snip_dirs = [
            *(d / "snippets" for d in self._projectPromptDirs()),
            self.snippets_dir,
        ]
        for s_dir in snip_dirs:
            if not s_dir.is_dir() or s_dir.is_symlink():
                continue
            for cand in sorted(s_dir.iterdir(), key=lambda p: p.name):
                if self.isIgnoredPromptFile(cand.name):
                    continue
                if (
                    cand.is_symlink()
                    or not cand.is_file()
                    or cand.suffix.lower() != ".md"
                ):
                    continue
                try:
                    snippets[cand.stem] = cand.read_text(
                        encoding="utf-8", errors="replace"
                    ).strip()
                except OSError:
                    continue
        return snippets

    def expandSnippets(
        self,
        raw_text: str,
        snippets: Optional[Mapping[str, str]] = None,
        max_depth: int = DEFAULT_MAX_SNIPPET_DEPTH,
        strict: bool = False,
    ) -> str:
        """Recursively expand {{SNIPPET:name}} macros with cycle/depth guards."""
        snip_map: Mapping[str, str] = (
            snippets if snippets is not None else self.loadSnippets()
        )
        eff_max_depth = max(1, int(max_depth))

        def _expand(text: str, stack: Tuple[str, ...]) -> str:
            def _repl(match: re.Match) -> str:
                stem = self.normalizeStem(match.group(1))
                if not stem or stem not in snip_map:
                    if strict:
                        raise KeyError(f"Unknown prompt snippet: {stem!r}")
                    return match.group(0)
                if stem in stack:
                    chain = " -> ".join((*stack, stem))
                    if strict:
                        raise ValueError(
                            f"Circular prompt snippet reference: {chain}"
                        )
                    return match.group(0)
                if len(stack) >= eff_max_depth:
                    if strict:
                        raise ValueError(
                            "Prompt snippet nesting exceeded "
                            f"max_depth={eff_max_depth}: {stem!r}"
                        )
                    return match.group(0)
                return _expand(snip_map[stem], (*stack, stem))

            return self.SNIPPET_MACRO_RE.sub(_repl, text)

        return _expand(str(raw_text or ""), ())

    @classmethod
    def hydrateTemplate(
        cls,
        expanded_text: str,
        variables: Optional[Mapping[str, Any]] = None,
        strict: bool = False,
    ) -> str:
        """Substitute {{UPPER_SNAKE}} placeholders in one single pass."""
        eff_vars: Dict[str, str] = dict(cls.BUILTIN_VARS)
        if variables:
            for k, v in variables.items():
                if v is not None:
                    eff_vars[str(k)] = str(v)

        def _repl(match: re.Match) -> str:
            key = match.group(1)
            if key in eff_vars:
                return eff_vars[key]
            if strict:
                raise KeyError(f"Missing required prompt variable: {key!r}")
            return match.group(0)

        return cls.VAR_MACRO_RE.sub(_repl, str(expanded_text or ""))

    def readPromptTemplate(
        self,
        prompt_id: str,
        strict: bool = False,
        default_template: Optional[str] = None,
    ) -> str:
        """Read config/prompts/<prompt_id>.md or project fallback and expand."""
        stem = self.normalizeStem(prompt_id)
        if not stem or "/" in stem or "\\" in stem or ".." in stem:
            raise ValueError(f"Invalid prompt_id: {prompt_id!r}")

        prompt_path = self._resolvePromptPath(stem)
        raw_body: Optional[str] = None
        if prompt_path is not None:
            try:
                loaded = prompt_path.read_text(
                    encoding="utf-8", errors="replace"
                ).strip()
                if loaded:
                    raw_body = loaded
            except OSError:
                raw_body = None

        if raw_body is None:
            if default_template is not None:
                raw_body = str(default_template).strip()
            elif strict:
                missing_p = self.prompts_dir / f"{stem}.md"
                raise FileNotFoundError(
                    f"Prompt template not found: {missing_p}"
                )
            else:
                return ""

        return self.expandSnippets(raw_body, strict=strict).strip()

    def renderPrompt(
        self,
        prompt_id: str,
        variables: Optional[Mapping[str, Any]] = None,
        strict: bool = False,
        default_template: Optional[str] = None,
    ) -> str:
        """Load prompt_id, expand snippets, and hydrate {{VAR}} placeholders."""
        expanded = self.readPromptTemplate(
            prompt_id, strict=strict, default_template=default_template
        )
        if not expanded:
            return ""
        return self.hydrateTemplate(
            expanded, variables=variables, strict=strict
        ).strip()

    def loadAllPrompts(self) -> Dict[str, Any]:
        """Load config/prompts/*.md and project fallbacks with snippets."""
        raw_snippets = self.loadSnippets()
        expanded_snippets: Dict[str, str] = {
            stem: self.expandSnippets(
                body, snippets=raw_snippets, strict=False
            ).strip()
            for stem, body in raw_snippets.items()
        }
        prompts: Dict[str, Dict[str, Any]] = {}

        for base_dir in (self.prompts_dir, *self._projectPromptDirs()):
            if not base_dir.is_dir():
                continue
            for cand in sorted(base_dir.iterdir(), key=lambda p: p.name):
                if self.isIgnoredPromptFile(cand.name):
                    continue
                if (
                    cand.is_symlink()
                    or not cand.is_file()
                    or cand.suffix.lower() != ".md"
                    or cand.stem in prompts
                ):
                    continue
                try:
                    st = cand.stat()
                    raw_txt = cand.read_text(
                        encoding="utf-8", errors="replace"
                    )
                except OSError:
                    continue
                expanded = self.expandSnippets(
                    raw_txt, snippets=raw_snippets, strict=False
                ).strip()
                prompts[cand.stem] = {
                    "id": cand.stem,
                    "rel_path": self.paths.formatRel(cand),
                    "mtime": round(st.st_mtime, 3),
                    "sha256_12": self.computeSha12Text(expanded),
                    "content": expanded,
                }

        return {
            "ok": True,
            "prompts_dir": self.paths.formatRel(self.prompts_dir),
            "snippets": expanded_snippets,
            "prompts": prompts,
        }

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    compute_sha12_text = computeSha12Text
    is_ignored_prompt_file = isIgnoredPromptFile
    normalize_stem = normalizeStem
    load_snippets = loadSnippets
    expand_snippets = expandSnippets
    hydrate_template = hydrateTemplate
    read_prompt_template = readPromptTemplate
    render_prompt = renderPrompt
    load_all_prompts = loadAllPrompts
