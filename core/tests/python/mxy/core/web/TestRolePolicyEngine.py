"""Unit tests for mxy.core.web.RolePolicyEngine."""

import sys
import unittest
from pathlib import Path

_PROJ_ROOT = Path(__file__).resolve().parents[5]
if str(_PROJ_ROOT / "lib" / "python") not in sys.path:
    sys.path.insert(0, str(_PROJ_ROOT / "lib" / "python"))

from mxy.core import web  # noqa: E402


class TestRolePolicyEngine(unittest.TestCase):
    """Verify multi-role union RBAC, inheritance, and zero-leakage catalogs."""

    def test_defineRole_and_expandRoles(self) -> None:
        """Expand transitive parent roles and terminate cleanly on cycles."""
        engine = web.RolePolicyEngine()
        engine.defineRole(
            "investor", read_scopes=("deck:*",), inherits=("advisor",)
        )
        self.assertEqual(
            engine.expandRoles(["investor"]),
            {"investor", "advisor", "public"},
        )
        self.assertEqual(
            engine.expand_roles(["investor"]),
            {"investor", "advisor", "public"},
        )

        cyclic = web.RolePolicyEngine(
            roles={
                "alpha": {"read_scopes": ("a",), "inherits": ("beta",)},
                "beta": {"read_scopes": ("b",), "inherits": ("alpha",)},
            }
        )
        self.assertEqual(cyclic.expandRoles(["alpha"]), {"alpha", "beta"})

    def test_effectiveScopes_union(self) -> None:
        """Combine read and write scopes monotonically across assigned roles."""
        engine = web.RolePolicyEngine()
        engine.defineRole(
            "ops", read_scopes=("sim:read",), write_scopes=("sim:run",)
        )
        read_s, write_s = engine.effectiveScopes(["family", "advisor", "ops"])
        self.assertTrue("family:*" in read_s)
        self.assertTrue("advisor:*" in read_s)
        self.assertTrue("public:*" in read_s)
        self.assertTrue("sim:run" in read_s)
        self.assertEqual(write_s, {"sim:run"})
        self.assertEqual(
            engine.effective_scopes(["ops"]), (read_s - {"family", "family:*", "advisor", "advisor:*"}, {"sim:run"})
        )

    def test_bindUser_and_resolveUserRoles(self) -> None:
        """Merge explicit user bindings, domain rules, and allowlist gates."""
        engine = web.RolePolicyEngine(
            user_roles={"paige@hq.example.com": ["advisor"]},
            domain_roles={"hq.example.com": ["family"]},
            require_allowlist=True,
        )
        bound = engine.bindUser("taylor@hq.example.com", ["family"])
        self.assertEqual(bound, ["family"])
        self.assertTrue(engine.isUserAuthorized("paige@hq.example.com"))
        self.assertTrue(engine.is_user_authorized("todd@hq.example.com"))
        self.assertFalse(engine.isUserAuthorized("stranger@example.com"))
        self.assertEqual(
            engine.resolveUserRoles("paige@hq.example.com"),
            {"advisor", "family", "public"},
        )

    def test_scopeMatches_and_canRead_canWrite(self) -> None:
        """Verify wildcard scope matching and read/write role separation."""
        rpe = web.RolePolicyEngine
        self.assertTrue(rpe.scopeMatches(["advisor:*"], "advisor:cap_table"))
        self.assertTrue(rpe.scopeMatches(["docs/*"], "docs/v12/spec.md"))
        self.assertFalse(rpe.scopeMatches(["family:*"], "advisor:cap_table"))
        self.assertTrue(rpe.scope_matches(["*"], "anything:at:all"))

        engine = rpe()
        self.assertTrue(engine.canRead(["advisor"], "advisor:models"))
        self.assertFalse(engine.canWrite(["advisor"], "advisor:models"))
        self.assertTrue(engine.canWrite(["root"], "advisor:models"))
        self.assertTrue(engine.can_read(["root"], "advisor:models"))
        self.assertFalse(engine.can_write(["public"], "advisor:models"))

    def test_canAccessItem_write_and_read(self) -> None:
        """Require explicit write_scope or write_roles for non-root writes."""
        engine = web.RolePolicyEngine()
        engine.define_role(
            "ops", read_scopes=("sim:read",), write_scopes=("sim:run",)
        )
        ro_item = {"id": "pub_doc", "roles": ["public"]}
        scoped_item = {
            "id": "sim_job",
            "roles": ["public"],
            "write_scope": "sim:run",
        }
        role_item = {
            "id": "fam_note",
            "roles": ["family"],
            "write_roles": ["family"],
        }
        self.assertFalse(engine.canAccessItem(["ops"], ro_item, write=True))
        self.assertTrue(engine.canAccessItem(["ops"], scoped_item, write=True))
        self.assertFalse(
            engine.canAccessItem(["advisor"], scoped_item, write=True)
        )
        self.assertTrue(
            engine.canAccessItem(["family"], role_item, write=True)
        )
        self.assertFalse(
            engine.can_access_item(["public"], role_item, write=True)
        )

    def test_filterCatalog_zero_leak_and_prefix(self) -> None:
        """Omit unauthorized items, strip policy keys, and cap preview prefix."""
        engine = web.RolePolicyEngine()
        catalog = [
            {"id": "pub_3d", "path": "public/3d.html", "roles": ["public"]},
            {
                "id": "fam_album",
                "path": "family/history.md",
                "roles": ["family"],
            },
            {
                "id": "adv_model",
                "path": "advisor/sim.json",
                "read_scope": "advisor:sim",
                "write_scope": "root:sim",
            },
            {"id": "root_keys", "path": "root/audit.json", "roles": ["root"]},
        ]
        fam_adv_view = engine.filterCatalog(["family", "advisor"], catalog)
        self.assertEqual(
            [it["id"] for it in fam_adv_view],
            ["pub_3d", "fam_album", "adv_model"],
        )
        for entry in fam_adv_view:
            self.assertTrue("roles" not in entry)
            self.assertTrue("read_scope" not in entry)
            self.assertFalse(entry["writable"])

        root_view = engine.filter_catalog(["root"], catalog)
        self.assertEqual(len(root_view), 4)
        self.assertTrue(all(it["writable"] for it in root_view))

        preview = engine.filterCatalog(
            ["root"],
            [
                {"id": "a", "path": "deck/slide1.pdf", "roles": ["root"]},
                {"id": "b", "path": "other/secret.pdf", "roles": ["root"]},
            ],
            preview_prefix="deck",
        )
        self.assertEqual([it["id"] for it in preview], ["a"])
        self.assertFalse(preview[0]["writable"])

    def test_fromDict_and_toDict(self) -> None:
        """Preserve roles, user bindings, and flags across dict serialization."""
        engine = web.RolePolicyEngine(
            user_roles={"wade@hq.example.com": ["root"]},
            require_allowlist=True,
        )
        restored = web.RolePolicyEngine.fromDict(engine.toDict())
        self.assertTrue(restored.require_allowlist)
        self.assertTrue("root" in restored.resolveUserRoles("wade@hq.example.com"))
        self.assertEqual(
            web.RolePolicyEngine.from_dict(engine.to_dict()).toDict(),
            restored.toDict(),
        )


if __name__ == "__main__":
    unittest.main()
