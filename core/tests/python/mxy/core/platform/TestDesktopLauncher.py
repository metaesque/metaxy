"""Unit tests for mxy.core.platform.DesktopLauncher."""

import sys
import types
import unittest
from pathlib import Path
from typing import Any, List, Tuple

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import platform  # DesktopLauncher, OsAdapter  # noqa: E402


class TestDesktopLauncher(unittest.TestCase):
    """Verify cross-OS clipboard, opener, and editor helpers with mocks."""

    def test_copyToClipboard_macos(self) -> None:
        """Verify macOS clipboard copy invokes pbcopy with UTF-8 input."""
        calls: List[Tuple[List[str], Any]] = []

        def _fake_run(argv: List[str], **kwargs: Any) -> Any:
            calls.append((argv, kwargs.get("input")))
            return types.SimpleNamespace(returncode=0, stdout="", stderr="")

        adapter = platform.OsAdapter(
            platform_name="darwin",
            which_fn=lambda n: "/usr/bin/pbcopy" if n == "pbcopy" else None,
        )
        launcher = platform.DesktopLauncher(os_adapter=adapter, run_fn=_fake_run)
        res = launcher.copyToClipboard("hello")
        self.assertTrue(res["ok"])
        self.assertEqual(res["tool"], "pbcopy")
        self.assertEqual(calls, [(["/usr/bin/pbcopy"], "hello")])

    def test_copyToClipboard_linux(self) -> None:
        """Verify Linux clipboard copy falls back from wl-copy to xclip."""
        calls: List[List[str]] = []

        def _fake_run(argv: List[str], **_kwargs: Any) -> Any:
            calls.append(argv)
            return types.SimpleNamespace(returncode=0, stdout="", stderr="")

        adapter = platform.OsAdapter(
            platform_name="linux",
            which_fn=lambda n: "/usr/bin/xclip" if n == "xclip" else None,
        )
        launcher = platform.DesktopLauncher(os_adapter=adapter, run_fn=_fake_run)
        res = launcher.copyToClipboard("copied")
        self.assertTrue(res["ok"])
        self.assertEqual(res["tool"], "xclip")
        self.assertEqual(calls, [["/usr/bin/xclip", "-selection", "clipboard"]])

    def test_copyToClipboard_windows(self) -> None:
        """Verify Windows clipboard copy uses clip when available."""
        calls: List[List[str]] = []

        def _fake_run(argv: List[str], **_kwargs: Any) -> Any:
            calls.append(argv)
            return types.SimpleNamespace(returncode=0, stdout="", stderr="")

        adapter = platform.OsAdapter(
            platform_name="win32",
            which_fn=lambda n: "C:\\Windows\\System32\\clip.exe"
            if n == "clip"
            else None,
        )
        launcher = platform.DesktopLauncher(os_adapter=adapter, run_fn=_fake_run)
        res = launcher.copyToClipboard("win-text")
        self.assertTrue(res["ok"])
        self.assertEqual(res["tool"], "clip")
        self.assertEqual(calls, [["C:\\Windows\\System32\\clip.exe"]])

    def test_copyToClipboard_missing(self) -> None:
        """Verify missing clipboard tools return ok=False without crashing."""
        adapter = platform.OsAdapter(
            platform_name="linux", which_fn=lambda _: None
        )
        launcher = platform.DesktopLauncher(os_adapter=adapter)
        res = launcher.copyToClipboard("nope")
        self.assertFalse(res["ok"])
        self.assertIsNone(res["tool"])
        self.assertTrue(bool(res["error"]))

    def test_readClipboard(self) -> None:
        """Verify readClipboard reads powershell output and handles absence."""
        win_adapter = platform.OsAdapter(
            platform_name="win32",
            which_fn=lambda n: "powershell.exe" if n == "powershell" else None,
        )
        launcher = platform.DesktopLauncher(
            os_adapter=win_adapter,
            run_fn=lambda argv, **kw: types.SimpleNamespace(
                returncode=0, stdout="clip-val", stderr=""
            ),
        )
        res = launcher.readClipboard()
        self.assertTrue(res["ok"])
        self.assertEqual(res["text"], "clip-val")
        self.assertEqual(res["tool"], "powershell")

        empty = platform.DesktopLauncher(
            os_adapter=platform.OsAdapter(
                platform_name="linux", which_fn=lambda _: None
            )
        )
        self.assertFalse(empty.readClipboard()["ok"])

    def test_openUrl(self) -> None:
        """Verify openUrl runs xdg-open on Linux and rejects unsafe schemes."""
        seen: List[List[str]] = []
        adapter = platform.OsAdapter(
            platform_name="linux",
            which_fn=lambda n: "/usr/bin/xdg-open" if n == "xdg-open" else None,
        )
        launcher = platform.DesktopLauncher(
            os_adapter=adapter,
            run_fn=lambda argv, **kw: (
                seen.append(argv)
                or types.SimpleNamespace(returncode=0, stdout="", stderr="")
            ),
        )
        ok_res = launcher.openUrl("https://example.org/docs")
        self.assertTrue(ok_res["ok"])
        self.assertEqual(seen, [["/usr/bin/xdg-open", "https://example.org/docs"]])

        bad_res = launcher.openUrl("javascript:alert(1)")
        self.assertFalse(bad_res["ok"])

    def test_openPath_windows(self) -> None:
        """Verify Windows openPath prefers os.startfile and falls back cleanly."""
        opened: List[str] = []
        adapter = platform.OsAdapter(
            platform_name="win32", which_fn=lambda _: None
        )
        launcher = platform.DesktopLauncher(
            os_adapter=adapter,
            startfile_fn=lambda target: opened.append(target),
        )
        res = launcher.openPath("C:\\Data\\report.pdf")
        self.assertTrue(res["ok"])
        self.assertEqual(res["tool"], "os.startfile")
        self.assertEqual(opened, ["C:\\Data\\report.pdf"])

        no_opener = platform.DesktopLauncher(
            os_adapter=adapter, startfile_fn=None
        )
        self.assertFalse(no_opener.openPath("C:\\Data\\report.pdf")["ok"])

    def test_launchEditor(self) -> None:
        """Verify launchEditor spawns configured editor with args."""
        spawned: List[List[str]] = []
        adapter = platform.OsAdapter(
            platform_name="darwin",
            which_fn=lambda n: "/usr/local/bin/code" if n == "code" else None,
        )
        launcher = platform.DesktopLauncher(
            os_adapter=adapter,
            popen_fn=lambda argv: (
                spawned.append(argv) or types.SimpleNamespace(pid=991)
            ),
            environ={"EDITOR": "code --reuse-window"},
        )
        res = launcher.launchEditor("/tmp/demo.py")
        self.assertTrue(res["ok"])
        self.assertEqual(res["pid"], 991)
        self.assertEqual(
            spawned, [["/usr/local/bin/code", "--reuse-window", "/tmp/demo.py"]]
        )

    def test_launchEditor_missing(self) -> None:
        """Verify missing editor binary returns ok=False without raising."""
        adapter = platform.OsAdapter(
            platform_name="linux", which_fn=lambda _: None
        )
        launcher = platform.DesktopLauncher(os_adapter=adapter, environ={})
        res = launcher.launchEditor("/tmp/demo.py")
        self.assertFalse(res["ok"])
        self.assertIsNone(res["tool"])


if __name__ == "__main__":
    unittest.main()
