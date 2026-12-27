"""Unit tests for mxy.core.mail.AccountConfig."""

import json
import os
from pathlib import Path
import tempfile
import unittest

from mxy.core import mail  # AccountConfig


class TestAccountConfig(unittest.TestCase):
    """Verify multi-account IMAP loading, 0600 guards, and env resolution."""

    def _writeCreds(
        self, root: Path, payload: dict, mode: int = 0o600
    ) -> Path:
        """Write a temporary mail_credentials.json with explicit POSIX mode."""
        cred_p = root / ".config" / "mxy" / "mail_credentials.json"
        cred_p.parent.mkdir(parents=True, exist_ok=True)
        cred_p.write_text(json.dumps(payload), encoding="utf-8")
        os.chmod(cred_p, mode)
        return cred_p

    def test_senderHeader(self) -> None:
        """Verify senderHeader formatting and redacted representation."""
        cfg = mail.AccountConfig(
            account_id="ops",
            email="Ops@Example.com",
            display_name="Ops Desk",
            password="secret app pass",
        )
        self.assertEqual(cfg.email, "ops@example.com")
        self.assertEqual(cfg.senderHeader(), "Ops Desk <ops@example.com>")
        redacted = cfg.toRedactedDict()
        self.assertTrue(redacted["password_set"])
        self.assertTrue("secret" not in repr(cfg))

    def test_resolvePassword(self) -> None:
        """Verify explicit env > stored file > global env fallback precedence."""
        cfg = mail.AccountConfig(
            account_id="work",
            email="alex@example.com",
            password_env="WORK_IMAP_PW",
            password="file pass",
        )
        self.assertEqual(
            cfg.resolvePassword(
                environ={"WORK_IMAP_PW": "ab cd ef", "GMAIL_APP_PASSWORD": "zz"}
            ),
            "abcdef",
        )
        self.assertEqual(
            cfg.resolvePassword(environ={"GMAIL_APP_PASSWORD": "zz"}),
            "filepass",
        )

        file_only = mail.AccountConfig(
            account_id="gmail",
            email="second@example.com",
            password="second acct pw",
        )
        self.assertEqual(
            file_only.resolvePassword(environ={"GMAIL_APP_PASSWORD": "other"}),
            "secondacctpw",
        )

        empty = mail.AccountConfig(account_id="bare", email="a@example.com")
        self.assertEqual(
            empty.resolvePassword(environ={"GMAIL_APP_PASSWORD": "fb pw"}),
            "fbpw",
        )
        self.assertEqual(
            empty.resolvePassword(environ={}, required=False), ""
        )
        with self.assertRaises(RuntimeError):
            empty.resolvePassword(environ={}, required=True)

    def test_checkPermissions(self) -> None:
        """Verify 0600 passes and group/world-readable modes raise error."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            cred_p = self._writeCreds(root, {"accounts": {}}, mode=0o600)
            self.assertEqual(
                mail.AccountConfig.checkPermissions(cred_p), 0o600
            )
            os.chmod(cred_p, 0o644)
            with self.assertRaises(PermissionError):
                mail.AccountConfig.checkPermissions(cred_p)

    def test_fromDict_smtp(self) -> None:
        """Verify SMTP keys are strictly rejected in AccountConfig.fromDict."""
        with self.assertRaises(ValueError):
            mail.AccountConfig.fromDict(
                "bad",
                {
                    "email": "alex@example.com",
                    "smtp_host": "smtp.gmail.com",
                },
            )

    def test_loadAccount(self) -> None:
        """Verify multi-account loading, default_account, and listAccounts."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._writeCreds(
                root,
                {
                    "default_account": "primary",
                    "accounts": {
                        "primary": {
                            "email": "alex@example.com",
                            "display_name": "Alex",
                            "password_env": "PRIMARY_PW",
                        },
                        "archive": {
                            "email": "archive@example.org",
                            "imap_host": "imap.example.org",
                            "imap_port": 1993,
                            "password": "arch pw",
                        },
                    },
                },
                mode=0o600,
            )
            self.assertEqual(
                mail.AccountConfig.listAccounts(home_dir=root, environ={}),
                ["archive", "primary"],
            )
            default_cfg = mail.AccountConfig.loadAccount(
                home_dir=root, environ={}
            )
            self.assertEqual(default_cfg.account_id, "primary")
            self.assertEqual(default_cfg.email, "alex@example.com")

            arch = mail.AccountConfig.loadAccount(
                account_id="archive", home_dir=root, environ={}
            )
            self.assertEqual(arch.imap_host, "imap.example.org")
            self.assertEqual(arch.imap_port, 1993)
            self.assertEqual(arch.resolvePassword(environ={}), "archpw")

            with self.assertRaises(KeyError):
                mail.AccountConfig.loadAccount(
                    account_id="missing", home_dir=root, environ={}
                )

    def test_resolveForEmail(self) -> None:
        """Verify email-matched 0600 lookup and GMAIL_APP_PASSWORD fallback."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            self._writeCreds(
                root,
                {
                    "default_account": "holst",
                    "accounts": {
                        "holst": {
                            "email": "alex@example.com",
                            "imap_host": "imap.custom.test",
                            "imap_port": 1993,
                            "password": "cred file pw",
                        },
                        "gmail": {
                            "email": "other@example.org",
                            "password": "other pw",
                        },
                    },
                },
                mode=0o600,
            )
            acct, pw = mail.AccountConfig.resolveForEmail(
                "Alex@Example.com",
                home_dir=root,
                environ={"GMAIL_APP_PASSWORD": "env pw"},
            )
            self.assertIsNotNone(acct)
            assert acct is not None
            self.assertEqual(acct.account_id, "holst")
            self.assertEqual(acct.imap_host, "imap.custom.test")
            self.assertEqual(pw, "credfilepw")

            unmatched, fb_pw = mail.AccountConfig.resolveForEmail(
                "unlisted@example.net",
                home_dir=root,
                environ={"GMAIL_APP_PASSWORD": "env pw"},
            )
            self.assertIsNone(unmatched)
            self.assertEqual(fb_pw, "envpw")

            missing_acct, missing_pw = mail.AccountConfig.resolveForEmail(
                "alex@example.com",
                cred_path=root / "missing.json",
                environ={"GMAIL_APP_PASSWORD": "env only"},
            )
            self.assertIsNone(missing_acct)
            self.assertEqual(missing_pw, "envonly")

    def test_fromEnv(self) -> None:
        """Verify env fallback resolves user, host, port, and password env."""
        env = {
            "WMC_MAIL_USER": "dana@example.org",
            "WMC_MAIL_DISPLAY": "Dana",
            "WMC_IMAP_HOST": "imap.fastmail.com",
            "WMC_IMAP_PORT": "993",
            "WMC_MAIL_PASSWORD": "xxxx yyyy",
        }
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            cfg = mail.AccountConfig.loadAccount(
                home_dir=root, environ=env, fallback_env=True
            )
            self.assertEqual(cfg.email, "dana@example.org")
            self.assertEqual(cfg.imap_host, "imap.fastmail.com")
            self.assertEqual(cfg.resolvePassword(environ=env), "xxxxyyyy")

            with self.assertRaises(FileNotFoundError):
                mail.AccountConfig.loadAccount(
                    home_dir=root, environ=env, fallback_env=False
                )


if __name__ == "__main__":
    unittest.main()
