"""Unit tests for mxy.core.harness.PostRunVerifier."""

from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from typing import List, Sequence

_CORE_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if _CORE_LIB.is_dir() and str(_CORE_LIB) not in sys.path:
    sys.path.insert(0, str(_CORE_LIB))

from mxy.core import harness  # PostRunVerifier  # noqa: E402


class TestPostRunVerifier(unittest.TestCase):
    """Verify offline Python/JS syntax checks, verifier hooks, and scoped tests."""

    def test_checkPythonSyntax_valid(self) -> None:
        """Pass valid Python files and ignore non-Python paths."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            py_file = root / "core" / "sample.py"
            py_file.parent.mkdir(parents=True)
            py_file.write_text("def add(a, b):\n    return a + b\n", encoding="utf-8")
            verifier = harness.PostRunVerifier(projects_root=root)
            res = verifier.checkPythonSyntax(["core/sample.py", "core/readme.md"])
            self.assertTrue(res["ok"])
            self.assertEqual(res["checked"], ["core/sample.py"])
            self.assertEqual(res["errors"], [])

    def test_checkPythonSyntax_error(self) -> None:
        """Report syntax errors and reject path traversal attempts."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            bad_py = root / "core" / "broken.py"
            bad_py.parent.mkdir(parents=True)
            bad_py.write_text("def broken(:\n    pass\n", encoding="utf-8")
            verifier = harness.PostRunVerifier(projects_root=root)
            res = verifier.checkPythonSyntax(["core/broken.py", "../escape.py"])
            self.assertFalse(res["ok"])
            self.assertEqual(len(res["errors"]), 2)

    def test_checkJsSyntax_runner(self) -> None:
        """Invoke node --check via injected cmd_runner and report failures."""
        recorded: List[List[str]] = []

        def fake_run(
            cmd: Sequence[str], cwd: Path, timeout: float
        ) -> subprocess.CompletedProcess[str]:
            recorded.append(list(cmd))
            if cmd[-1].endswith("bad.js"):
                return subprocess.CompletedProcess(list(cmd), 1, "", "SyntaxError")
            return subprocess.CompletedProcess(list(cmd), 0, "", "")

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            (root / "chatx").mkdir(parents=True)
            (root / "chatx" / "ok.js").write_text("const x = 1;\n", encoding="utf-8")
            (root / "chatx" / "bad.js").write_text("const = ;\n", encoding="utf-8")
            verifier = harness.PostRunVerifier(
                projects_root=root,
                cmd_runner=fake_run,
                which_fn=lambda n: "/usr/local/bin/node" if n == "node" else None,
            )
            res_ok = verifier.checkJsSyntax(["chatx/ok.js"])
            self.assertTrue(res_ok["ok"])
            self.assertEqual(recorded[0][0:2], ["/usr/local/bin/node", "--check"])

            res_bad = verifier.checkJsSyntax(["chatx/bad.js"])
            self.assertFalse(res_bad["ok"])
            self.assertTrue("SyntaxError" in res_bad["errors"][0])

    def test_checkJsSyntax_missing(self) -> None:
        """Skip JS syntax check cleanly when node is absent from PATH."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            verifier = harness.PostRunVerifier(
                projects_root=root, which_fn=lambda _n: None
            )
            res = verifier.checkJsSyntax(["chatx/app.js"])
            self.assertTrue(res["ok"])
            self.assertTrue(res["skipped"])

    def test_checkWorkspaceVerifiers_skip(self) -> None:
        """Skip style and OO verifiers cleanly when scripts are absent on disk."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            verifier = harness.PostRunVerifier(projects_root=root)
            res = verifier.checkWorkspaceVerifiers(["core/a.py"])
            self.assertTrue(res["ok"])
            self.assertTrue(res["verifiers"]["orw_style"]["skipped"])
            self.assertTrue(res["verifiers"]["oo_granularity"]["skipped"])

    def test_checkWorkspaceVerifiers_found(self) -> None:
        """Execute discovered verifier scripts and propagate non-zero exit codes."""
        calls: List[List[str]] = []

        def fake_run(
            cmd: Sequence[str], cwd: Path, timeout: float
        ) -> subprocess.CompletedProcess[str]:
            calls.append(list(cmd))
            if "OoGranularityVerifier.py" in cmd[1]:
                return subprocess.CompletedProcess(list(cmd), 1, "", "Line cap exceeded")
            return subprocess.CompletedProcess(list(cmd), 0, "OK", "")

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            vdir = root / "core" / "lib" / "python" / "mxy" / "core" / "workspace"
            vdir.mkdir(parents=True)
            (vdir / "OrwStyleVerifier.py").write_text("# stub\n", encoding="utf-8")
            (vdir / "OoGranularityVerifier.py").write_text("# stub\n", encoding="utf-8")
            verifier = harness.PostRunVerifier(
                projects_root=root, cmd_runner=fake_run, python_exe="/bin/py"
            )
            res = verifier.checkWorkspaceVerifiers(["core/x.py"])
            self.assertFalse(res["ok"])
            self.assertEqual(len(calls), 2)
            self.assertTrue(res["verifiers"]["orw_style"]["ok"])
            self.assertFalse(res["verifiers"]["oo_granularity"]["ok"])

    def test_runAffectedTests_command(self) -> None:
        """Invoke tasks/bin/run_tests.py with --affected and --no-log flags."""
        calls: List[List[str]] = []

        def fake_run(
            cmd: Sequence[str], cwd: Path, timeout: float
        ) -> subprocess.CompletedProcess[str]:
            calls.append(list(cmd))
            return subprocess.CompletedProcess(list(cmd), 0, "PASS", "")

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            rt = root / "tasks" / "bin" / "run_tests.py"
            rt.parent.mkdir(parents=True)
            rt.write_text("# stub\n", encoding="utf-8")
            verifier = harness.PostRunVerifier(
                projects_root=root, cmd_runner=fake_run, python_exe="/bin/py"
            )
            res = verifier.runAffectedTests(["core/lib/a.py"], projects=["core"])
            self.assertTrue(res["ok"])
            self.assertFalse(res["skipped"])
            self.assertEqual(calls[0][0:2], ["/bin/py", str(rt)])
            self.assertTrue("--affected" in calls[0])
            self.assertTrue("--no-log" in calls[0])

    def test_verifyAll_aggregate(self) -> None:
        """Aggregate syntax, verifier, and test results into one verdict."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            f_py = root / "core" / "mod.py"
            f_py.parent.mkdir(parents=True)
            f_py.write_text("VALUE = 1\n", encoding="utf-8")
            verifier = harness.PostRunVerifier(projects_root=root)
            res = verifier.verifyAll(["core/mod.py"], run_tests=False)
            self.assertTrue(res["ok"])
            self.assertTrue(res["checks"]["python_syntax"]["ok"])
            self.assertTrue(res["checks"]["tests"]["skipped"])


if __name__ == "__main__":
    unittest.main()
