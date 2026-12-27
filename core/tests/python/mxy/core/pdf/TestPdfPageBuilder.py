"""Unit tests for mxy.core.pdf.PdfPageBuilder."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

from pypdf.generic import NameObject

_COMMON_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(_COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(_COMMON_LIB))

from mxy.core import pdf  # noqa: E402


class TestPdfPageBuilder(unittest.TestCase):
    """Verify standalone pypdf PageObject creation with Helvetica and SMask."""

    def test_buildStreamPage_smask_xobject(self) -> None:
        """Build an in-memory PageObject with Helvetica text and SMask image."""
        painter = pdf.PdfStreamPainter()
        painter.drawText(
            "Campus Innovation Park",
            72.0,
            720.0,
            font_size=12.0,
            bold=True,
        )
        painter.drawImage("ImSig1", 110.0, 206.0, 120.0, 32.0)
        img_spec = {
            "name": "ImSig1",
            "width": 2,
            "height": 2,
            "rgb_bytes": b"\x10\x20\x60" * 4,
            "alpha_bytes": b"\x00\xff\xff\x00",
        }
        page = pdf.PdfPageBuilder.buildStreamPage(
            painter.toBytes(), width=612.0, height=792.0, images=[img_spec]
        )
        extracted = page.extract_text()
        self.assertTrue(
            "Campus Innovation Park" in extracted,
            f"Missing title in {len(extracted)}B text (head={extracted[:80]!r})",
        )
        xobjs = page[NameObject("/Resources")][NameObject("/XObject")]
        self.assertTrue(NameObject("/ImSig1") in xobjs)
        img_obj = xobjs[NameObject("/ImSig1")].get_object()
        self.assertTrue(NameObject("/SMask") in img_obj)

        legacy_page = pdf.PdfPageBuilder.build_stream_page(painter.to_bytes())
        self.assertTrue(
            "Campus Innovation Park" in legacy_page.extract_text()
        )


if __name__ == "__main__":
    unittest.main()
