"""Unit tests for mxy.core.workspace.LocalOverlayLinker."""

import contextlib
import importlib.util
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # LocalOverlayLinker  # noqa: E402


class TestLocalOverlayLinker(unittest.TestCase):
    """Verifies idempotent overlay symlink setup, checks, and real-dir guard."""

    @staticmethod
    def _seedWorkspace(root: Path, projects: tuple[str, ...]) -> None:
        """Create formal project skeletons under root."""
        for proj in projects:
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / proj / sub).mkdir(parents=True, exist_ok=True)

    def test_discoverLinkSpecs(self) -> None:
        """Discover config and project/data overlay subdirectories."""
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            root = base / "ws"
            ov = base / "vault" / "local"
            self._seedWorkspace(root, ("core", "tasks", "qs"))
            (ov / "config").mkdir(parents=True)
            (ov / "tasks" / "data").mkdir(parents=True)
            (ov / "qs").mkdir(parents=True)
            (ov / "absent_proj" / "data").mkdir(parents=True)
            linker = workspace.LocalOverlayLinker(
                root, environ={"METAXY_ROOT": str(base / "vault")}
            )
            specs = linker.discoverLinkSpecs()
            rels = [s[0] for s in specs]
            self.assertEqual(
                rels, ["config/local", "qs/data/local", "tasks/data/local"]
            )
            by_rel = {s[0]: s[2] for s in specs}
            self.assertEqual(by_rel["config/local"], ov / "config")
            self.assertEqual(by_rel["tasks/data/local"], ov / "tasks" / "data")
            self.assertEqual(by_rel["qs/data/local"], ov / "qs")

    def test_installLinks_idempotent(self) -> None:
        """Create overlay symlinks once and keep repeat installs idempotent."""
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            root = base / "ws"
            ov = base / "vault" / "local"
            self._seedWorkspace(root, ("core", "tasks"))
            (ov / "config").mkdir(parents=True)
            (ov / "tasks" / "data").mkdir(parents=True)
            linker = workspace.LocalOverlayLinker(
                root, environ={"METAXY_ROOT": str(base / "vault")}
            )

            first = linker.installLinks()
            self.assertTrue(first["ok"])
            self.assertTrue(first["overlay_present"])
            self.assertEqual(
                first["created"], ["config/local", "tasks/data/local"]
            )
            self.assertEqual(first["existing"], [])
            self.assertTrue((root / "config" / "local").is_symlink())
            self.assertEqual(
                (root / "config" / "local").resolve(), ov / "config"
            )

            second = linker.installLinks()
            self.assertTrue(second["ok"])
            self.assertEqual(second["created"], [])
            self.assertEqual(
                second["existing"], ["config/local", "tasks/data/local"]
            )

            chk = linker.checkLinks()
            self.assertTrue(chk["ok"])
            self.assertEqual(
                chk["verified"], ["config/local", "tasks/data/local"]
            )
            self.assertEqual(chk["missing"], [])

    def test_installLinks_realdir(self) -> None:
        """Preserve existing real directories without overwriting them."""
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            root = base / "ws"
            ov = base / "vault" / "local"
            self._seedWorkspace(root, ("core", "tasks"))
            (ov / "config").mkdir(parents=True)
            (ov / "tasks" / "data").mkdir(parents=True)
            real_cfg = root / "config" / "local"
            real_cfg.mkdir(parents=True)
            marker = real_cfg / "keep.txt"
            marker.write_text("precious\n", encoding="utf-8")

            linker = workspace.LocalOverlayLinker(
                root, environ={"METAXY_ROOT": str(base / "vault")}
            )
            res = linker.installLinks()
            self.assertTrue(res["ok"])
            self.assertEqual(res["skipped_real_dirs"], ["config/local"])
            self.assertEqual(res["created"], ["tasks/data/local"])
            self.assertFalse(real_cfg.is_symlink())
            self.assertEqual(marker.read_text(encoding="utf-8"), "precious\n")

            chk = linker.checkLinks()
            self.assertTrue(chk["ok"])
            self.assertEqual(chk["skipped_real_dirs"], ["config/local"])
            self.assertEqual(chk["verified"], ["tasks/data/local"])

    def test_checkLinks_missing(self) -> None:
        """Report missing and mismatched symlinks clearly in checkLinks."""
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            root = base / "ws"
            ov = base / "vault" / "local"
            wrong = base / "wrong_target"
            self._seedWorkspace(root, ("core", "tasks"))
            (ov / "config").mkdir(parents=True)
            (ov / "tasks" / "data").mkdir(parents=True)
            wrong.mkdir(parents=True)
            (root / "config").mkdir(parents=True)
            (root / "config" / "local").symlink_to(
                wrong, target_is_directory=True
            )

            linker = workspace.LocalOverlayLinker(
                root, environ={"METAXY_ROOT": str(base / "vault")}
            )
            chk = linker.checkLinks()
            self.assertFalse(chk["ok"])
            self.assertEqual(chk["mismatched"], ["config/local"])
            self.assertEqual(chk["missing"], ["tasks/data/local"])
            self.assertEqual(len(chk["errors"]), 2)

            fixed = linker.installLinks()
            self.assertTrue(fixed["ok"])
            self.assertEqual(
                fixed["created"], ["config/local", "tasks/data/local"]
            )
            self.assertTrue(linker.checkLinks()["ok"])

    def test_checkLinks_absent(self) -> None:
        """Skip cleanly when the resolved overlay root does not exist."""
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            root = base / "ws"
            self._seedWorkspace(root, ("core",))
            linker = workspace.LocalOverlayLinker(
                root, environ={"METAXY_ROOT": str(base / "no_such_vault")}
            )
            inst = linker.installLinks()
            self.assertTrue(inst["ok"])
            self.assertFalse(inst["overlay_present"])
            chk = linker.checkLinks()
            self.assertTrue(chk["ok"])
            self.assertFalse(chk["overlay_present"])

    def test_flow_cli(self) -> None:
        """Wire overlay symlinks through install_workspace_env.py CLI."""
        cli_path = (
            Path(__file__).resolve().parents[5] / "bin" / "install_workspace_env.py"
        )
        spec = importlib.util.spec_from_file_location("inst_env_ov", cli_path)
        assert spec is not None and spec.loader is not None
        cli_mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cli_mod)

        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            root = base / "ws"
            ov = base / "vault" / "local"
            fake_venv = base / "venv"
            py_ver = f"python{sys.version_info.major}.{sys.version_info.minor}"
            self._seedWorkspace(root, ("core", "tasks"))
            (ov / "config").mkdir(parents=True)
            (ov / "tasks" / "data").mkdir(parents=True)
            (fake_venv / "bin").mkdir(parents=True, exist_ok=True)
            (fake_venv / "lib" / py_ver / "site-packages").mkdir(
                parents=True, exist_ok=True
            )
            (fake_venv / "pyvenv.cfg").write_text(
                "home = /usr/bin\n", encoding="utf-8"
            )
            env_patch = {"METAXY_ROOT": str(base / "vault")}
            common_args = [
                "--projects-root",
                str(root),
                "--venv",
                str(fake_venv),
            ]

            with patch.dict("os.environ", env_patch, clear=False):
                out_pre = io.StringIO()
                with contextlib.redirect_stdout(out_pre):
                    rc_pre = cli_mod.main(["--check", *common_args, "--json"])
                self.assertEqual(rc_pre, 1)
                pre_data = json.loads(out_pre.getvalue())
                self.assertEqual(
                    pre_data["overlay_links"]["missing"],
                    ["config/local", "tasks/data/local"],
                )

                out_inst = io.StringIO()
                with contextlib.redirect_stdout(out_inst):
                    rc_inst = cli_mod.main(["--install", *common_args, "--json"])
                self.assertEqual(rc_inst, 0, msg=out_inst.getvalue())
                inst_data = json.loads(out_inst.getvalue())
                self.assertEqual(
                    inst_data["overlay_links"]["created"],
                    ["config/local", "tasks/data/local"],
                )

                out_chk = io.StringIO()
                with contextlib.redirect_stdout(out_chk):
                    rc_chk = cli_mod.main(["--check", *common_args])
                self.assertEqual(rc_chk, 0, msg=out_chk.getvalue())
                txt = out_chk.getvalue()
                self.assertTrue(
                    "overlay_links :" in txt,
                    f"Missing overlay line: {txt[:160]!r}",
                )


if __name__ == "__main__":
    unittest.main()
