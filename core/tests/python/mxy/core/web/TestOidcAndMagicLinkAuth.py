"""Unit tests for mxy.core.web.OidcAndMagicLinkAuth."""

import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any, Dict, Optional

_PROJ_ROOT = Path(__file__).resolve().parents[5]
if str(_PROJ_ROOT / "lib" / "python") not in sys.path:
    sys.path.insert(0, str(_PROJ_ROOT / "lib" / "python"))

from mxy.core import web  # noqa: E402


class TestOidcAndMagicLinkAuth(unittest.TestCase):
    """Verify OIDC, magic links, read-only previews, JWTs, and request auth."""

    SECRET = "0123456789abcdef0123456789abcdef"

    @classmethod
    def _makeAuth(
        cls,
        store: Optional[Any] = None,
        single_use: bool = False,
        allow_anon: bool = True,
        oidc_overrides: Optional[Dict[str, Any]] = None,
    ) -> Any:
        """Build an OidcAndMagicLinkAuth test fixture with allowlist policy."""
        policy = web.RolePolicyEngine(
            user_roles={
                "wade@hq.example.com": ["root"],
                "paul@advisor.ca": ["advisor"],
            },
            domain_roles={"hq.example.com": ["family"]},
            require_allowlist=True,
        )
        extra = dict(oidc_overrides or {})
        return web.OidcAndMagicLinkAuth(
            secret_key=cls.SECRET,
            policy=policy,
            profile_id="hip-portal",
            google_client_ids="client-1.apps.googleusercontent.com",
            store=store,
            oidc_verifier=lambda tok: {
                "aud": "client-1.apps.googleusercontent.com",
                "iss": "https://accounts.google.com",
                "email": tok,
                "email_verified": "true",
                "name": "Verified User",
                **extra,
            },
            clock_fn=lambda: 1_700_000_000.0,
            allow_anonymous_public=allow_anon,
            single_use_magic_links=single_use,
        )

    def test_sanitizeRedirectPath(self) -> None:
        """Normalize safe relative paths and reject external or CRLF targets."""
        auth_cls = web.OidcAndMagicLinkAuth
        self.assertTrue("OidcAndMagicLinkAuth" in dir(web))
        self.assertTrue("RolePolicyEngine" in dir(web))
        with self.assertRaises(ValueError):
            auth_cls(secret_key="too-short")

        self.assertEqual(
            auth_cls.sanitizeRedirectPath("/portal/sim?tab=2"),
            "/portal/sim?tab=2",
        )
        self.assertEqual(
            auth_cls.sanitizeRedirectPath("https://evil.example.com/phish"),
            "/",
        )
        self.assertEqual(auth_cls.sanitizeRedirectPath("//evil.example"), "/")
        self.assertEqual(auth_cls.sanitizeRedirectPath("/bad\\path"), "/")
        self.assertEqual(auth_cls.sanitizeRedirectPath("/bad\r\nheader"), "/")
        self.assertEqual(auth_cls.sanitize_redirect_path("relative/no-lead"), "/")

    def test_hashPassword_and_verifyPassword(self) -> None:
        """Hash and verify passwords deterministically via stdlib scrypt."""
        auth_cls = web.OidcAndMagicLinkAuth
        with self.assertRaises(ValueError):
            auth_cls.hashPassword("short")

        encoded = auth_cls.hashPassword(
            "correct-horse-battery", prefer_argon2=False
        )
        self.assertTrue(encoded.startswith("$scrypt$"))
        self.assertTrue(
            auth_cls.verifyPassword("correct-horse-battery", encoded)
        )
        self.assertFalse(
            auth_cls.verifyPassword("wrong-password-123", encoded)
        )
        self.assertFalse(auth_cls.verifyPassword("", encoded))
        self.assertFalse(auth_cls.verify_password("pass-1234", "$scrypt$bad"))
        legacy_hash = auth_cls.hash_password(
            "legacy-pass-987", prefer_argon2=False
        )
        self.assertTrue(auth_cls.verify_password("legacy-pass-987", legacy_hash))

    def test_upsertUser_and_authenticatePassword(self) -> None:
        """Persist users in local or BlobStoreAdapter stores and union roles."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            auth = self._makeAuth(store=root)
            rec = auth.upsertUser(
                "paige@hq.example.com",
                "strong-pass-123",
                "Paige Holst",
                ("advisor",),
            )
            self.assertEqual(rec["display_name"], "Paige Holst")
            claims = auth.authenticatePassword(
                "paige@hq.example.com", "strong-pass-123"
            )
            self.assertEqual(claims["sub"], "paige@hq.example.com")
            self.assertEqual(claims["roles"], ["advisor", "family", "public"])
            self.assertEqual(claims["write_scopes"], [])

            auth.upsert_user("paige@hq.example.com", display_name="Paige Holst")
            self.assertEqual(
                auth.authenticate_password("paige@hq.example.com", "strong-pass-123")[
                    "sub"
                ],
                "paige@hq.example.com",
            )
            with self.assertRaises(PermissionError):
                auth.authenticatePassword("paige@hq.example.com", "wrong-pass-999")
            with self.assertRaises(PermissionError):
                auth.authenticatePassword("stranger@example.com", "strong-pass")

            blob_store = web.BlobStoreAdapter(root / "blobs")
            blob_auth = self._makeAuth(store=blob_store)
            blob_auth.upsertUser("todd@hq.example.com", "family-pass-123")
            self.assertEqual(
                blob_auth.authenticatePassword(
                    "todd@hq.example.com", "family-pass-123"
                )["roles"],
                ["family", "public"],
            )

    def test_verifyGoogleIdToken(self) -> None:
        """Verify OIDC claims, role union, and audience/issuer/email guards."""
        auth = self._makeAuth(store=None)
        claims = auth.verifyGoogleIdToken("wade@hq.example.com")
        self.assertEqual(claims["auth_method"], "google_oidc")
        self.assertTrue("root" in claims["roles"])
        self.assertTrue("*" in claims["write_scopes"])
        self.assertEqual(
            auth.verify_google_id_token("paul@advisor.ca")["roles"],
            ["advisor", "public"],
        )

        with self.assertRaises(PermissionError):
            auth.verifyGoogleIdToken("")
        with self.assertRaises(PermissionError):
            auth.verifyGoogleIdToken("intruder@example.com")

        bad_aud = self._makeAuth(oidc_overrides={"aud": "wrong-client"})
        with self.assertRaises(PermissionError):
            bad_aud.verifyGoogleIdToken("wade@hq.example.com")

        bad_iss = self._makeAuth(oidc_overrides={"iss": "https://evil.org"})
        with self.assertRaises(PermissionError):
            bad_iss.verifyGoogleIdToken("wade@hq.example.com")

        unverified = self._makeAuth(oidc_overrides={"email_verified": "false"})
        with self.assertRaises(PermissionError):
            unverified.verifyGoogleIdToken("wade@hq.example.com")

    def test_issueMagicLinkToken_and_buildUrl(self) -> None:
        """Mint magic-link URLs, sanitize external redirects, & verify claims."""
        with tempfile.TemporaryDirectory() as td:
            auth = self._makeAuth(store=Path(td).resolve())
            with self.assertRaises(ValueError):
                auth.issueMagicLinkToken("not-an-email")

            url = auth.buildMagicLinkUrl(
                "https://hip.hq.example.com/auth/callback?mode=email",
                email="todd@hq.example.com",
                redirect_path="https://evil.example.com/phish",
                now=1_700_000_000,
            )
            self.assertTrue("&magic_token=" in url)
            tok = url.split("magic_token=", 1)[1]
            claims = auth.verifyMagicLinkToken(tok, now=1_700_000_300)
            self.assertEqual(claims["sub"], "todd@hq.example.com")
            self.assertEqual(claims["roles"], ["family", "public"])
            self.assertEqual(claims["redirect_path"], "/")

            legacy_url = auth.build_magic_link_url(
                "https://hip.hq.example.com/auth/callback",
                email="paul@advisor.ca",
                redirect_path="/deck",
                now=1_700_000_000,
            )
            legacy_tok = legacy_url.split("magic_token=", 1)[1]
            self.assertEqual(
                auth.verify_magic_link_token(legacy_tok, now=1_700_000_100)[
                    "redirect_path"
                ],
                "/deck",
            )

    def test_verifyMagicLinkToken_single_use(self) -> None:
        """Block replay of a consumed Email Magic-Link token nonce."""
        with tempfile.TemporaryDirectory() as td:
            auth = self._makeAuth(Path(td).resolve(), single_use=True)
            tok = auth.issueMagicLinkToken(
                "paul@advisor.ca", now=1_700_000_000
            )
            first = auth.verifyMagicLinkToken(tok, now=1_700_000_100)
            self.assertTrue("advisor" in first["roles"])
            with self.assertRaises(PermissionError):
                auth.verifyMagicLinkToken(tok, now=1_700_000_101)

    def test_issuePreviewToken_and_verify(self) -> None:
        """Enforce empty write_scopes and safe prefix on preview tokens."""
        auth = self._makeAuth(store=None)
        with self.assertRaises(ValueError):
            auth.issuePreviewToken(artifact_prefix="sim/../secret")

        tok = auth.issuePreviewToken(
            subject="guest-reviewer",
            roles=("root",),
            scopes=("custom:view",),
            artifact_prefix="sim/v12",
            ttl_sec=600,
            now=1_700_000_000,
        )
        claims = auth.verifyPreviewToken(tok, now=1_700_000_300)
        self.assertEqual(claims["write_scopes"], [])
        self.assertEqual(claims["preview_prefix"], "sim/v12")
        self.assertTrue("custom:view" in claims["read_scopes"])
        self.assertEqual(
            auth.verify_preview_token(
                auth.issue_preview_token(now=1_700_000_000),
                now=1_700_000_010,
            )["write_scopes"],
            [],
        )
        with self.assertRaises(PermissionError):
            auth.verifyPreviewToken(tok, now=1_700_000_700)

    def test_issueSessionToken_and_verify(self) -> None:
        """Mint HS256 session JWTs and reject cross-type or cross-profile use."""
        auth = self._makeAuth(store=None)
        with self.assertRaises(ValueError):
            auth.issueSessionToken({"roles": ["public"]})

        oidc_claims = auth.verifyGoogleIdToken("paul@advisor.ca")
        jwt_tok = auth.issueSessionToken(oidc_claims, now=1_700_000_000)
        verified = auth.verifySessionToken(jwt_tok, now=1_700_000_500)
        self.assertEqual(verified["sub"], "paul@advisor.ca")
        self.assertEqual(verified["roles"], ["advisor", "public"])
        self.assertEqual(
            auth.verify_session_token(
                auth.issue_session_token(oidc_claims, now=1_700_000_000),
                now=1_700_000_050,
            )["sub"],
            "paul@advisor.ca",
        )

        magic = auth.issueMagicLinkToken("paul@advisor.ca", now=1_700_000_000)
        preview = auth.issuePreviewToken(roles=("advisor",), now=1_700_000_000)
        with self.assertRaises(PermissionError):
            auth.verifySessionToken(magic, now=1_700_000_010)
        with self.assertRaises(PermissionError):
            auth.verifySessionToken(preview, now=1_700_000_010)

        other_profile = web.OidcAndMagicLinkAuth(
            secret_key=self.SECRET, profile_id="other-portal"
        )
        with self.assertRaises(PermissionError):
            other_profile.verifySessionToken(jwt_tok, now=1_700_000_010)

    def test_authenticateRequest_tokens(self) -> None:
        """Resolve principals from Bearer, Cookie, and query token channels."""
        auth = self._makeAuth(store=None)
        sess = auth.issueSessionToken(
            {"sub": "wade@hq.example.com", "roles": ["root"]}, now=1_700_000_000
        )
        from_cookie = auth.authenticateRequest(
            headers={"Cookie": f"other=1; wmc_session={sess}"},
            now=1_700_000_010,
        )
        self.assertEqual(from_cookie["sub"], "wade@hq.example.com")

        from_bearer_sess = auth.authenticate_request(
            headers={"Authorization": f"Bearer {sess}"},
            now=1_700_000_010,
        )
        self.assertEqual(from_bearer_sess["auth_method"], "session")

        prev = auth.issuePreviewToken(roles=("advisor",), now=1_700_000_000)
        from_bearer = auth.authenticateRequest(
            headers={"Authorization": f"Bearer {prev}"}, now=1_700_000_010
        )
        self.assertEqual(from_bearer["auth_method"], "preview_token")
        self.assertEqual(from_bearer["write_scopes"], [])

        from_query_prev = auth.authenticateRequest(
            query_params={"preview_token": [prev]}, now=1_700_000_010
        )
        self.assertEqual(from_query_prev["auth_method"], "preview_token")

        magic = auth.issueMagicLinkToken("todd@hq.example.com", now=1_700_000_000)
        from_magic = auth.authenticateRequest(
            query_params={"magic_token": [magic]}, now=1_700_000_010
        )
        self.assertEqual(from_magic["auth_method"], "magic_link")

    def test_authenticateRequest_anon_and_fail(self) -> None:
        """Fallback to anonymous public role or fail closed on strict/forged."""
        auth = self._makeAuth(store=None, allow_anon=True)
        anon = auth.authenticateRequest(now=1_700_000_000)
        self.assertFalse(anon["authenticated"])
        self.assertEqual(anon["roles"], ["public"])
        self.assertEqual(anon["write_scopes"], [])

        with self.assertRaises(PermissionError):
            auth.authenticateRequest(
                headers={"Authorization": "Bearer forged.token.sig"},
                now=1_700_000_000,
            )

        strict_auth = self._makeAuth(store=None, allow_anon=False)
        with self.assertRaises(PermissionError):
            strict_auth.authenticateRequest(now=1_700_000_000)


if __name__ == "__main__":
    unittest.main()
