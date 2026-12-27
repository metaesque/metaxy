#!/usr/bin/env python3
"""Zero-CWD CLI to install or verify metaclaw_workspace.pth and PATH binaries."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

_PROJECTS_ROOT = Path(__file__).resolve().parents[2]
_COMMON_LIB = _PROJECTS_ROOT / "core" / "lib" / "python"
if _COMMON_LIB.is_dir() and str(_COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(_COMMON_LIB))

from mxy.core import workspace  # BaseWorkspacePaths, WorkspaceEnvInstaller  # noqa: E402


def buildParser() -> argparse.ArgumentParser:
    """Build zero-CWD argument parser with backtick-free help descriptions."""
    parser = argparse.ArgumentParser(
        description=(
            "Install or verify MetaClaw PEP 420 virtualenv .pth bootstrap "
            "and isolated zero-CWD named PATH CLI wrappers."
        )
    )
    parser.add_argument(
        "--install",
        action="store_true",
        help="Write metaclaw_workspace.pth and install isolated CLI wrappers.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify metaclaw_workspace.pth and isolated CLI wrappers without writes.",
    )
    parser.add_argument(
        "--dispatch",
        metavar="BINARY",
        default=None,
        help="Dispatch named CLI wrapper BINARY with trailing arguments.",
    )
    parser.add_argument(
        "--projects-root",
        default=None,
        help="Explicit PROJECTS_ROOT directory override.",
    )
    parser.add_argument(
        "--venv",
        default=None,
        help="Explicit Python virtualenv root directory override.",
    )
    parser.add_argument(
        "--require-venv",
        action="store_true",
        help="Fail closed when no active Python virtualenv is detected.",
    )
    parser.add_argument(
        "--no-root-bin",
        action="store_true",
        help="Skip installing or checking wrappers under PROJECTS_ROOT/bin.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Emit machine-readable JSON status output.",
    )
    parser.add_argument(
        "dispatch_args",
        nargs=argparse.REMAINDER,
        help="Arguments forwarded when --dispatch BINARY is specified.",
    )
    return parser


def formatReport(mode: str, payload: Dict[str, Any]) -> str:
    """Format human-readable single-screen summary for install or check runs."""
    status = "OK" if payload.get("ok") else "FAIL"
    venv_bin = payload.get("venv_metaxy_bin_dir") or payload.get("venv_bin_dir")
    lines: List[str] = [
        f"[{status}] MetaClaw workspace environment ({mode})",
        f"  projects_root : {payload.get('projects_root')}",
        f"  venv_root     : {payload.get('venv_root') or '(none detected)'}",
        f"  pth_path      : {payload.get('pth_path') or '(skipped - no venv)'}",
        f"  venv_bin_dir  : {venv_bin or '(skipped - no venv)'}",
        f"  root_bin_dir  : {payload.get('root_bin_dir') or '(disabled)'}",
    ]
    if mode == "install":
        wrappers = payload.get("written_wrappers") or []
        pruned = payload.get("pruned_legacy_wrappers") or []
        lines.append(f"  wrappers      : {len(wrappers)} written")
        if pruned:
            lines.append(f"  pruned_legacy : {len(pruned)} removed from venv bin")
    else:
        installed = payload.get("installed_binaries") or []
        missing = payload.get("missing_binaries") or []
        legacy = payload.get("legacy_wrappers") or []
        lines.append(
            f"  wrappers      : {len(installed)} verified, {len(missing)} missing"
        )
        if legacy:
            lines.append(f"  legacy_bin    : {len(legacy)} stale in venv bin")
        for err in payload.get("errors") or []:
            lines.append(f"  error         : {err}")
    return "\n".join(lines)


def main(argv: Optional[Sequence[str]] = None) -> int:
    """Execute install, check, or dispatch workflow for MetaClaw CLI environment."""
    parser = buildParser()
    args = parser.parse_args(argv)
    resolved_root = (
        Path(args.projects_root).expanduser().resolve()
        if args.projects_root
        else workspace.BaseWorkspacePaths.resolveWorkspaceRoot(
            anchor_file=Path(__file__)
        )
    )
    installer = workspace.WorkspaceEnvInstaller(
        projects_root=resolved_root,
        venv_root=args.venv,
    )

    if args.dispatch:
        forwarded = list(args.dispatch_args or [])
        if forwarded and forwarded[0] == "--":
            forwarded = forwarded[1:]
        return installer.dispatchCli(args.dispatch, forwarded)

    include_root_bin = not bool(args.no_root_bin)
    try:
        if args.check and not args.install:
            result = installer.checkEnv(
                require_venv=bool(args.require_venv),
                include_root_bin=include_root_bin,
            )
            mode = "check"
        else:
            result = installer.installEnv(
                require_venv=bool(args.require_venv),
                include_root_bin=include_root_bin,
            )
            mode = "install"
    except (OSError, RuntimeError, ValueError) as exc:
        if args.json:
            print(json.dumps({"ok": False, "error": str(exc)}, indent=2))
        else:
            print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        stream = sys.stdout if result.get("ok") else sys.stderr
        print(formatReport(mode, result), file=stream)
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    raise SystemExit(main())
