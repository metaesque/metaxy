"""Unit tests for mxy.core.mail.CredentialsStore and initializer CLI."""

from __future__ import annotations

import importlib.util
import io
import json
import os
import stat
import tempfile
import unittest
from pathlib import Path
from typing import Any, Dict, List, Tuple

from mxy.core import mail  # AccountConfig, CredentialsStore


class _FakeImap:
    """Minimal in-memory IMAP stub for offline verifyFile tests."""

    def __init__(self, subjects: Dict[str, str] | None = None) -> None:
        """Track logout calls and serve optional synthetic subjects."""
        self.logged_out = False
        self.subjects: Dict[str, str] = dict(subjects or {})

    def select(
        self, mailbox: str, readonly: bool = True
    ) -> Tuple[str, List[bytes]]:
        """Accept readonly mailbox selection."""
        _ = (mailbox, readonly)
        return "OK", [b"1"]

    def uid(self, command: str, *args: Any) -> Tuple[str, List[Any]]:
        """Serve UID SEARCH and UID FETCH for synthetic headers."""
        cmd = command.upper()
        if cmd == "SEARCH":
            joined = " ".join(sorted(self.subjects.keys())).encode("ascii")
            return "OK", [joined]
        if cmd == "FETCH":
            raw_u = args[0]
            uid_csv = (
                raw_u.decode("ascii")
                if isinstance(raw_u, (bytes, bytearray))
                else str(raw_u)
            )
            out: List[Any] = []
            for uid_s in uid_csv.split(","):
                subj = self.subjects.get(uid_s)
                if subj is None:
                    continue
                hdr = f"Subject: {subj}\r\nFrom: a@example.com\r\n\r\n".encode("utf-8")
                meta = f"1 (UID {uid_s} X-GM-THRID 90{uid_s} BODY[HEADER] {{{len(hdr)}}})".encode("ascii")
                out.append((meta, hdr))
            return "OK", out
        return "NO", []

    def logout(self) -> tuple[str, list[bytes]]:
        """Record IMAP logout cleanly."""
        self.logged_out = True
        return "BYE", [b"ok"]


def _loadCliModule():
    """Load core/bin/init_mail_credentials.py directly without Path.cwd()."""
    cli_path = (
        Path(__file__).resolve().parents[5]
        / "bin"
        / "init_mail_credentials.py"
    )
    spec = importlib.util.spec_from_file_location(
        "init_mail_credentials",
        cli_path,
    )
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestCredentialsStore(unittest.TestCase):
    """Tests for CredentialsStore 0600 storage, redaction, and CLI."""

    def test_credentialsPath_default(self) -> None:
        """Default credentials path resolves under home/.config/wmc."""
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp).resolve()
            store = mail.CredentialsStore(home_dir=home, environ={})
            expected = home / ".config" / "mxy" / "mail_credentials.json"
            self.assertEqual(store.credentialsPath(), expected)

    def test_initAccount_creates(self) -> None:
        """initAccount writes 0700 dir and 0600 file and redacts secret."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            cred = root / "cfg" / "mail_credentials.json"
            store = mail.CredentialsStore(cred_path=cred, environ={})
            res = store.initAccount(
                account_id="work",
                email="user@example.com",
                display_name="Test User",
                password="app-secret-value",
                set_default=True,
            )
            self.assertTrue(cred.is_file())
            self.assertEqual(res["default_account"], "work")
            self.assertNotIn("app-secret-value", json.dumps(res))
            if os.name == "posix":
                self.assertEqual(stat.S_IMODE(cred.parent.stat().st_mode), 0o700)
                self.assertEqual(stat.S_IMODE(cred.stat().st_mode), 0o600)
            loaded = mail.AccountConfig.loadAccount(
                "work",
                cred_path=cred,
                environ={},
            )
            self.assertEqual(loaded.email, "user@example.com")
            self.assertEqual(loaded.resolvePassword(environ={}), "app-secret-value")

    def test_saveRaw_smtp(self) -> None:
        """saveRaw rejects any SMTP keys fail-closed."""
        with tempfile.TemporaryDirectory() as tmp:
            cred = Path(tmp).resolve() / "mail_credentials.json"
            store = mail.CredentialsStore(cred_path=cred, environ={})
            bad = {
                "accounts": {
                    "work": {
                        "email": "user@example.com",
                        "smtp_host": "smtp.gmail.com",
                    }
                }
            }
            with self.assertRaises(ValueError):
                store.saveRaw(bad)
            self.assertFalse(cred.exists())

    def test_listAccounts_redacted(self) -> None:
        """listAccounts returns sorted redacted accounts without passwords."""
        with tempfile.TemporaryDirectory() as tmp:
            cred = Path(tmp).resolve() / "mail_credentials.json"
            store = mail.CredentialsStore(cred_path=cred, environ={})
            store.initAccount("b", "b@example.com", password="secret-b")
            store.initAccount(
                "a",
                "a@example.com",
                password="secret-a",
                set_default=True,
            )
            rows = store.listAccounts()
            self.assertEqual([r["account_id"] for r in rows], ["a", "b"])
            self.assertTrue(rows[0]["is_default"])
            self.assertFalse(rows[1]["is_default"])
            dumped = json.dumps(rows)
            self.assertNotIn("secret-a", dumped)
            self.assertNotIn("secret-b", dumped)

    def test_removeAccount_updates(self) -> None:
        """removeAccount deletes target account and promotes remaining default."""
        with tempfile.TemporaryDirectory() as tmp:
            cred = Path(tmp).resolve() / "mail_credentials.json"
            store = mail.CredentialsStore(cred_path=cred, environ={})
            store.initAccount("primary", "p@example.com", set_default=True)
            store.initAccount("secondary", "s@example.com")
            res = store.removeAccount("primary")
            self.assertEqual(res["removed"], "primary")
            self.assertEqual(res["default_account"], "secondary")
            self.assertEqual(res["remaining_accounts"], ["secondary"])

    def test_verifyFile_permissions(self) -> None:
        """verifyFile rejects world-readable 0644 files on POSIX."""
        with tempfile.TemporaryDirectory() as tmp:
            cred = Path(tmp).resolve() / "mail_credentials.json"
            store = mail.CredentialsStore(cred_path=cred, environ={})
            store.initAccount("primary", "p@example.com", password="pw")
            if os.name == "posix":
                os.chmod(cred, 0o644)
                with self.assertRaises(PermissionError):
                    store.verifyFile()
                os.chmod(cred, 0o600)
            ok = store.verifyFile()
            self.assertTrue(ok["ok"])
            self.assertEqual(len(ok["accounts"]), 1)

    def test_verifyFile_imap(self) -> None:
        """verifyFile checks IMAP login, fetches 5 newest subjects, and logs out."""
        with tempfile.TemporaryDirectory() as tmp:
            cred = Path(tmp).resolve() / "mail_credentials.json"
            fake = _FakeImap(
                {
                    "10": "Oldest",
                    "11": "Fifth",
                    "12": "Fourth",
                    "13": "Third",
                    "14": "Second",
                    "15": "Newest",
                }
            )
            store = mail.CredentialsStore(
                cred_path=cred,
                environ={},
                imap_factory=lambda: fake,
            )
            store.initAccount("primary", "p@example.com", password="pw", set_default=True)
            res = store.verifyFile(account_id="primary", check_imap=True)
            self.assertTrue(res["ok"])
            acct = res["accounts"][0]
            self.assertTrue(acct["is_default"])
            self.assertTrue(acct["imap_login_ok"])
            self.assertEqual(
                acct["recent_subjects"],
                ["Newest", "Second", "Third", "Fourth", "Fifth"],
            )
            self.assertTrue(fake.logged_out)

    def test_flow_cli(self) -> None:
        """CLI initializes via stdin, lists, and verifies with recent subjects."""
        cli = _loadCliModule()
        with tempfile.TemporaryDirectory() as tmp:
            cred = Path(tmp).resolve() / "sub" / "mail_credentials.json"
            secret = "top-secret-app-pw"
            out_init = io.StringIO()
            err_init = io.StringIO()
            rc_init = cli.runCli(
                [
                    "--init",
                    "--account",
                    "personal",
                    "--email",
                    "me@example.com",
                    "--display-name",
                    "Me",
                    "--password-stdin",
                    "--default",
                    "--path",
                    str(cred),
                    "--json",
                ],
                stdin=io.StringIO(secret + "\n"),
                stdout=out_init,
                stderr=err_init,
                environ={},
            )
            self.assertEqual(rc_init, 0, err_init.getvalue())
            self.assertNotIn(secret, out_init.getvalue())
            self.assertNotIn(secret, err_init.getvalue())

            out_list = io.StringIO()
            rc_list = cli.runCli(
                ["--list", "--path", str(cred), "--json"],
                stdout=out_list,
                stderr=io.StringIO(),
                environ={},
            )
            self.assertEqual(rc_list, 0)
            listed = json.loads(out_list.getvalue())
            self.assertEqual(listed["accounts"][0]["account_id"], "personal")
            self.assertNotIn(secret, out_list.getvalue())

            out_verify = io.StringIO()
            fake = _FakeImap({"101": "First Email", "102": "Latest Email"})
            rc_verify = cli.runCli(
                ["--verify", "--check-imap", "--path", str(cred)],
                stdout=out_verify,
                stderr=io.StringIO(),
                environ={},
                imap_factory=lambda: fake,
            )
            self.assertEqual(rc_verify, 0)
            text_out = out_verify.getvalue()
            self.assertTrue("imap=ok" in text_out)
            self.assertTrue("1. Latest Email" in text_out)
            self.assertTrue("2. First Email" in text_out)
            self.assertNotIn(secret, text_out)


if __name__ == "__main__":
    unittest.main()
