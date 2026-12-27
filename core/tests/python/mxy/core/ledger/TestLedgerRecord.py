"""Unit tests for mxy.core.ledger.LedgerRecord."""

import json
import sys
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import ledger  # LedgerRecord  # noqa: E402


class TestLedgerRecord(unittest.TestCase):
    """Verify canonical ledger record fields, deterministic IDs, and codecs."""

    def test_computeEventId(self) -> None:
        """Verify event_id is 24-hex and invariant to payload key order."""
        cls = ledger.LedgerRecord
        id1 = cls.computeEventId(
            ts_ms=1766188800000,
            kind="focus",
            source="emacs",
            host="Peridot",
            session_id="s1",
            payload={"b": 2, "a": 1},
        )
        id2 = cls.computeEventId(
            ts_ms=1766188800000,
            kind="focus",
            source="emacs",
            host="peridot",
            session_id="s1",
            payload={"a": 1, "b": 2},
        )
        self.assertEqual(len(id1), 24)
        self.assertEqual(id1, id2)
        self.assertIn("LedgerRecord", dir(ledger))

    def test_msToDateYmd(self) -> None:
        """Verify UTC epoch ms converts accurately to YYYY-MM-DD."""
        cls = ledger.LedgerRecord
        self.assertEqual(cls.msToDateYmd(0), "1970-01-01")
        self.assertEqual(cls.msToDateYmd(1766188800000), "2025-12-20")
        with self.assertRaises(ValueError):
            cls.msToDateYmd(-1)

    def test_validate_invalid(self) -> None:
        """Verify invalid kind, date, event_id, and schema_version fail."""
        cls = ledger.LedgerRecord
        with self.assertRaises(ValueError):
            cls(ts_ms=1000, kind="")
        with self.assertRaises(ValueError):
            cls(ts_ms=1000, kind="ping", date_ymd="2025/12/20")
        with self.assertRaises(ValueError):
            cls(ts_ms=1000, kind="ping", event_id="short")
        with self.assertRaises(ValueError):
            cls(ts_ms=1000, kind="ping", schema_version=0)

    def test_toJsonLine(self) -> None:
        """Verify JSONL round-trip preserves unicode payload and equality."""
        cls = ledger.LedgerRecord
        rec = cls(
            ts_ms=1766188801234,
            kind="study_step",
            source="metalearn",
            host="Peridot",
            session_id="tab-9",
            payload={"topic": "caf\u00e9", "score": 0.95},
        )
        line = rec.toJsonLine()
        self.assertNotIn("\n", line)
        parsed = json.loads(line)
        self.assertEqual(parsed["host"], "peridot")
        self.assertEqual(parsed["date_ymd"], "2025-12-20")

        restored = cls.fromJsonLine(line)
        self.assertEqual(restored, rec)
        self.assertIn(rec.event_id, repr(restored))

    def test_fromDict_errors(self) -> None:
        """Verify fromDict and fromJsonLine reject missing or non-dict input."""
        cls = ledger.LedgerRecord
        with self.assertRaises(ValueError):
            cls.fromDict({"kind": "ping"})
        with self.assertRaises(TypeError):
            cls.fromDict({"ts_ms": 1, "kind": "ping", "payload": [1, 2]})
        with self.assertRaises(ValueError):
            cls.fromJsonLine("   ")
        with self.assertRaises(ValueError):
            cls.fromJsonLine("[1, 2, 3]")


if __name__ == "__main__":
    unittest.main()
