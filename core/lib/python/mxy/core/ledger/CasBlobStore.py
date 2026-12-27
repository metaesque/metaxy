"""Symlink-free cross-OS SHA-256 content-addressed blob store."""

import hashlib
from pathlib import Path
import re
from typing import Any, Dict, Optional, Tuple

from mxy.core import platform  # AtomicUtf8Io


class CasBlobStore:
    """Stores and verifies immutable SHA-256 blobs in sharded directories."""

    SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
    EXT_RE = re.compile(r"^\.[a-z0-9]{1,16}$")
    STREAM_CHUNK_BYTES = 1024 * 1024

    def __init__(
        self,
        root_dir: str | Path,
        read_only: bool = True,
    ) -> None:
        """Initialize CAS store anchored at root_dir with optional 0444 mode."""
        self.root_dir: Path = Path(root_dir).expanduser().resolve()
        self.read_only: bool = bool(read_only)

    @staticmethod
    def computeSha256(data: bytes) -> str:
        """Return 64-char lowercase hex SHA-256 digest of bytes data."""
        return hashlib.sha256(data).hexdigest()

    @classmethod
    def computeFileSha256(
        cls,
        file_path: str | Path,
        chunk_size: int = STREAM_CHUNK_BYTES,
    ) -> Tuple[str, int]:
        """Stream file_path in O(1) RAM and return (sha256_hex, size_bytes)."""
        resolved = Path(file_path).expanduser().resolve()
        hasher = hashlib.sha256()
        total = 0
        with open(resolved, "rb") as handle:
            while True:
                chunk = handle.read(max(4096, int(chunk_size)))
                if not chunk:
                    break
                hasher.update(chunk)
                total += len(chunk)
        return hasher.hexdigest(), total

    @classmethod
    def normalizeExt(cls, ext: str = "") -> str:
        """Normalize an optional file extension to lowercase '.ext' or ''."""
        raw = str(ext or "").strip().lower()
        if not raw:
            return ""
        if not raw.startswith("."):
            raw = "." + raw
        if not cls.EXT_RE.match(raw):
            raise ValueError(f"Invalid CAS blob extension: {ext!r}")
        return raw

    @classmethod
    def _validateSha256(cls, sha256: str) -> str:
        """Validate and normalize a 64-hex SHA-256 digest string."""
        norm = str(sha256 or "").strip().lower()
        if not cls.SHA256_RE.match(norm):
            raise ValueError(f"Invalid SHA-256 digest: {sha256!r}")
        return norm

    def blobPath(self, sha256: str, ext: str = "") -> Path:
        """Return canonical sharded path <root>/<sha[:2]>/<sha><ext>."""
        norm_sha = self._validateSha256(sha256)
        norm_ext = self.normalizeExt(ext)
        return self.root_dir / norm_sha[:2] / f"{norm_sha}{norm_ext}"

    def exists(self, sha256: str, ext: str = "") -> bool:
        """Return True when the sharded blob file exists on disk."""
        return self.blobPath(sha256, ext=ext).is_file()

    def putBytes(self, data: bytes, ext: str = "") -> Dict[str, Any]:
        """Store raw bytes idempotently and return blob metadata dict."""
        if not isinstance(data, (bytes, bytearray, memoryview)):
            raise TypeError(f"Expected bytes payload, got {type(data)!r}")
        raw = bytes(data)
        norm_ext = self.normalizeExt(ext)
        sha = self.computeSha256(raw)
        target = self.blobPath(sha, ext=norm_ext)
        created = False
        if not target.is_file():
            mode = 0o444 if self.read_only else None
            created = platform.AtomicUtf8Io.writeBytesAtomic(
                target, raw, posix_mode=mode
            )
        return {
            "sha256": sha,
            "size_bytes": len(raw),
            "ext": norm_ext,
            "path": target,
            "created": created,
        }

    def putText(
        self,
        text: str,
        ext: str = ".txt",
        normalize_newlines: bool = True,
    ) -> Dict[str, Any]:
        """Encode UTF-8 text (optionally LF-normalized) and store in CAS."""
        payload = (
            platform.AtomicUtf8Io.normalizeLf(text)
            if normalize_newlines
            else str(text)
        )
        return self.putBytes(payload.encode("utf-8"), ext=ext)

    def putFile(
        self,
        source_path: str | Path,
        ext: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Hash and copy source_path into CAS without creating symlinks."""
        src = Path(source_path).expanduser().resolve()
        if not src.is_file():
            raise FileNotFoundError(f"CAS source file not found: {src}")
        eff_ext = self.normalizeExt(src.suffix if ext is None else ext)
        sha, size_bytes = self.computeFileSha256(src)
        target = self.blobPath(sha, ext=eff_ext)
        created = False
        if not target.is_file():
            mode = 0o444 if self.read_only else None
            created = platform.AtomicUtf8Io.writeBytesAtomic(
                target, src.read_bytes(), posix_mode=mode
            )
        return {
            "sha256": sha,
            "size_bytes": size_bytes,
            "ext": eff_ext,
            "path": target,
            "created": created,
        }

    def getBytes(
        self,
        sha256: str,
        ext: str = "",
        verify_digest: bool = False,
    ) -> bytes:
        """Read raw bytes for sha256; optionally verify stored digest."""
        norm_sha = self._validateSha256(sha256)
        target = self.blobPath(norm_sha, ext=ext)
        if not target.is_file():
            raise FileNotFoundError(f"CAS blob not found: {target}")
        data = target.read_bytes()
        if verify_digest and self.computeSha256(data) != norm_sha:
            raise ValueError(f"CAS digest mismatch for {target}")
        return data

    def getText(
        self,
        sha256: str,
        ext: str = ".txt",
        errors: str = "replace",
        verify_digest: bool = False,
    ) -> str:
        """Read and decode a UTF-8 text blob from CAS."""
        raw = self.getBytes(sha256, ext=ext, verify_digest=verify_digest)
        return raw.decode("utf-8", errors=errors)

    def verify(self, sha256: str, ext: str = "") -> bool:
        """Return True when blob exists on disk and matches sha256 digest."""
        norm_sha = self._validateSha256(sha256)
        target = self.blobPath(norm_sha, ext=ext)
        if not target.is_file():
            return False
        actual_sha, _size = self.computeFileSha256(target)
        return actual_sha == norm_sha
