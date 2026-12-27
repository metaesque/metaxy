"""Role-partitioned portal bundle stager and zero-rebuild GCS rsync publisher."""

import hashlib
import mimetypes
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from typing import (
    Any,
    Callable,
    Dict,
    List,
    Mapping,
    Optional,
    Sequence,
    Tuple,
)

from mxy.core import workspace  # AtomicFileWriter, BaseWorkspacePaths


class PortalBundlePublisher:
    """Stages role-scoped portal artifacts and syncs updates without rebuilds."""

    CATALOG_REL_PATH = "catalog/artifacts.json"
    STREAM_CHUNK_BYTES = 65536
    PASSTHROUGH_META_KEYS = (
        "gate",
        "category",
        "read_scope",
        "write_scope",
        "write_roles",
    )

    def __init__(
        self,
        target_uri: str | Path,
        gcp_project: str = "",
        gcloud_account: str = "",
        command_runner: Optional[
            Callable[[List[str]], Tuple[int, str, str]]
        ] = None,
        clock_fn: Callable[[], float] = time.time,
    ) -> None:
        """Bind destination gs:// URI or local dir and cross-account flags."""
        raw_target = str(target_uri or "").strip()
        if not raw_target:
            raise ValueError("target_uri cannot be empty.")
        self.target_uri: str = (
            raw_target.rstrip("/")
            if raw_target.startswith("gs://")
            else raw_target
        )
        self.is_gcs: bool = self.target_uri.startswith("gs://")
        self.gcp_project: str = str(gcp_project or "").strip()
        self.gcloud_account: str = str(gcloud_account or "").strip()
        self._command_runner = command_runner or self._defaultCommandRunner
        self._clock_fn = clock_fn

    @staticmethod
    def _defaultCommandRunner(cmd: List[str]) -> Tuple[int, str, str]:
        """Run gcloud storage rsync in a neutral temp working directory."""
        proc = subprocess.run(
            cmd,
            cwd=tempfile.gettempdir(),
            capture_output=True,
            text=True,
            timeout=300.0,
            check=False,
        )
        return int(proc.returncode), proc.stdout or "", proc.stderr or ""

    @staticmethod
    def _clearStagingTree(stage_root: Path) -> None:
        """Remove existing children inside stage_root without following links."""
        if stage_root.is_symlink():
            stage_root.unlink()
            return
        if not stage_root.exists():
            return
        for walk_root, dir_names, file_names in os.walk(
            stage_root, topdown=False, followlinks=False
        ):
            base = Path(walk_root)
            for fname in file_names:
                (base / fname).unlink(missing_ok=True)
            for dname in dir_names:
                cand = base / dname
                if cand.is_symlink():
                    cand.unlink(missing_ok=True)
                else:
                    cand.rmdir()

    @classmethod
    def computeFileSha256(cls, file_path: Path) -> Tuple[str, int]:
        """Stream file_path in fixed chunks and return (sha256_hex, size)."""
        hasher = hashlib.sha256()
        total_bytes = 0
        with Path(file_path).open("rb") as fh:
            while True:
                chunk = fh.read(cls.STREAM_CHUNK_BYTES)
                if not chunk:
                    break
                hasher.update(chunk)
                total_bytes += len(chunk)
        return hasher.hexdigest(), total_bytes

    @classmethod
    def _stageSingleArtifact(
        cls,
        stage_root: Path,
        idx: int,
        raw_spec: Mapping[str, Any],
    ) -> Dict[str, Any]:
        """Copy one role-scoped source file into stage_root and build row."""
        src_raw = raw_spec.get("source_path")
        if not src_raw:
            raise ValueError(
                f"Artifact entry #{idx} is missing 'source_path'."
            )
        src_path = Path(src_raw).expanduser().resolve()
        if not src_path.is_file():
            raise FileNotFoundError(
                f"Bundle artifact source does not exist: {src_path}"
            )

        roles = [
            str(r).strip().lower()
            for r in (raw_spec.get("roles") or ("public",))
            if str(r).strip()
        ]
        if not roles:
            raise ValueError(
                f"Artifact entry #{idx} must specify at least one role."
            )
        default_rel = f"{roles[0]}/{src_path.name}"
        rel_dest = str(
            raw_spec.get("dest_path") or raw_spec.get("path") or default_rel
        ).lstrip("/")
        dest_file = workspace.BaseWorkspacePaths.resolveContainedPath(
            stage_root, rel_dest
        )
        if dest_file is None or rel_dest == cls.CATALOG_REL_PATH:
            raise ValueError(
                f"Unsafe or reserved bundle destination path: {rel_dest!r}"
            )

        dest_file.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src_path, dest_file)
        sha256_hex, size_bytes = cls.computeFileSha256(dest_file)
        guessed_mime = (
            mimetypes.guess_type(dest_file.name)[0]
            or "application/octet-stream"
        )
        entry: Dict[str, Any] = {
            "id": str(raw_spec.get("id") or Path(rel_dest).stem),
            "title": str(raw_spec.get("title") or dest_file.name),
            "path": rel_dest,
            "blob_key": rel_dest,
            "roles": roles,
            "size_bytes": size_bytes,
            "sha256": sha256_hex,
            "content_type": str(raw_spec.get("content_type") or guessed_mime),
        }
        for opt_key in cls.PASSTHROUGH_META_KEYS:
            if opt_key in raw_spec and raw_spec[opt_key] is not None:
                entry[opt_key] = raw_spec[opt_key]
        return entry

    def stageRoleBundles(
        self,
        staging_dir: Path,
        artifacts: Sequence[Mapping[str, Any]],
        bundle_version: str = "1.0.0",
    ) -> Dict[str, Any]:
        """Copy role-tagged files into staging_dir and write artifacts.json."""
        stage_root = Path(staging_dir).expanduser().resolve()
        self._clearStagingTree(stage_root)
        stage_root.mkdir(parents=True, exist_ok=True)

        catalog_rows = [
            self._stageSingleArtifact(stage_root, idx, spec)
            for idx, spec in enumerate(artifacts)
        ]
        manifest = {
            "schema_version": "1.0",
            "bundle_version": str(bundle_version or "1.0.0"),
            "published_at": int(self._clock_fn()),
            "artifact_count": len(catalog_rows),
            "total_bytes": sum(int(row["size_bytes"]) for row in catalog_rows),
            "artifacts": catalog_rows,
        }
        workspace.AtomicFileWriter.writeJsonAtomic(
            stage_root / self.CATALOG_REL_PATH, manifest
        )
        return manifest

    def buildRsyncCommand(
        self,
        source_dir: Path,
        dest_uri: Optional[str] = None,
        delete_unmatched: bool = True,
        checksums_only: bool = True,
    ) -> List[str]:
        """Build cross-account 'gcloud storage rsync --recursive' argv list."""
        target = str(dest_uri or self.target_uri).strip().rstrip("/")
        if not target.startswith("gs://"):
            raise ValueError(
                f"gcloud storage rsync requires a gs:// URI, got {target!r}"
            )
        cmd: List[str] = [
            "gcloud",
            "storage",
            "rsync",
            str(Path(source_dir).expanduser().resolve()),
            target,
            "--recursive",
            "--quiet",
        ]
        if checksums_only:
            cmd.append("--checksums-only")
        if delete_unmatched:
            cmd.append("--delete-unmatched-destination-objects")
        if self.gcp_project:
            cmd.extend(["--project", self.gcp_project])
        if self.gcloud_account:
            cmd.extend(["--account", self.gcloud_account])
        return cmd

    def publishStagedDir(
        self,
        staged_dir: Path,
        delete_unmatched: bool = True,
        dry_run: bool = False,
    ) -> Dict[str, Any]:
        """Sync a staged bundle directory to GCS via rsync or to local disk."""
        src_root = Path(staged_dir).expanduser().resolve()
        if not (src_root / self.CATALOG_REL_PATH).is_file():
            raise FileNotFoundError(
                f"Staged directory is missing {self.CATALOG_REL_PATH}: {src_root}"
            )

        if self.is_gcs:
            cmd = self.buildRsyncCommand(
                src_root, delete_unmatched=delete_unmatched
            )
            if dry_run:
                return {
                    "ok": True,
                    "dry_run": True,
                    "mode": "gcs_rsync",
                    "cmd": cmd,
                }
            rc, out_txt, err_txt = self._command_runner(cmd)
            if rc != 0:
                snippet = err_txt.strip()[:240]
                raise RuntimeError(
                    f"gcloud storage rsync failed (exit {rc}): {snippet}"
                )
            return {
                "ok": True,
                "dry_run": False,
                "mode": "gcs_rsync",
                "cmd": cmd,
                "stdout": out_txt,
            }

        dest_root = Path(self.target_uri).expanduser().resolve()
        if dry_run:
            return {
                "ok": True,
                "dry_run": True,
                "mode": "local_copy",
                "dest": str(dest_root),
            }

        dest_root.mkdir(parents=True, exist_ok=True)
        staged_rels = set()
        for src_item in sorted(src_root.rglob("*")):
            if not src_item.is_file():
                continue
            rel = src_item.relative_to(src_root).as_posix()
            staged_rels.add(rel)
            dst_item = dest_root / rel
            dst_item.parent.mkdir(parents=True, exist_ok=True)
            tmp = Path(f"{dst_item}.tmp")
            shutil.copy2(src_item, tmp)
            tmp.replace(dst_item)

        if delete_unmatched:
            for existing in sorted(dest_root.rglob("*")):
                if (
                    existing.is_file()
                    and existing.relative_to(dest_root).as_posix()
                    not in staged_rels
                ):
                    existing.unlink(missing_ok=True)

        return {
            "ok": True,
            "dry_run": False,
            "mode": "local_copy",
            "dest": str(dest_root),
            "synced_files": len(staged_rels),
        }

    def publishArtifacts(
        self,
        artifacts: Sequence[Mapping[str, Any]],
        staging_dir: Optional[Path] = None,
        bundle_version: str = "1.0.0",
        delete_unmatched: bool = True,
        dry_run: bool = False,
    ) -> Dict[str, Any]:
        """Stage role bundles and publish them without rebuilding Docker."""
        if staging_dir is not None:
            manifest = self.stageRoleBundles(
                staging_dir, artifacts, bundle_version
            )
            sync_res = self.publishStagedDir(
                staging_dir, delete_unmatched=delete_unmatched, dry_run=dry_run
            )
            return {**sync_res, "manifest": manifest}

        with tempfile.TemporaryDirectory() as td:
            temp_stage = Path(td).resolve() / "bundle_stage"
            manifest = self.stageRoleBundles(
                temp_stage, artifacts, bundle_version
            )
            sync_res = self.publishStagedDir(
                temp_stage, delete_unmatched=delete_unmatched, dry_run=dry_run
            )
            return {**sync_res, "manifest": manifest}

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    _default_command_runner = _defaultCommandRunner
    _clear_staging_tree = _clearStagingTree
    compute_file_sha256 = computeFileSha256
    _stage_single_artifact = _stageSingleArtifact
    stage_role_bundles = stageRoleBundles
    build_rsync_command = buildRsyncCommand
    publish_staged_dir = publishStagedDir
    publish_artifacts = publishArtifacts
