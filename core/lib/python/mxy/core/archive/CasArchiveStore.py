"""SHA-256 content-addressable archive store with .jsonl provenance and relative symlinks."""

from __future__ import annotations

import os
import stat
import uuid
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Tuple

from mxy.core import workspace  # AtomicFileWriter, BaseWorkspacePaths
from .CasContentSniffer import CasContentSniffer
from .CasProvenanceEntry import CasProvenanceEntry


class CasArchiveStore:
    """Manages read-only SHA-256 CAS blobs, .jsonl provenance sidecars, and relative symlinks."""

    ENV_CAS_ARCHIVE_ROOT = "WMC_CAS_ARCHIVE_ROOT"
    ENV_EXTERNAL_DRIVE = "EXTERNAL_DRIVE_PATH"
    DEFAULT_ARCHIVE_SUBDIR = "cas_archive"
    STREAM_CHUNK_BYTES = 1024 * 1024
    SNIFF_HEAD_BYTES = 8192

    OLE2_MAGIC = CasContentSniffer.OLE2_MAGIC
    ZIP_MAGICS = CasContentSniffer.ZIP_MAGICS
    ZIP_CONTAINER_EXTS = CasContentSniffer.ZIP_CONTAINER_EXTS
    TRUSTED_TEXT_EXTS = CasContentSniffer.TRUSTED_TEXT_EXTS
    TRUSTED_BINARY_EXTS = CasContentSniffer.TRUSTED_BINARY_EXTS
    TAKEOUT_TOKEN_RE = CasContentSniffer.TAKEOUT_TOKEN_RE
    GRAPHVIZ_RE = CasContentSniffer.GRAPHVIZ_RE
    HTML_DOC_RE = CasContentSniffer.HTML_DOC_RE

    def __init__(
        self,
        archive_root: Optional[str | Path] = None,
        link_gateway: Optional[str | Path] = None,
        projects_root: Optional[str | Path] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> None:
        """Resolve CAS archive_root and optional single-indirection link_gateway."""
        self.paths = workspace.BaseWorkspacePaths(
            anchor_file=__file__, projects_root=projects_root
        )
        env = environ if environ is not None else os.environ

        if archive_root is not None:
            resolved_root = Path(archive_root).expanduser().resolve()
        elif env.get(self.ENV_CAS_ARCHIVE_ROOT):
            resolved_root = Path(env[self.ENV_CAS_ARCHIVE_ROOT]).expanduser().resolve()
        elif env.get(self.ENV_EXTERNAL_DRIVE):
            resolved_root = (
                Path(env[self.ENV_EXTERNAL_DRIVE]).expanduser().resolve()
                / self.DEFAULT_ARCHIVE_SUBDIR
            )
        else:
            metaclaw_top = self.paths.projects_root.parent.parent.parent
            resolved_root = (
                metaclaw_top / "external" / "metaclaw" / self.DEFAULT_ARCHIVE_SUBDIR
            )

        self.archive_root: Path = resolved_root
        self.link_gateway: Optional[Path] = (
            self._lexicalPath(link_gateway) if link_gateway is not None else None
        )

    @staticmethod
    def _lexicalPath(raw_path: str | Path) -> Path:
        """Resolve parent dirs while keeping the leaf symlink un-dereferenced."""
        expanded = Path(raw_path).expanduser()
        if not expanded.name:
            return expanded.resolve()
        return expanded.parent.resolve() / expanded.name

    def formatLexicalRel(self, target_path: str | Path) -> str:
        """Format target_path relative to projects_root without dereferencing leaf."""
        lex = self._lexicalPath(target_path)
        try:
            return lex.relative_to(self.paths.projects_root).as_posix()
        except ValueError:
            return str(lex)

    @staticmethod
    def computeBytesDigests(data: bytes) -> Tuple[str, str, int]:
        """Compute (sha256_hex, md5_hex, size_bytes) for an in-memory buffer."""
        return CasContentSniffer.computeBytesDigests(data)

    @classmethod
    def computeFileDigests(
        cls,
        file_path: Path,
        chunk_size: int = STREAM_CHUNK_BYTES,
    ) -> Tuple[str, str, int]:
        """Stream file_path in O(1) RAM and return (sha256, md5, size_bytes)."""
        return CasContentSniffer.computeFileDigests(file_path, chunk_size=chunk_size)

    @classmethod
    def extractCleanFilenameExt(cls, filename: str) -> str:
        """Extract lowercase extension while ignoring Takeout -<16hex> tokens."""
        return CasContentSniffer.extractCleanFilenameExt(filename)

    @classmethod
    def stripTakeoutToken(cls, filename: str) -> Tuple[str, str]:
        """Strip Takeout '-<16hex>[_<dup>]'; return (logical_name, token_16hex)."""
        return CasContentSniffer.stripTakeoutToken(filename)

    @classmethod
    def _isUtf8Text(cls, head_bytes: bytes) -> Tuple[bool, str]:
        """Return (True, decoded_prefix) if head_bytes is NUL-free UTF-8 text."""
        return CasContentSniffer._isUtf8Text(head_bytes)

    @classmethod
    def sniffCanonicalExtension(
        cls,
        head_bytes: bytes,
        preferred_name: str = "",
        fallback_name: str = "",
    ) -> str:
        """Determine canonical '.ext' from magic bytes, preferred name, and UTF-8."""
        return CasContentSniffer.sniffCanonicalExtension(
            head_bytes, preferred_name=preferred_name, fallback_name=fallback_name
        )

    def shardDir(self, sha256: str) -> Path:
        """Return 3-hex-character shard directory under archive_root."""
        norm = str(sha256 or "").strip().lower()
        if not CasProvenanceEntry.SHA256_RE.match(norm):
            raise ValueError(f"Invalid sha256 digest: {sha256!r}")
        return self.archive_root / norm[:3]

    def blobPath(self, sha256: str, canonical_ext: str = "") -> Path:
        """Return canonical blob path <archive_root>/<sha[:3]>/<sha><ext>."""
        ext = CasProvenanceEntry.normalizeExt(canonical_ext)
        norm = str(sha256).strip().lower()
        return self.shardDir(norm) / f"{norm}{ext}"

    @staticmethod
    def sidecarPathForBlob(blob_path: Path) -> Path:
        """Return hidden append-only provenance JSONL sidecar path for blob_path."""
        return blob_path.parent / f".{blob_path.name}.jsonl"

    def findExistingBlob(self, sha256: str) -> Optional[Path]:
        """Locate an already-archived blob for sha256 in its shard directory."""
        s_dir = self.shardDir(sha256)
        if not s_dir.is_dir():
            return None
        norm = sha256.lower()
        for cand in sorted(s_dir.iterdir(), key=lambda p: p.name):
            if cand.name.startswith(".") or cand.name.endswith((".jsonl", ".tmp")):
                continue
            if (cand.name == norm or cand.name.startswith(norm + ".")) and cand.is_file():
                return cand
        return None

    def ensureLinkGateway(
        self,
        gateway_path: Optional[str | Path] = None,
        prefer_relative: bool = False,
    ) -> Path:
        """Ensure gateway_path is a symlink pointing to self.archive_root."""
        raw_gw = gateway_path if gateway_path is not None else self.link_gateway
        if raw_gw is None:
            raise ValueError("No link_gateway path specified.")
        eff_gw = self._lexicalPath(raw_gw)

        self.archive_root.mkdir(parents=True, exist_ok=True)
        eff_gw.parent.mkdir(parents=True, exist_ok=True)

        desired_target = (
            os.path.relpath(self.archive_root, start=eff_gw.parent)
            if prefer_relative
            else str(self.archive_root)
        )

        if eff_gw.is_symlink():
            try:
                if eff_gw.resolve() == self.archive_root.resolve():
                    return eff_gw
            except OSError:
                pass
            tmp_gw = eff_gw.parent / f".gw_tmp_{os.getpid()}_{uuid.uuid4().hex[:8]}"
            os.symlink(desired_target, tmp_gw)
            os.replace(tmp_gw, eff_gw)
            return eff_gw

        if eff_gw.exists():
            raise FileExistsError(
                f"Cannot create CAS gateway symlink over existing path: {eff_gw}"
            )

        tmp_gw = eff_gw.parent / f".gw_tmp_{os.getpid()}_{uuid.uuid4().hex[:8]}"
        os.symlink(desired_target, tmp_gw)
        os.replace(tmp_gw, eff_gw)
        return eff_gw

    def readProvenance(self, blob_path: Path) -> List[CasProvenanceEntry]:
        """Read all CasProvenanceEntry records from blob_path's .jsonl sidecar."""
        sidecar = self.sidecarPathForBlob(blob_path)
        if not sidecar.is_file():
            return []
        entries: List[CasProvenanceEntry] = []
        raw_lines = sidecar.read_text(encoding="utf-8", errors="replace").splitlines()
        for raw_line in raw_lines:
            stripped = raw_line.strip()
            if not stripped:
                continue
            entries.append(CasProvenanceEntry.fromJsonlLine(stripped))
        return entries

    def recordProvenance(self, blob_path: Path, entry: CasProvenanceEntry) -> bool:
        """Append entry to blob_path's .jsonl sidecar if its dedupKey is absent."""
        sidecar = self.sidecarPathForBlob(blob_path)
        existing_lines: List[str] = []
        seen_keys = set()

        if sidecar.is_file():
            raw_lines = sidecar.read_text(encoding="utf-8", errors="replace").splitlines()
            for raw_line in raw_lines:
                stripped = raw_line.strip()
                if not stripped:
                    continue
                existing_lines.append(stripped)
                try:
                    parsed = CasProvenanceEntry.fromJsonlLine(stripped)
                    seen_keys.add(parsed.dedupKey())
                except (ValueError, TypeError):
                    continue

        if entry.dedupKey() in seen_keys:
            return False

        existing_lines.append(entry.toJsonlLine())
        workspace.AtomicFileWriter.writeTextAtomic(
            sidecar, "\n".join(existing_lines) + "\n"
        )
        return True

    def _writeReadonlyBlobFromFile(self, src_file: Path, dest_blob: Path) -> bool:
        """Atomically copy src_file to dest_blob with mode 0444 if absent."""
        dest_blob.parent.mkdir(parents=True, exist_ok=True)
        if dest_blob.is_file():
            src_size = src_file.stat().st_size
            dst_size = dest_blob.stat().st_size
            if src_size != dst_size:
                raise ValueError(
                    f"CAS size mismatch on {dest_blob}: "
                    f"existing={dst_size} vs incoming={src_size}"
                )
            cur_mode = stat.S_IMODE(dest_blob.stat().st_mode)
            if cur_mode != 0o444:
                os.chmod(dest_blob, 0o444)
            return False

        tmp_blob = dest_blob.parent / f".blob_tmp_{os.getpid()}_{uuid.uuid4().hex[:8]}"
        try:
            with src_file.open("rb") as r_fh, tmp_blob.open("wb") as w_fh:
                while True:
                    chunk = r_fh.read(self.STREAM_CHUNK_BYTES)
                    if not chunk:
                        break
                    w_fh.write(chunk)
            os.chmod(tmp_blob, 0o444)
            os.replace(tmp_blob, dest_blob)
        finally:
            if tmp_blob.exists():
                try:
                    os.chmod(tmp_blob, 0o644)
                    tmp_blob.unlink()
                except OSError:
                    pass
        return True

    def storeBytes(
        self,
        data: bytes,
        preferred_name: str = "",
        provenance_meta: Optional[Mapping[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Store an in-memory byte payload in CAS with mode 0444 and provenance."""
        sha256, md5, size_bytes = self.computeBytesDigests(data)
        existing = self.findExistingBlob(sha256)
        if existing is not None:
            dest_blob = existing
            ext = CasProvenanceEntry.normalizeExt(dest_blob.suffix)
            created = False
        else:
            ext = self.sniffCanonicalExtension(
                data[: self.SNIFF_HEAD_BYTES], preferred_name=preferred_name
            )
            dest_blob = self.blobPath(sha256, ext)
            dest_blob.parent.mkdir(parents=True, exist_ok=True)
            tmp_blob = (
                dest_blob.parent / f".blob_tmp_{os.getpid()}_{uuid.uuid4().hex[:8]}"
            )
            tmp_blob.write_bytes(data)
            os.chmod(tmp_blob, 0o444)
            os.replace(tmp_blob, dest_blob)
            created = True

        prov_added = False
        if provenance_meta is not None:
            orig_name = str(provenance_meta.get("original_name") or preferred_name)
            logical_default, tok_default = self.stripTakeoutToken(orig_name)
            entry = CasProvenanceEntry(
                sha256=sha256,
                md5=md5,
                size_bytes=size_bytes,
                canonical_ext=ext,
                source_kind=str(provenance_meta.get("source_kind") or "memory_import"),
                account=str(provenance_meta.get("account") or ""),
                snapshot_id=str(provenance_meta.get("snapshot_id") or ""),
                rel_path=str(provenance_meta.get("rel_path") or ""),
                original_name=orig_name,
                logical_name=str(provenance_meta.get("logical_name") or logical_default),
                turn_token=str(provenance_meta.get("turn_token") or tok_default),
                ingested_at=provenance_meta.get("ingested_at"),
                extra=provenance_meta.get("extra"),
            )
            prov_added = self.recordProvenance(dest_blob, entry)

        return {
            "status": "archived" if created else "deduplicated",
            "created_blob": created,
            "provenance_appended": prov_added,
            "sha256": sha256,
            "md5": md5,
            "size_bytes": size_bytes,
            "canonical_ext": ext,
            "blob_path": dest_blob,
            "sidecar_path": self.sidecarPathForBlob(dest_blob),
        }

    def computeSymlinkTarget(
        self,
        source_lexical: Path,
        dest_blob: Path,
        link_gateway: Optional[str | Path] = None,
    ) -> str:
        """Compute relative POSIX symlink target from source_lexical.parent."""
        eff_gw_raw = link_gateway if link_gateway is not None else self.link_gateway
        if eff_gw_raw is not None:
            gw_lex = self._lexicalPath(eff_gw_raw)
            rel_inside_cas = dest_blob.resolve().relative_to(
                self.archive_root.resolve()
            )
            via_gateway = gw_lex / rel_inside_cas
            return os.path.relpath(via_gateway, start=source_lexical.parent)
        return os.path.relpath(dest_blob.resolve(), start=source_lexical.parent)

    def _archiveExistingCasSymlink(
        self,
        src_lex: Path,
        resolved_target: Path,
        preferred_name: str,
        source_kind: str,
        account: str,
        snapshot_id: str,
        eff_rel_path: str,
        logical_name: str,
        turn_token: str,
        extra: Optional[Mapping[str, Any]],
        eff_gw_raw: Optional[str | Path],
        dry_run: bool,
    ) -> Dict[str, Any]:
        """Record idempotent provenance when src_lex already links into CAS."""
        ext = CasProvenanceEntry.normalizeExt(resolved_target.suffix)
        stem_sha = (
            resolved_target.name[: -len(ext)] if ext else resolved_target.name
        )
        existing_prov = self.readProvenance(resolved_target)
        if existing_prov:
            md5 = existing_prov[0].md5
            size_bytes = existing_prov[0].size_bytes
        else:
            _, md5, size_bytes = self.computeFileDigests(resolved_target)

        orig_lbl = preferred_name or src_lex.name
        inferred_logical, inferred_tok = self.stripTakeoutToken(orig_lbl)
        if not inferred_tok:
            _, inferred_tok = self.stripTakeoutToken(src_lex.name)

        prov_added = False
        if not dry_run:
            if eff_gw_raw is not None:
                self.ensureLinkGateway(eff_gw_raw)
            entry = CasProvenanceEntry(
                sha256=stem_sha,
                md5=md5,
                size_bytes=size_bytes,
                canonical_ext=ext,
                source_kind=source_kind,
                account=account,
                snapshot_id=snapshot_id,
                rel_path=eff_rel_path,
                original_name=orig_lbl,
                logical_name=logical_name or inferred_logical,
                turn_token=turn_token or inferred_tok,
                extra=extra,
            )
            prov_added = self.recordProvenance(resolved_target, entry)

        link_target = self.computeSymlinkTarget(
            src_lex, resolved_target, link_gateway=eff_gw_raw
        )
        return {
            "status": "already_linked",
            "created_blob": False,
            "provenance_appended": prov_added,
            "sha256": stem_sha,
            "md5": md5,
            "size_bytes": size_bytes,
            "canonical_ext": ext,
            "blob_path": resolved_target,
            "sidecar_path": self.sidecarPathForBlob(resolved_target),
            "link_target": link_target,
        }

    @staticmethod
    def _replaceWithVerifiedSymlink(
        src_lex: Path, dest_blob: Path, link_target: str
    ) -> None:
        """Create and verify a sibling symlink before atomically replacing src_lex."""
        tmp_link = (
            src_lex.parent / f".cas_link_tmp_{os.getpid()}_{uuid.uuid4().hex[:8]}"
        )
        try:
            os.symlink(link_target, tmp_link)
            if not tmp_link.exists() or tmp_link.resolve() != dest_blob.resolve():
                raise RuntimeError(
                    f"CAS symlink verification failed for {src_lex} -> {link_target}"
                )
            os.replace(tmp_link, src_lex)
        finally:
            if tmp_link.is_symlink() or tmp_link.exists():
                tmp_link.unlink(missing_ok=True)

    def archiveAndLinkFile(
        self,
        source_path: str | Path,
        preferred_name: str = "",
        source_kind: str = "google_takeout",
        account: str = "",
        snapshot_id: str = "",
        rel_path: str = "",
        logical_name: str = "",
        turn_token: str = "",
        extra: Optional[Mapping[str, Any]] = None,
        link_gateway: Optional[str | Path] = None,
        dry_run: bool = False,
    ) -> Dict[str, Any]:
        """Archive source_path into CAS, log provenance, and swap with a symlink."""
        src_lex = self._lexicalPath(source_path)
        eff_gw_raw = link_gateway if link_gateway is not None else self.link_gateway
        eff_rel_path = rel_path or self.formatLexicalRel(src_lex)

        if src_lex.is_symlink():
            if not src_lex.exists():
                raise FileNotFoundError(
                    f"Broken symlink cannot be archived: {src_lex}"
                )
            resolved_target = src_lex.resolve()
            try:
                resolved_target.relative_to(self.archive_root.resolve())
                already_in_cas = True
            except ValueError:
                already_in_cas = False
            if already_in_cas:
                return self._archiveExistingCasSymlink(
                    src_lex,
                    resolved_target,
                    preferred_name,
                    source_kind,
                    account,
                    snapshot_id,
                    eff_rel_path,
                    logical_name,
                    turn_token,
                    extra,
                    eff_gw_raw,
                    dry_run,
                )

        if not src_lex.is_file():
            raise FileNotFoundError(f"Source file not found: {src_lex}")

        sha256, md5, size_bytes = self.computeFileDigests(src_lex)
        existing_blob = self.findExistingBlob(sha256)
        if existing_blob is not None:
            dest_blob = existing_blob
            ext = CasProvenanceEntry.normalizeExt(dest_blob.suffix)
        else:
            with src_lex.open("rb") as fh:
                head_bytes = fh.read(self.SNIFF_HEAD_BYTES)
            ext = self.sniffCanonicalExtension(
                head_bytes, preferred_name=preferred_name, fallback_name=src_lex.name
            )
            dest_blob = self.blobPath(sha256, ext)

        orig_lbl = preferred_name or src_lex.name
        inferred_logical, inferred_tok = self.stripTakeoutToken(orig_lbl)
        if not inferred_tok:
            _, inferred_tok = self.stripTakeoutToken(src_lex.name)
        eff_logical = logical_name or inferred_logical
        eff_tok = turn_token or inferred_tok

        if dry_run:
            if eff_gw_raw is not None:
                gw_lex = self._lexicalPath(eff_gw_raw)
                via_gw = gw_lex / sha256[:3] / dest_blob.name
                preview_link = os.path.relpath(via_gw, start=src_lex.parent)
            else:
                preview_link = os.path.relpath(dest_blob, start=src_lex.parent)
            return {
                "status": "would_dedup" if existing_blob is not None else "would_archive",
                "created_blob": existing_blob is None,
                "provenance_appended": False,
                "sha256": sha256,
                "md5": md5,
                "size_bytes": size_bytes,
                "canonical_ext": ext,
                "blob_path": dest_blob,
                "sidecar_path": self.sidecarPathForBlob(dest_blob),
                "link_target": preview_link,
            }

        created_blob = self._writeReadonlyBlobFromFile(src_lex, dest_blob)
        entry = CasProvenanceEntry(
            sha256=sha256,
            md5=md5,
            size_bytes=size_bytes,
            canonical_ext=ext,
            source_kind=source_kind,
            account=account,
            snapshot_id=snapshot_id,
            rel_path=eff_rel_path,
            original_name=orig_lbl,
            logical_name=eff_logical,
            turn_token=eff_tok,
            extra=extra,
        )
        prov_added = self.recordProvenance(dest_blob, entry)
        if eff_gw_raw is not None:
            self.ensureLinkGateway(eff_gw_raw)
        link_target = self.computeSymlinkTarget(
            src_lex, dest_blob, link_gateway=eff_gw_raw
        )
        self._replaceWithVerifiedSymlink(src_lex, dest_blob, link_target)
        return {
            "status": "archived" if created_blob else "deduplicated",
            "created_blob": created_blob,
            "provenance_appended": prov_added,
            "sha256": sha256,
            "md5": md5,
            "size_bytes": size_bytes,
            "canonical_ext": ext,
            "blob_path": dest_blob,
            "sidecar_path": self.sidecarPathForBlob(dest_blob),
            "link_target": link_target,
        }

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    _lexical_path = _lexicalPath
    format_lexical_rel = formatLexicalRel
    compute_bytes_digests = computeBytesDigests
    compute_file_digests = computeFileDigests
    extract_clean_filename_ext = extractCleanFilenameExt
    strip_takeout_token = stripTakeoutToken
    _is_utf8_text = _isUtf8Text
    sniff_canonical_extension = sniffCanonicalExtension
    shard_dir = shardDir
    blob_path = blobPath
    sidecar_path_for_blob = sidecarPathForBlob
    find_existing_blob = findExistingBlob
    ensure_link_gateway = ensureLinkGateway
    read_provenance = readProvenance
    record_provenance = recordProvenance
    _write_readonly_blob_from_file = _writeReadonlyBlobFromFile
    store_bytes = storeBytes
    compute_symlink_target = computeSymlinkTarget
    archive_and_link_file = archiveAndLinkFile
