#!/usr/bin/env python3
"""Zero-CWD CLI for split repository manifests and two-tier public leak audits."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, Optional, Sequence

PROJECT_ROOT = Path(__file__).resolve().parents[1]
LIB_PYTHON = PROJECT_ROOT / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # PublicLeakAuditor, RepoManifest  # noqa: E402


def buildParser() -> argparse.ArgumentParser:
    """Build CLI parser for list, register, unregister, verify, and audit."""
    ap = argparse.ArgumentParser(
        description=( "Manage split public/local repository manifests and run two-tier "
        "OPSEC leak audits." )
    )
    ap.add_argument("--projects-root", default=None, help="Optional override for PROJECTS_ROOT.")
    sub = ap.add_subparsers(dest="subcommand", required=True)

    p_list = sub.add_parser("list", help="List merged repository entries.")
    p_list.add_argument(
        "--visibility", choices=("public", "private"), default=None,
        help="Filter repositories by visibility."
    )
    p_list.add_argument(
        "--present-only", action="store_true",
        help="Include only repositories currently present on disk."
    )
    p_list.add_argument("--json", action="store_true", help="Emit JSON output.")

    p_reg = sub.add_parser(
        "register", help="Register or update a repository entry."
    )
    p_reg.add_argument("--id", required=True, dest="repo_id", help="Repo slug.")
    p_reg.add_argument("--dir", default=None, help="Current workspace dir.")
    p_reg.add_argument("--target-dir", default=None, help="Target Stage-6 dir.")
    p_reg.add_argument("--owner", default=None, help="GitHub account owner.")
    p_reg.add_argument("--repo", default=None, help="Remote repository name.")
    p_reg.add_argument(
        "--visibility",
        choices=("public", "private"),
        default="public",
        help="Repository visibility (routes private to config/local/repos.json).",
    )
    p_reg.add_argument("--license", default=None, help="SPDX license string.")
    p_reg.add_argument("--ssh-host", default=None, help="SSH config host alias.")
    p_reg.add_argument("--remote-url", default=None, help="Explicit git URL.")
    p_reg.add_argument("--package", default="", help="Python/JS package name.")
    p_reg.add_argument(
        "--cli", action="append", default=[], help="Named CLI wrapper token."
    )
    p_reg.add_argument(
        "--port",
        action="append",
        type=int,
        default=[],
        dest="ports",
        help="Reserved local TCP port.",
    )
    p_reg.add_argument(
        "--lfs",
        action="append",
        default=[],
        dest="lfs_patterns",
        help="Git LFS glob pattern.",
    )
    p_reg.add_argument(
        "--required",
        action="store_true",
        help="Mark repository as required in every checkout.",
    )
    p_reg.add_argument(
        "--local",
        action="store_true",
        help="Force persistence into gitignored config/local/repos.json.",
    )

    p_unreg = sub.add_parser(
        "unregister", help="Remove a repository from public or local manifest."
    )
    p_unreg.add_argument("identifier", help="Repo id, dir, or target_dir.")
    p_unreg.add_argument(
        "--local-only",
        action="store_true",
        help="Search only config/local/repos.json.",
    )
    p_unreg.add_argument(
        "--public-only",
        action="store_true",
        help="Search only config/repos.json.",
    )

    p_ver = sub.add_parser(
        "verify", help="Verify OPSEC split and 1..N subset scale invariants."
    )
    p_ver.add_argument(
        "--strict-registered",
        action="store_true",
        help="Fail when a formal sibling directory is absent from manifests.",
    )
    p_ver.add_argument("--json", action="store_true", help="Emit JSON output.")

    p_aud = sub.add_parser(
        "audit", help="Run two-tier PublicLeakAuditor across public repos."
    )
    p_aud.add_argument(
        "repos", nargs="*", default=None, help="Optional repo ids or dirs."
    )
    p_aud.add_argument(
        "--strict",
        action="store_true",
        help="Fail on Tier B pre-Stage-7 scrub warnings in addition to Tier A.",
    )
    p_aud.add_argument(
        "--all-registered",
        action="store_true",
        help="Audit registered public entries even if absent on disk.",
    )
    p_aud.add_argument("--json", action="store_true", help="Emit JSON output.")
    return ap


def _runList(
    manifest: workspace.RepoManifest, args: argparse.Namespace
) -> int:
    repos = manifest.listRepos(
        visibility=args.visibility, present_only=bool(args.present_only)
    )
    if args.json:
        print(json.dumps({"count": len(repos), "repos": repos}, indent=2))
        return 0
    for item in repos:
        present = "present" if manifest.isRepoPresent(item) else "absent"
        print(
            f"{item['id']:<10} dir={item['dir']:<10} target={item['target_dir']:<10} "
            f"{item['visibility']:<7} {item['owner']}/{item['repo']:<16} "
            f"[{item['source']}:{present}]"
        )
    return 0


def _runRegister(
    manifest: workspace.RepoManifest, args: argparse.Namespace
) -> int:
    entry: Dict[str, Any] = {
        "id": args.repo_id,
        "visibility": args.visibility,
        "package": args.package,
        "cli": list(args.cli or ()),
        "ports": list(args.ports or ()),
        "lfs_patterns": list(args.lfs_patterns or ()),
    }
    if args.dir is not None:
        entry["dir"] = args.dir
    if args.target_dir is not None:
        entry["target_dir"] = args.target_dir
    if args.owner is not None:
        entry["owner"] = args.owner
    if args.repo is not None:
        entry["repo"] = args.repo
    if args.license is not None:
        entry["license"] = args.license
    if args.ssh_host is not None:
        entry["ssh_host"] = args.ssh_host
    if args.remote_url is not None:
        entry["remote_url"] = args.remote_url
    if args.required:
        entry["required"] = True
    local_flag: Optional[bool] = True if args.local else None
    saved = manifest.registerRepo(entry, local=local_flag)
    print(
        f"[OK] Registered {saved['id']} ({saved['visibility']}) in "
        f"{saved['source']} manifest -> {saved['remote_url']}"
    )
    return 0


def _runUnregister(
    manifest: workspace.RepoManifest, args: argparse.Namespace
) -> int:
    local_opt: Optional[bool] = (
        True if args.local_only else (False if args.public_only else None)
    )
    res = manifest.unregisterRepo(args.identifier, local=local_opt)
    if not res["removed"]:
        print(f"[MISS] Repository not found: {args.identifier}", file=sys.stderr)
        return 1
    print(f"[OK] Unregistered {res['id']} from {res['source']} manifest.")
    return 0


def _runVerify(
    manifest: workspace.RepoManifest, args: argparse.Namespace
) -> int:
    res = manifest.verifyScale(strict_registered=bool(args.strict_registered))
    if args.json:
        print(json.dumps(res, indent=2))
    elif res["ok"]:
        print(
            f"[OK] RepoManifest verified ({len(res['present_ids'])} present, "
            f"{len(res['absent_optional_ids'])} optional absent)."
        )
    else:
        for err in res["errors"]:
            print(f"[FAIL] {err}", file=sys.stderr)
    return 0 if res["ok"] else 1


def _runAudit(
    manifest: workspace.RepoManifest, args: argparse.Namespace
) -> int:
    auditor = workspace.PublicLeakAuditor(
        projects_root=manifest.projects_root, manifest=manifest
    )
    res = auditor.auditRepos(
        repo_ids=args.repos if args.repos else None,
        strict=bool(args.strict),
        present_only=not bool(args.all_registered),
    )
    if args.json:
        print(json.dumps(res, indent=2))
    else:
        stream = sys.stdout if res["ok"] else sys.stderr
        print(auditor.formatReport(res), file=stream)
    return 0 if res["ok"] else 1


def runCli(argv: Optional[Sequence[str]] = None) -> int:
    """Parse argv, execute requested subcommand, and return POSIX exit code."""
    parser = buildParser()
    raw = list(argv) if argv is not None else sys.argv[1 :]
    norm: list[str] = []
    root_override: Optional[str] = None
    idx = 0
    while idx < len(raw):
        tok = raw[idx]
        if tok == "--projects-root" and idx + 1 < len(raw):
            root_override = raw[idx + 1]
            idx += 2
            continue
        if tok.startswith("--projects-root="):
            root_override = tok.split("=", 1)[1]
            idx += 1
            continue
        norm.append(tok)
        idx += 1
    if root_override is not None:
        norm = ["--projects-root", root_override, *norm]
    args = parser.parse_args(norm)
    root = (
        Path(args.projects_root).expanduser().resolve()
        if args.projects_root
        else None
    )
    manifest = workspace.RepoManifest(projects_root=root)
    try:
        if args.subcommand == "list":
            return _runList(manifest, args)
        if args.subcommand == "register":
            return _runRegister(manifest, args)
        if args.subcommand == "unregister":
            return _runUnregister(manifest, args)
        if args.subcommand == "verify":
            return _runVerify(manifest, args)
        return _runAudit(manifest, args)
    except ValueError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1


def main() -> None:
    """CLI entrypoint raising SystemExit with runCli return status."""
    raise SystemExit(runCli())


if __name__ == "__main__":
    main()
