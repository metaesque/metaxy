"""Unit tests for mxy.core.pdf.PdfPngSignatureCodec."""

from __future__ import annotations

import struct
import sys
import tempfile
import unittest
import zlib
from pathlib import Path

_COMMON_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(_COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(_COMMON_LIB))

from mxy.core import pdf  # noqa: E402


class TestPdfPngSignatureCodec(unittest.TestCase):
    """Verify PNG decoding, tan-paper matting, trimming, and aspect scaling."""

    @staticmethod
    def _encode_png(
        width: int, height: int, color_type: int, rows: list[bytes]
    ) -> bytes:
        """Build a minimal valid PNG binary for RGB or RGBA test rows."""

        def chunk(tag: bytes, payload: bytes) -> bytes:
            crc = zlib.crc32(tag + payload) & 0xFFFFFFFF
            return (
                struct.pack(">I4s", len(payload), tag)
                + payload
                + struct.pack(">I", crc)
            )

        ihdr = struct.pack(">IIBBBBB", width, height, 8, color_type, 0, 0, 0)
        raw = b"".join(b"\x00" + r for r in rows)
        return (
            b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(raw))
            + chunk(b"IEND", b"")
        )

    def test_decodeSignatureBytes_paper_matte(self) -> None:
        """Matte uneven tan camera-paper background to alpha and auto-trim."""
        codec = pdf.PdfPngSignatureCodec
        w, h = 40, 20
        rows: list[bytes] = []
        for y in range(h):
            row = bytearray()
            for x in range(w):
                if 12 <= x <= 28 and 7 <= y <= 12:
                    row.extend((18, 28, 105))
                else:
                    row.extend((186 + (x % 7), 174 + (y % 5), 156))
            rows.append(bytes(row))

        png_bytes = self._encode_png(w, h, color_type=2, rows=rows)
        out = codec.decodeSignatureBytes(
            png_bytes, auto_transparent_bg=True, auto_trim=True
        )
        tw, th = int(out["width"]), int(out["height"])
        alpha = bytes(out["alpha_bytes"])  # type: ignore[arg-type]
        self.assertLess(tw, w)
        self.assertLess(th, h)
        self.assertEqual(alpha[0], 0)
        self.assertTrue(255 in alpha)

    def test_loadSignatureXobject_and_fitBox(self) -> None:
        """Load precleaned RGBA PNG from TemporaryDirectory and scale box."""
        codec = pdf.PdfPngSignatureCodec
        w, h = 20, 10
        rows: list[bytes] = []
        for y in range(h):
            row = bytearray()
            for x in range(w):
                if 6 <= x <= 14 and 3 <= y <= 6:
                    row.extend((10, 20, 90, 255))
                else:
                    row.extend((0, 0, 0, 0))
            rows.append(bytes(row))
        png_bytes = self._encode_png(w, h, color_type=6, rows=rows)

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            sig_path = root / "sig.png"
            sig_path.write_bytes(png_bytes)
            loaded = codec.loadSignatureXobject(sig_path)
            self.assertLess(int(loaded["width"]), w)
            self.assertEqual(
                codec.load_signature_xobject(sig_path)["width"],
                loaded["width"],
            )

        dw, dh = codec.fitBoxPreservingAspect(340, 100, 170.0, 34.0)
        self.assertAlmostEqual(dw, 115.6, places=1)
        self.assertAlmostEqual(dh, 34.0, places=1)
        self.assertEqual(
            codec.fit_box_preserving_aspect(340, 100, 170.0, 34.0), (dw, dh)
        )


if __name__ == "__main__":
    unittest.main()
