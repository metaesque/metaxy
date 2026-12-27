"""Unit tests for mxy.core.workspace.PromptSyncEngine and sync_prompts.py."""

import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

from mxy.core import workspace  # PromptSyncEngine


PROJECTS_ROOT = Path(__file__).resolve().parents[6]
SYNC_CLI_PATH = PROJECTS_ROOT / "core" / "bin" / "sync_prompts.py"


def _loadSyncCli():
    spec = importlib.util.spec_from_file_location("sync_prompts_cli", SYNC_CLI_PATH)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestPromptSyncEngine(unittest.TestCase):
    """Verifies MV3 prompt catalog compilation, pruning, and attributions."""

    def _seedWorkspace(self, root: Path) -> Path:
        prompts_dir = root / "config" / "prompts"
        (prompts_dir / "snippets").mkdir(parents=True, exist_ok=True)
        (prompts_dir / "profiles").mkdir(parents=True, exist_ok=True)
        for proj in ("core", "chatx", "audio", "tasks"):
            (root / proj / "data").mkdir(parents=True, exist_ok=True)

        (prompts_dir / "snippets" / "inner_atom.md").write_text(
            "Surgical PATCH >= 12 KB.", encoding="utf-8"
        )
        (prompts_dir / "snippets" / "outer_rule.md").write_text(
            "Mode B Law: {{SNIPPET:inner_atom}}", encoding="utf-8"
        )
        (prompts_dir / "profiles" / "gemini_web.md").write_text(
            "# Gemini Web\n\n{{SNIPPET:inner_atom}}\n", encoding="utf-8"
        )
        (prompts_dir / "sample_flow.md").write_text(
            "# Sample Flow\n\n## Alpha Step\n\nRun {{TARGET}}.\n"
            "{{SNIPPET:outer_rule}}\n\n## Beta Step\n\n```markdown\n"
            "## Ignored Fence Heading\n```\nDone.\n",
            encoding="utf-8",
        )
        return prompts_dir

    def test_compileCatalog_expandsAndHashes(self) -> None:
        """Compiles nested snippets, profiles, and deterministic sha256_12s."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._seedWorkspace(root)
            eng = workspace.PromptSyncEngine(projects_root=root)
            cat = eng.compileCatalog(strict=True)

            self.assertEqual(cat["schema_version"], 1)
            self.assertEqual(len(cat["catalog_sha12"]), 12)
            flow = cat["prompts"]["sample_flow"]
            self.assertEqual(flow["rel_path"], "config/prompts/sample_flow.md")
            self.assertTrue(
                "Mode B Law: Surgical PATCH >= 12 KB." in flow["content"],
                f"Expanded snippet missing in {len(flow['content'])}B",
            )
            self.assertNotEqual(flow["sha256_12"], flow["raw_sha256_12"])
            self.assertEqual(
                cat["profiles"]["gemini_web"]["content"],
                "# Gemini Web\n\nSurgical PATCH >= 12 KB.\n",
            )

    def test_compileCatalog_strictMissingSnippet(self) -> None:
        """Fails closed in strict mode when a template cites a missing snippet."""
        cli = _loadSyncCli()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            prompts_dir = self._seedWorkspace(root)
            (prompts_dir / "broken.md").write_text(
                "Bad {{SNIPPET:missing_one}}\n", encoding="utf-8"
            )
            eng = workspace.PromptSyncEngine(projects_root=root)
            with self.assertRaises(KeyError):
                eng.compileCatalog(strict=True)
            chk = eng.checkTargets(only_projects=["chatx"])
            self.assertFalse(chk["ok"])
            self.assertTrue(
                any("missing_one" in err for err in chk["errors"]),
                f"Expected missing_one error in {chk['errors']!r}",
            )
            rc_apply = cli.runCli(
                ["--apply", "--target", "chatx", "--projects-root", str(root)]
            )
            self.assertEqual(rc_apply, 1)

    def test_extractSection_fenceSafeH2Lookup(self) -> None:
        """Extracts ATX H2 bodies while ignoring headings inside code fences."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._seedWorkspace(root)
            eng = workspace.PromptSyncEngine(projects_root=root)
            body = eng.compileCatalog()["prompts"]["sample_flow"]["content"]

            alpha = eng.extractSection(body, "Alpha Step")
            self.assertTrue("Run {{TARGET}}." in alpha)
            self.assertFalse("Beta Step" in alpha)

            beta = eng.extractSection(body, "Beta Step")
            self.assertTrue("## Ignored Fence Heading" in beta)
            self.assertTrue(beta.endswith("Done."))
            with self.assertRaises(KeyError):
                eng.extractSection(body, "Nonexistent Section")

    def test_syncTargets_checkAndAttributions(self) -> None:
        """Writes deterministic catalogs, verifies parity, and stamps todo."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._seedWorkspace(root)
            eng = workspace.PromptSyncEngine(projects_root=root)

            pre_chk = eng.checkTargets()
            self.assertFalse(pre_chk["ok"])

            res1 = eng.syncTargets()
            self.assertEqual(
                res1["written"],
                [
                    "chatx/data/prompts_catalog.json",
                    "audio/data/prompts_catalog.json",
                ],
            )
            post_chk = eng.checkTargets()
            self.assertTrue(post_chk["ok"], str(post_chk["errors"]))

            res2 = eng.syncTargets()
            self.assertEqual(res2["written"], [])
            self.assertEqual(len(res2["unchanged"]), 2)

            attr_file = root / "tasks" / "data" / "file_attributions.json"
            attr = json.loads(attr_file.read_text(encoding="utf-8"))
            gemx_meta = attr["files"]["chatx/data/prompts_catalog.json"]
            self.assertEqual(gemx_meta["writer_kind"], "sync_prompts")
            self.assertIsNone(gemx_meta["prev_sha256"])

    def test_pruneStaleFiles_backupsAndDryRun(self) -> None:
        """Prunes *.bak/*~ files and unreferenced retired snippets safely."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            prompts_dir = self._seedWorkspace(root)
            bak = prompts_dir / "sample_flow.md.bak"
            bak.write_text("old backup", encoding="utf-8")
            retired = prompts_dir / "snippets" / "telemetry_and_effort_gate.md"
            retired.write_text("retired prose", encoding="utf-8")
            pinned = (
                prompts_dir / "snippets" / "metaclaw_tooling_invariants.md"
            )
            pinned.write_text("still in SPRINT_PROMPT_TEMPLATES", encoding="utf-8")

            eng = workspace.PromptSyncEngine(projects_root=root)
            dry = eng.syncTargets(dry_run=True, prune_stale=True)
            self.assertIn("config/prompts/sample_flow.md.bak", dry["pruned"])
            self.assertIn(
                "config/prompts/snippets/telemetry_and_effort_gate.md",
                dry["pruned"],
            )
            self.assertTrue(bak.is_file())
            self.assertTrue(retired.is_file())

            live = eng.syncTargets(dry_run=False, prune_stale=True)
            self.assertFalse(bak.is_file())
            self.assertFalse(retired.is_file())
            self.assertTrue(pinned.is_file())
            self.assertEqual(len(live["pruned"]), 2)

    def test_flow_syncPromptsCliEndToEnd(self) -> None:
        """Exercises sync_prompts.py CLI --apply, --target, and --check."""
        cli = _loadSyncCli()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            prompts_dir = self._seedWorkspace(root)
            (prompts_dir / "stale.md.bak").write_text("bak", encoding="utf-8")

            rc_fail = cli.runCli(
                ["--check", "--target", "chatx", "--projects-root", str(root)]
            )
            self.assertEqual(rc_fail, 1)

            rc_apply = cli.runCli(
                [
                    "--apply",
                    "--target",
                    "chatx",
                    "--projects-root",
                    str(root),
                ]
            )
            self.assertEqual(rc_apply, 0)
            self.assertEqual(
                cli.runCli(
                    [
                        "--check",
                        "--disallow-backups",
                        "--target",
                        "chatx",
                        "--projects-root",
                        str(root),
                    ]
                ),
                1,
            )
            self.assertEqual(
                cli.runCli(
                    [
                        "--apply",
                        "--prune",
                        "--target",
                        "chatx",
                        "--projects-root",
                        str(root),
                    ]
                ),
                0,
            )
            self.assertEqual(
                cli.runCli(
                    [
                        "--check",
                        "--disallow-backups",
                        "--target",
                        "chatx",
                        "--projects-root",
                        str(root),
                    ]
                ),
                0,
            )

    def test_compileCatalog_projects(self) -> None:
        """Includes public project data/prompts and excludes private repos."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._seedWorkspace(root)
            manifest = workspace.RepoManifest(projects_root=root)
            manifest.registerRepo(
                {"id": "mail", "dir": "mail", "visibility": "public"}
            )
            manifest.registerRepo(
                {
                    "id": "hcip",
                    "dir": "hcip",
                    "owner": "metawade",
                    "visibility": "private",
                }
            )

            mail_p = root / "mail" / "data" / "prompts"
            (mail_p / "snippets").mkdir(parents=True, exist_ok=True)
            (mail_p / "snippets" / "mail_rule.md").write_text(
                "Zero synthetic footers.", encoding="utf-8"
            )
            (mail_p / "seed_mail_flow.md").write_text(
                "Mail Flow: {{SNIPPET:mail_rule}}\n", encoding="utf-8"
            )

            hcip_p = root / "hcip" / "data" / "prompts"
            (hcip_p / "snippets").mkdir(parents=True, exist_ok=True)
            (hcip_p / "snippets" / "hcip_secret_snip.md").write_text(
                "Private venture taxonomy.", encoding="utf-8"
            )
            (hcip_p / "seed_hcip_secret.md").write_text(
                "Secret: {{SNIPPET:hcip_secret_snip}}\n", encoding="utf-8"
            )

            eng = workspace.PromptSyncEngine(projects_root=root)
            cat = eng.compileCatalog(strict=True)
            self.assertIn("seed_mail_flow", cat["prompts"])
            self.assertEqual(
                cat["prompts"]["seed_mail_flow"]["rel_path"],
                "mail/data/prompts/seed_mail_flow.md",
            )
            self.assertTrue(
                "Zero synthetic footers."
                in cat["prompts"]["seed_mail_flow"]["content"]
            )
            self.assertNotIn("seed_hcip_secret", cat["prompts"])
            self.assertNotIn("hcip_secret_snip", cat["snippets"])


if __name__ == "__main__":
    unittest.main()
