"""Atomic byte-offset watermark tracker with rotation and UTF-8 tailing."""

import datetime
import hashlib
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional

from mxy.core import platform  # AtomicUtf8Io


class ByteWatermark:
    """Tracks per-file byte offsets atomically with rotation detection."""

    SCHEMA_VERSION = 1
    DEFAULT_HEAD_BYTES = 512

    def __init__(
        self,
        state_path: str | Path,
        head_bytes: int = DEFAULT_HEAD_BYTES,
    ) -> None:
        """Bind watermark JSON state file and head-hash prefix window."""
        self.state_path: Path = Path(state_path).expanduser().resolve()
        self.head_bytes: int = max(16, int(head_bytes))

    @staticmethod
    def _nowIso() -> str:
        """Return current UTC timestamp in ISO-8601 Z format."""
        return datetime.datetime.now(datetime.timezone.utc).strftime(
            "%Y-%m-%dT%H:%M:%SZ"
        )

    def _loadPayload(self) -> Dict[str, Any]:
        """Load raw watermark JSON document or return empty schema."""
        loaded = platform.AtomicUtf8Io.readJson(
            self.state_path, default=None, missing_ok=True
        )
        if isinstance(loaded, dict) and isinstance(loaded.get("files"), dict):
            return {
                "schema_version": self.SCHEMA_VERSION,
                "files": dict(loaded["files"]),
            }
        return {"schema_version": self.SCHEMA_VERSION, "files": {}}

    def _savePayload(self, payload: Mapping[str, Any]) -> bool:
        """Persist watermark JSON atomically using UTF-8 LF formatting."""
        return platform.AtomicUtf8Io.writeJsonAtomic(
            self.state_path, dict(payload), indent=2, sort_keys=True
        )

    def loadAll(self) -> Dict[str, Dict[str, Any]]:
        """Return a shallow copy of all persisted watermark entries."""
        files_map = self._loadPayload()["files"]
        return {
            str(k): dict(v)
            for k, v in files_map.items()
            if isinstance(v, dict)
        }

    def getEntry(self, key: str) -> Optional[Dict[str, Any]]:
        """Return persisted watermark entry dict for key, or None."""
        norm_key = str(key or "").strip()
        if not norm_key:
            return None
        entry = self._loadPayload()["files"].get(norm_key)
        return dict(entry) if isinstance(entry, dict) else None

    def fingerprintFile(self, file_path: str | Path) -> Dict[str, Any]:
        """Compute size, inode, device, mtime_ns, and head SHA-256 of file."""
        resolved = Path(file_path).expanduser().resolve()
        st = resolved.stat()
        with open(resolved, "rb") as handle:
            head = handle.read(self.head_bytes)
        return {
            "size": int(st.st_size),
            "inode": int(getattr(st, "st_ino", 0) or 0),
            "device": int(getattr(st, "st_dev", 0) or 0),
            "mtime_ns": int(getattr(st, "st_mtime_ns", 0) or 0),
            "head_len": len(head),
            "head_sha256": hashlib.sha256(head).hexdigest() if head else "",
        }

    @staticmethod
    def _prefixMatches(
        file_path: Optional[Path],
        entry: Mapping[str, Any],
        fp: Mapping[str, Any],
    ) -> bool:
        """Verify leading bytes still match entry head_sha256 across growth."""
        old_sha = str(entry.get("head_sha256") or "")
        old_len = int(entry.get("head_len") or 0)
        new_sha = str(fp.get("head_sha256") or "")
        new_len = int(fp.get("head_len") or 0)
        if not old_sha or old_len <= 0:
            return True
        if new_len < old_len:
            return False
        if new_len == old_len:
            return old_sha == new_sha
        if file_path is None or not file_path.is_file():
            return True
        with open(file_path, "rb") as handle:
            prefix = handle.read(old_len)
        return hashlib.sha256(prefix).hexdigest() == old_sha

    def isRotated(
        self,
        entry: Optional[Mapping[str, Any]],
        fp: Mapping[str, Any],
        file_path: Optional[str | Path] = None,
    ) -> bool:
        """Return True when file size, inode, device, or head prefix changed."""
        if entry is None:
            return False
        prev_offset = max(0, int(entry.get("offset") or 0))
        cur_size = max(0, int(fp.get("size") or 0))
        if cur_size < prev_offset:
            return True
        old_ino = int(entry.get("inode") or 0)
        new_ino = int(fp.get("inode") or 0)
        if old_ino and new_ino and old_ino != new_ino:
            return True
        old_dev = int(entry.get("device") or 0)
        new_dev = int(fp.get("device") or 0)
        if old_dev and new_dev and old_dev != new_dev:
            return True
        resolved = (
            Path(file_path).expanduser().resolve()
            if file_path is not None
            else None
        )
        return not self._prefixMatches(resolved, entry, fp)

    def commitOffset(
        self,
        key: str,
        offset: int,
        file_path: Optional[str | Path] = None,
        fp: Optional[Mapping[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Atomically persist byte offset and file fingerprint for key."""
        norm_key = str(key or "").strip()
        if not norm_key:
            raise ValueError("Watermark key must be non-empty")
        eff_fp = (
            dict(fp)
            if fp is not None
            else (
                self.fingerprintFile(file_path)
                if file_path is not None
                else {}
            )
        )
        record: Dict[str, Any] = {
            "offset": max(0, int(offset)),
            "size": int(eff_fp.get("size") or 0),
            "inode": int(eff_fp.get("inode") or 0),
            "device": int(eff_fp.get("device") or 0),
            "head_len": int(eff_fp.get("head_len") or 0),
            "head_sha256": str(eff_fp.get("head_sha256") or ""),
            "updated_at": self._nowIso(),
        }
        payload = self._loadPayload()
        payload["files"][norm_key] = record
        self._savePayload(payload)
        return record

    def reset(self, key: str) -> bool:
        """Delete persisted watermark for key; return True if it existed."""
        norm_key = str(key or "").strip()
        payload = self._loadPayload()
        if norm_key not in payload["files"]:
            return False
        del payload["files"][norm_key]
        self._savePayload(payload)
        return True

    def readNewLines(
        self,
        file_path: str | Path,
        key: Optional[str] = None,
        commit: bool = True,
        max_lines: Optional[int] = None,
        include_partial: bool = False,
    ) -> Dict[str, Any]:
        """Read incremental UTF-8 lines from saved offset with rotation check."""
        resolved = Path(file_path).expanduser().resolve()
        eff_key = str(key or resolved.as_posix()).strip()
        fp = self.fingerprintFile(resolved)
        prev_entry = self.getEntry(eff_key)
        rotated = self.isRotated(prev_entry, fp, file_path=resolved)
        start_offset = (
            0
            if (prev_entry is None or rotated)
            else max(0, int(prev_entry.get("offset") or 0))
        )

        lines: List[str] = []
        end_offset = start_offset
        limit = None if max_lines is None else max(1, int(max_lines))
        with open(resolved, "rb") as handle:
            handle.seek(start_offset)
            while limit is None or len(lines) < limit:
                raw_line = handle.readline()
                if not raw_line:
                    break
                if not raw_line.endswith(b"\n") and not include_partial:
                    break
                end_offset += len(raw_line)
                decoded = raw_line.decode("utf-8", errors="replace")
                lines.append(decoded.rstrip("\r\n"))

        if commit and (end_offset != start_offset or rotated or prev_entry is None):
            self.commitOffset(eff_key, end_offset, fp=fp)
        return {
            "key": eff_key,
            "lines": lines,
            "start_offset": start_offset,
            "end_offset": end_offset,
            "bytes_read": end_offset - start_offset,
            "rotated": rotated,
        }
