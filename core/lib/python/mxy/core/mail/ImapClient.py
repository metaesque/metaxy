"""Read-only Gmail IMAP fetcher and append-only Drafts stager."""

import email
from email.header import decode_header
from email.message import EmailMessage
import email.policy
import hashlib
import imaplib
import os
from pathlib import Path
import re
import ssl
import time
from typing import (
    Any,
    Callable,
    Dict,
    List,
    Mapping,
    Optional,
    Sequence,
    Tuple,
    Union,
)

from .AccountConfig import AccountConfig


class ImapClient:
    """Read-only IMAP search/fetch and append-only Drafts client."""

    DEFAULT_MAILBOX = "[Gmail]/Drafts"
    UNFOLDED_SMTP_POLICY = email.policy.SMTP.clone(max_line_length=998)
    DEFAULT_HEADER_FIELDS = (
        "FROM",
        "TO",
        "CC",
        "SUBJECT",
        "DATE",
        "MESSAGE-ID",
        "IN-REPLY-TO",
        "REFERENCES",
    )
    DEFAULT_CHUNK_SIZE = 100
    _UID_RE = re.compile(rb"UID\s+(\d+)")
    _THRID_RE = re.compile(rb"X-GM-THRID\s+(\d+)")
    _UIDVAL_RE = re.compile(r"UIDVALIDITY\s+(\d+)")

    def __init__(
        self,
        account: Optional[AccountConfig] = None,
        imap_factory: Optional[Callable[[], Any]] = None,
        mailbox: Optional[str] = None,
        fallback_dir: Optional[Path | str] = None,
        clock_fn: Callable[[], float] = time.time,
        quote_mailbox: bool = True,
        imap_cls: Any = imaplib.IMAP4_SSL,
        ssl_context_factory: Callable[[], ssl.SSLContext] = (
            ssl.create_default_context
        ),
        environ: Optional[Mapping[str, str]] = None,
    ) -> None:
        """Bind optional AccountConfig, IMAP factory, Drafts box, and seams."""
        self.account = account
        self._imap_factory = imap_factory
        default_box = (
            account.drafts_mailbox if account is not None else self.DEFAULT_MAILBOX
        )
        self.mailbox = str(mailbox or default_box).strip()
        self.fallback_dir = (
            Path(fallback_dir) if fallback_dir is not None else None
        )
        self._clock_fn = clock_fn
        self._quote_mailbox = bool(quote_mailbox)
        self._imap_cls = imap_cls
        self._ssl_context_factory = ssl_context_factory
        self._environ = environ

    def connect(self) -> Any:
        """Open an authenticated IMAP4_SSL session via factory or AccountConfig."""
        if self._imap_factory is not None:
            return self._imap_factory()
        if self.account is None:
            raise RuntimeError(
                "No AccountConfig or imap_factory bound for IMAP connection."
            )
        password = self.account.resolvePassword(
            environ=self._environ, required=True
        )
        ctx = self._ssl_context_factory()
        conn = self._imap_cls(
            self.account.imap_host, self.account.imap_port, ssl_context=ctx
        )
        try:
            conn.login(self.account.email, password)
        except Exception:
            self.safeLogout(conn)
            raise
        return conn

    @staticmethod
    def safeLogout(imap: Any) -> None:
        """Close an IMAP session cleanly without raising teardown errors."""
        if imap is None or not hasattr(imap, "logout"):
            return
        try:
            imap.logout()
        except Exception:
            pass

    @staticmethod
    def quoteRaw(gm_query: str) -> str:
        """Escape backslashes and double quotes for IMAP X-GM-RAW queries."""
        escaped = str(gm_query or "").replace("\\", "\\\\").replace('"', '\\"')
        return f'"{escaped}"'

    @classmethod
    def _wireMailbox(cls, mailbox: str, quote: bool = True) -> Tuple[str, str]:
        """Return (display_mailbox, wire_mailbox) strings for IMAP commands."""
        eff = str(mailbox or cls.DEFAULT_MAILBOX).strip()
        if quote and not (eff.startswith('"') and eff.endswith('"')):
            return eff, f'"{eff}"'
        return eff.strip('"'), eff

    @classmethod
    def selectMailbox(
        cls, imap: Any, mailbox: str, readonly: bool = True
    ) -> Tuple[bool, Optional[str]]:
        """Select an IMAP mailbox and return (ok, uidvalidity_str)."""
        _, wire = cls._wireMailbox(mailbox, quote=True)
        st_code, _ = imap.select(wire, readonly=readonly)
        if st_code != "OK":
            return False, None
        uidval: Optional[str] = None
        if hasattr(imap, "response"):
            try:
                _, vals = imap.response("UIDVALIDITY")
                if vals and vals[0]:
                    raw_v = (
                        vals[0].decode("ascii", errors="ignore")
                        if isinstance(vals[0], (bytes, bytearray))
                        else str(vals[0])
                    )
                    m_v = cls._UIDVAL_RE.search(raw_v)
                    uidval = m_v.group(1) if m_v else raw_v.strip()
            except Exception:
                uidval = None
        return True, uidval

    @classmethod
    def searchRaw(
        cls, imap: Any, gm_query: str, mailbox: Optional[str] = None
    ) -> List[bytes]:
        """Search selected or specified mailbox via Gmail X-GM-RAW query."""
        if mailbox:
            ok, _ = cls.selectMailbox(imap, mailbox, readonly=True)
            if not ok:
                return []
        st_code, data = imap.uid(
            "SEARCH", None, "X-GM-RAW", cls.quoteRaw(gm_query)
        )
        if st_code != "OK" or not data or not data[0]:
            return []
        raw_line = data[0]
        if isinstance(raw_line, str):
            raw_line = raw_line.encode("ascii", errors="ignore")
        return [tok for tok in raw_line.split() if tok]

    @staticmethod
    def _decodeHeaderVal(raw_val: Any) -> str:
        """Decode RFC 2047 MIME-encoded header text into normalized UTF-8."""
        if not raw_val:
            return ""
        parts: List[str] = []
        for chunk, charset in decode_header(str(raw_val)):
            if isinstance(chunk, bytes):
                enc = charset or "utf-8"
                try:
                    parts.append(chunk.decode(enc, errors="replace"))
                except LookupError:
                    parts.append(chunk.decode("utf-8", errors="replace"))
            else:
                parts.append(str(chunk))
        return " ".join("".join(parts).split()).strip()

    @classmethod
    def _parseHeaderItem(
        cls, meta_bytes: bytes, header_bytes: bytes
    ) -> Dict[str, Any]:
        """Parse one IMAP FETCH (UID, X-GM-THRID, HEADER) tuple into a dict."""
        m_uid = cls._UID_RE.search(meta_bytes)
        m_thr = cls._THRID_RE.search(meta_bytes)
        msg = email.message_from_bytes(
            header_bytes, policy=email.policy.default
        )
        hdr_map: Dict[str, str] = {}
        for k, v in msg.items():
            low_k = str(k).lower()
            if low_k not in hdr_map:
                hdr_map[low_k] = cls._decodeHeaderVal(v)
        return {
            "uid": m_uid.group(1).decode("ascii") if m_uid else "",
            "gm_thrid": m_thr.group(1).decode("ascii") if m_thr else "",
            "from": hdr_map.get("from", ""),
            "to": hdr_map.get("to", ""),
            "cc": hdr_map.get("cc", ""),
            "subject": hdr_map.get("subject", ""),
            "date": hdr_map.get("date", ""),
            "message_id": hdr_map.get("message-id", ""),
            "in_reply_to": hdr_map.get("in-reply-to", ""),
            "references": hdr_map.get("references", ""),
            "headers": hdr_map,
        }

    @classmethod
    def fetchHeaders(
        cls,
        imap: Any,
        uids: Sequence[Union[bytes, str]],
        extra_headers: Optional[Sequence[str]] = None,
        chunk_size: int = DEFAULT_CHUNK_SIZE,
    ) -> List[Dict[str, Any]]:
        """Bulk-fetch X-GM-THRID and routing headers for UID sequences."""
        uid_bytes = [
            bytes(u) if isinstance(u, (bytes, bytearray)) else str(u).encode("ascii")
            for u in (uids or ())
            if u
        ]
        if not uid_bytes:
            return []
        fields = list(cls.DEFAULT_HEADER_FIELDS)
        for hdr in extra_headers or ():
            up = str(hdr or "").strip().upper()
            if up and up not in fields:
                fields.append(up)
        spec = f"(X-GM-THRID BODY.PEEK[HEADER.FIELDS ({' '.join(fields)})])"
        entries: List[Dict[str, Any]] = []
        step = max(1, int(chunk_size))
        for start in range(0, len(uid_bytes), step):
            uid_set = b",".join(uid_bytes[start : start + step])
            st_code, rows = imap.uid("FETCH", uid_set, spec)
            if st_code != "OK" or not rows:
                continue
            for item in rows:
                if (
                    isinstance(item, tuple)
                    and len(item) >= 2
                    and isinstance(item[0], (bytes, bytearray))
                    and isinstance(item[1], (bytes, bytearray))
                ):
                    entries.append(
                        cls._parseHeaderItem(bytes(item[0]), bytes(item[1]))
                    )
        return entries

    @classmethod
    def indexHeaders(
        cls,
        imap: Any,
        mailbox: str,
        gm_query: str,
        extra_headers: Optional[Sequence[str]] = None,
        chunk_size: int = DEFAULT_CHUNK_SIZE,
    ) -> List[Dict[str, Any]]:
        """Select mailbox readonly, run X-GM-RAW search, and fetch headers."""
        ok, _ = cls.selectMailbox(imap, mailbox, readonly=True)
        if not ok:
            return []
        uids = cls.searchRaw(imap, gm_query)
        if not uids:
            return []
        return cls.fetchHeaders(
            imap, uids, extra_headers=extra_headers, chunk_size=chunk_size
        )

    @classmethod
    def threadIdsForUids(
        cls,
        imap: Any,
        uids: Sequence[Union[bytes, str]],
        mailbox: Optional[str] = None,
        chunk_size: int = DEFAULT_CHUNK_SIZE,
    ) -> List[str]:
        """Fetch deduplicated X-GM-THRID strings for UIDs in bounded chunks."""
        uid_bytes = [
            bytes(u) if isinstance(u, (bytes, bytearray)) else str(u).encode("ascii")
            for u in (uids or ())
            if u
        ]
        if not uid_bytes:
            return []
        if mailbox:
            ok, _ = cls.selectMailbox(imap, mailbox, readonly=True)
            if not ok:
                return []
        thrids: List[str] = []
        seen = set()
        step = max(1, int(chunk_size))
        for start in range(0, len(uid_bytes), step):
            uid_set = b",".join(uid_bytes[start : start + step])
            st_code, rows = imap.uid("FETCH", uid_set, "(X-GM-THRID)")
            if st_code != "OK" or not rows:
                continue
            for item in rows:
                raw_meta = item[0] if isinstance(item, tuple) else item
                if not isinstance(raw_meta, (bytes, bytearray)):
                    continue
                for m_thr in cls._THRID_RE.finditer(bytes(raw_meta)):
                    tid = m_thr.group(1).decode("ascii")
                    if tid not in seen:
                        seen.add(tid)
                        thrids.append(tid)
        return thrids

    @classmethod
    def fetchRawMessages(
        cls,
        imap: Any,
        uids: Sequence[Union[bytes, str]],
        chunk_size: int = 25,
    ) -> Dict[str, bytes]:
        """Fetch raw RFC 822 message bytes keyed by UID string using PEEK."""
        uid_bytes = [
            bytes(u) if isinstance(u, (bytes, bytearray)) else str(u).encode("ascii")
            for u in (uids or ())
            if u
        ]
        if not uid_bytes:
            return {}
        out: Dict[str, bytes] = {}
        step = max(1, int(chunk_size))
        for start in range(0, len(uid_bytes), step):
            uid_set = b",".join(uid_bytes[start : start + step])
            st_code, rows = imap.uid("FETCH", uid_set, "(BODY.PEEK[])")
            if st_code != "OK" or not rows:
                continue
            for item in rows:
                if (
                    isinstance(item, tuple)
                    and len(item) >= 2
                    and isinstance(item[0], (bytes, bytearray))
                    and isinstance(item[1], (bytes, bytearray))
                ):
                    m_uid = cls._UID_RE.search(bytes(item[0]))
                    if m_uid:
                        out[m_uid.group(1).decode("ascii")] = bytes(item[1])
        return out

    @classmethod
    def ensureLabel(cls, imap: Any, label_name: str) -> None:
        """Create a Gmail label via IMAP if it does not already exist."""
        clean = str(label_name or "").strip().strip('"')
        if not clean:
            return
        try:
            imap.create(f'"{clean}"')
        except Exception:
            pass

    @classmethod
    def applyLabel(
        cls,
        imap: Any,
        mailbox: str,
        uids: Sequence[Union[bytes, str]],
        label_name: str,
        chunk_size: int = DEFAULT_CHUNK_SIZE,
    ) -> int:
        """Apply +X-GM-LABELS to UIDs in chunks and restore readonly mode."""
        clean_lbl = str(label_name or "").strip().strip('"')
        uid_bytes = [
            bytes(u) if isinstance(u, (bytes, bytearray)) else str(u).encode("ascii")
            for u in (uids or ())
            if u
        ]
        if not clean_lbl or not uid_bytes:
            return 0
        ok, _ = cls.selectMailbox(imap, mailbox, readonly=False)
        if not ok:
            return 0
        labeled = 0
        step = max(1, int(chunk_size))
        try:
            for start in range(0, len(uid_bytes), step):
                batch = uid_bytes[start : start + step]
                st_code, _ = imap.uid(
                    "STORE",
                    b",".join(batch),
                    "+X-GM-LABELS",
                    f'("{clean_lbl}")',
                )
                if st_code == "OK":
                    labeled += len(batch)
        finally:
            cls.selectMailbox(imap, mailbox, readonly=True)
        return labeled

    @classmethod
    def serializeMessage(cls, msg: Union[EmailMessage, bytes]) -> bytes:
        """Serialize EmailMessage with unfolded policy or pass through bytes."""
        if isinstance(msg, (bytes, bytearray)):
            return bytes(msg)
        return msg.as_bytes(policy=cls.UNFOLDED_SMTP_POLICY)

    @staticmethod
    def _sanitizeSlug(raw_slug: str) -> str:
        """Normalize a draft slug into a safe filename stem."""
        cleaned = re.sub(r"[^A-Za-z0-9_.-]+", "_", str(raw_slug or "").strip())
        cleaned = cleaned.strip("._-")
        return cleaned[:80] or "draft"

    def stageEml(
        self,
        msg: Union[EmailMessage, bytes],
        slug: str = "draft",
        out_dir: Optional[Path | str] = None,
    ) -> Dict[str, Any]:
        """Atomically persist raw RFC 5322 MIME bytes to a local .eml file."""
        target_dir = Path(out_dir) if out_dir is not None else self.fallback_dir
        if target_dir is None:
            raise ValueError(
                "Offline .eml staging requires out_dir or fallback_dir."
            )
        target_dir.mkdir(parents=True, exist_ok=True)
        raw = self.serializeMessage(msg)
        digest = hashlib.sha256(raw).hexdigest()
        stamp = int(float(self._clock_fn()))
        safe_slug = self._sanitizeSlug(slug)
        eml_path = target_dir / f"{safe_slug}_{stamp}.eml"
        if eml_path.exists():
            eml_path = target_dir / f"{safe_slug}_{stamp}_{digest[:8]}.eml"
        tmp_path = target_dir / f".{eml_path.name}.tmp"
        tmp_path.write_bytes(raw)
        os.replace(tmp_path, eml_path)
        return {
            "staged": True,
            "mode": "eml",
            "eml_path": str(eml_path),
            "bytes": len(raw),
            "sha256": digest,
        }

    def appendImap(
        self,
        msg: Union[EmailMessage, bytes],
        imap: Optional[Any] = None,
        mailbox: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Append MIME draft into IMAP Drafts without sending or expunging."""
        owned = imap is None
        conn = imap if imap is not None else self.connect()
        raw = self.serializeMessage(msg)
        digest = hashlib.sha256(raw).hexdigest()
        disp_box, wire_box = self._wireMailbox(
            mailbox or self.mailbox, quote=self._quote_mailbox
        )
        try:
            st_code, _ = conn.append(
                wire_box,
                "",
                imaplib.Time2Internaldate(float(self._clock_fn())),
                raw,
            )
        finally:
            if owned:
                self.safeLogout(conn)
        if st_code != "OK":
            raise RuntimeError(
                f"IMAP append to {disp_box} returned status {st_code!r}."
            )
        return {
            "staged": True,
            "mode": "imap",
            "mailbox": disp_box,
            "status": str(st_code),
            "bytes": len(raw),
            "sha256": digest,
        }

    def stageDraft(
        self,
        msg: Union[EmailMessage, bytes],
        imap: Optional[Any] = None,
        slug: str = "draft",
        fallback_dir: Optional[Path | str] = None,
        allow_fallback: bool = True,
        mailbox: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Append to IMAP Drafts, falling back to local .eml when offline."""
        eff_dir = fallback_dir if fallback_dir is not None else self.fallback_dir
        has_imap = (
            imap is not None
            or self._imap_factory is not None
            or self.account is not None
        )
        if has_imap:
            try:
                return self.appendImap(msg, imap=imap, mailbox=mailbox)
            except (OSError, imaplib.IMAP4.error, RuntimeError) as exc:
                if allow_fallback and eff_dir is not None:
                    res = self.stageEml(msg, slug=slug, out_dir=eff_dir)
                    res["fallback_reason"] = str(exc)
                    return res
                raise
        if allow_fallback and eff_dir is not None:
            res = self.stageEml(msg, slug=slug, out_dir=eff_dir)
            res["fallback_reason"] = "offline_no_imap"
            return res
        raise RuntimeError(
            "No IMAP connection or AccountConfig available for Drafts staging."
        )
