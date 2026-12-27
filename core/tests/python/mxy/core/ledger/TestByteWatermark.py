"""Unit tests for mxy.core.ledger.ByteWatermark."""

import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import ledger  # ByteWatermark  # noqa: E402


class TestByteWatermark(unittest.TestCase):
    """Verify atomic offset watermarks, rotation detection, and line tailing."""

    def test_readNewLines_incremental(self) -> None:
        """Verify incremental UTF-8 tailing preserves partial lines until LF."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            log_file = root / "app.log"
            wm = ledger.ByteWatermark(root / "state" / "wm.json")

            log_file.write_bytes("alpha\nbeta\npart".encode("utf-8"))
            r1 = wm.readNewLines(log_file, key="app")
            self.assertEqual(r1["lines"], ["alpha", "beta"])
            self.assertFalse(r1["rotated"])
            self.assertEqual(r1["start_offset"], 0)
            self.assertEqual(r1["end_offset"], len(b"alpha\nbeta\n"))

            r2 = wm.readNewLines(log_file, key="app")
            self.assertEqual(r2["lines"], [])
            self.assertEqual(r2["bytes_read"], 0)

            with open(log_file, "ab") as handle:
                handle.write("ial\ngamma\n".encode("utf-8"))
            r3 = wm.readNewLines(log_file, key="app")
            self.assertEqual(r3["lines"], ["partial", "gamma"])
            self.assertFalse(r3["rotated"])
            self.assertIn("ByteWatermark", dir(ledger))

    def test_readNewLines_truncated(self) -> None:
        """Verify truncation resets watermark to offset 0 with rotated=True."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            log_file = root / "trunc.log"
            wm = ledger.ByteWatermark(root / "wm.json")

            log_file.write_bytes(b"line-one-long\nline-two-long\n")
            first = wm.readNewLines(log_file, key="trunc")
            self.assertEqual(len(first["lines"]), 2)

            log_file.write_bytes(b"fresh\n")
            second = wm.readNewLines(log_file, key="trunc")
            self.assertTrue(second["rotated"])
            self.assertEqual(second["start_offset"], 0)
            self.assertEqual(second["lines"], ["fresh"])

    def test_readNewLines_overwritten(self) -> None:
        """Verify in-place overwrite of larger file triggers head-hash reset."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            log_file = root / "over.log"
            wm = ledger.ByteWatermark(root / "wm.json", head_bytes=32)

            log_file.write_bytes(b"original-header-line\n")
            wm.readNewLines(log_file, key="over")

            log_file.write_bytes(
                b"replaced-header-line-much-longer\nsecond-line\n"
            )
            res = wm.readNewLines(log_file, key="over")
            self.assertTrue(res["rotated"])
            self.assertEqual(
                res["lines"],
                ["replaced-header-line-much-longer", "second-line"],
            )

    def test_isRotated_inode(self) -> None:
        """Verify isRotated detects inode changes even when size grows."""
        with tempfile.TemporaryDirectory() as td:
            wm = ledger.ByteWatermark(Path(td).resolve() / "wm.json")
            old_entry = {
                "offset": 10,
                "size": 10,
                "inode": 1001,
                "device": 1,
                "head_len": 10,
                "head_sha256": "abc",
            }
            new_fp = {
                "size": 25,
                "inode": 2002,
                "device": 1,
                "head_len": 10,
                "head_sha256": "abc",
            }
            self.assertTrue(wm.isRotated(old_entry, new_fp))

    def test_commitOffset_and_reset(self) -> None:
        """Verify commitOffset, loadAll, getEntry, and reset persistence."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            wm = ledger.ByteWatermark(root / "wm.json")
            rec = wm.commitOffset("stream-a", 128)
            self.assertEqual(rec["offset"], 128)
            self.assertEqual(wm.getEntry("stream-a")["offset"], 128)
            self.assertIn("stream-a", wm.loadAll())
            self.assertTrue(wm.reset("stream-a"))
            self.assertFalse(wm.reset("stream-a"))
            self.assertIsNone(wm.getEntry("stream-a"))
            with self.assertRaises(ValueError):
                wm.commitOffset("", 0)


if __name__ == "__main__":
    unittest.main()
