"""Unit tests for mxy.core.workspace.PromptLoader."""

import importlib
import os
import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # noqa: E402


class TestPromptLoader(unittest.TestCase):
    """Verify snippet expansion, cycle guards, single-pass vars, & filters."""

    def test_computeSha12Text_and_normalizeStem(self) -> None:
        """Verify SHA-12 digest helper, stem normalization, and top shims."""
        cls_l = workspace.PromptLoader
        top_pkg = importlib.import_module("mxy.core")
        legacy_mod = importlib.import_module("mxy.core.PromptLoader")
        self.assertIs(cls_l, top_pkg.PromptLoader)
        self.assertIs(cls_l, legacy_mod.PromptLoader)
        self.assertEqual(len(cls_l.computeSha12Text("abc")), 12)
        self.assertEqual(
            cls_l.computeSha12Text("abc"), cls_l.compute_sha12_text("abc")
        )
        self.assertEqual(cls_l.normalizeStem("  gate.md "), "gate")
        self.assertEqual(cls_l.normalize_stem("gate"), "gate")

    def test_isIgnoredPromptFile_and_loadSnippets(self) -> None:
        """Ignore Emacs locks, backups, and hidden files when loading."""
        cls_l = workspace.PromptLoader
        self.assertTrue(cls_l.isIgnoredPromptFile(".#lock.md"))
        self.assertTrue(cls_l.isIgnoredPromptFile("#autosave.md#"))
        self.assertTrue(cls_l.isIgnoredPromptFile("backup.md~"))
        self.assertTrue(cls_l.is_ignored_prompt_file("stale.md.bak"))
        self.assertFalse(cls_l.isIgnoredPromptFile("valid_rule.md"))

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            snippets_dir = root / "config" / "prompts" / "snippets"
            snippets_dir.mkdir(parents=True)
            (snippets_dir / "clean.md").write_text("Rule A", encoding="utf-8")
            os.symlink("missing_target", snippets_dir / ".#clean.md")
            (snippets_dir / "old.md.bak").write_text("stale", encoding="utf-8")
            loader = cls_l(projects_root=root)
            self.assertEqual(loader.loadSnippets(), {"clean": "Rule A"})

    def test_loadAllPrompts_and_renderPrompt(self) -> None:
        """Expand nested snippets and perform single-pass variable hydration."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            prompts_dir = root / "config" / "prompts"
            snippets_dir = prompts_dir / "snippets"
            snippets_dir.mkdir(parents=True)

            (snippets_dir / "leaf_rule.md").write_text(
                "Emit complete [FILE:...] blocks inside {{FIVE_TICKS}}text.",
                encoding="utf-8",
            )
            (snippets_dir / "outer_gate.md").write_text(
                "Gate Header -> {{SNIPPET:leaf_rule.md}}",
                encoding="utf-8",
            )
            (prompts_dir / "sprint_repair_syntax.md").write_text(
                "[{{GEAR}}]\nBatch {{BATCH_ID}} Errors:\n"
                "{{ERRORS}}\n{{SNIPPET:outer_gate}}\n",
                encoding="utf-8",
            )
            os.symlink(
                "nonexistent_lock_target",
                prompts_dir / ".#sprint_repair_syntax.md",
            )
            (prompts_dir / "#autosave.md#").write_text("auto", encoding="utf-8")
            (prompts_dir / "backup.md~").write_text("tilde", encoding="utf-8")

            loader = workspace.PromptLoader(projects_root=root)
            catalog = loader.loadAllPrompts()
            self.assertTrue(catalog["ok"])
            self.assertEqual(catalog["prompts_dir"], "config/prompts")
            self.assertEqual(
                set(catalog["prompts"].keys()), {"sprint_repair_syntax"}
            )
            self.assertEqual(
                set(catalog["snippets"].keys()), {"leaf_rule", "outer_gate"}
            )

            raw_loaded = catalog["prompts"]["sprint_repair_syntax"]["content"]
            self.assertTrue("Gate Header -> Emit complete" in raw_loaded)
            self.assertTrue("{{BATCH_ID}}" in raw_loaded)
            self.assertTrue("{{FIVE_TICKS}}" in raw_loaded)
            self.assertTrue(
                "{{BATCH_ID}}" in loader.readPromptTemplate("sprint_repair_syntax")
            )

            rendered = loader.renderPrompt(
                "sprint_repair_syntax",
                variables={
                    "GEAR": "MED",
                    "BATCH_ID": "2A",
                    "ERRORS": (
                        "SyntaxError near {{UNRESOLVED_VAR}} "
                        "and {{SNIPPET:outer_gate}}"
                    ),
                },
                strict=True,
            )
            self.assertTrue(rendered.startswith("[MED]\nBatch 2A Errors:"))
            self.assertTrue(
                "SyntaxError near {{UNRESOLVED_VAR}} and {{SNIPPET:outer_gate}}"
                in rendered
            )
            self.assertTrue(("`" * 5 + "text.") in rendered)

    def test_expandSnippets_and_hydrateTemplate(self) -> None:
        """Enforce snippet cycle guards, strict key checks, and fallbacks."""
        cls_l = workspace.PromptLoader
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            snippets_dir = root / "config" / "prompts" / "snippets"
            snippets_dir.mkdir(parents=True)
            (snippets_dir / "cyc_a.md").write_text(
                "A({{SNIPPET:cyc_b}})", encoding="utf-8"
            )
            (snippets_dir / "cyc_b.md").write_text(
                "B({{SNIPPET:cyc_a}})", encoding="utf-8"
            )

            loader = cls_l(projects_root=root)
            non_strict = loader.expandSnippets(
                "Start {{SNIPPET:cyc_a}}", strict=False
            )
            self.assertEqual(non_strict, "Start A(B({{SNIPPET:cyc_a}}))")

            with self.assertRaises(ValueError):
                loader.expandSnippets("Start {{SNIPPET:cyc_a}}", strict=True)
            with self.assertRaises(KeyError):
                loader.expand_snippets("{{SNIPPET:does_not_exist}}", strict=True)
            with self.assertRaises(KeyError):
                cls_l.hydrateTemplate(
                    "Hello {{MISSING_KEY}}", variables={}, strict=True
                )

            fallback = loader.render_prompt(
                "missing_prompt",
                variables={"ROUND": 2},
                default_template="Round {{ROUND}} fallback",
            )
            self.assertEqual(fallback, "Round 2 fallback")

            with self.assertRaises(FileNotFoundError):
                loader.renderPrompt("missing_prompt", strict=True)

    def test_readPromptTemplate_fallback(self) -> None:
        """Resolve <project>/data/prompts fallbacks with root precedence."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            root_p = root / "config" / "prompts"
            (root_p / "snippets").mkdir(parents=True)
            proj_p = root / "hcip" / "data" / "prompts"
            (proj_p / "snippets").mkdir(parents=True)

            (root_p / "snippets" / "shared_snip.md").write_text(
                "RootSnippet", encoding="utf-8"
            )
            (proj_p / "snippets" / "shared_snip.md").write_text(
                "ProjOverrideIgnored", encoding="utf-8"
            )
            (proj_p / "snippets" / "proj_only.md").write_text(
                "VentureRule", encoding="utf-8"
            )
            (root_p / "collision.md").write_text(
                "RootWins", encoding="utf-8"
            )
            (proj_p / "collision.md").write_text(
                "ProjectLoses", encoding="utf-8"
            )
            (proj_p / "seed_venture_flow.md").write_text(
                "[{{GEAR}}] {{SNIPPET:shared_snip}} + {{SNIPPET:proj_only}}",
                encoding="utf-8",
            )

            loader = workspace.PromptLoader(projects_root=root)
            self.assertEqual(
                loader.readPromptTemplate("collision", strict=True),
                "RootWins",
            )
            rendered = loader.renderPrompt(
                "seed_venture_flow", variables={"GEAR": "HIGH"}, strict=True
            )
            self.assertEqual(rendered, "[HIGH] RootSnippet + VentureRule")

            all_p = loader.loadAllPrompts()
            self.assertEqual(
                all_p["prompts"]["collision"]["rel_path"],
                "config/prompts/collision.md",
            )
            self.assertEqual(
                all_p["prompts"]["seed_venture_flow"]["rel_path"],
                "hcip/data/prompts/seed_venture_flow.md",
            )


if __name__ == "__main__":
    unittest.main()
