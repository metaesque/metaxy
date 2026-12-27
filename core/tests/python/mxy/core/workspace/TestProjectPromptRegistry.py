"""Unit tests for mxy.core.workspace.ProjectPromptRegistry (20 KB / 8 KB caps & hygiene)."""

import tempfile
import unittest
from pathlib import Path

from mxy.core import workspace


class TestProjectPromptRegistry(unittest.TestCase):
    """Verifies root 20 KB cap, project 8 KB cap, profile/snippet sync, and hygiene checks."""

    def _scaffold_workspace(self, root: Path) -> None:
        """Create synthetic workspace with root, profiles, and 2 projects."""
        (root / "AGENTS.md").write_text(
            "# Root Directives\n\n- Universal rule without forbidden punctuation.\n",
            encoding="utf-8",
        )
        prompts_dir = root / "config" / "prompts"
        snippets_dir = prompts_dir / "snippets"
        profiles_dir = prompts_dir / "profiles"
        snippets_dir.mkdir(parents=True, exist_ok=True)
        profiles_dir.mkdir(parents=True, exist_ok=True)

        (snippets_dir / "shared_footer.md").write_text(
            "- Shared snippet invariant across profiles.\n",
            encoding="utf-8",
        )
        (prompts_dir / "compile_project_agents_md.md").write_text(
            "Compile directives for {{PROJECT_NAME}} under 80 columns.\n",
            encoding="utf-8",
        )
        for prof in workspace.ProjectPromptRegistry.CANONICAL_PROFILES:
            (profiles_dir / f"{prof}.md").write_text(
                f"# Profile {prof}\n\n{{{{SNIPPET:shared_footer}}}}\n",
                encoding="utf-8",
            )

        for proj in ("alpha", "beta"):
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (root / proj / sub).mkdir(parents=True, exist_ok=True)
            (root / proj / "docs" / "AGENTS.md").write_text(
                f"# {proj} Agent Directives\n\n- Clean 80-column rule for {proj}.\n",
                encoding="utf-8",
            )

    def test_discoverProjects_and_hygiene_caps(self) -> None:
        """Enforce 25600-byte root cap, 8000-byte project cap, and discovery."""
        ppr = workspace.ProjectPromptRegistry
        self.assertEqual(ppr.ROOT_AGENTS_MAX_BYTES, 25600)
        self.assertEqual(ppr.MAX_ROOT_AGENTS_BYTES, 25600)
        self.assertEqual(ppr.MAX_PROJECT_AGENTS_BYTES, 8000)

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = ppr(projects_root=root)

            self.assertEqual(reg.discoverProjects(), ["alpha", "beta"])
            self.assertEqual(reg.discover_projects(), ["alpha", "beta"])
            hygiene = reg.validateAgentsHygiene()
            self.assertTrue(hygiene["ok"], hygiene["violations"])
            self.assertEqual(hygiene["violations"], [])

    def test_validateAgentsHygiene_root_25kb(self) -> None:
        """Accept root AGENTS.md <= 25,600 bytes and reject > 25,600 bytes."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = workspace.ProjectPromptRegistry(projects_root=root)

            line_60 = "- Universal workspace invariant line padded cleanly to 60B.\n"
            under_25k = "# Root Directives\n\n" + (line_60 * 380)
            self.assertGreater(len(under_25k.encode("utf-8")), 20000)
            self.assertLessEqual(len(under_25k.encode("utf-8")), 25600)
            (root / "AGENTS.md").write_text(under_25k, encoding="utf-8")
            res_ok = reg.validateAgentsHygiene()
            self.assertTrue(res_ok["ok"], res_ok["violations"])

            over_25k = "# Root Directives\n\n" + (line_60 * 440)
            self.assertGreater(len(over_25k.encode("utf-8")), 25600)
            (root / "AGENTS.md").write_text(over_25k, encoding="utf-8")
            res_over = reg.validate_agents_hygiene()
            self.assertFalse(res_over["ok"])
            codes = [v["code"] for v in res_over["violations"]]
            self.assertTrue("AGENTS_BYTE_CAP_EXCEEDED" in codes)
            self.assertEqual(res_over["violations"][0]["rel_path"], "AGENTS.md")

    def test_validateAgentsHygiene_proj_8kb(self) -> None:
        """Accept project docs/AGENTS.md <= 8,000 bytes and reject > 8,000 B."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = workspace.ProjectPromptRegistry(projects_root=root)

            line_50 = "- Project-scoped constraint line under 80 cols.\n"
            under_8k = "# alpha Agent Directives\n\n" + (line_50 * 120)
            self.assertGreater(len(under_8k.encode("utf-8")), 5000)
            self.assertLessEqual(len(under_8k.encode("utf-8")), 8000)
            (root / "alpha" / "docs" / "AGENTS.md").write_text(
                under_8k, encoding="utf-8"
            )
            self.assertTrue(reg.validateAgentsHygiene()["ok"])

            over_8k = "# alpha Agent Directives\n\n" + (line_50 * 175)
            self.assertGreater(len(over_8k.encode("utf-8")), 8000)
            (root / "alpha" / "docs" / "AGENTS.md").write_text(
                over_8k, encoding="utf-8"
            )
            res = reg.validateAgentsHygiene()
            self.assertFalse(res["ok"])
            self.assertTrue(
                any(
                    v["code"] == "AGENTS_BYTE_CAP_EXCEEDED"
                    and v["rel_path"] == "alpha/docs/AGENTS.md"
                    for v in res["violations"]
                )
            )

    def test_validateAgentsHygiene_markdown(self) -> None:
        """Flag inline backticks, raw HTML5 tags, and > 80-col wrapped prose."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = workspace.ProjectPromptRegistry(projects_root=root)

            raw_open = "<" + "div" + ">"
            raw_close = "</" + "div" + ">"
            tick = chr(96)
            long_prose = "- " + ("word " * 18) + "end"
            long_token = "- " + ("x" * 95)

            bad_doc = "\n".join(
                [
                    "# beta Agent Directives",
                    "",
                    f"- Forbidden {tick}code{tick} span.",
                    f"- Forbidden {raw_open}tag{raw_close} in prose.",
                    long_prose,
                    long_token,
                    "",
                ]
            )
            (root / "beta" / "docs" / "AGENTS.md").write_text(
                bad_doc, encoding="utf-8"
            )
            res = reg.validateAgentsHygiene(
                project_names=["beta"], check_root=False, check_profiles=False
            )
            self.assertFalse(res["ok"])
            codes = [v["code"] for v in res["violations"]]
            self.assertTrue("INLINE_BACKTICK_FORBIDDEN" in codes)
            self.assertTrue("RAW_HTML_TAG_FORBIDDEN" in codes)
            self.assertTrue("LINE_WIDTH_EXCEEDED" in codes)
            width_lines = [
                v["line"]
                for v in res["violations"]
                if v["code"] == "LINE_WIDTH_EXCEEDED"
            ]
            self.assertEqual(width_lines, [5])

    def test_getRuntimeProfile_and_briefings(self) -> None:
        """Verify profile, project briefing, and compile-prompt rendering."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = workspace.ProjectPromptRegistry(projects_root=root)

            prof = reg.getRuntimeProfile("gemini_web", strict=True)
            self.assertIsNotNone(prof)
            assert prof is not None
            self.assertTrue("Shared snippet invariant" in prof["content"])

            self.assertIsNone(reg.getRuntimeProfile("../bad", strict=False))
            with self.assertRaises(ValueError):
                reg.getRuntimeProfile("../bad", strict=True)
            with self.assertRaises(FileNotFoundError):
                reg.get_runtime_profile("nonexistent_prof", strict=True)

            self.assertIsNone(
                reg.getProjectAgentsBriefing("Bad Upper", strict=False)
            )
            with self.assertRaises(ValueError):
                reg.getProjectAgentsBriefing("Bad Upper", strict=True)
            with self.assertRaises(FileNotFoundError):
                reg.get_project_agents_briefing("unknown_proj", strict=True)

            compiled = reg.renderCompileProjectAgentsPrompt("alpha")
            self.assertTrue("alpha" in compiled)
            self.assertEqual(
                reg.render_compile_project_agents_prompt("alpha"), compiled
            )

    def test_composeAgentBriefing_and_loadRegistry(self) -> None:
        """Verify composeAgentBriefing, loadRegistry, and missing-file codes."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = workspace.ProjectPromptRegistry(projects_root=root)

            composed = reg.composeAgentBriefing(
                project_names=["alpha"],
                profile_id="gemini_web",
                include_root=True,
            )
            self.assertEqual(
                composed["included_files"],
                [
                    "AGENTS.md",
                    "alpha/docs/AGENTS.md",
                    "config/prompts/profiles/gemini_web.md",
                ],
            )

            snap = reg.loadRegistry(
                profile_id="gemini_web", project_names=["alpha"]
            )
            self.assertTrue(snap["ok"])
            self.assertTrue(snap["hygiene"]["ok"])
            self.assertIsNotNone(snap["composed_briefing"])
            with self.assertRaises(FileNotFoundError):
                reg.load_registry(project_names=["missing_proj"])

            (root / "AGENTS.md").unlink()
            (root / "alpha" / "docs" / "AGENTS.md").unlink()
            (root / "config" / "prompts" / "profiles" / "local_farm.md").unlink()
            missing_res = reg.validateAgentsHygiene(project_names=["alpha"])
            missing_codes = {v["code"] for v in missing_res["violations"]}
            self.assertEqual(
                missing_codes,
                {
                    "MISSING_ROOT_AGENTS",
                    "MISSING_PROJECT_AGENTS",
                    "MISSING_RUNTIME_PROFILE",
                },
            )

    def test_validateSprintLifecycleSync(self) -> None:
        """Verify live runtime profiles pass hygiene and Section 6 sync."""
        live_reg = workspace.ProjectPromptRegistry()
        res = live_reg.validateAgentsHygiene(
            project_names=["core", "tasks", "qs", "chatx"],
            check_root=True,
            check_profiles=True,
            check_snippets=True,
        )
        self.assertTrue(res["ok"], res["violations"])

        sync_res = live_reg.validateSprintLifecycleSync()
        self.assertTrue(sync_res["ok"], sync_res["violations"])
        self.assertEqual(
            sync_res["checked_files"],
            [
                "config/prompts/profiles/openclaw_api.md",
                "config/prompts/profiles/local_farm.md",
            ],
        )

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = workspace.ProjectPromptRegistry(projects_root=root)

            wrapped_ok = (
                "- Turn 1 Recon: 4-6 bullets with zero\n"
                "  pre-code sketch.\n"
                "- Turn 2 Blueprint: After reading\n"
                "  verbatim Recon slices, write a 15-25 bullet Carbon HIGH design,\n"
                "  <= 22-28 KB HIGH / <= 28-38 KB MED.\n"
            )
            self.assertEqual(
                reg._inspectSprintLifecycleDrift("test.md", wrapped_ok), []
            )

            (root / "config" / "prompts" / "profiles" / "openclaw_api.md").write_text(
                wrapped_ok, encoding="utf-8"
            )
            stale_prof = root / "config" / "prompts" / "profiles" / "local_farm.md"
            stale_prof.write_text(
                "- Recon (Turn 1): Emit a\n  15-25 bullet architectural design sketch.\n",
                encoding="utf-8",
            )
            bad = reg.validate_sprint_lifecycle_sync()
            self.assertFalse(bad["ok"])
            codes = {v["code"] for v in bad["violations"]}
            self.assertTrue("STALE_RECON_DESIGN_RULE" in codes)
            self.assertTrue("MISSING_SPRINT_SECTION6_INVARIANT" in codes)

    def test_validateSprintPromptTemplates(self) -> None:
        """Verify live sprint prompt templates enforce 0 backticks and P2.5."""
        ppr = workspace.ProjectPromptRegistry
        live_reg = ppr()
        live_res = live_reg.validateSprintPromptTemplates()
        self.assertTrue(live_res["ok"], live_res["violations"])
        self.assertEqual(
            live_res["checked_files"],
            list(ppr.SPRINT_PROMPT_TEMPLATES),
        )
        self.assertNotIn(
            "config/prompts/snippets/metaclaw_tooling_invariants.md",
            ppr.SPRINT_PROMPT_TEMPLATES,
        )

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = ppr(projects_root=root)

            missing = reg.validateSprintPromptTemplates()
            self.assertFalse(missing["ok"])
            self.assertTrue(
                all(
                    v["code"] == "MISSING_SPRINT_PROMPT_TEMPLATE"
                    for v in missing["violations"]
                )
            )

            tick = chr(96)
            (root / "config" / "prompts" / "sprint_plan.md").write_text(
                f"Turn 1 Recon 4-6 zero pre-code; {tick}bad{tick} <= 20 KB / <= 30 KB (2-4 files), "
                "<= 22-28 KB / <= 28-38 KB, <= 65L / <= 650L vs 110L / 750L, "
                "Zero-Probe Track-A traceback {{TASK_DESCRIPTION}}\n",
                encoding="utf-8",
            )
            (root / "config" / "prompts" / "sprint_batch_step.md").write_text(
                "### PRE-EMIT MECHANICAL GATE CHECKLIST\n"
                "Stale 90L cap without P2.5 budget tokens {{BATCH_PROMPT}} {{FIVE_TICKS}}\n",
                encoding="utf-8",
            )

            bad = reg.validate_sprint_prompt_templates()
            self.assertFalse(bad["ok"])
            codes = {v["code"] for v in bad["violations"]}
            self.assertTrue("INLINE_BACKTICK_FORBIDDEN" in codes)
            self.assertTrue("MISSING_SPRINT_PROMPT_INVARIANT" in codes)

    def test_validateSprintPromptTemplates_p26(self) -> None:
        """Verify Sprint P2.6 blast-radius, collaborator, and PATCH guards."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = workspace.ProjectPromptRegistry(projects_root=root)

            plan_p = root / "config" / "prompts" / "sprint_plan.md"
            batch_p = root / "config" / "prompts" / "sprint_batch_step.md"

            plan_p.write_text(
                "Turn 1 Recon 4-6 zero pre-code Semantic Blast-Radius Grep across tests/; "
                "<= 20 KB / <= 30 KB (2-4 files), <= 22-28 KB / <= 28-38 KB, "
                "<= 65L / <= 650L vs 110L / 750L, >= 480L class with > 80L collaborator, "
                "Zero-Probe Track-A traceback {{TASK_DESCRIPTION}}\n",
                encoding="utf-8",
            )
            batch_p.write_text(
                "<= 20 KB / <= 30 KB (2-4 files), <= 65L / <= 650L vs 110L / 750L, >= 480L;\n"
                "@@ replace Class.method and H1 >> H2 syntax; no READ/PROBE when 1:1 hydrated;\n"
                "### PRE-EMIT MECHANICAL GATE CHECKLIST\n"
                "closing-tag path match, Path(tmp).resolve(), zero == 0 clock checks, "
                "Zero-Probe Track-A traceback {{BATCH_PROMPT}} {{FIVE_TICKS}}\n",
                encoding="utf-8",
            )
            ok_res = reg.validateSprintPromptTemplates()
            self.assertTrue(ok_res["ok"], ok_res["violations"])

            batch_p.write_text(
                batch_p.read_text(encoding="utf-8")
                + "Emit 100% complete [FILE:foo.py] blocks.\n",
                encoding="utf-8",
            )
            stale_res = reg.validateSprintPromptTemplates()
            self.assertFalse(stale_res["ok"])
            self.assertTrue(
                "CONTRADICTORY_FILE_ONLY_RULE"
                in {v["code"] for v in stale_res["violations"]}
            )

    def test_validateSprintPromptTemplates_recon(self) -> None:
        """Fail closed on [HIGH] sprint_recon.md or drifted impl tier defaults."""
        live_reg = workspace.ProjectPromptRegistry()
        live_res = live_reg.validateSprintPromptTemplates()
        self.assertTrue(live_res["ok"], live_res["violations"])

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._scaffold_workspace(root)
            reg = workspace.ProjectPromptRegistry(projects_root=root)
            p_dir = root / "config" / "prompts"
            (p_dir / "sprint_plan.md").write_text(
                "Turn 1 Recon 4-6 zero pre-code Semantic Blast-Radius Grep across tests/; "
                "<= 20 KB / <= 30 KB (2-4 files), <= 22-28 KB / <= 28-38 KB, "
                "<= 65L / <= 650L vs 110L / 750L, >= 480L class with > 80L collaborator, "
                "Zero-Probe Track-A traceback {{TASK_DESCRIPTION}}\n",
                encoding="utf-8",
            )
            (p_dir / "sprint_batch_step.md").write_text(
                "<= 20 KB / <= 30 KB (2-4 files), <= 65L / <= 650L vs 110L / 750L, >= 480L;\n"
                "@@ replace Class.method and H1 >> H2 syntax; no READ/PROBE when 1:1 hydrated;\n"
                "### PRE-EMIT MECHANICAL GATE CHECKLIST\n"
                "closing-tag path match, Path(tmp).resolve(), zero == 0 clock checks, "
                "Zero-Probe Track-A traceback {{BATCH_PROMPT}} {{FIVE_TICKS}}\n",
                encoding="utf-8",
            )
            recon_p = p_dir / "sprint_recon.md"
            tiers_p = root / "config" / "model_tiers.json"
            recon_p.write_text("[MED]\n\n### RECON\n{{TASK_DESCRIPTION}}\n", encoding="utf-8")
            tiers_p.write_text(
                '{"routine_defaults": {"impl": {"seed_tier": "mechanical", '
                '"recon_tier": "mechanical", "blueprint_tier": "standard"}}}\n',
                encoding="utf-8",
            )
            ok_res = reg.validateSprintPromptTemplates()
            self.assertTrue(ok_res["ok"], ok_res["violations"])

            recon_p.write_text("[HIGH]\n\n### RECON\n{{TASK_DESCRIPTION}}\n", encoding="utf-8")
            bad_recon = reg.validateSprintPromptTemplates()
            self.assertFalse(bad_recon["ok"])
            self.assertTrue(
                "RECON_TEMPLATE_GEAR_DRIFT"
                in {v["code"] for v in bad_recon["violations"]}
            )

            recon_p.write_text("[MED]\n\n### RECON\n{{TASK_DESCRIPTION}}\n", encoding="utf-8")
            tiers_p.write_text(
                '{"routine_defaults": {"impl": {"seed_tier": "standard", '
                '"recon_tier": "standard", "blueprint_tier": "mechanical"}}}\n',
                encoding="utf-8",
            )
            bad_tiers = reg.validateSprintPromptTemplates()
            self.assertFalse(bad_tiers["ok"])
            tier_msgs = [
                v["message"]
                for v in bad_tiers["violations"]
                if v["code"] == "MODEL_TIER_RATCHET_DRIFT"
            ]
            self.assertEqual(len(tier_msgs), 3)
            self.assertFalse(reg.validateAgentsHygiene()["ok"])

    def test_validateAgentsHygiene_directive_card(self) -> None:
        """Verify <= 25 KB AGENTS.md cap, Makefile/port laws, & snippet sync."""
        ppr = workspace.ProjectPromptRegistry
        live_reg = ppr()
        root_agents = live_reg.projects_root / "AGENTS.md"
        raw_agents = root_agents.read_text(encoding="utf-8")
        agents_bytes = len(raw_agents.encode("utf-8"))
        self.assertLessEqual(agents_bytes, ppr.ROOT_AGENTS_MAX_BYTES)
        self.assertEqual(ppr.ROOT_AGENTS_MAX_BYTES, 25600)
        self.assertTrue(chr(96) not in raw_agents)
        self.assertTrue(all(len(ln) <= 80 for ln in raw_agents.splitlines()))
        self.assertTrue(
            "### Mode B Directive Reference" in raw_agents,
            f"Missing Mode B card in {len(raw_agents)}B AGENTS.md",
        )

        sec5_part = raw_agents.split(
            "## 5. Unified Mode B Capture Directives", 1
        )[1]
        sec5_body = sec5_part.split("\n## 6. ", 1)[0]
        self.assertTrue("\u2014" not in sec5_body)
        for tok in (
            "[FILE:rel/path]",
            "[PATCH:rel/path]",
            "[APPEND:rel/path]",
            "[READ]",
            "path#Symbol",
            "path.md#Section",
            "path#Lx-Ly",
            "[PROBE]",
            "[EXEC]",
            "[ATTACH]",
            "[SPRINT]",
            "[SPRINT_UPDATE]",
        ):
            self.assertTrue(
                tok in sec5_body,
                f"Missing {tok!r} in {len(sec5_body)}B Section 5",
            )

        plan_txt = live_reg.prompt_loader.readPromptTemplate("sprint_plan")
        compile_txt = (
            live_reg.projects_root
            / "config"
            / "prompts"
            / "compile_project_agents_md.md"
        ).read_text(encoding="utf-8")
        self.assertTrue(chr(96) not in compile_txt)
        self.assertTrue("\u2014" not in compile_txt)
        self.assertTrue(all(len(ln) <= 80 for ln in compile_txt.splitlines()))
        for doc_txt in (raw_agents, plan_txt, compile_txt):
            for port_tok in (
                "7701 hcip",
                "7702 hays75",
                "7703 rfq",
                "7704 qs",
                "7705 metamedia",
                "7706 audiox",
                "7707 todo",
                "7708 metafin",
                "PROJECT=",
                "ARGS=",
            ):
                self.assertTrue(
                    port_tok in doc_txt,
                    f"Missing {port_tok!r} in {len(doc_txt)}B doc",
                )

        mode_b_snip = (
            live_reg.projects_root
            / "config"
            / "prompts"
            / "snippets"
            / "mode_b_capture_rules.md"
        )
        raw_snip = mode_b_snip.read_text(encoding="utf-8")
        self.assertLessEqual(len(raw_snip.strip().encode("utf-8")), 600)
        self.assertTrue(chr(96) not in raw_snip)
        self.assertTrue("\u2014" not in raw_snip)
        hygiene = live_reg.validateAgentsHygiene(
            project_names=["core", "tasks", "chatx"]
        )
        self.assertTrue(hygiene["ok"], hygiene["violations"])
        tpl_res = live_reg.validateSprintPromptTemplates()
        self.assertTrue(tpl_res["ok"], tpl_res["violations"])

    def test_validateAgentsHygiene_import_law(self) -> None:
        """Verify Section 2 import law and zero-variable release targets."""
        ppr = workspace.ProjectPromptRegistry
        live_reg = ppr()
        raw_agents = (live_reg.projects_root / "AGENTS.md").read_text(
            encoding="utf-8"
        )
        self.assertLessEqual(
            len(raw_agents.encode("utf-8")),
            ppr.ROOT_AGENTS_MAX_BYTES,
        )
        self.assertTrue(chr(96) not in raw_agents)
        self.assertTrue(all(len(ln) <= 80 for ln in raw_agents.splitlines()))

        sec2_part = raw_agents.split("## 2. Flat Workspace Layout", 1)[1]
        sec2_body = sec2_part.split("\n## 3. ", 1)[0]
        for token in (
            "Implicit PEP 420 Namespaces & 5-to-10-File Subpackages",
            "Python Module-Qualified vs. Same-Namespace Sibling Imports",
            "from mxy.mail import mail",
            "from mxy.mail.message.MailParser import MailParser",
            "from .MailParser import MailParser",
            "PackageExports",
            "import only mxy.core (verified by OrwStyleVerifier)",
        ):
            self.assertTrue(
                token in sec2_body,
                f"Missing {token!r} in {len(sec2_body)}B Section 2 "
                f"(head={sec2_body[:120]!r})",
            )

        hygiene = live_reg.validateAgentsHygiene(
            project_names=["core", "tasks", "chatx"],
            check_root=True,
            check_profiles=True,
            check_snippets=True,
        )
        self.assertTrue(hygiene["ok"], hygiene["violations"])

        inherit_mk = (live_reg.projects_root / ".Makefile.inherit").read_text(
            encoding="utf-8"
        )
        for mk_tok in (
            "version-check:",
            "release-preflight:",
            '"$(PROJECTS_ROOT)/tasks/bin/mxy_release.py" check "$(PROJECT_NAME)"',
            '"$(PROJECTS_ROOT)/tasks/bin/mxy_release.py" preflight "$(PROJECT_NAME)"',
        ):
            self.assertTrue(
                mk_tok in inherit_mk,
                f"Missing {mk_tok!r} in .Makefile.inherit",
            )

    def test_validateAgentsHygiene_antiDupRead(self) -> None:
        """Verify Section 5 anti-duplicate READ rule and Section 6 4-model sync."""
        ppr = workspace.ProjectPromptRegistry
        live_reg = ppr()
        raw_agents = (live_reg.projects_root / "AGENTS.md").read_text(
            encoding="utf-8"
        )
        agents_bytes = len(raw_agents.encode("utf-8"))
        self.assertLessEqual(agents_bytes, ppr.ROOT_AGENTS_MAX_BYTES)
        self.assertTrue(chr(96) not in raw_agents)
        self.assertTrue(all(len(ln) <= 80 for ln in raw_agents.splitlines()))

        sec5_body = raw_agents.split(
            "## 5. Unified Mode B Capture Directives", 1
        )[1].split("\n## 6. ", 1)[0]
        sec5_norm = " ".join(sec5_body.split())
        self.assertTrue(
            "already attached verbatim in active conversation context"
            in sec5_norm,
            f"Missing anti-duplicate READ rule in {len(sec5_body)}B Section 5",
        )
        self.assertTrue(
            "bootstrap checklist" in sec5_norm,
            f"Missing bootstrap checklist clause in {len(sec5_body)}B Section 5",
        )

        sec6_body = raw_agents.split("\n## 6. ", 1)[1].split("\n## 7. ", 1)[0]
        sec6_norm = " ".join(sec6_body.split())
        for tok in (
            "Auto, 4 Hydrogen, 4 Neon, and 4 Carbon",
            "openclaw_api",
            "standard (4 Neon HIGH)",
            "mechanical (4 Neon MED)",
            "fast (4 Hydrogen LOW)",
        ):
            self.assertTrue(
                tok in sec6_norm,
                f"Missing {tok!r} in {len(sec6_body)}B Section 6",
            )
        self.assertTrue("4 Argon" not in sec6_norm)
        hygiene = live_reg.validateAgentsHygiene(
            project_names=["core", "tasks", "chatx"]
        )
        self.assertTrue(hygiene["ok"], hygiene["violations"])


if __name__ == "__main__":
    unittest.main()
