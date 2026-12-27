"""Unit tests for mxy.common.workspace.RepoManifest."""

import json
import sys
import tempfile
import unittest
from pathlib import Path
import contextlib
import importlib.util
import io

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # RepoManifest  # noqa: E402


class TestRepoManifest(unittest.TestCase):
    """Verifies split public/local manifest loading, OPSEC routing, & 1..N scale."""

    @staticmethod
    def _seedCore(root: Path, projects: tuple[str, ...] = ("common",)) -> None:
        """Create formal project directory skeletons inside root."""
        for proj in projects:
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / proj / sub).mkdir(parents=True, exist_ok=True)

    def test_loadPublic(self) -> None:
        """Return empty defaults when missing and reject malformed JSON."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            manifest = workspace.RepoManifest(projects_root=root)
            self.assertEqual(manifest.loadPublic()["repos"], [])
            self.assertEqual(manifest.loadLocal()["repos"], [])

            bad_p = root / "config" / "repos.json"
            bad_p.parent.mkdir(parents=True, exist_ok=True)
            bad_p.write_text('{"schema_version": 1}', encoding="utf-8")
            with self.assertRaises(ValueError):
                manifest.loadPublic()

    def test_registerRepo_public(self) -> None:
        """Persist public repos in config/repos.json and block private leaks."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            manifest = workspace.RepoManifest(projects_root=root)
            reg = manifest.registerRepo(
                {
                    "id": "metaxy",
                    "dir": ".",
                    "owner": "metaesque",
                    "visibility": "public",
                    "package": "mxy.core",
                    "cli": ["mxy"],
                }
            )
            self.assertEqual(reg["source"], "public")
            self.assertEqual(reg["bundled_dirs"], ["common"])
            self.assertEqual(reg["target_bundled_dirs"], ["core"])
            self.assertTrue((root / "config" / "repos.json").is_file())
            self.assertFalse((root / "config" / "local" / "repos.json").exists())

            with self.assertRaises(ValueError):
                manifest.registerRepo(
                    {
                        "id": "privproj",
                        "dir": "privproj",
                        "owner": "otherowner",
                        "visibility": "private",
                    },
                    local=False,
                )
            with self.assertRaises(ValueError):
                manifest.registerRepo(
                    {
                        "id": "wrongowner",
                        "dir": "wrongowner",
                        "owner": "otherowner",
                        "visibility": "public",
                    },
                    local=False,
                )

    def test_registerRepo_private(self) -> None:
        """Route private repos to config/local/repos.json via Option-B symlink."""
        with tempfile.TemporaryDirectory() as td, tempfile.TemporaryDirectory() as ext:
            root = Path(td).resolve()
            ext_cfg = (Path(ext) / "local_cfg").resolve()
            ext_cfg.mkdir(parents=True, exist_ok=True)
            (root / "config").mkdir(parents=True, exist_ok=True)
            (root / "config" / "local").symlink_to(
                ext_cfg, target_is_directory=True
            )

            manifest = workspace.RepoManifest(projects_root=root)
            manifest.registerRepo(
                {
                    "id": "tasks",
                    "dir": "todo",
                    "target_dir": "tasks",
                    "owner": "metaesque",
                    "visibility": "public",
                    "ports": [7707],
                }
            )
            priv = manifest.registerRepo(
                {
                    "id": "venture",
                    "dir": "venture",
                    "owner": "privowner",
                    "visibility": "private",
                    "lfs_patterns": ["data/audio/*.m4a"],
                }
            )
            self.assertEqual(priv["source"], "local")
            self.assertEqual(priv["license"], "Proprietary")
            self.assertTrue((ext_cfg / "repos.json").is_file())
            pub_raw = (root / "config" / "repos.json").read_text(encoding="utf-8")
            self.assertFalse("venture" in pub_raw)
            self.assertFalse("privowner" in pub_raw)

            with self.assertRaises(ValueError):
                manifest.registerRepo(
                    {
                        "id": "tasks",
                        "dir": "tasks2",
                        "owner": "privowner",
                        "visibility": "private",
                    }
                )

    def test_listRepos_merge(self) -> None:
        """Merge public and local manifests and filter by visibility and presence."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            self._seedCore(root, ("common", "todo"))
            manifest = workspace.RepoManifest(projects_root=root)
            manifest.registerRepo(
                {"id": "metaxy", "dir": ".", "visibility": "public"}
            )
            manifest.registerRepo(
                {
                    "id": "tasks",
                    "dir": "todo",
                    "target_dir": "tasks",
                    "visibility": "public",
                }
            )
            manifest.registerRepo(
                {
                    "id": "media",
                    "dir": "metamedia",
                    "target_dir": "media",
                    "visibility": "public",
                }
            )
            manifest.registerRepo(
                {
                    "id": "venture",
                    "dir": "venture",
                    "owner": "privowner",
                    "visibility": "private",
                }
            )

            all_ids = [r["id"] for r in manifest.listRepos()]
            self.assertEqual(all_ids, ["metaxy", "tasks", "media", "venture"])
            pub_ids = [r["id"] for r in manifest.listRepos(visibility="public")]
            self.assertEqual(pub_ids, ["metaxy", "tasks", "media"])
            priv_ids = [r["id"] for r in manifest.listRepos(visibility="private")]
            self.assertEqual(priv_ids, ["venture"])
            pres_ids = [r["id"] for r in manifest.listRepos(present_only=True)]
            self.assertEqual(pres_ids, ["metaxy", "tasks"])

    def test_getRepo(self) -> None:
        """Resolve repositories by id, current dir, target_dir, and bundled core."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            manifest = workspace.RepoManifest(projects_root=root)
            manifest.registerRepo(
                {"id": "metaxy", "dir": ".", "visibility": "public"}
            )
            manifest.registerRepo(
                {
                    "id": "chatx",
                    "dir": "gemx",
                    "target_dir": "chatx",
                    "visibility": "public",
                }
            )
            for token in ("metaxy", ".", "common", "core"):
                hit = manifest.getRepo(token)
                self.assertIsNotNone(hit)
                assert hit is not None
                self.assertEqual(hit["id"], "metaxy")
            for token in ("chatx", "gemx"):
                hit = manifest.getRepo(token)
                self.assertIsNotNone(hit)
                assert hit is not None
                self.assertEqual(hit["id"], "chatx")
            self.assertIsNone(manifest.getRepo("unknown"))

    def test_unregisterRepo(self) -> None:
        """Remove registered entries cleanly while preserving local leak_policy."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            loc_p = root / "config" / "local" / "repos.json"
            loc_p.parent.mkdir(parents=True, exist_ok=True)
            loc_p.write_text(
                json.dumps(
                    {
                        "schema_version": 1,
                        "leak_policy": {"tier_a_path_tokens": ["sig_tok"]},
                        "repos": [
                            {
                                "id": "venture",
                                "dir": "venture",
                                "owner": "privowner",
                                "visibility": "private",
                            }
                        ],
                    }
                ),
                encoding="utf-8",
            )
            manifest = workspace.RepoManifest(projects_root=root)
            pol = manifest.loadLeakPolicy()
            self.assertIn("sig_tok", pol["tier_a_path_tokens"])
            self.assertIn("venture", pol["tier_a_path_tokens"])

            rem = manifest.unregisterRepo("venture")
            self.assertTrue(rem["removed"])
            self.assertEqual(rem["source"], "local")
            self.assertEqual(manifest.loadLocal()["repos"], [])
            self.assertEqual(
                manifest.loadLocal()["leak_policy"],
                {"tier_a_path_tokens": ["sig_tok"]},
            )
            miss = manifest.unregisterRepo("venture")
            self.assertFalse(miss["removed"])

    def test_loadLeakPolicy_exclude(self) -> None:
        """Exclude generic private repo slugs listed in tier_a_path_exclude."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            loc_p = root / "config" / "local" / "repos.json"
            loc_p.parent.mkdir(parents=True, exist_ok=True)
            loc_p.write_text(
                json.dumps(
                    {
                        "schema_version": 1,
                        "leak_policy": {
                            "tier_a_path_tokens": ["hcip"],
                            "tier_a_path_exclude": ["media"],
                        },
                        "repos": [
                            {
                                "id": "hcip",
                                "dir": "hcip",
                                "owner": "privowner",
                                "visibility": "private",
                            },
                            {
                                "id": "media",
                                "dir": "media",
                                "owner": "privowner",
                                "visibility": "private",
                            },
                        ],
                    }
                ),
                encoding="utf-8",
            )
            pol = workspace.RepoManifest(projects_root=root).loadLeakPolicy()
            self.assertIn("hcip", pol["tier_a_path_tokens"])
            self.assertNotIn("media", pol["tier_a_path_tokens"])
            self.assertEqual(pol["tier_a_path_exclude"], ["media"])

    def test_verifyScale(self) -> None:
        """Pass 1..N subsets with common/core only and flag public manifest leaks."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            self._seedCore(root, ("common",))
            manifest = workspace.RepoManifest(projects_root=root)
            manifest.registerRepo(
                {"id": "metaxy", "dir": ".", "visibility": "public"}
            )
            manifest.registerRepo(
                {
                    "id": "tasks",
                    "dir": "todo",
                    "target_dir": "tasks",
                    "visibility": "public",
                }
            )
            ok_res = manifest.verifyScale(strict_registered=True)
            self.assertTrue(ok_res["ok"], str(ok_res["errors"]))
            self.assertEqual(ok_res["present_ids"], ["metaxy"])
            self.assertEqual(ok_res["absent_optional_ids"], ["tasks"])

            self._seedCore(root, ("untracked_proj",))
            strict_res = manifest.verifyScale(strict_registered=True)
            self.assertFalse(strict_res["ok"])
            self.assertIn("untracked_proj", strict_res["unregistered_dirs"])

    def test_verifyScale_core(self) -> None:
        """Pass strict scale and presence checks when only core/ exists."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            self._seedCore(root, ("core", "tasks"))
            manifest = workspace.RepoManifest(projects_root=root)
            manifest.registerRepo(
                {"id": "metaxy", "dir": ".", "visibility": "public"}
            )
            manifest.registerRepo(
                {
                    "id": "tasks",
                    "dir": "tasks",
                    "target_dir": "tasks",
                    "visibility": "public",
                }
            )
            ok_res = manifest.verifyScale(strict_registered=True)
            self.assertTrue(ok_res["ok"], str(ok_res["errors"]))
            self.assertEqual(ok_res["present_ids"], ["metaxy", "tasks"])
            pres = [r["id"] for r in manifest.listRepos(present_only=True)]
            self.assertEqual(pres, ["metaxy", "tasks"])

    def test_flow_cli(self) -> None:
        """Exercise mxy_repos.py register, list, verify, audit, and unregister."""
        cli_path = Path(__file__).resolve().parents[5] / "bin" / "mxy_repos.py"
        spec = importlib.util.spec_from_file_location("wmc_repos_cli", cli_path)
        assert spec is not None and spec.loader is not None
        cli_mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cli_mod)

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            self._seedCore(root, ("common", "todo"))
            (root / ".gitignore").write_text(
                ".env\n/config/local\n/config/local/\n", encoding="utf-8"
            )
            (root / "todo" / ".gitignore").write_text(
                ".env\ndata/local\ndata/local/\n", encoding="utf-8"
            )
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                self.assertEqual(
                    cli_mod.runCli(
                        [
                            "register",
                            "--projects-root",
                            str(root),
                            "--id",
                            "metaxy",
                            "--dir",
                            ".",
                            "--visibility",
                            "public",
                            "--required",
                        ]
                    ),
                    0,
                )
                self.assertEqual(
                    cli_mod.runCli(
                        [
                            "register",
                            "--projects-root",
                            str(root),
                            "--id",
                            "tasks",
                            "--dir",
                            "todo",
                            "--target-dir",
                            "tasks",
                            "--port",
                            "7707",
                        ]
                    ),
                    0,
                )
                self.assertEqual(
                    cli_mod.runCli(
                        [
                            "register",
                            "--projects-root",
                            str(root),
                            "--id",
                            "venture",
                            "--dir",
                            "venture",
                            "--owner",
                            "privowner",
                            "--visibility",
                            "private",
                        ]
                    ),
                    0,
                )
                self.assertEqual(
                    cli_mod.runCli(
                        ["verify", "--strict-registered", "--projects-root", str(root)]
                    ),
                    0,
                )
                self.assertEqual(
                    cli_mod.runCli(
                        ["audit", "--strict", "--projects-root", str(root)]
                    ),
                    0,
                )
                list_buf = io.StringIO()
                with contextlib.redirect_stdout(list_buf):
                    self.assertEqual(
                        cli_mod.runCli(
                            ["list", "--json", "--projects-root", str(root)]
                        ),
                        0,
                    )
                listed = json.loads(list_buf.getvalue())
                self.assertEqual(listed["count"], 3)
                self.assertEqual(
                    cli_mod.runCli(
                        ["unregister", "venture", "--projects-root", str(root)]
                    ),
                    0,
                )

    def test_flow_status(self) -> None:
        """Exercise mxy_repos.py status across initialized and dirty nested repos."""
        import shutil
        import subprocess

        if shutil.which("git") is None:
            self.skipTest("git binary unavailable")
        cli_path = Path(__file__).resolve().parents[5] / "bin" / "mxy_repos.py"
        spec = importlib.util.spec_from_file_location("mxy_repos_st", cli_path)
        assert spec is not None and spec.loader is not None
        cli_mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cli_mod)

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            self._seedCore(root, ("core", "tasks"))
            manifest = workspace.RepoManifest(projects_root=root)
            manifest.registerRepo({"id": "metaxy", "dir": ".", "visibility": "public"})
            manifest.registerRepo({"id": "tasks", "dir": "tasks", "visibility": "public"})
            git_env = {
                "PATH": "/usr/bin:/bin:/opt/homebrew/bin:/usr/local/bin",
                "HOME": str(root),
                "GIT_AUTHOR_NAME": "Tester",
                "GIT_AUTHOR_EMAIL": "tester@example.com",
                "GIT_COMMITTER_NAME": "Tester",
                "GIT_COMMITTER_EMAIL": "tester@example.com",
            }
            subprocess.run(["git", "-C", str(root / "tasks"), "init", "-b", "main"], env=git_env, check=True, capture_output=True)
            (root / "tasks" / "README.md").write_text("# tasks\n", encoding="utf-8")
            subprocess.run(["git", "-C", str(root / "tasks"), "add", "README.md"], env=git_env, check=True, capture_output=True)
            subprocess.run(["git", "-C", str(root / "tasks"), "commit", "-m", "init"], env=git_env, check=True, capture_output=True)

            json_buf = io.StringIO()
            with contextlib.redirect_stdout(json_buf):
                rc = cli_mod.runCli(["status", "--json", "--projects-root", str(root)])
            self.assertEqual(rc, 0)
            payload = json.loads(json_buf.getvalue())
            self.assertEqual(payload["total_present"], 2)
            by_id = {r["id"]: r for r in payload["repos"]}
            self.assertFalse(by_id["metaxy"]["git"])
            self.assertTrue(by_id["tasks"]["git"])
            self.assertEqual(by_id["tasks"]["branch"], "main")
            self.assertEqual(by_id["tasks"]["dirty"], 0)


if __name__ == "__main__":
    unittest.main()
