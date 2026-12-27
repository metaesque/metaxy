"""Unit tests for mxy.core.workspace.PromptDryVerifier."""

import io
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # noqa: E402  # PromptDryVerifier


class TestPromptDryVerifier(unittest.TestCase):
    """Verify AST/JS prompt scans, snippet bounds, shingles, and conflicts."""

    @staticmethod
    def _scaffoldCleanWorkspace(root: Path) -> None:
        """Create a minimal clean workspace with AGENTS.md, prompts, and alpha."""
        (root / "AGENTS.md").write_text(
            "# Workspace Agent Directives\n\n"
            "- Root AGENTS.md (<= 25 KB cap): universal workspace rules.\n"
            "- Requests 1..24 safe paths via READ and up to 24 pipe-free allowlisted cmd: checks.\n"
            "- Keep visible output <= 22-28 KB in [HIGH] gear and <= 28-38 KB in [MED] gear.\n"
            "- When writing full names, write Wade Holst (never middle name Martin) "
            "and Paige Holst (never Paige Fletcher).\n",
            encoding="utf-8",
        )
        p_dir = root / "config" / "prompts"
        s_dir = p_dir / "snippets"
        prof_dir = p_dir / "profiles"
        s_dir.mkdir(parents=True, exist_ok=True)
        prof_dir.mkdir(parents=True, exist_ok=True)

        (s_dir / "clean_rule.md").write_text(
            "- Clean shared micro-snippet enforcing deterministic isolated tempdir "
            "execution, zero trailing whitespace, and atomic disk mutations across "
            "every formal sibling project under PROJECTS_ROOT.\n",
            encoding="utf-8",
        )
        (s_dir / "root_wrap.md").write_text(
            "{{SNIPPET:clean_rule}}\n", encoding="utf-8"
        )
        (prof_dir / "gemini_web.md").write_text(
            "# Runtime Profile\n\n"
            "- Keep internal reasoning strictly <= 150 terse bullet lines.\n"
            "- Keep visible output <= 22-28 KB in [HIGH] gear and <= 28-38 KB in [MED] gear.\n"
            "{{SNIPPET:clean_rule}}\n",
            encoding="utf-8",
        )
        (p_dir / "corpus_a.md").write_text(
            "Emit [FILE:qs/data/analysis/id/analysis.md] (layer_a_epoch: 1, prompt_sha12).\n"
            "{{SNIPPET:clean_rule}}\n",
            encoding="utf-8",
        )
        for sub in ("bin", "data", "docs", "lib/python/mxy/alpha", "ext", "tests"):
            (root / "alpha" / sub).mkdir(parents=True, exist_ok=True)
        (root / "alpha" / "lib" / "python" / "mxy" / "alpha" / "CleanSvc.py").write_text(
            '"""Clean service docstring with multiple lines."""\n\n'
            "class CleanSvc:\n"
            '    """Clean class docstring."""\n\n'
            "    def renderHtml(self) -> str:\n"
            '        """Return multi-line non-prompt report table."""\n'
            '        return "# Velocity Report\\n| Col A | Col B |\\n|---|---|\\n| 1 | 2 |\\n"\n',
            encoding="utf-8",
        )

    def test_scanCodePrompts_py_and_js(self) -> None:
        """Flag multi-line Python AST and JS hardcoded prompts; ignore tests/vendor."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffoldCleanWorkspace(root)
            py_bad = root / "alpha" / "lib" / "python" / "mxy" / "alpha" / "BadBuilder.py"
            py_bad.write_text(
                "def build(rel: str) -> str:\n"
                "    return (\n"
                '        f"[HIGH]\\nAudit the attached {rel} bundle.\\n"\n'
                '        "1. Review the Sprint Velocity Scorecard metrics.\\n"\n'
                '        "2. Emit [FILE:out.md] with zero inline backticks.\\n"\n'
                "    )\n",
                encoding="utf-8",
            )
            tick = "\x60"
            js_bad = root / "alpha" / "ext" / "BadInjector.js"
            js_bad.write_text(
                f"export function mk() {{\n  return {tick}[MED]\n"
                "### AUTO-SPRINT BATCH STEP\n"
                "1. Implement the module cleanly.\n"
                f"2. Emit [PATCH:a.py] with zero inline backticks.{tick};\n}}\n",
                encoding="utf-8",
            )
            vend = root / "alpha" / "lib" / "javascript" / "mxy" / "core" / "Vend.js"
            vend.parent.mkdir(parents=True, exist_ok=True)
            vend.write_text(js_bad.read_text(encoding="utf-8"), encoding="utf-8")

            res = workspace.PromptDryVerifier(root).scanCodePrompts()
            rels = [v["rel_path"] for v in res]
            self.assertIn("alpha/lib/python/mxy/alpha/BadBuilder.py", rels)
            self.assertIn("alpha/ext/BadInjector.js", rels)
            self.assertNotIn("alpha/lib/javascript/mxy/core/Vend.js", rels)

    def test_checkSnippetBounds_and_wrapper(self) -> None:
        """Enforce 150-600 B bounds, <=100 B wrapper exemption, and unpruned check."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffoldCleanWorkspace(root)
            ver = workspace.PromptDryVerifier(root)
            self.assertEqual(ver.checkSnippetBounds(), [])

            s_dir = root / "config" / "prompts" / "snippets"
            (s_dir / "tiny_prose.md").write_text("Too short prose.\n", encoding="utf-8")
            (s_dir / "mid_120.md").write_text(
                "Plain non-wrapper prose padded past hundred bytes " + ("x" * 68),
                encoding="utf-8",
            )
            (s_dir / "huge_650.md").write_text(
                "- " + ("oversized snippet word " * 30), encoding="utf-8"
            )
            (s_dir / "metaclaw_tooling_invariants.md").write_text(
                "unreferenced retired\n", encoding="utf-8"
            )
            (s_dir / "telemetry_and_effort_gate.md").write_text(
                "referenced legacy " + ("y" * 700), encoding="utf-8"
            )
            (root / "config" / "prompts" / "use_ret.md").write_text(
                "{{SNIPPET:telemetry_and_effort_gate}}\n", encoding="utf-8"
            )

            viols = ver.check_snippet_bounds()
            by_rel = {(v["rel_path"], v["code"]) for v in viols}
            self.assertIn(
                ("config/prompts/snippets/tiny_prose.md", "SNIPPET_BYTE_BOUNDS_EXCEEDED"),
                by_rel,
            )
            self.assertIn(
                ("config/prompts/snippets/mid_120.md", "SNIPPET_BYTE_BOUNDS_EXCEEDED"),
                by_rel,
            )
            self.assertIn(
                ("config/prompts/snippets/huge_650.md", "SNIPPET_BYTE_BOUNDS_EXCEEDED"),
                by_rel,
            )
            self.assertIn(
                (
                    "config/prompts/snippets/metaclaw_tooling_invariants.md",
                    "RETIRED_SNIPPET_PRESENT",
                ),
                by_rel,
            )
            self.assertNotIn(
                (
                    "config/prompts/snippets/telemetry_and_effort_gate.md",
                    "RETIRED_SNIPPET_PRESENT",
                ),
                by_rel,
            )

    def test_checkPromptTypography_guards(self) -> None:
        """Flag inline backticks, em-dashes, and MOM references in prompts."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffoldCleanWorkspace(root)
            bad_p = root / "config" / "prompts" / "dirty.md"
            bad_p.write_text(
                "Line with \x60tick\x60.\nLine with \u2014 dash.\nRun MOM synthesis.\n",
                encoding="utf-8",
            )
            codes = {v["code"] for v in workspace.PromptDryVerifier(root).checkPromptTypography()}
            self.assertEqual(
                codes,
                {"INLINE_BACKTICK_FORBIDDEN", "EM_DASH_FORBIDDEN", "FORBIDDEN_MOM_REFERENCE"},
            )

    def test_checkShingleDedup_three_line(self) -> None:
        """Detect >=3-line duplicated prose shingles while allowing stacked macros."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffoldCleanWorkspace(root)
            dup_block = (
                "- Verify every numeric derivation against physical laws and enacted statutes.\n"
                "- Preserve complete rejected-option institutional history across spec revisions.\n"
                "- Canonicalize scratch test directories via Path(tmp).resolve() on macOS.\n"
            )
            p_dir = root / "config" / "prompts"
            (p_dir / "flow_one.md").write_text(
                "# Flow One\n\n{{SNIPPET:clean_rule}}\n{{SNIPPET:root_wrap}}\n{{SNIPPET:clean_rule}}\n\n"
                + dup_block,
                encoding="utf-8",
            )
            (p_dir / "flow_two.md").write_text(
                "# Flow Two\n\n{{SNIPPET:clean_rule}}\n{{SNIPPET:root_wrap}}\n{{SNIPPET:clean_rule}}\n\n"
                + dup_block,
                encoding="utf-8",
            )
            viols = workspace.PromptDryVerifier(root).checkShingleDedup()
            self.assertEqual(len(viols), 1)
            self.assertEqual(viols[0]["code"], "DUPLICATE_PROMPT_SHINGLE")

    def test_checkTier1Restatements_overlap(self) -> None:
        """Flag >=3-line root AGENTS.md restatements and nomenclature duplicates."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffoldCleanWorkspace(root)
            t1_lines = (
                "- Tier-1 universal workspace invariant alpha line spanning over thirty-two chars.\n"
                "- Tier-1 universal workspace invariant beta line spanning over thirty-two chars.\n"
                "- Tier-1 universal workspace invariant gamma line spanning over thirty-two chars.\n"
            )
            (root / "AGENTS.md").write_text(
                (root / "AGENTS.md").read_text(encoding="utf-8") + "\n" + t1_lines,
                encoding="utf-8",
            )
            (root / "config" / "prompts" / "restate.md").write_text(
                t1_lines + "\nNever write Paige Fletcher in output.\n",
                encoding="utf-8",
            )
            viols = workspace.PromptDryVerifier(root).checkTier1Restatements()
            self.assertGreaterEqual(len(viols), 2)
            self.assertTrue(all(v["code"] == "TIER1_AGENTS_RESTATEMENT" for v in viols))

    def test_checkCoattachmentConflicts_caps(self) -> None:
        """Flag numeric cap drift and summary.md layer_a_epoch binding bugs."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffoldCleanWorkspace(root)
            (root / "config" / "prompts" / "bad_caps.md").write_text(
                "- Keep visible output <= 15-20 KB in [HIGH] gear.\n"
                "- Emit [FILE:qs/data/analysis/x/summary.md] (layer_a_epoch: 2).\n",
                encoding="utf-8",
            )
            viols = workspace.PromptDryVerifier(root).checkCoattachmentConflicts()
            codes = {v["code"] for v in viols}
            self.assertIn("COATTACHED_NUMERIC_CONFLICT", codes)
            self.assertIn("COATTACHED_EPOCH_CONFLICT", codes)

    def test_verifyWorkspace_cli_and_live(self) -> None:
        """Verify CLI exit status on clean/dirty roots and live workspace parity."""
        pdv_cls = workspace.PromptDryVerifier
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffoldCleanWorkspace(root)
            out_buf = io.StringIO()
            with patch("sys.stdout", out_buf):
                rc_ok = pdv_cls.runCli(["--projects-root", str(root)])
            self.assertEqual(rc_ok, 0)
            self.assertTrue("[OK] PromptDryVerifier passed" in out_buf.getvalue())

            (root / "config" / "prompts" / "bad.md").write_text(
                "Bad \x60tick\x60\n", encoding="utf-8"
            )
            err_buf = io.StringIO()
            with patch("sys.stderr", err_buf):
                rc_fail = pdv_cls.main(["--projects-root", str(root)])
            self.assertEqual(rc_fail, 1)
            self.assertTrue("[FAIL] PromptDryVerifier" in err_buf.getvalue())

        live_res = pdv_cls().verify_workspace(
            project_names=[
                "core",
                "tasks",
                "chatx",
                "audio",
                "mail",
                "qs",
                "hcip",
            ]
        )
        self.assertTrue(live_res["ok"], pdv_cls.formatReport(live_res))


if __name__ == "__main__":
    unittest.main()
