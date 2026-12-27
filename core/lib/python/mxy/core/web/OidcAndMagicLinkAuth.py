"""Hybrid Google OIDC, Email Magic-Link, Preview-Token, and Session JWT authenticator."""

import base64
import hashlib
import hmac
import json
import os
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import (
    Any,
    Callable,
    Dict,
    Iterable,
    Mapping,
    Optional,
    Sequence,
    Set,
    Tuple,
)

from mxy.core import workspace  # AtomicFileWriter, BaseWorkspacePaths
from .RolePolicyEngine import RolePolicyEngine


class OidcAndMagicLinkAuth:
    """Verifies Google OIDC, magic links, preview tokens, and session JWTs."""

    USERS_BLOB_KEY = "auth/users.json"
    NONCES_BLOB_KEY = "auth/consumed_nonces.json"
    DEFAULT_SESSION_TTL_SEC = 86400 * 14
    DEFAULT_MAGIC_TTL_SEC = 900
    DEFAULT_PREVIEW_TTL_SEC = 3600
    GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"
    VALID_GOOGLE_ISSUERS = frozenset(
        {"accounts.google.com", "https://accounts.google.com"}
    )

    def __init__(
        self,
        secret_key: str,
        policy: Optional[RolePolicyEngine] = None,
        profile_id: str = "default",
        google_client_ids: Optional[Sequence[str] | str] = None,
        store: Optional[Any] = None,
        oidc_verifier: Optional[Callable[[str], Dict[str, Any]]] = None,
        clock_fn: Callable[[], float] = time.time,
        cookie_name: str = "wmc_session",
        allow_anonymous_public: bool = True,
        single_use_magic_links: bool = False,
    ) -> None:
        """Bind HMAC secret, RolePolicyEngine, optional store, and OIDC seams."""
        if not secret_key or len(secret_key) < 16:
            raise ValueError("secret_key must be at least 16 characters long.")
        self._secret_bytes: bytes = secret_key.encode("utf-8")
        self.policy: RolePolicyEngine = policy or RolePolicyEngine()
        self.profile_id: str = str(profile_id or "default").strip()
        self._store = store
        self._mem_store: Dict[str, Any] = {}
        self._oidc_verifier = oidc_verifier
        self._clock_fn = clock_fn
        self.cookie_name: str = str(cookie_name or "wmc_session").strip()
        self.allow_anonymous_public: bool = bool(allow_anonymous_public)
        self.single_use_magic_links: bool = bool(single_use_magic_links)

        if isinstance(google_client_ids, str):
            raw_ids = [
                c.strip() for c in google_client_ids.split(",") if c.strip()
            ]
        else:
            raw_ids = [
                str(c).strip()
                for c in (google_client_ids or ())
                if str(c).strip()
            ]
        self.google_client_ids: Tuple[str, ...] = tuple(raw_ids)

    @staticmethod
    def _b64urlEncode(data: bytes) -> str:
        """Encode raw bytes as unpadded URL-safe Base64 ASCII."""
        return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

    @staticmethod
    def _b64urlDecode(token_part: str) -> bytes:
        """Decode an unpadded URL-safe Base64 token segment into bytes."""
        pad = "=" * ((4 - len(token_part) % 4) % 4)
        return base64.urlsafe_b64decode((token_part + pad).encode("ascii"))

    def _nowInt(self, explicit_now: Optional[int] = None) -> int:
        """Return integer epoch seconds from explicit_now or clock_fn."""
        return (
            int(self._clock_fn()) if explicit_now is None else int(explicit_now)
        )

    def _readStoreJson(self, key: str) -> Optional[Dict[str, Any]]:
        """Read a JSON object from memory, local directory, or blob store."""
        if self._store is None:
            val = self._mem_store.get(key)
            return dict(val) if isinstance(val, dict) else None
        if isinstance(self._store, (str, Path)):
            root = Path(self._store).expanduser().resolve()
            target = workspace.BaseWorkspacePaths.resolveContainedPath(
                root, key
            )
            if target is None or not target.is_file():
                return None
            loaded = json.loads(target.read_text(encoding="utf-8"))
            return loaded if isinstance(loaded, dict) else None
        reader = getattr(self._store, "getJson", None) or getattr(
            self._store, "get_json"
        )
        loaded = reader(key)
        return loaded if isinstance(loaded, dict) else None

    def _writeStoreJson(self, key: str, payload: Dict[str, Any]) -> None:
        """Persist a JSON object to memory, local directory, or blob store."""
        if self._store is None:
            self._mem_store[key] = json.loads(json.dumps(payload))
            return
        if isinstance(self._store, (str, Path)):
            root = Path(self._store).expanduser().resolve()
            target = workspace.BaseWorkspacePaths.resolveContainedPath(
                root, key
            )
            if target is None:
                raise ValueError(f"Unsafe auth store key: {key!r}")
            workspace.AtomicFileWriter.writeJsonAtomic(target, payload)
            return
        writer = getattr(self._store, "putJson", None) or getattr(
            self._store, "put_json"
        )
        writer(key, payload)

    @staticmethod
    def sanitizeRedirectPath(raw_path: str) -> str:
        """Normalize relative redirect paths and reject external URLs."""
        candidate = str(raw_path or "/").strip()
        if (
            not candidate
            or not candidate.startswith("/")
            or candidate.startswith("//")
        ):
            return "/"
        if "\\" in candidate or "\r" in candidate or "\n" in candidate:
            return "/"
        parsed = urllib.parse.urlsplit(candidate)
        if parsed.scheme or parsed.netloc:
            return "/"
        return candidate

    def _signToken(self, token_type: str, body: Dict[str, Any]) -> str:
        """Serialize and HMAC-SHA256 sign a compact token envelope."""
        header = {"alg": "HS256", "typ": token_type}
        h_b64 = self._b64urlEncode(
            json.dumps(header, separators=(",", ":")).encode("utf-8")
        )
        p_b64 = self._b64urlEncode(
            json.dumps(body, separators=(",", ":")).encode("utf-8")
        )
        signing_input = f"{h_b64}.{p_b64}".encode("ascii")
        sig = hmac.new(
            self._secret_bytes, signing_input, hashlib.sha256
        ).digest()
        return f"{h_b64}.{p_b64}.{self._b64urlEncode(sig)}"

    def _verifyTokenEnvelope(
        self,
        token: str,
        expected_types: Iterable[str],
        now: Optional[int] = None,
    ) -> Tuple[str, Dict[str, Any]]:
        """Verify HMAC signature, token type, profile_id, and expiration."""
        parts = str(token or "").strip().split(".")
        if len(parts) != 3:
            raise PermissionError("Malformed authentication token.")
        signing_input = f"{parts[0]}.{parts[1]}".encode("ascii")
        expected_sig = hmac.new(
            self._secret_bytes, signing_input, hashlib.sha256
        ).digest()
        try:
            actual_sig = self._b64urlDecode(parts[2])
            header = json.loads(self._b64urlDecode(parts[0]).decode("utf-8"))
            payload = json.loads(self._b64urlDecode(parts[1]).decode("utf-8"))
        except Exception as exc:
            raise PermissionError("Corrupt authentication token.") from exc

        if not hmac.compare_digest(expected_sig, actual_sig):
            raise PermissionError("Invalid token signature.")
        tok_type = str(header.get("typ") or payload.get("typ") or "").lower()
        if tok_type not in set(expected_types):
            raise PermissionError(f"Unexpected token type {tok_type!r}.")
        if payload.get("prf") != self.profile_id:
            raise PermissionError("Cross-profile token rejected.")
        now_int = self._nowInt(now)
        if int(payload.get("exp") or 0) < now_int:
            raise PermissionError("Authentication token has expired.")
        return tok_type, payload

    @classmethod
    def hashPassword(cls, password: str, prefer_argon2: bool = True) -> str:
        """Hash password with Argon2id when installed, else stdlib scrypt."""
        if not password or len(password) < 8:
            raise ValueError("Password must be at least 8 characters long.")
        if prefer_argon2:
            try:
                from argon2 import PasswordHasher  # type: ignore

                return str(PasswordHasher().hash(password))
            except ImportError:
                pass
        salt = os.urandom(16)
        n_param, r_param, p_param = 16384, 8, 1
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=n_param,
            r=r_param,
            p=p_param,
            dklen=32,
        )
        return (
            f"$scrypt${n_param}${r_param}${p_param}$"
            f"{cls._b64urlEncode(salt)}${cls._b64urlEncode(derived)}"
        )

    @classmethod
    def verifyPassword(cls, password: str, encoded_hash: str) -> bool:
        """Verify plaintext password against an Argon2id or scrypt hash."""
        if not password or not encoded_hash:
            return False
        if encoded_hash.startswith("$argon2"):
            try:
                from argon2 import PasswordHasher  # type: ignore

                return bool(PasswordHasher().verify(encoded_hash, password))
            except Exception:
                return False
        if encoded_hash.startswith("$scrypt$"):
            parts = encoded_hash.split("$")
            if len(parts) != 7:
                return False
            try:
                salt = cls._b64urlDecode(parts[5])
                expected = cls._b64urlDecode(parts[6])
                actual = hashlib.scrypt(
                    password.encode("utf-8"),
                    salt=salt,
                    n=int(parts[2]),
                    r=int(parts[3]),
                    p=int(parts[4]),
                    dklen=len(expected),
                )
                return hmac.compare_digest(actual, expected)
            except Exception:
                return False
        return False

    def upsertUser(
        self,
        email: str,
        password: Optional[str] = None,
        display_name: str = "",
        roles: Sequence[str] = (),
    ) -> Dict[str, Any]:
        """Create or update a user record in store and bind policy roles."""
        norm_email = str(email or "").strip().lower()
        if not norm_email:
            raise ValueError("User email cannot be empty.")
        raw_doc = self._readStoreJson(self.USERS_BLOB_KEY) or {}
        users = dict(raw_doc.get("users") or {})
        existing = dict(users.get(norm_email) or {})
        effective_roles = (
            list(roles)
            if roles
            else list(existing.get("roles") or ("public",))
        )
        pw_hash = (
            self.hashPassword(password)
            if password is not None
            else str(existing.get("password_hash") or "")
        )
        users[norm_email] = {
            "id": norm_email,
            "display_name": (
                display_name.strip()
                or existing.get("display_name")
                or norm_email
            ),
            "password_hash": pw_hash,
            "roles": effective_roles,
            "updated_at": self._nowInt(),
        }
        self._writeStoreJson(
            self.USERS_BLOB_KEY, {"schema_version": "1.0", "users": users}
        )
        self.policy.bindUser(norm_email, effective_roles)
        return {
            "id": norm_email,
            "display_name": users[norm_email]["display_name"],
            "roles": sorted(
                self.policy.resolveUserRoles(norm_email, effective_roles)
            ),
        }

    def authenticatePassword(
        self, email: str, password: str
    ) -> Dict[str, Any]:
        """Authenticate local email/password and return union RBAC claims."""
        norm_email = str(email or "").strip().lower()
        if not self.policy.isUserAuthorized(norm_email):
            raise PermissionError("User is not authorized for this portal.")
        raw_doc = self._readStoreJson(self.USERS_BLOB_KEY) or {}
        rec = (raw_doc.get("users") or {}).get(norm_email)
        if not isinstance(rec, dict) or not self.verifyPassword(
            password, str(rec.get("password_hash") or "")
        ):
            raise PermissionError("Invalid credentials.")
        roles = self.policy.resolveUserRoles(
            norm_email, rec.get("roles") or ()
        )
        return self._buildPrincipal(
            sub=norm_email,
            display_name=str(rec.get("display_name") or norm_email),
            roles=roles,
            auth_method="password",
        )

    def _defaultGoogleTokeninfo(self, id_token: str) -> Dict[str, Any]:
        """Verify id_token via Google's OAuth2 tokeninfo HTTPS endpoint."""
        query = urllib.parse.urlencode({"id_token": id_token})
        req = urllib.request.Request(
            f"{self.GOOGLE_TOKENINFO_URL}?{query}", method="GET"
        )
        with urllib.request.urlopen(req, timeout=10.0) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def verifyGoogleIdToken(self, id_token: str) -> Dict[str, Any]:
        """Verify Google OIDC id_token, audience, email, and role grants."""
        if not id_token:
            raise PermissionError("Missing Google id_token.")
        verifier = self._oidc_verifier or self._defaultGoogleTokeninfo
        claims = verifier(id_token)
        if not isinstance(claims, dict):
            raise PermissionError("Invalid Google OIDC token response.")
        if (
            self.google_client_ids
            and str(claims.get("aud") or "") not in self.google_client_ids
        ):
            raise PermissionError("Google OIDC audience mismatch.")
        iss = str(claims.get("iss") or "").strip()
        if iss and iss not in self.VALID_GOOGLE_ISSUERS:
            raise PermissionError("Untrusted Google OIDC issuer.")
        if str(claims.get("email_verified", "")).lower() not in ("true", "1"):
            raise PermissionError("Google account email is not verified.")

        email = str(claims.get("email") or "").strip().lower()
        if not email or not self.policy.isUserAuthorized(email):
            raise PermissionError(
                f"Google account {email!r} is not authorized."
            )

        users_doc = self._readStoreJson(self.USERS_BLOB_KEY) or {}
        ledger_roles = (
            (users_doc.get("users") or {}).get(email, {}).get("roles", ())
        )
        roles = self.policy.resolveUserRoles(email, ledger_roles)
        if not roles:
            raise PermissionError(f"No roles granted to {email!r}.")
        return self._buildPrincipal(
            sub=email,
            display_name=str(claims.get("name") or email),
            roles=roles,
            auth_method="google_oidc",
        )

    def issueMagicLinkToken(
        self,
        email: str,
        roles: Optional[Sequence[str]] = None,
        redirect_path: str = "/",
        ttl_sec: int = DEFAULT_MAGIC_TTL_SEC,
        now: Optional[int] = None,
    ) -> str:
        """Mint an expiring HMAC Email Magic-Link token with safe redirect."""
        norm_email = str(email or "").strip().lower()
        if not norm_email or "@" not in norm_email:
            raise ValueError("Magic link requires a valid email address.")
        resolved_roles = (
            self.policy.expandRoles(roles)
            if roles is not None
            else self.policy.resolveUserRoles(norm_email)
        )
        if not resolved_roles:
            raise PermissionError(
                f"Cannot mint magic link with empty roles for {norm_email!r}."
            )
        now_int = self._nowInt(now)
        payload = {
            "typ": "magic",
            "prf": self.profile_id,
            "sub": norm_email,
            "roles": sorted(resolved_roles),
            "redir": self.sanitizeRedirectPath(redirect_path),
            "jti": self._b64urlEncode(os.urandom(12)),
            "iat": now_int,
            "exp": now_int + max(60, int(ttl_sec)),
        }
        return self._signToken("magic", payload)

    def buildMagicLinkUrl(
        self,
        base_url: str,
        email: str,
        roles: Optional[Sequence[str]] = None,
        redirect_path: str = "/",
        ttl_sec: int = DEFAULT_MAGIC_TTL_SEC,
        param_name: str = "magic_token",
        now: Optional[int] = None,
    ) -> str:
        """Construct a callback URL carrying an HMAC-signed magic-link token."""
        tok = self.issueMagicLinkToken(
            email, roles, redirect_path, ttl_sec, now=now
        )
        sep = "&" if "?" in base_url else "?"
        query = urllib.parse.urlencode({param_name: tok})
        return f"{base_url.rstrip('/')}{sep}{query}"

    def verifyMagicLinkToken(
        self,
        token: str,
        consume: Optional[bool] = None,
        now: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Verify an Email Magic-Link token and optionally consume its nonce."""
        _typ, payload = self._verifyTokenEnvelope(token, ("magic",), now=now)
        should_consume = (
            self.single_use_magic_links if consume is None else bool(consume)
        )
        jti = str(payload.get("jti") or "")
        if should_consume and jti:
            now_int = self._nowInt(now)
            doc = self._readStoreJson(self.NONCES_BLOB_KEY) or {}
            active = {
                k: int(exp_ts)
                for k, exp_ts in (doc.get("nonces") or {}).items()
                if int(exp_ts) >= now_int
            }
            if jti in active:
                raise PermissionError(
                    "Magic-link token has already been used."
                )
            active[jti] = int(payload["exp"])
            self._writeStoreJson(self.NONCES_BLOB_KEY, {"nonces": active})

        email = str(payload.get("sub") or "").strip().lower()
        roles = self.policy.resolveUserRoles(
            email, payload.get("roles") or ()
        )
        principal = self._buildPrincipal(
            sub=email,
            display_name=email,
            roles=roles,
            auth_method="magic_link",
        )
        principal["redirect_path"] = self.sanitizeRedirectPath(
            str(payload.get("redir") or "/")
        )
        return principal

    def issuePreviewToken(
        self,
        subject: str = "preview",
        roles: Sequence[str] = ("public",),
        scopes: Sequence[str] = (),
        artifact_prefix: str = "",
        ttl_sec: int = DEFAULT_PREVIEW_TTL_SEC,
        now: Optional[int] = None,
    ) -> str:
        """Mint a read-only preview token confined to artifact_prefix."""
        now_int = self._nowInt(now)
        clean_prefix = str(artifact_prefix or "").strip().strip("/")
        if ".." in clean_prefix.split("/"):
            raise ValueError("Unsafe artifact_prefix in preview token.")
        norm_scopes = sorted(
            {str(s).strip().lower() for s in scopes if str(s).strip()}
        )
        payload = {
            "typ": "preview",
            "prf": self.profile_id,
            "sub": str(subject or "preview").strip().lower(),
            "roles": sorted(self.policy.expandRoles(roles)),
            "scopes": norm_scopes,
            "pfx": clean_prefix,
            "iat": now_int,
            "exp": now_int + max(60, int(ttl_sec)),
        }
        return self._signToken("preview", payload)

    def verifyPreviewToken(
        self, token: str, now: Optional[int] = None
    ) -> Dict[str, Any]:
        """Verify an expiring preview token with strictly empty write_scopes."""
        _typ, payload = self._verifyTokenEnvelope(token, ("preview",), now=now)
        roles = self.policy.expandRoles(payload.get("roles") or ())
        read_scopes, _ignored_writes = self.policy.effectiveScopes(roles)
        read_scopes.update(
            str(s).lower() for s in (payload.get("scopes") or ())
        )
        sub_val = str(payload.get("sub") or "preview")
        return {
            "authenticated": True,
            "sub": sub_val,
            "display_name": sub_val,
            "roles": sorted(roles),
            "read_scopes": sorted(read_scopes),
            "write_scopes": [],
            "auth_method": "preview_token",
            "preview_prefix": str(payload.get("pfx") or ""),
        }

    def issueSessionToken(
        self,
        claims: Mapping[str, Any],
        ttl_sec: int = DEFAULT_SESSION_TTL_SEC,
        now: Optional[int] = None,
    ) -> str:
        """Mint a stateless HS256 session JWT carrying principal claims."""
        now_int = self._nowInt(now)
        sub = str(claims.get("sub") or "").strip().lower()
        if not sub:
            raise ValueError("Session claims must include non-empty 'sub'.")
        roles = sorted(
            self.policy.expandRoles(claims.get("roles") or ("public",))
        )
        payload = {
            "typ": "session",
            "prf": self.profile_id,
            "sub": sub,
            "name": str(
                claims.get("display_name") or claims.get("name") or sub
            ),
            "roles": roles,
            "iat": now_int,
            "exp": now_int + max(60, int(ttl_sec)),
        }
        return self._signToken("session", payload)

    def verifySessionToken(
        self, token: str, now: Optional[int] = None
    ) -> Dict[str, Any]:
        """Verify a stateless HS256 session JWT and recompute RBAC scopes."""
        _typ, payload = self._verifyTokenEnvelope(
            token, ("session", "jwt"), now=now
        )
        sub = str(payload.get("sub") or "").strip().lower()
        if not self.policy.isUserAuthorized(sub):
            raise PermissionError("Session user is no longer authorized.")
        roles = self.policy.resolveUserRoles(sub, payload.get("roles") or ())
        return self._buildPrincipal(
            sub=sub,
            display_name=str(payload.get("name") or sub),
            roles=roles,
            auth_method="session",
        )

    def _buildPrincipal(
        self,
        sub: str,
        display_name: str,
        roles: Set[str],
        auth_method: str,
        authenticated: bool = True,
    ) -> Dict[str, Any]:
        """Construct a normalized principal dict with expanded RBAC scopes."""
        expanded = self.policy.expandRoles(roles)
        read_scopes, write_scopes = self.policy.effectiveScopes(expanded)
        return {
            "authenticated": authenticated,
            "sub": sub,
            "display_name": display_name,
            "roles": sorted(expanded),
            "read_scopes": sorted(read_scopes),
            "write_scopes": sorted(write_scopes) if authenticated else [],
            "auth_method": auth_method,
            "preview_prefix": "",
        }

    def _extractCookieToken(self, raw_cookie: str) -> str:
        """Extract self.cookie_name value from a raw HTTP Cookie header."""
        for chunk in str(raw_cookie or "").split(";"):
            if "=" not in chunk:
                continue
            k, v = chunk.split("=", 1)
            if k.strip() == self.cookie_name:
                return v.strip()
        return ""

    def authenticateRequest(
        self,
        headers: Optional[Mapping[str, str]] = None,
        query_params: Optional[Mapping[str, Any]] = None,
        now: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Authenticate HTTP headers or query tokens, else anonymous public."""
        norm_hdrs = {str(k).lower(): str(v) for k, v in (headers or {}).items()}
        q_map = dict(query_params or {})

        auth_hdr = norm_hdrs.get("authorization", "").strip()
        if auth_hdr.lower().startswith("bearer "):
            raw_tok = auth_hdr[7:].strip()
            tok_type, _payload = self._verifyTokenEnvelope(
                raw_tok, ("session", "jwt", "preview"), now=now
            )
            if tok_type == "preview":
                return self.verifyPreviewToken(raw_tok, now=now)
            return self.verifySessionToken(raw_tok, now=now)

        cookie_tok = self._extractCookieToken(norm_hdrs.get("cookie", ""))
        if cookie_tok:
            return self.verifySessionToken(cookie_tok, now=now)

        preview_q = q_map.get("preview_token") or q_map.get("preview")
        if isinstance(preview_q, list):
            preview_q = preview_q[0] if preview_q else ""
        if preview_q:
            return self.verifyPreviewToken(str(preview_q), now=now)

        magic_q = q_map.get("magic_token")
        if isinstance(magic_q, list):
            magic_q = magic_q[0] if magic_q else ""
        if magic_q:
            return self.verifyMagicLinkToken(str(magic_q), now=now)

        if self.allow_anonymous_public:
            return self._buildPrincipal(
                sub="anonymous",
                display_name="Anonymous",
                roles={"public"},
                auth_method="anonymous",
                authenticated=False,
            )
        raise PermissionError("Authentication required.")

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    _b64url_encode = _b64urlEncode
    _b64url_decode = _b64urlDecode
    _now_int = _nowInt
    _read_store_json = _readStoreJson
    _write_store_json = _writeStoreJson
    sanitize_redirect_path = sanitizeRedirectPath
    _sign_token = _signToken
    _verify_token_envelope = _verifyTokenEnvelope
    hash_password = hashPassword
    verify_password = verifyPassword
    upsert_user = upsertUser
    authenticate_password = authenticatePassword
    _default_google_tokeninfo = _defaultGoogleTokeninfo
    verify_google_id_token = verifyGoogleIdToken
    issue_magic_link_token = issueMagicLinkToken
    build_magic_link_url = buildMagicLinkUrl
    verify_magic_link_token = verifyMagicLinkToken
    issue_preview_token = issuePreviewToken
    verify_preview_token = verifyPreviewToken
    issue_session_token = issueSessionToken
    verify_session_token = verifySessionToken
    _build_principal = _buildPrincipal
    _extract_cookie_token = _extractCookieToken
    authenticate_request = authenticateRequest
