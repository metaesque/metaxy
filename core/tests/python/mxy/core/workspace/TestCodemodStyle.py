"""Unit tests for zero-CWD AST import and style codemod CLI codemod_style.py."""

import ast
import importlib.util
import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from types import ModuleType

COMMON_ROOT = Path(__file__).resolve().parents[5]
CODEMOD_PATH = COMMON_ROOT / "bin" / "codemod_style.py"


def _loadCodemodModule() -> ModuleType:
    """Load core/bin/codemod_style.py via file anchor without CWD dependence."""
    spec = importlib.util.spec_from_file_location(
        "wmc_codemod_style_cli", CODEMOD_PATH
    )
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestCodemodStyle(unittest.TestCase):
    """Verify AST direct-import deduplication, collision guards, and CLI modes."""

    @classmethod
    def setUpClass(cls) -> None:
        """Load codemod_style CLI module once for the test suite."""
        cls.codemod = _loadCodemodModule()

    def test_isClassToken_and_loadRenameMap(self) -> None:
        """Verify class token classification and flat/sectioned rename JSON."""
        cm = self.codemod
        self.assertTrue(cm.isClassToken("BorgWebServer"))
        self.assertTrue(cm.is_class_token("_PrivateNode"))
        self.assertFalse(cm.isClassToken("workspace"))
        self.assertFalse(cm.isClassToken("MAX_BYTES"))

        self.assertEqual(
            cm.loadRenameMap(None),
            {"classes": {}, "methods": {}, "identifiers": {}},
        )
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            flat_p = root / "flat.json"
            flat_p.write_text(
                json.dumps({"OldCls": "NewCls", "load_item": "loadItem"}),
                encoding="utf-8",
            )
            loaded = cm.loadRenameMap(flat_p)
            self.assertEqual(loaded["classes"], {"OldCls": "NewCls"})
            self.assertEqual(loaded["methods"], {"load_item": "loadItem"})
            self.assertEqual(cm.load_rename_map(flat_p), loaded)

    def test_rewriteDirectImports_dedup(self) -> None:
        """Verify direct imports collapse into deduplicated subpackage imports."""
        src = (
            '"""Sample service header."""\n\n'
            "from mxy.core.web.BorgWebServer import BorgWebServer\n"
            "from mxy.core.web.RolePolicyEngine import RolePolicyEngine\n"
            "from mxy.core.workspace.AtomicFileWriter import AtomicFileWriter  # noqa: E402\n\n"
            "class Portal(BorgWebServer):\n"
            "    NOTE = 'BorgWebServer inside literal string stays untouched'\n\n"
            "    def run(self, other) -> object:\n"
            "        # BorgWebServer in comment stays untouched\n"
            "        pol = RolePolicyEngine()\n"
            "        _ = other.BorgWebServer\n"
            "        return AtomicFileWriter, pol\n"
        )
        updated, count = self.codemod.rewriteDirectImports(
            src, rel_path="alpha/lib/python/mxy/alpha/Portal.py"
        )
        self.assertGreater(count, 0)
        ast.parse(updated)
        self.assertEqual(updated.count("from mxy.core import web"), 1)
        self.assertTrue(
            "from mxy.core import workspace  # noqa: E402" in updated
        )
        self.assertTrue("from mxy.core.web.BorgWebServer" not in updated)
        self.assertTrue("from mxy.core.web.RolePolicyEngine" not in updated)
        self.assertTrue("class Portal(web.BorgWebServer):" in updated)
        self.assertTrue("pol = web.RolePolicyEngine()" in updated)
        self.assertTrue("return workspace.AtomicFileWriter, pol" in updated)
        self.assertTrue(
            "'BorgWebServer inside literal string stays untouched'" in updated
        )
        self.assertTrue(
            "# BorgWebServer in comment stays untouched" in updated
        )
        self.assertTrue("other.BorgWebServer" in updated)

    def test_rewriteDirectImports_collisions(self) -> None:
        """Verify local binding collisions auto-alias and shadowed locals hold."""
        src = (
            "from mxy.core.web.BorgWebServer import BorgWebServer\n\n"
            "def launch(web: str) -> tuple:\n"
            "    srv = BorgWebServer\n"
            "    return web, srv\n\n"
            "def shadowed() -> str:\n"
            "    BorgWebServer = 'local_override'\n"
            "    return BorgWebServer\n"
        )
        updated, edits = self.codemod.rewriteDirectImports(
            src, rel_path="alpha/lib/python/mxy/alpha/Runner.py"
        )
        self.assertGreater(edits, 0)
        ast.parse(updated)
        self.assertTrue("from mxy.core import web as _core_web" in updated)
        self.assertTrue("srv = _core_web.BorgWebServer" in updated)
        self.assertTrue(
            "BorgWebServer = 'local_override'\n    return BorgWebServer"
            in updated
        )

        mod_rebind = (
            "from mxy.core.web.BorgWebServer import BorgWebServer\n"
            "BorgWebServer = object\n"
        )
        same_rebind, n_rebind = self.codemod.rewrite_direct_imports(
            mod_rebind, rel_path="alpha/lib/python/mxy/alpha/Rebind.py"
        )
        self.assertEqual(n_rebind, 0)
        self.assertEqual(same_rebind, mod_rebind)

        init_src = (
            "from mxy.core.workspace.PackageExports import PackageExports\n"
            "__all__, __getattr__, __dir__ = PackageExports.bindPackage(\n"
            "    __name__, __path__, globals(), eager=False\n"
            ")\n"
        )
        untouched, init_edits = self.codemod.rewriteDirectImports(
            init_src, rel_path="alpha/lib/python/mxy/alpha/__init__.py"
        )
        self.assertEqual(init_edits, 0)
        self.assertEqual(untouched, init_src)

    def test_applyRenameMap_and_transformSource(self) -> None:
        """Verify JSON rename maps update defs/calls/classes but skip strings."""
        src = (
            "class OldWorkspacePaths:\n"
            "    LABEL = 'OldWorkspacePaths.load_data literal'\n\n"
            "    def load_data(self) -> str:\n"
            "        # load_data comment\n"
            "        return self.LABEL\n\n"
            "def call_it(p: OldWorkspacePaths) -> str:\n"
            "    return p.load_data()\n"
        )
        spec = {
            "classes": {"OldWorkspacePaths": "Paths"},
            "methods": {"load_data": "loadData"},
            "identifiers": {},
        }
        updated, edits = self.codemod.applyRenameMap(src, spec)
        self.assertEqual(edits, 4)
        self.assertTrue("class Paths:" in updated)
        self.assertTrue("def loadData(self) -> str:" in updated)
        self.assertTrue("def call_it(p: Paths) -> str:" in updated)
        self.assertTrue("return p.loadData()" in updated)
        self.assertTrue("'OldWorkspacePaths.load_data literal'" in updated)
        self.assertTrue("# load_data comment" in updated)

        res = self.codemod.transformSource(
            src, rename_spec=spec, rewrite_imports=False
        )
        self.assertTrue(res["changed"])
        self.assertEqual(res["rename_edits"], 4)

    def test_collectTargetFiles_and_buildParser(self) -> None:
        """Resolve project slugs and file targets and parse CLI flags."""
        parser = self.codemod.buildParser()
        parsed = parser.parse_args(["--apply", "demo"])
        self.assertTrue(parsed.apply)
        self.assertEqual(parsed.targets, ["demo"])

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / "demo" / sub).mkdir(parents=True, exist_ok=True)
            f1 = root / "demo" / "lib" / "Mod.py"
            f1.write_text("X = 1\n", encoding="utf-8")
            files = self.codemod.collectTargetFiles(root, ["demo"])
            self.assertEqual(files, [f1])

    def test_runCodemod_and_main_cli(self) -> None:
        """Verify zero-CWD --dry-run preview vs --apply atomic disk mutation."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            for proj in ("core", "demo"):
                for sub in ("bin", "data", "docs", "lib", "tests"):
                    (root / proj / sub).mkdir(parents=True, exist_ok=True)
            mod_file = (
                root / "demo" / "lib" / "python" / "mxy" / "demo" / "App.py"
            )
            mod_file.parent.mkdir(parents=True, exist_ok=True)
            orig_code = (
                "from mxy.core.web.BorgWebServer import BorgWebServer\n\n"
                "class LegacyServer:\n"
                "    def build_server(self):\n"
                "        return BorgWebServer\n"
            )
            mod_file.write_text(orig_code, encoding="utf-8")

            map_file = root / "renames.json"
            map_file.write_text(
                json.dumps(
                    {
                        "classes": {"LegacyServer": "AppServer"},
                        "methods": {"build_server": "buildServer"},
                    }
                ),
                encoding="utf-8",
            )

            other_cwd = root / "core" / "data"
            prev_cwd = Path.cwd()
            os.chdir(other_cwd)
            try:
                dry_out = io.StringIO()
                with redirect_stdout(dry_out):
                    rc_dry = self.codemod.main(
                        [
                            "--projects-root",
                            str(root),
                            "--dry-run",
                            "--rename-map",
                            str(map_file),
                            "demo",
                        ]
                    )
                self.assertEqual(rc_dry, 0)
                self.assertTrue("[DRY-RUN]" in dry_out.getvalue())
                self.assertTrue(
                    "demo/lib/python/mxy/demo/App.py" in dry_out.getvalue()
                )
                self.assertEqual(
                    mod_file.read_text(encoding="utf-8"), orig_code
                )

                app_out = io.StringIO()
                with redirect_stdout(app_out):
                    rc_app = self.codemod.main(
                        [
                            "--projects-root",
                            str(root),
                            "--apply",
                            "--rename-map",
                            str(map_file),
                            "demo",
                        ]
                    )
                self.assertEqual(rc_app, 0)
                self.assertTrue("[APPLIED]" in app_out.getvalue())
                mutated = mod_file.read_text(encoding="utf-8")
                self.assertTrue("from mxy.core import web" in mutated)
                self.assertTrue("class AppServer:" in mutated)
                self.assertTrue("def buildServer(self):" in mutated)
                self.assertTrue("return web.BorgWebServer" in mutated)

                idem_res = self.codemod.runCodemod(
                    projects_root=root,
                    targets=["demo"],
                    apply_changes=True,
                    rename_map_path=map_file,
                )
                self.assertEqual(idem_res["changed_files"], [])
            finally:
                os.chdir(prev_cwd)


if __name__ == "__main__":
    unittest.main()
