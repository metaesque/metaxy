"""Unit tests for mxy.core.workspace.PublicLeakAuditor."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # PublicLeakAuditor, RepoManifest  # noqa: E402


class TestPublicLeakAuditor(unittest.TestCase):
    """Verifies Tier A OPSEC blocks, local seams, Tier B warnings, & strict mode."""

    @staticmethod
    def _seedWorkspace(root: Path) -> workspace.RepoManifest:
        """Initialize a clean two-repo public + local fixture workspace."""
        for proj in ("core", "tasks", "media", "venture"):
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / proj / sub).mkdir(parents=True, exist_ok=True)
        (root / ".gitignore").write_text(
            ".env\n.env.*\n!.env.example\n/config/local\n/config/local/\n",
            encoding="utf-8",
        )
        for proj in ("tasks", "media"):
            (root / proj / ".gitignore").write_text(
                ".env\ndata/local\ndata/local/\n", encoding="utf-8"
            )
        manifest = workspace.RepoManifest(projects_root=root)
        manifest.registerRepo({"id": "metaxy", "dir": ".", "visibility": "public"})
        manifest.registerRepo(
            {"id": "tasks", "dir": "tasks", "target_dir": "tasks", "visibility": "public"}
        )
        manifest.registerRepo(
            {"id": "media", "dir": "media", "target_dir": "media", "visibility": "public"}
        )
        loc_p = root / "config" / "local" / "repos.json"
        loc_p.parent.mkdir(parents=True, exist_ok=True)
        loc_p.write_text(
            json.dumps(
                {
                    "schema_version": 1,
                    "leak_policy": {
                        "tier_a_owners": ["privowner"],
                        "tier_a_path_tokens": ["privsig"],
                        "tier_b_tokens": ["AcornVentures", "adultsite_tok"],
                    },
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
        return manifest

    def test_auditRepo_clean(self) -> None:
        """Pass clean public repositories while skipping private repositories."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            manifest = self._seedWorkspace(root)
            (root / "AGENTS.md").write_text("# Clean Agents\n", encoding="utf-8")
            (root / "core" / "lib" / "Mod.py").write_text("X = 1\n", encoding="utf-8")
            (root / "tasks" / ".env.example").write_text("PORT=7707\n", encoding="utf-8")
            (root / "venture" / "lib" / "Secret.py").write_text(
                "KEY = 'ghp_" + "A" * 28 + "'\n", encoding="utf-8"
            )

            auditor = workspace.PublicLeakAuditor(projects_root=root, manifest=manifest)
            priv_res = auditor.auditRepo("venture", strict=True)
            self.assertTrue(priv_res["ok"])
            self.assertTrue(priv_res["skipped_private"])

            all_res = auditor.auditRepos(strict=True)
            self.assertTrue(all_res["ok"], auditor.formatReport(all_res))
            self.assertEqual(all_res["audited_repos"], ["metaxy", "tasks", "media"])
            self.assertEqual(all_res["tier_a_count"], 0)
            self.assertEqual(all_res["tier_b_count"], 0)

    def test_auditRepo_tierA(self) -> None:
        """Hard-fail Tier A secrets, .env, cookie vaults, >2MB blobs, and venture paths."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            manifest = self._seedWorkspace(root)
            (root / "tasks" / "lib" / "Leak.py").write_text(
                "TOK = 'ghp_" + "B" * 26 + "'\n", encoding="utf-8"
            )
            (root / "tasks" / "data" / "yt_cookies.txt").write_text(
                "# Netscape HTTP Cookie File\n", encoding="utf-8"
            )
            (root / "tasks" / "lib" / "venture_client.py").write_text(
                "X = 1\n", encoding="utf-8"
            )
            (root / "tasks" / "data" / "privsig_01.png").write_bytes(b"png")
            (root / "tasks" / "data" / "huge.bin").write_bytes(b"\x00" * 1024)

            auditor = workspace.PublicLeakAuditor(
                projects_root=root, manifest=manifest, max_file_bytes=512
            )
            res = auditor.auditRepo("tasks", strict=False)
            self.assertFalse(res["ok"])
            codes = {f["code"] for f in res["tier_a"]}
            self.assertIn("TIER_A_GITHUB_TOKEN", codes)
            self.assertIn("TIER_A_BLOCKED_SECRET_PATH", codes)
            self.assertIn("TIER_A_PRIVATE_VENTURE_PATH", codes)
            self.assertIn("TIER_A_OVERSIZED_BINARY", codes)

    def test_auditRepo_seam(self) -> None:
        """Hard-fail Tier A when config/local or data/local lacks gitignore coverage."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            manifest = self._seedWorkspace(root)
            (root / ".gitignore").write_text(".env\n", encoding="utf-8")
            (root / "tasks" / ".gitignore").write_text(".env\n", encoding="utf-8")

            auditor = workspace.PublicLeakAuditor(projects_root=root, manifest=manifest)
            res = auditor.auditRepos(repo_ids=["metaxy", "tasks"], strict=False)
            self.assertFalse(res["ok"])
            seams = [
                f["rel_path"]
                for f in res["tier_a"]
                if f["code"] == "TIER_A_UNIGNORED_LOCAL_SEAM"
            ]
            self.assertEqual(seams, ["config/local", "tasks/data/local"])

    def test_auditRepos_strict(self) -> None:
        """Report Tier B scrub items as advisory by default and fail under strict."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            manifest = self._seedWorkspace(root)
            (root / "config" / "prompts").mkdir(parents=True, exist_ok=True)
            (root / "config" / "prompts" / "venture_gate.md").write_text(
                "Contact owner@personaldomain.ca for AcornVentures.\n",
                encoding="utf-8",
            )
            (root / "tasks" / "docs" / "INVENTORY.md").write_text(
                "# Inventory: /Us" + "ers/jdoe/src/todo\n", encoding="utf-8"
            )
            (root / "tasks" / "tests" / "TestSites.py").write_text(
                "SITE = 'adultsite_tok'\nPATH = '/Us" + "ers/jdoe/private/'\n",
                encoding="utf-8",
            )
            ov = root / "media" / "data" / "_overlays" / "sample" / "item.json"
            ov.parent.mkdir(parents=True, exist_ok=True)
            ov.write_text('{"owner": "realperson@personalmail.com"}\n', encoding="utf-8")
            (root / "media" / "lib" / "Extractor.py").write_text(
                "CATEGORY = 'ns" + "fw'\n", encoding="utf-8"
            )

            auditor = workspace.PublicLeakAuditor(projects_root=root, manifest=manifest)
            advisory = auditor.auditRepos(strict=False)
            self.assertTrue(advisory["ok"])
            self.assertEqual(advisory["tier_a_count"], 0)
            b_codes = {f["code"] for f in advisory["tier_b"]}
            self.assertIn("TIER_B_PROMPT_VENTURE_FILE", b_codes)
            self.assertIn("TIER_B_PERSONAL_EMAIL_DEFAULT", b_codes)
            self.assertIn("TIER_B_LOCAL_POLICY_TOKEN", b_codes)
            self.assertIn("TIER_B_INVENTORY_ABS_HEADER", b_codes)
            self.assertIn("TIER_B_HOST_HOME_PATH", b_codes)
            self.assertIn("TIER_B_OVERLAY_EMAIL", b_codes)
            self.assertIn("TIER_B_NSFW_ARTIFACT", b_codes)

            strict_res = auditor.auditRepos(strict=True)
            self.assertFalse(strict_res["ok"])
            report = auditor.formatReport(strict_res)
            self.assertTrue(
                "[FAIL] PublicLeakAuditor (strict)" in report,
                f"Unexpected report header in {len(report)}B",
            )

    def test_auditRepo_deferred(self) -> None:
        """Match CamelCase venture names, ignore substrings, and gate deferred paths."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            manifest = self._seedWorkspace(root)
            loc_p = root / "config" / "local" / "repos.json"
            loc_doc = json.loads(loc_p.read_text(encoding="utf-8"))
            loc_doc["leak_policy"]["tier_a_path_tokens"] = ["hays", "privsig"]
            loc_doc["leak_policy"]["tier_b_deferred_paths"] = [
                "tasks/tests/TestVentureExporter.py"
            ]
            loc_p.write_text(json.dumps(loc_doc), encoding="utf-8")

            (root / "tasks" / "lib" / "HaystackSearch.py").write_text(
                "OK = 1\n", encoding="utf-8"
            )
            (root / "tasks" / "tests" / "TestVentureExporter.py").write_text(
                "OK = 2\n", encoding="utf-8"
            )

            auditor = workspace.PublicLeakAuditor(
                projects_root=root, manifest=manifest
            )
            adv = auditor.auditRepo("tasks", strict=False)
            self.assertTrue(adv["ok"], auditor.formatReport(adv))
            self.assertEqual(adv["tier_a"], [])
            self.assertEqual(
                [f["code"] for f in adv["tier_b"]],
                ["TIER_B_DEFERRED_VENTURE_PATH"],
            )

            strict_res = auditor.auditRepo("tasks", strict=True)
            self.assertFalse(strict_res["ok"])

            (root / "tasks" / "tests" / "TestUndeclaredVenture.py").write_text(
                "BAD = 1\n", encoding="utf-8"
            )
            undeclared = auditor.auditRepo("tasks", strict=False)
            self.assertFalse(undeclared["ok"])
            self.assertEqual(
                [f["rel_path"] for f in undeclared["tier_a"]],
                ["tasks/tests/TestUndeclaredVenture.py"],
            )


if __name__ == "__main__":
    unittest.main()
