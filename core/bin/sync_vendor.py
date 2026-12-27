#!/usr/bin/env python3
"""Zero-CWD cross-OS CLI to sync, prune, or verify pinned mxy/common JS."""

import argparse
import datetime
import hashlib
import json
import sys
from pathlib import Path
from typing import Any, Dict, Optional, Sequence

PROJECT_ROOT = Path(__file__).resolve().parents[1]
LIB_PYTHON = PROJECT_ROOT / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # AtomicFileWriter, VendorSyncEngine  # noqa: E402


def configureUtf8Streams() -> None:
    """Reconfigure stdout and stderr to UTF-8 with safe error replacement."""
    for stream in (sys.stdout, sys.stderr):
        reconfig = getattr(stream, "reconfigure", None)
        if callable(reconfig):
            try:
                reconfig(encoding="utf-8", errors="replace")
            except (OSError, ValueError):
                pass


def computeLfSha256(file_path: Path) -> Optional[str]:
    """Compute 64-hex LF-normalized UTF-8 SHA-256 of file_path, or None."""
    if not file_path.is_file():
        return None
    try:
        with open(
            file_path, "r", encoding="utf-8", errors="replace", newline=""
        ) as handle:
            raw = handle.read()
    except OSError:
        return None
    norm = raw.replace("\r\n", "\n").replace("\r", "\n")
    return hashlib.sha256(norm.encode("utf-8")).hexdigest()


def snapshotPreSyncShas(
    engine: workspace.VendorSyncEngine,
) -> Dict[str, Optional[str]]:
    """Capture pre-sync SHA-256 digests across present configured targets."""
    pre_shas: Dict[str, Optional[str]] = {}
    try:
        cfg = engine.loadConfig()
    except (OSError, ValueError):
        return pre_shas
    src_rel = str(cfg.get("sourceDir") or "core/lib/javascript/mxy/core")
    gen_rel = f"{src_rel.rstrip('/')}/{engine.GENERATED_ROOT_POLICY_MOD}"
    gen_p = workspace.BaseWorkspacePaths.resolveContainedPath(
        engine.projects_root, gen_rel
    )
    if gen_p is not None:
        pre_shas[engine.paths.formatRel(gen_p)] = computeLfSha256(gen_p)
    for target in cfg.get("targets", []):
        proj = str(target.get("project") or "").strip()
        if bool(target.get("optional", False)):
            proj_dir = workspace.BaseWorkspacePaths.resolveContainedPath(
                engine.projects_root, proj
            )
            if proj_dir is None or not proj_dir.is_dir():
                continue
        dest_rel = str(target.get("destDir") or "").replace("\\", "/").rstrip("/")
        if not dest_rel:
            continue
        for mod in target.get("modules", []):
            norm_mod = str(mod or "").strip().replace("\\", "/").lstrip("/")
            if not norm_mod:
                continue
            rel = f"{dest_rel}/{norm_mod}"
            dest_p = workspace.BaseWorkspacePaths.resolveContainedPath(
                engine.projects_root, rel
            )
            if dest_p is not None:
                pre_shas[engine.paths.formatRel(dest_p)] = computeLfSha256(
                    dest_p
                )
    return pre_shas


def _loadAttributionPayload(attr_path: Path) -> Dict[str, Any]:
    """Load existing file_attributions.json payload or return default schema."""
    payload: Dict[str, Any] = {
        "schema_version": 1,
        "ingest_seq": 0,
        "test_run_id": 0,
        "files": {},
    }
    if not attr_path.is_file():
        return payload
    try:
        with open(attr_path, "r", encoding="utf-8", newline="") as handle:
            loaded = json.loads(handle.read())
        if isinstance(loaded, dict):
            payload["ingest_seq"] = max(0, int(loaded.get("ingest_seq") or 0))
            payload["test_run_id"] = max(0, int(loaded.get("test_run_id") or 0))
            if isinstance(loaded.get("files"), dict):
                payload["files"] = dict(loaded["files"])
    except (OSError, ValueError):
        pass
    return payload


def stampVendorAttributions(
    projects_root: Path,
    written_rels: Sequence[str],
    pre_shas: Optional[Dict[str, Optional[str]]] = None,
) -> int:
    """Persist writer_kind=sync_vendor records in file_attributions.json."""
    if not written_rels or not (projects_root / "tasks").is_dir():
        return 0
    attr_path = projects_root / "tasks" / "data" / "file_attributions.json"
    payload = _loadAttributionPayload(attr_path)
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime(
        "%Y-%m-%dT%H:%M:%SZ"
    )
    files_map: Dict[str, Any] = payload["files"]
    stamped = 0
    for raw_rel in written_rels:
        norm_rel = (
            str(raw_rel or "")
            .strip()
            .replace("\\", "/")
            .lstrip("./")
            .lstrip("/")
        )
        target_p = workspace.BaseWorkspacePaths.resolveContainedPath(
            projects_root, norm_rel
        )
        if not norm_rel or target_p is None:
            continue
        cur_sha = computeLfSha256(target_p)
        if not cur_sha:
            continue
        prior = files_map.get(norm_rel)
        prior_sha = prior.get("sha256") if isinstance(prior, dict) else None
        prev_sha = (
            pre_shas.get(norm_rel)
            if (pre_shas is not None and norm_rel in pre_shas)
            else prior_sha
        )
        if prev_sha == cur_sha:
            prev_sha = prior.get("prev_sha256") if isinstance(prior, dict) else None
        files_map[norm_rel] = {
            "sha256": cur_sha,
            "prev_sha256": prev_sha,
            "writer_kind": "sync_vendor",
            "sprint_id": None,
            "chat_scope": None,
            "batch_id": None,
            "turn": None,
            "updated_at": now_iso,
        }
        stamped += 1

    if stamped > 0:
        attr_path.parent.mkdir(parents=True, exist_ok=True)
        workspace.AtomicFileWriter.writeJsonAtomic(attr_path, payload, indent=2)
    return stamped


def buildParser() -> argparse.ArgumentParser:
    """Build CLI argument parser for VendorSyncEngine."""
    parser = argparse.ArgumentParser(
        description=(
            "Sync or verify mxy/common JS subpackages across Chrome MV3 "
            "sibling projects using pure-Python UTF-8/LF copies."
        )
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Copy upstream core/lib/javascript/mxy/core/**/*.js into targets.",
    )
    parser.add_argument(
        "--prune",
        action="store_true",
        help="Remove stale sync_vendor-generated files absent from manifest.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview files that --apply/--prune would update without writing.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify vendored copies match their SHA-256 provenance headers.",
    )
    parser.add_argument(
        "--allow-pinned",
        action="store_true",
        help="With --check, allow intact older SHA-256 pins while rejecting edits.",
    )
    parser.add_argument(
        "-t",
        "--target",
        action="append",
        dest="targets",
        default=None,
        help="Restrict sync/check to specific project(s) (e.g., --target metalearn).",
    )
    parser.add_argument(
        "--projects-root",
        default=None,
        help="Optional override for PROJECTS_ROOT.",
    )
    return parser


build_parser = buildParser


def main(argv: Optional[Sequence[str]] = None) -> None:
    """Run pure-Python UTF-8/LF vendor sync or integrity verification."""
    configureUtf8Streams()
    args = buildParser().parse_args(list(argv) if argv is not None else None)
    root = (
        Path(args.projects_root).expanduser().resolve()
        if args.projects_root
        else None
    )
    engine = workspace.VendorSyncEngine(projects_root=root)

    if args.check and not args.apply:
        res = engine.checkTargets(
            only_projects=args.targets, allow_pinned=args.allow_pinned
        )
        for pin_note in res["pinned_behind"]:
            print(f"  [PINNED] {pin_note}")
        for opt_note in res.get("skipped_optional", []):
            print(f"  [SKIP-OPT] {opt_note}")
        if not res["ok"]:
            for err in res["errors"]:
                print(f"  [ERROR] {err}", file=sys.stderr)
            sys.exit(1)
        opt_cnt = len(res.get("skipped_optional", []))
        opt_suffix = f", {opt_cnt} optional skipped" if opt_cnt else ""
        print(
            f"[OK] Verified {len(res['verified'])} vendored common JS module(s) "
            f"({len(res['pinned_behind'])} pinned{opt_suffix})."
        )
        return

    pre_shas = {} if args.dry_run else snapshotPreSyncShas(engine)
    res = engine.syncTargets(
        only_projects=args.targets,
        dry_run=args.dry_run,
        prune_stale=args.prune,
    )
    if not args.dry_run:
        touched = [*res.get("generated", []), *res.get("written", [])]
        stampVendorAttributions(engine.projects_root, touched, pre_shas)
    tag = "[DRY-RUN]" if args.dry_run else "[SYNC]"
    for rel in res["written"]:
        print(f"  {tag} Updated {rel}")
    for rel in res.get("pruned", []):
        print(f"  {tag} Pruned stale {rel}")
    for opt_note in res.get("skipped_optional", []):
        print(f"  [SKIP-OPT] {opt_note}")
    print(
        f"{tag} {len(res['written'])} updated, "
        f"{len(res['unchanged'])} already current, "
        f"{len(res.get('pruned', []))} pruned, "
        f"{len(res.get('skipped_optional', []))} optional skipped."
    )


if __name__ == "__main__":
    main()
