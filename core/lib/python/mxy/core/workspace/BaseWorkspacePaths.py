"""Zero-CWD workspace root anchor, project discovery, and root policy helpers."""

"""Zero-CWD workspace root anchor, project discovery, and root policy helpers."""

import json
import os
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Tuple

from .LocalOverlayResolver import LocalOverlayResolver


class BaseWorkspacePaths:
    """Shared zero-CWD workspace path utilities across MetaClaw projects."""

    WORKSPACE_ROOT_ENV_VAR = "METACLAW_WORKSPACE_ROOT"
    SECONDARY_WORKSPACE_ROOT_ENV_VAR = "METAXY_WORKSPACE_ROOT"
    NAMESPACE_MARKERS = ("wmc", "mxy")
    FORMAL_PROJECT_DIRS = ("bin", "data", "docs", "lib", "tests")
    PROJECT_SUBDIR_MARKERS = ("bin", "lib", "tests", "ext", "docs", "data")
    ROOT_POLICY_FILENAME = "workspace_root_policy.json"
    VALID_CATALOG_CATEGORIES = ("doc", "manifest", None)
    DEFAULT_ROOT_POLICY_ENTRIES: Tuple[Dict[str, Any], ...] = (
        {
            "name": "AGENTS.md",
            "mode_b_allowed": True,
            "catalog_category": "doc",
            "inventory_governance": True,
        },
        {
            "name": "DESIGN.md",
            "mode_b_allowed": True,
            "catalog_category": "doc",
            "inventory_governance": True,
        },
        {
            "name": "DECISIONS.md",
            "mode_b_allowed": True,
            "catalog_category": "doc",
            "inventory_governance": True,
        },
        {
            "name": "Makefile",
            "mode_b_allowed": True,
            "catalog_category": "manifest",
            "inventory_governance": True,
        },
        {
            "name": ".Makefile.inherit",
            "mode_b_allowed": True,
            "catalog_category": "manifest",
            "inventory_governance": True,
        },
        {
            "name": ".gitignore",
            "mode_b_allowed": True,
            "catalog_category": None,
            "inventory_governance": True,
        },
        {
            "name": "Dockerfile",
            "mode_b_allowed": True,
            "catalog_category": "manifest",
            "inventory_governance": True,
        },
        {
            "name": "project_state.json",
            "mode_b_allowed": True,
            "catalog_category": "manifest",
            "inventory_governance": False,
        },
        {
            "name": "WORKSPACE_CLI.md",
            "mode_b_allowed": True,
            "catalog_category": "doc",
            "inventory_governance": True,
        },
        {
            "name": "WORKSPACE_INTERFACE.md",
            "mode_b_allowed": True,
            "catalog_category": None,
            "inventory_governance": False,
        },
        {
            "name": "WORKSPACE_INVENTORY.md",
            "mode_b_allowed": True,
            "catalog_category": None,
            "inventory_governance": False,
        },
        {
            "name": "LICENSE",
            "mode_b_allowed": True,
            "catalog_category": None,
            "inventory_governance": True,
        },
        {
            "name": "README.md",
            "mode_b_allowed": True,
            "catalog_category": "doc",
            "inventory_governance": True,
        },
    )
    _ROOT_POLICY_CACHE: Dict[Path, Tuple[int, int, Tuple[Dict[str, Any], ...]]] = {}

    def __init__(
        self,
        anchor_file: Optional[str | Path] = None,
        projects_root: Optional[str | Path] = None,
        project_name: Optional[str | Path] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> None:
        """Resolve PROJECTS_ROOT and project_root via anchor, env, or explicit root."""
        self._environ: Optional[Dict[str, str]] = (
            dict(environ) if environ is not None else None
        )
        self.projects_root: Path = self.resolveWorkspaceRoot(
            anchor_file=anchor_file,
            projects_root=projects_root,
            environ=environ,
        )

        inferred_proj = str(project_name) if project_name is not None else None
        if inferred_proj is None and anchor_file is not None:
            try:
                rel = Path(anchor_file).resolve().relative_to(self.projects_root)
                if len(rel.parts) >= 2 and rel.parts[0] != "bin":
                    inferred_proj = rel.parts[0]
            except ValueError:
                inferred_proj = None

        default_core = (
            "core" if (self.projects_root / "core").is_dir() else "common"
        )
        self.project_name: str = inferred_proj or default_core
        self.project_root: Path = self.projects_root / self.project_name

    @classmethod
    def _inferMarkedRoot(cls, anchor_file: Path) -> Optional[Path]:
        """Return workspace root when anchor_file sits inside a workspace marker."""
        resolved = Path(anchor_file).expanduser().resolve()
        parts = resolved.parts
        for idx in range(len(parts) - 1, 0, -1):
            if (
                parts[idx] in cls.PROJECT_SUBDIR_MARKERS
                and not any(ns in parts[ : idx] for ns in cls.NAMESPACE_MARKERS)
            ):
                cand = Path(*parts[ : idx])
                if (cand / "pyvenv.cfg").is_file():
                    continue
                if parts[idx] == "bin" and not (cand / "lib").is_dir():
                    if (
                        (cand / "core").is_dir()
                        or (cand / "common").is_dir()
                        or (cand / "AGENTS.md").is_file()
                        or bool(cls.discoverFormalProjects(cand))
                    ):
                        return cand
                return cand.parent
        return None

    @classmethod
    def inferProjectsRoot(cls, anchor_file: Path) -> Path:
        """Walk upward from anchor_file inside <proj>/{bin,lib,tests} to root."""
        marked = cls._inferMarkedRoot(anchor_file)
        if marked is not None:
            return marked
        resolved = Path(anchor_file).expanduser().resolve()
        if len(resolved.parts) > 5:
            return resolved.parents[5]
        return resolved.parent

    @classmethod
    def resolveWorkspaceRoot(
        cls,
        anchor_file: Optional[str | Path] = None,
        projects_root: Optional[str | Path] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> Path:
        """Resolve PROJECTS_ROOT honoring explicit root, in-tree anchor, and env."""
        if projects_root is not None:
            return Path(projects_root).expanduser().resolve()
        if anchor_file is not None:
            marked = cls._inferMarkedRoot(Path(anchor_file))
            if marked is not None:
                return marked
        env_map = os.environ if environ is None else environ
        for env_key in (
            cls.WORKSPACE_ROOT_ENV_VAR,
            cls.SECONDARY_WORKSPACE_ROOT_ENV_VAR,
        ):
            raw_env = str(env_map.get(env_key) or "").strip()
            if raw_env:
                env_root = Path(raw_env).expanduser().resolve()
                if env_root.is_dir():
                    return env_root
        if anchor_file is not None:
            self_marked = cls._inferMarkedRoot(Path(__file__))
            if self_marked is not None:
                return self_marked
            return cls.inferProjectsRoot(Path(anchor_file))
        return cls.inferProjectsRoot(Path(__file__))

    @classmethod
    def discoverFormalProjects(cls, projects_root: Path) -> List[str]:
        """Return sorted non-symlink child projects with formal subdirs."""
        root = Path(projects_root).expanduser().resolve()
        if not root.is_dir():
            return []
        found: List[str] = []
        for child in sorted(root.iterdir(), key=lambda p: p.name):
            if (
                child.is_symlink()
                or not child.is_dir()
                or child.name.startswith((".", "_"))
            ):
                continue
            if all((child / req).is_dir() for req in cls.FORMAL_PROJECT_DIRS):
                found.append(child.name)
        return found

    @classmethod
    def clearRootPolicyCache(cls) -> None:
        """Clear the in-memory workspace_root_policy.json mtime cache."""
        cls._ROOT_POLICY_CACHE.clear()

    @classmethod
    def _resolveRootPolicyPath(
        cls,
        projects_root: Optional[Path] = None,
        policy_path: Optional[Path] = None,
    ) -> Path:
        """Resolve override or canonical core/common workspace_root_policy.json."""
        if policy_path is not None:
            return Path(policy_path).expanduser().resolve()
        if projects_root is not None:
            root = Path(projects_root).expanduser().resolve()
            for core_dir in ("core", "common"):
                cand = root / core_dir / "data" / cls.ROOT_POLICY_FILENAME
                if cand.is_file():
                    return cand
        repo_root = cls.resolveWorkspaceRoot()
        for core_dir in ("core", "common"):
            cand = repo_root / core_dir / "data" / cls.ROOT_POLICY_FILENAME
            if cand.is_file():
                return cand
        fallback_dir = "core" if (repo_root / "core").is_dir() else "common"
        return repo_root / fallback_dir / "data" / cls.ROOT_POLICY_FILENAME

    @classmethod
    def _validateRootPolicyEntry(
        cls, raw_entry: Any, seen_names: set
    ) -> Dict[str, Any]:
        """Validate one workspace_root_policy.json file entry dictionary."""
        if not isinstance(raw_entry, dict):
            raise ValueError("Root policy entry must be a JSON object")
        name = str(raw_entry.get("name") or "").strip()
        if not name or "/" in name or "\\" in name or name in (".", ".."):
            raise ValueError(f"Invalid root policy filename: {name!r}")
        if name in seen_names:
            raise ValueError(f"Duplicate root policy filename: {name}")
        mode_b = raw_entry.get("mode_b_allowed")
        inv_gov = raw_entry.get("inventory_governance")
        cat = raw_entry.get("catalog_category")
        if not isinstance(mode_b, bool):
            raise ValueError(f"mode_b_allowed must be bool for {name}")
        if not isinstance(inv_gov, bool):
            raise ValueError(f"inventory_governance must be bool for {name}")
        if cat not in cls.VALID_CATALOG_CATEGORIES:
            raise ValueError(f"Invalid catalog_category {cat!r} for {name}")
        seen_names.add(name)
        return {
            "name": name,
            "mode_b_allowed": mode_b,
            "catalog_category": cat,
            "inventory_governance": inv_gov,
        }

    @classmethod
    def loadRootPolicy(
        cls,
        projects_root: Optional[Path] = None,
        policy_path: Optional[Path] = None,
    ) -> Tuple[Dict[str, Any], ...]:
        """Load, validate, and mtime-cache workspace_root_policy.json entries."""
        target = cls._resolveRootPolicyPath(projects_root, policy_path)
        if not target.is_file():
            if policy_path is not None:
                raise FileNotFoundError(
                    f"Workspace root policy not found: {target}"
                )
            return tuple(dict(item) for item in cls.DEFAULT_ROOT_POLICY_ENTRIES)
        st = target.stat()
        cached = cls._ROOT_POLICY_CACHE.get(target)
        if (
            cached is not None
            and cached[0] == st.st_mtime_ns
            and cached[1] == st.st_size
        ):
            return tuple(dict(item) for item in cached[2])

        payload = json.loads(target.read_text(encoding="utf-8"))
        raw_files = payload.get("files") if isinstance(payload, dict) else None
        if not isinstance(raw_files, list) or not raw_files:
            raise ValueError(f"Invalid workspace_root_policy.json in {target}")
        seen: set = set()
        entries = tuple(
            cls._validateRootPolicyEntry(item, seen) for item in raw_files
        )
        cls._ROOT_POLICY_CACHE[target] = (st.st_mtime_ns, st.st_size, entries)
        return tuple(dict(item) for item in entries)

    @classmethod
    def rootModeBFiles(
        cls, projects_root: Optional[Path] = None
    ) -> Tuple[str, ...]:
        """Return ordered root filenames permitted in Mode B reads and writes."""
        entries = cls.loadRootPolicy(projects_root=projects_root)
        allowed = [e["name"] for e in entries if e["mode_b_allowed"]]
        defined_names = {e["name"] for e in entries}
        if "WORKSPACE_CLI.md" not in defined_names:
            allowed.append("WORKSPACE_CLI.md")
        return tuple(allowed)

    @classmethod
    def rootGovernanceFiles(
        cls, projects_root: Optional[Path] = None
    ) -> Tuple[str, ...]:
        """Return ordered root governance and build filenames for inventories."""
        return tuple(
            e["name"]
            for e in cls.loadRootPolicy(projects_root=projects_root)
            if e["inventory_governance"]
        )

    @classmethod
    def rootCatalogFiles(
        cls,
        category: Optional[str] = None,
        projects_root: Optional[Path] = None,
    ) -> Tuple[Tuple[str, str], ...]:
        """Return ordered (filename, category) pairs for root catalog entries."""
        if category is not None and category not in ("doc", "manifest"):
            raise ValueError(f"Unsupported root catalog category: {category!r}")
        pairs: List[Tuple[str, str], ...] = []  # type: ignore[misc]
        for entry in cls.loadRootPolicy(projects_root=projects_root):
            cat = entry["catalog_category"]
            if cat is None:
                continue
            if category is None or cat == category:
                pairs.append((entry["name"], cat))
        return tuple(pairs)

    def engineDataDir(self) -> Path:
        """Return <project>/data engine directory."""
        return self.project_root / "data"

    def localConfigDir(
        self, rel: str = "", require_overlay: bool = False
    ) -> Path:
        """Return workspace config/local directory or contained child path."""
        clean = str(rel or "").strip().lstrip("/")
        if require_overlay:
            rel_full = f"config/local/{clean}" if clean else "config/local"
            cand, _root, err = LocalOverlayResolver.resolveAllowedTarget(
                self.projects_root,
                rel_full,
                environ=self._environ,
                allow_dir_root=not bool(clean),
            )
            if err is not None or cand is None:
                raise ValueError(err or f"Path escapes config/local: {rel!r}")
            return cand
        base = (self.projects_root / "config" / "local").resolve()
        if not clean:
            return base
        resolved = self.resolveContainedPath(base, clean)
        if resolved is None:
            raise ValueError(f"Path escapes config/local: {rel!r}")
        return resolved

    def localDataDir(
        self,
        rel: str = "",
        project_name: Optional[str] = None,
        require_overlay: bool = False,
    ) -> Path:
        """Return project data/local directory or contained child path."""
        proj = str(project_name or self.project_name).strip()
        if not proj or "/" in proj or "\\" in proj or proj in (".", ".."):
            raise ValueError(f"Invalid project_name: {project_name!r}")
        clean = str(rel or "").strip().lstrip("/")
        if require_overlay:
            rel_full = (
                f"{proj}/data/local/{clean}" if clean else f"{proj}/data/local"
            )
            cand, _root, err = LocalOverlayResolver.resolveAllowedTarget(
                self.projects_root,
                rel_full,
                environ=self._environ,
                allow_dir_root=not bool(clean),
            )
            if err is not None or cand is None:
                raise ValueError(err or f"Path escapes data/local: {rel!r}")
            return cand
        base = (self.projects_root / proj / "data" / "local").resolve()
        if not clean:
            return base
        resolved = self.resolveContainedPath(base, clean)
        if resolved is None:
            raise ValueError(f"Path escapes data/local: {rel!r}")
        return resolved

    def resolveOverlayRoot(self) -> Path:
        """Resolve the private local overlay root for this workspace."""
        return LocalOverlayResolver.resolveOverlayRoot(
            self.projects_root, environ=self._environ
        )

    local_config_dir = localConfigDir
    local_data_dir = localDataDir

    def formatRel(self, path: Path) -> str:
        """Format path relative to projects_root or active local overlay."""
        rel = LocalOverlayResolver.formatRel(
            self.projects_root, path, environ=self._environ
        )
        return rel if rel is not None else str(path)

    @staticmethod
    def resolveContainedPath(base_root: Path, rel_str: str) -> Optional[Path]:
        """Resolve rel_str inside base_root; return None on empty or escape."""
        cleaned = str(rel_str or "").strip().lstrip("/")
        if not cleaned or "\x00" in cleaned or "\\" in cleaned:
            return None
        resolved_base = Path(base_root).expanduser().resolve()
        candidate = (resolved_base / cleaned).resolve()
        try:
            rel = candidate.relative_to(resolved_base)
            if not rel.parts:
                return None
            return candidate
        except ValueError:
            return None

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    infer_projects_root = inferProjectsRoot
    discover_formal_projects = discoverFormalProjects
    clear_root_policy_cache = clearRootPolicyCache
    _resolve_root_policy_path = _resolveRootPolicyPath
    _validate_root_policy_entry = _validateRootPolicyEntry
    load_root_policy = loadRootPolicy
    root_mode_b_files = rootModeBFiles
    root_governance_files = rootGovernanceFiles
    root_catalog_files = rootCatalogFiles
    engine_data_dir = engineDataDir
    format_rel = formatRel
    resolve_contained_path = resolveContainedPath
    resolve_workspace_root = resolveWorkspaceRoot
