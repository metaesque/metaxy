"""Explicit UTF-8 and LF atomic file I/O helpers safe across OSes."""

import json
import os
from pathlib import Path
import shutil
import stat
import threading
from typing import Any, Optional
import uuid


class AtomicUtf8Io:
    """Provides UTF-8 LF text, bytes, JSON, and line-append atomic I/O."""

    @staticmethod
    def normalizeLf(text: str) -> str:
        """Convert CRLF and lone CR line endings to canonical LF."""
        return str(text).replace("\r\n", "\n").replace("\r", "\n")

    @classmethod
    def readText(
        cls,
        file_path: str | Path,
        errors: str = "replace",
        normalize_newlines: bool = True,
    ) -> str:
        """Read UTF-8 text from file_path with optional LF normalization."""
        resolved = Path(file_path).expanduser().resolve()
        with open(
            resolved, "r", encoding="utf-8", errors=errors, newline=""
        ) as handle:
            raw = handle.read()
        return cls.normalizeLf(raw) if normalize_newlines else raw

    @staticmethod
    def _applyPosixMode(
        tmp_path: Path,
        old_mode: Optional[int],
        posix_mode: Optional[int],
        is_script: bool,
    ) -> None:
        """Apply POSIX permissions safely, skipping chmod on Windows."""
        if os.name == "nt":
            return
        mode = (
            posix_mode
            if posix_mode is not None
            else (
                old_mode
                if old_mode is not None
                else (0o755 if is_script else None)
            )
        )
        if mode is not None:
            try:
                os.chmod(tmp_path, mode)
            except OSError:
                pass

    @classmethod
    def writeBytesAtomic(
        cls,
        target_path: str | Path,
        data: bytes,
        create_backup: bool = False,
        backup_suffix: str = ".bak",
        posix_mode: Optional[int] = None,
    ) -> bool:
        """Atomically write raw bytes; return False when identical on disk."""
        resolved = Path(target_path).expanduser().resolve()
        resolved.parent.mkdir(parents=True, exist_ok=True)
        old_mode: Optional[int] = None
        if resolved.exists() and resolved.is_file():
            old_mode = stat.S_IMODE(resolved.stat().st_mode)
            if resolved.read_bytes() == data:
                return False
            if create_backup:
                shutil.copy2(resolved, Path(str(resolved) + backup_suffix))

        tmp_name = (
            f".{resolved.name}.{os.getpid()}."
            f"{threading.get_ident()}.{uuid.uuid4().hex[:8]}.tmp"
        )
        tmp_path = resolved.with_name(tmp_name)
        try:
            with open(tmp_path, "wb") as handle:
                handle.write(data)
                handle.flush()
                try:
                    os.fsync(handle.fileno())
                except OSError:
                    pass
            cls._applyPosixMode(
                tmp_path,
                old_mode=old_mode,
                posix_mode=posix_mode,
                is_script=data.startswith(b"#!"),
            )
            os.replace(tmp_path, resolved)
        except Exception:
            tmp_path.unlink(missing_ok=True)
            raise
        return True

    @classmethod
    def writeTextAtomic(
        cls,
        target_path: str | Path,
        content: str,
        create_backup: bool = False,
        backup_suffix: str = ".bak",
        normalize_newlines: bool = True,
        posix_mode: Optional[int] = None,
    ) -> bool:
        """Atomically write UTF-8 text using explicit LF newlines."""
        payload = cls.normalizeLf(content) if normalize_newlines else str(content)
        resolved = Path(target_path).expanduser().resolve()
        resolved.parent.mkdir(parents=True, exist_ok=True)
        encoded = payload.encode("utf-8")

        old_mode: Optional[int] = None
        if resolved.exists() and resolved.is_file():
            old_mode = stat.S_IMODE(resolved.stat().st_mode)
            if resolved.read_bytes() == encoded:
                return False
            if create_backup:
                shutil.copy2(resolved, Path(str(resolved) + backup_suffix))

        tmp_name = (
            f".{resolved.name}.{os.getpid()}."
            f"{threading.get_ident()}.{uuid.uuid4().hex[:8]}.tmp"
        )
        tmp_path = resolved.with_name(tmp_name)
        try:
            with open(
                tmp_path, "w", encoding="utf-8", newline="\n"
            ) as handle:
                handle.write(payload)
                handle.flush()
                try:
                    os.fsync(handle.fileno())
                except OSError:
                    pass
            cls._applyPosixMode(
                tmp_path,
                old_mode=old_mode,
                posix_mode=posix_mode,
                is_script=payload.startswith("#!"),
            )
            os.replace(tmp_path, resolved)
        except Exception:
            tmp_path.unlink(missing_ok=True)
            raise
        return True

    @classmethod
    def readJson(
        cls,
        file_path: str | Path,
        default: Any = None,
        missing_ok: bool = False,
    ) -> Any:
        """Read and parse a UTF-8 JSON file with optional missing fallback."""
        resolved = Path(file_path).expanduser().resolve()
        if not resolved.is_file():
            if missing_ok:
                return default
            raise FileNotFoundError(f"JSON file not found: {resolved}")
        return json.loads(cls.readText(resolved, normalize_newlines=False))

    @classmethod
    def writeJsonAtomic(
        cls,
        target_path: str | Path,
        payload: Any,
        indent: int = 2,
        sort_keys: bool = False,
        create_backup: bool = False,
    ) -> bool:
        """Serialize canonical UTF-8 JSON with trailing LF and write safely."""
        serialized = (
            json.dumps(
                payload,
                indent=indent,
                sort_keys=sort_keys,
                ensure_ascii=False,
            )
            + "\n"
        )
        return cls.writeTextAtomic(
            target_path=target_path,
            content=serialized,
            create_backup=create_backup,
            normalize_newlines=True,
        )

    @classmethod
    def appendLine(cls, target_path: str | Path, line: str) -> None:
        """Append one UTF-8 LF-terminated line to target_path."""
        resolved = Path(target_path).expanduser().resolve()
        resolved.parent.mkdir(parents=True, exist_ok=True)
        clean = cls.normalizeLf(line).rstrip("\n")
        with open(resolved, "a", encoding="utf-8", newline="\n") as handle:
            handle.write(clean + "\n")
