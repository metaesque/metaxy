"""Outbound forbidden-substring guard and inbound OTP/token redactor."""

import re
from typing import Any, Dict, List, Mapping, Optional, Sequence, Tuple


class OpsecGuard:
    """Enforces strictest-union outbound OPSEC and redacts inbound tokens."""

    _JWT_RE = re.compile(
        r"\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b"
    )
    _MAGIC_PARAM_RE = re.compile(
        r"([?&](?:token|magic_token|access_token|id_token|auth_token|"
        r"reset_token|login_token|code|otp|key|secret|sig|signature)=)"
        r"([^&\s<>\"']{6,})",
        re.IGNORECASE,
    )
    _BEARER_RE = re.compile(
        r"\b(Bearer\s+)([A-Za-z0-9._~+/=-]{16,})",
        re.IGNORECASE,
    )
    _OTP_PREFIX_RE = re.compile(
        r"((?:(?:verification|security|login|sign[- ]?in|one[- ]?time|2fa|mfa|"
        r"otp|auth(?:entication)?|confirmation)\s+"
        r"(?:code|pin|number|token|passcode)\s*(?:is|:|=|-)?\s*|"
        r"\b(?:passcode|otp)\s*(?:is|:|=|-)\s*))"
        r"(\b\d{4,8}\b|\b\d{3}[-\s]\d{3}\b)",
        re.IGNORECASE,
    )
    _OTP_SUFFIX_RE = re.compile(
        r"(\b\d{4,8}\b|\b\d{3}[-\s]\d{3}\b)"
        r"(\s+is\s+your\s+(?:verification|security|login|sign[- ]?in|"
        r"one[- ]?time|2fa|mfa|otp|confirmation)\s+(?:code|pin|passcode))",
        re.IGNORECASE,
    )

    @classmethod
    def unionForbidden(
        cls, *term_groups: Optional[Sequence[str]]
    ) -> Tuple[str, ...]:
        """Compute deduplicated strictest-union tuple of forbidden substrings."""
        merged: List[str] = []
        seen = set()
        for group in term_groups:
            if not group:
                continue
            for item in group:
                clean = str(item or "").strip()
                if clean and clean not in seen:
                    seen.add(clean)
                    merged.append(clean)
        return tuple(merged)

    @classmethod
    def findViolations(
        cls,
        forbidden: Sequence[str],
        subject: str = "",
        plain_body: str = "",
        html_body: str = "",
        extra_fields: Optional[Mapping[str, str]] = None,
    ) -> List[Tuple[str, str]]:
        """Return (field_name, term) pairs for forbidden outbound matches."""
        terms = cls.unionForbidden(forbidden)
        if not terms:
            return []
        haystacks: List[Tuple[str, str]] = [
            ("Subject", subject or ""),
            ("Plain body", plain_body or ""),
            ("HTML body", html_body or ""),
        ]
        if extra_fields:
            for name, val in extra_fields.items():
                haystacks.append((str(name), str(val or "")))
        hits: List[Tuple[str, str]] = []
        for term in terms:
            needle = term.lower()
            for field_name, content in haystacks:
                if needle in content.lower():
                    hits.append((field_name, term))
        return hits

    @classmethod
    def checkOutbound(
        cls,
        forbidden: Sequence[str],
        subject: str = "",
        plain_body: str = "",
        html_body: str = "",
        context_label: str = "",
        scope_label: str = "",
        extra_fields: Optional[Mapping[str, str]] = None,
    ) -> None:
        """Raise ValueError when outbound text matches any forbidden term."""
        hits = cls.findViolations(
            forbidden,
            subject=subject,
            plain_body=plain_body,
            html_body=html_body,
            extra_fields=extra_fields,
        )
        if not hits:
            return
        field_name, term = hits[0]
        ctx = f" for '{context_label}'" if context_label else ""
        scope = f" in project '{scope_label}'" if scope_label else ""
        raise ValueError(
            f"OPSEC / Cross-Project Guard blocked outbound "
            f"{field_name}{ctx}: forbidden substring {term!r}{scope}."
        )

    @classmethod
    def redactTokens(cls, text: str) -> Tuple[str, List[Dict[str, Any]]]:
        """Redact inbound OTPs, JWTs, Bearer tokens, and magic-link params."""
        if not text:
            return "", []
        out = str(text)
        counts: Dict[str, int] = {}

        def _apply(
            pattern: re.Pattern[str], repl: str, kind: str, buf: str
        ) -> str:
            updated, hits = pattern.subn(repl, buf)
            if hits:
                counts[kind] = counts.get(kind, 0) + hits
            return updated

        out = _apply(cls._JWT_RE, "[REDACTED_JWT]", "jwt", out)
        out = _apply(
            cls._MAGIC_PARAM_RE, r"\1[REDACTED_TOKEN]", "magic_link", out
        )
        out = _apply(cls._BEARER_RE, r"\1[REDACTED_TOKEN]", "bearer", out)
        out = _apply(cls._OTP_PREFIX_RE, r"\1[REDACTED_OTP]", "otp", out)
        out = _apply(cls._OTP_SUFFIX_RE, r"[REDACTED_OTP]\2", "otp", out)
        summary = [
            {"kind": kind, "count": cnt}
            for kind, cnt in sorted(counts.items())
        ]
        return out, summary

    @classmethod
    def redactMessage(
        cls,
        parsed_msg: Mapping[str, Any],
        fields: Sequence[str] = (
            "subject",
            "plain_body",
            "full_body",
            "delta_body",
            "html_body",
        ),
    ) -> Dict[str, Any]:
        """Return shallow copy of parsed_msg with inbound tokens redacted."""
        result = dict(parsed_msg)
        totals: Dict[str, int] = {}
        for field in fields:
            val = result.get(field)
            if isinstance(val, str) and val:
                cleaned, hits = cls.redactTokens(val)
                result[field] = cleaned
                for item in hits:
                    kind = str(item["kind"])
                    totals[kind] = totals.get(kind, 0) + int(item["count"])
        result["redacted_tokens"] = [
            {"kind": kind, "count": cnt}
            for kind, cnt in sorted(totals.items())
        ]
        return result
