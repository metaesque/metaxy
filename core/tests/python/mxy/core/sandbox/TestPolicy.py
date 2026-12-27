"""Unit tests for mxy.core.sandbox.Policy."""

import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import sandbox  # Policy  # noqa: E402


class TestPolicy(unittest.TestCase):
    """Verify Policy normalization, validation, env scrubbing, and codecs."""

    def test_validate(self) -> None:
        """Verify valid Policy normalizes roots, cwd, and lazy package export."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            ro = root / "ro"
            rw = root / "rw"
            ro.mkdir()
            rw.mkdir()

            pol = sandbox.Policy(
                read_roots=[ro, str(ro)],
                write_roots=[rw],
                allow_network=True,
                timeout_sec=12.5,
                env_allowlist=["PATH", "PATH", "HOME"],
                cwd=rw,
            )
            pol.validate()
            self.assertEqual(pol.read_roots, (ro,))
            self.assertEqual(pol.write_roots, (rw,))
            self.assertEqual(pol.env_allowlist, ("PATH", "HOME"))
            self.assertEqual(pol.cwd, rw)
            self.assertTrue(pol.allow_network)
            self.assertIn("Policy", dir(sandbox))

    def test_validate_invalid(self) -> None:
        """Verify Policy rejects bad timeouts, empty paths, and invalid keys."""
        with self.assertRaises(ValueError):
            sandbox.Policy(timeout_sec=0)
        with self.assertRaises(ValueError):
            sandbox.Policy(timeout_sec=-5.0)
        with self.assertRaises(ValueError):
            sandbox.Policy(timeout_sec=float("inf"))
        with self.assertRaises(ValueError):
            sandbox.Policy(read_roots=[""])
        with self.assertRaises(ValueError):
            sandbox.Policy(env_allowlist=["BAD=KEY"])

    def test_effectiveReadRoots(self) -> None:
        """Verify effectiveReadRoots merges read_roots, write_roots, and cwd."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            ro = root / "ro"
            rw = root / "rw"
            work = root / "work"
            pol = sandbox.Policy(read_roots=[ro], write_roots=[rw], cwd=work)
            self.assertEqual(pol.effectiveReadRoots(), (ro, rw, work))

            dup = sandbox.Policy(read_roots=[ro], write_roots=[ro], cwd=ro)
            self.assertEqual(dup.effectiveReadRoots(), (ro,))

    def test_buildEnv(self) -> None:
        """Verify buildEnv drops non-allowlisted vars and merges extra_env."""
        pol = sandbox.Policy(env_allowlist=["PATH", "LANG"])
        base = {"PATH": "/usr/bin", "SECRET_TOKEN": "nope", "LANG": "C.UTF-8"}
        env = pol.buildEnv(base_env=base, extra_env={"PYTHONUTF8": "1"})
        self.assertEqual(
            env,
            {"PATH": "/usr/bin", "LANG": "C.UTF-8", "PYTHONUTF8": "1"},
        )
        self.assertNotIn("SECRET_TOKEN", env)
        with self.assertRaises(ValueError):
            pol.buildEnv(base_env=base, extra_env={"BAD=KEY": "1"})

    def test_toDict(self) -> None:
        """Verify toDict emits JSON-safe strings and primitive flags."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            pol = sandbox.Policy(
                read_roots=[root],
                allow_network=False,
                timeout_sec=5.0,
                env_allowlist=["PATH"],
                cwd=root,
            )
            data = pol.toDict()
            self.assertEqual(data["read_roots"], [str(root)])
            self.assertEqual(data["write_roots"], [])
            self.assertFalse(data["allow_network"])
            self.assertEqual(data["timeout_sec"], 5.0)
            self.assertEqual(data["env_allowlist"], ["PATH"])
            self.assertEqual(data["cwd"], str(root))

    def test_fromDict(self) -> None:
        """Verify fromDict round-trips a serialized Policy accurately."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            orig = sandbox.Policy(
                read_roots=[root / "a"],
                write_roots=[root / "b"],
                allow_network=True,
                timeout_sec=9.0,
                env_allowlist=["PATH", "TMPDIR"],
                cwd=root / "b",
            )
            restored = sandbox.Policy.fromDict(orig.toDict())
            self.assertEqual(restored, orig)
            self.assertIn("allow_network=True", repr(restored))


if __name__ == "__main__":
    unittest.main()
