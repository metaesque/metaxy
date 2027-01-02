"""Unit tests for mxy.core.workspace.CliWrapperCatalog."""

import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # CliWrapperCatalog, RepoManifest  # noqa: E402


class TestCliWrapperCatalog(unittest.TestCase):
    """Verifies Stage-6 20-binary Metaxy CLI catalog, routes, and pruning."""

    def test_primaryTarget(self) -> None:
        """Resolve primary scripts and return None for suite dispatchers."""
        cat = workspace.CliWrapperCatalog
        self.assertIsNone(cat.primaryTarget("mxy"))
        self.assertIsNone(cat.primaryTarget("mchatx"))
        self.assertIsNone(cat.primaryTarget("chatx"))
        self.assertEqual(cat.primaryTarget("maudio"), "audio/bin/audio.py")
        self.assertEqual(cat.primaryTarget("hcip"), "hcip/bin/hcip.py")
        self.assertEqual(cat.primaryTarget("mtasks"), "tasks/bin/sync_todos.py")
        self.assertEqual(cat.primaryTarget("mmail"), "mail/bin/dispatch_rfqs.py")
        self.assertEqual(cat.primaryTarget("mqs"), "qs/bin/qs.py")
        self.assertEqual(cat.primaryTarget("mfin"), "finance/bin/finance_cli.py")
        self.assertEqual(cat.primaryTarget("mm"), "media/bin/media.py")
        self.assertEqual(cat.primaryTarget("mlearn"), "learn/bin/learn_server.py")
        self.assertEqual(cat.primaryTarget("mnode"), "node/bin/node_cli.py")
        self.assertEqual(cat.primaryTarget("mfood"), "food/bin/food.py")
        self.assertEqual(
            cat.primaryTarget("trawler"), "trawler/bin/trawler_cli.py"
        )
        self.assertEqual(cat.primaryTarget("magent"), "agent/bin/magent.py")
        self.assertEqual(
            cat.primaryTarget("hays"), "hays/bin/publish_portal.py"
        )

    def test_subcommandTargets(self) -> None:
        """Expose renamed post-Stage-6 script paths across suite CLIs."""
        cat = workspace.CliWrapperCatalog
        mxy_subs = cat.subcommandTargets("mxy")
        self.assertEqual(mxy_subs["repos"], "core/bin/mxy_repos.py")
        self.assertEqual(mxy_subs["release"], "tasks/bin/mxy_release.py")
        self.assertEqual(mxy_subs["services"], "tasks/bin/mxy_services.py")
        self.assertEqual(mxy_subs["sprint"], "tasks/bin/chatx_sprint.py")
        self.assertEqual(mxy_subs["work"], "tasks/bin/mxy_work.py")
        self.assertEqual(
            cat.subcommandTargets("mtasks")["work"], "tasks/bin/mxy_work.py"
        )

        chatx_subs = cat.subcommandTargets("chatx")
        self.assertEqual(chatx_subs, cat.subcommandTargets("mchatx"))
        self.assertEqual(chatx_subs["server"], "chatx/bin/chatx_server.py")
        self.assertEqual(chatx_subs["check"], "chatx/bin/check_chatx.js")

        audio_subs = cat.subcommandTargets("maudio")
        self.assertEqual(audio_subs["live"], "audio/bin/audio_live.py")
        self.assertEqual(
            audio_subs["migrate"], "audio/bin/migrate_audio_layout.py"
        )
        self.assertEqual(
            cat.subcommandTargets("mmail")["hub"], "mail/bin/mail_hub.py"
        )
        agent_subs = cat.subcommandTargets("magent")
        self.assertEqual(agent_subs["status"], "agent/bin/cluster_status.py")
        self.assertEqual(agent_subs["pull"], "agent/bin/pull_sync.py")
        self.assertEqual(agent_subs["setup"], "agent/bin/cluster_setup.py")
        self.assertEqual(agent_subs["orchestrate"], "agent/bin/orchestrate.py")
        self.assertEqual(agent_subs["env"], "agent/bin/env_instantiate.py")
        self.assertEqual(agent_subs["todo"], "agent/bin/todo.py")

    def test_prependArgs(self) -> None:
        """Prepend diagnose subcommand on status aliases only."""
        cat = workspace.CliWrapperCatalog
        for cli_name in ("mxy", "mtasks", "mchatx", "chatx"):
            self.assertEqual(cat.prependArgs(cli_name, "status"), ("diagnose",))
        self.assertEqual(cat.prependArgs("mxy", "services"), ())
        self.assertEqual(cat.prependArgs("hcip", "spec"), ())

    def test_projectDirForSuite(self) -> None:
        """Map m-prefixed suite CLIs onto their target project folder slugs."""
        cat = workspace.CliWrapperCatalog
        self.assertEqual(cat.projectDirForSuite("mxy"), "core")
        self.assertEqual(cat.projectDirForSuite("maudio"), "audio")
        self.assertEqual(cat.projectDirForSuite("mchatx"), "chatx")
        self.assertEqual(cat.projectDirForSuite("chatx"), "chatx")
        self.assertEqual(cat.projectDirForSuite("magent"), "agent")
        self.assertEqual(cat.projectDirForSuite("hcip"), "hcip")

    def test_allPrunableNames(self) -> None:
        """Exclude retired sprint, chelax, and wmc from active NAMED_BINARIES."""
        cat = workspace.CliWrapperCatalog
        self.assertEqual(cat.PTH_FILENAME, "metaxy_workspace.pth")
        self.assertIn("metaclaw_workspace.pth", cat.LEGACY_PTH_FILENAMES)
        for retired in ("sprint", "chelax", "wmc", "rfq", "audiox", "hays75"):
            self.assertNotIn(retired, cat.NAMED_BINARIES)
            self.assertIn(retired, cat.RETIRED_BINARIES)
            self.assertIn(retired, cat.allPrunableNames())

    def test_isGeneratedWrapper(self) -> None:
        """Match Metaxy and legacy MetaClaw wrapper headers and skip others."""
        cat = workspace.CliWrapperCatalog
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            mxy_w = root / "mxy"
            mxy_w.write_text(
                '#!/usr/bin/env python3\n"""Zero-CWD Metaxy PATH CLI wrapper."""\n',
                encoding="utf-8",
            )
            leg_w = root / "chelax"
            leg_w.write_text(
                '#!/usr/bin/env python3\n"""Zero-CWD MetaClaw PATH CLI wrapper."""\n',
                encoding="utf-8",
            )
            foreign = root / "mm"
            foreign.write_text("#!/bin/sh\necho third-party\n", encoding="utf-8")

            self.assertTrue(cat.isGeneratedWrapper(mxy_w))
            self.assertTrue(cat.isGeneratedWrapper(leg_w))
            self.assertFalse(cat.isGeneratedWrapper(foreign))
            self.assertFalse(cat.isGeneratedWrapper(root / "missing"))

    def test_flow_manifestParity(self) -> None:
        """Verify 20-binary roster covers public repos.json plus local CLIs."""
        repo_root = Path(__file__).resolve().parents[6]
        manifest = workspace.RepoManifest(projects_root=repo_root)
        pub_clis = [
            cli_tok
            for entry in manifest.loadPublic()["repos"]
            for cli_tok in entry.get("cli", ())
        ]
        named = workspace.CliWrapperCatalog.NAMED_BINARIES
        self.assertIn("magent", pub_clis)
        self.assertEqual([c for c in named if c in set(pub_clis)], pub_clis)
        merged_clis = {
            cli_tok
            for entry in manifest.listRepos()
            for cli_tok in entry.get("cli", ())
        }
        known_private = {"mmedia", "mm", "hcip", "mhays", "hays"}
        self.assertEqual(set(named), merged_clis | known_private)
        self.assertEqual(len(named), 20)


if __name__ == "__main__":
    unittest.main()
