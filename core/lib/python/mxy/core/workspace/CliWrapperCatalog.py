"""Declarative Stage-6 Metaxy PATH CLI wrapper roster and route catalog."""

from pathlib import Path
from typing import Dict, Optional, Tuple


class CliWrapperCatalog:
    """Defines metaxy_workspace.pth constants, 20 CLI wrappers, and targets."""

    PTH_FILENAME: str = "metaxy_workspace.pth"
    LEGACY_PTH_FILENAMES: Tuple[str, ...] = ("metaclaw_workspace.pth",)
    WRAPPER_MARKER: str = "Zero-CWD Metaxy PATH CLI wrapper"
    LEGACY_WRAPPER_MARKERS: Tuple[str, ...] = (
        "Zero-CWD Metaxy PATH CLI wrapper",
        "Zero-CWD MetaClaw PATH CLI wrapper",
    )

    NAMED_BINARIES: Tuple[str, ...] = (
        "mxy",
        "mtasks",
        "mchatx",
        "chatx",
        "maudio",
        "mmail",
        "mqs",
        "mfinance",
        "mfin",
        "mmedia",
        "mm",
        "mlearn",
        "mnode",
        "mfood",
        "mtrawler",
        "trawler",
        "magent",
        "hcip",
        "mhays",
        "hays",
    )

    RETIRED_BINARIES: Tuple[str, ...] = (
        "audiox",
        "chelax",
        "hays75",
        "metafin",
        "metamedia",
        "qs",
        "rfq",
        "sprint",
        "wmc",
    )

    SUITE_PROJECT_DIRS: Dict[str, str] = {
        "mxy": "core",
        "mchatx": "chatx",
        "chatx": "chatx",
        "maudio": "audio",
        "magent": "agent",
        "hcip": "hcip",
    }

    SUBCOMMAND_PREPEND_ARGS: Dict[str, Dict[str, Tuple[str, ...]]] = {
        "mxy": {"status": ("diagnose",)},
        "mtasks": {"status": ("diagnose",)},
        "mchatx": {"status": ("diagnose",)},
        "chatx": {"status": ("diagnose",)},
    }

    PRIMARY_TARGETS: Dict[str, Optional[str]] = {
        "mxy": None,
        "mtasks": "tasks/bin/sync_todos.py",
        "mchatx": None,
        "chatx": None,
        "maudio": "audio/bin/audio.py",
        "mmail": "mail/bin/dispatch_rfqs.py",
        "mqs": "qs/bin/qs.py",
        "mfinance": "finance/bin/finance_cli.py",
        "mfin": "finance/bin/finance_cli.py",
        "mmedia": "media/bin/media.py",
        "mm": "media/bin/media.py",
        "mlearn": "learn/bin/learn_server.py",
        "mnode": "node/bin/node_cli.py",
        "mfood": "food/bin/food.py",
        "mtrawler": "trawler/bin/trawler_cli.py",
        "trawler": "trawler/bin/trawler_cli.py",
        "magent": "agent/bin/magent.py",
        "hcip": "hcip/bin/hcip.py",
        "mhays": "hays/bin/publish_portal.py",
        "hays": "hays/bin/publish_portal.py",
    }

    _CHATX_SUBCOMMANDS: Dict[str, str] = {
        "server": "chatx/bin/chatx_server.py",
        "serve": "chatx/bin/chatx_server.py",
        "ctl": "chatx/bin/chatx_ctl.py",
        "bridge": "tasks/bin/chatx_bridge.py",
        "status": "tasks/bin/mxy_services.py",
        "services": "tasks/bin/mxy_services.py",
        "tabs": "tasks/bin/chatx_tabs.py",
        "ingest": "tasks/bin/sync_todos.py",
        "sprint": "tasks/bin/chatx_sprint.py",
        "exec": "tasks/bin/chatx_exec.py",
        "prompt": "tasks/bin/chatx_prompt.py",
        "test": "tasks/bin/run_tests.py",
        "bundle": "tasks/bin/bundle_project.py",
        "scan": "tasks/bin/scan_workspace.py",
        "check": "chatx/bin/check_chatx.js",
        "dom-audit": "chatx/bin/dom_audit.js",
    }

    _MEDIA_SUBCOMMANDS: Dict[str, str] = {
        "serve-api": "media/bin/serve_api.py",
        "daemon": "media/bin/run_daemon.py",
        "ingest-social": "media/bin/ingest_social.py",
        "deploy-cloudrun": "media/bin/deploy_cloudrun.py",
        "web-shell": "media/bin/generate_web_shell.py",
        "capture-fixture": "media/bin/capture_site_fixture.py",
    }

    _FINANCE_SUBCOMMANDS: Dict[str, str] = {
        "serve": "finance/bin/serve_finance.py",
    }

    _HAYS_SUBCOMMANDS: Dict[str, str] = {
        "deck": "hays/bin/check_meeting_deck.py",
        "check-deck": "hays/bin/check_meeting_deck.py",
    }

    _AGENT_SUBCOMMANDS: Dict[str, str] = {
        "status": "agent/bin/cluster_status.py",
        "pull": "agent/bin/pull_sync.py",
        "setup": "agent/bin/cluster_setup.py",
        "orchestrate": "agent/bin/orchestrate.py",
        "symlinks": "agent/bin/orchestrate.py",
        "env": "agent/bin/env_instantiate.py",
        "todo": "agent/bin/todo.py",
    }

    SUBCOMMAND_TARGETS: Dict[str, Dict[str, str]] = {
        "mxy": {
            "env": "core/bin/install_workspace_env.py",
            "repos": "core/bin/mxy_repos.py",
            "mail-creds": "core/bin/init_mail_credentials.py",
            "sync-vendor": "core/bin/sync_vendor.py",
            "sync-prompts": "core/bin/sync_prompts.py",
            "tokens": "core/bin/count_tokens.py",
            "fill-pdf": "core/bin/fill_pdf.py",
            "codemod": "core/bin/codemod_style.py",
            "test": "tasks/bin/run_tests.py",
            "tests": "tasks/bin/run_tests.py",
            "sprint": "tasks/bin/chatx_sprint.py",
            "work": "tasks/bin/mxy_work.py",
            "bridge": "tasks/bin/chatx_bridge.py",
            "ingest": "tasks/bin/sync_todos.py",
            "bundle": "tasks/bin/bundle_project.py",
            "scan": "tasks/bin/scan_workspace.py",
            "release": "tasks/bin/mxy_release.py",
            "bump-version": "tasks/bin/bump_version.py",
            "services": "tasks/bin/mxy_services.py",
            "status": "tasks/bin/mxy_services.py",
            "health": "tasks/bin/mxy_health.py",
            "git": "tasks/bin/mxy_git.py",
            "tabs": "tasks/bin/chatx_tabs.py",
            "exec": "tasks/bin/chatx_exec.py",
            "prompt": "tasks/bin/chatx_prompt.py",
        },
        "mtasks": {
            "ingest": "tasks/bin/sync_todos.py",
            "test": "tasks/bin/run_tests.py",
            "tests": "tasks/bin/run_tests.py",
            "sprint": "tasks/bin/chatx_sprint.py",
            "work": "tasks/bin/mxy_work.py",
            "bridge": "tasks/bin/chatx_bridge.py",
            "bundle": "tasks/bin/bundle_project.py",
            "scan": "tasks/bin/scan_workspace.py",
            "release": "tasks/bin/mxy_release.py",
            "bump-version": "tasks/bin/bump_version.py",
            "services": "tasks/bin/mxy_services.py",
            "status": "tasks/bin/mxy_services.py",
            "health": "tasks/bin/mxy_health.py",
            "git": "tasks/bin/mxy_git.py",
            "tabs": "tasks/bin/chatx_tabs.py",
            "exec": "tasks/bin/chatx_exec.py",
            "prompt": "tasks/bin/chatx_prompt.py",
            "chrome": "tasks/bin/launch_chrome.py",
            "net-doctor": "tasks/bin/net_doctor.py",
        },
        "mchatx": _CHATX_SUBCOMMANDS,
        "chatx": _CHATX_SUBCOMMANDS,
        "maudio": {
            "meetings": "audio/bin/run_meetings_pipeline.py",
            "pipeline": "audio/bin/run_meetings_pipeline.py",
            "import": "audio/bin/import_recordings.py",
            "prep": "audio/bin/prep_interview_audio.py",
            "serve": "audio/bin/prep_interview_audio.py",
            "live": "audio/bin/audio_live.py",
            "corpus": "audio/bin/export_corpus_queue.py",
            "html": "audio/bin/render_conversation_html.py",
            "speakers": "audio/bin/resolve_speakers.py",
            "clean": "audio/bin/clean_interview_audio.py",
            "bundle": "audio/bin/bundle_analysis.py",
            "summaries": "audio/bin/bundle_summaries.py",
            "migrate": "audio/bin/migrate_audio_layout.py",
            "reversion": "audio/bin/reversion_audio.py",
        },
        "mmail": {
            "hub": "mail/bin/mail_hub.py",
            "auto": "mail/bin/run_rfq_auto.py",
            "dispatch": "mail/bin/dispatch_rfqs.py",
        },
        "mqs": {
            "web": "qs/bin/qs_web.py",
            "takeout": "qs/bin/qs_takeout.py",
            "chrome": "qs/bin/qs_chrome.py",
            "food": "qs/bin/qs_food.py",
            "hostmon": "qs/bin/qs_hostmon.py",
            "journal": "qs/bin/qs_journal.py",
            "vlc": "qs/bin/qs_vlc.py",
        },
        "mfinance": _FINANCE_SUBCOMMANDS,
        "mfin": _FINANCE_SUBCOMMANDS,
        "mmedia": _MEDIA_SUBCOMMANDS,
        "mm": _MEDIA_SUBCOMMANDS,
        "mlearn": {
            "check": "learn/bin/check_learn.js",
        },
        "mnode": {
            "usbc": "node/bin/node_usbc.py",
        },
        "magent": _AGENT_SUBCOMMANDS,
        "hcip": {
            "spec": "hcip/bin/build_spec.py",
            "site": "hcip/bin/build_site.py",
            "website": "hcip/bin/build_website.py",
            "web": "hcip/bin/build_website.py",
            "bom": "hcip/bin/compile_bom.py",
            "era": "hcip/bin/build_era_eoi.py",
            "deck": "hcip/bin/build_deck.py",
            "family": "hcip/bin/build_family_guide.py",
            "portal": "hcip/bin/publish_hip_portal.py",
            "yt": "hcip/bin/fetch_yt_markdown.py",
            "test": "hcip/bin/run_hcip_tests.py",
            "tests": "hcip/bin/run_hcip_tests.py",
            "gantt": "hcip/bin/render_gantt.py",
            "dot": "hcip/bin/render_dot.py",
            "blueprint": "hcip/bin/render_site_blueprint.py",
            "corpus": "hcip/bin/compile_corpus_indexes.py",
            "cpa": "hcip/bin/compile_cpa_workbook.py",
            "atmb": "hcip/bin/scrape_atmb.py",
            "migrate": "hcip/bin/migrate_hcip_data.py",
            "split-md": "hcip/bin/split_md_for_gemini.py",
        },
        "mhays": _HAYS_SUBCOMMANDS,
        "hays": _HAYS_SUBCOMMANDS,
    }

    @classmethod
    def primaryTarget(cls, binary_name: str) -> Optional[str]:
        """Return primary relative entrypoint for binary_name, or None."""
        return cls.PRIMARY_TARGETS.get(str(binary_name or "").strip())

    @classmethod
    def subcommandTargets(cls, binary_name: str) -> Dict[str, str]:
        """Return subcommand-to-script mapping for binary_name."""
        clean = str(binary_name or "").strip()
        return dict(cls.SUBCOMMAND_TARGETS.get(clean) or {})

    @classmethod
    def prependArgs(cls, binary_name: str, subcommand: str) -> Tuple[str, ...]:
        """Return prepended CLI arguments for (binary_name, subcommand)."""
        by_sub = cls.SUBCOMMAND_PREPEND_ARGS.get(str(binary_name or "").strip())
        if not by_sub:
            return ()
        return tuple(by_sub.get(str(subcommand or "").strip()) or ())

    @classmethod
    def projectDirForSuite(cls, binary_name: str) -> str:
        """Resolve underlying project directory slug for a suite CLI."""
        clean = str(binary_name or "").strip()
        return cls.SUITE_PROJECT_DIRS.get(clean, clean)

    @classmethod
    def allPrunableNames(cls) -> Tuple[str, ...]:
        """Return union of active and retired CLI wrapper names for pruning."""
        return tuple(dict.fromkeys([*cls.NAMED_BINARIES, *cls.RETIRED_BINARIES]))

    @classmethod
    def isGeneratedWrapper(cls, candidate: Path) -> bool:
        """Return True only when candidate carries a generated wrapper marker."""
        if not candidate.is_file() or candidate.is_dir():
            return False
        try:
            with candidate.open("rb") as fh:
                head = fh.read(512).decode("utf-8", errors="ignore")
        except OSError:
            return False
        return any(marker in head for marker in cls.LEGACY_WRAPPER_MARKERS)
