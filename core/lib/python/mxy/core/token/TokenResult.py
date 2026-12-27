"""Canonical token count result and subword span formatting DTO."""

from typing import Any, Dict, List, Mapping, Optional, Sequence, Tuple


class TokenResult:
    """Immutable token count metrics, provenance, and optional subword spans."""

    SCHEMA_VERSION = 1
    DEFAULT_MAX_SPANS = 64

    def __init__(
        self,
        model: str,
        canonical_model: str,
        backend: str,
        token_count: int,
        exact: bool = True,
        char_count: int = 0,
        utf8_bytes: int = 0,
        line_count: int = 0,
        source: str = "<text>",
        spans: Optional[Sequence[Mapping[str, Any]]] = None,
        tokenizer_path: str = "",
        notes: Optional[Sequence[str]] = None,
    ) -> None:
        """Initialize validated token metrics, provenance, and subword spans."""
        model_s = str(model or "").strip()
        canon_s = str(canonical_model or model_s).strip()
        backend_s = str(backend or "").strip()
        if not model_s:
            raise ValueError("model must be non-empty")
        if not backend_s:
            raise ValueError("backend must be non-empty")
        for label, val in (
            ("token_count", token_count),
            ("char_count", char_count),
            ("utf8_bytes", utf8_bytes),
            ("line_count", line_count),
        ):
            if not isinstance(val, int) or isinstance(val, bool) or val < 0:
                raise ValueError(f"{label} must be a non-negative integer")
        self.model = model_s
        self.canonical_model = canon_s
        self.backend = backend_s
        self.token_count = token_count
        self.exact = bool(exact)
        self.char_count = char_count
        self.utf8_bytes = utf8_bytes
        self.line_count = line_count
        self.source = str(source or "<text>")
        self.tokenizer_path = str(tokenizer_path or "")
        self.notes: Tuple[str, ...] = tuple(
            str(item) for item in (notes or ()) if str(item).strip()
        )
        raw_spans = spans or ()
        self.spans: Tuple[Dict[str, Any], ...] = tuple(
            self.normalizeSpan(item, default_index=idx)
            for idx, item in enumerate(raw_spans)
        )

    @staticmethod
    def textMetrics(text: str) -> Tuple[int, int, int]:
        """Compute (char_count, utf8_bytes, line_count) for a text string."""
        raw = str(text or "")
        if not raw:
            return (0, 0, 0)
        return (len(raw), len(raw.encode("utf-8")), len(raw.splitlines()))

    @staticmethod
    def escapeDisplay(piece: str) -> str:
        """Format subword piece with visible escapes for whitespace and controls."""
        out: List[str] = []
        for ch in str(piece):
            code = ord(ch)
            if ch == "\n":
                out.append("\\n")
            elif ch == "\r":
                out.append("\\r")
            elif ch == "\t":
                out.append("\\t")
            elif ch == "\u2581":
                out.append("_")
            elif code < 32 or code == 127:
                out.append(f"\\x{code:02x}")
            else:
                out.append(ch)
        return "".join(out)

    @classmethod
    def normalizeSpan(
        cls,
        raw: Mapping[str, Any],
        default_index: int = 0,
    ) -> Dict[str, Any]:
        """Normalize a raw subword span mapping to canonical JSON-safe fields."""
        piece = str(raw.get("piece", ""))
        display = str(raw.get("display", "")) or cls.escapeDisplay(piece)
        tok_id = raw.get("id", raw.get("token_id"))
        norm_id = int(tok_id) if isinstance(tok_id, int) and not isinstance(tok_id, bool) else None
        start = raw.get("start", raw.get("char_start"))
        end = raw.get("end", raw.get("char_end"))
        norm_start = int(start) if isinstance(start, int) and not isinstance(start, bool) else None
        norm_end = int(end) if isinstance(end, int) and not isinstance(end, bool) else None
        raw_bytes = raw.get("utf8_bytes")
        byte_len = (
            int(raw_bytes)
            if isinstance(raw_bytes, int) and not isinstance(raw_bytes, bool)
            else len(piece.encode("utf-8"))
        )
        raw_idx = raw.get("index", default_index)
        idx = int(raw_idx) if isinstance(raw_idx, int) and not isinstance(raw_idx, bool) else default_index
        return {
            "index": idx,
            "id": norm_id,
            "piece": piece,
            "display": display,
            "start": norm_start,
            "end": norm_end,
            "utf8_bytes": max(0, byte_len),
        }

    def charsPerToken(self) -> float:
        """Return rounded characters per token, or 0.0 when token_count is 0."""
        if self.token_count <= 0:
            return 0.0
        return round(self.char_count / self.token_count, 4)

    def bytesPerToken(self) -> float:
        """Return rounded UTF-8 bytes per token, or 0.0 when token_count is 0."""
        if self.token_count <= 0:
            return 0.0
        return round(self.utf8_bytes / self.token_count, 4)

    def toDict(
        self,
        include_spans: bool = True,
        max_spans: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Serialize token result and optional bounded spans to a JSON dict."""
        payload: Dict[str, Any] = {
            "schema_version": self.SCHEMA_VERSION,
            "model": self.model,
            "canonical_model": self.canonical_model,
            "backend": self.backend,
            "exact": self.exact,
            "token_count": self.token_count,
            "char_count": self.char_count,
            "utf8_bytes": self.utf8_bytes,
            "line_count": self.line_count,
            "chars_per_token": self.charsPerToken(),
            "bytes_per_token": self.bytesPerToken(),
            "source": self.source,
            "tokenizer_path": self.tokenizer_path,
            "notes": list(self.notes),
        }
        if include_spans and self.spans:
            limit = len(self.spans) if max_spans is None else max(0, int(max_spans))
            shown = [dict(item) for item in self.spans[:limit]]
            payload["spans"] = shown
            payload["spans_total"] = len(self.spans)
            payload["spans_truncated"] = len(shown) < len(self.spans)
        return payload

    @classmethod
    def fromDict(cls, raw: Mapping[str, Any]) -> "TokenResult":
        """Hydrate a TokenResult instance from a serialized JSON dictionary."""
        return cls(
            model=str(raw.get("model") or ""),
            canonical_model=str(raw.get("canonical_model") or raw.get("model") or ""),
            backend=str(raw.get("backend") or ""),
            token_count=int(raw.get("token_count") or 0),
            exact=bool(raw.get("exact", True)),
            char_count=int(raw.get("char_count") or 0),
            utf8_bytes=int(raw.get("utf8_bytes") or 0),
            line_count=int(raw.get("line_count") or 0),
            source=str(raw.get("source") or "<text>"),
            spans=raw.get("spans") or (),
            tokenizer_path=str(raw.get("tokenizer_path") or ""),
            notes=raw.get("notes") or (),
        )

    def formatSpans(self, max_tokens: int = DEFAULT_MAX_SPANS) -> str:
        """Render bounded subword spans as readable single-line entries."""
        if not self.spans:
            return "(no subword spans captured)"
        limit = max(0, int(max_tokens))
        lines: List[str] = []
        for item in self.spans[:limit]:
            id_txt = "-" if item["id"] is None else str(item["id"])
            if item["start"] is not None and item["end"] is not None:
                loc = f"{item['start']}..{item['end']}, {item['utf8_bytes']}B"
            else:
                loc = f"{item['utf8_bytes']}B"
            lines.append(
                f"  [{item['index']:04d} id={id_txt}] "
                f"'{item['display']}' ({loc})"
            )
        omitted = len(self.spans) - len(lines)
        if omitted > 0:
            lines.append(
                f"  ... ({omitted} more spans omitted; total={len(self.spans)})"
            )
        return "\n".join(lines)

    def formatSummary(self) -> str:
        """Render a concise single-line human summary for CLI reporting."""
        mode = "exact" if self.exact else "est"
        return (
            f"{self.source}: {self.token_count:,} tok "
            f"[{self.canonical_model} via {self.backend}, {mode}] "
            f"({self.char_count:,} ch, {self.utf8_bytes:,} B, "
            f"{self.line_count:,} lines)"
        )

    @classmethod
    def aggregate(
        cls,
        results: Sequence["TokenResult"],
        source: str = "<total>",
    ) -> "TokenResult":
        """Aggregate numeric totals across a non-empty sequence of results."""
        if not results:
            raise ValueError("results must be non-empty")
        first = results[0]
        backends = sorted({item.backend for item in results})
        notes: List[str] = []
        for item in results:
            for note in item.notes:
                if note not in notes:
                    notes.append(note)
        return cls(
            model=first.model,
            canonical_model=first.canonical_model,
            backend="+".join(backends),
            token_count=sum(item.token_count for item in results),
            exact=all(item.exact for item in results),
            char_count=sum(item.char_count for item in results),
            utf8_bytes=sum(item.utf8_bytes for item in results),
            line_count=sum(item.line_count for item in results),
            source=source,
            tokenizer_path=first.tokenizer_path,
            notes=notes,
        )
