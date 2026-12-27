"""Unit tests for mxy.core.pdf.PdfDocumentReader."""

from __future__ import annotations

from io import BytesIO
import sys
import unittest
from pathlib import Path

from pypdf import PdfWriter
from pypdf.generic import (
    ArrayObject,
    DictionaryObject,
    FloatObject,
    NameObject,
    NumberObject,
    TextStringObject,
)

_COMMON_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(_COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(_COMMON_LIB))

from mxy.core import pdf  # noqa: E402


class TestPdfDocumentReader(unittest.TestCase):
    """Verify page boxes, AcroForm metadata, lines, underlines, & checkboxes."""

    def test_pageCount_and_getPages(self) -> None:
        """Verify header validation, pageCount, and 1-based MediaBox descriptors."""
        with self.assertRaises(ValueError):
            pdf.PdfDocumentReader(b"NOT_A_PDF")

        writer = PdfWriter()
        writer.add_blank_page(width=612.0, height=792.0)
        writer.add_blank_page(width=595.0, height=842.0)
        buf = BytesIO()
        writer.write(buf)

        reader = pdf.PdfDocumentReader(buf.getvalue())
        self.assertEqual(reader.pageCount(), 2)
        self.assertEqual(reader.page_count(), 2)
        pages = reader.getPages()
        self.assertEqual(len(pages), 2)
        self.assertEqual(pages[0]["media_box"], [0.0, 0.0, 612.0, 792.0])
        self.assertEqual(reader.get_pages(), pages)

    def test_getAcroformFields(self) -> None:
        """Extract AcroForm field type and current value mappings."""
        writer = PdfWriter()
        page = writer.add_blank_page(width=612.0, height=792.0)
        field = DictionaryObject(
            {
                NameObject("/Type"): NameObject("/Annot"),
                NameObject("/Subtype"): NameObject("/Widget"),
                NameObject("/FT"): NameObject("/Tx"),
                NameObject("/T"): TextStringObject("entity_name"),
                NameObject("/V"): TextStringObject("Metaxy Research Inc."),
                NameObject("/Rect"): ArrayObject(
                    [
                        FloatObject(80),
                        FloatObject(700),
                        FloatObject(320),
                        FloatObject(720),
                    ]
                ),
                NameObject("/F"): NumberObject(4),
            }
        )
        ref = writer._add_object(field)
        page[NameObject("/Annots")] = ArrayObject([ref])
        acro = DictionaryObject({NameObject("/Fields"): ArrayObject([ref])})
        writer._root_object[NameObject("/AcroForm")] = writer._add_object(acro)
        buf = BytesIO()
        writer.write(buf)

        reader = pdf.PdfDocumentReader(buf.getvalue())
        fields = reader.getAcroformFields()
        self.assertEqual(
            fields["entity_name"],
            {"field_type": "/Tx", "value": "Metaxy Research Inc."},
        )
        self.assertEqual(reader.get_acroform_fields(), fields)

    def test_extractPageLayout(self) -> None:
        """Extract merged text lines, stroked underlines, and checkbox boxes."""
        painter = pdf.PdfStreamPainter()
        painter.drawText("8. Intended end use:", 54.0, 348.0, font_size=11.0)
        painter.drawRule(454.0, 347.8, 576.0, 347.8, width=0.6)
        painter.drawRule(54.0, 333.4, 576.0, 333.4, width=0.6)
        raw = painter.toBytes() + b"q 269 686 9 9 re S 306 686 9 9 re S Q\n"
        writer = PdfWriter()
        writer.add_page(pdf.PdfPageBuilder.buildStreamPage(raw))
        buf = BytesIO()
        writer.write(buf)

        reader = pdf.PdfDocumentReader(buf.getvalue())
        with self.assertRaises(IndexError):
            reader.extractPageLayout(2)

        layout = reader.extractPageLayout(1)
        self.assertEqual(len(layout["lines"]), 1)
        self.assertTrue("Intended end use" in layout["lines"][0]["text"])
        self.assertEqual(len(layout["underlines"]), 2)
        self.assertAlmostEqual(layout["underlines"][0]["x0"], 454.0, places=1)
        self.assertAlmostEqual(layout["underlines"][1]["x0"], 54.0, places=1)
        self.assertEqual(len(layout["checkboxes"]), 2)
        self.assertEqual(
            len(reader.extract_page_layout(1)["underlines"]), 2
        )


if __name__ == "__main__":
    unittest.main()
