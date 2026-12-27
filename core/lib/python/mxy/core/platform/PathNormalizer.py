"""Cross-OS POSIX, Windows drive, UNC, and root-containment path utilities."""

from pathlib import Path, PurePosixPath
import re
from typing import List, Optional

from .OsAdapter import OsAdapter


class PathNormalizer:
    """Normalizes paths across macOS, Linux, and Windows with safe checks."""

    _WIN_DRIVE_RE = re.compile(r"^([A-Za-z]):(?:[/\\](.*))?$")
    _UNC_RE = re.compile(r"^(?:\\\\|//)([^/\\]+)[/\\]([^/\\]+)(?:[/\\](.*))?$")

    @classmethod
    def isWindowsDrive(cls, raw_path: str | Path) -> bool:
        """Return True when raw_path starts with a Windows drive prefix."""
        return bool(cls._WIN_DRIVE_RE.match(str(raw_path or "").strip()))

    @classmethod
    def isUncPath(cls, raw_path: str | Path) -> bool:
        """Return True when raw_path is a Windows UNC network share path."""
        return bool(cls._UNC_RE.match(str(raw_path or "").strip()))

    @classmethod
    def isAbsoluteCrossOs(cls, raw_path: str | Path) -> bool:
        """Return True when raw_path is absolute on POSIX or Windows."""
        text = str(raw_path or "").strip()
        if not text:
            return False
        return (
            text.startswith("/")
            or cls.isWindowsDrive(text)
            or cls.isUncPath(text)
        )

    @staticmethod
    def _collapseParts(raw_tail: str, is_absolute: bool) -> List[str]:
        """Normalize dot and parent segments lexically without filesystem I/O."""
        parts: List[str] = []
        for token in raw_tail.split("/"):
            if not token or token == ".":
                continue
            if token == "..":
                if parts and parts[-1] != "..":
                    parts.pop()
                elif not is_absolute:
                    parts.append("..")
                continue
            parts.append(token)
        return parts

    @classmethod
    def toPosix(cls, raw_path: str | Path) -> str:
        """Convert raw_path to canonical POSIX slashes preserving drive/UNC."""
        text = str(raw_path or "").strip()
        if not text:
            return ""
        if "\x00" in text:
            raise ValueError("Path contains NUL byte")

        unc = cls._UNC_RE.match(text)
        if unc:
            host, share, rest = unc.group(1), unc.group(2), unc.group(3) or ""
            tail_parts = cls._collapseParts(rest.replace("\\", "/"), True)
            suffix = "/" + "/".join(tail_parts) if tail_parts else ""
            return f"//{host}/{share}{suffix}"

        drv = cls._WIN_DRIVE_RE.match(text)
        if drv:
            letter = drv.group(1).upper()
            rest = (drv.group(2) or "").replace("\\", "/")
            has_slash = len(text) > 2 and text[2] in ("/", "\\")
            if not has_slash and not rest:
                return f"{letter}:"
            tail_parts = cls._collapseParts(rest, has_slash)
            if has_slash:
                return f"{letter}:/" + "/".join(tail_parts)
            return f"{letter}:" + "/".join(tail_parts)

        slashed = text.replace("\\", "/")
        is_abs = slashed.startswith("/")
        parts = cls._collapseParts(slashed, is_abs)
        if is_abs:
            return "/" + "/".join(parts)
        return "/".join(parts) if parts else "."

    @classmethod
    def expandHome(
        cls,
        raw_path: str | Path,
        home_dir: Optional[str | Path] = None,
    ) -> str:
        """Expand leading tilde against home_dir and return POSIX path."""
        text = str(raw_path or "").strip()
        if not text:
            return ""
        if text == "~" or text.startswith("~/") or text.startswith("~\\"):
            base = (
                cls.toPosix(home_dir)
                if home_dir is not None
                else cls.toPosix(Path.home())
            )
            rest = text[1:].lstrip("/\\")
            joined = f"{base.rstrip('/')}/{rest}" if rest else base
            return cls.toPosix(joined)
        return cls.toPosix(text)

    @classmethod
    def normalizeForOs(
        cls,
        raw_path: str | Path,
        os_family: Optional[str] = None,
        home_dir: Optional[str | Path] = None,
    ) -> str:
        """Expand tilde and format separators for target os_family."""
        family = (
            OsAdapter.detectOsFamily()
            if os_family is None
            else OsAdapter.detectOsFamily(os_family)
        )
        posix = cls.expandHome(raw_path, home_dir=home_dir)
        if not posix:
            return ""
        if family == OsAdapter.OS_WINDOWS:
            return posix.replace("/", "\\")
        return posix

    @classmethod
    def toRelativePosix(
        cls,
        target_path: str | Path,
        root_path: str | Path,
        case_insensitive: Optional[bool] = None,
    ) -> Optional[str]:
        """Return target_path relative to root_path in POSIX form, or None."""
        t_pos = cls.toPosix(target_path)
        r_pos = cls.toPosix(root_path)
        if not t_pos or not r_pos:
            return None

        ci = (
            (
                cls.isWindowsDrive(t_pos)
                or cls.isWindowsDrive(r_pos)
                or cls.isUncPath(t_pos)
                or cls.isUncPath(r_pos)
            )
            if case_insensitive is None
            else bool(case_insensitive)
        )
        t_cmp = t_pos.lower() if ci else t_pos
        r_cmp = r_pos.lower() if ci else r_pos
        if t_cmp == r_cmp:
            return "."

        prefix = r_cmp if r_cmp.endswith("/") else f"{r_cmp}/"
        if not t_cmp.startswith(prefix):
            return None
        rel = t_pos[len(prefix) :]
        return rel or "."

    @classmethod
    def isWithinRoot(
        cls,
        target_path: str | Path,
        root_path: str | Path,
        case_insensitive: Optional[bool] = None,
    ) -> bool:
        """Return True when target_path is equal to or nested inside root."""
        return (
            cls.toRelativePosix(
                target_path, root_path, case_insensitive=case_insensitive
            )
            is not None
        )

    @classmethod
    def resolveContained(
        cls,
        root_path: str | Path,
        rel_path: str | Path,
    ) -> Optional[Path]:
        """Resolve rel_path strictly inside root_path; return None on escape."""
        raw_rel = str(rel_path or "").strip()
        if not raw_rel or "\x00" in raw_rel or cls.isAbsoluteCrossOs(raw_rel):
            return None
        posix_rel = cls.toPosix(raw_rel)
        if not posix_rel or posix_rel == ".." or posix_rel.startswith("../"):
            return None

        root = Path(root_path).expanduser().resolve()
        candidate = (root / PurePosixPath(posix_rel)).resolve()
        try:
            candidate.relative_to(root)
        except ValueError:
            return None
        return candidate
