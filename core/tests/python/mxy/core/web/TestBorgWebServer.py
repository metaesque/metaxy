"""Unit tests for mxy.core.web.BorgWebServer."""

import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any, Dict, List, Tuple

_PROJ_ROOT = Path(__file__).resolve().parents[5]
if str(_PROJ_ROOT / "lib" / "python") not in sys.path:
    sys.path.insert(0, str(_PROJ_ROOT / "lib" / "python"))

from mxy.core import web  # noqa: E402


class TestBorgWebServer(unittest.TestCase):
    """Verify web/ discovery, /healthz, /statusz, /artifactz, and /actionz."""

    SECRET = "fedcba9876543210fedcba9876543210"

    @classmethod
    def _createFormalProject(
        cls, ws_root: Path, name: str, with_web: bool = False
    ) -> Path:
        """Create a synthetic formal sibling project with optional web/."""
        proj = ws_root / name
        for sub in ("bin", "data", "docs", "lib", "tests"):
            (proj / sub).mkdir(parents=True, exist_ok=True)
        if with_web:
            (proj / "web").mkdir(parents=True, exist_ok=True)
        return proj

    @classmethod
    def _buildFixture(
        cls,
        ws_root: Path,
        with_web: bool = True,
        enable_bridge: bool = False,
        bridge_url: str = "http://127.0.0.1:8766",
    ) -> Tuple[
        Any,
        Any,
        List[List[str]],
        List[Tuple[str, Dict[str, Any]]],
    ]:
        """Build a BorgWebServer test fixture with RBAC, blobs, and actions."""
        proj = cls._createFormalProject(ws_root, "demo", with_web=with_web)
        cli_file = proj / "bin" / "run_sim.py"
        cli_file.write_text("#!/usr/bin/env python3\n", encoding="utf-8")
        fresh_file = proj / "data" / "snapshot.json"
        fresh_file.write_text("{}", encoding="utf-8")
        os.utime(fresh_file, (1_700_000_050, 1_700_000_050))
        if with_web:
            (proj / "web" / "index.html").write_text(
                "Portal Shell Ready\n", encoding="utf-8"
            )
            (proj / "web" / "app.js").write_text(
                "console.log(1);\n", encoding="utf-8"
            )

        blobs_root = ws_root / "_blobs"
        blobs = web.BlobStoreAdapter(blobs_root)
        blobs.putBytes("public/3d_v12.html", b"PUBLIC-3D-MODEL-BYTES")
        blobs.putBytes("advisor/cap_table.pdf", b"0123456789ABCDEF")
        blobs.putBytes("root/keys.json", b'{"secret":true}')
        blobs.putJson(
            "catalog/artifacts.json",
            {
                "artifacts": [
                    {
                        "id": "pub_3d",
                        "path": "public/3d_v12.html",
                        "roles": ["public"],
                    },
                    {
                        "id": "adv_cap",
                        "path": "advisor/cap_table.pdf",
                        "roles": ["advisor"],
                    },
                    {
                        "id": "root_sec",
                        "path": "root/keys.json",
                        "roles": ["root"],
                    },
                ]
            },
        )
        for blob_file in blobs_root.rglob("*"):
            if blob_file.is_file():
                os.utime(blob_file, (1_700_000_040, 1_700_000_040))

        policy = web.RolePolicyEngine(
            roles={
                "public": {"read_scopes": ("public:*",), "write_scopes": ()},
                "advisor": {
                    "read_scopes": ("advisor:*",),
                    "write_scopes": (),
                    "inherits": ("public",),
                },
                "ops": {
                    "read_scopes": ("advisor:*",),
                    "write_scopes": ("sim:run",),
                    "inherits": ("public",),
                },
                "root": {
                    "read_scopes": ("*",),
                    "write_scopes": ("*",),
                    "inherits": ("public", "advisor", "ops"),
                },
            },
            user_roles={
                "wade@hq.example.com": ["root"],
                "paul@advisor.ca": ["advisor"],
                "ops@hq.example.com": ["ops"],
            },
            require_allowlist=True,
        )
        auth = web.OidcAndMagicLinkAuth(
            secret_key=cls.SECRET,
            policy=policy,
            profile_id="demo-portal",
            clock_fn=lambda: 1_700_000_100.0,
        )

        seen_cli: List[List[str]] = []
        seen_bridge: List[Tuple[str, Dict[str, Any]]] = []

        def fake_cli(
            argv: List[str], _timeout: float
        ) -> Tuple[int, str, str]:
            seen_cli.append(list(argv))
            return 0, "sim ok", ""

        def fake_bridge(
            url: str, payload: Dict[str, Any], _timeout: float
        ) -> Tuple[int, Dict[str, Any]]:
            seen_bridge.append((url, dict(payload)))
            return 200, {"queued": True}

        server = web.BorgWebServer(
            project_name="demo",
            projects_root=ws_root,
            blob_store=blobs,
            auth=auth,
            version="12.4.0",
            build_timestamp="2026-12-05T11:00:00Z",
            actions=[
                {
                    "id": "run_sim",
                    "title": "Run Simulator",
                    "kind": "cli",
                    "bin_script": "run_sim.py",
                    "write_scope": "sim:run",
                    "write_roles": ["ops", "root"],
                    "params": [
                        {
                            "name": "scenario",
                            "type": "str",
                            "required": True,
                            "choices": ["base", "peak"],
                        },
                        {"name": "mw", "type": "int", "default": 10},
                        {"name": "dry_run", "type": "bool", "default": False},
                    ],
                },
                {
                    "id": "spawn_sprint",
                    "title": "Spawn GemX Sprint",
                    "kind": "gemx_bridge",
                    "bridge_path": "/api/sprint/start",
                    "write_scope": "root:bridge",
                    "write_roles": ["root"],
                    "params": [
                        {"name": "sprint_id", "type": "str", "required": True}
                    ],
                },
            ],
            gemx_bridge_url=bridge_url,
            enable_gemx_bridge=enable_bridge,
            cli_runner=fake_cli,
            bridge_caller=fake_bridge,
            clock_fn=lambda: 1_700_000_100.0,
        )
        return server, auth, seen_cli, seen_bridge

    def test_discoverWebProjects(self) -> None:
        """Discover sibling web/ projects and boot cleanly without web/."""
        self.assertTrue("BorgWebServer" in dir(web))
        with tempfile.TemporaryDirectory() as td:
            ws = Path(td).resolve()
            self._createFormalProject(ws, "alpha", with_web=True)
            self._createFormalProject(ws, "beta", with_web=False)
            self.assertEqual(
                web.BorgWebServer.discoverWebProjects(ws), ["alpha"]
            )
            self.assertEqual(
                web.BorgWebServer.discover_web_projects(ws), ["alpha"]
            )

            server, _auth, _cli, _br = self._buildFixture(ws, with_web=False)
            st, _hdrs, _chunks = server.dispatchRequest("GET", "/")
            self.assertEqual(st, 404)
            st_h, _hh, h_chunks = server.dispatch_request("GET", "/healthz")
            self.assertEqual(st_h, 200)
            self.assertTrue(json.loads(b"".join(h_chunks))["ok"])

    def test_buildHealthz_and_buildStatusz(self) -> None:
        """Report version, freshness, and root-only web_root in /statusz."""
        with tempfile.TemporaryDirectory() as td:
            ws = Path(td).resolve()
            server, auth, _cli, _br = self._buildFixture(ws, with_web=True)
            self.assertEqual(server.buildHealthz()["version"], "12.4.0")
            self.assertEqual(server.build_healthz()["project"], "demo")

            st_pub, _h, pub_b = server.dispatchRequest("GET", "/statusz")
            self.assertEqual(st_pub, 200)
            pub_doc = json.loads(b"".join(pub_b))
            self.assertEqual(pub_doc["version"], "12.4.0")
            self.assertEqual(
                pub_doc["build_timestamp"], "2026-12-05T11:00:00Z"
            )
            self.assertGreaterEqual(
                pub_doc["data_freshness"]["age_sec"], 49.0
            )
            self.assertTrue("web_root" not in pub_doc)

            root_tok = auth.issueSessionToken(
                {"sub": "wade@hq.example.com", "roles": ["root"]}
            )
            _st_r, _hr, root_b = server.dispatchRequest(
                "GET",
                "/statusz",
                headers={"Authorization": f"Bearer {root_tok}"},
            )
            root_doc = json.loads(b"".join(root_b))
            self.assertTrue("web_root" in root_doc)
            self.assertTrue(root_doc["has_web_dir"])

    def test_listArtifacts_and_streamArtifact(self) -> None:
        """Filter /artifactz per role and return uniform 404 on unauthorized."""
        with tempfile.TemporaryDirectory() as td:
            ws = Path(td).resolve()
            server, auth, _cli, _br = self._buildFixture(ws)

            _s, _h, anon_b = server.dispatchRequest("GET", "/artifactz")
            anon_cat = json.loads(b"".join(anon_b))
            self.assertEqual(
                [a["id"] for a in anon_cat["artifacts"]], ["pub_3d"]
            )
            self.assertEqual(anon_cat["count"], 1)

            st_sec, _hs, _bs = server.dispatchRequest(
                "GET", "/artifactz/root/keys.json"
            )
            st_mis, _hm, _bm = server.dispatchRequest(
                "GET", "/artifactz/does/not/exist.pdf"
            )
            self.assertEqual(st_sec, 404)
            self.assertEqual(st_mis, 404)

            prev = auth.issuePreviewToken(
                roles=("advisor",), artifact_prefix="advisor"
            )
            st_adv, _ha, adv_b = server.dispatchRequest(
                "GET", f"/artifactz/advisor/cap_table.pdf?preview_token={prev}"
            )
            self.assertEqual(st_adv, 200)
            self.assertEqual(b"".join(adv_b), b"0123456789ABCDEF")
            st_pub_blocked, _, _ = server.dispatchRequest(
                "GET", f"/artifactz/public/3d_v12.html?preview_token={prev}"
            )
            self.assertEqual(st_pub_blocked, 404)

    def test_streamArtifact_range_206_and_416(self) -> None:
        """Serve HTTP 206 partial slices and 416 on unsatisfiable Ranges."""
        with tempfile.TemporaryDirectory() as td:
            ws = Path(td).resolve()
            server, auth, _cli, _br = self._buildFixture(ws)
            adv_tok = auth.issueSessionToken(
                {"sub": "paul@advisor.ca", "roles": ["advisor"]}
            )
            auth_hdr = {
                "Authorization": f"Bearer {adv_tok}",
                "Range": "bytes=4-9",
            }
            st, hdrs, chunks = server.dispatchRequest(
                "GET", "/artifactz/advisor/cap_table.pdf", headers=auth_hdr
            )
            self.assertEqual(st, 206)
            self.assertEqual(hdrs["Content-Range"], "bytes 4-9/16")
            self.assertEqual(b"".join(chunks), b"456789")

            bad_hdr = {
                "Authorization": f"Bearer {adv_tok}",
                "Range": "bytes=50-60",
            }
            st_416, hdrs_416, _ = server.dispatchRequest(
                "GET", "/artifactz/advisor/cap_table.pdf", headers=bad_hdr
            )
            self.assertEqual(st_416, 416)
            self.assertEqual(hdrs_416["Content-Range"], "bytes */16")

    def test_listActions_and_executeAction_cli(self) -> None:
        """Gate /actionz by write_scopes, validate params, and run CLI."""
        with tempfile.TemporaryDirectory() as td:
            ws = Path(td).resolve()
            server, auth, seen_cli, _br = self._buildFixture(ws)
            with self.assertRaises(ValueError):
                server.registerAction({"id": "../bad", "bin_script": "x.py"})

            adv_tok = auth.issueSessionToken(
                {"sub": "paul@advisor.ca", "roles": ["advisor"]}
            )
            _s, _h, adv_act_b = server.dispatchRequest(
                "GET",
                "/actionz",
                headers={"Authorization": f"Bearer {adv_tok}"},
            )
            self.assertEqual(json.loads(b"".join(adv_act_b))["actions"], [])
            st_forbid, _, _ = server.dispatchRequest(
                "POST",
                "/actionz/run_sim",
                headers={"Authorization": f"Bearer {adv_tok}"},
                body=b'{"scenario":"base"}',
            )
            self.assertEqual(st_forbid, 403)

            prev_root = auth.issuePreviewToken(roles=("root",))
            st_prev, _, _ = server.dispatchRequest(
                "POST",
                "/actionz/run_sim",
                headers={"Authorization": f"Bearer {prev_root}"},
                body=b'{"scenario":"base"}',
            )
            self.assertEqual(st_prev, 403)

            ops_tok = auth.issueSessionToken(
                {"sub": "ops@hq.example.com", "roles": ["ops"]}
            )
            st_bad, _, _ = server.dispatchRequest(
                "POST",
                "/actionz/run_sim",
                headers={"Authorization": f"Bearer {ops_tok}"},
                body=b'{"scenario":"invalid_choice"}',
            )
            self.assertEqual(st_bad, 400)

            st_ok, _, ok_b = server.dispatchRequest(
                "POST",
                "/actionz/run_sim",
                headers={"Authorization": f"Bearer {ops_tok}"},
                body=b'{"scenario":"peak","mw":25,"dry_run":true}',
            )
            self.assertEqual(st_ok, 200)
            self.assertTrue(json.loads(b"".join(ok_b))["ok"])
            self.assertEqual(
                seen_cli[0][-3:],
                ["--scenario=peak", "--mw=25", "--dry-run"],
            )

    def test_executeAction_gemxBridge_root(self) -> None:
        """Allow loopback gemx-bridge actions strictly when enabled & root."""
        with tempfile.TemporaryDirectory() as td:
            ws = Path(td).resolve()
            off_srv, auth, _c, _b = self._buildFixture(
                ws, enable_bridge=False
            )
            root_tok = auth.issueSessionToken(
                {"sub": "wade@hq.example.com", "roles": ["root"]}
            )
            st_off, _, _ = off_srv.dispatchRequest(
                "POST",
                "/actionz/spawn_sprint",
                headers={"Authorization": f"Bearer {root_tok}"},
                body=b'{"sprint_id":"WEB-CORE"}',
            )
            self.assertEqual(st_off, 403)

            on_srv, _a2, _c2, seen_bridge = self._buildFixture(
                ws, enable_bridge=True
            )
            st_on, _, on_b = on_srv.dispatchRequest(
                "POST",
                "/actionz/spawn_sprint",
                headers={"Authorization": f"Bearer {root_tok}"},
                body=b'{"sprint_id":"WEB-CORE"}',
            )
            self.assertEqual(st_on, 200)
            self.assertTrue(
                json.loads(b"".join(on_b))["bridge_response"]["queued"]
            )
            self.assertEqual(
                seen_bridge[0][0], "http://127.0.0.1:8766/api/sprint/start"
            )

            remote_srv, _a3, _c3, _b3 = self._buildFixture(
                ws,
                enable_bridge=True,
                bridge_url="https://remote.example.com:8766",
            )
            st_rem, _, _ = remote_srv.dispatchRequest(
                "POST",
                "/actionz/spawn_sprint",
                headers={"Authorization": f"Bearer {root_tok}"},
                body=b'{"sprint_id":"WEB-CORE"}',
            )
            self.assertEqual(st_rem, 403)

    def test_resolveStaticAsset_and_dispatchRequest(self) -> None:
        """Serve static assets, CORS OPTIONS, SPA fallback, & block escapes."""
        with tempfile.TemporaryDirectory() as td:
            ws = Path(td).resolve()
            server, _auth, _cli, _br = self._buildFixture(ws, with_web=True)
            st_opt, hdr_opt, _ = server.dispatchRequest("OPTIONS", "/statusz")
            self.assertEqual(st_opt, 204)
            self.assertTrue("POST" in hdr_opt["Access-Control-Allow-Methods"])

            st_js, hdr_js, js_b = server.dispatchRequest("GET", "/app.js")
            self.assertEqual(st_js, 200)
            self.assertTrue("javascript" in hdr_js["Content-Type"])
            self.assertEqual(b"".join(js_b), b"console.log(1);\n")

            st_head, _hh, head_b = server.dispatchRequest("HEAD", "/app.js")
            self.assertEqual(st_head, 200)
            self.assertEqual(b"".join(head_b), b"")

            st_spa, _hs, spa_b = server.dispatchRequest(
                "GET", "/portal/overview"
            )
            self.assertEqual(st_spa, 200)
            self.assertEqual(b"".join(spa_b), b"Portal Shell Ready\n")
            self.assertIsNone(server.resolveStaticAsset("/../../etc/passwd"))
            self.assertIsNone(server.resolve_static_asset("/../../etc/passwd"))
            st_esc, _he, _eb = server.dispatchRequest(
                "GET", "/%2e%2e/%2e%2e/etc/passwd"
            )
            self.assertEqual(st_esc, 404)

    def test_createHttpServer_no_socket_bind(self) -> None:
        """Construct ThreadingHTTPServer cleanly with bind_and_activate=False."""
        with tempfile.TemporaryDirectory() as td:
            ws = Path(td).resolve()
            server, _auth, _cli, _br = self._buildFixture(ws)
            httpd = server.createHttpServer(
                "127.0.0.1", 8080, bind_and_activate=False
            )
            self.assertEqual(httpd.server_address, ("127.0.0.1", 8080))
            self.assertTrue(
                hasattr(httpd.RequestHandlerClass, "_handleAny")
            )
            legacy_httpd = server.create_http_server(
                "127.0.0.1", 8081, bind_and_activate=False
            )
            self.assertEqual(legacy_httpd.server_address, ("127.0.0.1", 8081))


if __name__ == "__main__":
    unittest.main()
