"""Unit tests for mxy.core.pdf.PdfFormFiller."""

from __future__ import annotations

import ast
from io import BytesIO
import json
import struct
import sys
import tempfile
import unittest
import zlib
from pathlib import Path

from pypdf import PdfReader, PdfWriter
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


class TestPdfFormFiller(unittest.TestCase):
    """Verify template loading, grids, stepped overlays, SMask, & AcroForms."""

    @staticmethod
    def _buildSteppedSamplePdf() -> bytes:
        """Build a 1-page sample PDF with stepped underlines and checkboxes."""
        painter = pdf.PdfStreamPainter()
        painter.drawText("1. End Customer Name:", 36.0, 700.0, font_size=12.0)
        painter.drawRule(172.0, 699.5, 576.0, 699.5, width=0.6)
        painter.drawText(
            "8. Intended end use of products (provide full detail):",
            36.0,
            640.0,
            font_size=12.0,
        )
        painter.drawRule(454.0, 639.5, 576.0, 639.5, width=0.6)
        painter.drawRule(54.0, 625.0, 576.0, 625.0, width=0.6)
        painter.drawText(
            "9. Do you intend to resell the Products? Yes    No",
            36.0,
            540.0,
            font_size=12.0,
        )
        painter.drawText("Signature:", 36.0, 210.0, font_size=12.0)
        painter.drawRule(105.0, 209.5, 340.0, 209.5, width=0.6)
        raw_ops = painter.toBytes() + b"q 310 539 9 9 re S 355 539 9 9 re S Q\n"
        page = pdf.PdfPageBuilder.buildStreamPage(
            raw_ops, width=612.0, height=792.0
        )
        writer = PdfWriter()
        writer.add_page(page)
        buf = BytesIO()
        writer.write(buf)
        return buf.getvalue()

    @staticmethod
    def _writeTanSignaturePng(path: Path) -> None:
        """Write a synthetic camera-tan signature PNG file to path."""
        w, h = 36, 14
        rows: list[bytes] = []
        for y in range(h):
            row = bytearray()
            for x in range(w):
                if 8 <= x <= 28 and 5 <= y <= 9:
                    row.extend((15, 25, 95))
                else:
                    row.extend((188, 176, 158))
            rows.append(b"\x00" + bytes(row))

        def chunk(tag: bytes, payload: bytes) -> bytes:
            crc = zlib.crc32(tag + payload) & 0xFFFFFFFF
            return (
                struct.pack(">I4s", len(payload), tag)
                + payload
                + struct.pack(">I", crc)
            )

        ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
        png = (
            b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(b"".join(rows)))
            + chunk(b"IEND", b"")
        )
        path.write_bytes(png)

    @staticmethod
    def _buildAcroformSamplePdf() -> bytes:
        """Build a 1-page sample PDF containing an AcroForm text widget."""
        writer = PdfWriter()
        page = writer.add_blank_page(width=612.0, height=792.0)
        field = DictionaryObject(
            {
                NameObject("/Type"): NameObject("/Annot"),
                NameObject("/Subtype"): NameObject("/Widget"),
                NameObject("/FT"): NameObject("/Tx"),
                NameObject("/T"): TextStringObject("company_name"),
                NameObject("/V"): TextStringObject(""),
                NameObject("/Rect"): ArrayObject(
                    [
                        FloatObject(100),
                        FloatObject(700),
                        FloatObject(350),
                        FloatObject(720),
                    ]
                ),
                NameObject("/F"): NumberObject(4),
            }
        )
        field_ref = writer._add_object(field)
        page[NameObject("/Annots")] = ArrayObject([field_ref])
        acroform = DictionaryObject({NameObject("/Fields"): ArrayObject([field_ref])})
        writer._root_object[NameObject("/AcroForm")] = writer._add_object(
            acroform
        )
        buf = BytesIO()
        writer.write(buf)
        return buf.getvalue()

    def test_fromFile_and_loadSpecJson(self) -> None:
        """Verify template loading, JSON spec _spec_dir injection, and path."""
        this_dir = str(Path(__file__).resolve().parent)
        resolved_paths = [str(Path(p).resolve()) for p in pdf.__path__]
        self.assertTrue(this_dir in resolved_paths)

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            tpl_path = root / "sample.pdf"
            tpl_path.write_bytes(self._buildSteppedSamplePdf())
            spec_path = root / "form_spec.json"
            spec_path.write_text(
                json.dumps({"values": {"customer": "SACC"}}), encoding="utf-8"
            )

            filler = pdf.PdfFormFiller.fromFile(tpl_path)
            self.assertEqual(filler.reader.pageCount(), 1)
            self.assertEqual(
                pdf.PdfFormFiller.from_file(tpl_path).reader.pageCount(), 1
            )

            spec = pdf.PdfFormFiller.loadSpecJson(spec_path)
            self.assertEqual(spec["_spec_dir"], str(root))
            self.assertEqual(
                pdf.PdfFormFiller.load_spec_json(spec_path)["_spec_dir"],
                str(root),
            )

    def test_inspectDocument_and_generateGridBytes(self) -> None:
        """Inspect template anchors and render coordinate ruler grid PDFs."""
        filler = pdf.PdfFormFiller(self._buildSteppedSamplePdf())
        inspected = filler.inspectDocument()
        self.assertEqual(inspected["page_count"], 1)
        self.assertGreaterEqual(len(inspected["pages"][0]["underlines"]), 4)
        self.assertEqual(filler.inspect_document()["page_count"], 1)

        grid_pdf = filler.generateGridBytes(step=50.0)
        self.assertTrue(grid_pdf.startswith(b"%PDF-"))
        grid_reader = pdf.PdfDocumentReader(grid_pdf)
        self.assertEqual(grid_reader.pageCount(), 1)
        p1_txt = "\n".join(
            ln["text"] for ln in grid_reader.extractPageLayout(1)["lines"]
        )
        self.assertTrue(
            "x=100" in p1_txt,
            f"Missing grid x=100 label in {len(p1_txt)}B (head={p1_txt[:80]!r})",
        )
        self.assertTrue(filler.generate_grid_bytes(step=50.0).startswith(b"%PDF-"))

    def test_fillFromSpec_slots_and_signature(self) -> None:
        """Interpolate values, pack stepped slots, matte signature, & schedule."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            sig_path = root / "sig_camera.png"
            self._writeTanSignaturePng(sig_path)
            spec = {
                "_spec_dir": str(root),
                "values": {
                    "customer": "Regional Compute Corp.",
                    "end_use": (
                        "Planned commercial managed AI training and scientific "
                        "HPC service in Southern Alberta, Canada."
                    ),
                    "resell": "no",
                    "signer": "Wade Holst",
                    "sig_file": "sig_camera.png",
                },
                "fields": [
                    {
                        "page": 1,
                        "value_key": "customer",
                        "anchor": "1. End Customer Name:",
                        "stop_before_anchor": "8. Intended end use",
                        "max_lines": 1,
                    },
                    {
                        "page": 1,
                        "value_key": "end_use",
                        "anchor": "8. Intended end use",
                        "stop_before_anchor": "9. Do you intend",
                        "max_lines": 2,
                    },
                ],
                "checkboxes": [
                    {
                        "page": 1,
                        "value_key": "resell",
                        "anchor": "intend to resell",
                    }
                ],
                "signatures": [
                    {
                        "page": 1,
                        "value_key": "sig_file",
                        "anchor": "Signature:",
                        "max_width": 160.0,
                        "max_height": 32.0,
                    }
                ],
                "schedule_pages": [
                    {
                        "header": "SCHEDULE A - EXPORT & TRADE COMPLIANCE",
                        "subheader": "{{customer}} | Signed by {{signer}}",
                        "sections": [
                            {
                                "heading": "1. Scope",
                                "bullets": ["Verified in Alberta."],
                            }
                        ],
                        "footer": "Signed by {{signer}}, President & CEO",
                    }
                ],
            }
            filler = pdf.PdfFormFiller(self._buildSteppedSamplePdf())
            out_bytes = filler.fillFromSpec(spec)

        re_read = pdf.PdfDocumentReader(out_bytes)
        self.assertEqual(re_read.pageCount(), 2)
        p1_lines = re_read.extractPageLayout(1)["lines"]
        q8_line = next(
            ln for ln in p1_lines if "8. Intended end use" in ln["text"]
        )
        self.assertTrue("Planned" in q8_line["text"])

        parsed = PdfReader(BytesIO(out_bytes))
        xobjs = parsed.pages[0][NameObject("/Resources")][NameObject("/XObject")]
        self.assertTrue(NameObject("/ImSig1") in xobjs)
        self.assertTrue(
            NameObject("/SMask") in xobjs[NameObject("/ImSig1")].get_object()
        )

    def test_fillFromSpec_acroform_vs_flatten(self) -> None:
        """Preserve native AcroForm widgets or strip them when flattening."""
        raw_acro = self._buildAcroformSamplePdf()
        filler = pdf.PdfFormFiller(raw_acro)
        kept = filler.fillFromSpec(
            {"acroform_fields": {"company_name": "Regional Compute Corp."}}
        )
        parsed_kept = PdfReader(BytesIO(kept))
        self.assertEqual(
            (parsed_kept.get_fields() or {})["company_name"].get("/V"),
            "Regional Compute Corp.",
        )

        flattened = filler.fill_from_spec(
            {
                "flatten_widgets": True,
                "fields": [
                    {
                        "page": 1,
                        "x": 100.0,
                        "y": 705.0,
                        "text": "Flattened Value",
                    }
                ],
            }
        )
        parsed_flat = PdfReader(BytesIO(flattened))
        self.assertIsNone(parsed_flat.get_fields())

    def test_flow_pdf_subpackage_parity(self) -> None:
        """Verify 1:1 mirror test files and single-class Option 1B exports."""
        pdf_dir = _COMMON_LIB / "mxy" / "core" / "pdf"
        test_dir = Path(__file__).resolve().parent
        py_files = [
            p for p in sorted(pdf_dir.glob("*.py")) if p.name != "__init__.py"
        ]
        self.assertEqual(len(py_files), 6)
        for path in py_files:
            mirror_test = test_dir / f"Test{path.name}"
            self.assertTrue(
                mirror_test.is_file(), f"Missing 1:1 test {mirror_test.name}"
            )
            tree = ast.parse(
                path.read_text(encoding="utf-8"), filename=str(path)
            )
            classes = [n for n in tree.body if isinstance(n, ast.ClassDef)]
            self.assertEqual(len(classes), 1)
            cls_node = classes[0]
            self.assertTrue(cls_node.name in pdf.__all__)
            pub_methods = [
                m
                for m in cls_node.body
                if isinstance(m, (ast.FunctionDef, ast.AsyncFunctionDef))
                and not m.name.startswith("_")
            ]
            self.assertLessEqual(len(pub_methods), 16)
            for m in pub_methods:
                self.assertTrue(m.name[0].islower() and "_" not in m.name)


if __name__ == "__main__":
    unittest.main()
