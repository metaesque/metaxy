"""Unit tests for mxy.core.ledger.CasBlobStore."""

import os
import stat
import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import ledger  # CasBlobStore  # noqa: E402


class TestCasBlobStore(unittest.TestCase):
    """Verify symlink-free CAS storage, digest checks, and text/file helpers."""

    def test_putBytes(self) -> None:
        """Verify putBytes deduplicates, shards by sha[:2], and sets 0444."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            store = ledger.CasBlobStore(root / "cas")
            payload = b"hello-cas-world"

            first = store.putBytes(payload, ext=".bin")
            self.assertTrue(first["created"])
            self.assertEqual(first["size_bytes"], len(payload))
            self.assertEqual(first["ext"], ".bin")
            self.assertFalse(first["path"].is_symlink())
            self.assertEqual(first["path"].parent.name, first["sha256"][:2])
            if os.name != "nt":
                self.assertEqual(
                    stat.S_IMODE(first["path"].stat().st_mode), 0o444
                )

            second = store.putBytes(payload, ext="bin")
            self.assertFalse(second["created"])
            self.assertEqual(second["path"], first["path"])
            self.assertTrue(store.exists(first["sha256"], ext=".bin"))
            self.assertIn("CasBlobStore", dir(ledger))

    def test_putText(self) -> None:
        """Verify putText normalizes CRLF to LF and round-trips via getText."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            store = ledger.CasBlobStore(root / "cas")
            res1 = store.putText("caf\u00e9\r\nline2\r\n", ext=".md")
            res2 = store.putText("caf\u00e9\nline2\n", ext=".md")
            self.assertEqual(res1["sha256"], res2["sha256"])
            self.assertFalse(res2["created"])
            self.assertEqual(
                store.getText(res1["sha256"], ext=".md", verify_digest=True),
                "caf\u00e9\nline2\n",
            )

    def test_putFile(self) -> None:
        """Verify putFile hashes and copies source files without symlinks."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            src = root / "sample.JSON"
            src.write_bytes(b'{"k": 1}\n')

            store = ledger.CasBlobStore(root / "cas")
            res = store.putFile(src)
            self.assertTrue(res["created"])
            self.assertEqual(res["ext"], ".json")
            self.assertFalse(src.is_symlink())
            self.assertFalse(res["path"].is_symlink())
            self.assertEqual(
                store.getBytes(res["sha256"], ext=".json"), b'{"k": 1}\n'
            )

            with self.assertRaises(FileNotFoundError):
                store.putFile(root / "missing.json")

    def test_verify(self) -> None:
        """Verify verify() and getBytes(verify_digest=True) catch tampering."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            store = ledger.CasBlobStore(root / "cas", read_only=False)
            res = store.putBytes(b"immutable-data", ext=".dat")
            sha = res["sha256"]
            self.assertTrue(store.verify(sha, ext=".dat"))
            self.assertFalse(store.verify("0" * 64, ext=".dat"))

            res["path"].write_bytes(b"corrupted-data")
            self.assertFalse(store.verify(sha, ext=".dat"))
            with self.assertRaises(ValueError):
                store.getBytes(sha, ext=".dat", verify_digest=True)

    def test_normalizeExt_invalid(self) -> None:
        """Verify invalid extensions and malformed SHA-256 digests fail."""
        with tempfile.TemporaryDirectory() as td:
            store = ledger.CasBlobStore(Path(td).resolve() / "cas")
            with self.assertRaises(ValueError):
                store.normalizeExt("../bad")
            with self.assertRaises(ValueError):
                store.blobPath("not-a-sha")


if __name__ == "__main__":
    unittest.main()
