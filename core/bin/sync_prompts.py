#!/usr/bin/env python3
"""Zero-CWD CLI to compile, prune, or verify MV3 prompts_catalog.json files."""

import argparse
import sys
from pathlib import Path
from typing import Optional, Sequence

PROJECT_ROOT = Path(__file__).resolve().parents[1]
LIB_PYTHON = PROJECT_ROOT / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # PromptSyncEngine  # noqa: E402


def buildParser() -> argparse.ArgumentParser:
    """Build Zero-CWD CLI argument parser for PromptSyncEngine."""
    parser = argparse.ArgumentParser(
        description=(
            "Compile config/prompts Markdown templates and snippets into "
            "offline prompts_catalog.json files or verify target parity."
        )
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Write compiled data/prompts_catalog.json files across targets.",
    )
    parser.add_argument(
        "--prune",
        action="store_true",
        help="Remove *.bak/*~ backups and unreferenced retired snippets.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview catalog updates and prunes without mutating disk.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify compiled prompts_catalog.json files match config/prompts.",
    )
    parser.add_argument(
        "--disallow-backups",
        action="store_true",
        help="With --check, fail if any *.bak/*~ file exists under config/prompts.",
    )
    parser.add_argument(
        "-t",
        "--target",
        action="append",
        dest="targets",
        default=None,
        help="Restrict sync or check to project(s) (gemx, audiox).",
    )
    parser.add_argument(
        "--projects-root",
        default=None,
        help="Optional override for PROJECTS_ROOT.",
    )
    return parser


build_parser = buildParser


def runCli(argv: Optional[Sequence[str]] = None) -> int:
    """Execute prompt catalog sync or check and return POSIX exit code."""
    args = buildParser().parse_args(list(argv) if argv is not None else None)
    root = (
        Path(args.projects_root).expanduser().resolve()
        if args.projects_root
        else None
    )
    engine = workspace.PromptSyncEngine(projects_root=root)

    if args.check and not args.apply:
        res = engine.checkTargets(
            only_projects=args.targets,
            disallow_backups=args.disallow_backups,
        )
        if not res["ok"]:
            for err in res["errors"]:
                print(f"  [ERROR] {err}", file=sys.stderr)
            return 1
        print(
            f"[OK] Verified {len(res['verified'])} prompt catalog(s) "
            f"(sha12={res['catalog_sha12']})."
        )
        return 0

    try:
        res = engine.syncTargets(
            only_projects=args.targets,
            dry_run=args.dry_run,
            prune_stale=args.prune,
        )
    except (OSError, ValueError, KeyError) as exc:
        print(f"  [ERROR] {exc}", file=sys.stderr)
        return 1

    tag = "[DRY-RUN]" if args.dry_run else "[SYNC-PROMPTS]"
    for rel in res["written"]:
        print(f"  {tag} Updated {rel}")
    for rel in res["pruned"]:
        print(f"  {tag} Pruned {rel}")
    print(
        f"{tag} {len(res['written'])} updated, "
        f"{len(res['unchanged'])} current, "
        f"{len(res['pruned'])} pruned "
        f"({res['prompt_count']} prompts, {res['snippet_count']} snippets, "
        f"sha12={res['catalog_sha12']})."
    )
    return 0


run_cli = runCli


def main(argv: Optional[Sequence[str]] = None) -> None:
    """CLI entrypoint exiting with runCli status code."""
    sys.exit(runCli(argv))


if __name__ == "__main__":
    main()
