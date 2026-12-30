#!/usr/bin/env python3
"""Unit tests for mxy.core.log.TextTable."""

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
from mxy.core import log  # noqa: E402  # ProgressColumn, TextTable


class _FlushTrackingStream(io.StringIO):
    """In-memory TextIO stream counting explicit flush calls."""

    def __init__(self) -> None:
        super().__init__()
        self.flush_calls = 0

    def flush(self) -> None:
        self.flush_calls += 1
        super().flush()


class TestTextTable(unittest.TestCase):
    """Verify TextTable static rendering, '$' truncation, clamping, and streaming."""

    def test_formatHeaderLines(self) -> None:
        """Render optional title, aligned header, and matching hyphen divider."""
        cols = [
            log.ProgressColumn("id", label="ID", width=6, align="left"),
            log.ProgressColumn("turns", label="TRN", width=4, align="right", fmt="d"),
        ]
        tbl = log.TextTable(cols, title="Chats", sep=" ")
        self.assertEqual(
            tbl.formatHeaderLines(),
            ["Chats", "ID      TRN", "------ ----"],
        )
        self.assertEqual(tbl.totalWidth(), 11)

    def test_formatHeaderLines_groups(self) -> None:
        """Render spanning group banner aligned over grouped numeric columns."""
        cols = [
            log.ProgressColumn("name", label="ASSET", width=10, align="left"),
            log.ProgressColumn("theo", label="THEO", width=5, align="right", fmt="d"),
            log.ProgressColumn("act", label="ACT", width=5, align="right", fmt="d"),
            log.ProgressColumn("state", label="STATE", width=8, align="left"),
        ]
        tbl = log.TextTable(cols, sep="  ", groups=[("MB/s", "theo", "act")])
        hdr = tbl.formatHeaderLines()
        self.assertEqual(len(hdr), 3)
        self.assertEqual(hdr[0], "            --- MB/s ---          ")
        self.assertEqual(hdr[1], "ASSET        THEO    ACT  STATE   ")
        self.assertEqual(len(hdr[0]), tbl.totalWidth())

    def test_formatRow_mapping(self) -> None:
        """Format mapping rows with left/right alignment and '$' truncation."""
        cols = [
            {"key": "id", "label": "ID", "width": 6, "align": "left"},
            {"key": "turns", "label": "TRN", "width": 4, "align": "right", "fmt": "d"},
            {"key": "title", "label": "TITLE", "width": 10, "align": "left"},
        ]
        tbl = log.TextTable(cols, sep=" ")
        row = tbl.formatRow(
            {"id": "a1b2c3d4", "turns": 42, "title": "\x60Hello\x60 world example"}
        )
        self.assertEqual(row, "a1b2c$   42 Hello wor$")

    def test_formatRow_sequence(self) -> None:
        """Format positional sequence rows and pad missing trailing cells."""
        cols = [
            log.ProgressColumn("a", width=4, align="left"),
            log.ProgressColumn("b", width=4, align="right", fmt="d"),
        ]
        tbl = log.TextTable(cols, sep="  ")
        self.assertEqual(tbl.formatRow(["ok", 7]), "ok       7")
        self.assertEqual(tbl.formatRow(["only"]), "only      ")

    def test_render_basic(self) -> None:
        """Render a complete static table with default double-space separator."""
        cols = [
            log.ProgressColumn.uidColumn(width=6),
            log.ProgressColumn.counterColumn("cnt", width=5),
        ]
        tbl = log.TextTable(cols)
        rendered = tbl.render([{"uid": "chat01", "cnt": 1200}, {"uid": "chat02", "cnt": 3}])
        lines = rendered.splitlines()
        self.assertEqual(lines[0], "uid       cnt")
        self.assertEqual(lines[1], "------  -----")
        self.assertEqual(lines[2], "chat01  1,200")
        self.assertEqual(lines[3], "chat02      3")

    def test_render_maxwidth(self) -> None:
        """Clamp total rendered line width to max_width without mutating input cols."""
        orig_title = log.ProgressColumn("title", label="TITLE", width=40, align="left")
        cols = [
            log.ProgressColumn("id", label="ID", width=8, align="left"),
            log.ProgressColumn("turns", label="TRN", width=4, align="right", fmt="d"),
            orig_title,
        ]
        tbl = log.TextTable(cols, sep=" ", max_width=24)
        self.assertEqual(orig_title.width, 40)
        self.assertLessEqual(tbl.totalWidth(), 24)
        lines = tbl.renderLines(
            [{"id": "12345678", "turns": 9, "title": "Very long conversation title here"}]
        )
        for ln in lines:
            self.assertLessEqual(len(ln), 24, ln)
        self.assertTrue(lines[-1].endswith("$"), lines[-1])

    def test_writeHeader_flush(self) -> None:
        """Flush header lines immediately when writeHeader is called."""
        buf = _FlushTrackingStream()
        tbl = log.TextTable(
            [log.ProgressColumn("k", width=4, align="left")],
            stream=buf,
        )
        self.assertTrue(tbl.writeHeader())
        self.assertEqual(buf.flush_calls, 1)
        self.assertEqual(buf.getvalue().splitlines(), ["k   ", "----"])

    def test_writeRow_flush(self) -> None:
        """Flush every streamed row immediately via writeRow."""
        buf = _FlushTrackingStream()
        tbl = log.TextTable(
            [log.ProgressColumn("k", width=5, align="left")],
            stream=buf,
        )
        out = tbl.writeRow({"k": "abcdefg"})
        self.assertEqual(out, "abcd$")
        self.assertEqual(buf.flush_calls, 1)
        self.assertEqual(buf.getvalue(), "abcd$\n")

    def test_writeRows_json(self) -> None:
        """Route streaming output to sys.stderr when json_mode is True."""
        out_buf = io.StringIO()
        err_buf = _FlushTrackingStream()
        tbl = log.TextTable(
            [log.ProgressColumn("item", width=6, align="left")],
            json_mode=True,
        )
        with contextlib.redirect_stdout(out_buf), contextlib.redirect_stderr(err_buf):
            count = tbl.writeRows([{"item": "alpha"}, {"item": "beta"}])
        self.assertEqual(count, 2)
        self.assertEqual(out_buf.getvalue(), "")
        self.assertEqual(err_buf.flush_calls, 3)
        self.assertEqual(
            err_buf.getvalue().splitlines(),
            ["item  ", "------", "alpha ", "beta  "],
        )

    def test_flow_exports(self) -> None:
        """Expose TextTable on mxy.core.log and mxy.core and validate errors."""
        self.assertIs(mxy.core.log.TextTable, log.TextTable)
        self.assertIs(mxy.core.TextTable, log.TextTable)
        with self.assertRaises(ValueError):
            log.TextTable([])
        with self.assertRaises(ValueError):
            log.TextTable(["a"], max_width=0)
        with self.assertRaises(TypeError):
            log.TextTable(["a"], sep=123)  # type: ignore[arg-type]


if __name__ == "__main__":
    unittest.main()
