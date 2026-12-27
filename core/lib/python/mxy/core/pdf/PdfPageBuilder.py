"""Constructs single-page pypdf PageObjects with Type1 fonts and SMask images."""

from __future__ import annotations

from io import BytesIO
from typing import Any
import zlib

from pypdf import PageObject, PdfReader

from .PdfStreamPainter import PdfStreamPainter


class PdfPageBuilder:
    """Wraps a PdfStreamPainter operator stream and RGBA images into a page."""

    @classmethod
    def buildStreamPage(
        cls,
        stream_bytes: bytes,
        width: float = 612.0,
        height: float = 792.0,
        images: list[dict[str, Any]] | None = None,
    ) -> PageObject:
        """Create an in-memory pypdf PageObject with Helvetica and SMask XObjects."""
        compressed = zlib.compress(stream_bytes)
        reg_key = PdfStreamPainter.FONT_REGULAR
        bold_key = PdfStreamPainter.FONT_BOLD
        objs: dict[int, bytes] = {
            1: b"<< /Type /Catalog /Pages 2 0 R >>",
            2: b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            4: (
                b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica "
                b"/Encoding /WinAnsiEncoding >>"
            ),
            5: (
                b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold "
                b"/Encoding /WinAnsiEncoding >>"
            ),
            6: (
                f"<< /Filter /FlateDecode /Length {len(compressed)} >>\nstream\n".encode(
                    "ascii"
                )
                + compressed
                + b"\nendstream"
            ),
        }
        next_oid = 7
        xobj_entries: list[str] = []
        for img in images or []:
            smask_id = next_oid
            img_id = next_oid + 1
            next_oid += 2
            iw, ih = int(img["width"]), int(img["height"])
            z_alpha = zlib.compress(img["alpha_bytes"])
            z_rgb = zlib.compress(img["rgb_bytes"])
            objs[smask_id] = (
                f"<< /Type /XObject /Subtype /Image /Width {iw} /Height {ih} "
                f"/ColorSpace /DeviceGray /BitsPerComponent 8 "
                f"/Filter /FlateDecode /Length {len(z_alpha)} >>\nstream\n".encode(
                    "ascii"
                )
                + z_alpha
                + b"\nendstream"
            )
            objs[img_id] = (
                f"<< /Type /XObject /Subtype /Image /Width {iw} /Height {ih} "
                f"/ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask {smask_id} 0 R "
                f"/Filter /FlateDecode /Length {len(z_rgb)} >>\nstream\n".encode(
                    "ascii"
                )
                + z_rgb
                + b"\nendstream"
            )
            name = str(img["name"])
            if not name.startswith("/"):
                name = "/" + name
            xobj_entries.append(f"{name} {img_id} 0 R")

        xobj_res = (
            f" /XObject << {' '.join(xobj_entries)} >>" if xobj_entries else ""
        )
        objs[3] = (
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {width:.2f} {height:.2f}] "
            f"/Resources << /Font << {reg_key} 4 0 R {bold_key} 5 0 R >>{xobj_res} >> "
            f"/Contents 6 0 R >>"
        ).encode("ascii")
        pdf_bytes = cls._packMinimalPdf(objs)
        return PdfReader(BytesIO(pdf_bytes)).pages[0]

    @staticmethod
    def _packMinimalPdf(objs: dict[int, bytes]) -> bytes:
        """Assemble a minimal xref-indexed PDF 1.4 byte buffer from objects."""
        buf = bytearray(b"%PDF-1.4\n")
        offsets: dict[int, int] = {}
        max_id = max(objs.keys())
        for oid in range(1, max_id + 1):
            offsets[oid] = len(buf)
            buf.extend(f"{oid} 0 obj\n".encode("ascii"))
            buf.extend(objs[oid])
            buf.extend(b"\nendobj\n")
        xref_pos = len(buf)
        buf.extend(
            f"xref\n0 {max_id + 1}\n0000000000 65535 f \n".encode("ascii")
        )
        for oid in range(1, max_id + 1):
            buf.extend(f"{offsets[oid]:010d} 00000 n \n".encode("ascii"))
        buf.extend(
            f"trailer\n<< /Size {max_id + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n".encode("ascii")
        )
        return bytes(buf)

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    build_stream_page = buildStreamPage
    _pack_minimal_pdf = _packMinimalPdf
