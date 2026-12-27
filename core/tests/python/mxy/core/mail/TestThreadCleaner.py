"""Unit tests for mxy.core.mail.ThreadCleaner."""

import email
from email.message import EmailMessage
import email.policy
from pathlib import Path
import tempfile
import unittest

from mxy.core import mail  # ThreadCleaner


class _StubReader:
    """Minimal attachment reader seam for ThreadCleaner.parseMessage tests."""

    def extractText(self, file_path: Path) -> tuple[str, dict]:
        """Return UTF-8 text from file_path."""
        return file_path.read_text(encoding="utf-8"), {"engine": "stub"}


class TestThreadCleaner(unittest.TestCase):
    """Verify quote stripping, inline preservation, DSN/OOO, and RFC 822 parse."""

    def _assertHas(self, needle: str, buf: str) -> None:
        """Assert needle appears in buf with bounded preview diagnostics."""
        self.assertTrue(
            needle in buf,
            f"Missing {needle!r} in {len(buf)}B (head={buf[:120]!r})",
        )

    def _assertLacks(self, needle: str, buf: str) -> None:
        """Assert needle is absent from buf with bounded preview diagnostics."""
        self.assertTrue(
            needle not in buf,
            f"Unexpected {needle!r} in {len(buf)}B (head={buf[:120]!r})",
        )

    def test_hasInlineCue(self) -> None:
        """Verify inline reply cue detection on positive and negative prose."""
        self.assertTrue(
            mail.ThreadCleaner.hasInlineCue("Please see my answers inline below.")
        )
        self.assertFalse(
            mail.ThreadCleaner.hasInlineCue("Attached is our revised quote.")
        )

    def test_stripQuoted(self) -> None:
        """Verify terminal quoted history strips cleanly when no inline cue."""
        normal = (
            "Attached is our formal quote.\n\n"
            "On Mon, Dec 7, 2026 at 8:00 AM Alex wrote:\n"
            "> Original scope\n"
            "> Second quoted line"
        )
        self.assertEqual(
            mail.ThreadCleaner.stripQuoted(normal),
            "Attached is our formal quote.",
        )

    def test_stripQuoted_interleaved(self) -> None:
        """Verify interleaved inline replies survive while trailing quotes drop."""
        interleaved = (
            "Hi Alex,\n\n"
            "On Mon, Dec 7, 2026 at 8:00 AM Alex wrote:\n"
            "> Item 1 - Lead time?\n"
            "26 weeks ex-works.\n\n"
            "> Item 2 - Voltage?\n"
            "480V 3-phase.\n"
        )
        cleaned = mail.ThreadCleaner.stripQuoted(interleaved)
        self._assertHas("26 weeks ex-works.", cleaned)
        self._assertHas("480V 3-phase.", cleaned)

    def test_extractBody(self) -> None:
        """Verify HTML-only fallback strips scripts and extracts readable text."""
        msg = EmailMessage()
        msg.set_content(
            "<" + "html><" + "body><" + "script>bad()</" + "script>"
            "<" + "p>Quote: &amp;100</" + "p></" + "body></" + "html>",
            subtype="html",
        )
        plain, html_body = mail.ThreadCleaner.extractBody(msg)
        self._assertHas("Quote: &100", plain)
        self._assertLacks("bad()", plain)
        self._assertHas("<" + "p>", html_body)

    def test_detectBounceDsn(self) -> None:
        """Verify DSN detection extracts bounced emails and scrubs self."""
        msg = EmailMessage()
        msg["From"] = "Mail Delivery Subsystem <mailer-daemon@googlemail.com>"
        msg["Subject"] = "Delivery Status Notification (Failure)"
        msg.set_content(
            "Your message wasn't delivered to dead@vendor.test because the "
            "address couldn't be found.\n"
            "X-WMC-Project: demo\n"
        )
        dsn = mail.ThreadCleaner.detectBounceDsn(
            msg,
            msg["From"],
            msg["Subject"],
            msg.get_content(),
            self_addrs=("alex@example.com",),
        )
        self.assertTrue(dsn["is_bounce"])
        self.assertEqual(dsn["bounced_emails"], ["dead@vendor.test"])
        self.assertEqual(dsn["embedded_headers"]["X-WMC-Project"], "demo")

    def test_isVacationOoo(self) -> None:
        """Verify pure OOO returns True while referrals and attachments False."""
        raw = EmailMessage()
        raw["Auto-Submitted"] = "auto-replied"
        parsed = email.message_from_bytes(
            raw.as_bytes(), policy=email.policy.default
        )
        self.assertTrue(
            mail.ThreadCleaner.isVacationOoo(
                parsed,
                "rep@vendor.test",
                "Automatic reply: Out of office",
                "I am out of the office until Monday.",
                has_atts=False,
            )
        )
        self.assertFalse(
            mail.ThreadCleaner.isVacationOoo(
                parsed,
                "rep@vendor.test",
                "Automatic reply: Out of office",
                "I am out of the office; email backup@vendor.test.",
                has_atts=False,
            )
        )
        self.assertFalse(
            mail.ThreadCleaner.isVacationOoo(
                parsed,
                "rep@vendor.test",
                "Automatic reply: Out of office",
                "I am out of the office.",
                has_atts=True,
            )
        )

    def test_parseMessage(self) -> None:
        """Verify RFC 822 parsing with attachments, direction, and redaction."""
        cleaner = mail.ThreadCleaner(
            self_addrs=("alex@example.com",),
            attachment_reader=_StubReader(),
            redact_tokens=True,
        )
        msg = EmailMessage()
        msg["From"] = "Rep <rep@vendor.test>"
        msg["To"] = "alex@example.com"
        msg["Subject"] = "Re: Login and Quote"
        msg["Message-ID"] = "<m1@vendor.test>"
        msg.set_content("Your verification code is 482910.\nQuote attached.")
        msg.add_attachment(
            b"Price 250000 USD",
            maintype="text",
            subtype="plain",
            filename="quote.txt",
        )
        with tempfile.TemporaryDirectory() as tmp:
            att_dir = Path(tmp).resolve() / "atts"
            parsed = cleaner.parseMessage(msg.as_bytes(), att_cache_dir=att_dir)
            self.assertEqual(parsed["direction"], "INBOUND")
            self._assertLacks("482910", parsed["delta_body"])
            self._assertHas("[REDACTED_OTP]", parsed["delta_body"])
            self.assertEqual(len(parsed["attachments"]), 1)
            self._assertHas(
                "250000 USD", parsed["attachments"][0]["extracted_text"]
            )


if __name__ == "__main__":
    unittest.main()
