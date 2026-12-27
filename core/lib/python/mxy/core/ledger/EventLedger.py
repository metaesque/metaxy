"""Daily YYYY-MM-DD .jsonl and .jsonl.gz partitioned event ledger."""

import gzip
from pathlib import Path
import re
from typing import Any, Dict, Iterable, Iterator, List, Mapping, Optional, Set

from mxy.core import platform  # AtomicUtf8Io
from .LedgerRecord import LedgerRecord


class EventLedger:
    """Persists, deduplicates, streams, and compresses daily event ledgers."""

    DAY_FILE_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})\.jsonl(?:\.gz)?$")

    def __init__(self, root_dir: str | Path) -> None:
        """Bind daily ledger directory rooted at root_dir."""
        self.root_dir: Path = Path(root_dir).expanduser().resolve()

    @classmethod
    def _validateDay(cls, date_ymd: str) -> str:
        """Validate YYYY-MM-DD partition key to prevent path traversal."""
        clean = str(date_ymd or "").strip()
        if not LedgerRecord.DATE_YMD_RE.match(clean):
            raise ValueError(f"Invalid ledger day key: {date_ymd!r}")
        return clean

    @staticmethod
    def _coerceRecord(item: LedgerRecord | Mapping[str, Any]) -> LedgerRecord:
        """Coerce LedgerRecord or mapping into a validated LedgerRecord."""
        if isinstance(item, LedgerRecord):
            return item
        if isinstance(item, Mapping):
            return LedgerRecord.fromDict(item)
        raise TypeError(f"Unsupported ledger record type: {type(item)!r}")

    def dayPath(self, date_ymd: str, compressed: bool = False) -> Path:
        """Return path for YYYY-MM-DD.jsonl or YYYY-MM-DD.jsonl.gz."""
        day = self._validateDay(date_ymd)
        suffix = ".jsonl.gz" if compressed else ".jsonl"
        return self.root_dir / f"{day}{suffix}"

    def listDays(self) -> List[str]:
        """Return sorted unique YYYY-MM-DD partition keys present on disk."""
        if not self.root_dir.is_dir():
            return []
        days: Set[str] = set()
        for child in self.root_dir.iterdir():
            if not child.is_file():
                continue
            match = self.DAY_FILE_RE.match(child.name)
            if match:
                days.add(match.group(1))
        return sorted(days)

    @staticmethod
    def _iterFileLines(file_path: Path) -> Iterator[str]:
        """Yield stripped non-empty lines from plain or gzipped JSONL file."""
        if not file_path.is_file():
            return
        if file_path.name.endswith(".gz"):
            with gzip.open(
                file_path, "rt", encoding="utf-8", errors="replace"
            ) as handle:
                for raw in handle:
                    line = raw.strip()
                    if line:
                        yield line
            return
        with open(
            file_path, "r", encoding="utf-8", errors="replace", newline=""
        ) as handle:
            for raw in handle:
                line = raw.strip()
                if line:
                    yield line

    def _iterDayRaw(self, date_ymd: str) -> Iterator[LedgerRecord]:
        """Yield records from compressed then plain partition for one day."""
        gz_path = self.dayPath(date_ymd, compressed=True)
        plain_path = self.dayPath(date_ymd, compressed=False)
        for path in (gz_path, plain_path):
            for line in self._iterFileLines(path):
                yield LedgerRecord.fromJsonLine(line)

    def _existingIdsForDay(self, date_ymd: str) -> Set[str]:
        """Collect all event_id values already persisted for date_ymd."""
        return {rec.event_id for rec in self._iterDayRaw(date_ymd)}

    def append(
        self,
        record: LedgerRecord | Mapping[str, Any],
        dedup: bool = True,
    ) -> bool:
        """Atomically append one record; return False if deduplicated."""
        res = self.appendBatch([record], dedup=dedup)
        return res["written"] == 1

    def appendBatch(
        self,
        records: Iterable[LedgerRecord | Mapping[str, Any]],
        dedup: bool = True,
    ) -> Dict[str, Any]:
        """Atomically append records partitioned by UTC date_ymd."""
        grouped: Dict[str, List[LedgerRecord]] = {}
        for item in records:
            rec = self._coerceRecord(item)
            grouped.setdefault(rec.date_ymd, []).append(rec)

        written = 0
        skipped = 0
        touched_days: List[str] = []
        for day in sorted(grouped.keys()):
            seen_ids = self._existingIdsForDay(day) if dedup else set()
            to_add: List[LedgerRecord] = []
            for rec in grouped[day]:
                if dedup and rec.event_id in seen_ids:
                    skipped += 1
                    continue
                seen_ids.add(rec.event_id)
                to_add.append(rec)
            if not to_add:
                continue

            plain_path = self.dayPath(day, compressed=False)
            existing_lines = (
                list(self._iterFileLines(plain_path))
                if plain_path.is_file()
                else []
            )
            new_lines = [rec.toJsonLine() for rec in to_add]
            content = "\n".join([*existing_lines, *new_lines]) + "\n"
            platform.AtomicUtf8Io.writeTextAtomic(plain_path, content)
            written += len(to_add)
            touched_days.append(day)

        return {
            "written": written,
            "skipped": skipped,
            "days": touched_days,
        }

    def iterRecords(
        self,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        kinds: Optional[Iterable[str]] = None,
        sources: Optional[Iterable[str]] = None,
        dedup: bool = True,
    ) -> Iterator[LedgerRecord]:
        """Stream records across .jsonl and .jsonl.gz partitions by filter."""
        start_day = self._validateDay(start_date) if start_date else None
        end_day = self._validateDay(end_date) if end_date else None
        kind_set = {str(k).strip() for k in kinds} if kinds is not None else None
        src_set = (
            {str(s).strip() for s in sources} if sources is not None else None
        )

        for day in self.listDays():
            if start_day and day < start_day:
                continue
            if end_day and day > end_day:
                continue
            seen: Set[str] = set()
            for rec in self._iterDayRaw(day):
                if dedup and rec.event_id in seen:
                    continue
                if dedup:
                    seen.add(rec.event_id)
                if kind_set is not None and rec.kind not in kind_set:
                    continue
                if src_set is not None and rec.source not in src_set:
                    continue
                yield rec

    def readDay(
        self,
        date_ymd: str,
        kinds: Optional[Iterable[str]] = None,
    ) -> List[LedgerRecord]:
        """Return deduplicated list of LedgerRecord entries for one day."""
        day = self._validateDay(date_ymd)
        return list(
            self.iterRecords(start_date=day, end_date=day, kinds=kinds)
        )

    def compressDay(
        self,
        date_ymd: str,
        remove_plain: bool = True,
    ) -> Optional[Path]:
        """Merge plain and gzipped day files atomically into YYYY-MM-DD.jsonl.gz."""
        day = self._validateDay(date_ymd)
        plain_path = self.dayPath(day, compressed=False)
        gz_path = self.dayPath(day, compressed=True)
        if not plain_path.is_file() and not gz_path.is_file():
            return None

        by_id: Dict[str, LedgerRecord] = {}
        for rec in self._iterDayRaw(day):
            if rec.event_id not in by_id:
                by_id[rec.event_id] = rec
        ordered = sorted(
            by_id.values(), key=lambda r: (r.ts_ms, r.event_id)
        )
        raw_text = (
            "\n".join(rec.toJsonLine() for rec in ordered) + "\n"
            if ordered
            else ""
        )
        gz_bytes = gzip.compress(raw_text.encode("utf-8"), mtime=0)
        platform.AtomicUtf8Io.writeBytesAtomic(gz_path, gz_bytes)
        if remove_plain and plain_path.is_file():
            plain_path.unlink(missing_ok=True)
        return gz_path

    def countRecords(
        self,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        kinds: Optional[Iterable[str]] = None,
    ) -> int:
        """Return count of matching deduplicated records in date range."""
        return sum(
            1
            for _ in self.iterRecords(
                start_date=start_date, end_date=end_date, kinds=kinds
            )
        )
