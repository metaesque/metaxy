"""Unit tests for mxy.core.mail.AttachmentReader."""

from pathlib import Path
import tempfile
import types
import unittest
import zipfile

from mxy.core import mail  # AttachmentReader


def _writeSampleDocx(dest: Path) -> None:
    """Create a minimal valid DOCX archive with paragraph, table, and header."""
    w_ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
    header_xml = (
        f'<w:hdr xmlns:w="{w_ns}">'
        "<w:p><w:r><w:t>Header Title</w:t></w:r></w:p></w:hdr>"
    )
    doc_xml = (
        f'<w:document xmlns:w="{w_ns}"><w:body>'
        "<w:p><w:r><w:t>Lead time is 18 weeks.</w:t></w:r></w:p>"
        "<w:tbl>"
        "<w:tr><w:tc><w:p><w:r><w:t>Item</w:t></w:r></w:p></w:tc>"
        "<w:tc><w:p><w:r><w:t>Price</w:t></w:r></w:p></w:tc></w:tr>"
        "<w:tr><w:tc><w:p><w:r><w:t>Unit A</w:t></w:r></w:p></w:tc>"
        "<w:tc><w:p><w:r><w:t>$120k</w:t></w:r></w:p></w:tc></w:tr>"
        "</w:tbl>"
        "</w:body></w:document>"
    )
    with zipfile.ZipFile(dest, "w") as zf:
        zf.writestr("word/header1.xml", header_xml)
        zf.writestr("word/document.xml", doc_xml)


def _writeSamplePptx(dest: Path) -> None:
    """Create a minimal valid PPTX archive with slide text, table, and notes."""
    a_ns = "http://schemas.openxmlformats.org/drawingml/2006/main"
    p_ns = "http://schemas.openxmlformats.org/presentationml/2006/main"
    slide_xml = (
        f'<p:sld xmlns:p="{p_ns}" xmlns:a="{a_ns}">'
        "<p:cSld><p:spTree>"
        "<p:sp><p:txBody><a:p><a:r><a:t>Slide Overview</a:t></a:r></a:p></p:txBody></p:sp>"
        "<a:tbl>"
        "<a:tr><a:tc><a:txBody><a:p><a:r><a:t>Metric</a:t></a:r></a:p></a:txBody></a:tc>"
        "<a:tc><a:txBody><a:p><a:r><a:t>Value</a:t></a:r></a:p></a:txBody></a:tc></a:tr>"
        "<a:tr><a:tc><a:txBody><a:p><a:r><a:t>Power</a:t></a:r></a:p></a:txBody></a:tc>"
        "<a:tc><a:txBody><a:p><a:r><a:t>2 MW</a:t></a:r></a:p></a:txBody></a:tc></a:tr>"
        "</a:tbl>"
        "</p:spTree></p:cSld></p:sld>"
    )
    notes_xml = (
        f'<p:notes xmlns:p="{p_ns}" xmlns:a="{a_ns}">'
        "<p:cSld><p:spTree><p:sp><p:txBody>"
        "<a:p><a:r><a:t>Confirm breaker ratings.</a:t></a:r></a:p>"
        "</p:txBody></p:sp></p:spTree></p:cSld></p:notes>"
    )
    with zipfile.ZipFile(dest, "w") as zf:
        zf.writestr("ppt/slides/slide1.xml", slide_xml)
        zf.writestr("ppt/notesSlides/notesSlide1.xml", notes_xml)


class TestAttachmentReader(unittest.TestCase):
    """Verify DOCX/PPTX/PDF extraction, 16 KB gate, and atomic sidecars."""

    def _assertHas(self, needle: str, buf: str) -> None:
        """Assert needle appears in buf with bounded preview diagnostics."""
        self.assertTrue(
            needle in buf,
            f"Missing {needle!r} in {len(buf)}B (head={buf[:120]!r})",
        )

    def test_extractDocx(self) -> None:
        """Verify DOCX header, paragraph, and Markdown table extraction."""
        with tempfile.TemporaryDirectory() as tmp:
            docx_p = Path(tmp).resolve() / "quote.docx"
            _writeSampleDocx(docx_p)
            text = mail.AttachmentReader.extractDocx(docx_p)
            self._assertHas("Header Title", text)
            self._assertHas("Lead time is 18 weeks.", text)
            self._assertHas("| Unit A | $120k |", text)

    def test_extractPptx(self) -> None:
        """Verify PPTX slide text, Markdown table, and speaker notes."""
        with tempfile.TemporaryDirectory() as tmp:
            pptx_p = Path(tmp).resolve() / "deck.pptx"
            _writeSamplePptx(pptx_p)
            text = mail.AttachmentReader.extractPptx(pptx_p)
            self._assertHas("--- Slide 1 ---", text)
            self._assertHas("Slide Overview", text)
            self._assertHas("| Power | 2 MW |", text)
            self._assertHas("Notes: Confirm breaker ratings.", text)

    def test_ocrPdf(self) -> None:
        """Verify injected ocrmypdf seam writes sidecar and returns engine."""
        def _fakeRun(cmd: list, **kwargs: object) -> object:
            sc_idx = cmd.index("--sidecar") + 1
            Path(cmd[sc_idx]).write_text("Scanned quote 500k", encoding="utf-8")
            return types.SimpleNamespace(returncode=0, stdout="", stderr="")

        reader = mail.AttachmentReader(
            cmd_runner=_fakeRun,
            which_fn=lambda name: "/usr/bin/ocrmypdf" if name == "ocrmypdf" else None,
            pdf_text_fn=lambda _p: "",
        )
        with tempfile.TemporaryDirectory() as tmp:
            pdf_p = Path(tmp).resolve() / "scan.pdf"
            pdf_p.write_bytes(b"%PDF-1.4\n%%EOF\n")
            txt, meta = reader.extractText(pdf_p)
            self.assertEqual(meta["engine"], "ocrmypdf")
            self.assertFalse(meta["needs_ocr"])
            self._assertHas("Scanned quote 500k", txt)

    def test_extractText_plain(self) -> None:
        """Verify plain-text extraction and missing file error metadata."""
        reader = mail.AttachmentReader()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            txt_p = root / "notes.txt"
            txt_p.write_text("Budgetary estimate ready.", encoding="utf-8")
            text, meta = reader.extractText(txt_p)
            self.assertEqual(text, "Budgetary estimate ready.")
            self.assertEqual(meta["engine"], "plain_text")
            self.assertTrue(meta["inline"])

            miss_txt, miss_meta = reader.extractText(root / "absent.pdf")
            self.assertEqual(miss_txt, "")
            self.assertEqual(miss_meta["error"], "file_not_found")

    def test_formatExtraction(self) -> None:
        """Verify 16 KB inline vs sidecar threshold and head preview."""
        reader = mail.AttachmentReader(inline_max_bytes=256)
        small = reader.formatExtraction("small.txt", "Short line.")
        self.assertTrue(small["inline"])
        self.assertEqual(small["text"], "Short line.")

        big_text = "\n".join(f"Line {i}: details" for i in range(40))
        big = reader.formatExtraction(
            "big.pdf", big_text, sidecar_rel="atts/_big.md"
        )
        self.assertFalse(big["inline"])
        self.assertEqual(big["text"], "")
        self._assertHas("Line 0: details", big["preview"])
        self.assertEqual(big["sidecar_rel"], "atts/_big.md")

    def test_writeSidecar(self) -> None:
        """Verify atomic sidecar write, idempotency, and collision suffix."""
        reader = mail.AttachmentReader()
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp).resolve() / "sidecars"
            r1 = reader.writeSidecar(
                out_dir, "Spec Sheet.pdf", "Alpha body", meta={"engine": "pypdf"}
            )
            r2 = reader.writeSidecar(
                out_dir, "Spec Sheet.pdf", "Alpha body", meta={"engine": "pypdf"}
            )
            r3 = reader.writeSidecar(
                out_dir, "Spec Sheet.pdf", "Beta body", meta={"engine": "pypdf"}
            )
            self.assertEqual(r1["sidecar_path"], r2["sidecar_path"])
            self.assertNotEqual(r1["sidecar_path"], r3["sidecar_path"])
            self.assertTrue(Path(r1["sidecar_path"]).is_file())
            self.assertTrue(Path(r3["sidecar_path"]).is_file())


if __name__ == "__main__":
    unittest.main()
