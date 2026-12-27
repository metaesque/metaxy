"""Unit tests for PEP 549 and PEP 562 binding in PackageExports."""

import importlib
import subprocess
import sys
import tempfile
import types
import unittest
from pathlib import Path
from typing import Dict
from unittest import mock

from mxy.core import archive, mail, pdf, web, workspace

COMMON_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"


class TestPackageExports(unittest.TestCase):
    """Verify PEP 549 submodule-safe class binding and O(1) lazy loading."""

    def _make_temp_pkg(self, root: Path, pkg_rel: str, files: Dict[str, str]) -> Path:
        """Create a temporary package directory populated with files."""
        pkg_dir = root / pkg_rel
        pkg_dir.mkdir(parents=True, exist_ok=True)
        for rel, body in files.items():
            (pkg_dir / rel).write_text(body, encoding="utf-8")
        return pkg_dir

    def _cleanup_pkg(self, root: Path, pkg_prefix: str) -> None:
        """Remove temporary root from sys.path and purge pkg_prefix modules."""
        if str(root) in sys.path:
            sys.path.remove(str(root))
        for key in [
            k
            for k in sys.modules
            if k == pkg_prefix or k.startswith(f"{pkg_prefix}.")
        ]:
            sys.modules.pop(key, None)

    def test_isExportableModule(self) -> None:
        """Verify private, test, and subpackage entries are excluded."""
        exp = workspace.PackageExports
        self.assertTrue(exp.isExportableModule("AlphaTool", False))
        self.assertTrue(exp.is_exportable_module("AlphaTool", False))
        self.assertFalse(exp.isExportableModule("_Private", False))
        self.assertFalse(exp.isExportableModule("TestAlphaTool", False))
        self.assertFalse(exp.isExportableModule("subpkg", True))
        self.assertFalse(exp.isExportableModule("", False))

    def test_discoverClassNames_and_unwrap(self) -> None:
        """Verify class discovery and leaf submodule unwrapping."""
        exp = workspace.PackageExports
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            pkg_dir = self._make_temp_pkg(
                root,
                "scan_pkg",
                {
                    "Zeta.py": "class Zeta:\n    pass\n",
                    "Alpha.py": "class Alpha:\n    pass\n",
                    "TestAlpha.py": "class TestAlpha:\n    pass\n",
                    "_Priv.py": "class _Priv:\n    pass\n",
                },
            )
            self.assertEqual(
                exp.discoverClassNames([str(pkg_dir)]), ["Alpha", "Zeta"]
            )

        submod = types.ModuleType("demo_pkg.Widget")
        widget_cls = type("Widget", (), {"KIND": "leaf"})
        setattr(submod, "Widget", widget_cls)
        self.assertIs(
            exp.unwrapSubmoduleAttr("demo_pkg", "Widget", submod),
            widget_cls,
        )
        self.assertIs(
            exp.unwrap_submodule_attr("demo_pkg", "Widget", submod),
            widget_cls,
        )

        subpkg = types.ModuleType("demo_pkg.ChildPkg")
        subpkg.__path__ = ["/tmp"]  # type: ignore[attr-defined]
        setattr(subpkg, "ChildPkg", widget_cls)
        self.assertIs(
            exp.unwrapSubmoduleAttr("demo_pkg", "ChildPkg", subpkg),
            subpkg,
        )

        util_mod = types.ModuleType("demo_pkg.helpers")
        self.assertIs(
            exp.unwrapSubmoduleAttr("demo_pkg", "helpers", util_mod),
            util_mod,
        )

    def test_bindPackage_eager_and_makeDir(self) -> None:
        """Verify eager bindPackage populates globals, __all__, and makeDir."""
        exp = workspace.PackageExports
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            pkg_name = "tmp_wmc_eager_pkg"
            pkg_dir = self._make_temp_pkg(
                root,
                pkg_name,
                {
                    "__init__.py": "",
                    "AlphaBox.py": "class AlphaBox:\n    VALUE = 7\n",
                    "TestAlphaBox.py": "class TestAlphaBox:\n    pass\n",
                    "_Hidden.py": "class _Hidden:\n    pass\n",
                },
            )
            sys.path.insert(0, str(root))
            try:
                mod = types.ModuleType(pkg_name)
                mod.__path__ = [str(pkg_dir)]  # type: ignore[attr-defined]
                sys.modules[pkg_name] = mod
                all_names, _getattr_fn, dir_fn = exp.bindPackage(
                    pkg_name, [str(pkg_dir)], mod.__dict__, eager=True
                )
                self.assertIsInstance(mod, exp.ExportModule)
                self.assertEqual(all_names, ["AlphaBox"])
                self.assertEqual(mod.AlphaBox.VALUE, 7)
                self.assertTrue("TestAlphaBox" not in mod.__dict__)
                self.assertTrue("AlphaBox" in dir_fn())
                self.assertTrue("_wmc_bound_exports" not in dir_fn())
            finally:
                self._cleanup_pkg(root, pkg_name)

    def test_loadSymbol_and_makeGetattr(self) -> None:
        """Verify lazy PEP 562 makeGetattr and loadSymbol load on first access."""
        exp = workspace.PackageExports
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            pkg_name = "tmp_wmc_lazy_pkg"
            pkg_dir = self._make_temp_pkg(
                root,
                pkg_name,
                {
                    "__init__.py": "",
                    "BetaGate.py": "class BetaGate:\n    TAG = 'ok'\n",
                },
            )
            sys.path.insert(0, str(root))
            try:
                mod = types.ModuleType(pkg_name)
                mod.__path__ = [str(pkg_dir)]  # type: ignore[attr-defined]
                sys.modules[pkg_name] = mod
                all_names, getattr_fn, _dir_fn = exp.bindPackage(
                    pkg_name, [str(pkg_dir)], mod.__dict__, eager=False
                )
                self.assertEqual(all_names, ["BetaGate"])
                self.assertTrue("BetaGate" not in mod.__dict__)
                loaded = mod.BetaGate
                self.assertEqual(loaded.TAG, "ok")
                self.assertIs(mod.__dict__["BetaGate"], loaded)
                self.assertIs(
                    exp.loadSymbol(pkg_name, mod.__dict__, "BetaGate"), loaded
                )
                with self.assertRaises(AttributeError):
                    getattr_fn("MissingClass")
                with self.assertRaises(AttributeError):
                    getattr_fn("_Secret")
            finally:
                self._cleanup_pkg(root, pkg_name)

    def test_bindPackage_legacy_order(self) -> None:
        """Verify legacy direct import and reload keep pkg.ClassName bound."""
        exp = workspace.PackageExports
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            pkg_name = "tmp_wmc_order_legacy"
            init_code = (
                "from mxy.core.workspace.PackageExports import PackageExports\n"
                "__all__, __getattr__, __dir__ = PackageExports.bindPackage(\n"
                "    __name__, __path__, globals(), eager=False\n"
                ")\n"
            )
            self._make_temp_pkg(
                root,
                pkg_name,
                {
                    "__init__.py": init_code,
                    "FirstSvc.py": "class FirstSvc:\n    PORT = 7701\n",
                    "IdleSvc.py": "class IdleSvc:\n    PORT = 7702\n",
                },
            )
            sys.path.insert(0, str(root))
            try:
                submod = importlib.import_module(f"{pkg_name}.FirstSvc")
                direct_cls = getattr(submod, "FirstSvc")
                pkg_mod = importlib.import_module(pkg_name)

                self.assertTrue(f"{pkg_name}.IdleSvc" not in sys.modules)
                self.assertIsInstance(pkg_mod, exp.ExportModule)
                self.assertIs(pkg_mod.FirstSvc, direct_cls)
                self.assertEqual(pkg_mod.FirstSvc().PORT, 7701)
                self.assertNotIsInstance(pkg_mod.FirstSvc, types.ModuleType)

                reloaded_sub = importlib.reload(submod)
                self.assertIs(
                    pkg_mod.FirstSvc, getattr(reloaded_sub, "FirstSvc")
                )
            finally:
                self._cleanup_pkg(root, pkg_name)

    def test_bindPackage_module_order(self) -> None:
        """Verify pkg.ClassName first and legacy direct import second match."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            pkg_name = "tmp_wmc_order_modfirst"
            init_code = (
                "from mxy.core.workspace.PackageExports import PackageExports\n"
                "__all__, __getattr__, __dir__ = PackageExports.bind_package(\n"
                "    __name__, __path__, globals(), eager=False\n"
                ")\n"
            )
            self._make_temp_pkg(
                root,
                pkg_name,
                {
                    "__init__.py": init_code,
                    "DualNode.py": "class DualNode:\n    KIND = 'node'\n",
                },
            )
            sys.path.insert(0, str(root))
            try:
                pkg_mod = importlib.import_module(pkg_name)
                self.assertTrue(f"{pkg_name}.DualNode" not in sys.modules)
                via_pkg = pkg_mod.DualNode
                submod = importlib.import_module(f"{pkg_name}.DualNode")
                self.assertIs(via_pkg, getattr(submod, "DualNode"))
                self.assertIs(pkg_mod.DualNode, via_pkg)
            finally:
                self._cleanup_pkg(root, pkg_name)

    def test_installModuleClass_mock_patch(self) -> None:
        """Verify unittest.mock.patch replaces and restores lazy classes."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            pkg_name = "tmp_wmc_mock_pkg"
            init_code = (
                "from mxy.core.workspace.PackageExports import PackageExports\n"
                "__all__, __getattr__, __dir__ = PackageExports.bindPackage(\n"
                "    __name__, __path__, globals(), eager=False\n"
                ")\n"
            )
            self._make_temp_pkg(
                root,
                pkg_name,
                {
                    "__init__.py": init_code,
                    "GammaSvc.py": (
                        "class GammaSvc:\n"
                        "    def ping(self):\n"
                        "        return 'real'\n"
                    ),
                },
            )
            sys.path.insert(0, str(root))
            try:
                pkg_mod = importlib.import_module(pkg_name)
                with mock.patch(f"{pkg_name}.GammaSvc") as mocked_cls:
                    mocked_cls.return_value.ping.return_value = "mocked"
                    self.assertEqual(pkg_mod.GammaSvc().ping(), "mocked")
                self.assertEqual(pkg_mod.GammaSvc().ping(), "real")
                self.assertIsInstance(pkg_mod.GammaSvc, type)
            finally:
                self._cleanup_pkg(root, pkg_name)

    def test_flow_common_subpackages_and_pep420(self) -> None:
        """Verify mxy.core subpackages and PEP 420 lazy subprocess order."""
        exp = workspace.PackageExports
        for subpkg, sym in (
            (archive, "CasArchiveStore"),
            (mail, "AccountConfig"),
            (mail, "AttachmentReader"),
            (pdf, "PdfFontMetrics"),
            (web, "BorgWebServer"),
            (workspace, "WorkspaceStagingCleaner"),
        ):
            self.assertIsInstance(subpkg, exp.ExportModule)
            self.assertTrue(sym in subpkg.__all__)
            resolved = getattr(subpkg, sym)
            self.assertIsInstance(resolved, type)
            self.assertEqual(resolved.__name__, sym)

        submod = importlib.import_module("mxy.core.web.BorgWebServer")
        setattr(web, "BorgWebServer", submod)
        self.assertIs(web.BorgWebServer, getattr(submod, "BorgWebServer"))
        self.assertIsInstance(web.BorgWebServer, type)

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            init_code = (
                "from PackageExports import PackageExports\n"
                "__all__, __getattr__, __dir__ = PackageExports.bindPackage(\n"
                "    __name__, __path__, globals(), eager=False\n"
                ")\n"
            )
            self._make_temp_pkg(
                root,
                "wmc_ns/proj/web",
                {
                    "__init__.py": init_code,
                    "BorgWebServer.py": "class BorgWebServer:\n    PORT = 7707\n",
                    "IdleDeployer.py": "class IdleDeployer:\n    PORT = 7708\n",
                },
            )
            ws_dir = COMMON_LIB / "mxy" / "core" / "workspace"
            probe_code = (
                "import sys\n"
                f"sys.path.insert(0, {str(COMMON_LIB)!r})\n"
                "from mxy.core.web.BorgWebServer import BorgWebServer\n"
                "from mxy.core import web\n"
                "assert web.BorgWebServer is BorgWebServer\n"
                f"sys.path.insert(0, {str(ws_dir)!r})\n"
                f"sys.path.insert(0, {str(root)!r})\n"
                "from wmc_ns.proj.web.BorgWebServer import BorgWebServer as NsSrv\n"
                "from wmc_ns.proj import web as ns_web\n"
                "assert 'wmc_ns.proj.web.IdleDeployer' not in sys.modules\n"
                "assert ns_web.BorgWebServer is NsSrv\n"
                "assert ns_web.BorgWebServer().PORT == 7707\n"
                "assert isinstance(ns_web.IdleDeployer, type)\n"
            )
            proc = subprocess.run(
                [sys.executable, "-c", probe_code],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(
                proc.returncode, 0, msg=f"{proc.stdout}\n{proc.stderr}"
            )

    def test_lazy_common_init_skips_pypdf(self) -> None:
        """Verify mxy.core and legacy aliases never eagerly load pdf or mail."""
        probe_code = (
            "import importlib, sys\n"
            f"sys.path.insert(0, {str(COMMON_LIB)!r})\n"
            "import mxy.core\n"
            "assert 'mxy.core.pdf' not in sys.modules\n"
            "assert 'mxy.core.mail' not in sys.modules\n"
            "assert 'mxy.core.pdf.PdfDocumentReader' not in sys.modules\n"
            "assert 'pypdf' not in sys.modules\n"
            "legacy_mod = importlib.import_module('mxy.core.AtomicFileWriter')\n"
            "from mxy.core import workspace\n"
            "assert legacy_mod.AtomicFileWriter is workspace.AtomicFileWriter\n"
            "assert mxy.core.AtomicFileWriter is workspace.AtomicFileWriter\n"
            "assert 'mxy.core.pdf' not in sys.modules\n"
            "assert 'mxy.core.mail' not in sys.modules\n"
            "assert 'pypdf' not in sys.modules\n"
            "assert 'PdfDocumentReader' in mxy.core.__all__\n"
            "assert 'AccountConfig' in mxy.core.__all__\n"
            "assert 'mail' in dir(mxy.core)\n"
            "assert 'workspace' in dir(mxy.core)\n"
            "assert mxy.core.BaseWorkspacePaths is workspace.BaseWorkspacePaths\n"
            "assert mxy.core.AccountConfig is mxy.core.mail.AccountConfig\n"
            "assert 'mxy.core.pdf' not in sys.modules\n"
            "assert 'pypdf' not in sys.modules\n"
        )
        proc = subprocess.run(
            [sys.executable, "-c", probe_code],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(
            proc.returncode, 0, msg=f"{proc.stdout}\n{proc.stderr}"
        )


if __name__ == "__main__":
    unittest.main()
