"""Unit tests for mxy.core.workspace.BacktickPolicy Option B typography gate."""

from pathlib import Path
import sys
import tempfile
import unittest

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # BacktickPolicy, ProjectPromptRegistry, PromptDryVerifier  # noqa: E402


class TestBacktickPolicy(unittest.TestCase):
    """Verify multi-token CLI/query allowance, single-token ban, and 3% cap."""

    def test_isAllowedSpan_multi(self) -> None:
        """Allow space-bearing multi-token CLI invocations and literal queries."""
        bp = workspace.BacktickPolicy
        for allowed in (
            "mxy sprint list -n 10",
            "make -C agent models",
            "remain unpromoted",
            "Promote .* Staged",
            "@@ replace Class.method",
        ):
            self.assertTrue(bp.isAllowedSpan(allowed), allowed)

    def test_isAllowedSpan_single(self) -> None:
        """Reject single-token file paths, symbols, flags, and bare words."""
        bp = workspace.BacktickPolicy
        for rejected in (
            "",
            "   ",
            "a b"[0:1],
            "AGENTS.md",
            "hcip/docs/INVENTORY.md",
            "SprintController",
            "GcalSyncer.sync_tasks",
            "--dry-run",
            "merge_quarantine=true",
            "list",
        ):
            self.assertFalse(bp.isAllowedSpan(rejected), rejected)

    def test_inspectLine_unmatched(self) -> None:
        """Flag single-token spans and unmatched or empty backtick delimiters."""
        bp = workspace.BacktickPolicy
        tick = chr(96)
        ok_ln = f"Please execute {tick}mxy sprint list -n 10{tick} and share output."
        self.assertEqual(bp.inspectLine("doc.md", 4, ok_ln), [])

        bad_single = f"Attach the {tick}hcip/docs/INVENTORY.md{tick} file."
        v_single = bp.inspectLine("doc.md", 7, bad_single)
        self.assertEqual(len(v_single), 1)
        self.assertEqual(v_single[0]["code"], "INLINE_BACKTICK_FORBIDDEN")
        self.assertEqual(v_single[0]["line"], 7)

        bad_unclosed = f"Unclosed {tick}make -C agent models in prose."
        v_unclosed = bp.inspectLine("doc.md", 9, bad_unclosed)
        self.assertEqual(len(v_unclosed), 1)
        self.assertTrue("unmatched" in v_unclosed[0]["message"])

    def test_inspectMarkdown_fences(self) -> None:
        """Ignore single-token identifiers inside fenced code blocks."""
        bp = workspace.BacktickPolicy
        f3 = chr(96) * 3
        tick = chr(96)
        doc = "\n".join(
            [
                "# Guide",
                "",
                f"Run {tick}make -C agent models{tick} in your shell:",
                "",
                f"{f3}bash",
                f"echo {tick}single_token_inside_fence{tick}",
                f3,
                "",
            ]
        )
        self.assertEqual(bp.inspectMarkdown("guide.md", doc), [])

    def test_inspectMarkdown_density(self) -> None:
        """Enforce the <=3% prose density cap on multi-token backtick spans."""
        bp = workspace.BacktickPolicy
        tick = chr(96)
        heavy_line = (
            f"Run {tick}make -C agent cluster-models{tick} and "
            f"{tick}mxy sprint list -n 10{tick} now."
        )
        spam_doc = "\n".join([heavy_line] * 12)
        viols = bp.inspectMarkdown("spam.md", spam_doc)
        self.assertEqual(len(viols), 1)
        self.assertEqual(viols[0]["code"], "INLINE_BACKTICK_FORBIDDEN")
        self.assertTrue("max 3.0%" in viols[0]["message"])

    def test_formatErrors(self) -> None:
        """Preserve Mode B [FILE:rel_path] error prefix for CodeValidator."""
        bp = workspace.BacktickPolicy
        tick = chr(96)
        errs = bp.formatErrors("alpha/docs/AGENTS.md", f"- Bad {tick}token{tick}.\n")
        self.assertEqual(len(errs), 1)
        self.assertTrue(
            "Markdown inline backtick forbidden in [FILE:alpha/docs/AGENTS.md] line 1:"
            in errs[0]
        )

    def test_flow_verifiers(self) -> None:
        """Verify ProjectPromptRegistry and PromptDryVerifier honor Option B."""
        tick = chr(96)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            (root / "AGENTS.md").write_text(
                f"# Root\n\n- Execute {tick}mxy sprint list -n 10{tick} safely.\n",
                encoding="utf-8",
            )
            p_dir = root / "config" / "prompts"
            (p_dir / "profiles").mkdir(parents=True, exist_ok=True)
            (p_dir / "snippets").mkdir(parents=True, exist_ok=True)
            for prof in workspace.ProjectPromptRegistry.CANONICAL_PROFILES:
                (p_dir / "profiles" / f"{prof}.md").write_text(
                    f"# Profile {prof}\n\n- Run {tick}make -C agent test{tick}.\n",
                    encoding="utf-8",
                )
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / "alpha" / sub).mkdir(parents=True, exist_ok=True)
            (root / "alpha" / "docs" / "AGENTS.md").write_text(
                f"# alpha\n\n- Check {tick}git status -sb{tick} before push.\n",
                encoding="utf-8",
            )

            reg = workspace.ProjectPromptRegistry(projects_root=root)
            hyg = reg.validateAgentsHygiene(
                project_names=["alpha"], check_snippets=False
            )
            self.assertTrue(hyg["ok"], hyg["violations"])

            dry = workspace.PromptDryVerifier(projects_root=root)
            self.assertEqual(dry.checkPromptTypography(), [])

            (p_dir / "bad_path.md").write_text(
                f"Attach {tick}hcip/docs/INVENTORY.md{tick} first.\n",
                encoding="utf-8",
            )
            t_viols = dry.checkPromptTypography()
            self.assertEqual(len(t_viols), 1)
            self.assertEqual(t_viols[0]["code"], "INLINE_BACKTICK_FORBIDDEN")


if __name__ == "__main__":
    unittest.main()
