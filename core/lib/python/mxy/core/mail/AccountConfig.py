"""Multi-account IMAP configuration with 0600 credentials and env fallback."""

import errno
import json
import os
from pathlib import Path
import stat
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

"""Multi-account IMAP configuration with 0600 credentials and env fallback."""

"""Multi-account IMAP configuration with 0600 credentials and env fallback."""

import errno
import json
import os
from pathlib import Path
import stat
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple


class AccountConfig:
    """Immutable multi-account IMAP settings with zero SMTP credentials."""

    DEFAULT_IMAP_HOST = "imap.gmail.com"
    DEFAULT_IMAP_PORT = 993
    DEFAULT_DRAFTS_MAILBOX = "[Gmail]/Drafts"
    DEFAULT_ALL_MAIL_MAILBOX = "[Gmail]/All Mail"
    DEFAULT_CRED_REL = Path(".config") / "mxy" / "mail_credentials.json"
    CRED_PATH_ENV = "WMC_MAIL_CREDENTIALS"
    DEFAULT_USER_ENVS = ("WMC_MAIL_USER", "GMAIL_USER")
    DEFAULT_PASSWORD_ENVS = ("WMC_MAIL_PASSWORD", "GMAIL_APP_PASSWORD")
    DEFAULT_HOST_ENV = "WMC_IMAP_HOST"
    DEFAULT_PORT_ENV = "WMC_IMAP_PORT"

    def __init__(
        self,
        account_id: str,
        email: str,
        display_name: str = "",
        imap_host: str = DEFAULT_IMAP_HOST,
        imap_port: int = DEFAULT_IMAP_PORT,
        drafts_mailbox: str = DEFAULT_DRAFTS_MAILBOX,
        all_mail_mailbox: str = DEFAULT_ALL_MAIL_MAILBOX,
        password_env: str = "",
        password: str = "",
    ) -> None:
        """Initialize validated IMAP account settings with zero SMTP fields."""
        clean_id = str(account_id or "").strip()
        clean_email = str(email or "").strip().lower()
        if not clean_id:
            raise ValueError("AccountConfig requires a non-empty account_id.")
        if not clean_email or "@" not in clean_email:
            raise ValueError("AccountConfig requires a valid email address.")
        port_num = int(imap_port)
        if port_num < 1 or port_num > 65535:
            raise ValueError(f"Invalid imap_port: {imap_port!r}")
        self.account_id = clean_id
        self.email = clean_email
        self.display_name = str(display_name or "").strip()
        self.imap_host = str(imap_host or self.DEFAULT_IMAP_HOST).strip()
        self.imap_port = port_num
        self.drafts_mailbox = (
            str(drafts_mailbox or self.DEFAULT_DRAFTS_MAILBOX).strip()
        )
        self.all_mail_mailbox = (
            str(all_mail_mailbox or self.DEFAULT_ALL_MAIL_MAILBOX).strip()
        )
        self.password_env = str(password_env or "").strip()
        self._password = str(password or "").replace(" ", "").strip()

    def __repr__(self) -> str:
        """Return password-redacted representation of this account config."""
        pw_state = "set" if self._password else "env"
        return (
            f"AccountConfig(account_id={self.account_id!r}, "
            f"email={self.email!r}, imap_host={self.imap_host!r}, "
            f"imap_port={self.imap_port}, password={pw_state!r})"
        )

    def senderHeader(self) -> str:
        """Format RFC 5322 From header using display_name when configured."""
        if self.display_name:
            return f"{self.display_name} <{self.email}>"
        return self.email

    def toRedactedDict(self) -> Dict[str, Any]:
        """Serialize account metadata with password values strictly redacted."""
        return {
            "account_id": self.account_id,
            "email": self.email,
            "display_name": self.display_name,
            "imap_host": self.imap_host,
            "imap_port": self.imap_port,
            "drafts_mailbox": self.drafts_mailbox,
            "all_mail_mailbox": self.all_mail_mailbox,
            "password_env": self.password_env,
            "password_set": bool(self._password),
        }

    def resolvePassword(
        self,
        environ: Optional[Mapping[str, str]] = None,
        required: bool = True,
    ) -> str:
        """Resolve IMAP app password: explicit env, 0600 file, then fallback."""
        env_map = os.environ if environ is None else environ
        checked_envs: List[str] = []
        if self.password_env:
            checked_envs.append(self.password_env)
            raw = str(env_map.get(self.password_env) or "").replace(" ", "").strip()
            if raw:
                return raw
        if self._password:
            return self._password
        for key in self.DEFAULT_PASSWORD_ENVS:
            if key not in checked_envs:
                checked_envs.append(key)
            raw = str(env_map.get(key) or "").replace(" ", "").strip()
            if raw:
                return raw
        if required:
            hint = ", ".join(checked_envs)
            raise RuntimeError(
                f"IMAP password missing for account {self.account_id!r} "
                f"(checked {hint} and credentials file)."
            )
        return ""

    @classmethod
    def defaultCredentialsPath(
        cls,
        home_dir: Optional[Path | str] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> Path:
        """Return configured or default ~/.config/mxy/mail_credentials.json."""
        env_map = os.environ if environ is None else environ
        override = str(env_map.get(cls.CRED_PATH_ENV) or "").strip()
        if override:
            return Path(override).expanduser()
        base = Path(home_dir) if home_dir is not None else Path.home()
        return base / cls.DEFAULT_CRED_REL

    @staticmethod
    def checkPermissions(
        cred_path: Path,
        stat_fn: Optional[Callable[[Path], Any]] = None,
    ) -> int:
        """Verify cred_path has owner-only 0600/0400 POSIX permissions."""
        st = stat_fn(cred_path) if stat_fn is not None else cred_path.stat()
        mode = stat.S_IMODE(int(st.st_mode))
        if mode & 0o077:
            raise PermissionError(
                f"Insecure permissions {oct(mode)} on {cred_path}; "
                "expected 0600 (owner read/write only)."
            )
        return mode

    @staticmethod
    def _rejectSmtpKeys(raw: Mapping[str, Any], label: str) -> None:
        """Reject any SMTP credential keys to enforce IMAP-only scope."""
        for key in raw.keys():
            if "smtp" in str(key).lower():
                raise ValueError(
                    f"SMTP key {key!r} is forbidden in {label}; "
                    "mxy.core.mail is strictly IMAP-only."
                )

    @classmethod
    def fromDict(
        cls, account_id: str, raw: Mapping[str, Any]
    ) -> "AccountConfig":
        """Hydrate AccountConfig from a single account mapping."""
        if not isinstance(raw, Mapping):
            raise ValueError(f"Account entry {account_id!r} must be a dict.")
        cls._rejectSmtpKeys(raw, f"account {account_id!r}")
        return cls(
            account_id=account_id,
            email=str(raw.get("email") or ""),
            display_name=str(raw.get("display_name") or ""),
            imap_host=str(raw.get("imap_host") or cls.DEFAULT_IMAP_HOST),
            imap_port=int(raw.get("imap_port") or cls.DEFAULT_IMAP_PORT),
            drafts_mailbox=str(
                raw.get("drafts_mailbox") or cls.DEFAULT_DRAFTS_MAILBOX
            ),
            all_mail_mailbox=str(
                raw.get("all_mail_mailbox") or cls.DEFAULT_ALL_MAIL_MAILBOX
            ),
            password_env=str(raw.get("password_env") or ""),
            password=str(raw.get("password") or ""),
        )

    @classmethod
    def _loadCredPayload(
        cls,
        cred_path: Path,
        stat_fn: Optional[Callable[[Path], Any]] = None,
    ) -> Dict[str, Any]:
        """Validate 0600 mode and parse JSON payload from cred_path."""
        cls.checkPermissions(cred_path, stat_fn=stat_fn)
        raw = json.loads(cred_path.read_text(encoding="utf-8"))
        if not isinstance(raw, dict):
            raise ValueError("mail_credentials.json root must be a JSON object.")
        cls._rejectSmtpKeys(raw, "mail_credentials.json")
        return raw

    @classmethod
    def listAccounts(
        cls,
        cred_path: Optional[Path | str] = None,
        home_dir: Optional[Path | str] = None,
        environ: Optional[Mapping[str, str]] = None,
        stat_fn: Optional[Callable[[Path], Any]] = None,
    ) -> List[str]:
        """Return sorted account slugs declared in mail_credentials.json."""
        path = (
            Path(cred_path)
            if cred_path is not None
            else cls.defaultCredentialsPath(home_dir=home_dir, environ=environ)
        )
        if not path.is_file():
            return []
        payload = cls._loadCredPayload(path, stat_fn=stat_fn)
        accounts = payload.get("accounts")
        if not isinstance(accounts, Mapping):
            return []
        return sorted(str(k) for k in accounts.keys() if str(k).strip())

    @classmethod
    def fromEnv(
        cls,
        account_id: str = "env",
        environ: Optional[Mapping[str, str]] = None,
        user_envs: Sequence[str] = DEFAULT_USER_ENVS,
        password_envs: Sequence[str] = DEFAULT_PASSWORD_ENVS,
    ) -> "AccountConfig":
        """Build AccountConfig from environment variables with zero defaults."""
        env_map = os.environ if environ is None else environ
        email_val = ""
        for key in user_envs:
            cand = str(env_map.get(key) or "").strip()
            if cand:
                email_val = cand
                break
        if not email_val:
            raise ValueError(
                f"No mail user found in env ({', '.join(user_envs)})."
            )
        pw_env = ""
        for key in password_envs:
            if str(env_map.get(key) or "").strip():
                pw_env = key
                break
        host = (
            str(env_map.get(cls.DEFAULT_HOST_ENV) or "").strip()
            or cls.DEFAULT_IMAP_HOST
        )
        raw_port = str(env_map.get(cls.DEFAULT_PORT_ENV) or "").strip()
        port = int(raw_port) if raw_port else cls.DEFAULT_IMAP_PORT
        return cls(
            account_id=account_id,
            email=email_val,
            display_name=str(env_map.get("WMC_MAIL_DISPLAY") or "").strip(),
            imap_host=host,
            imap_port=port,
            password_env=pw_env or (password_envs[0] if password_envs else ""),
        )

    @classmethod
    def loadAccount(
        cls,
        account_id: Optional[str] = None,
        cred_path: Optional[Path | str] = None,
        home_dir: Optional[Path | str] = None,
        environ: Optional[Mapping[str, str]] = None,
        stat_fn: Optional[Callable[[Path], Any]] = None,
        fallback_env: bool = True,
    ) -> "AccountConfig":
        """Load account_id from 0600 credentials file or fallback to env."""
        path = (
            Path(cred_path)
            if cred_path is not None
            else cls.defaultCredentialsPath(home_dir=home_dir, environ=environ)
        )
        if path.is_file():
            payload = cls._loadCredPayload(path, stat_fn=stat_fn)
            accounts = payload.get("accounts")
            if not isinstance(accounts, Mapping) or not accounts:
                raise ValueError(
                    f"No accounts mapping found in {path}."
                )
            slug = str(
                account_id or payload.get("default_account") or ""
            ).strip()
            if not slug:
                slug = sorted(str(k) for k in accounts.keys())[0]
            if slug not in accounts:
                raise KeyError(
                    f"Account {slug!r} not found in {path}."
                )
            return cls.fromDict(slug, accounts[slug])
        if fallback_env:
            return cls.fromEnv(
                account_id=str(account_id or "env"), environ=environ
            )
        raise FileNotFoundError(f"Mail credentials file not found: {path}")

    @classmethod
    def resolveForEmail(
        cls,
        email: str,
        cred_path: Optional[Path | str] = None,
        home_dir: Optional[Path | str] = None,
        environ: Optional[Mapping[str, str]] = None,
        stat_fn: Optional[Callable[[Path], Any]] = None,
        fallback_envs: Sequence[str] = DEFAULT_PASSWORD_ENVS,
    ) -> Tuple[Optional["AccountConfig"], str]:
        """Resolve matching 0600 account by email, falling back to env vars."""
        env_map = os.environ if environ is None else environ
        target = str(email or "").strip().lower()
        path = (
            Path(cred_path).expanduser()
            if cred_path is not None
            else cls.defaultCredentialsPath(home_dir=home_dir, environ=env_map)
        )
        has_file = False
        try:
            has_file = path.is_file()
        except OSError:
            has_file = False
        if has_file and target:
            try:
                payload = cls._loadCredPayload(path, stat_fn=stat_fn)
            except OSError as exc:
                if (
                    cred_path is None
                    and getattr(exc, "errno", None) in (errno.EACCES, errno.EPERM)
                ):
                    payload = None
                else:
                    raise
            accounts = payload.get("accounts") if isinstance(payload, Mapping) else None
            if isinstance(accounts, Mapping):
                def_slug = str(payload.get("default_account") or "").strip()
                ordered = sorted(str(k) for k in accounts.keys())
                if def_slug in accounts:
                    ordered = [def_slug] + [s for s in ordered if s != def_slug]
                for slug in ordered:
                    entry = accounts.get(slug)
                    if not isinstance(entry, Mapping):
                        continue
                    if str(entry.get("email") or "").strip().lower() == target:
                        cfg = cls.fromDict(slug, entry)
                        pw = cfg.resolvePassword(environ=env_map, required=False)
                        return cfg, pw
        for key in fallback_envs:
            raw = str(env_map.get(key) or "").replace(" ", "").strip()
            if raw:
                return None, raw
        return None, ""
