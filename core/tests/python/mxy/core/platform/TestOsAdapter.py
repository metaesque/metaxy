"""Unit tests for mxy.core.platform.OsAdapter."""

import sys
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import platform  # OsAdapter  # noqa: E402


class TestOsAdapter(unittest.TestCase):
    """Verify cross-OS detection, user dirs, and executable lookup."""

    def test_detectOsFamily(self) -> None:
        """Verify canonical OS family mapping across platform strings."""
        cls = platform.OsAdapter
        self.assertEqual(cls.detectOsFamily("darwin"), cls.OS_MACOS)
        self.assertEqual(cls.detectOsFamily("macos"), cls.OS_MACOS)
        self.assertEqual(cls.detectOsFamily("linux"), cls.OS_LINUX)
        self.assertEqual(cls.detectOsFamily("win32"), cls.OS_WINDOWS)
        self.assertEqual(cls.detectOsFamily("msys"), cls.OS_WINDOWS)
        self.assertEqual(cls.detectOsFamily("plan9"), cls.OS_UNKNOWN)
        self.assertIn("OsAdapter", dir(platform))

    def test_osFamily_predicates(self) -> None:
        """Verify isMacOs, isLinux, and isWindows boolean predicates."""
        mac = platform.OsAdapter(platform_name="darwin")
        self.assertTrue(mac.isMacOs())
        self.assertFalse(mac.isLinux())
        self.assertFalse(mac.isWindows())

        lin = platform.OsAdapter(platform_name="linux")
        self.assertTrue(lin.isLinux())

        win = platform.OsAdapter(platform_name="win32")
        self.assertTrue(win.isWindows())

    def test_userConfigDir_macos(self) -> None:
        """Verify macOS config, cache, and state user directory defaults."""
        mac = platform.OsAdapter(
            platform_name="darwin",
            environ={},
            home_dir="/Users/alice",
        )
        self.assertEqual(
            mac.userConfigDir("wmc"),
            Path("/Users/alice/Library/Application Support/wmc"),
        )
        self.assertEqual(
            mac.userCacheDir("wmc"),
            Path("/Users/alice/Library/Caches/wmc"),
        )
        self.assertEqual(
            mac.userStateDir("wmc"),
            Path("/Users/alice/Library/Application Support/wmc/state"),
        )

    def test_userConfigDir_linux(self) -> None:
        """Verify Linux XDG defaults and XDG_* environment overrides."""
        lin = platform.OsAdapter(
            platform_name="linux",
            environ={},
            home_dir="/home/bob",
        )
        self.assertEqual(lin.userConfigDir("qs"), Path("/home/bob/.config/qs"))
        self.assertEqual(lin.userCacheDir("qs"), Path("/home/bob/.cache/qs"))
        self.assertEqual(
            lin.userStateDir("qs"), Path("/home/bob/.local/state/qs")
        )

        xdg_lin = platform.OsAdapter(
            platform_name="linux",
            environ={
                "XDG_CONFIG_HOME": "/tmp/cfg",
                "XDG_CACHE_HOME": "/tmp/cache",
                "XDG_STATE_HOME": "/tmp/state",
            },
            home_dir="/home/bob",
        )
        self.assertEqual(xdg_lin.userConfigDir("qs"), Path("/tmp/cfg/qs"))
        self.assertEqual(xdg_lin.userCacheDir("qs"), Path("/tmp/cache/qs"))
        self.assertEqual(xdg_lin.userStateDir("qs"), Path("/tmp/state/qs"))

    def test_userConfigDir_windows(self) -> None:
        """Verify Windows APPDATA/LOCALAPPDATA dirs and invalid app_name."""
        win = platform.OsAdapter(
            platform_name="win32",
            environ={
                "USERPROFILE": "C:\\Users\\operator",
                "APPDATA": "C:\\Users\\operator\\AppData\\Roaming",
                "LOCALAPPDATA": "C:\\Users\\operator\\AppData\\Local",
            },
        )
        self.assertEqual(
            win.userConfigDir("metalearn").as_posix(),
            "C:/Users/operator/AppData/Roaming/metalearn",
        )
        self.assertEqual(
            win.userCacheDir("metalearn").as_posix(),
            "C:/Users/operator/AppData/Local/metalearn/Cache",
        )
        self.assertEqual(
            win.userStateDir("metalearn").as_posix(),
            "C:/Users/operator/AppData/Local/metalearn/State",
        )
        with self.assertRaises(ValueError):
            win.userConfigDir("../escape")

    def test_findExecutable(self) -> None:
        """Verify findExecutable returns first match and tolerates missing."""
        adapter = platform.OsAdapter(
            which_fn=lambda name: "/usr/bin/xclip" if name == "xclip" else None
        )
        self.assertEqual(
            adapter.findExecutable(["wl-copy", "xclip", "xsel"]),
            "/usr/bin/xclip",
        )
        self.assertIsNone(adapter.findExecutable(["missing-bin"]))

    def test_pythonwExecutable(self) -> None:
        """Verify Windows pythonw.exe sibling lookup and optional fallback."""
        win_sib = platform.OsAdapter(
            platform_name="win32",
            executable="C:\\Python312\\python.exe",
            which_fn=lambda _: None,
            path_exists_fn=lambda p: p.endswith("pythonw.exe"),
        )
        self.assertEqual(
            win_sib.pythonwExecutable(), "C:\\Python312\\pythonw.exe"
        )

        win_missing = platform.OsAdapter(
            platform_name="win32",
            executable="C:\\Python312\\python.exe",
            which_fn=lambda _: None,
            path_exists_fn=lambda _: False,
        )
        self.assertIsNone(win_missing.pythonwExecutable())
        self.assertEqual(
            win_missing.pythonwExecutable(fallback_python=True),
            "C:\\Python312\\python.exe",
        )

        mac = platform.OsAdapter(
            platform_name="darwin", executable="/usr/local/bin/python3"
        )
        self.assertEqual(mac.pythonwExecutable(), "/usr/local/bin/python3")


if __name__ == "__main__":
    unittest.main()
