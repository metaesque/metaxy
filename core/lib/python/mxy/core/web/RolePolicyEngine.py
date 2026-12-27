"""Composable multi-role union RBAC policy engine with zero-leakage catalog filtering."""

from typing import Any, Dict, Iterable, List, Mapping, Optional, Sequence, Set, Tuple


class RolePolicyEngine:
    """Evaluates composable multi-role read/write scope unions and zero-leakage catalogs."""

    POLICY_METADATA_KEYS = frozenset(
        {"roles", "allowed_roles", "write_roles", "read_scope", "write_scope", "scope"}
    )

    def __init__(
        self,
        roles: Optional[Mapping[str, Mapping[str, Any]]] = None,
        user_roles: Optional[Mapping[str, Sequence[str]]] = None,
        domain_roles: Optional[Mapping[str, Sequence[str]]] = None,
        default_roles: Sequence[str] = ("public",),
        implicit_public_read: bool = True,
        require_allowlist: bool = False,
    ) -> None:
        """Initialize role definitions, identity bindings, and union flags."""
        self._roles: Dict[str, Dict[str, Tuple[str, ...]]] = {}
        self._user_roles: Dict[str, Tuple[str, ...]] = {}
        self._domain_roles: Dict[str, Tuple[str, ...]] = {}
        self.default_roles: Tuple[str, ...] = self._normTokens(default_roles)
        self.implicit_public_read: bool = bool(implicit_public_read)
        self.require_allowlist: bool = bool(require_allowlist)

        seed_roles = roles if roles is not None else self._builtinRoles()
        for role_name, spec in seed_roles.items():
            read_vals = spec.get("read_scopes", spec.get("read", ()))
            write_vals = spec.get("write_scopes", spec.get("write", ()))
            parents = spec.get("inherits", ())
            self.defineRole(role_name, read_vals, write_vals, parents)

        for email, assigned in (user_roles or {}).items():
            self.bindUser(email, assigned)

        for domain, assigned in (domain_roles or {}).items():
            clean_dom = str(domain or "").strip().lower().lstrip("@")
            if clean_dom:
                self._domain_roles[clean_dom] = self._normTokens(assigned)

    @staticmethod
    def _builtinRoles() -> Dict[str, Dict[str, Any]]:
        """Return default public, family, advisor, and root role definitions."""
        return {
            "public": {
                "read_scopes": ("public", "public:*"),
                "write_scopes": (),
            },
            "family": {
                "read_scopes": ("family", "family:*"),
                "write_scopes": (),
                "inherits": ("public",),
            },
            "advisor": {
                "read_scopes": ("advisor", "advisor:*"),
                "write_scopes": (),
                "inherits": ("public",),
            },
            "root": {
                "read_scopes": ("*",),
                "write_scopes": ("*",),
                "inherits": ("public", "family", "advisor"),
            },
        }

    @staticmethod
    def _normTokens(values: Optional[Iterable[str]]) -> Tuple[str, ...]:
        """Normalize an iterable of role or scope tokens to unique lowercase."""
        if values is None:
            return ()
        seen: List[str] = []
        for raw in values:
            tok = str(raw or "").strip().lower()
            if tok and tok not in seen:
                seen.append(tok)
        return tuple(seen)

    @classmethod
    def fromDict(cls, config: Mapping[str, Any]) -> "RolePolicyEngine":
        """Hydrate a RolePolicyEngine instance from a declarative dictionary."""
        return cls(
            roles=config.get("roles"),
            user_roles=config.get("user_roles"),
            domain_roles=config.get("domain_roles"),
            default_roles=config.get("default_roles", ("public",)),
            implicit_public_read=bool(
                config.get("implicit_public_read", True)
            ),
            require_allowlist=bool(config.get("require_allowlist", False)),
        )

    def toDict(self) -> Dict[str, Any]:
        """Serialize role definitions and user/domain bindings to a dict."""
        return {
            "roles": {
                name: {
                    "read_scopes": list(spec["read_scopes"]),
                    "write_scopes": list(spec["write_scopes"]),
                    "inherits": list(spec["inherits"]),
                }
                for name, spec in sorted(self._roles.items())
            },
            "user_roles": {
                k: list(v) for k, v in sorted(self._user_roles.items())
            },
            "domain_roles": {
                k: list(v) for k, v in sorted(self._domain_roles.items())
            },
            "default_roles": list(self.default_roles),
            "implicit_public_read": self.implicit_public_read,
            "require_allowlist": self.require_allowlist,
        }

    def defineRole(
        self,
        role: str,
        read_scopes: Iterable[str] = (),
        write_scopes: Iterable[str] = (),
        inherits: Iterable[str] = (),
    ) -> None:
        """Register or replace a named role with read, write, and parent grants."""
        clean_role = str(role or "").strip().lower()
        if not clean_role:
            raise ValueError("Role name cannot be empty.")
        self._roles[clean_role] = {
            "read_scopes": self._normTokens(read_scopes),
            "write_scopes": self._normTokens(write_scopes),
            "inherits": tuple(
                p for p in self._normTokens(inherits) if p != clean_role
            ),
        }

    def bindUser(self, email: str, roles: Sequence[str]) -> List[str]:
        """Bind a normalized email or user identifier to explicit roles."""
        norm_email = str(email or "").strip().lower()
        if not norm_email:
            raise ValueError("User email or identifier cannot be empty.")
        bound = self._normTokens(roles)
        self._user_roles[norm_email] = bound
        return list(bound)

    def isUserAuthorized(self, email: Optional[str]) -> bool:
        """Return True when email is permitted under allowlist or domain rules."""
        norm_email = str(email or "").strip().lower()
        if not norm_email:
            return False
        if (
            not self.require_allowlist
            and not self._user_roles
            and not self._domain_roles
        ):
            return True
        if norm_email in self._user_roles:
            return True
        if "@" in norm_email:
            domain = norm_email.rsplit("@", 1)[1]
            if domain in self._domain_roles:
                return True
        return not self.require_allowlist

    def resolveUserRoles(
        self,
        email: Optional[str],
        extra_roles: Optional[Iterable[str]] = None,
    ) -> Set[str]:
        """Compute union of user-bound, domain-bound, extra, and default roles."""
        resolved: Set[str] = set(self._normTokens(extra_roles))
        norm_email = str(email or "").strip().lower()
        if norm_email:
            resolved.update(self._user_roles.get(norm_email, ()))
            if "@" in norm_email:
                domain = norm_email.rsplit("@", 1)[1]
                resolved.update(self._domain_roles.get(domain, ()))
        if not resolved and norm_email and self.isUserAuthorized(norm_email):
            resolved.update(self.default_roles)
        return self.expandRoles(resolved)

    def expandRoles(self, roles: Iterable[str]) -> Set[str]:
        """Expand role names transitively across parents with cycle protection."""
        expanded: Set[str] = set()
        queue: List[str] = list(self._normTokens(roles))
        while queue:
            cur = queue.pop(0)
            if cur in expanded:
                continue
            expanded.add(cur)
            spec = self._roles.get(cur)
            if spec:
                for parent in spec["inherits"]:
                    if parent not in expanded:
                        queue.append(parent)
        return expanded

    def effectiveScopes(
        self, roles: Iterable[str]
    ) -> Tuple[Set[str], Set[str]]:
        """Return (read_scopes, write_scopes) union across all expanded roles."""
        expanded = self.expandRoles(roles)
        read_set: Set[str] = set()
        write_set: Set[str] = set()
        for role_name in expanded:
            spec = self._roles.get(role_name)
            if spec:
                read_set.update(spec["read_scopes"])
                write_set.update(spec["write_scopes"])
            else:
                read_set.add(f"{role_name}:*")
                read_set.add(role_name)

        if self.implicit_public_read and expanded and "public" in self._roles:
            read_set.update(self._roles["public"]["read_scopes"])

        read_set.update(write_set)
        return read_set, write_set

    @classmethod
    def scopeMatches(
        cls, granted_scopes: Iterable[str], required_scope: str
    ) -> bool:
        """Return True when required_scope matches an exact or wildcard grant."""
        req = str(required_scope or "").strip().lower()
        if not req:
            return True
        for raw_grant in granted_scopes:
            grant = str(raw_grant or "").strip().lower()
            if not grant:
                continue
            if grant == "*" or grant == req:
                return True
            if grant.endswith(":*"):
                prefix = grant[:-2]
                if (
                    req == prefix
                    or req.startswith(f"{prefix}:")
                    or req.startswith(f"{prefix}/")
                ):
                    return True
            if grant.endswith("/*"):
                prefix = grant[:-2]
                if req == prefix or req.startswith(f"{prefix}/"):
                    return True
        return False

    def canRead(self, roles: Iterable[str], required_scope: str) -> bool:
        """Return True if the union of roles grants read access to scope."""
        read_scopes, _write_scopes = self.effectiveScopes(roles)
        return self.scopeMatches(read_scopes, required_scope)

    def canWrite(self, roles: Iterable[str], required_scope: str) -> bool:
        """Return True if the union of roles grants write access to scope."""
        _read_scopes, write_scopes = self.effectiveScopes(roles)
        return self.scopeMatches(write_scopes, required_scope)

    def canAccessItem(
        self,
        roles: Iterable[str],
        item: Mapping[str, Any],
        write: bool = False,
    ) -> bool:
        """Evaluate role-list and scope-grant rules on a catalog descriptor."""
        expanded = self.expandRoles(roles)
        read_scopes, write_scopes = self.effectiveScopes(expanded)

        if write:
            if "*" in write_scopes:
                return True
            raw_write_roles = item.get("write_roles")
            write_roles = (
                set(self._normTokens(raw_write_roles))
                if raw_write_roles is not None
                else set()
            )
            req_write = str(item.get("write_scope") or "").strip().lower()
            if not write_roles and not req_write:
                return False
            if write_roles and not (expanded & write_roles):
                return False
            if req_write and not self.scopeMatches(write_scopes, req_write):
                return False
            return True

        if "*" in read_scopes or "root" in expanded:
            return True
        raw_item_roles = item.get("roles", item.get("allowed_roles"))
        item_roles = (
            set(self._normTokens(raw_item_roles))
            if raw_item_roles is not None
            else set()
        )
        req_read = (
            str(item.get("read_scope") or item.get("scope") or "")
            .strip()
            .lower()
        )
        if item_roles and not (expanded & item_roles):
            return False
        if req_read and not self.scopeMatches(read_scopes, req_read):
            return False
        if not item_roles and not req_read:
            return "public" in expanded
        return True

    def filterCatalog(
        self,
        roles: Iterable[str],
        items: Sequence[Mapping[str, Any]],
        strip_policy_fields: bool = True,
        preview_prefix: str = "",
    ) -> List[Dict[str, Any]]:
        """Filter catalog items with zero leakage and annotate writable flag."""
        clean_prefix = str(preview_prefix or "").strip().lstrip("/")
        visible: List[Dict[str, Any]] = []
        for raw_item in items:
            if not self.canAccessItem(roles, raw_item, write=False):
                continue
            if clean_prefix:
                rel_target = str(
                    raw_item.get("path")
                    or raw_item.get("key")
                    or raw_item.get("id")
                    or ""
                ).lstrip("/")
                if not (
                    rel_target == clean_prefix
                    or rel_target.startswith(f"{clean_prefix}/")
                ):
                    continue
            projected = {
                k: v
                for k, v in raw_item.items()
                if not (
                    strip_policy_fields and k in self.POLICY_METADATA_KEYS
                )
            }
            projected["writable"] = (
                False
                if clean_prefix
                else self.canAccessItem(roles, raw_item, write=True)
            )
            visible.append(projected)
        return visible

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    _builtin_roles = _builtinRoles
    _norm_tokens = _normTokens
    from_dict = fromDict
    to_dict = toDict
    define_role = defineRole
    bind_user = bindUser
    is_user_authorized = isUserAuthorized
    resolve_user_roles = resolveUserRoles
    expand_roles = expandRoles
    effective_scopes = effectiveScopes
    scope_matches = scopeMatches
    can_read = canRead
    can_write = canWrite
    can_access_item = canAccessItem
    filter_catalog = filterCatalog
