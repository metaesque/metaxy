"""Offline unit tests for mxy.core.workspace.VenvSyncEngine."""

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Dict, List, Optional

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # VenvSyncEngine  # noqa: E402


class TestVenvSyncEngine(unittest.TestCase):
    """Verifies VenvSyncEngine .venv creation, uv/pip sync, and stamp gates."""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name).resolve()
        (self.root / "core").mkdir(parents=True, exist_ok=True)
        (self.root / "tasks").mkdir(parents=True, exist_ok=True)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def _seedVenv(self, venv_root: Optional[Path] = None) -> Path:
        """Create minimal fake .venv with pyvenv.cfg and bin/python3."""
        v_dir = venv_root or (self.root / ".venv")
        (v_dir / "bin").mkdir(parents=True, exist_ok=True)
        (v_dir / "pyvenv.cfg").write_text("home = /usr/bin\n", encoding="utf-8")
        py_bin = v_dir / "bin" / "python3"
        py_bin.write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
        py_bin.chmod(0o755)
        return v_dir

    def test_discoverRequirements(self) -> None:
        """Discovers sorted sibling requirements.txt and skips hidden/symlinks."""
        (self.root / "core" / "requirements.txt").write_text(
            "pypdf>=5.0\n", encoding="utf-8"
        )
        (self.root / "tasks" / "requirements.txt").write_text(
            "requests>=2.31\n", encoding="utf-8"
        )
        (self.root / ".hidden").mkdir()
        (self.root / ".hidden" / "requirements.txt").write_text(
            "ignored\n", encoding="utf-8"
        )
        (self.root / "_scratch").mkdir()
        (self.root / "_scratch" / "requirements.txt").write_text(
            "ignored\n", encoding="utf-8"
        )
        eng = workspace.VenvSyncEngine(projects_root=self.root)
        rels = [
            p.relative_to(self.root).as_posix() for p in eng.discoverRequirements()
        ]
        self.assertEqual(rels, ["core/requirements.txt", "tasks/requirements.txt"])

    def test_computeRequirementsSha256(self) -> None:
        """Produces deterministic SHA-256 across CRLF/LF and changes on edits."""
        req = self.root / "core" / "requirements.txt"
        req.write_bytes(b"pypdf>=5.0\r\n")
        eng = workspace.VenvSyncEngine(projects_root=self.root)
        sha_crlf = eng.computeRequirementsSha256()
        req.write_bytes(b"pypdf>=5.0\n")
        sha_lf = eng.computeRequirementsSha256()
        self.assertEqual(sha_crlf, sha_lf)
        self.assertEqual(len(sha_lf), 64)
        req.write_text("pypdf>=6.0\n", encoding="utf-8")
        self.assertNotEqual(eng.computeRequirementsSha256(), sha_lf)

    def test_ensureVenv_uv(self) -> None:
        """Creates PROJECTS_ROOT/.venv via uv venv --prompt mxy when uv exists."""
        seen: List[List[str]] = []

        def fake_run(
            argv: List[str], cwd: str, env: Dict[str, str]
        ) -> subprocess.CompletedProcess[str]:
            seen.append(list(argv))
            self._seedVenv()
            return subprocess.CompletedProcess(argv, 0, stdout="ok\n", stderr="")

        eng = workspace.VenvSyncEngine(
            projects_root=self.root,
            which_fn=lambda name: "/opt/bin/uv" if name == "uv" else None,
            run_cmd=fake_run,
        )
        res = eng.ensureVenv()
        self.assertTrue(res["ok"])
        self.assertTrue(res["created"])
        self.assertEqual(res["backend"], "uv")
        self.assertEqual(
            seen[0],
            ["/opt/bin/uv", "venv", "--prompt", "mxy", str(self.root / ".venv")],
        )
        res2 = eng.ensureVenv()
        self.assertTrue(res2["ok"])
        self.assertFalse(res2["created"])
        self.assertEqual(res2["backend"], "existing")
        self.assertEqual(len(seen), 1)

    def test_ensureVenv_fallback(self) -> None:
        """Falls back to python3 -m venv --prompt mxy when uv is absent."""
        seen: List[List[str]] = []

        def fake_run(
            argv: List[str], cwd: str, env: Dict[str, str]
        ) -> subprocess.CompletedProcess[str]:
            seen.append(list(argv))
            self._seedVenv()
            return subprocess.CompletedProcess(argv, 0, stdout="", stderr="")

        eng = workspace.VenvSyncEngine(
            projects_root=self.root,
            which_fn=lambda _name: None,
            run_cmd=fake_run,
            python_executable="/usr/bin/python3",
        )
        res = eng.ensureVenv()
        self.assertTrue(res["ok"])
        self.assertEqual(res["backend"], "venv")
        self.assertEqual(
            seen[0],
            [
                "/usr/bin/python3",
                "-m",
                "venv",
                "--prompt",
                "mxy",
                str(self.root / ".venv"),
            ],
        )

    def test_syncRequirements_uv(self) -> None:
        """Compiles to requirements.lock.txt, syncs via uv, and writes stamp."""
        self._seedVenv()
        req = self.root / "core" / "requirements.txt"
        req.write_text("pypdf>=5.0\n", encoding="utf-8")
        seen: List[List[str]] = []

        def fake_run(
            argv: List[str], cwd: str, env: Dict[str, str]
        ) -> subprocess.CompletedProcess[str]:
            seen.append(list(argv))
            if "compile" in argv:
                out_idx = argv.index("-o") + 1
                Path(argv[out_idx]).write_text("pypdf==5.1.0\n", encoding="utf-8")
            return subprocess.CompletedProcess(argv, 0, stdout="synced\n", stderr="")

        eng = workspace.VenvSyncEngine(
            projects_root=self.root,
            which_fn=lambda name: "/opt/bin/uv" if name == "uv" else None,
            run_cmd=fake_run,
        )
        res = eng.syncRequirements()
        self.assertTrue(res["ok"])
        self.assertTrue(res["synced"])
        self.assertEqual(res["backend"], "uv")
        self.assertEqual(len(seen), 2)
        self.assertEqual(seen[0][:3], ["/opt/bin/uv", "pip", "compile"])
        self.assertEqual(seen[1][:3], ["/opt/bin/uv", "pip", "sync"])
        self.assertTrue(eng.lockPath().is_file())
        self.assertTrue(eng.stampPath().is_file())
        self.assertTrue(eng.checkStamp()["in_sync"])

        cached = eng.syncRequirements()
        self.assertTrue(cached["ok"])
        self.assertTrue(cached["skipped"])
        self.assertEqual(len(seen), 2)

    def test_syncRequirements_conflict(self) -> None:
        """Surfaces uv compile conflict immediately without updating stamp."""
        self._seedVenv()
        (self.root / "core" / "requirements.txt").write_text(
            "pkg==1.0\n", encoding="utf-8"
        )

        def fake_run(
            argv: List[str], cwd: str, env: Dict[str, str]
        ) -> subprocess.CompletedProcess[str]:
            return subprocess.CompletedProcess(
                argv, 1, stdout="", stderr="No solution found: pkg conflict"
            )

        eng = workspace.VenvSyncEngine(
            projects_root=self.root,
            which_fn=lambda name: "/opt/bin/uv" if name == "uv" else None,
            run_cmd=fake_run,
        )
        res = eng.syncRequirements()
        self.assertFalse(res["ok"])
        self.assertFalse(res["synced"])
        self.assertIn("pkg conflict", res["error"])
        self.assertFalse(eng.stampPath().exists())

    def test_syncRequirements_pip(self) -> None:
        """Falls back to venv pip install -r when uv is absent."""
        self._seedVenv()
        req = self.root / "tasks" / "requirements.txt"
        req.write_text("requests>=2.31\n", encoding="utf-8")
        seen: List[List[str]] = []

        def fake_run(
            argv: List[str], cwd: str, env: Dict[str, str]
        ) -> subprocess.CompletedProcess[str]:
            seen.append(list(argv))
            return subprocess.CompletedProcess(argv, 0, stdout="ok\n", stderr="")

        eng = workspace.VenvSyncEngine(
            projects_root=self.root,
            which_fn=lambda _name: None,
            run_cmd=fake_run,
        )
        res = eng.syncRequirements()
        self.assertTrue(res["ok"])
        self.assertEqual(res["backend"], "pip")
        self.assertEqual(
            seen[0],
            [str(eng.venvPythonPath()), "-m", "pip", "install", "-r", str(req)],
        )
        self.assertTrue(eng.checkStamp()["in_sync"])

    def test_ensureSynced_drift(self) -> None:
        """Re-syncs automatically when requirements.stamp mismatches."""
        self._seedVenv()
        req = self.root / "core" / "requirements.txt"
        req.write_text("pypdf>=5.0\n", encoding="utf-8")
        calls: List[List[str]] = []

        def fake_run(
            argv: List[str], cwd: str, env: Dict[str, str]
        ) -> subprocess.CompletedProcess[str]:
            calls.append(list(argv))
            return subprocess.CompletedProcess(argv, 0, stdout="", stderr="")

        eng = workspace.VenvSyncEngine(
            projects_root=self.root,
            which_fn=lambda name: "/opt/bin/uv" if name == "uv" else None,
            run_cmd=fake_run,
        )
        r1 = eng.ensureSynced()
        self.assertTrue(r1["ok"])
        self.assertTrue(r1["synced"])
        self.assertEqual(len(calls), 2)

        r2 = eng.ensureSynced()
        self.assertTrue(r2["ok"])
        self.assertTrue(r2["skipped"])
        self.assertEqual(r2["reason"], "stamp_match")
        self.assertEqual(len(calls), 2)

        req.write_text("pypdf>=5.5\n", encoding="utf-8")
        r3 = eng.ensureSynced()
        self.assertTrue(r3["ok"])
        self.assertTrue(r3["synced"])
        self.assertEqual(len(calls), 4)

    def test_ensureSynced_missing(self) -> None:
        """Skips cleanly without spawning subprocesses when .venv is absent."""
        called = False

        def fake_run(
            argv: List[str], cwd: str, env: Dict[str, str]
        ) -> subprocess.CompletedProcess[str]:
            nonlocal called
            called = True
            return subprocess.CompletedProcess(argv, 0, stdout="", stderr="")

        eng = workspace.VenvSyncEngine(
            projects_root=self.root,
            which_fn=lambda _name: None,
            run_cmd=fake_run,
        )
        res = eng.ensureSynced(create_if_missing=False)
        self.assertTrue(res["ok"])
        self.assertTrue(res["skipped"])
        self.assertEqual(res["reason"], "no_venv")
        self.assertFalse(called)


if __name__ == "__main__":
    unittest.main()
