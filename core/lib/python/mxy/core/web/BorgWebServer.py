"""Reusable multi-project Borg HTTP server with RBAC artifacts and declarative actions."""

import json
import mimetypes
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import (
    Any,
    Callable,
    Dict,
    Iterator,
    List,
    Mapping,
    Optional,
    Sequence,
    Tuple,
)

from mxy.core import workspace  # BaseWorkspacePaths
from .BlobStoreAdapter import BlobStoreAdapter
from .OidcAndMagicLinkAuth import OidcAndMagicLinkAuth
from .RolePolicyEngine import RolePolicyEngine


class BorgWebServer:
    """Serves optional web assets plus /healthz, /statusz, /artifactz, & /actionz."""

    LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost", "::1"})
    RESERVED_PREFIXES = (
        "/healthz",
        "/statusz",
        "/artifactz",
        "/actionz",
        "/api/",
    )
    SUPPORTED_PARAM_TYPES = frozenset({"str", "int", "float", "bool"})
    STATIC_CHUNK_BYTES = 65536

    def __init__(
        self,
        project_name: str = "common",
        projects_root: Optional[str | Path] = None,
        web_root: Optional[str | Path] = None,
        blob_store: Optional[BlobStoreAdapter] = None,
        auth: Optional[OidcAndMagicLinkAuth] = None,
        policy: Optional[RolePolicyEngine] = None,
        version: str = "1.0.0",
        build_timestamp: str = "",
        catalog_key: str = "catalog/artifacts.json",
        catalog_items: Optional[Sequence[Mapping[str, Any]]] = None,
        actions: Optional[Sequence[Mapping[str, Any]]] = None,
        freshness_paths: Optional[Sequence[str | Path]] = None,
        gemx_bridge_url: str = "http://127.0.0.1:8766",
        enable_gemx_bridge: bool = False,
        cli_runner: Optional[
            Callable[[List[str], float], Tuple[int, str, str]]
        ] = None,
        bridge_caller: Optional[
            Callable[[str, Dict[str, Any], float], Tuple[int, Dict[str, Any]]]
        ] = None,
        clock_fn: Callable[[], float] = time.time,
        cors_origin: str = "*",
    ) -> None:
        """Bind project roots, RBAC auth, BlobStoreAdapter, and action seams."""
        self.paths = workspace.BaseWorkspacePaths(
            projects_root=(
                str(projects_root) if projects_root is not None else None
            ),
            project_name=project_name,
        )
        self.project_name: str = self.paths.project_name
        self.web_root: Path = (
            Path(web_root).expanduser().resolve()
            if web_root is not None
            else (self.paths.project_root / "web").resolve()
        )
        self.blob_store: Optional[BlobStoreAdapter] = blob_store
        self.auth: Optional[OidcAndMagicLinkAuth] = auth
        self.policy: RolePolicyEngine = policy or (
            auth.policy if auth else RolePolicyEngine()
        )
        self.version: str = str(version or "1.0.0").strip()
        self.build_timestamp: str = str(build_timestamp or "").strip()
        self.catalog_key: str = str(
            catalog_key or "catalog/artifacts.json"
        ).strip()
        self._catalog_items: Optional[List[Dict[str, Any]]] = (
            [dict(it) for it in catalog_items]
            if catalog_items is not None
            else None
        )
        self._freshness_paths: Tuple[Path, ...] = tuple(
            Path(p).expanduser().resolve() for p in (freshness_paths or ())
        )
        self.gemx_bridge_url: str = str(
            gemx_bridge_url or "http://127.0.0.1:8766"
        ).rstrip("/")
        self.enable_gemx_bridge: bool = bool(enable_gemx_bridge)
        self._cli_runner = cli_runner or self._defaultCliRunner
        self._bridge_caller = bridge_caller or self._defaultBridgeCaller
        self._clock_fn = clock_fn
        self.cors_origin: str = str(cors_origin or "*")
        self._actions: Dict[str, Dict[str, Any]] = {}
        for act in actions or ():
            self.registerAction(act)

    @classmethod
    def discoverWebProjects(cls, projects_root: str | Path) -> List[str]:
        """Return sorted formal sibling project names that contain web/."""
        root = Path(projects_root).expanduser().resolve()
        return [
            proj
            for proj in workspace.BaseWorkspacePaths.discoverFormalProjects(
                root
            )
            if (root / proj / "web").is_dir()
        ]

    def registerAction(self, spec: Mapping[str, Any]) -> Dict[str, Any]:
        """Validate and register a declarative CLI or gemx-bridge action."""
        action_id = str(spec.get("id") or "").strip()
        if not action_id or "/" in action_id or ".." in action_id:
            raise ValueError(f"Invalid action id: {action_id!r}")
        kind = str(spec.get("kind") or "cli").strip().lower()
        if kind not in ("cli", "gemx_bridge"):
            raise ValueError(
                f"Unsupported action kind {kind!r}; expected cli or gemx_bridge."
            )

        normalized_params: List[Dict[str, Any]] = []
        for raw_p in spec.get("params") or ():
            p_name = str(raw_p.get("name") or "").strip()
            p_type = str(raw_p.get("type") or "str").strip().lower()
            if not p_name or p_type not in self.SUPPORTED_PARAM_TYPES:
                raise ValueError(
                    f"Invalid parameter spec on {action_id!r}: {raw_p!r}"
                )
            default_flag = f"--{p_name.replace('_', '-')}"
            normalized_params.append(
                {
                    "name": p_name,
                    "flag": str(raw_p.get("flag") or default_flag).strip(),
                    "type": p_type,
                    "required": bool(raw_p.get("required", False)),
                    "default": raw_p.get("default"),
                    "choices": (
                        list(raw_p["choices"]) if "choices" in raw_p else None
                    ),
                    "description": str(raw_p.get("description") or "").strip(),
                }
            )

        entry: Dict[str, Any] = {
            "id": action_id,
            "title": str(spec.get("title") or action_id).strip(),
            "description": str(spec.get("description") or "").strip(),
            "kind": kind,
            "bin_script": str(spec.get("bin_script") or "").strip(),
            "bridge_path": str(
                spec.get("bridge_path") or "/api/action"
            ).strip(),
            "write_scope": str(spec.get("write_scope") or "").strip().lower(),
            "write_roles": tuple(spec.get("write_roles") or ("root",)),
            "params": normalized_params,
            "timeout_sec": max(1.0, float(spec.get("timeout_sec") or 30.0)),
        }
        if kind == "cli" and not entry["bin_script"]:
            raise ValueError(
                f"CLI action {action_id!r} requires non-empty bin_script."
            )
        self._actions[action_id] = entry
        return dict(entry)

    def _resolvePrincipal(
        self,
        headers: Optional[Mapping[str, str]],
        query_params: Optional[Mapping[str, Any]],
    ) -> Dict[str, Any]:
        """Authenticate request headers/query or fall back to public guest."""
        if self.auth is not None:
            return self.auth.authenticateRequest(
                headers=headers, query_params=query_params
            )
        read_s, _write_s = self.policy.effectiveScopes(("public",))
        return {
            "authenticated": False,
            "sub": "anonymous",
            "display_name": "Anonymous",
            "roles": ["public"],
            "read_scopes": sorted(read_s),
            "write_scopes": [],
            "auth_method": "anonymous",
            "preview_prefix": "",
        }

    def _computeDataFreshness(self, now_ts: float) -> Dict[str, Any]:
        """Compute latest mtime and age across project data and local blobs."""
        candidates: List[Path] = list(self._freshness_paths)
        if not candidates:
            data_dir = self.paths.engineDataDir()
            if data_dir.is_dir():
                candidates.extend(
                    p for p in data_dir.rglob("*") if p.is_file()
                )
            if self.blob_store is not None and not self.blob_store.is_gcs:
                local_root = self.blob_store.local_root
                if local_root is not None and local_root.is_dir():
                    candidates.extend(
                        p for p in local_root.rglob("*") if p.is_file()
                    )

        latest_mtime: Optional[float] = None
        observed = 0
        for item in candidates:
            if item.is_file():
                observed += 1
                mt = float(item.stat().st_mtime)
                if latest_mtime is None or mt > latest_mtime:
                    latest_mtime = mt

        if latest_mtime is None:
            return {"source_count": 0, "latest_mtime": None, "age_sec": None}
        return {
            "source_count": observed,
            "latest_mtime": round(latest_mtime, 3),
            "age_sec": round(max(0.0, now_ts - latest_mtime), 3),
        }

    def buildHealthz(self) -> Dict[str, Any]:
        """Build lightweight unauthenticated /healthz liveness payload."""
        return {
            "ok": True,
            "project": self.project_name,
            "version": self.version,
        }

    def buildStatusz(self, principal: Mapping[str, Any]) -> Dict[str, Any]:
        """Build role-aware /statusz metadata with version and freshness."""
        now_ts = float(self._clock_fn())
        roles = set(principal.get("roles") or ())
        is_root = (
            "root" in roles and principal.get("auth_method") != "preview_token"
        )
        status: Dict[str, Any] = {
            "ok": True,
            "project": self.project_name,
            "version": self.version,
            "build_timestamp": self.build_timestamp,
            "has_web_dir": self.web_root.is_dir(),
            "data_freshness": self._computeDataFreshness(now_ts),
            "principal": {
                "authenticated": bool(principal.get("authenticated")),
                "sub": str(principal.get("sub") or "anonymous"),
                "roles": list(principal.get("roles") or ()),
                "auth_method": str(
                    principal.get("auth_method") or "anonymous"
                ),
            },
        }
        if is_root:
            status["web_root"] = str(self.web_root)
            status["gemx_bridge_enabled"] = self.enable_gemx_bridge
        return status

    def _loadRawCatalog(self) -> List[Dict[str, Any]]:
        """Load raw catalog items from memory override or BlobStoreAdapter."""
        if self._catalog_items is not None:
            return [dict(it) for it in self._catalog_items]
        if self.blob_store is None:
            return []
        loaded = self.blob_store.getJson(self.catalog_key)
        if isinstance(loaded, list):
            return [dict(it) for it in loaded if isinstance(it, dict)]
        if isinstance(loaded, dict):
            rows = loaded.get("artifacts", loaded.get("items", []))
            if isinstance(rows, list):
                return [dict(it) for it in rows if isinstance(it, dict)]
        return []

    def listArtifacts(self, principal: Mapping[str, Any]) -> Dict[str, Any]:
        """Return role-filtered /artifactz catalog with zero leakage."""
        roles = principal.get("roles") or ("public",)
        preview_pfx = str(principal.get("preview_prefix") or "")
        filtered = self.policy.filterCatalog(
            roles=roles,
            items=self._loadRawCatalog(),
            strip_policy_fields=True,
            preview_prefix=preview_pfx,
        )
        if principal.get("auth_method") == "preview_token":
            for entry in filtered:
                entry["writable"] = False
        return {"artifacts": filtered, "count": len(filtered)}

    def streamArtifact(
        self,
        principal: Mapping[str, Any],
        rel_path: str,
        range_header: Optional[str] = None,
    ) -> Tuple[int, Dict[str, str], Iterator[bytes]]:
        """Authorize rel_path and stream bytes with uniform 404 masking."""
        clean_rel = str(rel_path or "").strip().lstrip("/")
        if not clean_rel or self.blob_store is None:
            return self._jsonResponse(404, {"error": "Artifact not found."})

        visible = self.listArtifacts(principal)["artifacts"]
        matched: Optional[Dict[str, Any]] = None
        for item in visible:
            candidates = (
                str(item.get("path") or "").lstrip("/"),
                str(item.get("key") or "").lstrip("/"),
                str(item.get("id") or "").lstrip("/"),
            )
            if clean_rel in candidates:
                matched = item
                break
        if matched is None:
            return self._jsonResponse(404, {"error": "Artifact not found."})

        blob_key = str(
            matched.get("blob_key")
            or matched.get("key")
            or matched.get("path")
            or ""
        )
        head = self.blob_store.headBlob(blob_key)
        if head is None:
            return self._jsonResponse(404, {"error": "Artifact not found."})

        total_size = int(head["size"])
        content_type = str(
            matched.get("content_type") or head["content_type"]
        )
        base_hdrs = {
            "Content-Type": content_type,
            "Accept-Ranges": "bytes",
            "Access-Control-Allow-Origin": self.cors_origin,
        }
        if range_header:
            try:
                bounds = BlobStoreAdapter.parseByteRange(
                    range_header, total_size
                )
            except ValueError:
                base_hdrs["Content-Range"] = f"bytes */{total_size}"
                return 416, base_hdrs, iter((b"",))
            if bounds is not None:
                start, end = bounds
                stream = self.blob_store.streamBytes(
                    blob_key, byte_range=(start, end)
                )
                if stream is None:
                    return self._jsonResponse(
                        404, {"error": "Artifact not found."}
                    )
                base_hdrs["Content-Range"] = f"bytes {start}-{end}/{total_size}"
                base_hdrs["Content-Length"] = str(end - start + 1)
                return 206, base_hdrs, stream

        stream = self.blob_store.streamBytes(blob_key)
        if stream is None:
            return self._jsonResponse(404, {"error": "Artifact not found."})
        base_hdrs["Content-Length"] = str(total_size)
        return 200, base_hdrs, stream

    def _isActionPermitted(
        self,
        principal: Mapping[str, Any],
        action: Mapping[str, Any],
    ) -> bool:
        """Return True when principal holds write grants required by action."""
        if (
            not principal.get("authenticated")
            or principal.get("auth_method") == "preview_token"
        ):
            return False
        roles = set(principal.get("roles") or ())
        write_scopes = list(principal.get("write_scopes") or ())
        if not write_scopes and "root" not in roles:
            return False
        if action.get("kind") == "gemx_bridge":
            if not self.enable_gemx_bridge or "root" not in roles:
                return False
        if not self.policy.canAccessItem(roles, action, write=True):
            return False
        req_scope = str(action.get("write_scope") or "").strip().lower()
        if req_scope and not RolePolicyEngine.scopeMatches(
            write_scopes, req_scope
        ):
            return False
        return True

    def listActions(self, principal: Mapping[str, Any]) -> Dict[str, Any]:
        """Return declarative /actionz descriptors permitted for principal."""
        allowed: List[Dict[str, Any]] = []
        for action_id in sorted(self._actions):
            act = self._actions[action_id]
            if not self._isActionPermitted(principal, act):
                continue
            allowed.append(
                {
                    "id": act["id"],
                    "title": act["title"],
                    "description": act["description"],
                    "kind": act["kind"],
                    "params": [dict(p) for p in act["params"]],
                }
            )
        return {"actions": allowed, "count": len(allowed)}

    @classmethod
    def _coerceActionParams(
        cls,
        action: Mapping[str, Any],
        raw_params: Mapping[str, Any],
    ) -> Dict[str, Any]:
        """Validate and cast raw action parameters against declared types."""
        spec_by_name = {p["name"]: p for p in action.get("params") or ()}
        unknown = sorted(set(raw_params.keys()) - set(spec_by_name.keys()))
        if unknown:
            raise ValueError(
                f"Unknown action parameter(s): {', '.join(unknown)}"
            )

        coerced: Dict[str, Any] = {}
        for name, p_spec in spec_by_name.items():
            val = raw_params.get(name, p_spec.get("default"))
            if val is None or val == "":
                if p_spec["required"]:
                    raise ValueError(f"Missing required parameter: {name}")
                continue
            p_type = p_spec["type"]
            if p_type == "bool":
                if isinstance(val, bool):
                    cast_val: Any = val
                elif str(val).lower() in ("true", "1", "yes"):
                    cast_val = True
                elif str(val).lower() in ("false", "0", "no"):
                    cast_val = False
                else:
                    raise ValueError(f"Invalid boolean for {name}: {val!r}")
            elif p_type == "int":
                if isinstance(val, bool):
                    raise ValueError(f"Invalid integer for {name}: {val!r}")
                cast_val = int(val)
            elif p_type == "float":
                if isinstance(val, bool):
                    raise ValueError(f"Invalid float for {name}: {val!r}")
                cast_val = float(val)
            else:
                cast_val = str(val)
                if "\x00" in cast_val:
                    raise ValueError(
                        f"Null byte forbidden in parameter {name}."
                    )

            choices = p_spec.get("choices")
            if choices is not None and cast_val not in choices:
                raise ValueError(
                    f"Parameter {name} must be one of {choices!r}."
                )
            coerced[name] = cast_val
        return coerced

    @staticmethod
    def _defaultCliRunner(
        argv: List[str], timeout_sec: float
    ) -> Tuple[int, str, str]:
        """Execute a zero-CWD CLI action inside the system temp directory."""
        proc = subprocess.run(
            argv,
            cwd=tempfile.gettempdir(),
            capture_output=True,
            text=True,
            timeout=timeout_sec,
            check=False,
        )
        return int(proc.returncode), proc.stdout or "", proc.stderr or ""

    @classmethod
    def _defaultBridgeCaller(
        cls,
        url: str,
        payload: Dict[str, Any],
        timeout_sec: float,
    ) -> Tuple[int, Dict[str, Any]]:
        """POST an authenticated root action payload to loopback gemx-bridge."""
        parsed = urllib.parse.urlsplit(url)
        if (parsed.hostname or "").lower() not in cls.LOOPBACK_HOSTS:
            raise PermissionError(
                "gemx-bridge URL must target loopback (127.0.0.1 or localhost)."
            )
        raw_body = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=raw_body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            with opener.open(req, timeout=timeout_sec) as resp:
                status = int(getattr(resp, "status", 200) or 200)
                text = resp.read().decode("utf-8", errors="replace")
                return status, json.loads(text) if text.strip() else {}
        except urllib.error.HTTPError as exc:
            err_text = (
                exc.read().decode("utf-8", errors="replace") if exc.fp else ""
            )
            try:
                parsed_err = (
                    json.loads(err_text)
                    if err_text.strip()
                    else {"error": err_text}
                )
            except Exception:
                parsed_err = {"error": err_text[:240]}
            return int(exc.code), parsed_err

    @staticmethod
    def _buildCliArgv(
        script_path: Path,
        action: Mapping[str, Any],
        coerced: Mapping[str, Any],
    ) -> List[str]:
        """Assemble positional zero-eval CLI argv from coerced parameters."""
        argv: List[str] = (
            [sys.executable, str(script_path)]
            if script_path.suffix == ".py"
            else [str(script_path)]
        )
        for p_spec in action["params"]:
            name = p_spec["name"]
            if name not in coerced:
                continue
            val = coerced[name]
            flag = p_spec["flag"]
            if p_spec["type"] == "bool":
                if val:
                    argv.append(flag)
            elif flag.startswith("--"):
                argv.append(f"{flag}={val}")
            else:
                argv.extend([flag, str(val)])
        return argv

    def executeAction(
        self,
        principal: Mapping[str, Any],
        action_id: str,
        payload: Optional[Mapping[str, Any]] = None,
    ) -> Tuple[int, Dict[str, Any]]:
        """Authorize and execute a registered CLI or loopback bridge action."""
        if not principal.get("authenticated"):
            return 401, {"ok": False, "error": "Authentication required."}
        action = self._actions.get(str(action_id or "").strip())
        if action is None or not self._isActionPermitted(principal, action):
            return 403, {"ok": False, "error": "Action not permitted."}

        raw_params = (payload or {}).get("params", payload or {})
        if not isinstance(raw_params, Mapping):
            return 400, {"ok": False, "error": "Action params must be a map."}
        try:
            coerced = self._coerceActionParams(action, raw_params)
        except (ValueError, TypeError) as exc:
            return 400, {"ok": False, "error": str(exc)}

        if action["kind"] == "gemx_bridge":
            parsed_bridge = urllib.parse.urlsplit(self.gemx_bridge_url)
            host = (parsed_bridge.hostname or "").lower()
            if host not in self.LOOPBACK_HOSTS:
                return 403, {
                    "ok": False,
                    "error": "Non-loopback gemx-bridge host rejected.",
                }
            rel_bridge = "/" + action["bridge_path"].lstrip("/")
            target_url = f"{self.gemx_bridge_url}{rel_bridge}"
            bridge_body = {
                "action_id": action["id"],
                "project": self.project_name,
                "actor": principal.get("sub"),
                "params": coerced,
            }
            status, bridge_resp = self._bridge_caller(
                target_url, bridge_body, float(action["timeout_sec"])
            )
            return status, {
                "ok": 200 <= status < 300,
                "action_id": action["id"],
                "kind": "gemx_bridge",
                "bridge_response": bridge_resp,
            }

        bin_dir = self.paths.project_root / "bin"
        script_path = workspace.BaseWorkspacePaths.resolveContainedPath(
            bin_dir, action["bin_script"]
        )
        if script_path is None or not script_path.is_file():
            return 500, {
                "ok": False,
                "error": "Configured project CLI entrypoint is missing.",
            }

        argv = self._buildCliArgv(script_path, action, coerced)
        rc, out_txt, err_txt = self._cli_runner(
            argv, float(action["timeout_sec"])
        )
        return (200 if rc == 0 else 500), {
            "ok": rc == 0,
            "action_id": action["id"],
            "kind": "cli",
            "exit_code": rc,
            "stdout": out_txt,
            "stderr": err_txt,
        }

    def resolveStaticAsset(self, url_path: str) -> Optional[Tuple[Path, str]]:
        """Resolve a contained static asset or SPA index.html under web/."""
        if not self.web_root.is_dir():
            return None
        clean_path = urllib.parse.unquote(
            str(url_path or "/").split("?", 1)[0]
        )
        if (
            "\\" in clean_path
            or "\x00" in clean_path
            or ".." in clean_path.split("/")
        ):
            return None
        if any(
            clean_path == p.rstrip("/") or clean_path.startswith(p)
            for p in self.RESERVED_PREFIXES
        ):
            return None
        rel = "index.html" if clean_path in ("", "/") else clean_path.lstrip("/")
        candidate = workspace.BaseWorkspacePaths.resolveContainedPath(
            self.web_root, rel
        )
        if candidate is None:
            return None
        if candidate.is_file():
            mime = (
                mimetypes.guess_type(candidate.name)[0]
                or "application/octet-stream"
            )
            return candidate, mime
        if "." not in Path(rel).name:
            spa_index = self.web_root / "index.html"
            if spa_index.is_file():
                return spa_index, "text/html; charset=utf-8"
        return None

    @classmethod
    def _iterStaticFileChunks(
        cls, asset_path: Path, total_size: int
    ) -> Iterator[bytes]:
        """Stream bounded chunks from a resolved static web file."""
        with asset_path.open("rb") as fh:
            left = total_size
            while left > 0:
                piece = fh.read(min(cls.STATIC_CHUNK_BYTES, left))
                if not piece:
                    break
                left -= len(piece)
                yield piece

    def _jsonResponse(
        self,
        status: int,
        payload: Any,
    ) -> Tuple[int, Dict[str, str], Iterator[bytes]]:
        """Encode payload as UTF-8 JSON with standard CORS response headers."""
        encoded = (json.dumps(payload, ensure_ascii=False) + "\n").encode(
            "utf-8"
        )
        headers = {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Length": str(len(encoded)),
            "Access-Control-Allow-Origin": self.cors_origin,
        }
        return status, headers, iter((encoded,))

    def dispatchRequest(
        self,
        method: str,
        raw_target: str,
        headers: Optional[Mapping[str, str]] = None,
        body: bytes = b"",
    ) -> Tuple[int, Dict[str, str], Iterator[bytes]]:
        """Dispatch HTTP method and path across Borg endpoints and web_root."""
        verb = str(method or "GET").upper()
        parsed = urllib.parse.urlsplit(str(raw_target or "/"))
        path = parsed.path or "/"
        query_map = urllib.parse.parse_qs(
            parsed.query, keep_blank_values=False
        )
        norm_hdrs = {str(k).lower(): str(v) for k, v in (headers or {}).items()}

        if verb == "OPTIONS":
            return (
                204,
                {
                    "Access-Control-Allow-Origin": self.cors_origin,
                    "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
                    "Access-Control-Allow-Headers": (
                        "Authorization, Content-Type, Range"
                    ),
                    "Content-Length": "0",
                },
                iter((b"",)),
            )

        if path == "/healthz" and verb in ("GET", "HEAD"):
            return self._jsonResponse(200, self.buildHealthz())

        try:
            principal = self._resolvePrincipal(norm_hdrs, query_map)
        except PermissionError as exc:
            return self._jsonResponse(401, {"error": str(exc)})

        if path == "/statusz" and verb in ("GET", "HEAD"):
            return self._jsonResponse(200, self.buildStatusz(principal))
        if path == "/artifactz" and verb in ("GET", "HEAD"):
            return self._jsonResponse(200, self.listArtifacts(principal))
        if path.startswith("/artifactz/") and verb in ("GET", "HEAD"):
            rel_art = urllib.parse.unquote(path[len("/artifactz/") :])
            st, r_hdrs, stream = self.streamArtifact(
                principal, rel_art, range_header=norm_hdrs.get("range")
            )
            return st, r_hdrs, (iter((b"",)) if verb == "HEAD" else stream)
        if path == "/actionz" and verb == "GET":
            return self._jsonResponse(200, self.listActions(principal))
        if path.startswith("/actionz/") and verb == "POST":
            act_id = urllib.parse.unquote(path[len("/actionz/") :]).strip("/")
            try:
                parsed_body = (
                    json.loads(body.decode("utf-8")) if body.strip() else {}
                )
            except Exception:
                return self._jsonResponse(
                    400, {"ok": False, "error": "Malformed JSON body."}
                )
            st, result = self.executeAction(principal, act_id, parsed_body)
            return self._jsonResponse(st, result)

        if verb in ("GET", "HEAD"):
            static_hit = self.resolveStaticAsset(raw_target)
            if static_hit is not None:
                asset_path, mime = static_hit
                size = asset_path.stat().st_size
                s_hdrs = {
                    "Content-Type": mime,
                    "Content-Length": str(size),
                    "Access-Control-Allow-Origin": self.cors_origin,
                }
                if verb == "HEAD":
                    return 200, s_hdrs, iter((b"",))
                return (
                    200,
                    s_hdrs,
                    self._iterStaticFileChunks(asset_path, size),
                )

        return self._jsonResponse(404, {"error": "Not found."})

    def createHttpServer(
        self,
        host: str = "127.0.0.1",
        port: int = 8080,
        bind_and_activate: bool = True,
    ) -> ThreadingHTTPServer:
        """Create a ThreadingHTTPServer bound to this BorgWebServer instance."""
        borg = self

        class _BorgRequestHandler(BaseHTTPRequestHandler):
            """Thin HTTP adapter forwarding requests into BorgWebServer."""

            def _handleAny(self) -> None:
                """Forward current HTTP request and stream response chunks."""
                length = int(self.headers.get("Content-Length") or 0)
                raw_body = self.rfile.read(length) if length > 0 else b""
                status, resp_hdrs, chunks = borg.dispatchRequest(
                    self.command,
                    self.path,
                    dict(self.headers.items()),
                    raw_body,
                )
                self.send_response(status)
                for h_key, h_val in resp_hdrs.items():
                    self.send_header(h_key, h_val)
                self.end_headers()
                for chunk in chunks:
                    if chunk:
                        self.wfile.write(chunk)

            def do_GET(self) -> None:
                """Handle HTTP GET requests."""
                self._handleAny()

            def do_HEAD(self) -> None:
                """Handle HTTP HEAD requests."""
                self._handleAny()

            def do_POST(self) -> None:
                """Handle HTTP POST requests."""
                self._handleAny()

            def do_OPTIONS(self) -> None:
                """Handle CORS HTTP OPTIONS preflight requests."""
                self._handleAny()

            def log_message(self, _format: str, *_args: Any) -> None:
                """Suppress default stderr HTTP request logging."""
                return

        return ThreadingHTTPServer(
            (host, int(port)),
            _BorgRequestHandler,
            bind_and_activate=bind_and_activate,
        )

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    discover_web_projects = discoverWebProjects
    register_action = registerAction
    _resolve_principal = _resolvePrincipal
    _compute_data_freshness = _computeDataFreshness
    build_healthz = buildHealthz
    build_statusz = buildStatusz
    _load_raw_catalog = _loadRawCatalog
    list_artifacts = listArtifacts
    stream_artifact = streamArtifact
    _is_action_permitted = _isActionPermitted
    list_actions = listActions
    _coerce_action_params = _coerceActionParams
    _default_cli_runner = _defaultCliRunner
    _default_bridge_caller = _defaultBridgeCaller
    _build_cli_argv = _buildCliArgv
    execute_action = executeAction
    resolve_static_asset = resolveStaticAsset
    _iter_static_file_chunks = _iterStaticFileChunks
    _json_response = _jsonResponse
    dispatch_request = dispatchRequest
    create_http_server = createHttpServer
