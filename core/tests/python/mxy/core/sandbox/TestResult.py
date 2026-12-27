"""Unit tests for mxy.core.sandbox.Result."""

import sys
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import sandbox  # Result  # noqa: E402


class TestResult(unittest.TestCase):
    """Verify Result status predicates, stream helpers, and dict codecs."""

    def test_ok(self) -> None:
        """Verify ok is True only when exit_code is 0 and timed_out is False."""
        good = sandbox.Result(
            exit_code=0, stdout="hi", backend_name="macos-seatbelt"
        )
        self.assertTrue(good.ok)
        self.assertEqual(good.elapsed_ms, 0)

        bad_exit = sandbox.Result(exit_code=2, stderr="err")
        self.assertFalse(bad_exit.ok)

        timed = sandbox.Result(exit_code=0, timed_out=True, elapsed_ms=-5)
        self.assertFalse(timed.ok)
        self.assertEqual(timed.elapsed_ms, 0)

    def test_combinedOutput(self) -> None:
        """Verify combinedOutput joins non-empty stdout and stderr cleanly."""
        both = sandbox.Result(exit_code=1, stdout="out", stderr="err")
        self.assertEqual(both.combinedOutput(), "out\nerr")

        only_out = sandbox.Result(exit_code=0, stdout="only")
        self.assertEqual(only_out.combinedOutput(), "only")

        empty = sandbox.Result(exit_code=0)
        self.assertEqual(empty.combinedOutput(), "")

    def test_toDict(self) -> None:
        """Verify toDict includes all normalized fields and ok predicate."""
        res = sandbox.Result(
            exit_code=0,
            stdout="ok\n",
            stderr="",
            elapsed_ms=42.7,
            timed_out=False,
            backend_name="linux-bwrap",
        )
        self.assertEqual(
            res.toDict(),
            {
                "exit_code": 0,
                "stdout": "ok\n",
                "stderr": "",
                "elapsed_ms": 43,
                "timed_out": False,
                "backend_name": "linux-bwrap",
                "ok": True,
            },
        )

    def test_fromDict(self) -> None:
        """Verify fromDict reconstructs an equal Result instance."""
        orig = sandbox.Result(
            exit_code=124,
            stdout="partial",
            stderr="timeout",
            elapsed_ms=1500,
            timed_out=True,
            backend_name="windows-taskkill",
        )
        restored = sandbox.Result.fromDict(orig.toDict())
        self.assertEqual(restored, orig)
        self.assertIn("windows-taskkill", repr(restored))


if __name__ == "__main__":
    unittest.main()
