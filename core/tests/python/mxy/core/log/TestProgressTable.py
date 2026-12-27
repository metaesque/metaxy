#!/usr/bin/env python3
"""Unit tests for mxy.core.log.ProgressTable."""

import contextlib
import io
from pathlib import Path
import sys
import unittest

PROJECT_ROOT = Path(__file__).resolve().parents[5]
COMMON_LIB = PROJECT_ROOT / "lib" / "python"
if COMMON_LIB.is_dir() and str(COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(COMMON_LIB))

import mxy.core  # noqa: E402
from mxy.core import log  # noqa: E402  # ProgressColumn, ProgressTable


class _FlushTrackingStream(io.StringIO):
    """In-memory TextIO stream counting explicit flush calls."""

    def __init__(self) -> None:
        super().__init__()
        self.flush_calls = 0

    def flush(self) -> None:
        self.flush_calls += 1
        super().flush()


class TestProgressTable(unittest.TestCase):
    """Verify ProgressTable cadence, eager headers, clock isolation, notes, and routing."""

    def test_autoStepEvery(self) -> None:
        """Auto-scale step cadence cleanly to ~20 rows across item ranges."""
        self.assertEqual(log.ProgressTable.autoStepEvery(0), 1)
        self.assertEqual(log.ProgressTable.autoStepEvery(20), 1)
        self.assertEqual(log.ProgressTable.autoStepEvery(100), 5)
        self.assertEqual(log.ProgressTable.autoStepEvery(500), 50)
        self.assertEqual(log.ProgressTable.autoStepEvery(963), 50)
        self.assertEqual(log.ProgressTable.autoStepEvery(1000), 50)
        self.assertEqual(log.ProgressTable.autoStepEvery(2500), 200)

    def test_formatTitle(self) -> None:
        """Append total count unless already present at end of title."""
        t1 = log.ProgressTable("Loading Tier-2 chats", total=963, quiet=True)
        t2 = log.ProgressTable("Loading Tier-2 chats (963 total)", total=963, quiet=True)
        self.assertEqual(t1.formatTitle(), "Loading Tier-2 chats (963 total)")
        self.assertEqual(t2.formatTitle(), "Loading Tier-2 chats (963 total)")

    def test_formatHeaderLines(self) -> None:
        """Auto-prepend '#' and append 'sec' with matching hyphen dividers."""
        cols = [
            log.ProgressColumn.uidColumn(),
            log.ProgressColumn.counterColumn("turns", width=6),
        ]
        tbl = log.ProgressTable("Audit", total=963, columns=cols, quiet=True)
        hdr, div = tbl.formatHeaderLines()
        self.assertEqual(hdr, "  #  uid        turns   sec")
        self.assertEqual(div, "---  --------  ------  ----")

    def test_formatRow(self) -> None:
        """Format aligned row cells for index, uid, counter, and elapsed sec."""
        cols = [
            log.ProgressColumn.uidColumn(),
            log.ProgressColumn.counterColumn("turns", width=6),
        ]
        tbl = log.ProgressTable("Audit", total=963, columns=cols, quiet=True)
        row = tbl.formatRow({"#": 50, "uid": "a1b2c3d4", "turns": 120, "sec": 7})
        self.assertEqual(row, " 50  a1b2c3d4     120     7")

    def test_elapsedSec(self) -> None:
        """Compute isolated section-local elapsed seconds from injected clock."""
        now = [436.0]
        tbl = log.ProgressTable("Loop", total=10, clock=lambda: now[0], quiet=True)
        self.assertEqual(tbl.elapsedSec(), 0)
        now[0] = 439.8
        self.assertEqual(tbl.elapsedSec(), 3)

    def test_start_eager(self) -> None:
        """Flush banner and headers on __init__ before iteration 1 and stay idempotent."""
        buf = _FlushTrackingStream()
        tbl = log.ProgressTable("Scanning", total=5, stream=buf)
        self.assertEqual(buf.flush_calls, 1)
        self.assertEqual(
            buf.getvalue().splitlines(),
            ["", "Scanning (5 total)", "  #  uid        sec", "---  --------  ----"],
        )
        self.assertFalse(tbl.start())
        self.assertEqual(buf.flush_calls, 1)

    def test_start_deferred(self) -> None:
        """Defer header output when eager_header=False until start() is invoked."""
        now = [10.0]
        buf = _FlushTrackingStream()
        tbl = log.ProgressTable(
            "Deferred",
            total=3,
            every=1,
            stream=buf,
            clock=lambda: now[0],
            eager_header=False,
        )
        self.assertEqual(buf.getvalue(), "")
        self.assertEqual(buf.flush_calls, 0)
        self.assertTrue(tbl.start())
        self.assertEqual(buf.flush_calls, 1)
        self.assertFalse(tbl.start())
        tbl.step(uid="chat0001")
        lines = buf.getvalue().splitlines()
        self.assertEqual(lines.count("Deferred (3 total)"), 1)
        self.assertTrue(lines[-1].startswith("  1  chat0001"), lines[-1])

    def test_flow_context(self) -> None:
        """Flush headers immediately upon entering a ProgressTable context manager."""
        now = [20.0]
        buf = _FlushTrackingStream()
        with log.ProgressTable(
            "Scoped",
            total=2,
            every=1,
            stream=buf,
            clock=lambda: now[0],
            eager_header=False,
        ) as tbl:
            self.assertEqual(buf.flush_calls, 1)
            self.assertTrue("Scoped (2 total)" in buf.getvalue())
            tbl.step(uid="c1")
        self.assertEqual(buf.flush_calls, 2)
        self.assertEqual(tbl.emitted_rows, 1)

    def test_step_cadence(self) -> None:
        """Emit eager banner before loop, then row 1, step multiples, and total."""
        now = [100.0]
        buf = _FlushTrackingStream()
        cols = [
            log.ProgressColumn.uidColumn(),
            log.ProgressColumn.counterColumn("turns", width=5),
        ]
        tbl = log.ProgressTable(
            "Loading Tier-2 chats",
            total=10,
            columns=cols,
            every=4,
            heartbeat_sec=60.0,
            stream=buf,
            clock=lambda: now[0],
        )
        self.assertEqual(buf.flush_calls, 1)
        emitted_indices = []
        for idx in range(1, 11):
            now[0] += 0.5
            if tbl.step(uid=f"chat{idx:04d}", turns=idx * 2):
                emitted_indices.append(idx)
        self.assertEqual(emitted_indices, [1, 4, 8, 10])
        self.assertEqual(tbl.emitted_rows, 4)
        self.assertEqual(buf.flush_calls, 5)
        lines = buf.getvalue().splitlines()
        self.assertEqual(lines[0], "")
        self.assertEqual(lines[1], "Loading Tier-2 chats (10 total)")
        self.assertEqual(lines[2], "  #  uid       turns   sec")
        self.assertEqual(lines[3], "---  --------  -----  ----")
        self.assertTrue(lines[4].startswith("  1  chat0001"), lines[4])
        self.assertTrue(lines[-1].startswith(" 10  chat0010"), lines[-1])

    def test_step_heartbeat(self) -> None:
        """Emit an extra row when elapsed time since last emit hits heartbeat_sec."""
        now = [50.0]
        buf = _FlushTrackingStream()
        tbl = log.ProgressTable(
            "Slow scan",
            total=10,
            every=10,
            heartbeat_sec=5.0,
            stream=buf,
            clock=lambda: now[0],
        )
        self.assertTrue(tbl.step(uid="c1"))
        now[0] = 52.0
        self.assertFalse(tbl.step(uid="c2"))
        now[0] = 55.2
        self.assertTrue(tbl.step(uid="c3"))
        self.assertEqual(tbl.emitted_rows, 2)
        lines = buf.getvalue().splitlines()
        self.assertTrue(lines[-1].endswith("   5"), lines[-1])

    def test_step_repeat(self) -> None:
        """Repeat single-line header and divider every repeat_header_every rows."""
        now = [0.0]
        buf = io.StringIO()
        tbl = log.ProgressTable(
            "Repeat",
            total=5,
            every=1,
            repeat_header_every=2,
            stream=buf,
            clock=lambda: now[0],
        )
        for idx in range(1, 6):
            now[0] += 1.0
            tbl.step(uid=f"u{idx}")
        lines = buf.getvalue().splitlines()
        divider_count = sum(1 for ln in lines if ln.startswith("---"))
        self.assertEqual(divider_count, 3)

    def test_note_reheader(self) -> None:
        """Flush interleaved note immediately and reprint header on next row."""
        now = [10.0]
        buf = _FlushTrackingStream()
        tbl = log.ProgressTable(
            "Repair",
            total=4,
            every=1,
            repeat_header_every=40,
            stream=buf,
            clock=lambda: now[0],
        )
        tbl.step(uid="chat0001")
        self.assertTrue(tbl.note("Skipped \x60corrupt\x60 slot \u2014 retrying"))
        tbl.step(uid="chat0002")
        lines = buf.getvalue().splitlines()
        note_idx = lines.index("  ! Skipped corrupt slot -- retrying")
        self.assertEqual(lines[note_idx + 1], "  #  uid        sec")
        self.assertEqual(lines[note_idx + 2], "---  --------  ----")
        self.assertTrue(lines[note_idx + 3].startswith("  2  chat0002"))
        self.assertEqual(buf.flush_calls, 4)

    def test_step_json(self) -> None:
        """Route default eager header and step output to sys.stderr in json_mode."""
        now = [1.0]
        out_buf = io.StringIO()
        err_buf = _FlushTrackingStream()
        with contextlib.redirect_stdout(out_buf), contextlib.redirect_stderr(err_buf):
            tbl = log.ProgressTable(
                "Json loop",
                total=2,
                every=1,
                json_mode=True,
                clock=lambda: now[0],
            )
            tbl.step(uid="u1")
        self.assertEqual(out_buf.getvalue(), "")
        self.assertTrue("Json loop (2 total)" in err_buf.getvalue())
        self.assertGreaterEqual(err_buf.flush_calls, 2)

    def test_step_quiet(self) -> None:
        """Suppress all eager header, step, and note output when quiet is True."""
        buf = io.StringIO()
        tbl = log.ProgressTable("Quiet", total=5, every=1, stream=buf, quiet=True)
        self.assertFalse(tbl.start())
        self.assertFalse(tbl.step(uid="u1"))
        self.assertFalse(tbl.note("hidden"))
        self.assertEqual(buf.getvalue(), "")
        self.assertEqual(tbl.emitted_rows, 0)

    def test_step_empty(self) -> None:
        """Suppress all output cleanly when total is zero."""
        buf = io.StringIO()
        tbl = log.ProgressTable("Empty", total=0, stream=buf)
        self.assertFalse(tbl.start())
        self.assertFalse(tbl.step(uid="u1"))
        self.assertFalse(tbl.note("ignored"))
        self.assertEqual(buf.getvalue(), "")

    def test_flow_exports(self) -> None:
        """Expose ProgressTable, ProgressColumn, TextTable, and Logger."""
        self.assertIs(mxy.core.log.ProgressTable, log.ProgressTable)
        self.assertIs(mxy.core.ProgressTable, log.ProgressTable)
        self.assertIs(mxy.core.log.ProgressColumn, log.ProgressColumn)
        self.assertIs(mxy.core.log.TextTable, log.TextTable)
        self.assertIs(mxy.core.TextTable, log.TextTable)
        self.assertTrue(hasattr(mxy.core.log, "Logger"))
        with self.assertRaises(ValueError):
            log.ProgressTable("Bad", total=5, every=0)
        with self.assertRaises(ValueError):
            log.ProgressTable("Bad", total=5, heartbeat_sec=-1.0)
        with self.assertRaises(ValueError):
            log.ProgressTable("Bad", total=5, repeat_header_every=-1)


if __name__ == "__main__":
    unittest.main()
