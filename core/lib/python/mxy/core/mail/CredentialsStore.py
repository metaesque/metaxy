"""0600 multi-account IMAP credentials store with zero-SMTP enforcement."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional

from mxy.core import platform  # AtomicUtf8Io

from .AccountConfig import AccountConfig
from .ImapClient import ImapClient


class CredentialsStore:
    """Manages 0600 ~/.config/mxy/mail_credentials.json with zero SMTP keys."""

    DIR_MODE = 0o700
    FILE_MODE = 0o600
    _SMTP_MARKER = "smtp"

    def __init__(
        self,
        cred_path: Optional[Path | str] = None,
        home_dir: Optional[Path | str] = None,
        environ: Optional[Mapping[str, str]] = None,
        stat_fn: Optional[Callable[[Path], Any]] = None,
        chmod_fn: Optional[Callable[[Path, int], Any]] = None,
        imap_factory: Optional[Callable[[], Any]] = None,
    ) -> None:
        """Bind credentials path, environment, filesystem, and IMAP seams."""
        self._environ: Mapping[str, str] = (
            os.environ if environ is None else environ
        )
        self._stat_fn = stat_fn
        self._chmod_fn = os.chmod if chmod_fn is None else chmod_fn
        self._imap_factory = imap_factory
        if cred_path is not None:
            self._path = Path(cred_path).expanduser()
        else:
            self._path = AccountConfig.defaultCredentialsPath(
                home_dir=home_dir,
                environ=self._environ,
            )

    def credentialsPath(self) -> Path:
        """Return resolved path to mail_credentials.json."""
        return self._path

    @classmethod
    def _rejectSmtpRecursive(cls, node: Any, context: str) -> None:
        """Raise ValueError if any nested mapping key references SMTP."""
        if isinstance(node, Mapping):
            for key, val in node.items():
                key_str = str(key)
                if cls._SMTP_MARKER in key_str.lower():
                    raise ValueError(
                        f"SMTP key {key_str!r} is forbidden in {context}."
                    )
                cls._rejectSmtpRecursive(val, f"{context}.{key_str}")
        elif isinstance(node, list):
            for idx, item in enumerate(node):
                cls._rejectSmtpRecursive(item, f"{context}[{idx}]")

    @classmethod
    def _normalizeSlug(cls, account_id: str) -> str:
        """Validate and return a clean non-empty account slug."""
        slug = str(account_id or "").strip()
        if not slug or any(ch.isspace() for ch in slug):
            raise ValueError("account_id must be a non-empty slug.")
        return slug

    def _validatePayload(self, raw: Any) -> Dict[str, Any]:
        """Validate root schema, zero-SMTP invariant, and every account."""
        if not isinstance(raw, Mapping):
            raise ValueError("mail_credentials.json root must be an object.")
        self._rejectSmtpRecursive(raw, "mail_credentials.json")
        accounts_raw = raw.get("accounts")
        if accounts_raw is None:
            accounts_raw = {}
        if not isinstance(accounts_raw, Mapping):
            raise ValueError("mail_credentials.json accounts must be a map.")
        normalized: Dict[str, Dict[str, Any]] = {}
        for slug, entry in sorted(accounts_raw.items()):
            clean_slug = self._normalizeSlug(slug)
            if not isinstance(entry, Mapping):
                raise ValueError(f"Account {clean_slug!r} must be an object.")
            AccountConfig.fromDict(clean_slug, entry)
            normalized[clean_slug] = dict(entry)
        default_acct = str(raw.get("default_account") or "").strip()
        if default_acct and default_acct not in normalized:
            default_acct = sorted(normalized.keys())[0] if normalized else ""
        elif not default_acct and normalized:
            default_acct = sorted(normalized.keys())[0]
        out: Dict[str, Any] = {"accounts": normalized}
        if default_acct:
            out["default_account"] = default_acct
        return out

    def loadRaw(self, missing_ok: bool = True) -> Dict[str, Any]:
        """Load and validate 0600 mail_credentials.json without SMTP keys."""
        if not self._path.exists():
            if missing_ok:
                return {"accounts": {}}
            raise FileNotFoundError(
                f"Mail credentials file not found: {self._path}"
            )
        AccountConfig.checkPermissions(self._path, stat_fn=self._stat_fn)
        raw = json.loads(platform.AtomicUtf8Io.readText(self._path))
        return self._validatePayload(raw)

    def saveRaw(self, payload: Mapping[str, Any]) -> Path:
        """Persist validated credentials atomically with 0700 dir and 0600."""
        clean = self._validatePayload(payload)
        parent = self._path.parent
        parent.mkdir(parents=True, exist_ok=True)
        if os.name == "posix":
            self._chmod_fn(parent, self.DIR_MODE)
        serialized = json.dumps(clean, indent=2, sort_keys=False) + "\n"
        platform.AtomicUtf8Io.writeTextAtomic(
            self._path,
            serialized,
            posix_mode=self.FILE_MODE,
        )
        if os.name == "posix":
            self._chmod_fn(self._path, self.FILE_MODE)
        return self._path

    def initAccount(
        self,
        account_id: str,
        email: str,
        display_name: str = "",
        imap_host: str = AccountConfig.DEFAULT_IMAP_HOST,
        imap_port: int = AccountConfig.DEFAULT_IMAP_PORT,
        drafts_mailbox: str = AccountConfig.DEFAULT_DRAFTS_MAILBOX,
        all_mail_mailbox: str = AccountConfig.DEFAULT_ALL_MAIL_MAILBOX,
        password_env: str = "",
        password: str = "",
        set_default: bool = False,
    ) -> Dict[str, Any]:
        """Upsert one validated IMAP account and return redacted metadata."""
        slug = self._normalizeSlug(account_id)
        cfg = AccountConfig(
            account_id=slug,
            email=email,
            display_name=display_name,
            imap_host=imap_host,
            imap_port=imap_port,
            drafts_mailbox=drafts_mailbox,
            all_mail_mailbox=all_mail_mailbox,
            password_env=password_env,
            password=password,
        )
        data = self.loadRaw(missing_ok=True)
        entry: Dict[str, Any] = {
            "email": cfg.email,
            "display_name": cfg.display_name,
            "imap_host": cfg.imap_host,
            "imap_port": cfg.imap_port,
            "drafts_mailbox": cfg.drafts_mailbox,
            "all_mail_mailbox": cfg.all_mail_mailbox,
        }
        if cfg.password_env:
            entry["password_env"] = cfg.password_env
        if password:
            entry["password"] = str(password)
        data["accounts"][slug] = entry
        if set_default or not data.get("default_account"):
            data["default_account"] = slug
        saved = self.saveRaw(data)
        return {
            "path": str(saved),
            "default_account": data["default_account"],
            "account": cfg.toRedactedDict(),
            "mode": "0600",
        }

    def removeAccount(self, account_id: str) -> Dict[str, Any]:
        """Remove account_id from mail_credentials.json and update default."""
        slug = self._normalizeSlug(account_id)
        data = self.loadRaw(missing_ok=False)
        if slug not in data["accounts"]:
            raise KeyError(f"Unknown mail account: {slug}")
        del data["accounts"][slug]
        remaining = sorted(data["accounts"].keys())
        if data.get("default_account") == slug:
            if remaining:
                data["default_account"] = remaining[0]
            else:
                data.pop("default_account", None)
        saved = self.saveRaw(data)
        return {
            "path": str(saved),
            "removed": slug,
            "default_account": data.get("default_account", ""),
            "remaining_accounts": remaining,
        }

    def listAccounts(self) -> List[Dict[str, Any]]:
        """Return redacted metadata dicts for all configured accounts."""
        if not self._path.exists():
            return []
        data = self.loadRaw(missing_ok=True)
        default_acct = data.get("default_account", "")
        rows: List[Dict[str, Any]] = []
        for slug, entry in sorted(data["accounts"].items()):
            cfg = AccountConfig.fromDict(slug, entry)
            item = cfg.toRedactedDict()
            item["is_default"] = slug == default_acct
            rows.append(item)
        return rows

    @staticmethod
    def _fetchRecentSubjects(
        imap: Any,
        cfg: AccountConfig,
        limit: int = 5,
    ) -> List[str]:
        """Fetch up to limit newest subjects read-only via BODY.PEEK."""
        if limit <= 0 or not (hasattr(imap, "select") and hasattr(imap, "uid")):
            return []
        selected = False
        for box in (cfg.all_mail_mailbox, "INBOX"):
            if box:
                ok, _ = ImapClient.selectMailbox(imap, box, readonly=True)
                if ok:
                    selected = True
                    break
        if not selected:
            return []
        uids = ImapClient.searchRaw(imap, "newer_than:30d")
        if not uids:
            uids = ImapClient.searchRaw(imap, "newer_than:365d")
        if not uids:
            st_code, raw_data = imap.uid("SEARCH", None, "ALL")
            if st_code == "OK" and raw_data and raw_data[0]:
                raw_line = raw_data[0]
                if isinstance(raw_line, str):
                    raw_line = raw_line.encode("ascii", errors="ignore")
                uids = [tok for tok in raw_line.split() if tok]
        if not uids:
            return []
        sorted_uids = sorted(
            uids, key=lambda u: int(u) if u.isdigit() else 0
        )
        rows = ImapClient.fetchHeaders(imap, sorted_uids[-limit:])
        rows.sort(
            key=lambda r: int(r["uid"]) if str(r.get("uid") or "").isdigit() else 0,
            reverse=True,
        )
        return [
            str(r.get("subject") or "(no subject)")
            for r in rows[:limit]
        ]

    def verifyFile(
        self,
        account_id: Optional[str] = None,
        check_imap: bool = False,
        sample_limit: int = 5,
    ) -> Dict[str, Any]:
        """Verify 0600 permissions, zero SMTP keys, and optional IMAP login."""
        if not self._path.exists():
            raise FileNotFoundError(
                f"Mail credentials file not found: {self._path}"
            )
        mode = AccountConfig.checkPermissions(
            self._path,
            stat_fn=self._stat_fn,
        )
        data = self.loadRaw(missing_ok=False)
        accounts = data["accounts"]
        default_acct = str(data.get("default_account") or "")
        target_slugs = (
            [self._normalizeSlug(account_id)]
            if account_id
            else sorted(accounts.keys())
        )
        verified: List[Dict[str, Any]] = []
        for slug in target_slugs:
            if slug not in accounts:
                raise KeyError(f"Unknown mail account: {slug}")
            cfg = AccountConfig.fromDict(slug, accounts[slug])
            secret = cfg.resolvePassword(
                environ=self._environ,
                required=False,
            )
            info = cfg.toRedactedDict()
            info["is_default"] = slug == default_acct
            info["password_resolved"] = bool(secret)
            if check_imap:
                client = ImapClient(
                    account=cfg,
                    imap_factory=self._imap_factory,
                    environ=self._environ,
                )
                imap = client.connect()
                try:
                    info["imap_login_ok"] = True
                    info["recent_subjects"] = self._fetchRecentSubjects(
                        imap,
                        cfg,
                        limit=sample_limit,
                    )
                finally:
                    ImapClient.safeLogout(imap)
            verified.append(info)
        return {
            "ok": True,
            "path": str(self._path),
            "mode": oct(mode),
            "default_account": default_acct,
            "accounts": verified,
        }
