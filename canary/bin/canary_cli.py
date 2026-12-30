#!/usr/bin/env python3
"""Zero-CWD CLI entrypoint for the canary proving-ground project."""

import argparse
import json
from pathlib import Path
import sys
from typing import Optional, Sequence

_SCRIPT_DIR = Path(__file__).resolve().parent
_PROJECT_ROOT = _SCRIPT_DIR.parent
for _py_dir in (
    _PROJECT_ROOT / "lib" / "python",
    _PROJECT_ROOT.parent / "core" / "lib" / "python",
):
    if _py_dir.is_dir() and str(_py_dir) not in sys.path:
        sys.path.insert(0, str(_py_dir))

from mxy import canary  # CanaryProbe  # noqa: E402


def buildParser() -> argparse.ArgumentParser:
    """Build zero-CWD argument parser for canary_cli.py."""
    parser = argparse.ArgumentParser(
        description="Run zero-CWD canary readiness checks for harness tests."
    )
    parser.add_argument(
        "--project-root",
        default=None,
        help="Optional override for the canary project root directory.",
    )
    parser.add_argument(
        "--label",
        default="ok",
        help="Diagnostic label echoed in the readiness result.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Exit non-zero unless canary seed metadata validates cleanly.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Emit machine-readable JSON readiness output.",
    )
    return parser


def runCli(argv: Optional[Sequence[str]] = None) -> int:
    """Execute canary CLI readiness probe and return POSIX exit status."""
    args = buildParser().parse_args(argv)
    probe = canary.CanaryProbe(project_root=args.project_root)
    verdict = probe.evaluatePing(label=args.label)
    if args.json:
        print(json.dumps(verdict, sort_keys=True))
    else:
        status = "OK" if verdict["ok"] else "FAIL"
        print(
            f"[canary:{status}] label={verdict['label']} "
            f"checks={verdict['check_count']}"
        )
    if args.check and not verdict["ok"]:
        return 1
    return 0


def main(argv: Optional[Sequence[str]] = None) -> int:
    """Entrypoint wrapper returning runCli exit code."""
    return runCli(argv)


if __name__ == "__main__":
    raise SystemExit(main())
