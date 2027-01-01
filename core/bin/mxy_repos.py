#!/usr/bin/env python3
"""Zero-CWD CLI for split repository manifests, Git status, and OPSEC leak audits."""

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence

PROJECT_ROOT = Path(__file__).resolve().parents[1]
LIB_PYTHON = PROJECT_ROOT / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # PublicLeakAuditor, RepoManifest  # noqa: E402


def _addRegisterSubparser(sub: Any) -> None:
    """Attach register and unregister subparsers onto sub."""
    p_reg = sub.add_parser("register", help="Register or update a repository entry.")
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
    p_reg.add_argument("--cli", action="append", default=[], help="Named CLI wrapper token.")
    p_reg.add_argument(
        "--port", action="append", type=int, default=[], dest="ports",
        help="Reserved local TCP port.",
    )
    p_reg.add_argument("--lfs", action="append", default=[], dest="lfs_patterns", help="Git LFS glob.")
    p_reg.add_argument("--required", action="store_true", help="Mark repository as required.")
    p_reg.add_argument("--local", action="store_true", help="Force config/local/repos.json.")

    p_unreg = sub.add_parser("unregister", help="Remove a repository from manifest.")
    p_unreg.add_argument("identifier", help="Repo id, dir, or target_dir.")
    p_unreg.add_argument("--local-only", action="store_true", help="Search only config/local/repos.json.")
    p_unreg.add_argument("--public-only", action="store_true", help="Search only config/repos.json.")


def buildParser() -> argparse.ArgumentParser:
    """Build CLI parser for list, status, register, unregister, verify, and audit."""
    ap = argparse.ArgumentParser(
        description="Manage split public/local repository manifests, Git status, and OPSEC audits."
    )
    ap.add_argument("--projects-root", default=None, help="Optional override for PROJECTS_ROOT.")
    sub = ap.add_subparsers(dest="subcommand", required=True)

    p_list = sub.add_parser("list", help="List merged repository entries.")
    p_list.add_argument("--visibility", choices=("public", "private"), default=None)
    p_list.add_argument("--present-only", action="store_true", help="Include only present repos.")
    p_list.add_argument("--json", action="store_true", help="Emit JSON output.")

    p_st = sub.add_parser("status", help="Inspect Git branch, HEAD, dirty state, and upstream sync.")
    p_st.add_argument("repos", nargs="*", default=None, help="Optional repo ids or dirs.")
    p_st.add_argument("--visibility", choices=("public", "private"), default=None)
    p_st.add_argument("--dirty-only", action="store_true", help="Show only dirty or unsynced repos.")
    p_st.add_argument("--json", action="store_true", help="Emit JSON output.")

    _addRegisterSubparser(sub)

    p_ver = sub.add_parser("verify", help="Verify OPSEC split and 1..N subset scale invariants.")
    p_ver.add_argument("--strict-registered", action="store_true", help="Fail on unregistered dirs.")
    p_ver.add_argument("--json", action="store_true", help="Emit JSON output.")

    p_aud = sub.add_parser("audit", help="Run two-tier PublicLeakAuditor across public repos.")
    p_aud.add_argument("repos", nargs="*", default=None, help="Optional repo ids or dirs.")
    p_aud.add_argument("--strict", action="store_true", help="Fail on Tier B in addition to Tier A.")
    p_aud.add_argument("--all-registered", action="store_true", help="Audit absent public entries too.")
    p_aud.add_argument("--json", action="store_true", help="Emit JSON output.")
    return ap


def _runList(manifest: workspace.RepoManifest, args: argparse.Namespace) -> int:
    """List merged public and local repository entries."""
    repos = manifest.listRepos(visibility=args.visibility, present_only=bool(args.present_only))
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


def _gitQuery(git_bin: str, repo_dir: Path, git_args: Sequence[str]) -> Optional[str]:
    """Run read-only git command in repo_dir and return stripped stdout on rc=0."""
    try:
        res = subprocess.run(
            [git_bin, "-C", str(repo_dir), *list(git_args)],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    return (res.stdout or "").strip() if res.returncode == 0 else None


def _inspectRepoGit(
    manifest: workspace.RepoManifest, entry: Mapping[str, Any], git_bin: str
) -> Dict[str, Any]:
    """Collect branch, HEAD, dirty count, author, and ahead/behind for one repo."""
    rel_dir = str(entry["dir"])
    resolved = manifest.resolveRepoDir(entry)
    if resolved is not None:
        repo_dir = resolved
    else:
        cand = manifest.projects_root if rel_dir == "." else (manifest.projects_root / rel_dir)
        repo_dir = cand if cand.is_dir() else (manifest.projects_root / str(entry["target_dir"]))
    has_git = (repo_dir / ".git").exists()
    base: Dict[str, Any] = {
        "id": entry["id"],
        "dir": rel_dir,
        "visibility": entry["visibility"],
        "source": entry.get("source", "public"),
        "owner": entry["owner"],
        "remote_url": entry["remote_url"],
        "git": has_git,
        "branch": None,
        "head": None,
        "dirty": 0,
        "ahead": 0,
        "behind": 0,
        "author": None,
    }
    if not has_git:
        return base
    base["branch"] = _gitQuery(git_bin, repo_dir, ["rev-parse", "--abbrev-ref", "HEAD"])
    base["head"] = _gitQuery(git_bin, repo_dir, ["rev-parse", "--short", "HEAD"])
    base["author"] = _gitQuery(git_bin, repo_dir, ["log", "-1", "--format=%an (%ae)"])
    porc = _gitQuery(git_bin, repo_dir, ["status", "--porcelain"]) or ""
    base["dirty"] = len([ln for ln in porc.splitlines() if ln.strip()])
    lr = _gitQuery(git_bin, repo_dir, ["rev-list", "--left-right", "--count", "HEAD...@{u}"])
    if lr:
        parts = lr.split()
        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
            base["ahead"], base["behind"] = int(parts[0]), int(parts[1])
    return base


def _runStatus(manifest: workspace.RepoManifest, args: argparse.Namespace) -> int:
    """Inspect multi-repository Git worktree status across present manifest entries."""
    git_bin = shutil.which("git") or "git"
    entries = manifest.listRepos(visibility=args.visibility, present_only=True)
    if args.repos:
        wanted = {str(r).strip().strip("/") for r in args.repos if str(r).strip()}
        entries = [
            e for e in entries
            if e["id"] in wanted or e["dir"] in wanted or e["target_dir"] in wanted
        ]
    rows: List[Dict[str, Any]] = [_inspectRepoGit(manifest, e, git_bin) for e in entries]
    dirty_n = sum(1 for r in rows if r["dirty"] > 0 or not r["git"])
    ahead_n = sum(1 for r in rows if r["ahead"] > 0)
    behind_n = sum(1 for r in rows if r["behind"] > 0)
    shown = [
        r for r in rows
        if not args.dirty_only or not r["git"] or r["dirty"] > 0 or r["ahead"] > 0 or r["behind"] > 0
    ]
    if args.json:
        print(json.dumps({
            "ok": True,
            "count": len(shown),
            "total_present": len(rows),
            "dirty_repos": dirty_n,
            "ahead_repos": ahead_n,
            "behind_repos": behind_n,
            "repos": shown,
        }, indent=2))
        return 0
    for r in shown:
        br = r["branch"] or ("-" if r["git"] else "NO-GIT")
        hd = r["head"] or "-"
        au = r["author"] or "-"
        print(
            f"{r['id']:<10} {r['visibility']:<7} branch={br:<8} head={hd:<9} "
            f"dirty={r['dirty']:<3} sync=+{r['ahead']}/-{r['behind']}  {au}"
        )
    print(
        f"[OK] {len(rows)} repo(s) inspected "
        f"({dirty_n} dirty, {ahead_n} ahead, {behind_n} behind)."
    )
    return 0


def _runRegister(manifest: workspace.RepoManifest, args: argparse.Namespace) -> int:
    """Register or update a repository manifest entry."""
    entry: Dict[str, Any] = {
        "id": args.repo_id,
        "visibility": args.visibility,
        "package": args.package,
        "cli": list(args.cli or ()),
        "ports": list(args.ports or ()),
        "lfs_patterns": list(args.lfs_patterns or ()),
    }
    for attr, key in (
        ("dir", "dir"), ("target_dir", "target_dir"), ("owner", "owner"),
        ("repo", "repo"), ("license", "license"), ("ssh_host", "ssh_host"),
        ("remote_url", "remote_url"),
    ):
        val = getattr(args, attr, None)
        if val is not None:
            entry[key] = val
    if args.required:
        entry["required"] = True
    saved = manifest.registerRepo(entry, local=(True if args.local else None))
    print(
        f"[OK] Registered {saved['id']} ({saved['visibility']}) in "
        f"{saved['source']} manifest -> {saved['remote_url']}"
    )
    return 0


def _runUnregister(manifest: workspace.RepoManifest, args: argparse.Namespace) -> int:
    """Unregister a repository manifest entry."""
    local_opt: Optional[bool] = (
        True if args.local_only else (False if args.public_only else None)
    )
    res = manifest.unregisterRepo(args.identifier, local=local_opt)
    if not res["removed"]:
        print(f"[MISS] Repository not found: {args.identifier}", file=sys.stderr)
        return 1
    print(f"[OK] Unregistered {res['id']} from {res['source']} manifest.")
    return 0


def _runVerify(manifest: workspace.RepoManifest, args: argparse.Namespace) -> int:
    """Verify OPSEC manifest split and 1..N subset scale invariants."""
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


def _runAudit(manifest: workspace.RepoManifest, args: argparse.Namespace) -> int:
    """Run two-tier PublicLeakAuditor across selected public repositories."""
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
    root = Path(args.projects_root).expanduser().resolve() if args.projects_root else None
    manifest = workspace.RepoManifest(projects_root=root)
    dispatch = {
        "list": _runList,
        "status": _runStatus,
        "register": _runRegister,
        "unregister": _runUnregister,
        "verify": _runVerify,
        "audit": _runAudit,
    }
    try:
        return dispatch[args.subcommand](manifest, args)
    except ValueError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1


def main() -> None:
    """CLI entrypoint raising SystemExit with runCli return status."""
    raise SystemExit(runCli())


if __name__ == "__main__":
    main()
