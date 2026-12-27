"""Unit tests for mxy.core.pdf.PdfFontMetrics."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

_COMMON_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(_COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(_COMMON_LIB))

from mxy.core import pdf  # noqa: E402


class TestPdfFontMetrics(unittest.TestCase):
    """Verify AFM character widths, WinAnsi escaping, wrapping, and slots."""

    def test_toWinansiBytes_and_escapePdfLiteral(self) -> None:
        """Encode Unicode punctuation to WinAnsi and escape PDF literals."""
        fm = pdf.PdfFontMetrics
        win = fm.toWinansiBytes("A\u2192B \u2014 100%")
        self.assertTrue(b"A->B" in win)
        self.assertEqual(fm.to_winansi_bytes("A\u2192B"), b"A->B")

        lit = fm.escapePdfLiteral("Southern Alberta (SACC) \u2014 100%")
        self.assertTrue(lit.startswith("(") and lit.endswith(")"))
        self.assertTrue("\\(SACC\\)" in lit)
        self.assertEqual(fm.escape_pdf_literal("(ok)"), "(\\(ok\\))")

    def test_charWidthEm_and_measureTextPt(self) -> None:
        """Verify proportional AFM advance widths across narrow and wide glyphs."""
        fm = pdf.PdfFontMetrics
        self.assertGreater(fm.charWidthEm("W"), fm.charWidthEm("i") * 2.5)
        self.assertGreater(
            fm.measureTextPt("WWWW", 10.0),
            fm.measureTextPt("iiii", 10.0) * 2.5,
        )
        self.assertEqual(
            fm.measure_text_pt("Taber", 9.0), fm.measureTextPt("Taber", 9.0)
        )

    def test_wrapText_and_fitIntoSlots(self) -> None:
        """Wrap uniform lines and pack variable-width stepped slots."""
        fm = pdf.PdfFontMetrics
        wrapped = fm.wrapText(
            "Commercial managed AI compute cluster in Southern Alberta.",
            max_width_pt=140.0,
            font_size=9.5,
        )
        self.assertGreaterEqual(len(wrapped), 2)
        self.assertEqual(
            fm.wrap_text("One line", 200.0, 9.0), ["One line"]
        )

        slots = [
            {"x": 454.0, "y": 350.0, "w": 120.0},
            {"x": 54.0, "y": 335.6, "w": 520.0},
        ]
        msg = (
            "Commercial managed AI training and scientific HPC infrastructure "
            "operated in Southern Alberta, Canada."
        )
        size, placed = fm.fitIntoSlots(
            msg, slots, font_size=9.0, min_font_size=7.5
        )
        self.assertEqual(len(placed), 2)
        self.assertEqual(placed[0][0], 454.0)
        self.assertEqual(placed[1][0], 54.0)
        self.assertLessEqual(fm.measureTextPt(placed[0][2], size), 120.0)
        self.assertLessEqual(fm.measureTextPt(placed[1][2], size), 520.0)
        self.assertEqual(
            fm.fit_into_slots(msg, slots, font_size=9.0, min_font_size=7.5),
            (size, placed),
        )


if __name__ == "__main__":
    unittest.main()
