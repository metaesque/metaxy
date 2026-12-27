"""Unit tests for mxy.core.workspace.ProjectVersionManager."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Sequence

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # noqa: E402


class TestProjectVersionManager(unittest.TestCase):
    """Verify project.json manifests, lockstep parity, git deltas, and tags."""

    def _scaffold_workspace(self, root: Path) -> None:
        """Create synthetic common, todo, gemx, and alpha formal projects."""
        for proj in ("core", "tasks", "chatx", "alpha"):
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / proj / sub).mkdir(parents=True, exist_ok=True)
            (root / proj / "docs" / "AGENTS.md").write_text(
                f"# {proj} directives\n", encoding="utf-8"
            )

        bridge_py = (
            root / "tasks" / "lib" / "python" / "mxy" / "tasks" / "HodoBridgeHandler.py"
        )
        bridge_py.parent.mkdir(parents=True, exist_ok=True)
        bridge_py.write_text(
            'class HodoBridgeHandler:\n    BRIDGE_VERSION = "1.13.26"\n',
            encoding="utf-8",
        )
        gemx_cfg = (
            root / "chatx" / "lib" / "javascript" / "mxy" / "chatx" / "GemxConfig.js"
        )
        gemx_cfg.parent.mkdir(parents=True, exist_ok=True)
        gemx_cfg.write_text(
            "export class GemxConfig {\n"
            '  static FALLBACK_VERSION = "1.13.26";\n'
            '  static _HIST = (GemxConfig.FALLBACK_VERSION = "1.13.0");\n'
            "  static syncVersion1132() {\n"
            '    GemxConfig.FALLBACK_VERSION = "1.13.26";\n'
            "    return GemxConfig.FALLBACK_VERSION;\n"
            "  }\n"
            "}\n",
            encoding="utf-8",
        )
        for rel in (
            "chatx/manifest.json",
            "chatx/package.json",
            "chatx/data/gemx_defaults.json",
        ):
            target = root / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(
                json.dumps({"name": rel, "version": "1.13.26"}, indent=2) + "\n",
                encoding="utf-8",
            )

    def _git(self, root: Path, args: Sequence[str]) -> None:
        """Run a git setup command inside a temporary test repository."""
        proc = subprocess.run(
            ["git", "-C", str(root), *args],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, msg=f"{args}: {proc.stderr}")

    def test_parseSemver(self) -> None:
        """Verify SemVer parsing accepts X.Y.Z / vX.Y.Z and rejects malformed."""
        mgr_cls = workspace.ProjectVersionManager
        self.assertEqual(mgr_cls.parseSemver("1.13.27"), (1, 13, 27))
        self.assertEqual(mgr_cls.parse_semver("v0.4.9"), (0, 4, 9))
        self.assertIsNone(mgr_cls.parseSemver("1.13"))
        self.assertIsNone(mgr_cls.parseSemver("1.13.27-rc1"))
        self.assertIsNone(mgr_cls.parseSemver(""))

    def test_manifestPath_and_loadManifest(self) -> None:
        """Verify default manifest synthesis and slug containment guards."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            mgr = workspace.ProjectVersionManager(projects_root=root)

            alpha_def = mgr.loadManifest("alpha")
            self.assertFalse(alpha_def["exists"])
            self.assertEqual(alpha_def["version"], "0.1.0")
            self.assertEqual(alpha_def["tag_prefix"], "alpha-v")
            self.assertEqual(alpha_def["changelog"], "alpha/docs/CHANGELOG.md")
            self.assertEqual(
                mgr.manifestPath("alpha"), root / "alpha" / "project.json"
            )

            with self.assertRaises(ValueError):
                mgr.manifestPath("../escape")
            with self.assertRaises(FileNotFoundError):
                mgr.load_manifest("unknown_proj")

    def test_initManifest_and_readTargetVersions(self) -> None:
        """Verify atomic project.json creation and target version reads."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            mgr = workspace.ProjectVersionManager(projects_root=root)

            created = mgr.initManifest("alpha", version="0.2.0")
            self.assertTrue(created["exists"])
            self.assertEqual(created["version"], "0.2.0")
            self.assertEqual(created["manifest_rel_path"], "alpha/project.json")
            self.assertEqual(created["changelog"], "alpha/docs/CHANGELOG.md")

            preserved = mgr.init_manifest("alpha", version="0.9.0", overwrite=False)
            self.assertEqual(preserved["version"], "0.2.0")
            self.assertEqual(
                mgr.readTargetVersions("alpha"), {"alpha/project.json": "0.2.0"}
            )
            self.assertEqual(len(mgr.read_target_versions("tasks")), 5)

    def test_checkProjectVersion_and_bumpVersion(self) -> None:
        """Verify 5-file lockstep parity, historical preservation, and group bump."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            mgr = workspace.ProjectVersionManager(projects_root=root)

            chk = mgr.checkProjectVersion("tasks", expected_version="1.13.26")
            self.assertTrue(chk["ok"])
            self.assertEqual(len(chk["targets"]), 5)

            for proj in ("core", "tasks", "chatx"):
                mgr.initManifest(proj, version="1.13.26")
            c_path = root / "core" / "project.json"
            c_obj = json.loads(c_path.read_text(encoding="utf-8"))
            c_obj["lockstep_group"] = "metaclaw_core"
            c_path.write_text(json.dumps(c_obj, indent=2) + "\n", encoding="utf-8")

            res = mgr.bumpVersion("tasks", "1.13.27", create_manifest=True)
            self.assertTrue(res["ok"])
            self.assertEqual(res["version"], "1.13.27")
            for expected_rel in (
                "tasks/project.json",
                "chatx/project.json",
                "core/project.json",
                "tasks/lib/python/mxy/tasks/HodoBridgeHandler.py",
                "chatx/lib/javascript/mxy/chatx/GemxConfig.js",
                "chatx/manifest.json",
                "chatx/package.json",
                "chatx/data/gemx_defaults.json",
            ):
                self.assertTrue(expected_rel in res["updated_files"])

            self.assertTrue(mgr.checkProjectVersion("tasks", "1.13.27")["ok"])
            self.assertTrue(mgr.check_project_version("chatx", "1.13.27")["ok"])
            self.assertTrue(mgr.checkProjectVersion("core", "1.13.27")["ok"])

            gemx_src = (
                root / "chatx/lib/javascript/mxy/chatx/GemxConfig.js"
            ).read_text(encoding="utf-8")
            self.assertTrue('static FALLBACK_VERSION = "1.13.27";' in gemx_src)
            self.assertTrue('GemxConfig.FALLBACK_VERSION = "1.13.0"' in gemx_src)
            self.assertTrue('GemxConfig.FALLBACK_VERSION = "1.13.27";' in gemx_src)

    def test_latestGitTag_and_buildPreflightReport(self) -> None:
        """Verify SemVer tag sorting, git delta, and staged preflight Markdown."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            self._git(root, ["init"])
            self._git(root, ["config", "user.email", "dev@example.com"])
            self._git(root, ["config", "user.name", "WMC Test"])

            mgr = workspace.ProjectVersionManager(projects_root=root)
            mgr.initManifest("alpha", version="0.1.9")
            (root / "CHANGELOG.md").write_text("# Root Legacy\n", encoding="utf-8")
            (root / "alpha" / "docs" / "CHANGELOG.md").write_text(
                "# Alpha Changelog\n\n## 0.1.9\n\n- Initial baseline.\n",
                encoding="utf-8",
            )
            self._git(root, ["add", "."])
            self._git(root, ["commit", "-m", "chore(alpha): seed v0.1.9"])
            self._git(root, ["tag", "-a", "alpha-v0.1.9", "-m", "Release 0.1.9"])

            mgr.bumpVersion("alpha", "0.1.10")
            self._git(root, ["add", "alpha/project.json"])
            self._git(root, ["commit", "-m", "chore(alpha): bump v0.1.10"])

            with self.assertRaises(PermissionError):
                mgr.createReleaseTag("alpha", confirm=False)

            tag_res = mgr.createReleaseTag(
                "alpha", message="Cut alpha v0.1.10", confirm=True
            )
            self.assertEqual(tag_res["tag"], "alpha-v0.1.10")
            self.assertEqual(mgr.latestGitTag("alpha"), "alpha-v0.1.10")

            (root / "alpha" / "lib" / "mod.py").write_text("VALUE = 42\n", encoding="utf-8")
            self._git(root, ["add", "alpha/lib/mod.py"])
            self._git(root, ["commit", "-m", "feat(alpha): add mod.py"])
            (root / "alpha" / "docs" / "DESIGN.md").write_text("# Alpha Design\n", encoding="utf-8")
            delta = mgr.computeGitDelta("alpha")
            self.assertEqual(delta["commit_count"], 1)
            self.assertTrue(delta["dirty"])

            staged = mgr.stagePreflightReport("alpha")
            self.assertTrue(staged["report"]["ok"])
            self.assertEqual(staged["rel_path"], "tasks/data/.packs/version_preflight_alpha.md")
            self.assertTrue(staged["abs_path"].is_file())
            md = staged["markdown"]
            self.assertTrue(chr(96) not in md and all(len(ln) <= 80 for ln in md.splitlines()))
            self.assertTrue("Latest Git Tag: alpha-v0.1.10" in md and "Commits Since Tag: 1" in md)
            ctx_files = staged["report"]["existing_context_files"]
            self.assertIn("alpha/docs/CHANGELOG.md", ctx_files)
            self.assertNotIn("CHANGELOG.md", ctx_files)

            mgr.bump_version("alpha", "0.2.0")
            with self.assertRaises(ValueError):
                mgr.createReleaseTag("alpha", confirm=True, allow_dirty=False)

    def test_createReleaseTag_offline_fallback(self) -> None:
        """Verify graceful offline fallback when git runner returns non-zero."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)

            def fake_git(
                argv: Sequence[str], _cwd: Path
            ) -> subprocess.CompletedProcess[str]:
                return subprocess.CompletedProcess(list(argv), 128, "", "not a repo")

            mgr = workspace.ProjectVersionManager(
                projects_root=root, git_runner=fake_git
            )
            self.assertIsNone(mgr.latestGitTag("alpha"))
            delta = mgr.compute_git_delta("alpha")
            self.assertFalse(delta["git_available"])
            self.assertEqual(delta["commit_count"], 0)
            with self.assertRaises(RuntimeError):
                mgr.create_release_tag("alpha", confirm=True)


if __name__ == "__main__":
    unittest.main()
