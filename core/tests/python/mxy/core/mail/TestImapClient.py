"""Unit tests for mxy.core.mail.ImapClient."""

from email.message import EmailMessage
from pathlib import Path
import tempfile
from typing import Any, Dict, List, Tuple
import unittest

from mxy.core import mail  # AccountConfig, ImapClient


class _FakeImap:
    """In-memory IMAP stub verifying readonly fetches and append-only drafts."""

    def __init__(
        self,
        append_status: str = "OK",
        fail_exc: Exception | None = None,
    ) -> None:
        """Configure stub responses and call history."""
        self.append_status = append_status
        self.fail_exc = fail_exc
        self.logins: List[Tuple[str, str]] = []
        self.selects: List[Tuple[str, bool]] = []
        self.created: List[str] = []
        self.stores: List[Tuple[str, str, str]] = []
        self.appends: List[Tuple[str, str, str, bytes]] = []
        self.search_uids: bytes = b"101 102"
        self.logged_out = False

    def login(self, user: str, pw: str) -> Tuple[str, List[bytes]]:
        """Record login credentials."""
        self.logins.append((user, pw))
        return "OK", [b"Logged in"]

    def select(
        self, mailbox: str, readonly: bool = True
    ) -> Tuple[str, List[bytes]]:
        """Record mailbox selection and readonly mode."""
        self.selects.append((mailbox, readonly))
        return "OK", [b"2"]

    def response(self, code: str) -> Tuple[str, List[bytes]]:
        """Return synthetic UIDVALIDITY response."""
        return code, [b"424242"]

    def create(self, mailbox: str) -> Tuple[str, List[bytes]]:
        """Record Gmail label creation."""
        self.created.append(mailbox)
        return "OK", [b"Created"]

    def uid(self, command: str, *args: Any) -> Tuple[str, List[Any]]:
        """Handle SEARCH, FETCH, and +X-GM-LABELS STORE commands."""
        cmd = command.upper()
        if cmd == "SEARCH":
            return "OK", [self.search_uids]
        if cmd == "STORE":
            raw_u = args[0]
            u_str = (
                raw_u.decode("ascii")
                if isinstance(raw_u, (bytes, bytearray))
                else str(raw_u)
            )
            self.stores.append((u_str, str(args[1]), str(args[2])))
            return "OK", [b"Stored"]
        if cmd == "FETCH":
            spec = str(args[1])
            if "HEADER.FIELDS" in spec:
                hdr = (
                    b"From: Rep <rep@vendor.test>\r\n"
                    b"To: alex@example.com\r\n"
                    b"Subject: Quote Ready\r\n"
                    b"Message-ID: <m1@vendor.test>\r\n"
                    b"X-WMC-Project: demo\r\n\r\n"
                )
                return "OK", [
                    (b"1 (UID 101 X-GM-THRID 9001 BODY[HEADER] {120}", hdr)
                ]
            if "BODY.PEEK[]" in spec:
                return "OK", [
                    (b"1 (UID 101 BODY[] {18}", b"Subject: Hi\r\n\r\nOK")
                ]
            return "OK", [
                b"1 (UID 101 X-GM-THRID 9001)",
                b"2 (UID 102 X-GM-THRID 9001)",
            ]
        return "NO", []

    def append(
        self, mailbox: str, flags: str, dt: str, raw: bytes
    ) -> Tuple[str, List[bytes]]:
        """Record append call or raise configured failure."""
        if self.fail_exc is not None:
            raise self.fail_exc
        self.appends.append((mailbox, flags, dt, raw))
        return self.append_status, [b"1"]

    def logout(self) -> Tuple[str, List[bytes]]:
        """Record logout."""
        self.logged_out = True
        return "BYE", []


def _sampleMessage() -> EmailMessage:
    """Build minimal RFC 5322 message for ImapClient tests."""
    msg = EmailMessage()
    msg["From"] = "Alex <alex@example.com>"
    msg["To"] = "dana@example.org"
    msg["Subject"] = "Draft Sync Check"
    msg.set_content("Append-only draft check.")
    return msg


class TestImapClient(unittest.TestCase):
    """Verify read-only IMAP operations, Drafts staging, and safety bounds."""

    def test_connect(self) -> None:
        """Verify connect uses AccountConfig and exposes zero delete/SMTP."""
        created: List[_FakeImap] = []

        def _fakeImapCls(host: str, port: int, ssl_context: Any = None) -> Any:
            conn = _FakeImap()
            created.append(conn)
            return conn

        acct = mail.AccountConfig(
            account_id="main",
            email="alex@example.com",
            password="app pw",
        )
        client = mail.ImapClient(
            account=acct, imap_cls=_fakeImapCls, environ={}
        )
        conn = client.connect()
        self.assertEqual(len(created), 1)
        self.assertEqual(conn.logins, [("alex@example.com", "apppw")])
        for forbidden in ("delete", "expunge", "send", "smtp"):
            self.assertFalse(hasattr(client, forbidden))
        mail.ImapClient.safeLogout(conn)
        self.assertTrue(conn.logged_out)

    def test_quoteRaw(self) -> None:
        """Verify quoteRaw escapes quotes and backslashes for X-GM-RAW."""
        self.assertEqual(
            mail.ImapClient.quoteRaw('subject:"Heat \\ Pump"'),
            '"subject:\\"Heat \\\\ Pump\\""',
        )

    def test_selectMailbox(self) -> None:
        """Verify selectMailbox selects readonly by default with UIDVALIDITY."""
        fake = _FakeImap()
        ok, uidval = mail.ImapClient.selectMailbox(fake, "[Gmail]/All Mail")
        self.assertTrue(ok)
        self.assertEqual(uidval, "424242")
        self.assertEqual(fake.selects[-1], ('"[Gmail]/All Mail"', True))

    def test_indexHeaders(self) -> None:
        """Verify indexHeaders searches X-GM-RAW and parses extra headers."""
        fake = _FakeImap()
        rows = mail.ImapClient.indexHeaders(
            fake,
            "[Gmail]/All Mail",
            "from:vendor.test",
            extra_headers=("X-WMC-Project",),
        )
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["uid"], "101")
        self.assertEqual(rows[0]["gm_thrid"], "9001")
        self.assertEqual(rows[0]["headers"]["x-wmc-project"], "demo")

    def test_threadIdsForUids(self) -> None:
        """Verify threadIdsForUids deduplicates X-GM-THRID values."""
        fake = _FakeImap()
        thrids = mail.ImapClient.threadIdsForUids(
            fake, [b"101", b"102"], mailbox="[Gmail]/All Mail"
        )
        self.assertEqual(thrids, ["9001"])

    def test_fetchRawMessages(self) -> None:
        """Verify fetchRawMessages fetches raw RFC 822 bytes via BODY.PEEK."""
        fake = _FakeImap()
        raw_map = mail.ImapClient.fetchRawMessages(fake, [b"101"])
        self.assertEqual(raw_map["101"], b"Subject: Hi\r\n\r\nOK")

    def test_applyLabel(self) -> None:
        """Verify ensureLabel and applyLabel add +X-GM-LABELS then readonly."""
        fake = _FakeImap()
        mail.ImapClient.ensureLabel(fake, "WMC-Test")
        self.assertEqual(fake.created, ['"WMC-Test"'])
        count = mail.ImapClient.applyLabel(
            fake, "[Gmail]/All Mail", [b"101", b"102"], "WMC-Test"
        )
        self.assertEqual(count, 2)
        self.assertEqual(
            fake.stores, [("101,102", "+X-GM-LABELS", '("WMC-Test")')]
        )
        self.assertEqual(fake.selects[-1], ('"[Gmail]/All Mail"', True))

    def test_serializeMessage(self) -> None:
        """Verify serializeMessage handles EmailMessage and raw bytes."""
        raw = mail.ImapClient.serializeMessage(_sampleMessage())
        self.assertTrue(
            b"Subject: Draft Sync Check" in raw,
            f"Missing subject in {len(raw)}B (head={raw[:120]!r})",
        )
        self.assertEqual(
            mail.ImapClient.serializeMessage(b"A: 1\r\n\r\nHi"),
            b"A: 1\r\n\r\nHi",
        )

    def test_stageEml(self) -> None:
        """Verify atomic .eml staging and same-second collision suffixing."""
        client = mail.ImapClient(clock_fn=lambda: 1796655000.0)
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp).resolve() / "eml"
            r1 = client.stageEml(_sampleMessage(), slug="My Draft!", out_dir=out_dir)
            r2 = client.stageEml(_sampleMessage(), slug="My Draft!", out_dir=out_dir)
            p1, p2 = Path(r1["eml_path"]), Path(r2["eml_path"])
            self.assertTrue(p1.is_file() and p2.is_file())
            self.assertNotEqual(p1, p2)
            self.assertEqual(r1["mode"], "eml")

    def test_appendImap(self) -> None:
        """Verify appendImap logs out owned connection and keeps shared."""
        owned = _FakeImap()
        client = mail.ImapClient(
            imap_factory=lambda: owned, clock_fn=lambda: 1796655000.0
        )
        res = client.appendImap(_sampleMessage())
        self.assertEqual(res["mode"], "imap")
        self.assertEqual(owned.appends[0][0], '"[Gmail]/Drafts"')
        self.assertTrue(owned.logged_out)

        shared = _FakeImap()
        res2 = client.appendImap(_sampleMessage(), imap=shared)
        self.assertEqual(res2["status"], "OK")
        self.assertFalse(shared.logged_out)

    def test_stageDraft_fallback(self) -> None:
        """Verify stageDraft falls back to .eml on IMAP outage or offline."""
        broken = _FakeImap(fail_exc=OSError("offline"))
        with tempfile.TemporaryDirectory() as tmp:
            fb_dir = Path(tmp).resolve() / "fallback"
            client = mail.ImapClient(
                imap_factory=lambda: broken,
                fallback_dir=fb_dir,
                clock_fn=lambda: 1796655000.0,
            )
            res = client.stageDraft(_sampleMessage(), slug="net_down")
            self.assertEqual(res["mode"], "eml")
            self.assertTrue(Path(res["eml_path"]).is_file())
            self.assertTrue("offline" in res["fallback_reason"])

            offline = mail.ImapClient(
                fallback_dir=fb_dir, clock_fn=lambda: 1796655001.0
            )
            res2 = offline.stageDraft(_sampleMessage(), slug="no_imap")
            self.assertEqual(res2["fallback_reason"], "offline_no_imap")


if __name__ == "__main__":
    unittest.main()
