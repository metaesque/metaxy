"""Unit tests for mxy.core.workspace.AtomicFileWriter."""

import importlib
import json
import os
import stat
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # noqa: E402


class TestAtomicFileWriter(unittest.TestCase):
    """Verifies atomic UTF-8/LF text/JSON writes, backups, and OS guards."""

    def test_writeTextAtomic(self) -> None:
        """Verify atomic text writes, executable shebang, backups, and modes."""
        writer = workspace.AtomicFileWriter
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            script = root / "bin" / "tool.py"

            wrote1 = writer.writeTextAtomic(
                script, "#!/usr/bin/env python3\nprint(1)\n"
            )
            self.assertTrue(wrote1)
            if os.name != "nt":
                self.assertTrue(
                    stat.S_IMODE(script.stat().st_mode) & stat.S_IXUSR
                )

            wrote_same = writer.writeTextAtomic(
                script,
                "#!/usr/bin/env python3\nprint(1)\n",
                create_backup=True,
            )
            self.assertFalse(wrote_same)
            self.assertFalse(Path(str(script) + ".bak").exists())

            wrote2 = writer.writeTextAtomic(
                script,
                "#!/usr/bin/env python3\nprint(2)\n",
                create_backup=True,
            )
            self.assertTrue(wrote2)
            self.assertTrue(Path(str(script) + ".bak").is_file())
            if os.name != "nt":
                os.chmod(script, 0o750)

            wrote3 = writer.write_text_atomic(
                script, "#!/usr/bin/env python3\nprint(3)\n"
            )
            self.assertTrue(wrote3)
            if os.name != "nt":
                self.assertEqual(stat.S_IMODE(script.stat().st_mode), 0o750)

    def test_writeTextAtomic_lfBytes(self) -> None:
        """Verify explicit UTF-8 LF writes fix CRLF on disk and skip nt chmod."""
        writer = workspace.AtomicFileWriter
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            target = root / "note.txt"
            target.write_bytes("caf\u00e9\r\nline2\r\n".encode("utf-8"))

            changed = writer.writeTextAtomic(
                target, "caf\u00e9\r\nline2\r\n", normalize_newlines=True
            )
            self.assertTrue(changed)
            raw = target.read_bytes()
            self.assertEqual(raw, "caf\u00e9\nline2\n".encode("utf-8"))
            self.assertNotIn(b"\r", raw)

            win_target = root / "win.sh"
            with mock.patch.object(os, "name", "nt"), mock.patch.object(
                os, "chmod"
            ) as mock_chmod:
                writer._applyPosixMode(
                    win_target, old_mode=0o644, is_script=True
                )
            mock_chmod.assert_not_called()

    def test_writeJsonAtomic(self) -> None:
        """Verify canonical UTF-8/LF JSON writes and legacy top-level aliases."""
        writer = workspace.AtomicFileWriter
        top_pkg = importlib.import_module("mxy.core")
        legacy_mod = importlib.import_module("mxy.core.AtomicFileWriter")
        self.assertIs(writer, top_pkg.AtomicFileWriter)
        self.assertIs(writer, legacy_mod.AtomicFileWriter)

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            cfg = root / "data" / "cfg.json"
            self.assertTrue(
                writer.writeJsonAtomic(cfg, {"b": 2, "a": 1}, sort_keys=True)
            )
            raw_bytes = cfg.read_bytes()
            self.assertNotIn(b"\r", raw_bytes)
            self.assertTrue(raw_bytes.endswith(b"\n"))
            self.assertEqual(
                json.loads(raw_bytes.decode("utf-8")), {"a": 1, "b": 2}
            )
            self.assertFalse(
                writer.write_json_atomic(cfg, {"a": 1, "b": 2}, sort_keys=True)
            )


if __name__ == "__main__":
    unittest.main()
