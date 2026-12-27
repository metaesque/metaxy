"""Unit tests for mxy.core.ledger.EventLedger."""

import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import ledger  # EventLedger, LedgerRecord  # noqa: E402


class TestEventLedger(unittest.TestCase):
    """Verify daily .jsonl/.jsonl.gz partitioning, dedup, and streaming."""

    def test_append(self) -> None:
        """Verify atomic append writes LF UTF-8 JSONL and deduplicates IDs."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            store = ledger.EventLedger(root / "events")
            rec = ledger.LedgerRecord(
                ts_ms=1766188800000,
                kind="heartbeat",
                source="hostmon",
                payload={"cpu": 12},
            )
            self.assertTrue(store.append(rec))
            self.assertFalse(store.append(rec))
            self.assertEqual(store.listDays(), ["2025-12-20"])
            day_file = store.dayPath("2025-12-20")
            raw = day_file.read_bytes()
            self.assertNotIn(b"\r", raw)
            self.assertTrue(raw.endswith(b"\n"))
            self.assertEqual(store.readDay("2025-12-20"), [rec])
            self.assertIn("EventLedger", dir(ledger))

    def test_appendBatch(self) -> None:
        """Verify appendBatch partitions multi-day records and counts skips."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            store = ledger.EventLedger(root / "events")
            r1 = {"ts_ms": 1766188800000, "kind": "nav", "source": "qs"}
            r2 = {"ts_ms": 1766275200000, "kind": "quiz", "source": "metalearn"}
            res = store.appendBatch([r1, r1, r2])
            self.assertEqual(res["written"], 2)
            self.assertEqual(res["skipped"], 1)
            self.assertEqual(res["days"], ["2025-12-20", "2025-12-21"])
            self.assertEqual(store.countRecords(), 2)

    def test_compressDay(self) -> None:
        """Verify compressDay merges plain + gz atomically and keeps dedup."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            store = ledger.EventLedger(root / "events")
            r1 = ledger.LedgerRecord(
                ts_ms=1766188805000, kind="ev", source="qs", payload={"n": 1}
            )
            r2 = ledger.LedgerRecord(
                ts_ms=1766188801000, kind="ev", source="qs", payload={"n": 2}
            )
            store.appendBatch([r1, r2])

            gz_path = store.compressDay("2025-12-20")
            self.assertIsNotNone(gz_path)
            assert gz_path is not None
            self.assertTrue(gz_path.is_file())
            self.assertFalse(store.dayPath("2025-12-20").exists())
            self.assertEqual(store.readDay("2025-12-20"), [r2, r1])

            self.assertFalse(store.append(r1))
            r3 = ledger.LedgerRecord(
                ts_ms=1766188809000, kind="ev", source="qs", payload={"n": 3}
            )
            self.assertTrue(store.append(r3))
            self.assertEqual(store.countRecords(), 3)

            store.compressDay("2025-12-20")
            self.assertEqual(store.readDay("2025-12-20"), [r2, r1, r3])
            self.assertIsNone(store.compressDay("2025-01-01"))

    def test_iterRecords(self) -> None:
        """Verify iterRecords filters across date ranges, kinds, and sources."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            store = ledger.EventLedger(root / "events")
            r1 = ledger.LedgerRecord(
                ts_ms=1766102400000, kind="cpu", source="hostmon"
            )
            r2 = ledger.LedgerRecord(
                ts_ms=1766188800000, kind="dwell", source="qs"
            )
            r3 = ledger.LedgerRecord(
                ts_ms=1766188802000, kind="quiz", source="metalearn"
            )
            r4 = ledger.LedgerRecord(
                ts_ms=1766275200000, kind="dwell", source="qs"
            )
            store.appendBatch([r1, r2, r3, r4])
            store.compressDay("2025-12-19")

            in_range = list(
                store.iterRecords(
                    start_date="2025-12-20",
                    end_date="2025-12-20",
                    kinds=["dwell", "quiz"],
                )
            )
            self.assertEqual(in_range, [r2, r3])

            qs_only = list(store.iterRecords(sources=["qs"]))
            self.assertEqual(qs_only, [r2, r4])

    def test_dayPath_invalid(self) -> None:
        """Verify dayPath rejects path traversal or malformed day strings."""
        with tempfile.TemporaryDirectory() as td:
            store = ledger.EventLedger(Path(td).resolve() / "events")
            with self.assertRaises(ValueError):
                store.dayPath("../2025-12-20")
            with self.assertRaises(ValueError):
                store.dayPath("2025-12-2")


if __name__ == "__main__":
    unittest.main()
