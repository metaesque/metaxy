"""Private local overlay root resolver and symlink containment helper."""

import os
from pathlib import Path
from typing import Mapping, Optional, Tuple


class LocalOverlayResolver:
    """Resolves private local overlay roots and validates overlay symlinks."""

    METAXY_ROOT_ENV = "METAXY_ROOT"
    METACLAW_PARENT_ENV = "METACLAW_PARENT"
    LOCAL_DIR_NAME = "local"

    @classmethod
    def resolveOverlayRoot(
        cls,
        projects_root: Path | str,
        environ: Optional[Mapping[str, str]] = None,
    ) -> Path:
        """Resolve overlay root via METAXY_ROOT, METACLAW_PARENT, or fallback."""
        env_map = os.environ if environ is None else environ
        for env_key in (cls.METAXY_ROOT_ENV, cls.METACLAW_PARENT_ENV):
            raw_val = str(env_map.get(env_key) or "").strip()
            if raw_val:
                return (Path(raw_val).expanduser() / cls.LOCAL_DIR_NAME).resolve()
        proj_root = Path(projects_root).expanduser().resolve()
        return (proj_root / ".." / ".." / ".." / cls.LOCAL_DIR_NAME).resolve()

    @classmethod
    def normalizeRelPath(cls, raw_rel_path: str) -> Optional[str]:
        """Normalize a workspace-relative POSIX path or return None if unsafe."""
        cleaned = str(raw_rel_path or "").strip()
        while cleaned.startswith("./"):
            cleaned = cleaned[2:].strip()
        if not cleaned or "\x00" in cleaned or "\\" in cleaned:
            return None
        if cleaned.startswith(("/", "~")):
            return None
        parts = cleaned.split("/")
        if any(part in ("", ".", "..") for part in parts):
            return None
        return "/".join(parts)

    @classmethod
    def isOverlayRelPath(
        cls, raw_rel_path: str, allow_dir_root: bool = False
    ) -> bool:
        """Return True for config/local/** or <project>/data/local/** paths."""
        norm = cls.normalizeRelPath(raw_rel_path)
        if norm is None:
            return False
        parts = norm.split("/")
        min_cfg = 2 if allow_dir_root else 3
        if len(parts) >= min_cfg and parts[0] == "config" and parts[1] == "local":
            return True
        min_proj = 3 if allow_dir_root else 4
        if (
            len(parts) >= min_proj
            and not parts[0].startswith(".")
            and parts[1] == "data"
            and parts[2] == "local"
        ):
            return True
        return False

    @classmethod
    def resolveAllowedTarget(
        cls,
        projects_root: Path | str,
        raw_rel_path: str,
        environ: Optional[Mapping[str, str]] = None,
        overlay_root: Optional[Path | str] = None,
        allow_dir_root: bool = False,
    ) -> Tuple[Optional[Path], Optional[Path], Optional[str]]:
        """Validate target inside projects_root or allowed overlay root."""
        proj_root = Path(projects_root).expanduser().resolve()
        norm = cls.normalizeRelPath(raw_rel_path)
        if norm is None:
            return None, None, f"Invalid workspace-relative path: {raw_rel_path}"
        cand = (proj_root / norm).resolve()
        if cand.is_relative_to(proj_root):
            return cand, proj_root, None
        if cls.isOverlayRelPath(norm, allow_dir_root=allow_dir_root):
            ov_root = (
                Path(overlay_root).expanduser().resolve()
                if overlay_root is not None
                else cls.resolveOverlayRoot(proj_root, environ=environ)
            )
            if cand.is_relative_to(ov_root):
                return cand, ov_root, None
            return (
                None,
                None,
                f"Target path escapes projects root ({proj_root}) and local "
                f"overlay ({ov_root}): {raw_rel_path}",
            )
        return (
            None,
            None,
            f"Target path escapes projects root ({proj_root}): {raw_rel_path}",
        )

    @classmethod
    def formatRel(
        cls,
        projects_root: Path | str,
        path: Path | str,
        environ: Optional[Mapping[str, str]] = None,
        overlay_root: Optional[Path | str] = None,
    ) -> Optional[str]:
        """Map a projects_root or active overlay path to relative POSIX form."""
        proj_root = Path(projects_root).expanduser().resolve()
        resolved = Path(path).expanduser().resolve()
        if resolved.is_relative_to(proj_root):
            return resolved.relative_to(proj_root).as_posix()
        ov_root = (
            Path(overlay_root).expanduser().resolve()
            if overlay_root is not None
            else cls.resolveOverlayRoot(proj_root, environ=environ)
        )
        if not resolved.is_relative_to(ov_root):
            return None
        cfg_link = proj_root / "config" / "local"
        if cfg_link.is_symlink():
            cfg_target = cfg_link.resolve()
            if cfg_target.is_relative_to(ov_root) and resolved.is_relative_to(
                cfg_target
            ):
                sub = resolved.relative_to(cfg_target).as_posix()
                return "config/local" if sub == "." else f"config/local/{sub}"
        if proj_root.is_dir():
            for child in sorted(proj_root.iterdir(), key=lambda p: p.name):
                if (
                    child.is_symlink()
                    or not child.is_dir()
                    or child.name.startswith((".", "_"))
                ):
                    continue
                data_link = child / "data" / "local"
                if not data_link.is_symlink():
                    continue
                data_target = data_link.resolve()
                if data_target.is_relative_to(ov_root) and resolved.is_relative_to(
                    data_target
                ):
                    sub = resolved.relative_to(data_target).as_posix()
                    prefix = f"{child.name}/data/local"
                    return prefix if sub == "." else f"{prefix}/{sub}"
        return None
