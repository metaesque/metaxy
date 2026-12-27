"""Unit tests for mxy.core.platform.AtomicUtf8Io."""

import json
import os
import stat
import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import platform  # AtomicUtf8Io  # noqa: E402


class TestAtomicUtf8Io(unittest.TestCase):
    """Verify UTF-8 LF normalization, atomic writes, JSON, and line appends."""

    def test_normalizeLf(self) -> None:
        """Verify CRLF and lone CR normalize deterministically to LF."""
        io_cls = platform.AtomicUtf8Io
        self.assertEqual(io_cls.normalizeLf("a\r\nb\rc\n"), "a\nb\nc\n")
        self.assertIn("AtomicUtf8Io", dir(platform))

    def test_writeTextAtomic(self) -> None:
        """Verify UTF-8 LF write converts CRLF on disk and returns no-op."""
        io_cls = platform.AtomicUtf8Io
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            path = root / "sub" / "note.txt"
            path.parent.mkdir(parents=True)
            path.write_bytes("caf\u00e9\r\nline2\r\n".encode("utf-8"))

            changed = io_cls.writeTextAtomic(path, "caf\u00e9\r\nline2\r\n")
            self.assertTrue(changed)
            raw_bytes = path.read_bytes()
            self.assertEqual(raw_bytes, "caf\u00e9\nline2\n".encode("utf-8"))
            self.assertNotIn(b"\r", raw_bytes)
            self.assertEqual(io_cls.readText(path), "caf\u00e9\nline2\n")

            same = io_cls.writeTextAtomic(path, "caf\u00e9\nline2\n")
            self.assertFalse(same)

    def test_writeTextAtomic_backup(self) -> None:
        """Verify create_backup saves prior copy and preserves shebang mode."""
        io_cls = platform.AtomicUtf8Io
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            script = root / "run.sh"
            self.assertTrue(
                io_cls.writeTextAtomic(script, "#!/usr/bin/env bash\necho 1\n")
            )
            if os.name != "nt":
                self.assertTrue(
                    stat.S_IMODE(script.stat().st_mode) & stat.S_IXUSR
                )
            self.assertTrue(
                io_cls.writeTextAtomic(
                    script,
                    "#!/usr/bin/env bash\necho 2\n",
                    create_backup=True,
                )
            )
            bak = Path(str(script) + ".bak")
            self.assertTrue(bak.is_file())
            self.assertEqual(io_cls.readText(bak), "#!/usr/bin/env bash\necho 1\n")

    def test_writeBytesAtomic(self) -> None:
        """Verify writeBytesAtomic persists raw bytes and detects no-ops."""
        io_cls = platform.AtomicUtf8Io
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            blob = root / "bin" / "data.bin"
            payload = b"\x00\x01\xffraw"
            self.assertTrue(io_cls.writeBytesAtomic(blob, payload))
            self.assertEqual(blob.read_bytes(), payload)
            self.assertFalse(io_cls.writeBytesAtomic(blob, payload))

    def test_readJson(self) -> None:
        """Verify readJson parses UTF-8 JSON and handles missing_ok fallback."""
        io_cls = platform.AtomicUtf8Io
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            missing = root / "absent.json"
            with self.assertRaises(FileNotFoundError):
                io_cls.readJson(missing)
            self.assertEqual(
                io_cls.readJson(missing, default={"k": 1}, missing_ok=True),
                {"k": 1},
            )

    def test_writeJsonAtomic(self) -> None:
        """Verify writeJsonAtomic writes sorted UTF-8 JSON ending in LF."""
        io_cls = platform.AtomicUtf8Io
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            cfg = root / "cfg.json"
            self.assertTrue(
                io_cls.writeJsonAtomic(
                    cfg, {"z": "caf\u00e9", "a": 1}, sort_keys=True
                )
            )
            raw_bytes = cfg.read_bytes()
            self.assertNotIn(b"\r", raw_bytes)
            self.assertTrue(raw_bytes.endswith(b"\n"))
            self.assertEqual(
                json.loads(raw_bytes.decode("utf-8")),
                {"a": 1, "z": "caf\u00e9"},
            )
            self.assertEqual(io_cls.readJson(cfg), {"a": 1, "z": "caf\u00e9"})
            self.assertFalse(
                io_cls.writeJsonAtomic(
                    cfg, {"a": 1, "z": "caf\u00e9"}, sort_keys=True
                )
            )

    def test_appendLine(self) -> None:
        """Verify appendLine appends normalized LF UTF-8 lines cleanly."""
        io_cls = platform.AtomicUtf8Io
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            log_file = root / "events.jsonl"
            io_cls.appendLine(log_file, '{"id":1}\r\n')
            io_cls.appendLine(log_file, '{"id":2}')
            raw = log_file.read_bytes()
            self.assertEqual(raw, b'{"id":1}\n{"id":2}\n')


if __name__ == "__main__":
    unittest.main()
