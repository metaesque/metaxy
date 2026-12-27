"""RFC 822 parser, DSN bounce and OOO detector, and inline-safe quote stripper."""

import email
from email.header import decode_header
import email.message
import email.policy
import email.utils
import html
from pathlib import Path
import re
import time
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple

from .MimeCodec import MimeCodec
from .OpsecGuard import OpsecGuard


class ThreadCleaner:
    """Parses RFC 822 emails, detects DSN/OOO noise, and strips quote footers."""

    INLINE_REPLY_CUE_RE = re.compile(
        r"(?:"
        r"\bin\s+(?:green|red|blue|yellow|purple|orange|bold|caps|italics|brackets)\b"
        r"|\b(?:responded|replied|answered|commented|noted|addressed)"
        r"\b[^\n.]{0,80}\b(?:inline|below|in\s+your\s+email)\b"
        r"|\b(?:added|inserted|wrote)\s+(?:my\s+|our\s+)?"
        r"(?:comments|notes|answers|responses)\s+(?:inline|below)\b"
        r"|\b(?:see|find|check)\s+(?:my\s+|our\s+)?(?:inline\s+)?"
        r"(?:answers|responses|comments|notes|replies)\s+(?:inline|below)\b"
        r"|\binline\s+(?:below|responses|answers|comments)\b"
        r")",
        re.IGNORECASE,
    )
    OUTLOOK_HEADER_PREFIXES = (
        "from:",
        "sent:",
        "to:",
        "cc:",
        "date:",
        "subject:",
        "importance:",
    )
    _DSN_SENDERS = (
        "mailer-daemon",
        "postmaster",
        "mail delivery subsystem",
        "mail administrator",
        "exchange",
    )
    _DSN_SUBJECTS = (
        "delivery status notification",
        "undeliverable:",
        "undeliverable ",
        "mail delivery failed",
        "delivery failure",
        "delivery has failed",
        "message blocked",
        "returned mail",
        "failure notice",
        "undelivered mail",
        "could not be delivered",
    )
    _DSN_BODY_PATTERNS = (
        r"wasn't delivered to\s+([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)",
        r"message to\s+([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)\s+has been blocked",
        r"delivery to the following recipient(?:s)? failed(?:\s+permanently)?:\s*([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)",
        r"delivery has failed to these recipients or groups:[\s\S]{0,160}?([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)",
        r"following recipient(?:\(s\)|s)? could not be reached:[\s\S]{0,120}?([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)",
        r"([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)\s+because the address couldn't be found",
        r"([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)\s+because the domain\s+[a-zA-Z0-9.-]+\s+couldn't be found",
        r"<([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)>:\s*(?:Relay|host|55\d|4\d\d|user|recipient)",
    )
    _REASON_PHRASES = (
        "wasn't delivered to",
        "has been blocked",
        "address not found",
        "domain",
        "couldn't be found",
        "550 ",
        "554 ",
        "relay access denied",
        "recipient address rejected",
        "user unknown",
        "permission to post",
    )
    _OOO_PHRASES = (
        "out of the office",
        "out of office",
        "away from the office",
        "currently on vacation",
        "in observance of",
        "will respond to your email when i return",
        "limited access to email",
    )
    _SCRIPT_STYLE_RE = re.compile(
        r"<" + r"(?:script|style)[^>]*>[\s\S]*?</" + r"(?:script|style)>",
        re.IGNORECASE,
    )
    _TAG_RE = re.compile(r"<[^>]+>")

    def __init__(
        self,
        self_addrs: Optional[Sequence[str]] = None,
        attachment_reader: Optional[Any] = None,
        redact_tokens: bool = False,
    ) -> None:
        """Bind optional self addresses, attachment reader, and redaction."""
        self.self_addrs: Set[str] = set(MimeCodec.parseEmails(self_addrs or ()))
        self.attachment_reader = attachment_reader
        self.redact_tokens = bool(redact_tokens)

    @classmethod
    def hasInlineCue(cls, top_text: str) -> bool:
        """Return True when top_text announces inline answers in quoted text."""
        if not top_text:
            return False
        return cls.INLINE_REPLY_CUE_RE.search(top_text) is not None

    @staticmethod
    def _isReplyBoundary(
        stripped_line: str, full_text: str, non_empty_seen: int
    ) -> bool:
        """Return True when stripped_line begins a quoted reply header block."""
        if re.match(r"^On\s+.+wrote:\Z", stripped_line, re.IGNORECASE):
            return True
        if stripped_line.startswith("-----Original Message-----"):
            return True
        if stripped_line.startswith("________________________________"):
            return True
        if (
            stripped_line.startswith("From:")
            and ("Sent:" in full_text or "Subject:" in full_text)
            and non_empty_seen > 2
        ):
            return True
        return False

    @classmethod
    def _collectInlineBlock(
        cls, lines: List[str], sep_idx: int, full_text: str
    ) -> str:
        """Preserve first quoted block carrying inline responses."""
        inline_lines: List[str] = [lines[sep_idx]]
        in_hdr = True
        body_seen = 0
        for sub_line in lines[sep_idx + 1 :]:
            raw_s = sub_line.strip()
            unquoted = re.sub(r"^(?:>\s*)+", "", raw_s).strip()
            if in_hdr:
                if not unquoted:
                    if len(inline_lines) > 1:
                        in_hdr = False
                    inline_lines.append(sub_line)
                    continue
                if unquoted.lower().startswith(cls.OUTLOOK_HEADER_PREFIXES):
                    inline_lines.append(sub_line)
                    continue
                in_hdr = False
            min_body = 2 if unquoted.lower().startswith("from:") else 1
            if body_seen >= min_body and cls._isReplyBoundary(
                unquoted, full_text, body_seen + 3
            ):
                break
            if unquoted:
                body_seen += 1
            inline_lines.append(sub_line)
        return "\n".join(inline_lines).strip()

    @staticmethod
    def _hasInterleavedAfter(lines: List[str], sep_idx: int) -> bool:
        """Return True when '>' quoted lines alternate with unquoted replies."""
        saw_quote = False
        for sub_line in lines[sep_idx + 1 :]:
            s = sub_line.strip()
            if not s:
                continue
            if s.startswith(">"):
                saw_quote = True
            elif saw_quote:
                return True
        return False

    @staticmethod
    def _trimTrailingQuotes(lines: List[str]) -> List[str]:
        """Drop pure trailing '>' quote lines while keeping interleaved ones."""
        end = len(lines)
        while end > 0:
            s = lines[end - 1].strip()
            if not s or s.startswith(">"):
                end -= 1
                continue
            break
        return lines[:end]

    @classmethod
    def stripQuoted(cls, text: str) -> str:
        """Strip terminal quoted footers while preserving inline replies."""
        lines = str(text or "").splitlines()
        top_lines: List[str] = []
        sep_idx: Optional[int] = None
        non_empty_top = 0
        for idx, line in enumerate(lines):
            s = line.strip()
            if cls._isReplyBoundary(s, text, non_empty_top):
                sep_idx = idx
                break
            if s and not s.startswith(">"):
                non_empty_top += 1
            top_lines.append(line)

        if non_empty_top > 0:
            top_lines = cls._trimTrailingQuotes(top_lines)
            if not any(
                ln.strip() and not ln.strip().startswith(">")
                for ln in top_lines
            ):
                top_lines = []
        else:
            top_lines = [ln for ln in top_lines if not ln.strip().startswith(">")]

        top_res = "\n".join(top_lines).strip()
        if sep_idx is None:
            return top_res if top_res else str(text or "").strip()

        keep_inline = cls.hasInlineCue(top_res) or cls._hasInterleavedAfter(
            lines, sep_idx
        )
        if not keep_inline:
            return top_res if top_res else str(text or "").strip()
        quoted_sec = cls._collectInlineBlock(lines, sep_idx, text)
        if not quoted_sec:
            return top_res if top_res else str(text or "").strip()
        return f"{top_res}\n\n{quoted_sec}" if top_res else quoted_sec

    @classmethod
    def _htmlToPlain(cls, raw_html: str) -> str:
        """Convert HTML email body into readable plain text."""
        no_code = cls._SCRIPT_STYLE_RE.sub(" ", raw_html)
        with_breaks = re.sub(
            r"<" + r"(?:br|p|div|li|tr)[^>]*>", "\n", no_code, flags=re.IGNORECASE
        )
        stripped = cls._TAG_RE.sub("", with_breaks)
        unescaped = html.unescape(stripped)
        return re.sub(r"\n{3,}", "\n\n", unescaped).strip()

    @classmethod
    def extractBody(
        cls, msg: email.message.EmailMessage
    ) -> Tuple[str, str]:
        """Extract (plain_body, html_body) from an RFC 822 EmailMessage."""
        plain_parts: List[str] = []
        html_parts: List[str] = []
        for part in msg.walk():
            if part.is_multipart():
                continue
            disp = str(part.get_content_disposition() or "").lower()
            if disp == "attachment":
                continue
            ctype = part.get_content_type()
            if ctype not in ("text/plain", "text/html"):
                continue
            raw_p = part.get_payload(decode=True)
            if raw_p is None:
                text_val = str(part.get_payload() or "")
            else:
                charset = part.get_content_charset() or "utf-8"
                try:
                    text_val = raw_p.decode(charset, errors="replace")
                except LookupError:
                    text_val = raw_p.decode("utf-8", errors="replace")
            if ctype == "text/plain":
                plain_parts.append(text_val)
            else:
                html_parts.append(text_val)
        html_body = "\n".join(html_parts).strip()
        plain_body = "\n".join(plain_parts).strip()
        if not plain_body and html_body:
            plain_body = cls._htmlToPlain(html_body)
        return plain_body, html_body

    @classmethod
    def _isDsnCandidate(
        cls, msg: email.message.EmailMessage, from_hdr: str, subj_hdr: str
    ) -> bool:
        """Return True when sender, subject, or MIME parts indicate a DSN."""
        f_low = from_hdr.lower()
        s_low = subj_hdr.lower()
        if any(tok in f_low for tok in cls._DSN_SENDERS):
            return True
        if any(s_low.startswith(p) or p in s_low for p in cls._DSN_SUBJECTS):
            return True
        return msg.get_content_type() == "multipart/report" or any(
            p.get_content_type()
            in ("message/delivery-status", "text/rfc822-headers")
            for p in msg.walk()
        )

    @classmethod
    def detectBounceDsn(
        cls,
        msg: email.message.EmailMessage,
        from_hdr: str,
        subj_hdr: str,
        full_body: str,
        self_addrs: Optional[Sequence[str]] = None,
        header_keys: Sequence[str] = (
            "X-WMC-Project",
            "X-WMC-RFQ-Key",
            "X-HCIP-RFQ-Key",
        ),
    ) -> Dict[str, Any]:
        """Inspect MIME message for DSN bounce status, recipients, and headers."""
        if not cls._isDsnCandidate(msg, from_hdr, subj_hdr):
            return {
                "is_bounce": False,
                "bounced_emails": [],
                "reason": "",
                "embedded_headers": {},
            }
        bounced: Set[str] = set()
        found_hdrs: Dict[str, str] = {}
        texts = [full_body]
        for part in msg.walk():
            for h_key in header_keys:
                if h_key not in found_hdrs:
                    h_val = str(part.get(h_key, "")).strip()
                    if h_val:
                        found_hdrs[h_key] = h_val
            x_fail = str(part.get("X-Failed-Recipients", "")).strip()
            if x_fail:
                bounced.update(MimeCodec.parseEmails(x_fail))
            if part.get_content_type() in (
                "text/plain",
                "text/html",
                "text/rfc822-headers",
                "message/delivery-status",
            ):
                raw_p = part.get_payload(decode=True)
                if raw_p:
                    texts.append(raw_p.decode("utf-8", errors="ignore"))
                elif isinstance(part.get_payload(), str):
                    texts.append(part.get_payload())
        blob = "\n".join(texts) + "\n" + msg.as_string()
        for h_key in header_keys:
            if h_key not in found_hdrs:
                m_h = re.search(
                    rf"{re.escape(h_key)}:\s*([A-Za-z0-9_.-]+)",
                    blob,
                    re.IGNORECASE,
                )
                if m_h:
                    found_hdrs[h_key] = m_h.group(1).strip()
        rec_rx = (
            r"(?:Final-Recipient|Original-Recipient)\s*:\s*(?:rfc822\s*;\s*)?"
            r"([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)"
        )
        for m_rec in re.finditer(rec_rx, blob, re.IGNORECASE):
            bounced.add(m_rec.group(1).strip().lower().rstrip("."))
        for pat in cls._DSN_BODY_PATTERNS:
            for m_b in re.finditer(pat, blob, re.IGNORECASE):
                bounced.add(m_b.group(1).strip().lower().rstrip("."))
        if not bounced:
            for cand in MimeCodec.parseEmails(full_body):
                dom = cand.split("@")[-1] if "@" in cand else ""
                if (
                    dom not in ("googlemail.com", "google.com")
                    and "mailer-daemon" not in cand
                    and "postmaster" not in cand
                ):
                    bounced.add(cand)
        for addr in MimeCodec.parseEmails(self_addrs or ()):
            bounced.discard(addr)
        bounced.discard("mailer-daemon@googlemail.com")
        bounced.discard("mailer-daemon@google.com")
        reason = subj_hdr
        for line in full_body.splitlines():
            s = line.strip()
            if any(p in s.lower() for p in cls._REASON_PHRASES):
                reason = s[:160]
                break
        return {
            "is_bounce": True,
            "bounced_emails": sorted(bounced),
            "reason": reason,
            "embedded_headers": found_hdrs,
        }

    @classmethod
    def isVacationOoo(
        cls,
        msg: email.message.EmailMessage,
        from_hdr: str,
        subj_hdr: str,
        delta_body: str,
        has_atts: bool = False,
        self_addrs: Optional[Sequence[str]] = None,
    ) -> bool:
        """Return True when message is a pure vacation OOO without referrals."""
        if has_atts:
            return False
        s_low = subj_hdr.lower()
        auto_sub = str(msg.get("Auto-Submitted", "")).strip().lower()
        is_auto = (
            s_low.startswith(
                (
                    "automatic reply:",
                    "auto-reply:",
                    "autoreply:",
                    "out of office:",
                )
            )
            or (auto_sub and auto_sub != "no")
            or bool(msg.get("X-Auto-Response-Suppress"))
        )
        if not is_auto or not any(
            p in delta_body.lower() for p in cls._OOO_PHRASES
        ):
            return False
        excl = set(MimeCodec.parseEmails(self_addrs or ()))
        senders = set(MimeCodec.parseEmails(from_hdr))
        referrals = set(MimeCodec.parseEmails(delta_body)) - senders - excl
        return len(referrals) == 0

    @staticmethod
    def _decodeHdr(raw_val: Any) -> str:
        """Decode RFC 2047 header text cleanly to UTF-8."""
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

    def _extractAttachments(
        self, msg: email.message.EmailMessage, att_cache_dir: Path
    ) -> List[Dict[str, Any]]:
        """Persist non-bounce attachments and run optional attachment_reader."""
        att_cache_dir.mkdir(parents=True, exist_ok=True)
        out: List[Dict[str, Any]] = []
        for idx, part in enumerate(msg.iter_attachments(), 1):
            fname = self._decodeHdr(part.get_filename() or f"att_{idx}.bin")
            safe_name = re.sub(r"[^A-Za-z0-9_.-]+", "_", fname).strip("._")
            safe_name = safe_name or f"att_{idx}.bin"
            payload = part.get_payload(decode=True) or b""
            dest = att_cache_dir / safe_name
            dest.write_bytes(payload)
            extracted = ""
            meta: Dict[str, Any] = {}
            if self.attachment_reader is not None and hasattr(
                self.attachment_reader, "extractText"
            ):
                extracted, meta = self.attachment_reader.extractText(dest)
            out.append(
                {
                    "filename": fname,
                    "path": str(dest),
                    "size_bytes": len(payload),
                    "content_type": part.get_content_type(),
                    "extracted_text": extracted,
                    "meta": meta,
                }
            )
        return out

    def parseMessage(
        self,
        raw_bytes: bytes,
        att_cache_dir: Optional[Path | str] = None,
        redact_tokens: Optional[bool] = None,
    ) -> Dict[str, Any]:
        """Parse raw RFC 822 bytes into a normalized, cleaned message dict."""
        msg = email.message_from_bytes(raw_bytes, policy=email.policy.default)
        from_hdr = self._decodeHdr(msg.get("From", ""))
        to_hdr = self._decodeHdr(msg.get("To", ""))
        cc_hdr = self._decodeHdr(msg.get("Cc", ""))
        subj_hdr = self._decodeHdr(msg.get("Subject", ""))
        date_hdr = self._decodeHdr(msg.get("Date", ""))
        try:
            date_ts = (
                email.utils.parsedate_to_datetime(date_hdr).timestamp()
                if date_hdr
                else time.time()
            )
        except Exception:
            date_ts = time.time()

        full_body, html_body = self.extractBody(msg)
        delta_body = self.stripQuoted(full_body)
        dsn = self.detectBounceDsn(
            msg, from_hdr, subj_hdr, full_body, self_addrs=tuple(self.self_addrs)
        )
        attachments: List[Dict[str, Any]] = []
        if not dsn["is_bounce"] and att_cache_dir is not None:
            attachments = self._extractAttachments(msg, Path(att_cache_dir))

        from_addrs = set(MimeCodec.parseEmails(from_hdr))
        is_ooo = False
        if dsn["is_bounce"]:
            direction = "BOUNCE_DSN"
        elif from_addrs & self.self_addrs:
            direction = "OUTBOUND"
        else:
            is_ooo = self.isVacationOoo(
                msg,
                from_hdr,
                subj_hdr,
                delta_body,
                has_atts=bool(attachments),
                self_addrs=tuple(self.self_addrs),
            )
            direction = "OOO" if is_ooo else "INBOUND"

        parsed: Dict[str, Any] = {
            "from": from_hdr,
            "to": to_hdr,
            "cc": cc_hdr,
            "subject": subj_hdr,
            "date": date_hdr,
            "date_ts": float(date_ts),
            "message_id": str(msg.get("Message-ID", "")).strip(),
            "in_reply_to": str(msg.get("In-Reply-To", "")).strip(),
            "references": str(msg.get("References", "")).strip(),
            "direction": direction,
            "is_bounce": dsn["is_bounce"],
            "bounced_emails": dsn["bounced_emails"],
            "bounce_reason": dsn["reason"],
            "embedded_headers": dsn["embedded_headers"],
            "is_ooo": is_ooo,
            "full_body": full_body,
            "delta_body": delta_body,
            "html_body": html_body,
            "attachments": attachments,
        }
        do_redact = self.redact_tokens if redact_tokens is None else bool(redact_tokens)
        if do_redact:
            parsed = OpsecGuard.redactMessage(parsed)
        return parsed
