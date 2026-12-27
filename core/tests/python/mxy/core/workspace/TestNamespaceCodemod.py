"""Unit tests for mxy.common.workspace.NamespaceCodemod."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # NamespaceCodemod  # noqa: E402

_OLD = "w" + "mc"
_NEW = "m" + "xy"


class TestNamespaceCodemod(unittest.TestCase):
    """Verifies namespace tree discovery, P5.1/P5.2 guards, and rollback."""

    @staticmethod
    def _seedWorkspace(root: Path) -> None:
        """Create a synthetic multi-project workspace fixture under root."""
        for proj in ("common", "todo", "gemx", "metalearn"):
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / proj / sub).mkdir(parents=True, exist_ok=True)
            (root / proj / "lib" / "python" / _OLD / proj).mkdir(
                parents=True, exist_ok=True
            )
            (root / proj / "tests" / "python" / _OLD / proj).mkdir(
                parents=True, exist_ok=True
            )
        for proj in ("common", "gemx", "metalearn"):
            (root / proj / "lib" / "javascript" / _OLD / proj).mkdir(
                parents=True, exist_ok=True
            )
            (root / proj / "tests" / "javascript" / _OLD / proj).mkdir(
                parents=True, exist_ok=True
            )

    def test_discoverNamespaceMoves(self) -> None:
        """Discover all Python and JS namespace trees across formal projects."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            self._seedWorkspace(root)
            codemod = workspace.NamespaceCodemod(
                projects_root=root, old_ns=_OLD, new_ns=_NEW
            )
            moves = codemod.discoverNamespaceMoves()
            self.assertEqual(len(moves), 14)
            self.assertIn(
                (f"common/lib/python/{_OLD}", f"common/lib/python/{_NEW}"),
                moves,
            )
            self.assertIn(
                (f"gemx/lib/javascript/{_OLD}", f"gemx/lib/javascript/{_NEW}"),
                moves,
            )

    def test_shouldTransformFile(self) -> None:
        """Exclude history docs, data trees, and P5.2 shell/emacs helpers."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            codemod = workspace.NamespaceCodemod(
                projects_root=root, old_ns=_OLD, new_ns=_NEW
            )
            self.assertTrue(codemod.shouldTransformFile("AGENTS.md"))
            self.assertTrue(
                codemod.shouldTransformFile("common/data/vendor_targets.json")
            )
            self.assertTrue(codemod.shouldTransformFile("metalearn/.gitignore"))
            self.assertTrue(
                codemod.shouldTransformFile("config/prompts/sprint_plan.md")
            )
            self.assertFalse(codemod.shouldTransformFile("todo/docs/CHANGELOG.md"))
            self.assertFalse(codemod.shouldTransformFile("todo/docs/DECISIONS.md"))
            self.assertFalse(codemod.shouldTransformFile("todo/docs/INTERFACE.md"))
            self.assertFalse(
                codemod.shouldTransformFile("config/SPRINTS_BACKLOG.md")
            )
            self.assertFalse(
                codemod.shouldTransformFile("config/emacs/wmc-gemx-prompt.el")
            )
            self.assertFalse(
                codemod.shouldTransformFile("hcip/data/todo/hcip_todo_v11.md")
            )
            self.assertFalse(
                codemod.shouldTransformFile("metaxy/bin/stage5_codemod.py")
            )

    def test_transformText_imports(self) -> None:
        """Rewrite Python imports, POSIX/Pathlib paths, JSON scopes, & AST checks."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            codemod = workspace.NamespaceCodemod(
                projects_root=root, old_ns=_OLD, new_ns=_NEW
            )
            py_src = (
                f"from {_OLD}.common import workspace\n"
                f"from {_OLD} import todo\n"
                f"import {_OLD}\n"
                f"pkg = root / 'lib' / 'python' / '{_OLD}' / 'rfq'\n"
                f"p_rel = 'common/lib/javascript/{_OLD}/common/WorkerTimer.js'\n"
                f"m = sys.modules.get('{_OLD}')\n"
                f"ok = segs[0] != '{_OLD}' and parts[3] == '{_OLD}'\n"
                f"pair = ('{_OLD}', 'rfq')\n"
                f"enc = '.'.join(pkg_segs[:-1]) if len(pkg_segs) >= 2 else '{_OLD}'\n"
            )
            out_py = codemod.transformText("todo/lib/Mod.py", py_src)
            self.assertTrue(f"from {_NEW}.common import workspace" in out_py)
            self.assertTrue(f"from {_NEW} import todo" in out_py)
            self.assertTrue(f"import {_NEW}\n" in out_py)
            self.assertTrue(f"/ '{_NEW}' / 'rfq'" in out_py)
            self.assertTrue(f"common/lib/javascript/{_NEW}/common" in out_py)
            self.assertTrue(f"sys.modules.get('{_NEW}')" in out_py)
            self.assertTrue(f"segs[0] != '{_NEW}' and parts[3] == '{_NEW}'" in out_py)
            self.assertTrue(f"pair = ('{_NEW}', 'rfq')" in out_py)
            self.assertTrue(f"else '{_NEW}'" in out_py)

            pkg_json = json.dumps({"name": f"@{_OLD}/metalearn"})
            self.assertEqual(
                codemod.transformText("metalearn/package.json", pkg_json),
                json.dumps({"name": f"@{_NEW}/metalearn"}),
            )
            gi_txt = f"/lib/javascript/{_OLD}/common/\n"
            self.assertEqual(
                codemod.transformText("metalearn/.gitignore", gi_txt),
                f"/lib/javascript/{_NEW}/common/\n",
            )

    def test_transformText_regexAndArchive(self) -> None:
        """Rewrite quoted/f-string/regex dots, escaped paths, joinpath, & archive/."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            self._seedWorkspace(root)
            arch_init = (
                root / "common" / "lib" / "python" / _OLD / "common"
                / "archive" / "__init__.py"
            )
            arch_init.parent.mkdir(parents=True, exist_ok=True)
            arch_init.write_text(
                f"import {_OLD}.common.workspace as _ws\n", encoding="utf-8"
            )
            codemod = workspace.NamespaceCodemod(
                projects_root=root, old_ns=_OLD, new_ns=_NEW
            )
            self.assertTrue(
                codemod.shouldTransformFile(
                    f"common/lib/python/{_OLD}/common/archive/__init__.py"
                )
            )
            plan = codemod.planWorkspace()
            arch_rel = f"common/lib/python/{_OLD}/common/archive/__init__.py"
            self.assertIn(arch_rel, plan["file_rewrites"])
            self.assertTrue(
                f"import {_NEW}.common.workspace as _ws"
                in plan["file_rewrites"][arch_rel]["new_text"]
            )

            sample = (
                f'if mod.startswith("{_OLD}."):\n'
                f'    hdr = f"=== Python tests: {_OLD}.{{proj}} ==="\n'
                f'    pat = re.compile(r"^{_OLD}\\.[A-Za-z0-9_]+\\.")\n'
                f'    win = "todo\\\\lib\\\\python\\\\{_OLD}\\\\todo\\\\B.py"\n'
                f'    js_re = /^([^/]+)\\/lib\\/javascript\\/{_OLD}\\/common\\//i;\n'
                f'    p = root.joinpath(owner, "tests", lang, "{_OLD}", "X.py")\n'
                f'    synced = "/lib/" in cur and "/{_OLD}/" in cur\n'
                f'    xdg = ".config" + "/{_OLD}/"\n'
            )
            out = codemod.transformText("todo/lib/Scanner.py", sample)
            self.assertTrue(f'startswith("{_NEW}.")' in out)
            self.assertTrue(f"tests: {_NEW}.{{proj}}" in out)
            self.assertTrue(f'r"^{_NEW}\\.[A-Za-z0-9_]+\\."' in out)
            self.assertTrue(f"todo\\\\lib\\\\python\\\\{_NEW}\\\\todo\\\\B.py" in out)
            self.assertTrue(f"\\/lib\\/javascript\\/{_NEW}\\/common\\//" in out)
            self.assertTrue(f'"tests", lang, "{_NEW}"' in out)
            self.assertTrue(f'"/{_NEW}/" in cur' in out)
            self.assertTrue(f'".config" + "/{_OLD}/"' in out)

    def test_transformText_preserves(self) -> None:
        """Preserve P5.1 wire/env/DOM tokens and P5.2 Wmc* classes, CLIs, & XDG."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            codemod = workspace.NamespaceCodemod(
                projects_root=root, old_ns=_OLD, new_ns=_NEW
            )
            preserved = (
                "WIRE = '[WMC-KV] [WMC-FILE-PAD] X-WMC-Project WMC_TEST_WORKERS'\n"
                f"EVT = '{_OLD}:gemx-sleep-req data-{_OLD}-gemx-sleep-bridge'\n"
                f"BID = ['{_OLD}', 'gemx', 'stage', 'error', 'banner'].join('-')\n"
                f"CLS = 'WmcLogger {_OLD}_repos.py {_OLD}_release.py'\n"
                f"XDG = Path('.config') / '{_OLD}' / 'mail_credentials.json'\n"
                f"CFG = home_dir / '.config' / '{_OLD}' / 'qs' / 'privacy.json'\n"
                f"STR_XDG = '~/.config/{_OLD}/qs/privacy.json'\n"
                f"OWNER = userConfigDir('{_OLD}')\n"
                f"CLI = ('{_OLD}', 'mm')\n"
            )
            out = codemod.transformText("common/lib/Sample.py", preserved)
            self.assertEqual(out, preserved)

    def test_validatePlan(self) -> None:
        """Fail closed on directory collisions or broken Python syntax in RAM."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            self._seedWorkspace(root)
            codemod = workspace.NamespaceCodemod(
                projects_root=root, old_ns=_OLD, new_ns=_NEW
            )
            bad_py = root / "common" / "lib" / "python" / _OLD / "common" / "Bad.py"
            bad_py.write_text(
                f"from {_OLD}.common import workspace\ndef broken(:\n",
                encoding="utf-8",
            )
            (root / "common" / "lib" / "python" / _NEW).mkdir(
                parents=True, exist_ok=True
            )
            plan = codemod.planWorkspace()
            val = codemod.validatePlan(plan, check_node=False)
            self.assertFalse(val["ok"])
            joined = "\n".join(val["errors"])
            self.assertTrue("already exists" in joined)
            self.assertTrue("Python syntax error" in joined)

    def test_flow_applyRollback(self) -> None:
        """Apply moves and rewrites cleanly, then roll back byte-for-byte."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            self._seedWorkspace(root)
            py_old = root / "todo" / "lib" / "python" / _OLD / "todo" / "Mod.py"
            py_orig = f"from {_OLD}.common import workspace\nVAL = 1\n"
            py_old.write_text(py_orig, encoding="utf-8")

            js_old = root / "gemx" / "lib" / "javascript" / _OLD / "gemx" / "View.js"
            js_orig = f'import {{ X }} from "../{_OLD}/common/Util.js";\nexport const V = X;\n'
            js_old.write_text(js_orig, encoding="utf-8")

            vt_p = root / "common" / "data" / "vendor_targets.json"
            vt_orig = json.dumps(
                {"sourceDir": f"common/lib/javascript/{_OLD}/common", "targets": []},
                indent=2,
            ) + "\n"
            vt_p.write_text(vt_orig, encoding="utf-8")

            codemod = workspace.NamespaceCodemod(
                projects_root=root, old_ns=_OLD, new_ns=_NEW
            )
            plan = codemod.planWorkspace()
            val = codemod.validatePlan(plan, check_node=False)
            self.assertTrue(val["ok"], str(val["errors"]))

            receipt = codemod.applyPlan(plan)
            py_new = root / "todo" / "lib" / "python" / _NEW / "todo" / "Mod.py"
            js_new = root / "gemx" / "lib" / "javascript" / _NEW / "gemx" / "View.js"
            self.assertFalse(py_old.exists())
            self.assertTrue(py_new.is_file())
            self.assertTrue(
                f"from {_NEW}.common import workspace"
                in py_new.read_text(encoding="utf-8")
            )
            self.assertTrue(js_new.is_file())
            self.assertTrue(
                f"common/lib/javascript/{_NEW}/common"
                in vt_p.read_text(encoding="utf-8")
            )

            rb = codemod.rollbackReceipt(receipt)
            self.assertTrue(rb["ok"])
            self.assertTrue(py_old.is_file())
            self.assertFalse(py_new.exists())
            self.assertEqual(py_old.read_text(encoding="utf-8"), py_orig)
            self.assertEqual(js_old.read_text(encoding="utf-8"), js_orig)
            self.assertEqual(vt_p.read_text(encoding="utf-8"), vt_orig)


if __name__ == "__main__":
    unittest.main()
