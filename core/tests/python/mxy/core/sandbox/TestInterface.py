"""Unit tests for mxy.core.sandbox.Interface."""

import sys
import types
import unittest
from pathlib import Path
from unittest import mock

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import sandbox  # Interface, MacOs  # noqa: E402


class TestInterface(unittest.TestCase):
    """Verify abstract sandbox contract and OS factory dispatch."""

    def test_execute_abstract(self) -> None:
        """Verify Interface cannot be instantiated directly."""
        with self.assertRaises(TypeError):
            sandbox.Interface()  # type: ignore[abstract]

    def test_forCurrentOs_macos(self) -> None:
        """Verify forCurrentOs selects MacOs backend for darwin hosts."""
        runner = sandbox.Interface.forCurrentOs(
            platform_name="darwin",
            which_fn=lambda _: "/usr/bin/sandbox-exec",
        )
        self.assertIsInstance(runner, sandbox.Interface)
        self.assertIsInstance(runner, sandbox.MacOs)
        self.assertTrue(runner.isSupported())

    def test_forCurrentOs_linux(self) -> None:
        """Verify forCurrentOs lazily dispatches linux to sandbox.Linux."""
        fake_mod = types.ModuleType("mxy.core.sandbox.Linux")

        class FakeLinux(sandbox.Interface):
            """Stub Linux backend for factory dispatch testing."""

            def __init__(self, **kwargs):
                """Store forwarded constructor keyword arguments."""
                self.kwargs = kwargs

            def execute(self, argv, policy=None):
                """Return stub linux-bwrap execution Result."""
                return sandbox.Result(exit_code=0, backend_name="linux-bwrap")

            def killTree(self, proc):
                """Return True for stub killTree invocation."""
                return True

            def isSupported(self):
                """Return True for stub isSupported invocation."""
                return True

        fake_mod.Linux = FakeLinux  # type: ignore[attr-defined]
        with mock.patch(
            "importlib.import_module", return_value=fake_mod
        ) as patched:
            runner = sandbox.Interface.forCurrentOs(
                platform_name="linux", timeout_hint=5
            )
        patched.assert_called_once_with("mxy.core.sandbox.Linux")
        self.assertIsInstance(runner, FakeLinux)
        self.assertEqual(runner.kwargs, {"timeout_hint": 5})

    def test_forCurrentOs_windows(self) -> None:
        """Verify forCurrentOs lazily dispatches win32 to sandbox.Windows."""
        fake_mod = types.ModuleType("mxy.core.sandbox.Windows")

        class FakeWindows(sandbox.Interface):
            """Stub Windows backend for factory dispatch testing."""

            def execute(self, argv, policy=None):
                """Return stub windows-job execution Result."""
                return sandbox.Result(exit_code=0, backend_name="windows-job")

            def killTree(self, proc):
                """Return True for stub killTree invocation."""
                return True

            def isSupported(self):
                """Return True for stub isSupported invocation."""
                return True

        fake_mod.Windows = FakeWindows  # type: ignore[attr-defined]
        with mock.patch(
            "importlib.import_module", return_value=fake_mod
        ) as patched:
            runner = sandbox.Interface.forCurrentOs(platform_name="win32")
        patched.assert_called_once_with("mxy.core.sandbox.Windows")
        self.assertIsInstance(runner, FakeWindows)

    def test_forCurrentOs_unknown(self) -> None:
        """Verify forCurrentOs raises NotImplementedError on unknown OS."""
        with self.assertRaises(NotImplementedError):
            sandbox.Interface.forCurrentOs(platform_name="plan9")


if __name__ == "__main__":
    unittest.main()
