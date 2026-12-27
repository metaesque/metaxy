"""Digest, Takeout token, and magic-byte/UTF-8 extension sniffer for CAS."""

import hashlib
import re
from pathlib import Path
from typing import Optional, Tuple

from .CasProvenanceEntry import CasProvenanceEntry


class CasContentSniffer:
    """Computes streaming digests, strips Takeout tokens, and sniffs file exts."""

    STREAM_CHUNK_BYTES = 1024 * 1024
    SNIFF_HEAD_BYTES = 8192
    OLE2_MAGIC = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
    ZIP_MAGICS = (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08")
    ZIP_CONTAINER_EXTS = frozenset(
        {
            ".docx",
            ".xlsx",
            ".pptx",
            ".odt",
            ".ods",
            ".odp",
            ".epub",
            ".jar",
            ".apk",
            ".kmz",
        }
    )
    TRUSTED_TEXT_EXTS = frozenset(
        {
            ".md",
            ".txt",
            ".py",
            ".js",
            ".mjs",
            ".cjs",
            ".ts",
            ".tsx",
            ".jsx",
            ".json",
            ".jsonl",
            ".dot",
            ".csv",
            ".tsv",
            ".html",
            ".htm",
            ".css",
            ".xml",
            ".svg",
            ".yaml",
            ".yml",
            ".toml",
            ".ini",
            ".cfg",
            ".conf",
            ".sh",
            ".bash",
            ".zsh",
            ".sql",
            ".org",
            ".tex",
            ".ics",
            ".vcf",
            ".eml",
            ".mbox",
            ".dart",
            ".rs",
            ".go",
            ".java",
            ".c",
            ".cc",
            ".cpp",
            ".h",
            ".hpp",
            ".rb",
            ".php",
            ".log",
        }
    )
    TRUSTED_BINARY_EXTS = frozenset(
        {
            ".png",
            ".jpg",
            ".jpeg",
            ".gif",
            ".webp",
            ".bmp",
            ".ico",
            ".tif",
            ".tiff",
            ".heic",
            ".avif",
            ".pdf",
            ".mp3",
            ".m4a",
            ".m4b",
            ".aac",
            ".wav",
            ".flac",
            ".ogg",
            ".opus",
            ".mp4",
            ".m4v",
            ".mov",
            ".webm",
            ".mkv",
            ".avi",
            ".zip",
            ".gz",
            ".tgz",
            ".bz2",
            ".xz",
            ".zst",
            ".tar",
            ".7z",
            ".sqlite",
            ".db",
            ".parquet",
            ".woff",
            ".woff2",
            ".ttf",
            ".otf",
        }
    )
    TAKEOUT_TOKEN_RE = re.compile(
        r"^(?P<stem>.*?)-(?P<tok>[0-9a-f]{16})(?:_(?P<dup>\d+))?"
        r"(?P<ext>\.[A-Za-z0-9]{1,15})?$"
    )
    GRAPHVIZ_RE = re.compile(
        r"^\s*(?:/\*[\s\S]*?\*/\s*|//[^\n]*\n\s*|#[^\n]*\n\s*)*"
        r"(?:strict\s+)?(?:di)?graph\b",
        re.IGNORECASE,
    )
    HTML_DOC_RE = re.compile(
        r"^\s*(?:<!doctype\s+html|<html\b)", re.IGNORECASE
    )

    @staticmethod
    def computeBytesDigests(data: bytes) -> Tuple[str, str, int]:
        """Compute (sha256_hex, md5_hex, size_bytes) for an in-memory buffer."""
        sha = hashlib.sha256(data).hexdigest()
        md5 = hashlib.md5(data).hexdigest()
        return sha, md5, len(data)

    @classmethod
    def computeFileDigests(
        cls,
        file_path: Path,
        chunk_size: int = STREAM_CHUNK_BYTES,
    ) -> Tuple[str, str, int]:
        """Stream file_path in O(1) RAM and return (sha256, md5, size_bytes)."""
        sha_h = hashlib.sha256()
        md5_h = hashlib.md5()
        total = 0
        step = max(4096, int(chunk_size))
        with Path(file_path).open("rb") as fh:
            while True:
                chunk = fh.read(step)
                if not chunk:
                    break
                sha_h.update(chunk)
                md5_h.update(chunk)
                total += len(chunk)
        return sha_h.hexdigest(), md5_h.hexdigest(), total

    @classmethod
    def extractCleanFilenameExt(cls, filename: str) -> str:
        """Extract lowercase extension while ignoring Takeout -<16hex> tokens."""
        base = Path(str(filename or "").strip()).name
        if not base:
            return ""
        m_tok = cls.TAKEOUT_TOKEN_RE.match(base)
        if m_tok:
            raw_ext = m_tok.group("ext") or ""
        elif base.startswith(".") and "." not in base[1:]:
            return ""
        else:
            raw_ext = Path(base).suffix
        ext = CasProvenanceEntry.normalizeExt(raw_ext)
        if ext == ".jpeg":
            return ".jpg"
        if ext == ".htm":
            return ".html"
        return ext

    @classmethod
    def stripTakeoutToken(cls, filename: str) -> Tuple[str, str]:
        """Strip Takeout '-<16hex>[_<dup>]'; return (logical_name, token)."""
        base = Path(str(filename or "").strip()).name
        m_tok = cls.TAKEOUT_TOKEN_RE.match(base)
        if not m_tok:
            return base, ""
        stem = m_tok.group("stem") or ""
        tok = (m_tok.group("tok") or "").lower()
        ext = m_tok.group("ext") or ""
        logical = f"{stem}{ext}" if stem else ext.lstrip(".")
        return logical, tok

    @classmethod
    def _isUtf8Text(cls, head_bytes: bytes) -> Tuple[bool, str]:
        """Return (True, decoded_prefix) if head_bytes is NUL-free UTF-8 text."""
        if not head_bytes:
            return True, ""
        if b"\x00" in head_bytes:
            return False, ""
        for trim in (0, 1, 2, 3):
            cut = len(head_bytes) - trim
            if cut <= 0:
                break
            try:
                return True, head_bytes[:cut].decode("utf-8")
            except UnicodeDecodeError:
                continue
        return False, ""

    @classmethod
    def _sniffBinaryMagic(
        cls, head_bytes: bytes, hint_ext: str
    ) -> Optional[str]:
        """Match binary container magic signatures and return canonical '.ext'."""
        if head_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            return ".png"
        if head_bytes.startswith(b"\xff\xd8\xff"):
            return ".jpg"
        if head_bytes.startswith((b"GIF87a", b"GIF89a")):
            return ".gif"
        if len(head_bytes) >= 12 and head_bytes.startswith(b"RIFF"):
            if head_bytes.startswith(b"WEBP", 8):
                return ".webp"
            if head_bytes.startswith(b"WAVE", 8):
                return ".wav"
        if head_bytes.startswith(b"%PDF-"):
            return ".pdf"
        if head_bytes.startswith(cls.ZIP_MAGICS):
            return hint_ext if hint_ext in cls.ZIP_CONTAINER_EXTS else ".zip"
        if head_bytes.startswith(b"\x1f\x8b"):
            return ".tgz" if hint_ext == ".tgz" else ".gz"
        if head_bytes.startswith(b"\x28\xb5\x2f\xfd"):
            return ".zst"
        if head_bytes.startswith(b"OggS"):
            return ".opus" if hint_ext == ".opus" else ".ogg"
        if head_bytes.startswith(b"fLaC"):
            return ".flac"
        if head_bytes.startswith(b"\x1a\x45\xdf\xa3"):
            return ".mkv" if hint_ext == ".mkv" else ".webm"
        if len(head_bytes) >= 12 and head_bytes.startswith(b"ftyp", 4):
            brand = head_bytes[8:12]
            if brand in (b"M4A ", b"M4B ") or hint_ext in (".m4a", ".m4b"):
                return (
                    ".m4b"
                    if (brand == b"M4B " or hint_ext == ".m4b")
                    else ".m4a"
                )
            if brand == b"qt  " or hint_ext == ".mov":
                return ".mov"
            if brand in (b"heic", b"heix", b"mif1"):
                return ".avif" if hint_ext == ".avif" else ".heic"
            return ".mp4"
        if head_bytes.startswith(b"ID3") or (
            len(head_bytes) >= 2
            and head_bytes[0] == 0xFF
            and (head_bytes[1] & 0xE0) == 0xE0
            and hint_ext == ".mp3"
        ):
            return ".mp3"
        if head_bytes.startswith(cls.OLE2_MAGIC):
            return (
                hint_ext
                if hint_ext in (".doc", ".xls", ".ppt", ".msg")
                else ".doc"
            )
        return None

    @classmethod
    def _sniffTextExtension(
        cls, text_head: str, pref_ext: str, fall_ext: str
    ) -> str:
        """Select canonical text extension from hints, shebangs, and headers."""
        if pref_ext in cls.TRUSTED_TEXT_EXTS:
            return pref_ext
        if cls.GRAPHVIZ_RE.match(text_head):
            return ".dot"
        if cls.HTML_DOC_RE.match(text_head):
            return ".html"
        if text_head.startswith("#!"):
            first_line = text_head.splitlines()[0].lower()
            if "python" in first_line:
                return ".py"
            if any(sh in first_line for sh in ("/sh", "bash", "zsh")):
                return ".sh"
            if "node" in first_line:
                return ".js"
        if fall_ext in cls.TRUSTED_TEXT_EXTS:
            return fall_ext
        stripped = text_head.lstrip()
        if stripped.startswith(("{", "[")) and pref_ext == ".json":
            return ".json"
        if stripped.startswith("# "):
            return ".md"
        return ".txt"

    @classmethod
    def sniffCanonicalExtension(
        cls,
        head_bytes: bytes,
        preferred_name: str = "",
        fallback_name: str = "",
    ) -> str:
        """Determine canonical '.ext' from magic bytes, names, and UTF-8."""
        pref_ext = cls.extractCleanFilenameExt(preferred_name)
        fall_ext = cls.extractCleanFilenameExt(fallback_name)
        hint_ext = pref_ext or fall_ext

        magic_ext = cls._sniffBinaryMagic(head_bytes, hint_ext)
        if magic_ext is not None:
            return magic_ext

        is_text, text_head = cls._isUtf8Text(head_bytes)
        if is_text:
            return cls._sniffTextExtension(text_head, pref_ext, fall_ext)

        if pref_ext in cls.TRUSTED_BINARY_EXTS:
            return pref_ext
        if fall_ext in cls.TRUSTED_BINARY_EXTS:
            return fall_ext
        return ".bin"

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    compute_bytes_digests = computeBytesDigests
    compute_file_digests = computeFileDigests
    extract_clean_filename_ext = extractCleanFilenameExt
    strip_takeout_token = stripTakeoutToken
    _is_utf8_text = _isUtf8Text
    sniff_canonical_extension = sniffCanonicalExtension
