"""Unit tests for mxy.core.mail.MimeCodec."""

import unittest

from mxy.core import mail  # MimeCodec


class TestMimeCodec(unittest.TestCase):
    """Verify HTML rendering, MIME DTO serialization, and reply threading."""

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

    def test_sanitizeProse(self) -> None:
        """Verify backtick removal and em/en-dash normalization."""
        clean = mail.MimeCodec.sanitizeProse("Use \x60800V\x60 \u2014 ready.")
        self.assertEqual(clean, "Use 800V - ready.")

    def test_stripMd(self) -> None:
        """Verify heading markers, backticks, and bolding strip cleanly."""
        self.assertEqual(
            mail.MimeCodec.stripMd("## Title\n**Firm** \u2013 quote."),
            "Title\nFirm - quote.",
        )

    def test_escapeMdCell(self) -> None:
        """Verify Markdown cell escaping for None, pipes, and newlines."""
        self.assertEqual(mail.MimeCodec.escapeMdCell(None), "\u2014")
        self.assertEqual(mail.MimeCodec.escapeMdCell("A|B\nC"), "A\\|B C")

    def test_classifyListLine(self) -> None:
        """Verify top-level and nested ul/ol list line classification."""
        self.assertEqual(
            mail.MimeCodec.classifyListLine("* Item A"), (0, "ul", "Item A")
        )
        self.assertEqual(
            mail.MimeCodec.classifyListLine("  1. Sub B"), (1, "ol", "Sub B")
        )
        self.assertIsNone(mail.MimeCodec.classifyListLine("Plain text"))

    def test_markdownToHtml(self) -> None:
        """Verify 2-level lists, Markdown pipe tables, and signature blocks."""
        codec = mail.MimeCodec(
            sender_email="alex@example.com",
            signature_exact_matches=("Alex Smith",),
            ref_labels=("Reference",),
        )
        md = (
            "## Summary\n"
            "* **Primary:** Main item\n"
            "  1. Sub item\n\n"
            "| SKU | Price |\n"
            "| --- | --- |\n"
            "| **A1** | $100 |\n\n"
            "Alex Smith\n"
            "Reference: DEMO-01\n"
        )
        rendered = codec.markdownToHtml(md)
        self._assertHas("Summary", rendered)
        self._assertHas("<" + "strong>Primary:</" + "strong>", rendered)
        self._assertHas("<" + "ol ", rendered)
        self._assertHas("<" + "table ", rendered)
        self._assertHas("<" + "strong>A1</" + "strong>", rendered)
        self._assertHas("Reference: DEMO-01", rendered)

    def test_parseEmails(self) -> None:
        """Verify email extraction, domain filtering, and CC merging."""
        self.assertEqual(
            mail.MimeCodec.parseEmails("Rep@Acme.TEST, rep@acme.test"),
            ["rep@acme.test"],
        )
        self.assertEqual(
            mail.MimeCodec.parseDomains(
                "gmail.com, @acme.test., internal.test",
                excluded_domains=("internal.test",),
            ),
            ["acme.test"],
        )
        cc = mail.MimeCodec.mergeCc(
            "ops@example.com",
            ["eng@acme.test", "alex@example.com"],
            ["rep@acme.test"],
            sender_email="alex@example.com",
        )
        self.assertEqual(cc, "ops@example.com, eng@acme.test")

    def test_buildMessage(self) -> None:
        """Verify unfolded RFC 5322 multipart MIME and OPSEC enforcement."""
        msg = mail.MimeCodec.buildMessage(
            {
                "from_addr": "Alex <alex@example.com>",
                "to": ["dana@example.org"],
                "cc": ["ops@example.com"],
                "subject": "Re: Sync",
                "plain_body": "Plain text.",
                "html_body": "<" + "p>Plain text.</" + "p>",
                "in_reply_to": "<m1@example.org>",
                "references": ["<m0@example.org>", "<m1@example.org>"],
                "id_prefix": "mail-sync",
                "id_domain": "example.com",
                "date_ts": 1796655000.0,
                "headers": {"X-WMC-Project": "demo"},
            }
        )
        self.assertEqual(msg["In-Reply-To"], "<m1@example.org>")
        self.assertEqual(msg["References"], "<m0@example.org> <m1@example.org>")
        self.assertEqual(msg["Message-ID"], "<mail-sync-1796655000@example.com>")
        self.assertTrue(msg.is_multipart())
        raw = mail.MimeCodec.serializeMime(msg)
        self.assertTrue(b"X-WMC-Project: demo" in raw)

        with self.assertRaises(ValueError):
            mail.MimeCodec.buildMessage(
                {
                    "to": ["dana@example.org"],
                    "subject": "Leak",
                    "plain_body": "Has SECRET_TERM inside.",
                    "forbidden_substrings": ["SECRET_TERM"],
                }
            )

    def test_ensureRePrefix(self) -> None:
        """Verify Re: prefix normalization without duplication."""
        self.assertEqual(mail.MimeCodec.ensureRePrefix(""), "Re:")
        self.assertEqual(mail.MimeCodec.ensureRePrefix("Re: Quote"), "Re: Quote")
        self.assertEqual(mail.MimeCodec.ensureRePrefix("Quote"), "Re: Quote")

    def test_normalizeReplySpec(self) -> None:
        """Verify In-Reply-To/References chaining and subject forking."""
        msgs = [
            {"direction": "BOUNCE_DSN", "message_id": "<dsn@x>"},
            {
                "direction": "INBOUND",
                "message_id": "<m2@peer.test>",
                "references": "<m1@example.com>",
                "subject": "Quarterly Review (Metaxy)",
            },
        ]
        spec = mail.MimeCodec.normalizeReplySpec(msgs, fork_label="PartnerA")
        self.assertEqual(
            spec["subject"], "Re: Quarterly Review (Metaxy - PartnerA)"
        )
        self.assertEqual(spec["in_reply_to"], "<m2@peer.test>")
        self.assertEqual(spec["references"], "<m1@example.com> <m2@peer.test>")

    def test_normalizeReplyTargets(self) -> None:
        """Verify leak-safe Reply-All To/Cc normalization excluding outsiders."""
        msgs = [
            {
                "direction": "OUTBOUND",
                "to": "alice@peer.test, outsider@other.test",
                "cc": "ops@example.com",
            },
            {
                "direction": "INBOUND",
                "from": "alice@peer.test",
                "to": "me@example.com",
                "cc": "bob@peer.test, dead@peer.test, postmaster@peer.test",
            },
        ]
        to_hdr, cc_hdr = mail.MimeCodec.normalizeReplyTargets(
            msgs[-1],
            sender_email="me@example.com",
            fallback_to="alice@peer.test",
            base_cc=["team@example.com"],
            extra_cc=["extra@peer.test"],
            excluded_addrs=["dead@peer.test"],
            allowed_domains=["peer.test"],
            burst_msgs=msgs,
        )
        self.assertEqual(to_hdr, "alice@peer.test")
        self._assertHas("bob@peer.test", cc_hdr)
        self._assertHas("team@example.com", cc_hdr)
        self._assertLacks("outsider@other.test", cc_hdr)
        self._assertLacks("dead@peer.test", cc_hdr)
        self._assertLacks("postmaster@peer.test", cc_hdr)


if __name__ == "__main__":
    unittest.main()
