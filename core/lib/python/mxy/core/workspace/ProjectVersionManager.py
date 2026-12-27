"""Declarative project.json version manager, git tag delta, and release engine."""

import json
import re
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from .AtomicFileWriter import AtomicFileWriter
from .BaseWorkspacePaths import BaseWorkspacePaths

GitRunnerFn = Callable[[Sequence[str], Path], subprocess.CompletedProcess[str]]


class ProjectVersionManager:
    """Manages project.json manifests, lockstep versions, git deltas, and tags."""

    SEMVER_RE = re.compile(r"^v?(\d+)\.(\d+)\.(\d+)$")
    SAFE_PROJ_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
    BRIDGE_VER_RE = re.compile(
        r"^([ \t]*BRIDGE_VERSION(?:\s*:[^=\n]+)?\s*=\s*['\"])([^'\"]+)(['\"])",
        re.MULTILINE,
    )
    GEMX_STATIC_RE = re.compile(
        r"^([ \t]*static\s+FALLBACK_VERSION\s*=\s*['\"])([^'\"]+)(['\"])",
        re.MULTILINE,
    )
    GEMX_ASSIGN_RE = re.compile(
        r"(GemxConfig\.FALLBACK_VERSION\s*=\s*['\"])([^'\"]+)(['\"])"
    )
    BRIDGE_REL = "tasks/lib/python/mxy/tasks/HodoBridgeHandler.py"
    GEMX_CFG_REL = "chatx/lib/javascript/mxy/chatx/GemxConfig.js"
    CLASSIC_LOCKSTEP_TARGETS: Tuple[Dict[str, str], ...] = (
        {"path": BRIDGE_REL, "kind": "bridge_version"},
        {"path": GEMX_CFG_REL, "kind": "gemx_fallback"},
        {"path": "chatx/manifest.json", "kind": "json_version"},
        {"path": "chatx/package.json", "kind": "json_version"},
        {"path": "chatx/data/gemx_defaults.json", "kind": "json_version"},
    )
    GOVERNANCE_DOC_RELS: Tuple[str, ...] = (
        "docs/AGENTS.md",
        "docs/DESIGN.md",
        "docs/DECISIONS.md",
    )

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        git_runner: Optional[GitRunnerFn] = None,
        git_bin: str = "git",
    ) -> None:
        """Anchor manager to PROJECTS_ROOT with an injectable git runner seam."""
        base = BaseWorkspacePaths(
            anchor_file=__file__, projects_root=projects_root
        )
        self.projects_root: Path = base.projects_root
        self.git_bin: str = str(git_bin or "git")
        self._git_runner: GitRunnerFn = git_runner or self._defaultGitRunner

    @staticmethod
    def _defaultGitRunner(
        argv: Sequence[str], cwd: Path
    ) -> subprocess.CompletedProcess[str]:
        """Execute git argv inside cwd without shell evaluation."""
        return subprocess.run(
            list(argv),
            cwd=str(cwd),
            capture_output=True,
            text=True,
            check=False,
        )

    def _runGit(self, args: Sequence[str]) -> subprocess.CompletedProcess[str]:
        """Run git command anchored explicitly at self.projects_root."""
        argv = [self.git_bin, "-C", str(self.projects_root), *args]
        return self._git_runner(argv, self.projects_root)

    @classmethod
    def parseSemver(cls, raw_version: str) -> Optional[Tuple[int, int, int]]:
        """Parse 'X.Y.Z' or 'vX.Y.Z' into an integer (major, minor, patch)."""
        clean = str(raw_version or "").strip()
        m = cls.SEMVER_RE.match(clean)
        if not m:
            return None
        return int(m.group(1)), int(m.group(2)), int(m.group(3))

    def _validateProject(self, project: str) -> Tuple[str, Path]:
        """Validate project slug containment and return (slug, project_dir)."""
        clean = str(project or "").strip()
        if not self.SAFE_PROJ_RE.match(clean):
            raise ValueError(f"Invalid project slug: {project!r}")
        proj_dir = BaseWorkspacePaths.resolveContainedPath(
            self.projects_root, clean
        )
        if proj_dir is None or not proj_dir.is_dir():
            raise FileNotFoundError(f"Project directory not found: {clean!r}")
        return clean, proj_dir

    def manifestPath(self, project: str) -> Path:
        """Return validated <project>/project.json path inside projects_root."""
        _clean, proj_dir = self._validateProject(project)
        return proj_dir / "project.json"

    def _readSingleTarget(self, rel_path: str, kind: str) -> Optional[str]:
        """Extract current version string from one target file if present."""
        abs_p = BaseWorkspacePaths.resolveContainedPath(
            self.projects_root, rel_path
        )
        if abs_p is None or not abs_p.is_file():
            return None
        text = abs_p.read_text(encoding="utf-8", errors="replace")
        if kind == "bridge_version":
            m = self.BRIDGE_VER_RE.search(text)
            return m.group(2).strip() if m else None
        if kind == "gemx_fallback":
            matches = self.GEMX_ASSIGN_RE.findall(text)
            if matches:
                return matches[-1][1].strip()
            m_st = self.GEMX_STATIC_RE.search(text)
            return m_st.group(2).strip() if m_st else None
        try:
            obj = json.loads(text)
        except ValueError:
            return None
        val = obj.get("version") if isinstance(obj, dict) else None
        return val.strip() if isinstance(val, str) and val.strip() else None

    @classmethod
    def _inferTargetKind(cls, rel_path: str) -> str:
        """Infer version extraction kind from a workspace-relative path."""
        if rel_path.endswith("HodoBridgeHandler.py"):
            return "bridge_version"
        if rel_path.endswith("GemxConfig.js"):
            return "gemx_fallback"
        return "json_version"

    def _defaultTargetsFor(self, project: str) -> List[Dict[str, str]]:
        """Build default version target descriptors when project.json absent."""
        if project in ("tasks", "chatx"):
            return [dict(item) for item in self.CLASSIC_LOCKSTEP_TARGETS]
        targets: List[Dict[str, str]] = []
        for leaf in ("manifest.json", "package.json"):
            rel = f"{project}/{leaf}"
            if (self.projects_root / rel).is_file():
                targets.append({"path": rel, "kind": "json_version"})
        return targets

    def _normalizeTargets(
        self, raw_targets: Any, project: str
    ) -> List[Dict[str, str]]:
        """Normalize raw version_targets array into [{'path', 'kind'}] items."""
        if not isinstance(raw_targets, list):
            return self._defaultTargetsFor(project)
        out: List[Dict[str, str]] = []
        seen: set[str] = set()
        for entry in raw_targets:
            if isinstance(entry, str):
                rel = entry.strip()
                kind = self._inferTargetKind(rel)
            elif isinstance(entry, Mapping):
                rel = str(entry.get("path") or "").strip()
                kind = str(
                    entry.get("kind") or self._inferTargetKind(rel)
                ).strip()
            else:
                continue
            if rel and rel not in seen:
                seen.add(rel)
                out.append({"path": rel, "kind": kind})
        return out

    def loadManifest(self, project: str) -> Dict[str, Any]:
        """Load <project>/project.json or synthesize non-failing defaults."""
        clean, _proj_dir = self._validateProject(project)
        m_path = self.manifestPath(clean)
        rel_m = m_path.relative_to(self.projects_root).as_posix()
        raw: Dict[str, Any] = {}
        exists = m_path.is_file()
        if exists:
            parsed = json.loads(m_path.read_text(encoding="utf-8"))
            if not isinstance(parsed, dict):
                raise ValueError(f"{rel_m} root must be a JSON object.")
            raw = parsed

        targets = self._normalizeTargets(raw.get("version_targets"), clean)
        inferred_ver: Optional[str] = None
        for item in targets:
            inferred_ver = self._readSingleTarget(item["path"], item["kind"])
            if inferred_ver:
                break
        if not inferred_ver and clean == "core":
            inferred_ver = self._readSingleTarget(self.BRIDGE_REL, "bridge_version")

        ver = str(raw.get("version") or inferred_ver or "0.1.0").strip().lstrip("vV")
        default_group = "metaclaw_core" if clean in ("core", "tasks", "chatx") else ""
        lock_grp = str(
            raw.get("lockstep_group")
            if "lockstep_group" in raw
            else (default_group if clean in ("tasks", "chatx") else "")
        ).strip()
        style = dict(raw["style"]) if isinstance(raw.get("style"), dict) else {}
        return {
            "schema_version": int(raw.get("schema_version") or 1),
            "name": str(raw.get("name") or clean).strip(),
            "version": ver,
            "tag_prefix": str(raw.get("tag_prefix") or f"{clean}-v").strip(),
            "changelog": str(raw.get("changelog") or f"{clean}/docs/CHANGELOG.md").strip(),
            "lockstep_group": lock_grp,
            "version_targets": targets,
            "style": style,
            "exists": exists,
            "manifest_rel_path": rel_m,
        }

    @staticmethod
    def _serializeManifestDict(manifest: Mapping[str, Any]) -> Dict[str, Any]:
        """Strip runtime-only fields before persisting project.json to disk."""
        return {
            "schema_version": int(manifest.get("schema_version") or 1),
            "name": str(manifest.get("name") or ""),
            "version": str(manifest.get("version") or "0.1.0"),
            "tag_prefix": str(manifest.get("tag_prefix") or ""),
            "changelog": str(manifest.get("changelog") or ""),
            "lockstep_group": str(manifest.get("lockstep_group") or ""),
            "version_targets": list(manifest.get("version_targets") or []),
            "style": dict(manifest.get("style") or {}),
        }

    def initManifest(
        self,
        project: str,
        version: Optional[str] = None,
        overwrite: bool = False,
    ) -> Dict[str, Any]:
        """Create <project>/project.json atomically and return descriptor."""
        manifest = self.loadManifest(project)
        m_path = self.manifestPath(project)
        if m_path.is_file() and not overwrite:
            return manifest
        if version is not None:
            if self.parseSemver(version) is None:
                raise ValueError(f"Invalid semantic version: {version!r}")
            manifest["version"] = str(version).strip().lstrip("vV")
        payload = self._serializeManifestDict(manifest)
        AtomicFileWriter.writeJsonAtomic(m_path, payload, indent=2)
        return self.loadManifest(project)

    def readTargetVersions(self, project: str) -> Dict[str, Optional[str]]:
        """Read current version values from project.json and version_targets."""
        manifest = self.loadManifest(project)
        found: Dict[str, Optional[str]] = {}
        if manifest["exists"]:
            found[manifest["manifest_rel_path"]] = manifest["version"]
        for item in manifest["version_targets"]:
            rel = item["path"]
            if (self.projects_root / rel).is_file():
                found[rel] = self._readSingleTarget(rel, item["kind"])
        return found

    def checkProjectVersion(
        self, project: str, expected_version: Optional[str] = None
    ) -> Dict[str, Any]:
        """Verify manifest and target version parity for project."""
        manifest = self.loadManifest(project)
        targets = self.readTargetVersions(project)
        exp_clean: Optional[str] = None
        if expected_version is not None:
            if self.parseSemver(expected_version) is None:
                raise ValueError(
                    f"Invalid semantic version: {expected_version!r}"
                )
            exp_clean = str(expected_version).strip().lstrip("vV")

        target_ver = exp_clean or manifest["version"]
        mismatches = [
            f"{rel}={val}" for rel, val in targets.items() if val != target_ver
        ]
        ok_semver = self.parseSemver(target_ver) is not None
        return {
            "ok": ok_semver and len(mismatches) == 0,
            "project": manifest["name"],
            "version": target_ver,
            "manifest_exists": manifest["exists"],
            "manifest_rel_path": manifest["manifest_rel_path"],
            "targets": targets,
            "mismatches": mismatches,
        }

    def _writeSingleTarget(
        self, rel_path: str, kind: str, new_ver: str
    ) -> bool:
        """Write new_ver atomically to one target file when present on disk."""
        abs_p = BaseWorkspacePaths.resolveContainedPath(
            self.projects_root, rel_path
        )
        if abs_p is None or not abs_p.is_file():
            return False
        raw = abs_p.read_text(encoding="utf-8")
        if kind == "bridge_version":
            nxt, n_sub = self.BRIDGE_VER_RE.subn(rf"\g<1>{new_ver}\g<3>", raw)
            if n_sub == 0:
                raise ValueError(f"BRIDGE_VERSION not found in {rel_path}")
            if nxt != raw:
                AtomicFileWriter.writeTextAtomic(abs_p, nxt)
            return True
        if kind == "gemx_fallback":
            nxt, _ = self.GEMX_STATIC_RE.subn(
                rf"\g<1>{new_ver}\g<3>", raw, count=1
            )
            matches = list(self.GEMX_ASSIGN_RE.finditer(nxt))
            if matches:
                last = matches[-1]
                rep = f"{last.group(1)}{new_ver}{last.group(3)}"
                nxt = nxt[: last.start()] + rep + nxt[last.end() :]
            if nxt != raw:
                AtomicFileWriter.writeTextAtomic(abs_p, nxt)
            return True
        obj = json.loads(raw)
        if not isinstance(obj, dict):
            raise ValueError(f"Expected JSON object in {rel_path}")
        obj["version"] = new_ver
        AtomicFileWriter.writeJsonAtomic(abs_p, obj, indent=2)
        return True

    def bumpVersion(
        self,
        project: str,
        new_version: str,
        create_manifest: bool = False,
    ) -> Dict[str, Any]:
        """Atomically bump project.json, version_targets, and lockstep peers."""
        if self.parseSemver(new_version) is None:
            raise ValueError(f"Invalid semantic version: {new_version!r}")
        clean_ver = str(new_version).strip().lstrip("vV")
        manifest = self.loadManifest(project)
        updated: List[str] = []

        if manifest["exists"] or create_manifest:
            manifest["version"] = clean_ver
            m_path = self.manifestPath(project)
            AtomicFileWriter.writeJsonAtomic(
                m_path, self._serializeManifestDict(manifest), indent=2
            )
            updated.append(manifest["manifest_rel_path"])

        for item in manifest["version_targets"]:
            if self._writeSingleTarget(item["path"], item["kind"], clean_ver):
                if item["path"] not in updated:
                    updated.append(item["path"])

        grp = manifest["lockstep_group"]
        if grp:
            for peer in BaseWorkspacePaths.discoverFormalProjects(
                self.projects_root
            ):
                if peer == manifest["name"]:
                    continue
                peer_m = self.loadManifest(peer)
                if peer_m["exists"] and peer_m["lockstep_group"] == grp:
                    peer_m["version"] = clean_ver
                    AtomicFileWriter.writeJsonAtomic(
                        self.manifestPath(peer),
                        self._serializeManifestDict(peer_m),
                        indent=2,
                    )
                    if peer_m["manifest_rel_path"] not in updated:
                        updated.append(peer_m["manifest_rel_path"])

        return {
            "ok": True,
            "project": manifest["name"],
            "version": clean_ver,
            "updated_files": updated,
        }

    def latestGitTag(
        self, project: str, tag_prefix: Optional[str] = None
    ) -> Optional[str]:
        """Return highest SemVer git tag matching '{project}-v*', or None."""
        manifest = self.loadManifest(project)
        prefix = str(tag_prefix or manifest["tag_prefix"])
        proc = self._runGit(["tag", "-l", f"{prefix}*"])
        if proc.returncode != 0:
            return None
        ranked: List[Tuple[Tuple[int, int, int], str]] = []
        for raw_ln in proc.stdout.splitlines():
            tag = raw_ln.strip()
            if not tag.startswith(prefix):
                continue
            tail = tag[len(prefix) :]
            sv = self.parseSemver(tail)
            if sv is not None:
                ranked.append((sv, tag))
        if not ranked:
            return None
        ranked.sort(key=lambda item: (item[0], item[1]))
        return ranked[-1][1]

    def _scopePathsFor(self, manifest: Mapping[str, Any]) -> List[str]:
        """Return deduplicated git pathspecs for project and its targets."""
        paths = [manifest["name"]]
        for item in manifest.get("version_targets") or []:
            rel = str(item.get("path") or "").strip()
            if (
                rel
                and not rel.startswith(f"{manifest['name']}/")
                and rel not in paths
            ):
                paths.append(rel)
        return paths

    def computeGitDelta(
        self, project: str, since_tag: Optional[str] = None
    ) -> Dict[str, Any]:
        """Compute git commits, changed files, shortstat, and dirty paths."""
        manifest = self.loadManifest(project)
        tag = since_tag if since_tag is not None else self.latestGitTag(project)
        scope = self._scopePathsFor(manifest)

        st_proc = self._runGit(["status", "--porcelain", "--", *scope])
        git_available = st_proc.returncode == 0
        dirty_files: List[str] = []
        if git_available:
            for ln in st_proc.stdout.splitlines():
                if len(ln) >= 4 and ln.strip():
                    dirty_files.append(ln[3:].strip())

        rev_spec = f"{tag}..HEAD" if tag else "HEAD"
        commits: List[str] = []
        changed_files: List[str] = []
        shortstat = ""
        if git_available:
            log_args = ["log", "--oneline", "-n", "50", rev_spec, "--", *scope]
            log_p = self._runGit(log_args)
            if log_p.returncode == 0:
                commits = [
                    ln.strip() for ln in log_p.stdout.splitlines() if ln.strip()
                ]
            if tag:
                ns_p = self._runGit(
                    ["diff", "--name-status", tag, "HEAD", "--", *scope]
                )
                st_p = self._runGit(
                    ["diff", "--shortstat", tag, "HEAD", "--", *scope]
                )
            else:
                ns_p = self._runGit(
                    [
                        "log",
                        "--name-status",
                        "--pretty=format:",
                        "-n",
                        "50",
                        "HEAD",
                        "--",
                        *scope,
                    ]
                )
                st_p = None
            if ns_p.returncode == 0:
                for ln in ns_p.stdout.splitlines():
                    clean_ln = " ".join(ln.strip().split())
                    if clean_ln and clean_ln not in changed_files:
                        changed_files.append(clean_ln)
            if st_p is not None and st_p.returncode == 0:
                shortstat = st_p.stdout.strip()

        return {
            "project": manifest["name"],
            "git_available": git_available,
            "latest_tag": tag,
            "scope_paths": scope,
            "commit_count": len(commits),
            "commits": commits,
            "changed_files": changed_files,
            "shortstat": shortstat,
            "dirty": len(dirty_files) > 0,
            "dirty_files": dirty_files,
        }

    @classmethod
    def _suggestBumps(cls, current_version: str) -> Dict[str, str]:
        """Compute next patch, minor, and major SemVer candidates."""
        sv = cls.parseSemver(current_version) or (0, 1, 0)
        maj, minor, pat = sv
        return {
            "patch": f"{maj}.{minor}.{pat + 1}",
            "minor": f"{maj}.{minor + 1}.0",
            "major": f"{maj + 1}.0.0",
        }

    def buildPreflightReport(self, project: str) -> Dict[str, Any]:
        """Assemble structured release preflight and zero-backtick Markdown."""
        manifest = self.loadManifest(project)
        check = self.checkProjectVersion(project)
        delta = self.computeGitDelta(project)
        suggestions = self._suggestBumps(manifest["version"])
        proj = manifest["name"]
        cands = (
            manifest["manifest_rel_path"],
            manifest["changelog"],
            *(f"{proj}/{d}" for d in self.GOVERNANCE_DOC_RELS),
        )
        doc_paths: List[str] = []
        for cand in cands:
            if cand not in doc_paths and (self.projects_root / cand).is_file():
                doc_paths.append(cand)

        m_state = "present" if manifest["exists"] else "defaulted"
        lines = [
            f"# Release Preflight Report: {proj}",
            "",
            f"- Project: {proj}",
            f"- Current Version: {manifest['version']}",
            f"- Manifest File: {manifest['manifest_rel_path']} ({m_state})",
            f"- Lockstep Parity: {'OK' if check['ok'] else 'MISMATCH'}",
            f"- Latest Git Tag: {delta['latest_tag'] or 'none'}",
            f"- Commits Since Tag: {delta['commit_count']}",
            f"- Worktree Dirty Files: {len(delta['dirty_files'])}",
            f"- Candidate Bumps: patch {suggestions['patch']}, "
            f"minor {suggestions['minor']}, major {suggestions['major']}",
        ]
        if delta["shortstat"]:
            lines.append(f"- Git Shortstat: {delta['shortstat']}")
        if check["mismatches"]:
            lines.append(f"- Version Mismatches: {', '.join(check['mismatches'])}")

        lines.extend(["", "## Scoped Commits Since Latest Tag", ""])
        if delta["commits"]:
            lines.extend(f"- {c.replace(chr(96), '')[:76]}" for c in delta["commits"][:25])
        else:
            lines.append("- Zero new commits recorded since baseline tag.")

        lines.extend(["", "## Scoped Changed & Dirty Files", ""])
        combined = [*delta["changed_files"][:25], *(f"WORKTREE {d}" for d in delta["dirty_files"][:15])]
        if combined:
            lines.extend(f"- {f.replace(chr(96), '')[:76]}" for f in combined)
        else:
            lines.append("- Clean worktree with zero scoped file deltas.")

        return {
            "ok": check["ok"], "project": proj, "manifest": manifest,
            "version_check": check, "git_delta": delta,
            "suggested_versions": suggestions, "existing_context_files": doc_paths,
            "markdown": "\n".join(lines).rstrip() + "\n",
        }

    def stagePreflightReport(
        self, project: str, out_dir: Optional[Path] = None
    ) -> Dict[str, Any]:
        """Write zero-backtick preflight Markdown into tasks/data/.packs/."""
        report = self.buildPreflightReport(project)
        proj = report["project"]
        dest_dir = (
            Path(out_dir).expanduser().resolve()
            if out_dir is not None
            else (self.projects_root / "tasks" / "data" / ".packs").resolve()
        )
        dest_dir.mkdir(parents=True, exist_ok=True)
        out_path = dest_dir / f"version_preflight_{proj}.md"
        AtomicFileWriter.writeTextAtomic(out_path, report["markdown"])
        try:
            rel_out = out_path.relative_to(self.projects_root).as_posix()
        except ValueError:
            rel_out = out_path.as_posix()
        return {
            "ok": True,
            "project": proj,
            "rel_path": rel_out,
            "abs_path": out_path,
            "report": report,
            "markdown": report["markdown"],
        }

    def createReleaseTag(
        self,
        project: str,
        version: Optional[str] = None,
        message: str = "",
        confirm: bool = False,
        allow_dirty: bool = False,
    ) -> Dict[str, Any]:
        """Cut a human-gated annotated '{project}-v{version}' git tag."""
        if not confirm:
            raise PermissionError(
                "Annotated release tagging is human-gated; "
                "pass confirm=True (--confirm)."
            )
        check = self.checkProjectVersion(project, expected_version=version)
        if not check["ok"]:
            detail = ", ".join(check["mismatches"]) or "invalid SemVer"
            raise ValueError(f"Version check failed for {project}: {detail}")

        manifest = self.loadManifest(project)
        ver = check["version"]
        tag_name = f"{manifest['tag_prefix']}{ver}"
        delta = self.computeGitDelta(project)
        if not delta["git_available"]:
            raise RuntimeError(
                "Git repository unavailable for release tagging."
            )
        if delta["dirty"] and not allow_dirty:
            raise ValueError(
                "Scoped worktree has uncommitted changes: "
                f"{', '.join(delta['dirty_files'][:5])}"
            )

        existing = self._runGit(["tag", "-l", tag_name])
        if tag_name in {ln.strip() for ln in existing.stdout.splitlines()}:
            raise ValueError(f"Git tag {tag_name} already exists.")

        note = str(message).strip() or f"Release {manifest['name']} v{ver}"
        tag_proc = self._runGit(["tag", "-a", tag_name, "-m", note])
        if tag_proc.returncode != 0:
            err = (tag_proc.stderr or tag_proc.stdout).strip()
            raise RuntimeError(f"git tag failed: {err}")
        return {
            "ok": True,
            "project": manifest["name"],
            "version": ver,
            "tag": tag_name,
            "manifest_rel_path": manifest["manifest_rel_path"],
            "message": note,
        }

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    _default_git_runner = _defaultGitRunner
    _run_git = _runGit
    parse_semver = parseSemver
    _validate_project = _validateProject
    manifest_path = manifestPath
    _read_single_target = _readSingleTarget
    _infer_target_kind = _inferTargetKind
    _default_targets_for = _defaultTargetsFor
    _normalize_targets = _normalizeTargets
    load_manifest = loadManifest
    _serialize_manifest_dict = _serializeManifestDict
    init_manifest = initManifest
    read_target_versions = readTargetVersions
    check_project_version = checkProjectVersion
    _write_single_target = _writeSingleTarget
    bump_version = bumpVersion
    latest_git_tag = latestGitTag
    _scope_paths_for = _scopePathsFor
    compute_git_delta = computeGitDelta
    _suggest_bumps = _suggestBumps
    build_preflight_report = buildPreflightReport
    stage_preflight_report = stagePreflightReport
    create_release_tag = createReleaseTag
