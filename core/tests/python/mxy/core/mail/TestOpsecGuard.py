"""Unit tests for mxy.core.mail.OpsecGuard."""

import unittest

from mxy.core import mail  # OpsecGuard


class TestOpsecGuard(unittest.TestCase):
    """Verify strictest-union OPSEC validation and inbound token redaction."""

    def test_unionForbidden(self) -> None:
        """Verify deduplicated strictest-union merging of forbidden terms."""
        merged = mail.OpsecGuard.unionForbidden(
            ("NVL72", " ", "SECRET"),
            None,
            ["SECRET", "GPU", ""],
        )
        self.assertEqual(merged, ("NVL72", "SECRET", "GPU"))

    def test_findViolations(self) -> None:
        """Verify case-insensitive violation reporting across all fields."""
        self.assertEqual(
            mail.OpsecGuard.findViolations(
                ("SECRET",), subject="Clean", plain_body="All good."
            ),
            [],
        )
        hits = mail.OpsecGuard.findViolations(
            ("NVL72", "SECRET", "NVL72"),
            subject="nvl72 inquiry",
            plain_body="Plain text",
            html_body="Contains secret token",
            extra_fields={"Header": "NVL72"},
        )
        self.assertEqual(
            hits,
            [
                ("Subject", "NVL72"),
                ("Header", "NVL72"),
                ("HTML body", "SECRET"),
            ],
        )

    def test_checkOutbound(self) -> None:
        """Verify checkOutbound passes clean prose and blocks violations."""
        mail.OpsecGuard.checkOutbound(
            ("SECRET_KEY",), subject="Hello", plain_body="No leaks here."
        )
        with self.assertRaises(ValueError) as ctx:
            mail.OpsecGuard.checkOutbound(
                ("SECRET_KEY",),
                subject="Update",
                plain_body="Leaks secret_key value.",
                context_label="draft_1",
                scope_label="demo",
            )
        err = str(ctx.exception)
        self.assertTrue(
            "Plain body for 'draft_1'" in err,
            f"Missing context in {len(err)}B (head={err[:120]!r})",
        )
        self.assertTrue(
            "in project 'demo'" in err,
            f"Missing scope in {len(err)}B (head={err[:120]!r})",
        )

    def test_redactTokens(self) -> None:
        """Verify OTP, JWT, Bearer, and magic-link scrubbing preserves data."""
        jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3OCJ9.SflKxwRJSMeKKF2QT4f"
        raw = (
            "Your verification code is 482910.\n"
            "654-321 is your login code.\n"
            "Link: https://app.example.com/auth?magic_token=abc123def456&next=/\n"
            f"Authorization: Bearer tok_1234567890abcdef\n"
            f"JWT: {jwt}\n"
            "Quote total: $125,000 USD on 2026-12-18 for 01_CHP."
        )
        cleaned, summary = mail.OpsecGuard.redactTokens(raw)
        for leaked in ("482910", "654-321", "abc123def456", "tok_1234567890", jwt):
            self.assertTrue(
                leaked not in cleaned,
                f"Leaked {leaked!r} in {len(cleaned)}B (head={cleaned[:120]!r})",
            )
        for kept in ("$125,000 USD", "2026-12-18", "01_CHP", "next=/"):
            self.assertTrue(
                kept in cleaned,
                f"Missing {kept!r} in {len(cleaned)}B (head={cleaned[:120]!r})",
            )
        kinds = {item["kind"]: item["count"] for item in summary}
        self.assertEqual(kinds["otp"], 2)
        self.assertEqual(kinds["magic_link"], 1)
        self.assertEqual(kinds["bearer"], 1)
        self.assertEqual(kinds["jwt"], 1)

    def test_redactMessage(self) -> None:
        """Verify redactMessage scrubs message fields without mutating input."""
        orig = {
            "subject": "Login code",
            "delta_body": "One-time passcode: 991204",
            "full_body": "See https://x.test/cb?token=secret987654",
            "uid": "42",
        }
        redacted = mail.OpsecGuard.redactMessage(orig)
        self.assertTrue("991204" in orig["delta_body"])
        self.assertTrue("991204" not in redacted["delta_body"])
        self.assertTrue("secret987654" not in redacted["full_body"])
        self.assertEqual(redacted["uid"], "42")
        self.assertEqual(len(redacted["redacted_tokens"]), 2)


if __name__ == "__main__":
    unittest.main()
