"""Canonical domain-agnostic event ledger record and JSONL codec."""

import datetime
import hashlib
import json
import re
from typing import Any, Dict, Mapping, Optional


class LedgerRecord:
    """Represents one immutable, content-identified event ledger entry."""

    SCHEMA_VERSION = 1
    DATE_YMD_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
    EVENT_ID_RE = re.compile(r"^[0-9a-f]{24}$")

    def __init__(
        self,
        ts_ms: int,
        kind: str,
        source: str = "",
        host: str = "local",
        session_id: str = "default",
        payload: Optional[Mapping[str, Any]] = None,
        date_ymd: Optional[str] = None,
        event_id: Optional[str] = None,
        schema_version: int = SCHEMA_VERSION,
    ) -> None:
        """Initialize and validate a normalized ledger event record."""
        self.schema_version: int = int(schema_version)
        self.ts_ms: int = int(ts_ms)
        self.kind: str = str(kind or "").strip()
        self.source: str = str(source or "").strip()
        self.host: str = str(host or "local").strip().lower() or "local"
        self.session_id: str = str(session_id or "default").strip() or "default"
        self.payload: Dict[str, Any] = (
            dict(payload) if payload is not None else {}
        )
        self.date_ymd: str = (
            str(date_ymd).strip()
            if date_ymd is not None and str(date_ymd).strip()
            else self.msToDateYmd(self.ts_ms)
        )
        self.event_id: str = (
            str(event_id).strip().lower()
            if event_id is not None and str(event_id).strip()
            else self.computeEventId(
                ts_ms=self.ts_ms,
                kind=self.kind,
                source=self.source,
                host=self.host,
                session_id=self.session_id,
                payload=self.payload,
            )
        )
        self.validate()

    @staticmethod
    def msToDateYmd(ts_ms: int) -> str:
        """Convert non-negative UTC epoch milliseconds to YYYY-MM-DD."""
        if int(ts_ms) < 0:
            raise ValueError(f"ts_ms must be >= 0, got {ts_ms!r}")
        dt = datetime.datetime.fromtimestamp(
            int(ts_ms) / 1000.0, tz=datetime.timezone.utc
        )
        return dt.strftime("%Y-%m-%d")

    @staticmethod
    def computeEventId(
        ts_ms: int,
        kind: str,
        source: str = "",
        host: str = "local",
        session_id: str = "default",
        payload: Optional[Mapping[str, Any]] = None,
    ) -> str:
        """Compute deterministic 24-hex SHA-256 event_id from core fields."""
        canonical = {
            "ts_ms": int(ts_ms),
            "kind": str(kind or "").strip(),
            "source": str(source or "").strip(),
            "host": str(host or "local").strip().lower() or "local",
            "session_id": str(session_id or "default").strip() or "default",
            "payload": dict(payload) if payload is not None else {},
        }
        blob = json.dumps(
            canonical,
            sort_keys=True,
            ensure_ascii=False,
            separators=(",", ":"),
        )
        return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:24]

    def validate(self) -> None:
        """Validate schema version, timestamp, date, kind, and payload."""
        if self.schema_version < 1:
            raise ValueError(
                f"schema_version must be >= 1, got {self.schema_version!r}"
            )
        if self.ts_ms < 0:
            raise ValueError(f"ts_ms must be >= 0, got {self.ts_ms!r}")
        if not self.kind:
            raise ValueError("LedgerRecord kind must be non-empty")
        if not self.DATE_YMD_RE.match(self.date_ymd):
            raise ValueError(f"Invalid date_ymd: {self.date_ymd!r}")
        if not self.EVENT_ID_RE.match(self.event_id):
            raise ValueError(f"Invalid 24-hex event_id: {self.event_id!r}")
        if not isinstance(self.payload, dict):
            raise TypeError("LedgerRecord payload must be a dict")

    def toDict(self) -> Dict[str, Any]:
        """Serialize record fields into a canonical JSON-safe dictionary."""
        return {
            "schema_version": self.schema_version,
            "event_id": self.event_id,
            "ts_ms": self.ts_ms,
            "date_ymd": self.date_ymd,
            "kind": self.kind,
            "source": self.source,
            "host": self.host,
            "session_id": self.session_id,
            "payload": dict(self.payload),
        }

    def toJsonLine(self) -> str:
        """Serialize record into a single compact UTF-8 JSONL line."""
        return json.dumps(
            self.toDict(),
            sort_keys=True,
            ensure_ascii=False,
            separators=(",", ":"),
        )

    @classmethod
    def fromDict(cls, data: Mapping[str, Any]) -> "LedgerRecord":
        """Construct and validate a LedgerRecord from a mapping."""
        if not isinstance(data, Mapping):
            raise TypeError(f"Expected mapping, got {type(data)!r}")
        if "ts_ms" not in data:
            raise ValueError("Missing required field 'ts_ms'")
        raw_payload = data.get("payload")
        if raw_payload is not None and not isinstance(raw_payload, Mapping):
            raise TypeError("Field 'payload' must be a mapping or None")
        return cls(
            ts_ms=int(data["ts_ms"]),
            kind=str(data.get("kind") or ""),
            source=str(data.get("source") or ""),
            host=str(data.get("host") or "local"),
            session_id=str(data.get("session_id") or "default"),
            payload=raw_payload,
            date_ymd=data.get("date_ymd"),
            event_id=data.get("event_id"),
            schema_version=int(
                data.get("schema_version") or cls.SCHEMA_VERSION
            ),
        )

    @classmethod
    def fromJsonLine(cls, line: str) -> "LedgerRecord":
        """Parse a single JSONL line into a validated LedgerRecord."""
        raw = str(line or "").strip()
        if not raw:
            raise ValueError("Empty JSONL line")
        parsed = json.loads(raw)
        if not isinstance(parsed, dict):
            raise ValueError("JSONL line must decode to a JSON object")
        return cls.fromDict(parsed)

    def __eq__(self, other: object) -> bool:
        """Compare two LedgerRecord instances by serialized dict equality."""
        if not isinstance(other, LedgerRecord):
            return NotImplemented
        return self.toDict() == other.toDict()

    def __repr__(self) -> str:
        """Return compact diagnostic representation of LedgerRecord."""
        return (
            f"LedgerRecord(event_id={self.event_id!r}, kind={self.kind!r}, "
            f"date_ymd={self.date_ymd!r}, ts_ms={self.ts_ms})"
        )
