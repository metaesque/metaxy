"""Multipart plain-text/HTML email compiler, MIME DTO, and threading helper."""

from email.message import EmailMessage
import email.policy
import email.utils
import html
import re
import time
from typing import (
    Any,
    Callable,
    Dict,
    List,
    Mapping,
    Optional,
    Sequence,
    Set,
    Tuple,
)

from .OpsecGuard import OpsecGuard


class MimeCodec:
    """Compiles Gmail-safe HTML, unfolded RFC 5322 MIME, and reply headers."""

    SECTION_HEADING_COLOR = "#5b21b6"
    DEFAULT_FROM_ADDR = "noreply@example.invalid"
    DEFAULT_ID_DOMAIN = "localhost"
    DEFAULT_REF_PREFIXES = ("Reference:",)
    CONSUMER_DOMAINS = frozenset(
        {
            "gmail.com",
            "googlemail.com",
            "googlegroups.com",
            "yahoo.com",
            "yahoo.ca",
            "hotmail.com",
            "outlook.com",
            "live.com",
            "icloud.com",
            "me.com",
            "aol.com",
            "proton.me",
            "protonmail.com",
        }
    )
    UNFOLDED_SMTP_POLICY = email.policy.SMTP.clone(max_line_length=998)
    _EMAIL_RX = re.compile(
        r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+"
    )
    _TABLE_SEP_RX = re.compile(r"^\|?[\s:]*-{3,}[\s:]*(?:\|[\s:]*-{3,}[\s:]*)+\|?$")

    def __init__(
        self,
        sender_email: str = "",
        signature_exact_matches: Optional[Sequence[str]] = None,
        signature_prefix_matches: Optional[Sequence[str]] = None,
        ref_labels: Optional[Sequence[str]] = None,
    ) -> None:
        """Configure optional sender email, signature markers, and ref labels."""
        self.sender_email = str(sender_email or "").strip()
        self.signature_exact_matches: Tuple[str, ...] = tuple(
            str(x) for x in (signature_exact_matches or ()) if str(x).strip()
        )
        self.signature_prefix_matches: Tuple[str, ...] = tuple(
            str(x) for x in (signature_prefix_matches or ()) if str(x).strip()
        )
        if ref_labels is not None:
            norm = tuple(
                f"{str(lbl).strip().rstrip(':')}:"
                for lbl in ref_labels
                if str(lbl).strip()
            )
            self.ref_prefixes: Tuple[str, ...] = norm or self.DEFAULT_REF_PREFIXES
        else:
            self.ref_prefixes = self.DEFAULT_REF_PREFIXES

    @staticmethod
    def escapeMdCell(val: Any) -> str:
        """Escape pipe and newline characters for Markdown table cells."""
        if val is None:
            return "\u2014"
        s = str(val).replace("\r", " ").replace("\n", " ").strip()
        return s.replace("|", "\\|") if s else "\u2014"

    @staticmethod
    def sanitizeProse(md_body: str) -> str:
        """Strip inline backticks and normalize em/en-dashes to hyphens."""
        text = str(md_body or "").replace("\x60", "")
        return re.sub(r"\s*[\u2014\u2013]\s*", " - ", text)

    @classmethod
    def stripMd(cls, md_body: str) -> str:
        """Sanitize outbound prose and strip Markdown headings and bolding."""
        text = cls.sanitizeProse(md_body)
        text = re.sub(r"^#{2,4}\s+", "", text, flags=re.MULTILINE)
        return re.sub(r"\*\*(.+?)\*\*", r"\1", text)

    @staticmethod
    def formatInlineMd(escaped_text: str) -> str:
        """Convert **bold** spans to strong tags on HTML-escaped text."""
        repl = "<" + "strong>\\1</" + "strong>"
        return re.sub(r"\*\*(.+?)\*\*", repl, escaped_text)

    @staticmethod
    def classifyListLine(raw_line: str) -> Optional[Tuple[int, str, str]]:
        """Return (level, 'ul'|'ol', item_text) for list lines, or None."""
        expanded = raw_line.expandtabs(4)
        stripped = expanded.lstrip(" ")
        if not stripped:
            return None
        level = 1 if (len(expanded) - len(stripped)) >= 2 else 0
        if stripped.startswith("* ") or stripped.startswith("- "):
            return level, "ul", stripped[2:].strip()
        m_ol = re.match(r"^(\d+)[.)]\s+(.*)$", stripped)
        if m_ol is not None:
            return level, "ol", m_ol.group(2).strip()
        return None

    def _isSignatureOpener(self, stripped: str) -> bool:
        """Return True when stripped line opens a configured signature block."""
        if stripped in self.signature_exact_matches:
            return True
        return any(
            stripped.startswith(pref) for pref in self.signature_prefix_matches
        )

    def _isRefFooterLine(self, stripped: str) -> bool:
        """Return True when stripped line starts with a configured ref label."""
        return any(stripped.startswith(pref) for pref in self.ref_prefixes)

    @staticmethod
    def _closeSubList(state: Dict[str, Any], parts: List[str]) -> None:
        """Close active nested ul/ol list if currently open."""
        if state["sub_type"] is not None:
            parts.append("</" + f"{state['sub_type']}>")
            state["sub_type"] = None

    @classmethod
    def _closeAllLists(cls, state: Dict[str, Any], parts: List[str]) -> None:
        """Close active nested and top-level ul/ol lists and li tags."""
        cls._closeSubList(state, parts)
        if state["top_li_open"]:
            parts.append("</" + "li>")
            state["top_li_open"] = False
        if state["top_type"] is not None:
            parts.append("</" + f"{state['top_type']}>")
            state["top_type"] = None

    def _appendListItem(
        self,
        state: Dict[str, Any],
        parts: List[str],
        list_info: Tuple[int, str, str],
    ) -> None:
        """Append a top-level or nested list item into HTML output parts."""
        if state["in_sig"]:
            parts.append("</" + "p>")
            state["in_sig"] = False
        level, ltype, item_txt = list_info
        item_html = self.formatInlineMd(html.escape(item_txt))
        if level == 0 or state["top_type"] is None:
            self._closeSubList(state, parts)
            if state["top_type"] != ltype:
                self._closeAllLists(state, parts)
                parts.append(
                    "<"
                    + f'{ltype} style="margin: 4px 0 12px 22px; padding: 0;">'
                )
                state["top_type"] = ltype
            elif state["top_li_open"]:
                parts.append("</" + "li>")
                state["top_li_open"] = False
            mb = "6px" if ltype == "ol" else "8px"
            parts.append("<" + f'li style="margin-bottom: {mb};">{item_html}')
            state["top_li_open"] = True
            return
        if state["sub_type"] != ltype:
            self._closeSubList(state, parts)
            parts.append(
                "<" + f'{ltype} style="margin: 6px 0 4px 20px; padding: 0;">'
            )
            state["sub_type"] = ltype
        parts.append(
            "<" + f'li style="margin-bottom: 5px;">{item_html}</' + "li>"
        )

    @staticmethod
    def _splitTableRow(stripped: str) -> List[str]:
        """Split a Markdown pipe-table row into trimmed cell strings."""
        inner = stripped.strip()
        if inner.startswith("|"):
            inner = inner[1:]
        if inner.endswith("|"):
            inner = inner[:-1]
        return [c.strip().replace("\\|", "|") for c in re.split(r"(?<!\\)\|", inner)]

    @classmethod
    def _renderTableHtml(cls, table_lines: Sequence[str]) -> str:
        """Render a buffered Markdown pipe table as Gmail-safe inline HTML."""
        headers = cls._splitTableRow(table_lines[0])
        rows = [cls._splitTableRow(ln) for ln in table_lines[2:]]
        th_style = (
            "border: 1px solid #cbd5e1; background: #f8fafc; "
            "padding: 6px 8px; text-align: left; font-weight: 700;"
        )
        td_style = "border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left;"
        out = [
            "<"
            + 'table style="border-collapse: collapse; margin: 10px 0 12px 0; '
            'font-size: 13px; width: 100%;">'
        ]
        head_cells = "".join(
            "<"
            + f'th style="{th_style}">'
            + cls.formatInlineMd(html.escape(c))
            + "</"
            + "th>"
            for c in headers
        )
        out.append("<" + "thead><" + f"tr>{head_cells}</" + "tr></" + "thead>")
        body_rows: List[str] = []
        for row in rows:
            cells = "".join(
                "<"
                + f'td style="{td_style}">'
                + cls.formatInlineMd(html.escape(c))
                + "</"
                + "td>"
                for c in row
            )
            body_rows.append("<" + f"tr>{cells}</" + "tr>")
        out.append("<" + f"tbody>{''.join(body_rows)}</" + "tbody>")
        out.append("</" + "table>")
        return "\n".join(out)

    def _renderHeadingHtml(self, stripped: str) -> str:
        """Render a Markdown H2/H3 line as a styled Gmail paragraph."""
        raw_heading = re.sub(r"^#{2,4}\s+", "", stripped).strip()
        clean_heading = re.sub(r"\*\*(.+?)\*\*", r"\1", raw_heading)
        heading_text = html.escape(clean_heading)
        return (
            "<"
            + f'p style="font-size: 15px; font-weight: 700; '
            f"color: {self.SECTION_HEADING_COLOR}; "
            f"border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; "
            f'margin: 16px 0 8px 0;">{heading_text}</' + "p>"
        )

    def _appendSigCont(
        self,
        stripped: str,
        has_ref_footer: bool,
        state: Dict[str, Any],
        parts: List[str],
    ) -> None:
        """Append a continuation or closing line inside a signature block."""
        sig_line = self.formatInlineMd(html.escape(stripped))
        if self._isRefFooterLine(stripped):
            parts.append(
                "<"
                + 'span style="font-size: 11px; color: #64748b;">'
                + f"{sig_line}</"
                + "span></"
                + "p>"
            )
            state["in_sig"] = False
        elif (
            stripped.startswith("Email:")
            or (self.sender_email and stripped == self.sender_email)
        ) and not has_ref_footer:
            parts.append(f"{sig_line}</" + "p>")
            state["in_sig"] = False
        else:
            parts.append(f"{sig_line}<" + "br>")

    def _consumeTable(
        self, lines: Sequence[str], idx: int
    ) -> Tuple[Optional[str], int]:
        """Consume a Markdown pipe table starting at idx when valid."""
        if idx + 1 >= len(lines):
            return None, idx
        cur = lines[idx].strip()
        nxt = lines[idx + 1].strip()
        if "|" not in cur or not self._TABLE_SEP_RX.match(nxt):
            return None, idx
        buf = [cur, nxt]
        pos = idx + 2
        while pos < len(lines):
            cand = lines[pos].strip()
            if not cand or "|" not in cand:
                break
            buf.append(cand)
            pos += 1
        return self._renderTableHtml(buf), pos

    def markdownToHtml(self, md_body: str) -> str:
        """Convert Markdown prose into Gmail-safe HTML with lists and tables."""
        clean_md = self.sanitizeProse(md_body)
        lines = clean_md.splitlines()
        has_ref = any(self._isRefFooterLine(ln.strip()) for ln in lines)
        parts = [
            "<"
            + 'div style="font-family: Arial, Helvetica, sans-serif; '
            'font-size: 13.5px; line-height: 1.48; color: #222222;">'
        ]
        state: Dict[str, Any] = {
            "top_type": None,
            "top_li_open": False,
            "sub_type": None,
            "in_sig": False,
        }
        idx = 0
        while idx < len(lines):
            raw_line = lines[idx]
            stripped = raw_line.strip()
            if not stripped:
                if state["top_type"] is None and state["in_sig"]:
                    parts.append("</" + "p>")
                    state["in_sig"] = False
                idx += 1
                continue
            table_html, next_idx = self._consumeTable(lines, idx)
            if table_html is not None:
                self._closeAllLists(state, parts)
                parts.append(table_html)
                idx = next_idx
                continue
            list_info = self.classifyListLine(raw_line)
            if list_info is not None:
                self._appendListItem(state, parts, list_info)
                idx += 1
                continue
            self._closeAllLists(state, parts)
            if stripped.startswith(("### ", "## ")):
                parts.append(self._renderHeadingHtml(stripped))
            elif self._isSignatureOpener(stripped):
                state["in_sig"] = True
                sig_h = self.formatInlineMd(html.escape(stripped))
                parts.append(
                    "<" + f'p style="margin: 12px 0 0 0;">{sig_h}<' + "br>"
                )
            elif state["in_sig"]:
                self._appendSigCont(stripped, has_ref, state, parts)
            else:
                p_h = self.formatInlineMd(html.escape(stripped))
                parts.append(
                    "<" + f'p style="margin: 0 0 10px 0;">{p_h}</' + "p>"
                )
            idx += 1
        if state["in_sig"]:
            parts.append("</" + "p>")
        self._closeAllLists(state, parts)
        parts.append("</" + "div>")
        return "\n".join(parts)

    @classmethod
    def parseEmails(cls, raw_val: Any) -> List[str]:
        """Extract deduplicated lowercase email addresses from raw input."""
        if not raw_val:
            return []
        joined = (
            ", ".join(str(x) for x in raw_val if x)
            if isinstance(raw_val, (list, tuple, set))
            else str(raw_val)
        )
        out: List[str] = []
        for addr in cls._EMAIL_RX.findall(joined):
            clean = addr.strip().lower().rstrip(".")
            if clean and clean not in out:
                out.append(clean)
        return out

    @classmethod
    def parseDomains(
        cls,
        raw_domains: Any,
        excluded_domains: Optional[Sequence[str]] = None,
    ) -> List[str]:
        """Extract non-consumer corporate domains from a string or iterable."""
        if not raw_domains:
            return []
        blocked = set(cls.CONSUMER_DOMAINS)
        for dom in excluded_domains or ():
            clean_b = str(dom or "").strip().lower().lstrip("@").rstrip(".")
            if clean_b:
                blocked.add(clean_b)
        items = (
            raw_domains
            if isinstance(raw_domains, (list, tuple, set))
            else re.split(r"[,;\s]+", str(raw_domains))
        )
        out: List[str] = []
        for item in items:
            dom = str(item).strip().lower().lstrip("@").rstrip(".")
            if dom and "." in dom and dom not in blocked and dom not in out:
                out.append(dom)
        return out

    @classmethod
    def mergeCc(
        cls,
        base_cc: Any,
        extra_cc_list: Any,
        exclude_addrs: Sequence[str],
        sender_email: str = "",
    ) -> str:
        """Combine base CC and extra CC excluding To, bad, and self."""
        excl = {a.lower() for a in cls.parseEmails(exclude_addrs)}
        clean_sender = str(sender_email or "").strip().lower()
        if clean_sender:
            excl.add(clean_sender)
        combined = cls.parseEmails(base_cc) + cls.parseEmails(extra_cc_list)
        out: List[str] = []
        for addr in combined:
            if addr.lower() not in excl and addr not in out:
                out.append(addr)
        return ", ".join(out)

    @classmethod
    def serializeMime(cls, msg: EmailMessage) -> bytes:
        """Serialize EmailMessage with max_line_length 998 for clean headers."""
        return msg.as_bytes(policy=cls.UNFOLDED_SMTP_POLICY)

    @staticmethod
    def _joinHeaderValues(raw_val: Any) -> str:
        """Normalize a string or sequence of header tokens into a CSV string."""
        if not raw_val:
            return ""
        if isinstance(raw_val, (list, tuple, set)):
            return ", ".join(str(x).strip() for x in raw_val if str(x).strip())
        return str(raw_val).strip()

    @classmethod
    def _applyExtraHeaders(
        cls, msg: EmailMessage, spec: Mapping[str, Any]
    ) -> None:
        """Attach threading and custom extension headers to msg."""
        in_reply_to = str(spec.get("in_reply_to") or "").strip()
        if in_reply_to:
            msg["In-Reply-To"] = in_reply_to
        raw_refs = spec.get("references")
        refs_str = (
            " ".join(str(x).strip() for x in raw_refs if str(x).strip())
            if isinstance(raw_refs, (list, tuple, set))
            else str(raw_refs or "").strip()
        )
        if refs_str:
            msg["References"] = refs_str
        extra_hdrs = spec.get("headers") or {}
        if isinstance(extra_hdrs, Mapping):
            for h_key, h_val in extra_hdrs.items():
                clean_k = str(h_key or "").strip()
                clean_v = str(h_val or "").strip()
                if clean_k and clean_v:
                    msg[clean_k] = clean_v

    @classmethod
    def buildMessage(
        cls,
        spec: Mapping[str, Any],
        clock_fn: Callable[[], float] = time.time,
    ) -> EmailMessage:
        """Build unfolded RFC 5322 multipart EmailMessage from a plain DTO."""
        to_str = cls._joinHeaderValues(spec.get("to"))
        if not to_str:
            raise ValueError(
                "Outbound email requires at least one 'to' recipient."
            )
        subj = str(spec.get("subject") or "")
        plain_body = str(spec.get("plain_body") or "")
        html_body = str(spec.get("html_body") or "")
        forbidden = spec.get("forbidden_substrings") or ()
        if forbidden:
            OpsecGuard.checkOutbound(
                forbidden,
                subject=subj,
                plain_body=plain_body,
                html_body=html_body,
                context_label=str(spec.get("context_label") or ""),
                scope_label=str(spec.get("scope_label") or ""),
            )
        msg = EmailMessage(policy=cls.UNFOLDED_SMTP_POLICY)
        msg["From"] = str(spec.get("from_addr") or cls.DEFAULT_FROM_ADDR)
        msg["To"] = to_str
        for key, hdr in (("cc", "Cc"), ("bcc", "Bcc"), ("reply_to", "Reply-To")):
            val = cls._joinHeaderValues(spec.get(key))
            if val:
                msg[hdr] = val
        msg["Subject"] = subj
        raw_ts = spec.get("date_ts")
        eff_ts = float(raw_ts) if raw_ts is not None else float(clock_fn())
        msg["Date"] = email.utils.formatdate(eff_ts, localtime=True)
        raw_mid = str(spec.get("message_id") or "").strip()
        if raw_mid:
            msg["Message-ID"] = raw_mid
        else:
            prefix = str(spec.get("id_prefix") or "wmc-msg").strip()
            domain = str(spec.get("id_domain") or cls.DEFAULT_ID_DOMAIN).strip()
            msg["Message-ID"] = f"<{prefix}-{int(eff_ts)}@{domain}>"
        cls._applyExtraHeaders(msg, spec)
        msg.set_content(plain_body)
        if html_body:
            msg.add_alternative(html_body, subtype="html")
        return msg

    @staticmethod
    def ensureRePrefix(subject_str: str) -> str:
        """Ensure subject_str begins with Re: without duplicating prefixes."""
        clean = str(subject_str or "").strip()
        if not clean:
            return "Re:"
        return clean if clean.lower().startswith("re:") else f"Re: {clean}"

    @staticmethod
    def _injectForkLabel(raw_subject: str, fork_label: str) -> str:
        """Append fork_label inside trailing parens or at subject end."""
        clean_subj = re.sub(
            r"^(?:re|fw|fwd)\s*:\s*", "", str(raw_subject or "").strip(), flags=re.I
        )
        lbl = str(fork_label or "").strip()
        if not lbl or lbl.lower() in clean_subj.lower():
            return clean_subj
        if clean_subj.endswith(")") and "(" in clean_subj:
            open_idx = clean_subj.rfind("(")
            inner = clean_subj[open_idx + 1 : -1].strip()
            if inner and lbl.lower() not in inner.lower():
                return f"{clean_subj[:open_idx]}({inner} - {lbl})"
        return f"{clean_subj} - {lbl}"

    @classmethod
    def normalizeReplySpec(
        cls,
        msgs: Sequence[Mapping[str, Any]],
        fallback_subject: str = "",
        subject_override: Optional[object] = None,
        fork_label: str = "",
        noise_directions: Sequence[str] = ("BOUNCE_DSN", "VENDOR_OOO"),
    ) -> Dict[str, Optional[str]]:
        """Normalize campaign-agnostic subject, In-Reply-To, and References."""
        noise = set(noise_directions or ())
        real = [
            m
            for m in (msgs or ())
            if isinstance(m, Mapping) and m.get("direction") not in noise
        ]
        last = real[-1] if real else None
        irt = str(last.get("message_id") or "").strip() if last else ""
        in_reply_to: Optional[str] = irt or None
        refs: Optional[str] = (
            f"{last.get('references', '')} {irt}".strip()
            if (last and irt)
            else None
        )
        clean_ov = str(subject_override or "").strip()
        if clean_ov:
            return {
                "subject": clean_ov,
                "in_reply_to": in_reply_to,
                "references": refs,
            }
        if last is None:
            return {
                "subject": cls.ensureRePrefix(str(fallback_subject or "")),
                "in_reply_to": None,
                "references": None,
            }
        raw_subj = str(last.get("subject") or "").strip()
        if raw_subj and str(fork_label or "").strip():
            base = cls._injectForkLabel(raw_subj, fork_label)
        else:
            base = raw_subj or str(fallback_subject or "")
        return {
            "subject": cls.ensureRePrefix(base),
            "in_reply_to": in_reply_to,
            "references": refs,
        }

    @staticmethod
    def isForeignTo(
        outbound_to: Sequence[str],
        sender_email: str,
        allowed_addrs: Sequence[str] = (),
        allowed_domains: Sequence[str] = (),
        primary_set: Optional[Sequence[str]] = None,
    ) -> bool:
        """Return True when outbound To spans foreign or multiple domains."""
        sender = str(sender_email or "").strip().lower()
        cleaned = [str(a).strip().lower() for a in outbound_to if a and str(a).strip().lower() != sender]
        if not cleaned:
            return False
        to_doms = {a.split("@", 1)[1] for a in cleaned if "@" in a}
        if len(to_doms) > 1:
            return True
        allow_a = {str(a).strip().lower() for a in allowed_addrs if str(a).strip()}
        allow_d = {
            str(d).strip().lower().lstrip("@").rstrip(".")
            for d in allowed_domains
            if str(d).strip()
        }
        if allow_a or allow_d:
            for addr in cleaned:
                dom = addr.split("@", 1)[1] if "@" in addr else ""
                if addr not in allow_a and dom not in allow_d:
                    return True
        if primary_set:
            p_doms = {
                str(a).strip().lower().split("@", 1)[1]
                for a in primary_set
                if "@" in str(a)
            }
            if p_doms and not to_doms.issubset(p_doms | allow_d):
                return True
        return False

    @staticmethod
    def _mergeCleanAddrs(candidates: Sequence[str], excluded: Set[str]) -> str:
        """Deduplicate candidate addresses excluding blocked or daemon boxes."""
        return ", ".join(
            dict.fromkeys(
                a
                for a in candidates
                if a not in excluded
                and "mailer-daemon" not in a
                and "postmaster" not in a
            )
        )

    @classmethod
    def _collectBurstCc(
        cls,
        burst_list: Sequence[Mapping[str, Any]],
        sender_email: str,
        allowed_addrs: Set[str],
        allowed_domains: Set[str],
        primary_set: Set[str],
        seed_cc: Sequence[str],
        excluded: Set[str],
    ) -> str:
        """Collect deduplicated burst CC addresses excluding primary and self."""
        cands: List[str] = []
        for bm in burst_list:
            bm_dir = str(bm.get("direction") or "")
            if bm_dir in ("VENDOR_INBOUND", "INBOUND"):
                for fld in ("from", "to", "cc"):
                    cands.extend(cls.parseEmails(bm.get(fld, "")))
            elif bm_dir in ("WADE_OUTBOUND", "OUTBOUND"):
                out_to = cls.parseEmails(bm.get("to", ""))
                if not cls.isForeignTo(
                    out_to, sender_email, allowed_addrs, allowed_domains, primary_set
                ):
                    cands.extend(out_to)
                cands.extend(cls.parseEmails(bm.get("cc", "")))
            else:
                cands.extend(cls.parseEmails(bm.get("to", "")))
                cands.extend(cls.parseEmails(bm.get("cc", "")))
        cands.extend(seed_cc)
        return cls._mergeCleanAddrs(cands, excluded)

    @classmethod
    def normalizeReplyTargets(
        cls,
        last_msg: Optional[Mapping[str, Any]],
        sender_email: str,
        fallback_to: Any,
        base_cc: Any = (),
        extra_cc: Any = (),
        excluded_addrs: Sequence[str] = (),
        allowed_addrs: Sequence[str] = (),
        allowed_domains: Sequence[str] = (),
        to_override: Optional[object] = None,
        burst_msgs: Optional[Sequence[Mapping[str, Any]]] = None,
    ) -> Tuple[str, str]:
        """Compute campaign-agnostic leak-safe (To, Cc) headers from DTOs."""
        sender = str(sender_email or "").strip().lower()
        excl_base = set(cls.parseEmails(excluded_addrs)) | (
            {sender} if sender else set()
        )
        allow_a = set(cls.parseEmails(allowed_addrs))
        allow_d = {
            str(d).strip().lower().lstrip("@").rstrip(".")
            for d in (allowed_domains or ())
            if str(d).strip()
        }
        seed_cc = cls.parseEmails(base_cc) + cls.parseEmails(extra_cc)
        fb_str = (
            fallback_to
            if isinstance(fallback_to, str)
            else ", ".join(cls.parseEmails(fallback_to))
        )
        if to_override:
            ov = cls.parseEmails(to_override)
            reply_to = ", ".join(ov) if ov else str(to_override).strip()
            return reply_to, cls._mergeCleanAddrs(seed_cc, set(ov) | excl_base)
        if not last_msg:
            return fb_str, cls._mergeCleanAddrs(
                seed_cc, set(cls.parseEmails(fb_str)) | excl_base
            )
        if str(last_msg.get("direction") or "") in ("VENDOR_INBOUND", "INBOUND"):
            reply_to = str(last_msg.get("from") or "")
        else:
            out_last = cls.parseEmails(last_msg.get("to", ""))
            if cls.isForeignTo(out_last, sender, allow_a, allow_d):
                filt = [
                    a
                    for a in out_last
                    if a in allow_a
                    or (a.split("@", 1)[1] if "@" in a else "") in allow_d
                ]
                reply_to = ", ".join(filt) if filt else fb_str
            else:
                reply_to = str(last_msg.get("to") or fb_str)
        prim = set(cls.parseEmails(reply_to))
        burst = list(burst_msgs) if burst_msgs else [last_msg]
        cc_str = cls._collectBurstCc(
            burst, sender, allow_a, allow_d, prim, seed_cc, prim | excl_base
        )
        return reply_to, cc_str
