"""Zero-dependency atomic UTF-8/LF text and JSON file writer with backups."""

import json
import os
import shutil
import stat
import threading
import uuid
from pathlib import Path
from typing import Any, Optional


class AtomicFileWriter:
    """Writes UTF-8 LF text and JSON payloads atomically via sibling .tmp."""

    @staticmethod
    def _applyPosixMode(
        tmp_path: Path,
        old_mode: Optional[int],
        is_script: bool,
    ) -> None:
        """Apply POSIX file permissions safely, skipping chmod on Windows."""
        if os.name == "nt":
            return
        mode = old_mode if old_mode is not None else (0o755 if is_script else None)
        if mode is not None:
            os.chmod(tmp_path, mode)

    @classmethod
    def writeTextAtomic(
        cls,
        target_path: Path,
        content: str,
        create_backup: bool = False,
        backup_suffix: str = ".bak",
        normalize_newlines: bool = False,
    ) -> bool:
        """Write UTF-8 LF text atomically; return False when bytes match."""
        payload = (
            str(content).replace("\r\n", "\n").replace("\r", "\n")
            if normalize_newlines
            else str(content)
        )
        encoded = payload.encode("utf-8")
        resolved = Path(target_path).expanduser().resolve()
        resolved.parent.mkdir(parents=True, exist_ok=True)

        old_mode: Optional[int] = None
        if resolved.exists() and resolved.is_file():
            st = resolved.stat()
            old_mode = stat.S_IMODE(st.st_mode)
            if resolved.read_bytes() == encoded:
                return False
            if create_backup:
                bak_path = Path(str(resolved) + backup_suffix)
                shutil.copy2(resolved, bak_path)

        tmp_path = resolved.with_name(
            f".{resolved.name}.{os.getpid()}.{threading.get_ident()}"
            f".{uuid.uuid4().hex[:8]}.tmp"
        )
        try:
            with open(
                tmp_path, "w", encoding="utf-8", newline="\n"
            ) as handle:
                handle.write(payload)
            cls._applyPosixMode(
                tmp_path,
                old_mode=old_mode,
                is_script=payload.startswith("#!"),
            )
            os.replace(tmp_path, resolved)
        except Exception:
            tmp_path.unlink(missing_ok=True)
            raise
        return True

    @classmethod
    def writeJsonAtomic(
        cls,
        target_path: Path,
        payload: Any,
        indent: int = 2,
        sort_keys: bool = False,
        create_backup: bool = False,
    ) -> bool:
        """Serialize canonical UTF-8 JSON with LF newline and write safely."""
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
        )

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    write_text_atomic = writeTextAtomic
    write_json_atomic = writeJsonAtomic
