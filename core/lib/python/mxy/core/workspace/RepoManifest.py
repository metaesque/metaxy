"""Split public and private repository manifest loader and registry."""

"""Split public and private repository manifest loader and registry."""

import json
import re
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Tuple

from .AtomicFileWriter import AtomicFileWriter
from .BaseWorkspacePaths import BaseWorkspacePaths
from .LocalOverlayResolver import LocalOverlayResolver


class RepoManifest:
    """Loads, merges, validates, and updates split public and local repo manifests."""

    SCHEMA_VERSION = 1
    DEFAULT_PUBLIC_OWNER = "metaesque"
    PUBLIC_MANIFEST_REL = "config/repos.json"
    LOCAL_MANIFEST_REL = "config/local/repos.json"
    VALID_VISIBILITIES: Tuple[str, ...] = ("public", "private")
    SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,63}$")

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        public_path: Optional[str | Path] = None,
        local_path: Optional[str | Path] = None,
    ) -> None:
        """Bind workspace root and public/local manifest file paths."""
        self.paths = BaseWorkspacePaths(
            anchor_file=__file__,
            projects_root=projects_root,
        )
        self.projects_root: Path = self.paths.projects_root
        self.public_path: Path = (
            Path(public_path).expanduser()
            if public_path is not None
            else (self.projects_root / self.PUBLIC_MANIFEST_REL)
        )
        self.local_path: Path = (
            Path(local_path).expanduser()
            if local_path is not None
            else (self.projects_root / self.LOCAL_MANIFEST_REL)
        )

    @classmethod
    def _validateSlug(
        cls, raw: Any, field: str, allow_dot: bool = False
    ) -> str:
        """Validate a safe repository or directory slug token."""
        val = str(raw or "").strip()
        if allow_dot and val == ".":
            return "."
        if not cls.SLUG_RE.match(val) or ".." in val:
            raise ValueError(f"Invalid {field} slug: {raw!r}")
        return val

    @classmethod
    def _validateRepoDir(cls, raw: Any, field: str) -> str:
        """Validate a repo dir slug or safe relative POSIX subpath."""
        val = str(raw or "").strip()
        if val == ".":
            return "."
        if not val or "\\" in val or val.startswith(("/", "~")):
            raise ValueError(f"Invalid {field} slug: {raw!r}")
        parts = [p for p in val.strip("/").split("/")]
        if not parts or any(p in ("", ".", "..") for p in parts):
            raise ValueError(f"Invalid {field} slug: {raw!r}")
        return "/".join(cls._validateSlug(p, field) for p in parts)

    @classmethod
    def _validateStrList(
        cls, raw: Any, field: str, slugs_only: bool = False
    ) -> List[str]:
        """Validate an optional list of non-empty strings or slugs."""
        if raw is None:
            return []
        if not isinstance(raw, (list, tuple)):
            raise ValueError(f"{field} must be a list")
        out: List[str] = []
        for item in raw:
            val = (
                cls._validateSlug(item, field)
                if slugs_only
                else str(item or "").strip()
            )
            if val and val not in out:
                out.append(val)
        return out

    @classmethod
    def _normalizeEntry(
        cls, raw: Mapping[str, Any], source: str = "public"
    ) -> Dict[str, Any]:
        """Validate and normalize one repository manifest entry dict."""
        if not isinstance(raw, Mapping):
            raise ValueError("Repository entry must be a JSON object")
        repo_id = cls._validateSlug(raw.get("id"), "id")
        cur_dir = cls._validateRepoDir(
            raw.get("dir", "." if repo_id == "metaxy" else repo_id),
            "dir",
        )
        tgt_dir = cls._validateRepoDir(
            raw.get("target_dir", cur_dir),
            "target_dir",
        )
        vis = str(raw.get("visibility") or "public").strip().lower()
        if vis not in cls.VALID_VISIBILITIES:
            raise ValueError(f"Invalid visibility for {repo_id}: {vis!r}")
        owner = cls._validateSlug(
            raw.get("owner") or cls.DEFAULT_PUBLIC_OWNER, "owner"
        )
        repo_name = cls._validateSlug(raw.get("repo") or repo_id, "repo")
        ssh_host = str(raw.get("ssh_host") or f"{owner}.ssh").strip()
        remote = str(
            raw.get("remote_url") or f"git@{ssh_host}:{owner}/{repo_name}.git"
        ).strip()
        default_lic = "Apache-2.0" if vis == "public" else "Proprietary"
        raw_ports = raw.get("ports") or []
        if not isinstance(raw_ports, (list, tuple)):
            raise ValueError(f"ports must be a list for {repo_id}")
        ports = [int(p) for p in raw_ports]
        bundled = cls._validateStrList(
            raw.get("bundled_dirs"), "bundled_dirs", slugs_only=True
        )
        tgt_bundled = cls._validateStrList(
            raw.get("target_bundled_dirs"),
            "target_bundled_dirs",
            slugs_only=True,
        )
        if cur_dir == "." and not bundled:
            bundled = ["common"]
        if cur_dir == "." and not tgt_bundled:
            tgt_bundled = ["core"]
        return {
            "id": repo_id,
            "dir": cur_dir,
            "target_dir": tgt_dir,
            "bundled_dirs": bundled,
            "target_bundled_dirs": tgt_bundled,
            "owner": owner,
            "repo": repo_name,
            "visibility": vis,
            "license": str(raw.get("license") or default_lic).strip(),
            "ssh_host": ssh_host,
            "remote_url": remote,
            "package": str(raw.get("package") or "").strip(),
            "cli": cls._validateStrList(raw.get("cli"), "cli"),
            "ports": ports,
            "required": bool(raw.get("required", cur_dir == ".")),
            "lfs_patterns": cls._validateStrList(
                raw.get("lfs_patterns"), "lfs_patterns"
            ),
            "source": source,
        }

    @staticmethod
    def _serializeEntry(entry: Mapping[str, Any]) -> Dict[str, Any]:
        """Strip runtime source key prior to JSON persistence."""
        return {k: v for k, v in entry.items() if k != "source"}

    @classmethod
    def _readManifest(
        cls, path: Path, source: str, allow_leak_policy: bool = False
    ) -> Dict[str, Any]:
        """Read and validate one public or local repos.json file."""
        default: Dict[str, Any] = {"schema_version": cls.SCHEMA_VERSION}
        if source == "public":
            default["public_owner"] = cls.DEFAULT_PUBLIC_OWNER
        if allow_leak_policy:
            default["leak_policy"] = {}
        default["repos"] = []
        if not path.is_file():
            return default
        payload = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(payload, Mapping) or not isinstance(
            payload.get("repos"), list
        ):
            raise ValueError(f"Invalid repo manifest schema in {path}")
        seen_ids: set[str] = set()
        repos: List[Dict[str, Any]] = []
        for raw_item in payload["repos"]:
            norm = cls._normalizeEntry(raw_item, source=source)
            if norm["id"] in seen_ids:
                raise ValueError(f"Duplicate repo id {norm['id']} in {path}")
            seen_ids.add(norm["id"])
            repos.append(norm)
        out = dict(default)
        if source == "public" and payload.get("public_owner"):
            out["public_owner"] = cls._validateSlug(
                payload["public_owner"], "public_owner"
            )
        if allow_leak_policy and isinstance(payload.get("leak_policy"), Mapping):
            out["leak_policy"] = dict(payload["leak_policy"])
        out["repos"] = repos
        return out

    def loadPublic(self) -> Dict[str, Any]:
        """Load tracked public config/repos.json manifest."""
        return self._readManifest(self.public_path, source="public")

    def loadLocal(self) -> Dict[str, Any]:
        """Load gitignored private config/local/repos.json manifest if present."""
        return self._readManifest(
            self.local_path, source="local", allow_leak_policy=True
        )

    def loadLeakPolicy(self) -> Dict[str, Any]:
        """Return merged local leak_policy rules and private repository slugs."""
        local_doc = self.loadLocal()
        raw_pol = local_doc.get("leak_policy") or {}
        priv_slugs: List[str] = []
        priv_owners: List[str] = list(
            self._validateStrList(raw_pol.get("tier_a_owners"), "tier_a_owners")
        )
        excluded = self._validateStrList(
            raw_pol.get("tier_a_path_exclude"), "tier_a_path_exclude"
        )
        excluded_low = {tok.lower() for tok in excluded}
        for entry in local_doc["repos"]:
            if entry["owner"] not in priv_owners:
                priv_owners.append(entry["owner"])
            for key in ("id", "dir", "target_dir"):
                val = entry[key]
                if (
                    val != "."
                    and val.lower() not in excluded_low
                    and val not in priv_slugs
                ):
                    priv_slugs.append(val)
        path_tokens = [
            tok
            for tok in self._validateStrList(
                raw_pol.get("tier_a_path_tokens"), "tier_a_path_tokens"
            )
            if tok.lower() not in excluded_low
        ]
        for slug in priv_slugs:
            if slug not in path_tokens:
                path_tokens.append(slug)
        deferred = [
            p.strip().replace("\\", "/").lstrip("./")
            for p in self._validateStrList(
                raw_pol.get("tier_b_deferred_paths"), "tier_b_deferred_paths"
            )
            if p.strip().replace("\\", "/").lstrip("./")
        ]
        return {
            "tier_a_owners": priv_owners,
            "tier_a_path_tokens": path_tokens,
            "tier_a_path_exclude": excluded,
            "tier_b_deferred_paths": deferred,
            "tier_b_tokens": self._validateStrList(
                raw_pol.get("tier_b_tokens"), "tier_b_tokens"
            ),
        }

    def resolveRepoDir(self, entry: Mapping[str, Any]) -> Optional[Path]:
        """Resolve existing workspace, symlinked, or overlay repo directory."""
        cur_dir = str(entry.get("dir") or "").strip()
        tgt_dir = str(entry.get("target_dir") or cur_dir).strip()
        if cur_dir == ".":
            cands = [
                *(entry.get("bundled_dirs") or ()),
                *(entry.get("target_bundled_dirs") or ()),
            ] or ["common", "core"]
            if any((self.projects_root / sub).is_dir() for sub in cands):
                return self.projects_root
            return None
        rel_cands = [cur_dir] if cur_dir else []
        if tgt_dir and tgt_dir not in rel_cands:
            rel_cands.append(tgt_dir)
        for rel in rel_cands:
            cand = self.projects_root / rel
            if cand.is_dir():
                return cand.resolve()
        ov_root = LocalOverlayResolver.resolveOverlayRoot(self.projects_root)
        if ov_root.is_dir():
            for rel in rel_cands:
                ov_cand = ov_root / rel
                if ov_cand.is_dir():
                    return ov_cand.resolve()
        return None

    def isRepoPresent(self, entry: Mapping[str, Any]) -> bool:
        """Return True when the repo directory or bundled core exists on disk."""
        return self.resolveRepoDir(entry) is not None

    def listRepos(
        self,
        visibility: Optional[str] = None,
        present_only: bool = False,
    ) -> List[Dict[str, Any]]:
        """Return public and local repo entries merged by repo id."""
        if visibility is not None and visibility not in self.VALID_VISIBILITIES:
            raise ValueError(f"Unsupported visibility filter: {visibility!r}")
        by_id: Dict[str, Dict[str, Any]] = {}
        order: List[str] = []
        for entry in self.loadPublic()["repos"]:
            by_id[entry["id"]] = dict(entry)
            order.append(entry["id"])
        for entry in self.loadLocal()["repos"]:
            repo_id = entry["id"]
            if repo_id not in by_id:
                order.append(repo_id)
            by_id[repo_id] = dict(entry)
        merged: List[Dict[str, Any]] = []
        seen_dirs: set[str] = set()
        for repo_id in order:
            entry = by_id[repo_id]
            if entry["dir"] != "." and entry["dir"] in seen_dirs:
                raise ValueError(
                    f"Duplicate repo dir across public/local: {entry['dir']}"
                )
            if entry["dir"] != ".":
                seen_dirs.add(entry["dir"])
            if visibility is not None and entry["visibility"] != visibility:
                continue
            if present_only and not self.isRepoPresent(entry):
                continue
            merged.append(entry)
        return merged

    def getRepo(self, identifier: str) -> Optional[Dict[str, Any]]:
        """Resolve one repo by id, dir, target_dir, or root bundled dir."""
        clean = str(identifier or "").strip().strip("/")
        if not clean:
            return None
        repos = self.listRepos()
        for entry in repos:
            if clean in (entry["id"], entry["dir"], entry["target_dir"]):
                return entry
        for entry in repos:
            if clean in entry["bundled_dirs"] or clean in entry["target_bundled_dirs"]:
                return entry
        return None

    def registerRepo(
        self, entry: Mapping[str, Any], local: Optional[bool] = None
    ) -> Dict[str, Any]:
        """Register or update a repo entry in public or local repos.json."""
        tentative = self._normalizeEntry(entry, source="public")
        use_local = (
            bool(local)
            if local is not None
            else (tentative["visibility"] == "private")
        )
        src = "local" if use_local else "public"
        norm = self._normalizeEntry(entry, source=src)
        pub_doc = self.loadPublic()
        loc_doc = self.loadLocal()
        pub_owner = pub_doc.get("public_owner") or self.DEFAULT_PUBLIC_OWNER
        if not use_local:
            if norm["visibility"] != "public":
                raise ValueError(
                    "Private repository must be registered in config/local/repos.json"
                )
            if norm["owner"] != pub_owner:
                raise ValueError(
                    f"Owner {norm['owner']!r} differs from public_owner {pub_owner!r}"
                )
        other_repos = pub_doc["repos"] if use_local else loc_doc["repos"]
        if any(r["id"] == norm["id"] for r in other_repos):
            raise ValueError(
                f"Repo {norm['id']!r} already exists in the opposite manifest"
            )
        target_doc = loc_doc if use_local else pub_doc
        target_path = self.local_path if use_local else self.public_path
        updated = [
            self._serializeEntry(r)
            for r in target_doc["repos"]
            if r["id"] != norm["id"]
        ]
        updated.append(self._serializeEntry(norm))
        payload: Dict[str, Any] = {
            "schema_version": self.SCHEMA_VERSION,
        }
        if not use_local:
            payload["public_owner"] = pub_owner
        elif target_doc.get("leak_policy"):
            payload["leak_policy"] = target_doc["leak_policy"]
        payload["repos"] = updated
        target_path.parent.mkdir(parents=True, exist_ok=True)
        AtomicFileWriter.writeJsonAtomic(target_path, payload, indent=2)
        return norm

    def unregisterRepo(
        self, identifier: str, local: Optional[bool] = None
    ) -> Dict[str, Any]:
        """Remove a repository entry matching identifier from public or local."""
        clean = str(identifier or "").strip().strip("/")
        if not clean:
            raise ValueError("Repository identifier is required")
        targets: List[Tuple[str, Path, Dict[str, Any]]] = []
        if local is not True and self.public_path.is_file():
            targets.append(("public", self.public_path, self.loadPublic()))
        if local is not False and self.local_path.is_file():
            targets.append(("local", self.local_path, self.loadLocal()))
        for src, path, doc in targets:
            kept: List[Dict[str, Any]] = []
            removed_id: Optional[str] = None
            for item in doc["repos"]:
                if removed_id is None and clean in (
                    item["id"],
                    item["dir"],
                    item["target_dir"],
                ):
                    removed_id = item["id"]
                    continue
                kept.append(self._serializeEntry(item))
            if removed_id is not None:
                payload: Dict[str, Any] = {
                    "schema_version": self.SCHEMA_VERSION,
                }
                if src == "public":
                    payload["public_owner"] = (
                        doc.get("public_owner") or self.DEFAULT_PUBLIC_OWNER
                    )
                elif doc.get("leak_policy"):
                    payload["leak_policy"] = doc["leak_policy"]
                payload["repos"] = kept
                AtomicFileWriter.writeJsonAtomic(path, payload, indent=2)
                return {"removed": True, "id": removed_id, "source": src}
        return {"removed": False, "id": clean, "source": None}

    def verifyScale(self, strict_registered: bool = False) -> Dict[str, Any]:
        """Verify OPSEC split and arbitrary 1..N project subset readiness."""
        errors: List[str] = []
        if not self.public_path.is_file():
            errors.append(f"Missing public manifest: {self.public_path}")
        has_core = (self.projects_root / "common").is_dir() or (
            self.projects_root / "core"
        ).is_dir()
        if not has_core:
            errors.append("Workspace requires common/ or core/ directory.")
        pub_doc = self.loadPublic()
        pub_owner = pub_doc.get("public_owner") or self.DEFAULT_PUBLIC_OWNER
        for item in pub_doc["repos"]:
            if item["visibility"] != "public" or item["owner"] != pub_owner:
                errors.append(
                    f"Non-public repo leaked in config/repos.json: {item['id']}"
                )
        repos = self.listRepos()
        present_ids: List[str] = []
        absent_optional_ids: List[str] = []
        known_dirs: set[str] = set()
        for item in repos:
            for d_name in (
                item["dir"],
                item["target_dir"],
                *item["bundled_dirs"],
                *item["target_bundled_dirs"],
            ):
                if d_name and d_name != ".":
                    known_dirs.add(d_name)
            if self.isRepoPresent(item):
                present_ids.append(item["id"])
            elif item["required"]:
                errors.append(f"Required repository absent: {item['id']}")
            else:
                absent_optional_ids.append(item["id"])
        formal = BaseWorkspacePaths.discoverFormalProjects(self.projects_root)
        unregistered = [d for d in formal if d not in known_dirs]
        if strict_registered and unregistered:
            errors.append(f"Unregistered formal projects: {unregistered}")
        return {
            "ok": len(errors) == 0,
            "present_ids": present_ids,
            "absent_optional_ids": absent_optional_ids,
            "unregistered_dirs": unregistered,
            "errors": errors,
        }
