"""Compiles config/prompts Markdown templates into offline MV3 JSON catalogs."""

import datetime
import hashlib
import json
import re
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence, Set, Tuple

from .AtomicFileWriter import AtomicFileWriter
from .BaseWorkspacePaths import BaseWorkspacePaths
from .ProjectPromptRegistry import ProjectPromptRegistry
from .PromptLoader import PromptLoader
from .RepoManifest import RepoManifest


class PromptSyncEngine:
    """Compiles, syncs, prunes, and verifies offline MV3 prompt catalogs."""

    SCHEMA_VERSION = 1
    CATALOG_REL_SUFFIX = "data/prompts_catalog.json"
    DEFAULT_TARGETS: Tuple[str, ...] = ("chatx", "audio")
    BACKUP_SUFFIXES: Tuple[str, ...] = (".bak", ".tmp", ".orig", "~")
    RETIRED_SNIPPETS: Tuple[str, ...] = (
        "metaclaw_tooling_invariants.md",
        "telemetry_and_effort_gate.md",
        "sprint_schema_and_test_rigor.md",
    )
    HEADING_RE = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")
    FENCE_RE = re.compile(r"^(`{3,}|~{3,})")

    def __init__(
        self,
        projects_root: Optional[Path] = None,
        prompts_dir: Optional[Path] = None,
        targets: Optional[Sequence[str]] = None,
    ) -> None:
        """Bind workspace root, config/prompts directory, and sync targets."""
        self.paths = BaseWorkspacePaths(
            anchor_file=__file__,
            projects_root=projects_root,
            project_name="core",
        )
        self.projects_root: Path = self.paths.projects_root
        self.prompts_dir: Path = (
            Path(prompts_dir).resolve()
            if prompts_dir is not None
            else (self.projects_root / "config" / "prompts")
        )
        self.targets: Tuple[str, ...] = tuple(
            targets if targets is not None else self.DEFAULT_TARGETS
        )
        self.loader = PromptLoader(
            projects_root=self.projects_root, prompts_dir=self.prompts_dir
        )

    @staticmethod
    def normalizeLf(text: str) -> str:
        """Normalize CRLF and CR line endings to LF."""
        return str(text or "").replace("\r\n", "\n").replace("\r", "\n")

    @classmethod
    def computeSha12(cls, text: str) -> str:
        """Compute 12-char lowercase hex SHA-256 over LF-normalized text."""
        norm = cls.normalizeLf(text)
        return hashlib.sha256(norm.encode("utf-8")).hexdigest()[:12]

    @classmethod
    def computeSha256(cls, text: str) -> str:
        """Compute 64-char lowercase hex SHA-256 over LF-normalized text."""
        norm = cls.normalizeLf(text)
        return hashlib.sha256(norm.encode("utf-8")).hexdigest()

    @classmethod
    def extractSection(
        cls, markdown_text: str, section_title: str, strict: bool = True
    ) -> str:
        """Extract trimmed Markdown body beneath an ATX heading outside fences."""
        want = " ".join(str(section_title or "").strip().lower().split())
        if not want:
            if strict:
                raise KeyError("Empty section_title requested.")
            return ""
        lines = cls.normalizeLf(markdown_text).split("\n")
        fence_marker = ""
        capturing = False
        capture_level = 0
        captured: List[str] = []

        for line in lines:
            stripped = line.lstrip()
            f_match = cls.FENCE_RE.match(stripped)
            if f_match:
                tok = f_match.group(1)
                if not fence_marker:
                    fence_marker = tok
                elif stripped.startswith(fence_marker[0] * len(fence_marker)):
                    fence_marker = ""
            if not fence_marker:
                h_match = cls.HEADING_RE.match(line)
                if h_match:
                    lvl = len(h_match.group(1))
                    raw_hdr = " ".join(h_match.group(2).strip().lower().split())
                    if capturing and lvl <= capture_level:
                        break
                    if not capturing and (
                        raw_hdr == want or raw_hdr.endswith(f"- {want}")
                    ):
                        capturing = True
                        capture_level = lvl
                        continue
            if capturing:
                captured.append(line)

        if not capturing:
            if strict:
                raise KeyError(f"Section not found: {section_title!r}")
            return ""
        return "\n".join(captured).strip()

    def _iterMarkdownEntries(self, directory: Path) -> List[Path]:
        if not directory.is_dir():
            return []
        found: List[Path] = []
        for entry in sorted(directory.iterdir(), key=lambda p: p.name):
            name = entry.name
            if not entry.is_file() or name.startswith("."):
                continue
            if self.loader.isIgnoredPromptFile(name):
                continue
            if not name.endswith(".md"):
                continue
            found.append(entry)
        return found

    def _compileDirectoryMap(
        self,
        directory: Path,
        raw_snippets: Mapping[str, str],
        strict: bool,
    ) -> Dict[str, Dict[str, str]]:
        compiled: Dict[str, Dict[str, str]] = {}
        for md_path in self._iterMarkdownEntries(directory):
            stem = self.loader.normalizeStem(md_path.name)
            raw_txt = self.normalizeLf(md_path.read_text(encoding="utf-8"))
            exp_txt = self.normalizeLf(
                self.loader.expandSnippets(
                    raw_txt, snippets=raw_snippets, strict=strict
                )
            )
            compiled[stem] = {
                "rel_path": self.paths.formatRel(md_path),
                "sha256_12": self.computeSha12(exp_txt),
                "raw_sha256_12": self.computeSha12(raw_txt),
                "content": exp_txt,
            }
        return compiled

    def _publicProjectPromptDirs(self) -> List[Path]:
        """Return <project>/data/prompts dirs for public repositories only."""
        default_p = (self.projects_root / "config" / "prompts").resolve()
        if self.prompts_dir.resolve() != default_p:
            return []
        manifest = RepoManifest(projects_root=self.projects_root)
        local_repos = manifest.loadLocal()["repos"]
        priv_dirs = {
            val
            for item in local_repos
            for val in (item["dir"], item["target_dir"])
            if val and val != "."
        }
        if manifest.public_path.is_file():
            cand_names = sorted(
                {
                    item["dir"]
                    for item in manifest.loadPublic()["repos"]
                    if item["dir"] != "." and item["dir"] not in priv_dirs
                }
            )
        elif self.projects_root.is_dir():
            cand_names = [
                c.name
                for c in sorted(
                    self.projects_root.iterdir(), key=lambda p: p.name
                )
                if c.is_dir()
                and not c.is_symlink()
                and not c.name.startswith((".", "_"))
                and c.name != "config"
                and c.name not in priv_dirs
            ]
        else:
            cand_names = []
        found: List[Path] = []
        for name in cand_names:
            p_dir = self.projects_root / name / "data" / "prompts"
            if p_dir.is_dir() and not p_dir.is_symlink():
                found.append(p_dir)
        return found

    def compileCatalog(self, strict: bool = True) -> Dict[str, Any]:
        """Compile expanded prompts, profiles, and snippets into a dict."""
        if not self.prompts_dir.is_dir():
            raise FileNotFoundError(
                f"Prompts directory not found: {self.prompts_dir}"
            )
        snippets_dir = self.prompts_dir / "snippets"
        profiles_dir = self.prompts_dir / "profiles"
        pub_proj_dirs = self._publicProjectPromptDirs()
        raw_snippets: Dict[str, str] = {}
        for s_dir in (*(d / "snippets" for d in pub_proj_dirs), snippets_dir):
            for snip_path in self._iterMarkdownEntries(s_dir):
                stem = self.loader.normalizeStem(snip_path.name)
                raw_snippets[stem] = self.normalizeLf(
                    snip_path.read_text(encoding="utf-8")
                )

        prompts_map: Dict[str, Dict[str, str]] = {}
        for p_dir in (*pub_proj_dirs, self.prompts_dir):
            prompts_map.update(
                self._compileDirectoryMap(p_dir, raw_snippets, strict=strict)
            )
        profiles_map = self._compileDirectoryMap(
            profiles_dir, raw_snippets, strict=strict
        )
        snippets_map: Dict[str, Dict[str, str]] = {}
        for s_dir in (*(d / "snippets" for d in pub_proj_dirs), snippets_dir):
            snippets_map.update(
                self._compileDirectoryMap(s_dir, raw_snippets, strict=strict)
            )

        digest_rows: List[str] = []
        for bucket_name, bucket in (
            ("prompts", prompts_map),
            ("profiles", profiles_map),
            ("snippets", snippets_map),
        ):
            for stem in sorted(bucket):
                digest_rows.append(
                    f"{bucket_name}:{stem}:{bucket[stem]['sha256_12']}"
                )
        return {
            "schema_version": self.SCHEMA_VERSION,
            "catalog_sha12": self.computeSha12("\n".join(digest_rows)),
            "prompts": prompts_map,
            "profiles": profiles_map,
            "snippets": snippets_map,
        }

    @classmethod
    def serializeCatalog(cls, catalog: Mapping[str, Any]) -> str:
        """Serialize a compiled prompt catalog as canonical 2-space UTF-8 JSON."""
        return json.dumps(catalog, indent=2, ensure_ascii=False) + "\n"

    def resolveTargetPaths(
        self, only_projects: Optional[Sequence[str]] = None
    ) -> Tuple[List[Tuple[str, Path, str]], List[str]]:
        """Resolve (project, abs_path, rel_path) catalog targets and errors."""
        explicit = (
            [str(p).strip() for p in only_projects if str(p).strip()]
            if only_projects is not None
            else None
        )
        selected = explicit if explicit is not None else list(self.targets)
        resolved: List[Tuple[str, Path, str]] = []
        errors: List[str] = []
        for proj in selected:
            proj_dir = BaseWorkspacePaths.resolveContainedPath(
                self.projects_root, proj
            )
            if proj_dir is None or not proj_dir.is_dir():
                if explicit is not None:
                    errors.append(f"Unknown target project: {proj}")
                continue
            rel = f"{proj}/{self.CATALOG_REL_SUFFIX}"
            abs_p = BaseWorkspacePaths.resolveContainedPath(
                self.projects_root, rel
            )
            if abs_p is None:
                errors.append(f"Unsafe catalog target path: {rel}")
                continue
            resolved.append((proj, abs_p, self.paths.formatRel(abs_p)))
        return resolved, errors

    def _collectReferencedSnippets(self) -> Set[str]:
        used: Set[str] = set()
        pub_proj_dirs = self._publicProjectPromptDirs()
        scan_dirs = (
            self.prompts_dir,
            self.prompts_dir / "profiles",
            self.prompts_dir / "snippets",
            *pub_proj_dirs,
            *(d / "snippets" for d in pub_proj_dirs),
        )
        for sub in scan_dirs:
            for md_path in self._iterMarkdownEntries(sub):
                raw = md_path.read_text(encoding="utf-8", errors="replace")
                for match in PromptLoader.SNIPPET_MACRO_RE.finditer(raw):
                    used.add(self.loader.normalizeStem(match.group(1)))
        return used

    def pruneStaleFiles(self, dry_run: bool = False) -> List[str]:
        """Remove backup clutter and unreferenced retired snippets."""
        if not self.prompts_dir.is_dir():
            return []
        pruned: List[str] = []
        for candidate in sorted(self.prompts_dir.rglob("*")):
            if not candidate.is_file():
                continue
            if candidate.name.endswith(self.BACKUP_SUFFIXES):
                pruned.append(self.paths.formatRel(candidate))
                if not dry_run:
                    candidate.unlink(missing_ok=True)

        referenced = self._collectReferencedSnippets()
        pinned_rels = set(ProjectPromptRegistry.SPRINT_PROMPT_TEMPLATES)
        snippets_dir = self.prompts_dir / "snippets"
        for retired_name in self.RETIRED_SNIPPETS:
            cand = snippets_dir / retired_name
            if not cand.is_file():
                continue
            rel = self.paths.formatRel(cand)
            stem = self.loader.normalizeStem(retired_name)
            if stem in referenced or rel in pinned_rels:
                continue
            pruned.append(rel)
            if not dry_run:
                cand.unlink(missing_ok=True)
        return sorted(pruned)

    def stampAttributions(
        self,
        written_rels: Sequence[str],
        pre_shas: Optional[Mapping[str, Optional[str]]] = None,
    ) -> int:
        """Record writer_kind='sync_prompts' in tasks/data/file_attributions.json."""
        if not written_rels or not (self.projects_root / "tasks").is_dir():
            return 0
        attr_path = self.projects_root / "tasks" / "data" / "file_attributions.json"
        payload: Dict[str, Any] = {
            "schema_version": 1,
            "ingest_seq": 0,
            "test_run_id": 0,
            "files": {},
        }
        if attr_path.is_file():
            try:
                loaded = json.loads(attr_path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    payload["ingest_seq"] = max(0, int(loaded.get("ingest_seq") or 0))
                    payload["test_run_id"] = max(
                        0, int(loaded.get("test_run_id") or 0)
                    )
                    if isinstance(loaded.get("files"), dict):
                        payload["files"] = dict(loaded["files"])
            except (OSError, ValueError):
                pass

        now_iso = datetime.datetime.now(datetime.timezone.utc).strftime(
            "%Y-%m-%dT%H:%M:%SZ"
        )
        files_map: Dict[str, Any] = payload["files"]
        stamped = 0
        for raw_rel in written_rels:
            norm_rel = str(raw_rel or "").strip().replace("\\", "/").lstrip("./")
            target_p = BaseWorkspacePaths.resolveContainedPath(
                self.projects_root, norm_rel
            )
            if not norm_rel or target_p is None or not target_p.is_file():
                continue
            cur_sha = self.computeSha256(target_p.read_text(encoding="utf-8"))
            prior = files_map.get(norm_rel)
            prior_sha = prior.get("sha256") if isinstance(prior, dict) else None
            prev_sha = (
                pre_shas.get(norm_rel)
                if (pre_shas is not None and norm_rel in pre_shas)
                else prior_sha
            )
            if prev_sha == cur_sha:
                prev_sha = (
                    prior.get("prev_sha256") if isinstance(prior, dict) else None
                )
            files_map[norm_rel] = {
                "sha256": cur_sha,
                "prev_sha256": prev_sha,
                "writer_kind": "sync_prompts",
                "sprint_id": None,
                "chat_scope": None,
                "batch_id": None,
                "turn": None,
                "updated_at": now_iso,
            }
            stamped += 1

        if stamped > 0:
            attr_path.parent.mkdir(parents=True, exist_ok=True)
            AtomicFileWriter.writeJsonAtomic(attr_path, payload, indent=2)
        return stamped

    def syncTargets(
        self,
        only_projects: Optional[Sequence[str]] = None,
        dry_run: bool = False,
        prune_stale: bool = False,
    ) -> Dict[str, Any]:
        """Compile config/prompts and write target prompts_catalog.json files."""
        pruned = self.pruneStaleFiles(dry_run=dry_run) if prune_stale else []
        targets, errors = self.resolveTargetPaths(only_projects=only_projects)
        if errors:
            raise ValueError("; ".join(errors))
        catalog = self.compileCatalog(strict=True)
        serialized = self.serializeCatalog(catalog)

        written: List[str] = []
        unchanged: List[str] = []
        pre_shas: Dict[str, Optional[str]] = {}
        for _, abs_p, rel in targets:
            existing = (
                self.normalizeLf(abs_p.read_text(encoding="utf-8"))
                if abs_p.is_file()
                else None
            )
            pre_shas[rel] = (
                self.computeSha256(existing) if existing is not None else None
            )
            if existing == serialized:
                unchanged.append(rel)
                continue
            written.append(rel)
            if not dry_run:
                abs_p.parent.mkdir(parents=True, exist_ok=True)
                AtomicFileWriter.writeTextAtomic(abs_p, serialized)

        if not dry_run and written:
            self.stampAttributions(written, pre_shas=pre_shas)
        return {
            "ok": True,
            "catalog_sha12": catalog["catalog_sha12"],
            "prompt_count": len(catalog["prompts"]),
            "profile_count": len(catalog["profiles"]),
            "snippet_count": len(catalog["snippets"]),
            "written": written,
            "unchanged": unchanged,
            "pruned": pruned,
        }

    def checkTargets(
        self,
        only_projects: Optional[Sequence[str]] = None,
        disallow_backups: bool = False,
    ) -> Dict[str, Any]:
        """Verify target prompts_catalog.json files match config/prompts."""
        targets, errors = self.resolveTargetPaths(only_projects=only_projects)
        try:
            catalog = self.compileCatalog(strict=True)
            serialized = self.serializeCatalog(catalog)
        except (OSError, ValueError, KeyError) as exc:
            return {
                "ok": False,
                "catalog_sha12": "",
                "verified": [],
                "errors": [*errors, str(exc)],
            }

        verified: List[str] = []
        for _, abs_p, rel in targets:
            if not abs_p.is_file():
                errors.append(f"Missing compiled prompt catalog: {rel}")
                continue
            disk_txt = self.normalizeLf(abs_p.read_text(encoding="utf-8"))
            if disk_txt != serialized:
                errors.append(
                    f"Out-of-sync prompt catalog: {rel} "
                    f"(run core/bin/sync_prompts.py --apply)"
                )
            else:
                verified.append(rel)

        if disallow_backups and self.prompts_dir.is_dir():
            for cand in sorted(self.prompts_dir.rglob("*")):
                if cand.is_file() and cand.name.endswith(self.BACKUP_SUFFIXES):
                    errors.append(
                        f"Backup clutter in prompts tree: "
                        f"{self.paths.formatRel(cand)}"
                    )
        return {
            "ok": len(errors) == 0,
            "catalog_sha12": catalog["catalog_sha12"],
            "verified": verified,
            "errors": errors,
        }
