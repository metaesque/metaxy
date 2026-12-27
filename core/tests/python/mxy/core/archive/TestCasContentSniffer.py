"""Unit tests for mxy.core.archive.CasContentSniffer."""

import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import archive  # noqa: E402


class TestCasContentSniffer(unittest.TestCase):
    """Verify streaming digests, Takeout token stripping, and magic sniffing."""

    def test_computeBytesDigests_and_fileDigests(self) -> None:
        """Verify buffer and streaming file SHA-256/MD5 digests match."""
        sniffer = archive.CasContentSniffer
        payload = b"metaclaw-cas-payload-" * 300
        sha_b, md5_b, sz_b = sniffer.computeBytesDigests(payload)
        self.assertEqual(sz_b, len(payload))
        self.assertEqual(len(sha_b), 64)
        self.assertEqual(len(md5_b), 32)

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            sample = root / "blob.bin"
            sample.write_bytes(payload)
            sha_f, md5_f, sz_f = sniffer.computeFileDigests(
                sample, chunk_size=4096
            )
            self.assertEqual((sha_f, md5_f, sz_f), (sha_b, md5_b, sz_b))
            self.assertEqual(
                sniffer.compute_file_digests(sample), (sha_b, md5_b, sz_b)
            )

    def test_extractCleanFilenameExt_and_tokens(self) -> None:
        """Strip Takeout 16-hex suffixes and normalize .jpeg/.htm extensions."""
        sniffer = archive.CasContentSniffer
        self.assertEqual(
            sniffer.extractCleanFilenameExt("photo-28da59d02442b49f.JPEG"),
            ".jpg",
        )
        self.assertEqual(
            sniffer.extractCleanFilenameExt("photo.JPEG"),
            ".jpg",
        )
        self.assertEqual(
            sniffer.extractCleanFilenameExt("page-28da59d02442b49f.HTM"),
            ".html",
        )
        self.assertEqual(
            sniffer.extract_clean_filename_ext("page.HTM"), ".html"
        )
        self.assertEqual(sniffer.extractCleanFilenameExt(".gitignore"), "")
        self.assertEqual(
            sniffer.stripTakeoutToken("Makefile-16b9d2d12c742e00_2"),
            ("Makefile", "16b9d2d12c742e00"),
        )
        self.assertEqual(
            sniffer.strip_takeout_token("spec-88618656ccfdfe24.dot"),
            ("spec.dot", "88618656ccfdfe24"),
        )
        self.assertEqual(
            sniffer.stripTakeoutToken("plain.txt"), ("plain.txt", "")
        )

    def test_sniffCanonicalExtension(self) -> None:
        """Verify Graphviz .dot vs OLE2 .doc, media magic, and UTF-8 headers."""
        sniffer = archive.CasContentSniffer
        dot_bytes = b'digraph HCIP {\n  HoldCo -> InfraCo;\n}\n'
        self.assertEqual(
            sniffer.sniffCanonicalExtension(
                dot_bytes,
                fallback_name="hcip_corp_v10-88618656ccfdfe24.doc",
            ),
            ".dot",
        )
        self.assertEqual(
            sniffer.sniffCanonicalExtension(
                sniffer.OLE2_MAGIC + b"\x00" * 32,
                fallback_name="legacy-88618656ccfdfe24.doc",
            ),
            ".doc",
        )
        self.assertEqual(
            sniffer.sniffCanonicalExtension(
                b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
            ),
            ".png",
        )
        self.assertEqual(
            sniffer.sniffCanonicalExtension(b"%PDF-1.7\n"), ".pdf"
        )
        self.assertEqual(
            sniffer.sniffCanonicalExtension(
                b"PK\x03\x04\x14\x00", preferred_name="quote.docx"
            ),
            ".docx",
        )
        self.assertEqual(
            sniffer.sniffCanonicalExtension(b"#!/usr/bin/env python3\nprint(1)\n"),
            ".py",
        )
        self.assertEqual(
            sniffer.sniff_canonical_extension(b"\x00\xff\xfe\xfd"), ".bin"
        )


if __name__ == "__main__":
    unittest.main()
