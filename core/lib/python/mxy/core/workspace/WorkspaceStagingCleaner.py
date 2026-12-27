"""Symlink-free staging cleaner rotating replaced project/data trees to .trash."""

import datetime
import os
import time
from pathlib import Path
from typing import Any, Callable, Dict, Optional, Tuple

from .BaseWorkspacePaths import BaseWorkspacePaths


class WorkspaceStagingCleaner:
    """Validates project/data depth >= 3 paths and rotates into data/.trash."""

    MIN_LEXICAL_DEPTH = 3
    TRASH_DIR_NAME = ".trash"

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        clock_fn: Callable[[], float] = time.time,
    ) -> None:
        """Bind resolved workspace root and clock seam without Path.cwd()."""
        base = BaseWorkspacePaths(
            anchor_file=__file__,
            projects_root=str(projects_root) if projects_root is not None else None,
        )
        self.projects_root: Path = base.projects_root
        self.clock_fn: Callable[[], float] = clock_fn
        self._seq: int = 0

    @classmethod
    def _rejectSymlinksInChain(cls, root: Path, lexical_target: Path) -> None:
        """Raise ValueError if root or any ancestor up to lexical_target links."""
        if root.is_symlink():
            raise ValueError(f"Workspace root cannot be a symlink: {root}")
        rel_parts = lexical_target.relative_to(root).parts
        cur = root
        for part in rel_parts:
            cur = cur / part
            if cur.is_symlink():
                raise ValueError(f"Symlink forbidden along staging path: {cur}")

    @classmethod
    def _rejectSymlinksInSubtree(cls, target_dir: Path) -> None:
        """Raise ValueError if any entry inside existing target_dir is a link."""
        if target_dir.is_symlink():
            raise ValueError(f"Symlink target forbidden: {target_dir}")
        if not target_dir.is_dir():
            return
        for walk_root, dir_names, file_names in os.walk(
            target_dir, followlinks=False
        ):
            base_p = Path(walk_root)
            for name in (*dir_names, *file_names):
                cand = base_p / name
                if cand.is_symlink():
                    raise ValueError(
                        f"Symlink forbidden inside staging subtree: {cand}"
                    )

    def _parseLexicalTarget(
        self, raw_target: str | Path
    ) -> Tuple[Path, Tuple[str, ...], Path]:
        """Normalize raw_target lexically under projects_root and check depth."""
        raw_str = str(raw_target or "").strip()
        if not raw_str:
            raise ValueError("Staging target path must be non-empty.")
        raw_p = Path(raw_str)
        combined = (
            raw_p if raw_p.is_absolute() else (self.projects_root / raw_p)
        )
        lexical = Path(os.path.abspath(os.fspath(combined)))
        root_lex = Path(os.path.abspath(os.fspath(self.projects_root)))
        try:
            rel_parts = lexical.relative_to(root_lex).parts
        except ValueError as exc:
            raise ValueError(
                f"Target {lexical} escapes workspace root {root_lex}."
            ) from exc

        if len(rel_parts) < self.MIN_LEXICAL_DEPTH:
            raise ValueError(
                f"Target {'/'.join(rel_parts) or '.'} must have lexical depth "
                f">= {self.MIN_LEXICAL_DEPTH} inside <project>/data/<subdir>."
            )
        proj_name, data_seg, leaf_top = rel_parts[0], rel_parts[1], rel_parts[2]
        if proj_name.startswith((".", "_")) or data_seg != "data":
            raise ValueError(
                f"Target {'/'.join(rel_parts)} must reside strictly inside "
                "<project>/data/."
            )
        if (
            leaf_top == self.TRASH_DIR_NAME
            or self.TRASH_DIR_NAME in rel_parts[2:]
        ):
            raise ValueError(
                f"Target {'/'.join(rel_parts)} cannot target reserved "
                f"{self.TRASH_DIR_NAME} path."
            )
        proj_data_lex = root_lex / proj_name / "data"
        if not (root_lex / proj_name).is_dir():
            raise ValueError(
                f"Project directory does not exist: {root_lex / proj_name}"
            )
        return lexical, rel_parts, proj_data_lex

    def validateTarget(self, target_path: str | Path) -> Path:
        """Validate lexical depth >= 3 inside project/data with zero symlinks."""
        root_lex = Path(os.path.abspath(os.fspath(self.projects_root)))
        lexical, _parts, proj_data_lex = self._parseLexicalTarget(target_path)
        self._rejectSymlinksInChain(root_lex, lexical)
        resolved_data = proj_data_lex.resolve()
        resolved_target = lexical.resolve()
        try:
            rel_resolved = resolved_target.relative_to(resolved_data)
        except ValueError as exc:
            raise ValueError(
                f"Resolved target {resolved_target} escapes {resolved_data}."
            ) from exc
        if len(rel_resolved.parts) < 1:
            raise ValueError(
                f"Resolved target {resolved_target} cannot be the data root."
            )
        if lexical.exists():
            self._rejectSymlinksInSubtree(lexical)
        return resolved_target

    def trashDirFor(self, target_path: str | Path) -> Path:
        """Return validated project/data/.trash path for target_path."""
        root_lex = Path(os.path.abspath(os.fspath(self.projects_root)))
        _lexical, _parts, proj_data_lex = self._parseLexicalTarget(target_path)
        self._rejectSymlinksInChain(root_lex, proj_data_lex)
        trash_lex = proj_data_lex / self.TRASH_DIR_NAME
        if trash_lex.is_symlink():
            raise ValueError(f"Trash directory cannot be a symlink: {trash_lex}")
        return trash_lex.resolve()

    def _allocateTrashDestination(
        self, trash_dir: Path, leaf_name: str
    ) -> Path:
        """Allocate a collision-free destination path inside trash_dir."""
        now_dt = datetime.datetime.fromtimestamp(
            float(self.clock_fn()), tz=datetime.timezone.utc
        )
        stamp = now_dt.strftime("%Y%m%dT%H%M%SZ")
        safe_leaf = (
            "".join(
                ch if (ch.isalnum() or ch in ("-", "_", ".")) else "_"
                for ch in leaf_name
            ).strip(".")
            or "staged"
        )
        while True:
            self._seq += 1
            cand = trash_dir / f"{stamp}_{safe_leaf}_{os.getpid()}_{self._seq}"
            if not cand.exists() and not cand.is_symlink():
                return cand

    def rotateToTrash(self, target_path: str | Path) -> Optional[Path]:
        """Atomically move an existing project/data target into data/.trash."""
        resolved_target = self.validateTarget(target_path)
        if not resolved_target.exists():
            return None
        trash_dir = self.trashDirFor(target_path)
        trash_dir.mkdir(parents=True, exist_ok=True)
        if trash_dir.is_symlink():
            raise ValueError(f"Trash directory cannot be a symlink: {trash_dir}")
        dest = self._allocateTrashDestination(trash_dir, resolved_target.name)
        resolved_target.replace(dest)
        return dest

    def prepareCleanDir(self, target_path: str | Path) -> Dict[str, Any]:
        """Rotate any existing target into data/.trash and mkdir a clean dir."""
        resolved_target = self.validateTarget(target_path)
        trashed = self.rotateToTrash(target_path)
        resolved_target.mkdir(parents=True, exist_ok=True)
        return {
            "target": resolved_target,
            "trashed_to": trashed,
            "rotated": trashed is not None,
        }

    def replaceFromStaging(
        self, staging_path: str | Path, target_path: str | Path
    ) -> Dict[str, Any]:
        """Rotate existing target_path into .trash and move staging_path in."""
        resolved_stage = self.validateTarget(staging_path)
        resolved_target = self.validateTarget(target_path)
        if not resolved_stage.exists():
            raise FileNotFoundError(
                f"Staging source does not exist: {resolved_stage}"
            )
        if resolved_stage == resolved_target:
            raise ValueError(
                "staging_path and target_path must be distinct paths."
            )
        stage_trash = self.trashDirFor(staging_path)
        target_trash = self.trashDirFor(target_path)
        if stage_trash != target_trash:
            raise ValueError(
                "staging_path and target_path must belong to the same project."
            )

        trashed = self.rotateToTrash(target_path)
        resolved_target.parent.mkdir(parents=True, exist_ok=True)
        try:
            resolved_stage.replace(resolved_target)
        except Exception:
            if (
                trashed is not None
                and trashed.exists()
                and not resolved_target.exists()
            ):
                trashed.replace(resolved_target)
            raise
        return {
            "target": resolved_target,
            "staging": resolved_stage,
            "trashed_to": trashed,
            "rotated": trashed is not None,
        }

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    _reject_symlinks_in_chain = _rejectSymlinksInChain
    _reject_symlinks_in_subtree = _rejectSymlinksInSubtree
    _parse_lexical_target = _parseLexicalTarget
    validate_target = validateTarget
    trash_dir_for = trashDirFor
    _allocate_trash_destination = _allocateTrashDestination
    rotate_to_trash = rotateToTrash
    prepare_clean_dir = prepareCleanDir
    replace_from_staging = replaceFromStaging
