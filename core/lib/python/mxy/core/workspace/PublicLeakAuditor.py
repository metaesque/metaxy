"""Two-tier OPSEC and public-release leak auditor for public repositories."""

import fnmatch
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Set, Tuple

from .BaseWorkspacePaths import BaseWorkspacePaths
from .RepoManifest import RepoManifest


class PublicLeakAuditor:
    """Enforces Tier A immediate OPSEC blocks and Tier B pre-release scrub gates."""

    DEFAULT_MAX_FILE_BYTES = 2 * 1024 * 1024
    PRUNE_DIRS = frozenset(
        {".git", "__pycache__", "node_modules", ".pytest_cache", ".mypy_cache", ".ruff_cache"}
    )
    ALLOWED_ENV_NAMES = frozenset({".env.example", ".env.sample", ".env.template"})
    BLOCKED_EXACT_NAMES = frozenset(
        {".env", ".exec_auth_token", "id_rsa", "id_ed25519", "cookies.txt", "cookies.json"}
    )
    BLOCKED_EXTENSIONS: Tuple[str, ...] = (
        ".pem", ".key", ".p12", ".pfx", ".kdbx", ".sqlite3", ".vault",
    )
    BLOCKED_GLOBS: Tuple[str, ...] = (
        ".env.*", "*cookies*.txt", "*cookies*.json", "*credentials*.json",
        "*service_account*.json", "sa_key*.json",
    )
    ALLOWED_EMAIL_DOMAINS = frozenset(
        {
            "example.com", "example.org", "example.net", "localhost",
            "users.noreply.github.com", "apache.org",
        }
    )
    ALLOWED_HOME_USERS = frozenset(
        {"alice", "bob", "user", "username", "test", "demo", "operator", "runner", "ubuntu"}
    )
    SECRET_PATTERNS: Tuple[Tuple[str, re.Pattern[str]], ...] = (
        ("PRIVATE_KEY", re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----")),
        ("GITHUB_TOKEN", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b")),
        ("GITHUB_PAT", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b")),
        ("AWS_ACCESS_KEY", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
        ("GOOGLE_API_KEY", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
        ("SLACK_TOKEN", re.compile(r"\bxox[baprs]-[0-9A-Za-z-]{16,}\b")),
        ("APP_PASSWORD", re.compile(r"GMAIL_APP_PASSWORD\s*=\s*['\"]?[A-Za-z0-9]{12,}")),
    )
    EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b")
    HOST_HOME_RE = re.compile(r"/(?:Users|home)/([A-Za-z0-9._-]+)/")
    GENERIC_NSFW_RE = re.compile(r"(?<![A-Za-z0-9])ns" + r"fw(?![A-Za-z0-9])", re.IGNORECASE)

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        manifest: Optional[RepoManifest] = None,
        max_file_bytes: int = DEFAULT_MAX_FILE_BYTES,
        git_bin: Optional[str] = None,
        run_cmd: Optional[Callable[..., subprocess.CompletedProcess[str]]] = None,
    ) -> None:
        """Bind workspace root, RepoManifest, byte cap, and injectable git runner."""
        self.paths = BaseWorkspacePaths(
            anchor_file=__file__, projects_root=projects_root, project_name="core"
        )
        self.projects_root: Path = self.paths.projects_root
        self.manifest = manifest or RepoManifest(projects_root=self.projects_root)
        self.max_file_bytes = int(max_file_bytes)
        self.git_bin = git_bin or shutil.which("git") or "git"
        self._run_cmd = run_cmd or subprocess.run

    @staticmethod
    def _compileTokens(tokens: Sequence[str]) -> Optional[re.Pattern[str]]:
        """Compile tokens with word and CamelCase boundaries."""
        cleaned = [
            re.escape(str(t).strip()) for t in tokens if str(t or "").strip()
        ]
        if not cleaned:
            return None
        joined = "|".join(sorted(set(cleaned), key=len, reverse=True))
        left = r"(?:(?<![A-Za-z0-9])|(?<=[a-z])(?=[A-Z]))"
        right = r"(?:(?![A-Za-z])|(?<=[a-z])(?=[A-Z]))"
        return re.compile(rf"{left}(?i:{joined}){right}")

    @staticmethod
    def _classifyVenturePath(
        repo_id: str,
        ws_rel: str,
        venture_re: Optional[re.Pattern[str]],
        deferred_paths: Set[str],
    ) -> Optional[Dict[str, str]]:
        """Classify a venture-named public path into Tier A or deferred Tier B."""
        if ws_rel.startswith("config/prompts/") or venture_re is None:
            return None
        if not venture_re.search(ws_rel):
            return None
        if ws_rel in deferred_paths:
            return {
                "tier": "B",
                "code": "TIER_B_DEFERRED_VENTURE_PATH",
                "repo": repo_id,
                "rel_path": ws_rel,
                "message": (
                    f"Deferred pre-release venture path requires scrub: {ws_rel}"
                ),
            }
        return {
            "tier": "A",
            "code": "TIER_A_PRIVATE_VENTURE_PATH",
            "repo": repo_id,
            "rel_path": ws_rel,
            "message": f"Private venture slug in public file path: {ws_rel}",
        }

    def _runGit(
        self, worktree: Path, args: Sequence[str], stdin_text: Optional[str] = None
    ) -> Optional[subprocess.CompletedProcess[str]]:
        """Execute git -C worktree safely, returning None when git is unavailable."""
        try:
            return self._run_cmd(
                [self.git_bin, "-C", str(worktree), *list(args)],
                input=stdin_text,
                stdin=None if stdin_text is not None else subprocess.DEVNULL,
                capture_output=True,
                text=True,
                timeout=10,
                check=False,
            )
        except (OSError, subprocess.SubprocessError):
            return None

    def _hasGitWorktree(self, worktree: Path) -> bool:
        """Return True when worktree lies inside a valid git working tree."""
        res = self._runGit(worktree, ["rev-parse", "--is-inside-work-tree"])
        return bool(res and res.returncode == 0 and "true" in (res.stdout or "").lower())

    def _resolveWorktree(self, entry: Mapping[str, Any]) -> Tuple[Path, Path, str]:
        """Return (git_worktree, repo_dir, prefix_in_worktree) for entry."""
        cur_dir = str(entry["dir"])
        if cur_dir == ".":
            return self.projects_root, self.projects_root, ""
        cand = self.projects_root / cur_dir
        repo_dir = cand if cand.is_dir() else (self.projects_root / str(entry["target_dir"]))
        if (repo_dir / ".git").exists():
            return repo_dir, repo_dir, ""
        return self.projects_root, repo_dir, f"{repo_dir.name}/"

    @staticmethod
    def _evalFallbackIgnore(worktree: Path, rel_paths: Sequence[str]) -> Set[str]:
        """Evaluate root and immediate child .gitignore rules without git CLI."""
        rules: List[Tuple[str, str, bool, bool]] = []
        gi_files: List[Tuple[str, Path]] = [("", worktree / ".gitignore")]
        if worktree.is_dir():
            for child in sorted(worktree.iterdir(), key=lambda p: p.name):
                if child.is_dir() and not child.is_symlink() and not child.name.startswith("."):
                    if (child / ".gitignore").is_file():
                        gi_files.append((child.name, child / ".gitignore"))
        for scope, gi_p in gi_files:
            if not gi_p.is_file():
                continue
            for raw in gi_p.read_text(encoding="utf-8", errors="replace").splitlines():
                ln = raw.strip()
                if not ln or ln.startswith("#"):
                    continue
                neg = ln.startswith("!")
                ln = ln[1 :].strip() if neg else ln
                dir_only = ln.endswith("/")
                pat = ln.rstrip("/")
                if pat:
                    rules.append((scope, pat, neg, dir_only))
        ignored: Set[str] = set()
        for rel in rel_paths:
            state = False
            for scope, pat, neg, dir_only in rules:
                if scope and not rel.startswith(f"{scope}/"):
                    continue
                sub = rel[len(scope) + 1 :] if scope else rel
                anchored = pat.startswith("/")
                clean_pat = pat.lstrip("/")
                parts = sub.split("/")
                ancs = ["/".join(parts[: i]) for i in range(1, len(parts))]
                cands = ancs if (dir_only and (worktree / rel).is_symlink()) else (
                    [*ancs, sub] if (not dir_only or (worktree / rel).is_dir() or not (worktree / rel).exists()) else ancs
                )
                hit = any(
                    fnmatch.fnmatchcase(c, clean_pat)
                    if ("/" in clean_pat or anchored)
                    else fnmatch.fnmatchcase(c.rsplit("/", 1)[-1], clean_pat)
                    for c in cands
                )
                if hit:
                    state = not neg
            if state:
                ignored.add(rel)
        return ignored

    def _filterIgnored(self, worktree: Path, wt_rels: Sequence[str]) -> Set[str]:
        """Return subset of worktree-relative paths matched by .gitignore."""
        clean_list = [r.strip().lstrip("./") for r in wt_rels if r.strip().lstrip("./")]
        if not clean_list:
            return set()
        if not self._hasGitWorktree(worktree):
            return self._evalFallbackIgnore(worktree, clean_list)
        pref_r = self._runGit(worktree, ["rev-parse", "--show-prefix"])
        prefix = (pref_r.stdout or "").strip().replace("\\", "/") if (pref_r and pref_r.returncode == 0) else ""
        res = self._runGit(
            worktree, ["check-ignore", "--no-index", "--stdin"], stdin_text="\n".join(clean_list) + "\n"
        )
        if res is None or res.returncode not in (0, 1):
            return self._evalFallbackIgnore(worktree, clean_list)
        out: Set[str] = set()
        for raw in (res.stdout or "").splitlines():
            item = raw.strip().replace("\\", "/").lstrip("./")
            if prefix and item.startswith(prefix):
                item = item[len(prefix) :]
            if item:
                out.add(item)
        return out

    def _belongsToRootRepo(self, ws_rel: str, entry: Mapping[str, Any]) -> bool:
        """Return True when workspace-relative path belongs to root metaxy repo."""
        if "/" not in ws_rel:
            return True
        top = ws_rel.split("/", 1)[0]
        allowed = {"config", *entry.get("bundled_dirs", ()), *entry.get("target_bundled_dirs", ())}
        return top in allowed

    def _collectRepoFiles(self, entry: Mapping[str, Any]) -> Tuple[List[str], List[str]]:
        """Collect (tracked_ws_rels, active_public_ws_rels) for a public repo."""
        worktree, repo_dir, wt_prefix = self._resolveWorktree(entry)
        is_root = str(entry["dir"]) == "."
        if not repo_dir.is_dir():
            return [], []
        if self._hasGitWorktree(worktree):
            scope_args = (
                [".", "config", *entry.get("bundled_dirs", ()), *entry.get("target_bundled_dirs", ())]
                if is_root
                else [wt_prefix.rstrip("/") or "."]
            )
            existing_scopes = [s for s in scope_args if s == "." or (worktree / s).exists()]
            tr_r = self._runGit(worktree, ["ls-files", "--", *existing_scopes])
            un_r = self._runGit(
                worktree, ["ls-files", "--others", "--exclude-standard", "--", *existing_scopes]
            )
            tr_wt = [ln.strip() for ln in ((tr_r.stdout if tr_r else "") or "").splitlines() if ln.strip()]
            un_wt = [ln.strip() for ln in ((un_r.stdout if un_r else "") or "").splitlines() if ln.strip()]
            if is_root:
                tr_wt = [p for p in tr_wt if self._belongsToRootRepo(p, entry)]
                un_wt = [p for p in un_wt if self._belongsToRootRepo(p, entry)]
            safe_probe = [
                p for p in tr_wt
                if not p.startswith("config/local/") and "/data/local/" not in f"/{p}"
            ]
            ignored_tr = self._filterIgnored(worktree, safe_probe)
            active_wt = sorted({*(p for p in tr_wt if p not in ignored_tr), *un_wt})
            to_ws = (lambda p: p) if worktree == self.projects_root else (lambda p: f"{repo_dir.name}/{p}")
            return [to_ws(p) for p in sorted(set(tr_wt))], [to_ws(p) for p in active_wt]

        walk_roots = (
            [self.projects_root / s for s in ("config", *entry.get("bundled_dirs", ()), *entry.get("target_bundled_dirs", ())) if (self.projects_root / s).is_dir()]
            if is_root
            else [repo_dir]
        )
        raw_wt: List[str] = []
        if is_root:
            for top_f in sorted(self.projects_root.iterdir(), key=lambda p: p.name):
                if top_f.is_file() and not top_f.is_symlink():
                    raw_wt.append(top_f.name)
        for w_root in walk_roots:
            for cand in sorted(w_root.rglob("*")):
                if any(part in self.PRUNE_DIRS for part in cand.relative_to(worktree).parts):
                    continue
                if cand.is_file() and not cand.is_symlink():
                    raw_wt.append(cand.relative_to(worktree).as_posix())
        ignored = self._filterIgnored(worktree, raw_wt)
        kept = [p for p in raw_wt if p not in ignored]
        to_ws = (lambda p: p) if worktree == self.projects_root else (lambda p: f"{repo_dir.name}/{p}")
        ws_list = [to_ws(p) for p in kept]
        return ws_list, ws_list

    @classmethod
    def _checkSecretPath(cls, repo_id: str, ws_rel: str) -> Optional[Dict[str, str]]:
        """Flag tracked or unignored .env, cookie vaults, and private key files."""
        leaf = ws_rel.rsplit("/", 1)[-1]
        low = leaf.lower()
        if low in cls.ALLOWED_ENV_NAMES:
            return None
        blocked = (
            low in cls.BLOCKED_EXACT_NAMES
            or low.endswith(cls.BLOCKED_EXTENSIONS)
            or any(fnmatch.fnmatchcase(low, pat) for pat in cls.BLOCKED_GLOBS)
        )
        if not blocked:
            return None
        return {
            "tier": "A",
            "code": "TIER_A_BLOCKED_SECRET_PATH",
            "repo": repo_id,
            "rel_path": ws_rel,
            "message": f"Blocked secret, .env, or cookie vault path: {ws_rel}",
        }

    def _auditManifestOpsec(self) -> List[Dict[str, str]]:
        """Verify tracked config/repos.json leaks zero private repos or owners."""
        findings: List[Dict[str, str]] = []
        if not self.manifest.public_path.is_file():
            return findings
        pub_doc = self.manifest.loadPublic()
        pub_owner = pub_doc.get("public_owner") or RepoManifest.DEFAULT_PUBLIC_OWNER
        pol = self.manifest.loadLeakPolicy()
        priv_owners = set(pol["tier_a_owners"])
        for item in pub_doc["repos"]:
            if (
                item["visibility"] != "public"
                or item["owner"] != pub_owner
                or item["owner"] in priv_owners
            ):
                findings.append({
                    "tier": "A",
                    "code": "TIER_A_PRIVATE_MANIFEST_LEAK",
                    "repo": "metaxy",
                    "rel_path": RepoManifest.PUBLIC_MANIFEST_REL,
                    "message": f"Non-public repo or owner in config/repos.json: {item['id']}",
                })
        return findings

    def _auditLocalSeam(self, entry: Mapping[str, Any]) -> List[Dict[str, str]]:
        """Verify config/local or {project}/data/local is ignored by .gitignore."""
        worktree, repo_dir, wt_prefix = self._resolveWorktree(entry)
        is_root = str(entry["dir"]) == "."
        wt_seam = "config/local" if is_root else f"{wt_prefix}data/local"
        ws_seam = "config/local" if is_root else f"{repo_dir.name}/data/local"
        if wt_seam in self._filterIgnored(worktree, [wt_seam]):
            return []
        return [{
            "tier": "A",
            "code": "TIER_A_UNIGNORED_LOCAL_SEAM",
            "repo": str(entry["id"]),
            "rel_path": ws_seam,
            "message": f"Local shadow seam {ws_seam} is not ignored by .gitignore.",
        }]

    @classmethod
    def _scanTierB(
        cls,
        repo_id: str,
        ws_rel: str,
        text: str,
        venture_re: Optional[re.Pattern[str]],
        tier_b_re: Optional[re.Pattern[str]],
    ) -> List[Dict[str, str]]:
        """Collect Tier B pre-Stage-7 scrub advisories on one public UTF-8 file."""
        findings: List[Dict[str, str]] = []
        leaf = ws_rel.rsplit("/", 1)[-1]
        in_prompts = ws_rel.startswith("config/prompts/")
        if in_prompts and venture_re and venture_re.search(ws_rel):
            findings.append({
                "tier": "B",
                "code": "TIER_B_PROMPT_VENTURE_FILE",
                "repo": repo_id,
                "rel_path": ws_rel,
                "message": f"Private venture prompt template in public config/prompts: {ws_rel}",
            })
        if leaf.endswith("INVENTORY.md"):
            head = "\n".join(text.splitlines()[: 5])
            if "/Users/" in head or "/home/" in head:
                findings.append({
                    "tier": "B",
                    "code": "TIER_B_INVENTORY_ABS_HEADER",
                    "repo": repo_id,
                    "rel_path": ws_rel,
                    "message": f"Absolute host path header in {ws_rel}.",
                })
        if "/data/_overlays/" in f"/{ws_rel}":
            for m in cls.EMAIL_RE.finditer(text):
                if m.group(1).lower() not in cls.ALLOWED_EMAIL_DOMAINS:
                    findings.append({
                        "tier": "B",
                        "code": "TIER_B_OVERLAY_EMAIL",
                        "repo": repo_id,
                        "rel_path": ws_rel,
                        "message": f"Personal email in sample overlay {ws_rel}.",
                    })
                    break
        if repo_id in ("media", "metamedia") and cls.GENERIC_NSFW_RE.search(f"{ws_rel}\n{text}"):
            findings.append({
                "tier": "B",
                "code": "TIER_B_NSFW_ARTIFACT",
                "repo": repo_id,
                "rel_path": ws_rel,
                "message": f"NSFW marker requiring pre-release scrub in {ws_rel}.",
            })
        if not leaf.endswith("INVENTORY.md"):
            for hm in cls.HOST_HOME_RE.finditer(text):
                if hm.group(1).lower() not in cls.ALLOWED_HOME_USERS:
                    findings.append({
                        "tier": "B",
                        "code": "TIER_B_HOST_HOME_PATH",
                        "repo": repo_id,
                        "rel_path": ws_rel,
                        "message": f"Hardcoded host home path in {ws_rel}.",
                    })
                    break
        if (in_prompts or "/bin/" in f"/{ws_rel}") and "/data/_overlays/" not in f"/{ws_rel}":
            for em in cls.EMAIL_RE.finditer(text):
                if em.group(1).lower() not in cls.ALLOWED_EMAIL_DOMAINS:
                    findings.append({
                        "tier": "B",
                        "code": "TIER_B_PERSONAL_EMAIL_DEFAULT",
                        "repo": repo_id,
                        "rel_path": ws_rel,
                        "message": f"Non-placeholder email literal in {ws_rel}.",
                    })
                    break
        if tier_b_re and tier_b_re.search(text):
            findings.append({
                "tier": "B",
                "code": "TIER_B_LOCAL_POLICY_TOKEN",
                "repo": repo_id,
                "rel_path": ws_rel,
                "message": f"Venture, personal, or scrub token matched in {ws_rel}.",
            })
        return findings

    def auditRepo(
        self, identifier_or_entry: str | Mapping[str, Any], strict: bool = False
    ) -> Dict[str, Any]:
        """Audit one public repository entry and return Tier A and Tier B findings."""
        entry = (
            dict(identifier_or_entry)
            if isinstance(identifier_or_entry, Mapping)
            else self.manifest.getRepo(str(identifier_or_entry))
        )
        if entry is None:
            raise ValueError(f"Unknown repository: {identifier_or_entry!r}")
        repo_id = str(entry["id"])
        if entry.get("visibility") != "public":
            return {
                "ok": True,
                "repo": repo_id,
                "skipped_private": True,
                "tier_a": [],
                "tier_b": [],
            }

        pol = self.manifest.loadLeakPolicy()
        venture_re = self._compileTokens(pol["tier_a_path_tokens"])
        tier_b_re = self._compileTokens(pol["tier_b_tokens"])
        deferred_set = set(pol.get("tier_b_deferred_paths") or ())
        tier_a: List[Dict[str, str]] = []
        tier_b: List[Dict[str, str]] = []
        if str(entry["dir"]) == ".":
            tier_a.extend(self._auditManifestOpsec())
        tier_a.extend(self._auditLocalSeam(entry))

        tracked_rels, active_rels = self._collectRepoFiles(entry)
        for tr_rel in tracked_rels:
            if tr_rel.startswith("config/local/") or "/data/local/" in f"/{tr_rel}":
                tier_a.append({
                    "tier": "A",
                    "code": "TIER_A_TRACKED_LOCAL_FILE",
                    "repo": repo_id,
                    "rel_path": tr_rel,
                    "message": f"Local shadow path is tracked in git: {tr_rel}",
                })
            sec_hit = self._checkSecretPath(repo_id, tr_rel)
            if sec_hit is not None:
                tier_a.append(sec_hit)

        seen_sec = {
            f["rel_path"]
            for f in tier_a
            if f["code"] == "TIER_A_BLOCKED_SECRET_PATH"
        }
        for ws_rel in active_rels:
            if ws_rel not in seen_sec:
                sec_hit = self._checkSecretPath(repo_id, ws_rel)
                if sec_hit is not None:
                    tier_a.append(sec_hit)
            v_hit = self._classifyVenturePath(
                repo_id, ws_rel, venture_re, deferred_set
            )
            if v_hit is not None:
                (tier_a if v_hit["tier"] == "A" else tier_b).append(v_hit)
            abs_p = self.projects_root / ws_rel
            if not abs_p.is_file():
                continue
            try:
                size_b = abs_p.stat().st_size
            except OSError:
                continue
            if size_b > self.max_file_bytes:
                tier_a.append({
                    "tier": "A",
                    "code": "TIER_A_OVERSIZED_BINARY",
                    "repo": repo_id,
                    "rel_path": ws_rel,
                    "message": (
                        f"File {ws_rel} ({size_b} B) exceeds "
                        f"{self.max_file_bytes} B."
                    ),
                })
                continue
            try:
                raw_bytes = abs_p.read_bytes()
            except OSError:
                continue
            if b"\x00" in raw_bytes[: 4096]:
                continue
            text = raw_bytes.decode("utf-8", errors="ignore")
            for code, pat in self.SECRET_PATTERNS:
                if pat.search(text):
                    tier_a.append({
                        "tier": "A",
                        "code": f"TIER_A_{code}",
                        "repo": repo_id,
                        "rel_path": ws_rel,
                        "message": f"Secret pattern {code} detected in {ws_rel}.",
                    })
            tier_b.extend(
                self._scanTierB(repo_id, ws_rel, text, venture_re, tier_b_re)
            )

        ok = len(tier_a) == 0 and (not strict or len(tier_b) == 0)
        return {
            "ok": ok,
            "repo": repo_id,
            "strict": strict,
            "checked_files": len(active_rels),
            "tier_a": tier_a,
            "tier_b": tier_b,
        }

    def auditRepos(
        self,
        repo_ids: Optional[Sequence[str]] = None,
        strict: bool = False,
        present_only: bool = True,
    ) -> Dict[str, Any]:
        """Audit all or selected public repositories across the workspace."""
        if repo_ids:
            entries = []
            for rid in repo_ids:
                hit = self.manifest.getRepo(rid)
                if hit is None:
                    raise ValueError(f"Unknown repository: {rid!r}")
                if not present_only or self.manifest.isRepoPresent(hit):
                    entries.append(hit)
        else:
            entries = self.manifest.listRepos(visibility="public", present_only=present_only)
        reports = [self.auditRepo(e, strict=strict) for e in entries]
        tier_a = [f for r in reports for f in r.get("tier_a", ())]
        tier_b = [f for r in reports for f in r.get("tier_b", ())]
        ok = len(tier_a) == 0 and (not strict or len(tier_b) == 0)
        return {
            "ok": ok,
            "strict": strict,
            "audited_repos": [r["repo"] for r in reports if not r.get("skipped_private")],
            "tier_a_count": len(tier_a),
            "tier_b_count": len(tier_b),
            "tier_a": tier_a,
            "tier_b": tier_b,
            "repos": reports,
        }

    @classmethod
    def formatReport(cls, result: Mapping[str, Any]) -> str:
        """Render a concise zero-backtick OPSEC audit summary."""
        a_cnt = int(result.get("tier_a_count", len(result.get("tier_a") or ())))
        b_cnt = int(result.get("tier_b_count", len(result.get("tier_b") or ())))
        tag = "[OK]" if result.get("ok") else "[FAIL]"
        mode = "strict" if result.get("strict") else "advisory-tier-b"
        lines = [f"{tag} PublicLeakAuditor ({mode}): Tier-A={a_cnt}, Tier-B={b_cnt}"]
        for item in [*(result.get("tier_a") or ()), *(result.get("tier_b") or ())][: 40]:
            lines.append(f"- [Tier-{item['tier']} {item['code']}] ({item['repo']}) {item['rel_path']}: {item['message']}")
        return "\n".join(lines)
