"""Immutable provenance sidecar record for mxy.core.archive CAS blobs."""

import datetime
import json
import re
from typing import Any, Dict, Mapping, Optional, Tuple


class CasProvenanceEntry:
    """Represents one append-only provenance event in a .jsonl sidecar."""

    SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
    MD5_RE = re.compile(r"^[0-9a-f]{32}$")
    SAFE_EXT_RE = re.compile(r"^\.[a-z0-9]{1,15}$")

    def __init__(
        self,
        sha256: str,
        md5: str,
        size_bytes: int,
        canonical_ext: str = "",
        source_kind: str = "google_takeout",
        account: str = "",
        snapshot_id: str = "",
        rel_path: str = "",
        original_name: str = "",
        logical_name: str = "",
        turn_token: str = "",
        ingested_at: Optional[str] = None,
        extra: Optional[Mapping[str, Any]] = None,
    ) -> None:
        """Validate digests and initialize provenance metadata."""
        norm_sha = str(sha256 or "").strip().lower()
        norm_md5 = str(md5 or "").strip().lower()
        if not self.SHA256_RE.match(norm_sha):
            raise ValueError(f"Invalid 64-hex sha256 digest: {sha256!r}")
        if not self.MD5_RE.match(norm_md5):
            raise ValueError(f"Invalid 32-hex md5 digest: {md5!r}")
        if int(size_bytes) < 0:
            raise ValueError(f"Negative size_bytes: {size_bytes!r}")

        self.sha256: str = norm_sha
        self.md5: str = norm_md5
        self.size_bytes: int = int(size_bytes)
        self.canonical_ext: str = self.normalizeExt(canonical_ext)
        self.source_kind: str = str(source_kind or "unknown").strip()
        self.account: str = str(account or "").strip()
        self.snapshot_id: str = str(snapshot_id or "").strip()
        self.rel_path: str = str(rel_path or "").strip()
        self.original_name: str = str(original_name or "").strip()
        self.logical_name: str = str(logical_name or "").strip()
        self.turn_token: str = str(turn_token or "").strip().lower()
        self.ingested_at: str = (
            str(ingested_at).strip() if ingested_at else self.utcNowIso()
        )
        self.extra: Dict[str, Any] = dict(extra) if extra else {}

    @staticmethod
    def utcNowIso() -> str:
        """Return current UTC timestamp formatted as YYYY-MM-DDTHH:MM:SSZ."""
        now = datetime.datetime.now(datetime.timezone.utc)
        return now.strftime("%Y-%m-%dT%H:%M:%SZ")

    @classmethod
    def normalizeExt(cls, raw_ext: str) -> str:
        """Normalize a file suffix to lowercase '.ext' or empty string."""
        cleaned = str(raw_ext or "").strip().lower()
        if not cleaned:
            return ""
        if not cleaned.startswith("."):
            cleaned = "." + cleaned
        if not cls.SAFE_EXT_RE.match(cleaned):
            return ""
        return cleaned

    def dedupKey(self) -> Tuple[str, str, str, str]:
        """Return idempotency tuple preventing duplicate sidecar entries."""
        locator = self.rel_path if self.rel_path else self.original_name
        return (self.source_kind, self.account, self.snapshot_id, locator)

    def toDict(self) -> Dict[str, Any]:
        """Serialize provenance entry to an ordered JSON-compatible dict."""
        payload: Dict[str, Any] = {
            "ingested_at": self.ingested_at,
            "sha256": self.sha256,
            "md5": self.md5,
            "size_bytes": self.size_bytes,
            "canonical_ext": self.canonical_ext,
            "source_kind": self.source_kind,
            "account": self.account,
            "snapshot_id": self.snapshot_id,
            "rel_path": self.rel_path,
            "original_name": self.original_name,
            "logical_name": self.logical_name,
            "turn_token": self.turn_token,
        }
        if self.extra:
            payload["extra"] = dict(self.extra)
        return payload

    def toJsonlLine(self) -> str:
        """Serialize entry as a compact single-line JSON string."""
        return json.dumps(
            self.toDict(), ensure_ascii=False, separators=(",", ":")
        )

    @classmethod
    def fromDict(cls, raw: Mapping[str, Any]) -> "CasProvenanceEntry":
        """Hydrate CasProvenanceEntry from a parsed JSON dictionary."""
        if not isinstance(raw, Mapping):
            raise TypeError("CasProvenanceEntry.fromDict expects a mapping.")
        extra_raw = raw.get("extra")
        extra_map = extra_raw if isinstance(extra_raw, Mapping) else None
        return cls(
            sha256=str(raw.get("sha256") or ""),
            md5=str(raw.get("md5") or ""),
            size_bytes=int(raw.get("size_bytes", 0)),
            canonical_ext=str(raw.get("canonical_ext") or ""),
            source_kind=str(raw.get("source_kind") or "unknown"),
            account=str(raw.get("account") or ""),
            snapshot_id=str(raw.get("snapshot_id") or ""),
            rel_path=str(raw.get("rel_path") or ""),
            original_name=str(raw.get("original_name") or ""),
            logical_name=str(raw.get("logical_name") or ""),
            turn_token=str(raw.get("turn_token") or ""),
            ingested_at=str(raw.get("ingested_at") or "") or None,
            extra=extra_map,
        )

    @classmethod
    def fromJsonlLine(cls, line: str) -> "CasProvenanceEntry":
        """Parse a single JSONL line into a CasProvenanceEntry."""
        parsed = json.loads(str(line or "").strip())
        if not isinstance(parsed, dict):
            raise ValueError(
                "JSONL provenance line must decode to a JSON object."
            )
        return cls.fromDict(parsed)

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    utc_now_iso = utcNowIso
    normalize_ext = normalizeExt
    dedup_key = dedupKey
    to_dict = toDict
    to_jsonl_line = toJsonlLine
    from_dict = fromDict
    from_jsonl_line = fromJsonlLine
