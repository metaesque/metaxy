"""Unit tests for mxy.core.pdf.PdfStreamPainter."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

_COMMON_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(_COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(_COMMON_LIB))

from mxy.core import pdf  # noqa: E402


class TestPdfStreamPainter(unittest.TestCase):
    """Verify PDF stream operator generation across text, vectors, and grids."""

    def test_drawText_and_drawSlottedText(self) -> None:
        """Verify drawText, drawSlottedText, drawWrappedText, and toBytes."""
        painter = pdf.PdfStreamPainter()
        painter.drawText("Header Label", 36.0, 720.0, font_size=10.5)
        final_y = painter.drawSlottedText(
            "Wade Holst \u2014 Regional Compute Corp.",
            slots=[{"x": 150.0, "y": 184.0, "w": 420.0}],
            font_size=9.4,
            bold=True,
        )
        self.assertEqual(final_y, 184.0)
        wrap_y = painter.drawWrappedText(
            "Multi-word paragraph wrapped within bounded width.",
            x=48.0,
            y_top=140.0,
            max_width=120.0,
            font_size=9.0,
        )
        self.assertLess(wrap_y, 140.0)
        raw = painter.toBytes()
        self.assertTrue(
            b"Wade Holst" in raw,
            f"Missing text operator in {len(raw)}B stream (head={raw[:80]!r})",
        )
        self.assertEqual(painter.to_bytes(), raw)

    def test_drawImage_checkmark_rect_and_rule(self) -> None:
        """Verify image XObject, vector checkmark, filled rect, and rule ops."""
        painter = pdf.PdfStreamPainter()
        painter.drawImage("ImSig1", 110.0, 206.0, 120.0, 32.0)
        painter.drawCheckmark(54.0, 300.0, draw_frame=True)
        painter.drawFilledRect(0.0, 734.0, 612.0, 58.0, (0.06, 0.17, 0.32))
        painter.drawRule(46.0, 42.0, 566.0, 42.0, width=0.5)
        raw = painter.toBytes()
        for needle in (b"/ImSig1 Do", b"re f Q", b"l S Q"):
            self.assertTrue(
                needle in raw,
                f"Missing {needle!r} in {len(raw)}B stream (head={raw[:80]!r})",
            )

    def test_drawCalibrationGrid_and_schedule(self) -> None:
        """Verify ruler calibration grid and standalone schedule rendering."""
        grid_painter = pdf.PdfStreamPainter()
        grid_painter.drawCalibrationGrid(width=200.0, height=200.0, step=50.0)
        grid_bytes = grid_painter.toBytes()
        self.assertTrue(
            b"x=100" in grid_bytes and b"y=100" in grid_bytes,
            f"Missing ruler coordinates in {len(grid_bytes)}B grid stream",
        )

        spec = {
            "header": "SCHEDULE A",
            "subheader": "Wade Holst | Regional Compute Corp.",
            "sections": [
                {
                    "heading": "1. Governance",
                    "paragraphs": ["Clean-room compliance schedule."],
                    "bullets": ["Verified."],
                }
            ],
            "footer": "Page 3 of 4",
        }
        sched_bytes = pdf.PdfStreamPainter.renderSchedulePage(spec)
        self.assertTrue(
            b"SCHEDULE A" in sched_bytes and b"Page 3 of 4" in sched_bytes,
            f"Missing schedule markers in {len(sched_bytes)}B stream",
        )
        self.assertEqual(
            pdf.PdfStreamPainter.render_schedule_page(spec), sched_bytes
        )


if __name__ == "__main__":
    unittest.main()
