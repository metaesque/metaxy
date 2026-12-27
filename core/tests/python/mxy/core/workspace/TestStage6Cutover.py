"""Unit tests for mxy.common.workspace.Stage6Cutover."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # Stage6Cutover  # noqa: E402


class TestStage6Cutover(unittest.TestCase):
    """Verifies Stage-6 path remapping, outer-to-inner moves, and codemods."""

    @staticmethod
    def _sampleRules() -> dict:
        """Build a clean venture-free Stage-6 ruleset fixture."""
        return {
            "project_map": {
                "common": "core",
                "todo": "tasks",
                "gemx": "chatx",
                "audiox": "audio",
                "rfq": "mail",
                "metalearn": "learn",
            },
            "inner_subpkg_moves": [
                {
                    "project": "rfq",
                    "old_sub": "mail",
                    "new_sub": "message",
                    "classes": ["HtmlRenderer", "MailParser", "SidecarWriter"],
                }
            ],
            "data_subdir_moves": [
                ("alpha/data/rfq", "alpha/data/mail"),
                ("alpha/data/audiox", "alpha/data/audio"),
                ("alpha/data/todo", "alpha/data/tasks"),
            ],
            "file_moves": [
                (
                    "common/lib/python/mxy/common/log/WmcLogger.py",
                    "core/lib/python/mxy/core/log/Logger.py",
                ),
                ("common/bin/wmc_repos.py", "core/bin/mxy_repos.py"),
                ("todo/bin/wmc_services.py", "tasks/bin/mxy_services.py"),
                ("gemx/bin/check_gemx.js", "chatx/bin/check_chatx.js"),
            ],
            "symbol_map": {
                "WmcLogger": "Logger",
                "WmcStreamTestResult": "StreamTestResult",
                "WmcTestLineFormatter": "TestLineFormatter",
            },
            "script_name_map": {
                "wmc_repos.py": "mxy_repos.py",
                "wmc_services.py": "mxy_services.py",
                "check_gemx.js": "check_chatx.js",
            },
        }

    def test_mapPostMovePath(self) -> None:
        """Map dotfiles, project folders, mxy subpackages, and data dirs."""
        with tempfile.TemporaryDirectory() as td:
            cut = workspace.Stage6Cutover(
                projects_root=Path(td).resolve(), rules=self._sampleRules()
            )
            self.assertEqual(cut.mapPostMovePath(".gitignore"), ".gitignore")
            self.assertEqual(
                cut.mapPostMovePath(".Makefile.inherit"), ".Makefile.inherit"
            )
            self.assertEqual(
                cut.mapPostMovePath("./common/package.json"),
                "core/package.json",
            )
            self.assertEqual(
                cut.mapPostMovePath(
                    "common/lib/python/mxy/common/workspace/RepoManifest.py"
                ),
                "core/lib/python/mxy/core/workspace/RepoManifest.py",
            )
            self.assertEqual(
                cut.mapPostMovePath(
                    "common/lib/python/mxy/common/log/WmcLogger.py"
                ),
                "core/lib/python/mxy/core/log/Logger.py",
            )
            self.assertEqual(
                cut.mapPostMovePath(
                    "rfq/lib/python/mxy/rfq/mail/MailParser.py"
                ),
                "mail/lib/python/mxy/mail/message/MailParser.py",
            )
            self.assertEqual(
                cut.mapPostMovePath(
                    "gemx/lib/javascript/mxy/common/chromex/WorkerTimer.js"
                ),
                "chatx/lib/javascript/mxy/core/chromex/WorkerTimer.js",
            )
            self.assertEqual(
                cut.mapPostMovePath("alpha/data/rfq/rfq_config.json"),
                "alpha/data/mail/rfq_config.json",
            )

    def test_planMoves(self) -> None:
        """Order moves outer-to-inner so every move parent already exists."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            for proj in ("common", "rfq", "gemx", "alpha"):
                for sub in ("bin", "data", "docs", "lib", "tests"):
                    (root / proj / sub).mkdir(parents=True, exist_ok=True)
            (root / "common" / "lib" / "python" / "mxy" / "common" / "log").mkdir(
                parents=True, exist_ok=True
            )
            (
                root
                / "common"
                / "lib"
                / "python"
                / "mxy"
                / "common"
                / "log"
                / "WmcLogger.py"
            ).write_text("class WmcLogger:\n    pass\n", encoding="utf-8")
            (root / "rfq" / "lib" / "python" / "mxy" / "rfq" / "mail").mkdir(
                parents=True, exist_ok=True
            )
            (root / "gemx" / "lib" / "javascript" / "mxy" / "common").mkdir(
                parents=True, exist_ok=True
            )
            (root / "gemx" / "lib" / "javascript" / "mxy" / "gemx").mkdir(
                parents=True, exist_ok=True
            )
            (root / "alpha" / "data" / "rfq").mkdir(parents=True, exist_ok=True)

            cut = workspace.Stage6Cutover(
                projects_root=root, rules=self._sampleRules()
            )
            moves = cut.planMoves()
            self.assertIn(("common", "core"), moves)
            self.assertIn(
                ("core/lib/python/mxy/common", "core/lib/python/mxy/core"),
                moves,
            )
            self.assertIn(("rfq", "mail"), moves)
            self.assertIn(
                ("mail/lib/python/mxy/rfq", "mail/lib/python/mxy/mail"),
                moves,
            )
            self.assertIn(
                (
                    "mail/lib/python/mxy/mail/mail",
                    "mail/lib/python/mxy/mail/message",
                ),
                moves,
            )
            self.assertIn(("alpha/data/rfq", "alpha/data/mail"), moves)
            self.assertIn(
                (
                    "core/lib/python/mxy/core/log/WmcLogger.py",
                    "core/lib/python/mxy/core/log/Logger.py",
                ),
                moves,
            )
            self.assertLess(
                moves.index(("rfq", "mail")),
                moves.index(
                    ("mail/lib/python/mxy/rfq", "mail/lib/python/mxy/mail")
                ),
            )
            self.assertLess(
                moves.index(
                    ("mail/lib/python/mxy/rfq", "mail/lib/python/mxy/mail")
                ),
                moves.index(
                    (
                        "mail/lib/python/mxy/mail/mail",
                        "mail/lib/python/mxy/mail/message",
                    )
                ),
            )

    def test_transformText_importOnly(self) -> None:
        """Verify import_only flat imports, quoted keys, and single-line JS."""
        with tempfile.TemporaryDirectory() as td:
            rules = dict(self._sampleRules())
            rel = "common/tests/python/mxy/common/workspace/TestFixture.py"
            rules["import_only_rels"] = [rel]
            cut = workspace.Stage6Cutover(
                projects_root=Path(td).resolve(), rules=rules
            )
            self.assertTrue(cut.shouldTransformFile(".gitignore"))
            self.assertTrue(cut.shouldTransformFile(".Makefile.inherit"))
            src = (
                "from mxy.common import workspace\n"
                "from mxy import todo\n"
                "IDX = todo.WorkspaceCliIndex\n"
                'OLD_STR = "mxy.rfq.mail and todo/bin/gemx_sprint.py"\n'
                'PATH_EXPR = root / "todo" / "data"\n'
            )
            out = cut.transformText(
                rel, "core/tests/python/mxy/core/workspace/TestFixture.py", src
            )
            self.assertTrue("from mxy.core import workspace" in out)
            self.assertTrue("from mxy import tasks" in out)
            self.assertTrue("IDX = tasks.WorkspaceCliIndex" in out)
            self.assertTrue(
                'OLD_STR = "mxy.rfq.mail and todo/bin/gemx_sprint.py"' in out
            )
            self.assertTrue('PATH_EXPR = root / "todo" / "data"' in out)

            probe_src = (
                'ALLOWED_PROJECTS: Tuple[str, ...] = ("rfq", "common")\n'
                'MANIFEST = {"target_projects": ["todo", "gemx"]}\n'
                'BLK = "[PROBE]\\ncwd: todo/data\\ncmd: ls\\n[/PROBE]"\n'
            )
            probe_out = cut.transformText(
                "todo/lib/Mod.py", "tasks/lib/Mod.py", probe_src
            )
            self.assertTrue('("mail", "core")' in probe_out)
            self.assertTrue('"target_projects": ["tasks", "chatx"]' in probe_out)
            self.assertTrue("cwd: tasks/data\\n" in probe_out)

            js_line = (
                'const p = { sprint_id: "S1", target_projects: ["gemx", "todo"],'
                ' context_files: ["AGENTS.md"] };\n'
            )
            js_out = cut.transformText(
                "gemx/tests/TestInline.js", "chatx/tests/TestInline.js", js_line
            )
            self.assertTrue('target_projects: ["chatx", "tasks"]' in js_out)

    def test_transformText_imports(self) -> None:
        """Rewrite only Python mxy imports on import_only_rels fixtures."""
        with tempfile.TemporaryDirectory() as td:
            rules = dict(self._sampleRules())
            rel = "common/tests/python/mxy/common/workspace/TestFixture.py"
            rules["import_only_rels"] = [rel]
            cut = workspace.Stage6Cutover(
                projects_root=Path(td).resolve(), rules=rules
            )
            src = (
                "from mxy.common import workspace\n"
                'OLD_STR = "mxy.rfq.mail and common/lib/python"\n'
                'PATH_EXPR = root / "todo" / "data"\n'
            )
            out = cut.transformText(
                rel, "core/tests/python/mxy/core/workspace/TestFixture.py", src
            )
            self.assertTrue("from mxy.core import workspace" in out)
            self.assertTrue('OLD_STR = "mxy.rfq.mail and common/lib/python"' in out)
            self.assertTrue('PATH_EXPR = root / "todo" / "data"' in out)

    def test_transformText_imports(self) -> None:
        """Rewrite flat imports, mxy.rfq.mail->message, and preserve core.mail."""
        with tempfile.TemporaryDirectory() as td:
            cut = workspace.Stage6Cutover(
                projects_root=Path(td).resolve(), rules=self._sampleRules()
            )
            py_src = (
                "from mxy.common import log, mail as common_mail\n"
                "from mxy.rfq import core, mail\n"
                "from mxy import todo, metalearn\n\n"
                "lg = log.WmcLogger.getLogger('x')\n"
                "cfg = common_mail.AccountConfig\n"
                "rnd = mail.HtmlRenderer()\n"
                "inst = metalearn.InstanceConfig()\n"
                "ok = hasattr(todo, '__path__') and todo.WmcTestLineFormatter\n"
            )
            out = cut.transformText(
                "rfq/lib/python/mxy/rfq/cli/Runner.py",
                "mail/lib/python/mxy/mail/cli/Runner.py",
                py_src,
            )
            self.assertTrue("from mxy.core import log, mail as common_mail" in out)
            self.assertTrue("from mxy.mail import core, message" in out)
            self.assertTrue("from mxy import tasks, learn" in out)
            self.assertTrue("log.Logger.getLogger('x')" in out)
            self.assertTrue("common_mail.AccountConfig" in out)
            self.assertTrue("message.HtmlRenderer()" in out)
            self.assertTrue("learn.InstanceConfig()" in out)
            self.assertTrue("hasattr(tasks, '__path__')" in out)
            self.assertTrue("tasks.TestLineFormatter" in out)

    def test_transformText_paths(self) -> None:
        """Rewrite JS ../core/, Pathlib joins, bundles, and script stems."""
        with tempfile.TemporaryDirectory() as td:
            cut = workspace.Stage6Cutover(
                projects_root=Path(td).resolve(), rules=self._sampleRules()
            )
            js_src = (
                'import { WorkerTimer } from "../common/chromex/WorkerTimer.js";\n'
                'import { Cfg } from "../../../../lib/javascript/mxy/gemx/Cfg.js";\n'
                'const p = path.join(r, "lib", "javascript", "mxy", "metalearn");\n'
            )
            js_out = cut.transformText(
                "gemx/lib/javascript/mxy/gemx/Mod.js",
                "chatx/lib/javascript/mxy/chatx/Mod.js",
                js_src,
            )
            self.assertTrue('"../core/chromex/WorkerTimer.js"' in js_out)
            self.assertTrue(
                '"../../../../lib/javascript/mxy/chatx/Cfg.js"' in js_out
            )
            self.assertTrue('"mxy", "learn"' in js_out)

            py_paths = (
                'LIB = PROJECTS_ROOT / "common" / "lib" / "python"\n'
                'SUB = root / "lib" / "python" / "mxy" / "rfq"\n'
                'PROJ = projects_root / "gemx"\n'
                'CFG = "alpha/data/rfq/rfq_config.json"\n'
                'BND = "@bundle_all:todo gemx_bundle.txt wmc_services.py"\n'
                'PKG = \'{"name": "@mxy/metalearn"}\'\n'
            )
            py_out = cut.transformText("todo/bin/run.py", "tasks/bin/run.py", py_paths)
            self.assertTrue('PROJECTS_ROOT / "core" / "lib" / "python"' in py_out)
            self.assertTrue('/ "mxy" / "mail"' in py_out)
            self.assertTrue('projects_root / "chatx"' in py_out)
            self.assertTrue('"alpha/data/mail/rfq_config.json"' in py_out)
            self.assertTrue("@bundle_all:tasks chatx_bundle.txt mxy_services.py" in py_out)
            self.assertTrue("@mxy/learn" in py_out)

    def test_transformText_testFixtures(self) -> None:
        """Rewrite fixture loops, Pathlib data dirs, and bundle globs safely."""
        rules = self._sampleRules()
        rules["project_map"]["metamedia"] = "media"
        rules["project_map"]["hays75"] = "hays"
        with tempfile.TemporaryDirectory() as td:
            cut = workspace.Stage6Cutover(
                projects_root=Path(td).resolve(), rules=rules
            )
            src = (
                'for proj in ("common", "todo", "gemx", "hays75"):\n'
                '    d = root / proj / "data" / "rfq"\n'
                'ax = root / "hcip" / "data" / "audiox" / "meetings"\n'
                'mm_root = fake_projects / "metamedia"\n'
                'paths = BaseWorkspacePaths(project_name="metalearn")\n'
                'bnd = "todo/todo_bundle.txt /hays75_bundle*.txt"\n'
                'tag = "[RFQ:hays75] [/RFQ:hays75]"\n'
                'keep = {"status": "todo", "mode": "rfq", "sid": "gemx:42"}\n'
            )
            out = cut.transformText(
                "todo/tests/TestDemo.py", "tasks/tests/TestDemo.py", src
            )
            self.assertTrue('for proj in ("core", "tasks", "chatx", "hays"):' in out)
            self.assertTrue('/ "data" / "mail"' in out)
            self.assertTrue('/ "hcip" / "data" / "audio" / "meetings"' in out)
            self.assertTrue('fake_projects / "media"' in out)
            self.assertTrue('project_name="learn"' in out)
            self.assertTrue("tasks/tasks_bundle.txt /hays_bundle*.txt" in out)
            self.assertTrue("[RFQ:hays] [/RFQ:hays]" in out)
            self.assertTrue('"status": "todo"' in out)
            self.assertTrue('"mode": "rfq"' in out)
            self.assertTrue('"sid": "gemx:42"' in out)

    def test_transformText_agentsWrap(self) -> None:
        """Reflow AGENTS.md bullet lines that cross 80 columns after rename."""
        with tempfile.TemporaryDirectory() as td:
            cut = workspace.Stage6Cutover(
                projects_root=Path(td).resolve(), rules=self._sampleRules()
            )
            md = (
                "# Project Directives\n\n"
                "- Partition libraries into subpackages (like mxy.rfq.mail at "
                "mxy/rfq/mail) now.\n"
            )
            self.assertLessEqual(max(len(ln) for ln in md.splitlines()), 80)
            out = cut.transformText("rfq/docs/AGENTS.md", "mail/docs/AGENTS.md", md)
            self.assertTrue("mxy.mail.message" in out)
            self.assertTrue("mxy/mail/message" in out)
            self.assertFalse("mxy.mail.mail" in out)
            self.assertLessEqual(max(len(ln) for ln in out.splitlines()), 80)

    def test_transformText_preserves(self) -> None:
        """Preserve P5.1 wire tags, WMC_* env vars, headers, and DOM tokens."""
        with tempfile.TemporaryDirectory() as td:
            cut = workspace.Stage6Cutover(
                projects_root=Path(td).resolve(), rules=self._sampleRules()
            )
            wire = (
                "TAGS = '[WMC-KV] [WMC-KV-PAD] [WMC-FILE-PAD] [WMC-BLOCK-RECEIPTS]'\n"
                "ENVS = 'WMC_TEST_VERBOSE WMC_MAIL_CREDENTIALS X-WMC-Hodo-Client'\n"
                "DOM = 'data-wmc-gemx-sleep-bridge wmc:gemx-sleep-req #wmc-gemx-root'\n"
            )
            self.assertEqual(
                cut.transformText("gemx/lib/Wire.py", "chatx/lib/Wire.py", wire),
                wire,
            )

    def test_validatePlan(self) -> None:
        """Catch invalid Python AST or malformed JSON in dry-run validation."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            (root / "common" / "lib").mkdir(parents=True, exist_ok=True)
            (root / "common" / "lib" / "Bad.py").write_text(
                "from mxy import todo\ndef broken(:\n", encoding="utf-8"
            )
            (root / "common" / "package.json").write_text(
                json.dumps({"name": "@mxy/common"}), encoding="utf-8"
            )
            cut = workspace.Stage6Cutover(
                projects_root=root, rules=self._sampleRules()
            )
            plan = cut.planWorkspace()
            val = cut.validatePlan(plan, check_node=False)
            self.assertFalse(val["ok"])
            self.assertTrue(
                any("Python syntax error" in err for err in val["errors"])
            )


if __name__ == "__main__":
    unittest.main()
