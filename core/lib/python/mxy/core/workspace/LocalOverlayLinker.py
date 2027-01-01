"""Idempotent symlink manager for private local overlay directories."""

import os
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Tuple

from .LocalOverlayResolver import LocalOverlayResolver


class LocalOverlayLinker:
    """Wires config/local and <project>/data/local symlinks to overlay root."""

    def __init__(
        self,
        projects_root: Path | str,
        overlay_root: Optional[Path | str] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> None:
        """Bind workspace root, resolved overlay root, and optional env."""
        self.projects_root: Path = Path(projects_root).expanduser().resolve()
        self._environ: Mapping[str, str] = (
            os.environ if environ is None else environ
        )
        self.overlay_root: Path = (
            Path(overlay_root).expanduser().resolve()
            if overlay_root is not None
            else LocalOverlayResolver.resolveOverlayRoot(
                self.projects_root, environ=self._environ
            )
        )

    def discoverLinkSpecs(self) -> List[Tuple[str, Path, Path]]:
        """Return (rel_link, link_path, target_dir) pairs matching overlay."""
        if not self.overlay_root.is_dir():
            return []
        specs: List[Tuple[str, Path, Path]] = []
        cfg_target = self.overlay_root / "config"
        if cfg_target.is_dir():
            specs.append(
                (
                    "config/local",
                    self.projects_root / "config" / "local",
                    cfg_target.resolve(),
                )
            )
        if not self.projects_root.is_dir():
            return specs
        for child in sorted(self.projects_root.iterdir(), key=lambda p: p.name):
            if (
                child.is_symlink()
                or not child.is_dir()
                or child.name.startswith((".", "_"))
                or child.name == "config"
            ):
                continue
            data_dir = child / "data"
            if not data_dir.is_dir():
                continue
            cand_data = self.overlay_root / child.name / "data"
            cand_proj = self.overlay_root / child.name
            target = (
                cand_data.resolve()
                if cand_data.is_dir()
                else (cand_proj.resolve() if cand_proj.is_dir() else None)
            )
            if target is not None:
                specs.append(
                    (f"{child.name}/data/local", data_dir / "local", target)
                )
        return specs

    def installLinks(self) -> Dict[str, Any]:
        """Idempotently wire overlay symlinks without overwriting real dirs."""
        if not self.overlay_root.is_dir():
            return {
                "ok": True,
                "overlay_root": self.overlay_root.as_posix(),
                "overlay_present": False,
                "created": [],
                "existing": [],
                "skipped_real_dirs": [],
                "errors": [],
            }
        created: List[str] = []
        existing: List[str] = []
        skipped_real: List[str] = []
        errors: List[str] = []
        for rel, link_p, target_p in self.discoverLinkSpecs():
            if link_p.is_symlink():
                if link_p.resolve() == target_p:
                    existing.append(rel)
                else:
                    link_p.unlink()
                    link_p.symlink_to(target_p, target_is_directory=True)
                    created.append(rel)
            elif link_p.exists():
                skipped_real.append(rel)
            else:
                link_p.parent.mkdir(parents=True, exist_ok=True)
                link_p.symlink_to(target_p, target_is_directory=True)
                created.append(rel)
        return {
            "ok": len(errors) == 0,
            "overlay_root": self.overlay_root.as_posix(),
            "overlay_present": True,
            "created": created,
            "existing": existing,
            "skipped_real_dirs": skipped_real,
            "errors": errors,
        }

    def checkLinks(self) -> Dict[str, Any]:
        """Verify overlay symlinks without mutating disk or real directories."""
        if not self.overlay_root.is_dir():
            return {
                "ok": True,
                "overlay_root": self.overlay_root.as_posix(),
                "overlay_present": False,
                "verified": [],
                "missing": [],
                "mismatched": [],
                "skipped_real_dirs": [],
                "errors": [],
            }
        verified: List[str] = []
        missing: List[str] = []
        mismatched: List[str] = []
        skipped_real: List[str] = []
        errors: List[str] = []
        for rel, link_p, target_p in self.discoverLinkSpecs():
            if link_p.is_symlink():
                if link_p.resolve() == target_p:
                    verified.append(rel)
                else:
                    mismatched.append(rel)
                    errors.append(
                        f"Mismatched local overlay symlink {rel}: "
                        f"points to {link_p.resolve()} (expected {target_p})"
                    )
            elif link_p.exists():
                skipped_real.append(rel)
            else:
                missing.append(rel)
                errors.append(
                    f"Missing local overlay symlink {rel} -> {target_p} "
                    "(run --install)"
                )
        return {
            "ok": len(errors) == 0,
            "overlay_root": self.overlay_root.as_posix(),
            "overlay_present": True,
            "verified": verified,
            "missing": missing,
            "mismatched": mismatched,
            "skipped_real_dirs": skipped_real,
            "errors": errors,
        }
