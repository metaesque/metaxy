"""Unit tests for mxy.core.platform.PathNormalizer."""

import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import platform  # PathNormalizer  # noqa: E402


class TestPathNormalizer(unittest.TestCase):
    """Verify POSIX slash, Windows drive, UNC, tilde, and containment logic."""

    def test_toPosix(self) -> None:
        """Verify POSIX, Windows drive, UNC, and dot-segment normalization."""
        pn = platform.PathNormalizer
        self.assertEqual(pn.toPosix("c:\\Users\\Alice\\..\\Bob\\file.txt"), "C:/Users/Bob/file.txt")
        self.assertEqual(pn.toPosix("\\\\srv01\\share\\a\\b\\"), "//srv01/share/a/b")
        self.assertEqual(pn.toPosix("/var//tmp/./demo/"), "/var/tmp/demo")
        self.assertEqual(pn.toPosix("a/b/../c"), "a/c")
        self.assertEqual(pn.toPosix(""), "")
        with self.assertRaises(ValueError):
            pn.toPosix("bad\x00path")

    def test_isAbsoluteCrossOs(self) -> None:
        """Verify absolute path detection across POSIX, drive, and UNC."""
        pn = platform.PathNormalizer
        self.assertTrue(pn.isWindowsDrive("D:\\data"))
        self.assertTrue(pn.isUncPath("\\\\files\\public"))
        self.assertTrue(pn.isAbsoluteCrossOs("/etc/hosts"))
        self.assertTrue(pn.isAbsoluteCrossOs("C:/Windows"))
        self.assertTrue(pn.isAbsoluteCrossOs("//server/share/x"))
        self.assertFalse(pn.isAbsoluteCrossOs("relative/file.py"))

    def test_expandHome(self) -> None:
        """Verify tilde expansion against explicit cross-OS home directories."""
        pn = platform.PathNormalizer
        self.assertEqual(
            pn.expandHome("~/.config/wmc", home_dir="/home/alice"),
            "/home/alice/.config/wmc",
        )
        self.assertEqual(
            pn.expandHome("~\\AppData\\Local", home_dir="C:\\Users\\Alice"),
            "C:/Users/Alice/AppData/Local",
        )
        self.assertEqual(
            pn.expandHome("~", home_dir="/Users/operator"),
            "/Users/operator",
        )

    def test_normalizeForOs(self) -> None:
        """Verify OS-targeted separator formatting for Windows vs POSIX."""
        pn = platform.PathNormalizer
        self.assertEqual(
            pn.normalizeForOs(
                "~/work/repo", os_family="win32", home_dir="C:/Users/operator"
            ),
            "C:\\Users\\operator\\work\\repo",
        )
        self.assertEqual(
            pn.normalizeForOs(
                "C:\\Users\\operator\\work", os_family="linux"
            ),
            "C:/Users/operator/work",
        )

    def test_toRelativePosix(self) -> None:
        """Verify relative POSIX extraction and Windows case-insensitivity."""
        pn = platform.PathNormalizer
        self.assertEqual(
            pn.toRelativePosix("/srv/root/sub/a.py", "/srv/root"),
            "sub/a.py",
        )
        self.assertEqual(
            pn.toRelativePosix("/srv/root", "/srv/root"),
            ".",
        )
        self.assertIsNone(
            pn.toRelativePosix("/srv/root2/a.py", "/srv/root")
        )
        self.assertEqual(
            pn.toRelativePosix(
                "c:\\Projects\\WMC\\Common\\a.py", "C:/projects/wmc"
            ),
            "Common/a.py",
        )
        self.assertTrue(
            pn.isWithinRoot("c:\\Projects\\WMC\\a.py", "C:/projects/wmc")
        )
        self.assertFalse(pn.isWithinRoot("/etc/passwd", "/srv/root"))

    def test_resolveContained(self) -> None:
        """Verify resolveContained permits nested paths and blocks escapes."""
        pn = platform.PathNormalizer
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            sub = root / "nested" / "item.json"
            sub.parent.mkdir(parents=True)
            sub.write_text("{}\n", encoding="utf-8")

            resolved = pn.resolveContained(root, "nested\\item.json")
            self.assertEqual(resolved, sub)
            self.assertIsNone(pn.resolveContained(root, "../escape.txt"))
            self.assertIsNone(pn.resolveContained(root, "/etc/passwd"))
            self.assertIsNone(pn.resolveContained(root, "C:\\Windows\\win.ini"))
            self.assertIsNone(pn.resolveContained(root, ""))


if __name__ == "__main__":
    unittest.main()
