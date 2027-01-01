"""Unit tests for mxy.core.workspace.LocalOverlayResolver."""

import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # LocalOverlayResolver  # noqa: E402


class TestLocalOverlayResolver(unittest.TestCase):
    """Verifies overlay root precedence, containment, and reverse formatting."""

    def test_resolveOverlayRoot_precedence(self) -> None:
        """Honor METAXY_ROOT, then METACLAW_PARENT, then ../../../local."""
        cls_r = workspace.LocalOverlayResolver
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            proj_root = base / "a" / "b" / "c" / "projects"
            proj_root.mkdir(parents=True)
            mxy_root = base / "mxy_home"
            parent_root = base / "mc_parent"

            self.assertEqual(
                cls_r.resolveOverlayRoot(
                    proj_root,
                    environ={
                        "METAXY_ROOT": str(mxy_root),
                        "METACLAW_PARENT": str(parent_root),
                    },
                ),
                (mxy_root / "local").resolve(),
            )
            self.assertEqual(
                cls_r.resolveOverlayRoot(
                    proj_root,
                    environ={"METACLAW_PARENT": str(parent_root)},
                ),
                (parent_root / "local").resolve(),
            )
            self.assertEqual(
                cls_r.resolveOverlayRoot(proj_root, environ={}),
                (base / "a" / "local").resolve(),
            )

    def test_isOverlayRelPath(self) -> None:
        """Accept config/local/** and <proj>/data/local/**; reject others."""
        cls_r = workspace.LocalOverlayResolver
        self.assertTrue(cls_r.isOverlayRelPath("config/local/repos.json"))
        self.assertTrue(cls_r.isOverlayRelPath("./tasks/data/local/vault.md"))
        self.assertFalse(cls_r.isOverlayRelPath("config/local"))
        self.assertTrue(
            cls_r.isOverlayRelPath("config/local", allow_dir_root=True)
        )
        self.assertFalse(cls_r.isOverlayRelPath("tasks/data/local"))
        self.assertTrue(
            cls_r.isOverlayRelPath("tasks/data/local", allow_dir_root=True)
        )
        self.assertFalse(cls_r.isOverlayRelPath("tasks/lib/local/mod.py"))
        self.assertFalse(cls_r.isOverlayRelPath("config/local/../secret.json"))
        self.assertFalse(cls_r.isOverlayRelPath(".hidden/data/local/a.txt"))

    def test_resolveAllowedTarget_overlay(self) -> None:
        """Allow overlay symlink targets and reject external symlink escapes."""
        cls_r = workspace.LocalOverlayResolver
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            proj_root = base / "ws"
            ov_root = base / "vault" / "local"
            outside = base / "outside"
            (ov_root / "config").mkdir(parents=True)
            (ov_root / "tasks" / "data").mkdir(parents=True)
            outside.mkdir(parents=True)
            (proj_root / "config").mkdir(parents=True)
            (proj_root / "tasks" / "data").mkdir(parents=True)
            (proj_root / "tasks" / "lib").mkdir(parents=True)
            (proj_root / "config" / "local").symlink_to(
                ov_root / "config", target_is_directory=True
            )
            (proj_root / "tasks" / "data" / "local").symlink_to(
                ov_root / "tasks" / "data", target_is_directory=True
            )
            (proj_root / "tasks" / "lib" / "sneak.py").symlink_to(
                ov_root / "config" / "repos.json"
            )
            (ov_root / "config" / "escape.txt").symlink_to(
                outside / "leak.txt"
            )
            env = {"METAXY_ROOT": str(base / "vault")}

            cand, root, err = cls_r.resolveAllowedTarget(
                proj_root, "config/local/repos.json", environ=env
            )
            self.assertIsNone(err)
            self.assertEqual(cand, ov_root / "config" / "repos.json")
            self.assertEqual(root, ov_root)

            cand2, root2, err2 = cls_r.resolveAllowedTarget(
                proj_root, "tasks/data/local/notes.md", environ=env
            )
            self.assertIsNone(err2)
            self.assertEqual(cand2, ov_root / "tasks" / "data" / "notes.md")
            self.assertEqual(root2, ov_root)

            bad1, _, err_b1 = cls_r.resolveAllowedTarget(
                proj_root, "config/local/escape.txt", environ=env
            )
            self.assertIsNone(bad1)
            self.assertIsNotNone(err_b1)

            bad2, _, err_b2 = cls_r.resolveAllowedTarget(
                proj_root, "tasks/lib/sneak.py", environ=env
            )
            self.assertIsNone(bad2)
            self.assertIsNotNone(err_b2)

    def test_formatRel(self) -> None:
        """Map overlay targets back to canonical workspace-relative paths."""
        cls_r = workspace.LocalOverlayResolver
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            proj_root = base / "ws"
            ov_root = base / "vault" / "local"
            outside = base / "outside"
            (ov_root / "config").mkdir(parents=True)
            (ov_root / "qs" / "data").mkdir(parents=True)
            outside.mkdir(parents=True)
            (proj_root / "config").mkdir(parents=True)
            (proj_root / "qs" / "data").mkdir(parents=True)
            (proj_root / "config" / "local").symlink_to(
                ov_root / "config", target_is_directory=True
            )
            (proj_root / "qs" / "data" / "local").symlink_to(
                ov_root / "qs" / "data", target_is_directory=True
            )
            env = {"METAXY_ROOT": str(base / "vault")}

            self.assertEqual(
                cls_r.formatRel(
                    proj_root, ov_root / "config" / "repos.json", environ=env
                ),
                "config/local/repos.json",
            )
            self.assertEqual(
                cls_r.formatRel(
                    proj_root, ov_root / "qs" / "data" / "mem.jsonl", environ=env
                ),
                "qs/data/local/mem.jsonl",
            )
            self.assertIsNone(
                cls_r.formatRel(proj_root, outside / "x.txt", environ=env)
            )


if __name__ == "__main__":
    unittest.main()
