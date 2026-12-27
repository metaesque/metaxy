"""Unit tests for mxy.core.ledger.DwellSynthesizer."""

import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import ledger  # DwellSynthesizer, EventLedger  # noqa: E402


class TestDwellSynthesizer(unittest.TestCase):
    """Verify domain-agnostic bounded dwell synthesis, clamping, and rollups."""

    @staticmethod
    def _rec(
        ts_sec: int,
        event_type: str,
        target: str = "lesson-1",
        host: str = "peridot",
        session_id: str = "s1",
        **extra,
    ) -> dict:
        """Build one generic dwell transition record."""
        rec = {
            "ts_ms": int(ts_sec) * 1000,
            "event_type": event_type,
            "target": target,
            "host": host,
            "session_id": session_id,
        }
        rec.update(extra)
        return rec

    def test_normEventType(self) -> None:
        """Verify canonical event normalization across domain aliases."""
        ds = ledger.DwellSynthesizer
        self.assertEqual(ds.normEventType("buffer_switch"), ds.EVENT_SWITCH)
        self.assertEqual(ds.normEventType("tab_switch"), ds.EVENT_SWITCH)
        self.assertEqual(ds.normEventType("command"), ds.EVENT_ACTIVITY)
        self.assertEqual(ds.normEventType("blur"), ds.EVENT_FOCUS_OUT)
        self.assertEqual(ds.normEventType("focus"), ds.EVENT_FOCUS_IN)
        self.assertEqual(ds.normEventType("resume"), ds.EVENT_IDLE_END)
        self.assertIn("DwellSynthesizer", dir(ledger))

    def test_dedupRecords(self) -> None:
        """Verify dedupRecords removes duplicates and preserves distinct hosts."""
        ds = ledger.DwellSynthesizer
        r1 = self._rec(1797600000, "switch", "a.py", host="Peridot")
        r1_dup = dict(r1)
        r2 = self._rec(1797600000, "switch", "a.py", host="spark1")
        r_bad = {"ts_ms": 0, "event_type": "switch"}
        deduped = ds.dedupRecords([r1, r1_dup, r2, r_bad])
        self.assertEqual(len(deduped), 2)
        self.assertEqual([r["host"] for r in deduped], ["peridot", "spark1"])

    def test_synthesize_dwell(self) -> None:
        """Verify switch transitions synthesize bounded intervals and points."""
        recs = [
            self._rec(1797600000, "switch", "unit-1", project="metalearn"),
            self._rec(
                1797600120,
                "switch",
                "unit-2",
                project="metalearn",
                prev_activity_ticks=7,
            ),
            self._rec(1797600180, "session_end", "unit-2", activity_ticks=3),
        ]
        evs = ledger.DwellSynthesizer.synthesize(
            recs, idle_cap_sec=300.0, event_kind="study_focus"
        )
        intervals = [e for e in evs if e["is_interval"]]
        self.assertEqual([i["duration_sec"] for i in intervals], [120.0, 60.0])
        self.assertEqual([i["activity_ticks"] for i in intervals], [7, 3])
        self.assertTrue(all(i["event_kind"] == "study_focus" for i in intervals))

    def test_synthesize_cap(self) -> None:
        """Verify long inactive gaps clamp strictly at idle_cap_sec."""
        recs = [
            self._rec(1797600000, "switch", "a"),
            self._rec(1797600900, "switch", "b"),
        ]
        evs = ledger.DwellSynthesizer.synthesize(recs, idle_cap_sec=180.0)
        intervals = [e for e in evs if e["is_interval"]]
        self.assertEqual(len(intervals), 1)
        self.assertEqual(intervals[0]["duration_sec"], 180.0)
        self.assertTrue(intervals[0]["was_capped"])

    def test_synthesize_hosts(self) -> None:
        """Verify dwell synthesis never clamps intervals across distinct hosts."""
        recs = [
            self._rec(1797600000, "switch", "a", host="peridot"),
            self._rec(1797600060, "switch", "b", host="spark1"),
            self._rec(1797600120, "session_end", "a", host="peridot"),
            self._rec(1797600150, "session_end", "b", host="spark1"),
        ]
        evs = ledger.DwellSynthesizer.synthesize(recs, idle_cap_sec=300.0)
        by_host = {e["host"]: e for e in evs if e["is_interval"]}
        self.assertEqual(by_host["peridot"]["duration_sec"], 120.0)
        self.assertEqual(by_host["spark1"]["duration_sec"], 90.0)

    def test_synthesize_activity(self) -> None:
        """Verify in-cap activities fold into active dwell and update counts."""
        recs = [
            self._rec(1797600000, "switch", "doc.md"),
            self._rec(
                1797600030, "activity", "doc.md", action="save", activity_ticks=4
            ),
            self._rec(
                1797600050, "activity", "doc.md", action="save", activity_ticks=2
            ),
            self._rec(1797600200, "session_start", "new.md"),
        ]
        evs = ledger.DwellSynthesizer.synthesize(recs, idle_cap_sec=300.0)
        intervals = [e for e in evs if e["is_interval"]]
        self.assertEqual(len(intervals), 1)
        self.assertEqual(intervals[0]["duration_sec"], 50.0)
        self.assertEqual(intervals[0]["action_count"], 2)
        self.assertEqual(intervals[0]["top_actions"], ["save"])
        self.assertEqual(intervals[0]["activity_ticks"], 6)

    def test_synthesize_resume(self) -> None:
        """Verify focus_out/focus_in and idle_end resume exclude idle gaps."""
        recs = [
            self._rec(1797600000, "switch", "card-1"),
            self._rec(1797600080, "focus_out", "card-1", activity_ticks=5),
            self._rec(1797600500, "focus_in", "card-1"),
            self._rec(1797600545, "idle_start", "card-1", activity_ticks=2),
            self._rec(
                1797600900, "idle_end", "card-1", resume_on_idle_end=True
            ),
            self._rec(1797600930, "session_end", "card-1", activity_ticks=1),
        ]
        evs = ledger.DwellSynthesizer.synthesize(recs, idle_cap_sec=300.0)
        intervals = [e for e in evs if e["is_interval"]]
        self.assertEqual([i["duration_sec"] for i in intervals], [80.0, 45.0, 30.0])
        self.assertEqual([i["activity_ticks"] for i in intervals], [5, 2, 1])

    def test_synthesize_pid(self) -> None:
        """Verify PID change closes prior dwell at last_activity_ms."""
        recs = [
            self._rec(1797600000, "switch", "a", pid=10),
            self._rec(1797600025, "activity", "a", action="step", pid=10),
            self._rec(1797600150, "switch", "b", pid=20),
            self._rec(1797600200, "session_end", "b", pid=20),
        ]
        evs = ledger.DwellSynthesizer.synthesize(recs, idle_cap_sec=300.0)
        intervals = [e for e in evs if e["is_interval"]]
        self.assertEqual([i["duration_sec"] for i in intervals], [25.0, 50.0])

    def test_clampIntervals(self) -> None:
        """Verify overlapping same-host sessions clamp monotonically."""
        recs = [
            self._rec(1797600000, "switch", "a", session_id="s1"),
            self._rec(1797600200, "session_end", "a", session_id="s1"),
            self._rec(1797600100, "switch", "b", session_id="s2"),
            self._rec(1797600250, "session_end", "b", session_id="s2"),
        ]
        evs = ledger.DwellSynthesizer.synthesize(recs, idle_cap_sec=300.0)
        intervals = [e for e in evs if e["is_interval"]]
        self.assertEqual([i["duration_sec"] for i in intervals], [200.0, 50.0])
        self.assertEqual(intervals[1]["start_epoch_ms"], 1797600200000)

    def test_summarizeDwell(self) -> None:
        """Verify summarizeDwell aggregates totals and configurable groups."""
        recs = [
            self._rec(
                1797600000, "switch", "a.py", project="qs", category="code"
            ),
            self._rec(
                1797600120, "switch", "b.md", project="hcip", category="docs"
            ),
            self._rec(1797600180, "session_end", "b.md"),
        ]
        evs = ledger.DwellSynthesizer.synthesize(recs, idle_cap_sec=300.0)
        summary = ledger.DwellSynthesizer.summarizeDwell(evs, top_n=5)
        self.assertEqual(summary["total_dwell_sec"], 180.0)
        self.assertEqual(summary["interval_count"], 2)
        self.assertEqual(summary["hosts"]["peridot"]["dwell_sec"], 180.0)
        self.assertEqual(summary["groups"]["project"][0]["project"], "qs")
        self.assertEqual(summary["groups"]["category"][0]["category"], "code")

    def test_toLedgerRecords(self) -> None:
        """Verify synthesized dwell events persist cleanly in EventLedger."""
        recs = [
            self._rec(1766188800, "switch", "chapter-1", project="metalearn"),
            self._rec(1766188860, "session_end", "chapter-1"),
        ]
        evs = ledger.DwellSynthesizer.synthesize(
            recs, event_kind="study_focus"
        )
        lrecs = ledger.DwellSynthesizer.toLedgerRecords(evs, source="metalearn")
        self.assertEqual(len(lrecs), len(evs))
        with tempfile.TemporaryDirectory() as td:
            store = ledger.EventLedger(Path(td).resolve() / "ledger")
            res = store.appendBatch(lrecs)
            self.assertEqual(res["written"], len(lrecs))
            self.assertEqual(store.countRecords(kinds=["study_focus"]), len(lrecs))


if __name__ == "__main__":
    unittest.main()
