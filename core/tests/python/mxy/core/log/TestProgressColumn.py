#!/usr/bin/env python3
"""Unit tests for mxy.core.log.ProgressColumn."""

from pathlib import Path
import sys
import unittest

PROJECT_ROOT = Path(__file__).resolve().parents[5]
COMMON_LIB = PROJECT_ROOT / "lib" / "python"
if COMMON_LIB.is_dir() and str(COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(COMMON_LIB))

from mxy.core import log  # noqa: E402  # ProgressColumn


class TestProgressColumn(unittest.TestCase):
    """Verify ProgressColumn validation, alignment, formatting, and factories."""

    def test_formatHeader(self) -> None:
        """Align headers right or left and clamp overlong labels with '$'."""
        right_col = log.ProgressColumn("rows", label="rows", width=6, align="right")
        left_col = log.ProgressColumn("uid", label="uid", width=8, align="left")
        long_col = log.ProgressColumn("status", label="very_long_header", width=6, align="left")
        self.assertEqual(right_col.formatHeader(), "  rows")
        self.assertEqual(left_col.formatHeader(), "uid     ")
        self.assertEqual(long_col.formatHeader(), "very_$")

    def test_formatDivider(self) -> None:
        """Render a hyphen divider matching exact column width."""
        col = log.ProgressColumn("sec", width=4)
        self.assertEqual(col.formatDivider(), "----")
        self.assertEqual(col.format_divider(), "----")

    def test_formatValue_fmt(self) -> None:
        """Apply format specs cleanly and fall back safely on type mismatch."""
        int_col = log.ProgressColumn("turns", width=7, fmt=",d")
        flt_col = log.ProgressColumn("pct", width=6, fmt=".1f")
        self.assertEqual(int_col.formatValue(1234), "1,234")
        self.assertEqual(int_col.formatValue(None), "")
        self.assertEqual(int_col.formatValue("n/a"), "n/a")
        self.assertEqual(flt_col.formatValue(12.34), "12.3")

    def test_formatValue_callable(self) -> None:
        """Invoke custom callable formatters and sanitize returned text."""
        col = log.ProgressColumn(
            "tag",
            width=10,
            align="left",
            fmt=lambda v: f"\x60{v}\x60 \u2014 ok",
        )
        self.assertEqual(col.formatValue("run"), "run -- ok")

    def test_formatCell_align(self) -> None:
        """Pad formatted cells according to left or right alignment."""
        right_col = log.ProgressColumn("cnt", width=6, align="right", fmt="d")
        left_col = log.ProgressColumn("uid", width=8, align="left")
        self.assertEqual(right_col.formatCell(42), "    42")
        self.assertEqual(left_col.formatCell("abc123"), "abc123  ")

    def test_formatCell_truncate(self) -> None:
        """Truncate overflowing cells with single-char '$' and strip backticks."""
        wide = log.ProgressColumn("uid", width=8, align="left")
        narrow = log.ProgressColumn("k", width=3, align="left")
        tiny = log.ProgressColumn("c", width=1, align="left")
        self.assertEqual(wide.formatCell("abcdef123456"), "abcdef1$")
        self.assertEqual(wide.formatCell("\x60abcdef123456\x60"), "abcdef1$")
        self.assertEqual(narrow.formatCell("abcdef"), "ab$")
        self.assertEqual(tiny.formatCell("abcdef"), "a")

    def test_formatCell_marker(self) -> None:
        """Honor custom truncate_marker or empty hard-cut override."""
        dots = log.ProgressColumn("uid", width=8, align="left", truncate_marker="...")
        hard = log.ProgressColumn("uid", width=6, align="left", truncate_marker="")
        self.assertEqual(dots.formatCell("abcdef123456"), "abcde...")
        self.assertEqual(hard.formatCell("abcdef123456"), "abcdef")

    def test_withWidth(self) -> None:
        """Clone column at a new width without mutating the original instance."""
        orig = log.ProgressColumn("title", width=20, align="left")
        shrunk = orig.withWidth(10)
        self.assertEqual(orig.width, 20)
        self.assertEqual(shrunk.width, 10)
        self.assertEqual(shrunk.key, "title")
        self.assertEqual(shrunk.truncate_marker, "$")

    def test_sanitizeText(self) -> None:
        """Strip backticks, normalize dashes, and collapse whitespace."""
        raw = "  \x60alpha\x60\n\t\u2014  beta \u2013 gamma  "
        self.assertEqual(
            log.ProgressColumn.sanitizeText(raw),
            "alpha -- beta - gamma",
        )

    def test_indexColumn(self) -> None:
        """Size '#' width to max(3, len(str(total))) with optional zero pad."""
        small = log.ProgressColumn.indexColumn(total=25)
        large = log.ProgressColumn.indexColumn(total=1250, zero_pad=True)
        self.assertEqual(small.width, 3)
        self.assertEqual(small.formatCell(7), "  7")
        self.assertEqual(large.width, 4)
        self.assertEqual(large.formatCell(7), "0007")

    def test_uidColumn(self) -> None:
        """Default uid column to left-aligned width 8."""
        col = log.ProgressColumn.uidColumn()
        self.assertEqual(col.key, "uid")
        self.assertEqual(col.align, "left")
        self.assertEqual(col.width, 8)
        self.assertEqual(col.formatCell("a1b2c3d4"), "a1b2c3d4")

    def test_counterColumn(self) -> None:
        """Default counter column to right-aligned comma-formatted integers."""
        col = log.ProgressColumn.counterColumn("fixed", width=7)
        self.assertEqual(col.align, "right")
        self.assertEqual(col.formatCell(1024), "  1,024")

    def test_elapsedColumn(self) -> None:
        """Default trailing elapsed column to right-aligned integer width 4."""
        col = log.ProgressColumn.elapsedColumn()
        self.assertEqual(col.key, "sec")
        self.assertEqual(col.width, 4)
        self.assertEqual(col.align, "right")
        self.assertEqual(col.formatCell(12), "  12")

    def test_coerce(self) -> None:
        """Coerce existing ProgressColumn, mapping dict, or string key."""
        existing = log.ProgressColumn("a", width=5)
        self.assertIs(log.ProgressColumn.coerce(existing), existing)
        from_str = log.ProgressColumn.coerce("items")
        self.assertEqual(from_str.key, "items")
        self.assertEqual(from_str.truncate_marker, "$")
        from_map = log.ProgressColumn.coerce(
            {
                "key": "uid",
                "label": "chat",
                "width": 10,
                "align": "left",
                "truncate_marker": "~",
            }
        )
        self.assertEqual(from_map.label, "chat")
        self.assertEqual(from_map.width, 10)
        self.assertEqual(from_map.align, "left")
        self.assertEqual(from_map.truncate_marker, "~")
        with self.assertRaises(TypeError):
            log.ProgressColumn.coerce(123)  # type: ignore[arg-type]

    def test_flow_validation(self) -> None:
        """Reject blank keys, non-positive widths, bad alignments, and bad fmt."""
        with self.assertRaises(ValueError):
            log.ProgressColumn("   ")
        with self.assertRaises(ValueError):
            log.ProgressColumn("x", width=0)
        with self.assertRaises(ValueError):
            log.ProgressColumn("x", align="center")
        with self.assertRaises(TypeError):
            log.ProgressColumn("x", fmt=42)  # type: ignore[arg-type]
        with self.assertRaises(TypeError):
            log.ProgressColumn("x", truncate_marker=99)  # type: ignore[arg-type]


if __name__ == "__main__":
    unittest.main()
