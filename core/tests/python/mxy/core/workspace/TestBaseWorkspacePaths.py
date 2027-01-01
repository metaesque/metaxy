"""Unit tests for mxy.common.workspace.BaseWorkspacePaths."""

import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # noqa: E402


class TestBaseWorkspacePaths(unittest.TestCase):
    """Verifies root inference, formal project discovery, containment, & policy."""

    def test_inferProjectsRoot(self) -> None:
        """Infer workspace root and project slug from nested lib anchors."""
        cls_p = workspace.BaseWorkspacePaths
        default_paths = cls_p()
        self.assertEqual(default_paths.project_name, "core")
        self.assertTrue((default_paths.projects_root / "core").is_dir())

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            fake_anchor = (
                root / "alpha" / "lib" / "python" / "mxy" / "alpha" / "Mod.py"
            )
            fake_anchor.parent.mkdir(parents=True, exist_ok=True)
            fake_anchor.write_text("# mod\n", encoding="utf-8")
            self.assertEqual(cls_p.inferProjectsRoot(fake_anchor), root)
            self.assertEqual(cls_p.infer_projects_root(fake_anchor), root)

            paths = cls_p(anchor_file=fake_anchor)
            self.assertEqual(paths.projects_root, root)
            self.assertEqual(paths.project_name, "alpha")

    def test_resolveWorkspaceRoot_envAndVenv(self) -> None:
        """Honor METACLAW_WORKSPACE_ROOT while preserving in-tree and root-bin anchors."""
        cls_p = workspace.BaseWorkspacePaths
        self.assertEqual(cls_p.WORKSPACE_ROOT_ENV_VAR, "METACLAW_WORKSPACE_ROOT")
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            env_ws = root / "env_workspace"
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (env_ws / "common" / sub).mkdir(parents=True, exist_ok=True)
            env_map = {"METACLAW_WORKSPACE_ROOT": str(env_ws)}

            self.assertEqual(cls_p.resolveWorkspaceRoot(environ=env_map), env_ws)
            self.assertEqual(cls_p.resolve_workspace_root(environ=env_map), env_ws)
            env_paths = cls_p(environ=env_map)
            self.assertEqual(env_paths.projects_root, env_ws)
            self.assertEqual(env_paths.project_name, "common")

            fake_venv = root / "isolated_venv"
            (fake_venv / "bin").mkdir(parents=True, exist_ok=True)
            (fake_venv / "pyvenv.cfg").write_text("home = /usr/bin\n", encoding="utf-8")
            venv_wrapper = fake_venv / "bin" / "qs"
            venv_wrapper.write_text("#!/usr/bin/env python3\n", encoding="utf-8")
            from_venv = cls_p(anchor_file=venv_wrapper, environ=env_map)
            self.assertEqual(from_venv.projects_root, env_ws)
            self.assertEqual(from_venv.project_name, "common")

            root_bin_wrapper = env_ws / "bin" / "sprint"
            root_bin_wrapper.parent.mkdir(parents=True, exist_ok=True)
            root_bin_wrapper.write_text("#!/usr/bin/env python3\n", encoding="utf-8")
            from_root_bin = cls_p(anchor_file=root_bin_wrapper, environ={})
            self.assertEqual(from_root_bin.projects_root, env_ws)
            self.assertEqual(from_root_bin.project_name, "common")

            other_ws = root / "other_ws"
            in_tree = other_ws / "beta" / "lib" / "python" / "mxy" / "beta" / "Mod.py"
            in_tree.parent.mkdir(parents=True, exist_ok=True)
            in_tree.write_text("# mod\n", encoding="utf-8")
            with patch.dict("os.environ", env_map, clear=False):
                scoped = cls_p(anchor_file=in_tree)
            self.assertEqual(scoped.projects_root, other_ws)
            self.assertEqual(scoped.project_name, "beta")

    def test_resolveWorkspaceRoot_metaxyEnv(self) -> None:
        """Honor METAXY_WORKSPACE_ROOT fallback and mxy nested marker paths."""
        cls_p = workspace.BaseWorkspacePaths
        self.assertEqual(
            cls_p.SECONDARY_WORKSPACE_ROOT_ENV_VAR, "METAXY_WORKSPACE_ROOT"
        )
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            primary_ws = root / "primary_ws"
            secondary_ws = root / "secondary_ws"
            primary_ws.mkdir(parents=True, exist_ok=True)
            secondary_ws.mkdir(parents=True, exist_ok=True)

            self.assertEqual(
                cls_p.resolveWorkspaceRoot(
                    environ={"METAXY_WORKSPACE_ROOT": str(secondary_ws)}
                ),
                secondary_ws,
            )
            self.assertEqual(
                cls_p.resolveWorkspaceRoot(
                    environ={
                        "METACLAW_WORKSPACE_ROOT": str(primary_ws),
                        "METAXY_WORKSPACE_ROOT": str(secondary_ws),
                    }
                ),
                primary_ws,
            )

            mxy_anchor = (
                root
                / "alpha"
                / "lib"
                / "python"
                / "mxy"
                / "alpha"
                / "data"
                / "Mod.py"
            )
            mxy_anchor.parent.mkdir(parents=True, exist_ok=True)
            mxy_anchor.write_text("# mod\n", encoding="utf-8")
            self.assertEqual(cls_p.inferProjectsRoot(mxy_anchor), root)
            scoped = cls_p(anchor_file=mxy_anchor)
            self.assertEqual(scoped.projects_root, root)
            self.assertEqual(scoped.project_name, "alpha")

    def test_discoverFormalProjects(self) -> None:
        """Discover formal sibling projects containing all 5 required subdirs."""
        cls_p = workspace.BaseWorkspacePaths
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            for proj in ("alpha", "common"):
                for sub in ("bin", "data", "docs", "lib", "tests"):
                    (root / proj / sub).mkdir(parents=True, exist_ok=True)
            (root / "incomplete" / "bin").mkdir(parents=True)
            self.assertEqual(
                cls_p.discoverFormalProjects(root), ["alpha", "common"]
            )
            self.assertEqual(
                cls_p.discover_formal_projects(root), ["alpha", "common"]
            )

    def test_discoverFormalProjects_symlinks(self) -> None:
        """Ignore symlinked sibling aliases and prefer core when present."""
        cls_p = workspace.BaseWorkspacePaths
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / "core" / sub).mkdir(parents=True, exist_ok=True)
                (root / "tasks" / sub).mkdir(parents=True, exist_ok=True)
            (root / "todo").symlink_to(root / "tasks", target_is_directory=True)
            self.assertEqual(
                cls_p.discoverFormalProjects(root), ["core", "tasks"]
            )
            paths = cls_p(projects_root=root)
            self.assertEqual(paths.project_name, "core")
            root_bin = root / "bin" / "mxy"
            root_bin.parent.mkdir(parents=True, exist_ok=True)
            root_bin.write_text("#!/usr/bin/env python3\n", encoding="utf-8")
            from_bin = cls_p(anchor_file=root_bin, environ={})
            self.assertEqual(from_bin.projects_root, root)
            self.assertEqual(from_bin.project_name, "core")

    def test_engineDataDir_and_formatRel(self) -> None:
        """Return project data directory and workspace-relative path strings."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            paths = workspace.BaseWorkspacePaths(
                projects_root=root, project_name="alpha"
            )
            self.assertEqual(paths.engineDataDir(), root / "alpha" / "data")
            self.assertEqual(paths.engine_data_dir(), root / "alpha" / "data")
            target = root / "alpha" / "docs" / "AGENTS.md"
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text("# agents\n", encoding="utf-8")
            self.assertEqual(paths.formatRel(target), "alpha/docs/AGENTS.md")
            self.assertEqual(paths.format_rel(target), "alpha/docs/AGENTS.md")

    def test_localConfigDir(self) -> None:
        """Resolve config/local directly or through an Option-B symlink."""
        with tempfile.TemporaryDirectory() as td, tempfile.TemporaryDirectory() as ext:
            root = Path(td).resolve()
            ext_cfg = (Path(ext) / "metaxy_cfg").resolve()
            ext_cfg.mkdir(parents=True, exist_ok=True)
            paths = workspace.BaseWorkspacePaths(
                projects_root=root, project_name="common"
            )
            self.assertEqual(paths.localConfigDir(), root / "config" / "local")
            self.assertEqual(
                paths.local_config_dir("repos.json"),
                root / "config" / "local" / "repos.json",
            )
            (root / "config").mkdir(parents=True, exist_ok=True)
            (root / "config" / "local").symlink_to(
                ext_cfg, target_is_directory=True
            )
            self.assertEqual(paths.localConfigDir(), ext_cfg)
            self.assertEqual(
                paths.localConfigDir("repos.json"), ext_cfg / "repos.json"
            )
            with self.assertRaises(ValueError):
                paths.localConfigDir("../escape.json")

    def test_localDataDir(self) -> None:
        """Resolve project data/local paths, project overrides, and symlinks."""
        with tempfile.TemporaryDirectory() as td, tempfile.TemporaryDirectory() as ext:
            root = Path(td).resolve()
            ext_fin = (Path(ext) / "metaxy_fin").resolve()
            ext_fin.mkdir(parents=True, exist_ok=True)
            paths = workspace.BaseWorkspacePaths(
                projects_root=root, project_name="alpha"
            )
            self.assertEqual(
                paths.localDataDir(), root / "alpha" / "data" / "local"
            )
            self.assertEqual(
                paths.local_data_dir("wmh/ledger", project_name="metafin"),
                root / "metafin" / "data" / "local" / "wmh" / "ledger",
            )
            (root / "metafin" / "data").mkdir(parents=True, exist_ok=True)
            (root / "metafin" / "data" / "local").symlink_to(
                ext_fin, target_is_directory=True
            )
            self.assertEqual(
                paths.localDataDir("wmh/ledger", project_name="metafin"),
                ext_fin / "wmh" / "ledger",
            )
            with self.assertRaises(ValueError):
                paths.localDataDir("../escape.csv")
            with self.assertRaises(ValueError):
                paths.localDataDir(project_name="../bad")

    def test_localConfigDir_overlay(self) -> None:
        """Enforce overlay containment and reverse formatRel for config/local."""
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            root = base / "ws"
            ov_root = base / "vault" / "local"
            outside = base / "outside"
            (ov_root / "config").mkdir(parents=True)
            outside.mkdir(parents=True)
            (root / "config").mkdir(parents=True)
            (root / "config" / "local").symlink_to(
                ov_root / "config", target_is_directory=True
            )
            env = {"METAXY_ROOT": str(base / "vault")}
            paths = workspace.BaseWorkspacePaths(
                projects_root=root, project_name="core", environ=env
            )
            self.assertEqual(paths.resolveOverlayRoot(), ov_root)
            resolved = paths.localConfigDir("repos.json", require_overlay=True)
            self.assertEqual(resolved, ov_root / "config" / "repos.json")
            self.assertEqual(paths.formatRel(resolved), "config/local/repos.json")

            (ov_root / "config" / "bad.json").symlink_to(outside / "leak.json")
            with self.assertRaises(ValueError):
                paths.localConfigDir("bad.json", require_overlay=True)

    def test_localDataDir_overlay(self) -> None:
        """Enforce overlay containment and reverse formatRel for data/local."""
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            root = base / "ws"
            ov_root = base / "vault" / "local"
            outside = base / "outside"
            (ov_root / "tasks" / "data").mkdir(parents=True)
            outside.mkdir(parents=True)
            (root / "tasks" / "data").mkdir(parents=True)
            (root / "tasks" / "data" / "local").symlink_to(
                ov_root / "tasks" / "data", target_is_directory=True
            )
            env = {"METAXY_ROOT": str(base / "vault")}
            paths = workspace.BaseWorkspacePaths(
                projects_root=root, project_name="tasks", environ=env
            )
            resolved = paths.localDataDir("notes.md", require_overlay=True)
            self.assertEqual(resolved, ov_root / "tasks" / "data" / "notes.md")
            self.assertEqual(
                paths.formatRel(resolved), "tasks/data/local/notes.md"
            )

            (ov_root / "tasks" / "data" / "bad.md").symlink_to(
                outside / "leak.md"
            )
            with self.assertRaises(ValueError):
                paths.localDataDir("bad.md", require_overlay=True)

    def test_resolveContainedPath(self) -> None:
        """Allow contained POSIX subpaths and reject traversal or backslashes."""
        cls_p = workspace.BaseWorkspacePaths
        with tempfile.TemporaryDirectory() as td:
            base = (Path(td) / "sandbox").resolve()
            base.mkdir(parents=True)
            ok_path = cls_p.resolveContainedPath(base, "chromex/WorkerTimer.js")
            self.assertEqual(ok_path, base / "chromex" / "WorkerTimer.js")
            self.assertEqual(
                cls_p.resolve_contained_path(base, "chromex/WorkerTimer.js"),
                ok_path,
            )
            self.assertIsNone(cls_p.resolveContainedPath(base, "../escape.txt"))
            self.assertIsNone(cls_p.resolveContainedPath(base, ""))
            self.assertIsNone(
                cls_p.resolveContainedPath(base, "bad\\slash.txt")
            )

    def test_clearRootPolicyCache(self) -> None:
        """Clear and repopulate the mtime-keyed root policy cache cleanly."""
        cls_p = workspace.BaseWorkspacePaths
        cls_p.clearRootPolicyCache()
        entries = cls_p.loadRootPolicy()
        self.assertGreater(len(entries), 0)
        cls_p.clear_root_policy_cache()
        self.assertEqual(len(cls_p._ROOT_POLICY_CACHE), 0)

    def test_rootModeBFiles(self) -> None:
        """Return canonical, default-fallback, and omitted WORKSPACE_CLI.md entries."""
        cls_p = workspace.BaseWorkspacePaths
        cls_p.clearRootPolicyCache()
        expected_mode_b = (
            "AGENTS.md",
            "DESIGN.md",
            "DECISIONS.md",
            "Makefile",
            ".Makefile.inherit",
            ".gitignore",
            "Dockerfile",
            "project_state.json",
            "WORKSPACE_CLI.md",
            "WORKSPACE_INTERFACE.md",
            "WORKSPACE_INVENTORY.md",
            "LICENSE",
            "README.md",
        )
        self.assertEqual(cls_p.rootModeBFiles(), expected_mode_b)
        self.assertEqual(cls_p.root_mode_b_files(), expected_mode_b)

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            absent_path = root / "no_policy_anywhere.json"
            with patch.object(
                cls_p, "_resolveRootPolicyPath", return_value=absent_path
            ):
                fallback_mode_b = cls_p.rootModeBFiles(root)
            self.assertEqual(fallback_mode_b, expected_mode_b)
            self.assertIn("WORKSPACE_CLI.md", fallback_mode_b)
            self.assertIn("LICENSE", fallback_mode_b)
            self.assertIn("README.md", fallback_mode_b)

    def test_rootGovernanceFiles(self) -> None:
        """Return root governance files and support workspace policy overrides."""
        cls_p = workspace.BaseWorkspacePaths
        cls_p.clearRootPolicyCache()
        self.assertEqual(
            cls_p.rootGovernanceFiles(),
            (
                "AGENTS.md",
                "DESIGN.md",
                "DECISIONS.md",
                "Makefile",
                ".Makefile.inherit",
                ".gitignore",
                "Dockerfile",
                "WORKSPACE_CLI.md",
                "LICENSE",
                "README.md",
            ),
        )
        with tempfile.TemporaryDirectory() as td:
            empty_root = Path(td).resolve()
            custom_policy = (
                empty_root / "common" / "data" / "workspace_root_policy.json"
            )
            custom_policy.parent.mkdir(parents=True, exist_ok=True)
            custom_policy.write_text(
                json.dumps(
                    {
                        "schemaVersion": 1,
                        "files": [
                            {
                                "name": "AGENTS.md",
                                "mode_b_allowed": True,
                                "catalog_category": "doc",
                                "inventory_governance": True,
                            },
                            {
                                "name": "READONLY.md",
                                "mode_b_allowed": False,
                                "catalog_category": None,
                                "inventory_governance": True,
                            },
                        ],
                    }
                ),
                encoding="utf-8",
            )
            self.assertEqual(
                cls_p.rootModeBFiles(empty_root),
                ("AGENTS.md", "WORKSPACE_CLI.md"),
            )
            self.assertEqual(
                cls_p.rootGovernanceFiles(empty_root),
                ("AGENTS.md", "READONLY.md"),
            )

            custom_policy.write_text(
                json.dumps(
                    {
                        "schemaVersion": 1,
                        "files": [
                            {
                                "name": "AGENTS.md",
                                "mode_b_allowed": True,
                                "catalog_category": "doc",
                                "inventory_governance": True,
                            },
                            {
                                "name": "WORKSPACE_CLI.md",
                                "mode_b_allowed": False,
                                "catalog_category": "doc",
                                "inventory_governance": True,
                            },
                        ],
                    }
                ),
                encoding="utf-8",
            )
            cls_p.clearRootPolicyCache()
            self.assertEqual(cls_p.rootModeBFiles(empty_root), ("AGENTS.md",))

    def test_rootCatalogFiles(self) -> None:
        """Filter root catalog tuples by doc and manifest categories."""
        cls_p = workspace.BaseWorkspacePaths
        cls_p.clearRootPolicyCache()
        self.assertEqual(
            cls_p.rootCatalogFiles("doc"),
            (
                ("AGENTS.md", "doc"),
                ("DESIGN.md", "doc"),
                ("DECISIONS.md", "doc"),
                ("WORKSPACE_CLI.md", "doc"),
                ("README.md", "doc"),
            ),
        )
        self.assertEqual(
            cls_p.root_catalog_files("manifest"),
            (
                ("Makefile", "manifest"),
                (".Makefile.inherit", "manifest"),
                ("Dockerfile", "manifest"),
                ("project_state.json", "manifest"),
            ),
        )

    def test_loadRootPolicy(self) -> None:
        """Fail closed on missing explicit policy files or malformed entries."""
        cls_p = workspace.BaseWorkspacePaths
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            with self.assertRaises(FileNotFoundError):
                cls_p.loadRootPolicy(policy_path=root / "missing.json")

            bad_cat = root / "bad_cat.json"
            bad_cat.write_text(
                json.dumps(
                    {
                        "schemaVersion": 1,
                        "files": [
                            {
                                "name": "AGENTS.md",
                                "mode_b_allowed": True,
                                "catalog_category": "bogus",
                                "inventory_governance": True,
                            }
                        ],
                    }
                ),
                encoding="utf-8",
            )
            with self.assertRaises(ValueError):
                cls_p.loadRootPolicy(policy_path=bad_cat)

            bad_name = root / "bad_name.json"
            bad_name.write_text(
                json.dumps(
                    {
                        "schemaVersion": 1,
                        "files": [
                            {
                                "name": "sub/AGENTS.md",
                                "mode_b_allowed": True,
                                "catalog_category": "doc",
                                "inventory_governance": True,
                            }
                        ],
                    }
                ),
                encoding="utf-8",
            )
            with self.assertRaises(ValueError):
                cls_p.load_root_policy(policy_path=bad_name)

            with self.assertRaises(ValueError):
                cls_p.rootCatalogFiles("invalid")

    def test_loadRootPolicy_coreFallback(self) -> None:
        """Load workspace_root_policy.json from core/data when core is active."""
        cls_p = workspace.BaseWorkspacePaths
        cls_p.clearRootPolicyCache()
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            pol = root / "core" / "data" / "workspace_root_policy.json"
            pol.parent.mkdir(parents=True, exist_ok=True)
            pol.write_text(
                json.dumps(
                    {
                        "schemaVersion": 1,
                        "files": [
                            {
                                "name": "AGENTS.md",
                                "mode_b_allowed": True,
                                "catalog_category": "doc",
                                "inventory_governance": True,
                            },
                            {
                                "name": "WORKSPACE_CLI.md",
                                "mode_b_allowed": True,
                                "catalog_category": "doc",
                                "inventory_governance": True,
                            },
                        ],
                    }
                ),
                encoding="utf-8",
            )
            self.assertEqual(
                cls_p.rootModeBFiles(root), ("AGENTS.md", "WORKSPACE_CLI.md")
            )


if __name__ == "__main__":
    unittest.main()
