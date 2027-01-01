"""Offline unit tests for mxy.core.workspace.DependencyHygieneVerifier."""

import io
import json
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from typing import List

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # DependencyHygieneVerifier  # noqa: E402


class TestDependencyHygieneVerifier(unittest.TestCase):
    """Verifies AST import hygiene, Node >= 22 checks, and stray node_modules."""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name).resolve()
        for proj in ("core", "alpha"):
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (self.root / proj / sub).mkdir(parents=True, exist_ok=True)
            (self.root / proj / "lib" / "python" / "mxy" / proj).mkdir(
                parents=True, exist_ok=True
            )

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_parseRequirements(self) -> None:
        """Parses PEP 503 normalized dist names and skips comments/flags."""
        req = self.root / "alpha" / "requirements.txt"
        req.write_text(
            "# comment\n-r base.txt\nPillow>=10.0; python_version>='3.10'\n"
            "google_genai[extra]==1.2.3 # inline\nPyYAML\n",
            encoding="utf-8",
        )
        parsed = workspace.DependencyHygieneVerifier.parseRequirements(req)
        self.assertEqual(parsed, {"pillow", "google-genai", "pyyaml"})

    def test_verifyProject_allowed(self) -> None:
        """Allows stdlib, mxy root/core/local, allowlisted cross, and declared deps."""
        (self.root / "alpha" / "requirements.txt").write_text(
            "Pillow>=10.0\nPyYAML>=6.0\n", encoding="utf-8"
        )
        mod = self.root / "alpha" / "lib" / "python" / "mxy" / "alpha" / "Worker.py"
        mod.write_text(
            "import json\n"
            "import mxy\n"
            "import yaml\n"
            "from PIL import Image\n"
            "from mxy.core import workspace\n"
            "from mxy.alpha import Helper\n"
            "from mxy.mail import core\n"
            "try:\n"
            "    import optional_pkg\n"
            "except ImportError:\n"
            "    optional_pkg = None\n",
            encoding="utf-8",
        )
        verifier = workspace.DependencyHygieneVerifier(
            projects_root=self.root,
            dist_map_fn=lambda: {"PIL": ["Pillow"], "yaml": ["PyYAML"]},
            allowed_cross_imports={"alpha": ["mail"]},
        )
        self.assertEqual(verifier.verifyProject("alpha"), [])

    def test_verifyProject_undeclared(self) -> None:
        """Flags undeclared third-party and foreign mxy.<other> imports."""
        mod = self.root / "alpha" / "bin" / "run_alpha.py"
        mod.write_text(
            "import requests\n"
            "from mxy.other import SecretMod\n",
            encoding="utf-8",
        )
        verifier = workspace.DependencyHygieneVerifier(
            projects_root=self.root,
            dist_map_fn=lambda: {"requests": ["requests"]},
        )
        violations = verifier.verifyProject("alpha")
        self.assertEqual(len(violations), 2)
        imports = {v["import"] for v in violations}
        self.assertEqual(imports, {"requests", "mxy.other"})

    def test_verifyProject_onlyFiles(self) -> None:
        """Restricts AST scan to specified --files when provided."""
        bad = self.root / "alpha" / "lib" / "python" / "mxy" / "alpha" / "Bad.py"
        good = self.root / "alpha" / "lib" / "python" / "mxy" / "alpha" / "Good.py"
        bad.write_text("import undeclared_mod\n", encoding="utf-8")
        good.write_text("import pathlib\n", encoding="utf-8")
        verifier = workspace.DependencyHygieneVerifier(
            projects_root=self.root, dist_map_fn=lambda: {}
        )
        self.assertEqual(
            verifier.verifyProject("alpha", only_files=["alpha/lib/python/mxy/alpha/Good.py"]),
            [],
        )
        bad_hits = verifier.verifyProject(
            "alpha", only_files=["alpha/lib/python/mxy/alpha/Bad.py"]
        )
        self.assertEqual(len(bad_hits), 1)
        self.assertEqual(bad_hits[0]["import"], "undeclared_mod")

    def test_checkNodeVersion_pass(self) -> None:
        """Passes when .node-version and active node --version are >= 22."""
        (self.root / ".node-version").write_text("22.14.0\n", encoding="utf-8")

        def fake_run(argv: List[str], cwd: str) -> subprocess.CompletedProcess[str]:
            return subprocess.CompletedProcess(argv, 0, stdout="v22.14.0\n", stderr="")

        verifier = workspace.DependencyHygieneVerifier(
            projects_root=self.root,
            which_fn=lambda name: "/usr/local/bin/node" if name == "node" else None,
            run_cmd=fake_run,
        )
        res = verifier.checkNodeVersion()
        self.assertTrue(res["ok"])
        self.assertEqual(res["node_version_file"], "22.14.0")
        self.assertEqual(res["runtime_version"], "v22.14.0")

    def test_checkNodeVersion_fail(self) -> None:
        """Fails when .node-version or active node runtime is below 22."""
        (self.root / ".node-version").write_text("20.11.0\n", encoding="utf-8")

        def fake_run(argv: List[str], cwd: str) -> subprocess.CompletedProcess[str]:
            return subprocess.CompletedProcess(argv, 0, stdout="v18.19.0\n", stderr="")

        verifier = workspace.DependencyHygieneVerifier(
            projects_root=self.root,
            which_fn=lambda name: "/usr/local/bin/node" if name == "node" else None,
            run_cmd=fake_run,
        )
        res = verifier.checkNodeVersion()
        self.assertFalse(res["ok"])
        self.assertEqual(len(res["errors"]), 2)

    def test_findStrayNodeModules(self) -> None:
        """Detects stray node_modules directories while skipping .venv."""
        (self.root / "alpha" / "node_modules").mkdir(parents=True)
        (self.root / ".venv" / "lib" / "node_modules").mkdir(parents=True)
        verifier = workspace.DependencyHygieneVerifier(projects_root=self.root)
        self.assertEqual(verifier.findStrayNodeModules(), ["alpha/node_modules"])

    def test_runCli(self) -> None:
        """Returns 0 on clean workspace JSON run and 1 on undeclared import."""
        mod = self.root / "alpha" / "lib" / "python" / "mxy" / "alpha" / "Clean.py"
        mod.write_text("import os\n", encoding="utf-8")
        buf = io.StringIO()
        with redirect_stdout(buf):
            rc = workspace.DependencyHygieneVerifier.runCli(
                ["--projects-root", str(self.root), "--json", "alpha"]
            )
        self.assertEqual(rc, 0)
        payload = json.loads(buf.getvalue())
        self.assertTrue(payload["ok"])

        mod.write_text("import missing_third_party_xyz\n", encoding="utf-8")
        err_buf = io.StringIO()
        with redirect_stderr(err_buf):
            rc_fail = workspace.DependencyHygieneVerifier.runCli(
                ["--projects-root", str(self.root), "alpha"]
            )
        self.assertEqual(rc_fail, 1)
        self.assertIn("missing_third_party_xyz", err_buf.getvalue())


if __name__ == "__main__":
    unittest.main()
