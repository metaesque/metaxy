"""Unit tests for mxy.core.workspace.WorkspaceStagingCleaner."""

import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # noqa: E402


class TestWorkspaceStagingCleaner(unittest.TestCase):
    """Verify depth >= 3 containment, symlink rejection, & .trash rotation."""

    def _make_workspace(self, tmp: str) -> Path:
        """Create synthetic formal projects alpha and beta."""
        root = Path(tmp).resolve()
        for proj in ("alpha", "beta"):
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / proj / sub).mkdir(parents=True, exist_ok=True)
        return root

    def test_validateTarget_accepts_depth3_plus(self) -> None:
        """Verify project/data/<subdir> and deeper paths pass validation."""
        with tempfile.TemporaryDirectory() as tmp:
            root = self._make_workspace(tmp)
            cleaner = workspace.WorkspaceStagingCleaner(
                projects_root=root, clock_fn=lambda: 1700000000.0
            )
            p3 = cleaner.validateTarget("alpha/data/staging_out")
            p4 = cleaner.validate_target(
                root / "alpha" / "data" / "nested" / "run1"
            )
            self.assertEqual(p3, root / "alpha" / "data" / "staging_out")
            self.assertEqual(p4, root / "alpha" / "data" / "nested" / "run1")

    def test_validateTarget_rejects_escape(self) -> None:
        """Verify shallow paths, non-data dirs, .trash, and escapes fail."""
        with tempfile.TemporaryDirectory() as tmp:
            root = self._make_workspace(tmp)
            cleaner = workspace.WorkspaceStagingCleaner(projects_root=root)
            bad_cases = [
                "",
                "alpha",
                "alpha/data",
                "alpha/lib/module_dir",
                "alpha/data/.trash",
                "alpha/data/.trash/old",
                "../outside/data/item",
                "alpha/data/../../beta/lib/x",
                "missing_proj/data/stage",
            ]
            for bad in bad_cases:
                with self.subTest(bad=bad):
                    with self.assertRaises(ValueError):
                        cleaner.validateTarget(bad)

    def test_validateTarget_rejects_symlinks(self) -> None:
        """Verify symlinks on target, chain, or subtree raise ValueError."""
        with tempfile.TemporaryDirectory() as tmp:
            root = self._make_workspace(tmp)
            outside = root / "beta" / "data" / "real_dir"
            outside.mkdir(parents=True, exist_ok=True)
            cleaner = workspace.WorkspaceStagingCleaner(projects_root=root)

            direct_link = root / "alpha" / "data" / "sym_target"
            direct_link.symlink_to(outside)
            with self.assertRaises(ValueError):
                cleaner.validateTarget(direct_link)

            parent_dir = root / "alpha" / "data" / "with_inner_sym"
            parent_dir.mkdir(parents=True, exist_ok=True)
            (parent_dir / "nested_link").symlink_to(outside)
            with self.assertRaises(ValueError):
                cleaner.validateTarget(parent_dir)

    def test_trashDirFor_and_rotateToTrash(self) -> None:
        """Resolve project/data/.trash and return None when target absent."""
        with tempfile.TemporaryDirectory() as tmp:
            root = self._make_workspace(tmp)
            cleaner = workspace.WorkspaceStagingCleaner(
                projects_root=root, clock_fn=lambda: 1700000050.0
            )
            self.assertEqual(
                cleaner.trashDirFor("alpha/data/missing"),
                root / "alpha" / "data" / ".trash",
            )
            self.assertIsNone(cleaner.rotateToTrash("alpha/data/missing"))

    def test_prepareCleanDir(self) -> None:
        """Rotate existing directory contents into project/data/.trash."""
        with tempfile.TemporaryDirectory() as tmp:
            root = self._make_workspace(tmp)
            cleaner = workspace.WorkspaceStagingCleaner(
                projects_root=root, clock_fn=lambda: 1700000100.0
            )
            target = root / "alpha" / "data" / "portal_bundle"
            target.mkdir(parents=True, exist_ok=True)
            (target / "artifact.txt").write_text("v1-payload", encoding="utf-8")

            res = cleaner.prepareCleanDir("alpha/data/portal_bundle")
            self.assertTrue(res["rotated"])
            self.assertTrue(target.is_dir())
            self.assertFalse((target / "artifact.txt").exists())
            trashed_to = res["trashed_to"]
            self.assertIsNotNone(trashed_to)
            self.assertEqual(
                trashed_to.parent, root / "alpha" / "data" / ".trash"
            )
            self.assertEqual(
                (trashed_to / "artifact.txt").read_text(encoding="utf-8"),
                "v1-payload",
            )

    def test_replaceFromStaging(self) -> None:
        """Swap staged directory atomically while preserving old in .trash."""
        with tempfile.TemporaryDirectory() as tmp:
            root = self._make_workspace(tmp)
            cleaner = workspace.WorkspaceStagingCleaner(
                projects_root=root, clock_fn=lambda: 1700000200.0
            )
            target = root / "alpha" / "data" / "site_out"
            stage = root / "alpha" / "data" / "site_out.stage"
            target.mkdir(parents=True, exist_ok=True)
            stage.mkdir(parents=True, exist_ok=True)
            (target / "index.txt").write_text("old", encoding="utf-8")
            (stage / "index.txt").write_text("new", encoding="utf-8")

            res = cleaner.replaceFromStaging(stage, target)
            self.assertTrue(res["rotated"])
            self.assertFalse(stage.exists())
            self.assertEqual(
                (target / "index.txt").read_text(encoding="utf-8"), "new"
            )
            self.assertEqual(
                (res["trashed_to"] / "index.txt").read_text(encoding="utf-8"),
                "old",
            )

            with self.assertRaises(ValueError):
                cleaner.replace_from_staging(
                    "alpha/data/site_out", "beta/data/site_out"
                )


if __name__ == "__main__":
    unittest.main()
