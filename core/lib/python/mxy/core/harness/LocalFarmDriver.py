"""Local-farm LiteLLM driver with agentic SDK and stdlib urllib fallback."""

import asyncio
import concurrent.futures
import contextlib
import http.client
import http.server
import importlib
import inspect
import json
from pathlib import Path
import sys
import threading
import time
from typing import (
    Any,
    Callable,
    ContextManager,
    Dict,
    Iterator,
    List,
    Mapping,
    Optional,
    Set,
    Tuple,
)
import urllib.error
import urllib.parse
import urllib.request

from .HarnessSpec import HarnessSpec

SdkLoader = Callable[[], Optional[Any]]
HttpOpener = Callable[[urllib.request.Request, float], Any]
ClockFn = Callable[[], float]
RelayFactory = Callable[[str, str, float], ContextManager[str]]


class LocalFarmDriver:
    """Executes tasks against local litellm-proxy via Agent SDK or OpenAI HTTP."""

    DEFAULT_MODEL: str = "medium-model"
    DEFAULT_TIMEOUT_SEC: float = 120.0

    def __init__(
        self,
        endpoint: Optional[str] = None,
        api_key: Optional[str] = None,
        default_model: str = DEFAULT_MODEL,
        sdk_loader: Optional[SdkLoader] = None,
        http_opener: Optional[HttpOpener] = None,
        clock_fn: Optional[ClockFn] = None,
        progress_fn: Optional[Callable[[str], None]] = None,
        relay_factory: Optional[RelayFactory] = None,
        heartbeat_sec: float = 15.0,
    ) -> None:
        """Bind endpoint, secret key, and injectable SDK, HTTP, and relay seams."""
        self.endpoint: str = self._normalizeEndpoint(endpoint)
        self._api_key: str = str(api_key or "").strip()
        self.default_model: str = str(default_model or self.DEFAULT_MODEL).strip()
        self._sdk_loader: SdkLoader = sdk_loader or self._defaultSdkLoader
        self._http_opener: HttpOpener = http_opener or self._defaultHttpOpen
        self._clock_fn: ClockFn = clock_fn or time.monotonic
        self._progress_fn: Optional[Callable[[str], None]] = progress_fn
        self._relay_factory: RelayFactory = relay_factory or self._defaultAuthRelay
        self._heartbeat_sec: float = max(0.05, float(heartbeat_sec))

    @staticmethod
    def _normalizeEndpoint(endpoint: Optional[str]) -> str:
        """Strip trailing slashes from endpoint URL without mutating scheme."""
        return str(endpoint or "").strip().rstrip("/")

    @staticmethod
    def _defaultSdkLoader() -> Optional[Any]:
        """Attempt to import optional google.antigravity SDK module."""
        try:
            return importlib.import_module("google.antigravity")
        except ImportError:
            return None

    @staticmethod
    def _defaultHttpOpen(
        req: urllib.request.Request, timeout_sec: float
    ) -> Any:
        """Open HTTP request via stdlib urllib with explicit timeout."""
        return urllib.request.urlopen(req, timeout=timeout_sec)

    @staticmethod
    def _defaultProgress(line: str) -> None:
        """Write one live progress line to stderr and flush immediately."""
        sys.stderr.write(f"{line}\n")
        sys.stderr.flush()

    def _emitProgress(self, elapsed_sec: float, msg: str) -> None:
        """Format and dispatch a timestamped single-line progress update."""
        sink = self._progress_fn or self._defaultProgress
        sink(f"[local_farm +{max(0, int(elapsed_sec))}s] {msg}")

    def _loadSdk(self) -> Optional[Any]:
        """Return google.antigravity module if LocalOpenAIAgentConfig exists."""
        try:
            mod = self._sdk_loader()
        except ImportError:
            return None
        if mod is not None and hasattr(mod, "LocalOpenAIAgentConfig"):
            return mod
        return None

    def isSdkAvailable(self) -> bool:
        """Return True when google.antigravity LocalOpenAIAgentConfig loads."""
        return self._loadSdk() is not None

    def describe(self) -> Dict[str, Any]:
        """Return secret-free readiness metadata for HarnessSpec detection."""
        return {
            "endpoint": self.endpoint,
            "has_api_key": bool(self._api_key),
            "sdk_available": self.isSdkAvailable(),
            "default_model": self.default_model,
        }

    def buildChatUrl(self) -> str:
        """Return full OpenAI-compatible /chat/completions endpoint URL."""
        if not self.endpoint:
            raise ValueError("LocalFarmDriver endpoint is not configured.")
        if self.endpoint.endswith("/chat/completions"):
            return self.endpoint
        return f"{self.endpoint}/chat/completions"

    def buildChatPayload(self, request: Mapping[str, Any]) -> Dict[str, Any]:
        """Build OpenAI /v1/chat/completions JSON body from normalized request."""
        model = str(request.get("model") or self.default_model).strip()
        payload: Dict[str, Any] = {
            "model": model,
            "messages": [{"role": "user", "content": str(request["prompt"])}],
            "temperature": 0.2,
        }
        schema = request.get("json_schema")
        if isinstance(schema, Mapping):
            payload["response_format"] = {
                "type": "json_schema",
                "json_schema": {"name": "harness_output", "schema": dict(schema)},
            }
        return payload

    @staticmethod
    def _extractCompletionText(parsed: Any) -> str:
        """Extract assistant message text from OpenAI-compatible JSON payload."""
        if isinstance(parsed, str):
            return parsed
        if not isinstance(parsed, Mapping):
            return ""
        choices = parsed.get("choices")
        if isinstance(choices, list) and choices:
            first = choices[0]
            if isinstance(first, Mapping):
                msg = first.get("message")
                if isinstance(msg, Mapping) and isinstance(msg.get("content"), str):
                    return msg["content"]
                if isinstance(first.get("text"), str):
                    return first["text"]
        for key in ("output", "text", "result", "content"):
            val = parsed.get(key)
            if isinstance(val, str):
                return val
        return ""

    @staticmethod
    def _resolveWorkspaces(norm: Mapping[str, Any]) -> List[str]:
        """Resolve deduplicated workspace, parent Makefile, and core paths."""
        paths: List[str] = []

        def _add(cand_path: Path) -> None:
            txt = str(cand_path.resolve())
            if txt not in paths:
                paths.append(txt)

        raw_cwd = str(norm.get("cwd") or "").strip()
        base_dir = Path(raw_cwd).expanduser().resolve() if raw_cwd else None
        if base_dir is not None:
            _add(base_dir)
            parent_dir = base_dir.parent
            if (parent_dir / ".Makefile.inherit").is_file():
                _add(parent_dir)
                if (parent_dir / "core").exists():
                    _add(parent_dir / "core")
        for item in norm.get("add_dirs") or ():
            raw_dir = str(item or "").strip()
            if raw_dir:
                cand = Path(raw_dir).expanduser()
                _add(cand if cand.is_absolute() or base_dir is None else (base_dir / cand))
        return paths

    @staticmethod
    def _acceptedConfigFields(cfg_cls: Any) -> Optional[Set[str]]:
        """Return accepted keyword field names for cfg_cls, or None if **kwargs."""
        model_fields = getattr(cfg_cls, "model_fields", None)
        if isinstance(model_fields, Mapping) and model_fields:
            return {str(k) for k in model_fields.keys()}
        try:
            sig = inspect.signature(cfg_cls)
        except (TypeError, ValueError):
            return None
        for param in sig.parameters.values():
            if param.kind == inspect.Parameter.VAR_KEYWORD:
                return None
        return {k for k in sig.parameters if k != "self"}

    @staticmethod
    def _summarizeToolArgs(args_obj: Any, workspaces: List[str]) -> str:
        """Extract a short relative path or command hint from tool arguments."""
        if isinstance(args_obj, str):
            try:
                args_obj = json.loads(args_obj)
            except ValueError:
                args_obj = {"cmd": args_obj}
        if not isinstance(args_obj, Mapping):
            return ""
        lower_map = {str(k).lower(): v for k, v in args_obj.items()}
        for key in ("path", "file_path", "targetfile", "commandline", "command", "cmd", "query", "pattern"):
            val = lower_map.get(key)
            if isinstance(val, str) and val.strip():
                clean = " ".join(val.strip().split())
                for root in workspaces:
                    pref = root.rstrip("/") + "/"
                    if clean.startswith(pref):
                        clean = clean[len(pref) :]
                        break
                return clean[:72]
        return ""

    @staticmethod
    def _summarizeRelayResponse(resp_bytes: bytes, status: int, step_sec: float) -> str:
        """Summarize one proxied /chat/completions JSON or SSE turn response."""
        if status >= 400:
            snip = resp_bytes.decode("utf-8", errors="replace").strip()[:80]
            return f"HTTP {status} ({step_sec:.1f}s): {snip}"
        tools: List[str] = []
        tok_total = 0
        for raw_ln in resp_bytes.decode("utf-8", errors="replace").splitlines():
            ln = raw_ln.strip()
            pay = ln[5:].strip() if ln.startswith("data:") else (ln if ln.startswith("{") else "")
            if not pay or pay == "[DONE]":
                continue
            try:
                obj = json.loads(pay)
            except ValueError:
                continue
            if not isinstance(obj, Mapping):
                continue
            usage = obj.get("usage")
            if isinstance(usage, Mapping) and usage.get("total_tokens"):
                tok_total = int(usage["total_tokens"])
            for ch in obj.get("choices") or ():
                msg = (ch.get("message") or ch.get("delta") or {}) if isinstance(ch, Mapping) else {}
                for tc in (msg.get("tool_calls") or ()) if isinstance(msg, Mapping) else ():
                    fn = tc.get("function") if isinstance(tc, Mapping) else None
                    name = fn.get("name") if isinstance(fn, Mapping) else None
                    if isinstance(name, str) and name and name not in tools:
                        tools.append(name)
        tok_part = f", tok={tok_total}" if tok_total else ""
        if tools:
            return f"200 OK ({step_sec:.1f}s{tok_part}) -> call {', '.join(tools)}"
        return f"200 OK ({step_sec:.1f}s{tok_part}) -> assistant response"

    @classmethod
    def _proxyRelayRequest(
        cls,
        handler: http.server.BaseHTTPRequestHandler,
        scheme: str,
        netloc: str,
        api_key: str,
        timeout_sec: float,
        turn_cb: Optional[Callable[[str], None]] = None,
        counter: Optional[List[int]] = None,
    ) -> None:
        """Forward one localharness HTTP/SSE request with Bearer auth and logs."""
        length = int(handler.headers.get("Content-Length") or "0")
        body = handler.rfile.read(length) if length > 0 else None
        is_chat = handler.command == "POST" and "chat/completions" in handler.path
        turn_no = 0
        if is_chat and counter is not None:
            counter[0] += 1
            turn_no = counter[0]
            if turn_cb is not None and body:
                try:
                    msgs = json.loads(body.decode("utf-8", errors="replace")).get("messages") or ()
                    role = msgs[-1].get("role", "user") if msgs and isinstance(msgs[-1], Mapping) else "user"
                    turn_cb(f"llm turn #{turn_no}: requesting ({len(msgs)} msgs, last={role})...")
                except ValueError:
                    turn_cb(f"llm turn #{turn_no}: requesting...")

        hop_by_hop = {
            "authorization", "connection", "host", "keep-alive", "proxy-authenticate",
            "proxy-authorization", "te", "trailers", "transfer-encoding", "upgrade",
        }
        fwd_headers = {k: v for k, v in handler.headers.items() if k.lower() not in hop_by_hop}
        fwd_headers["Host"] = netloc
        fwd_headers["Connection"] = "close"
        if api_key:
            fwd_headers["Authorization"] = f"Bearer {api_key}"

        conn_cls = http.client.HTTPSConnection if scheme == "https" else http.client.HTTPConnection
        t_req = time.monotonic()
        captured = bytearray()
        conn = conn_cls(netloc, timeout=max(5.0, timeout_sec))
        try:
            conn.request(handler.command, handler.path, body=body, headers=fwd_headers)
            up_resp = conn.getresponse()
            raw_hdrs = up_resp.getheaders()
            is_chunked = any(k.lower() == "transfer-encoding" for k, _ in raw_hdrs)
            handler.close_connection = True
            handler.send_response(up_resp.status, up_resp.reason)
            for r_key, r_val in raw_hdrs:
                low = r_key.lower()
                if low not in hop_by_hop and not (is_chunked and low == "content-length"):
                    handler.send_header(r_key, r_val)
            handler.send_header("Connection", "close")
            handler.end_headers()
            read_fn = getattr(up_resp, "read1", up_resp.read)
            while True:
                chunk = read_fn(4096)
                if not chunk:
                    break
                if is_chat and len(captured) < 262144:
                    captured.extend(chunk[: 262144 - len(captured)])
                handler.wfile.write(chunk)
                handler.wfile.flush()
            if is_chat and turn_cb is not None:
                summary = cls._summarizeRelayResponse(bytes(captured), up_resp.status, time.monotonic() - t_req)
                turn_cb(f"llm turn #{turn_no}: {summary}")
        except (BrokenPipeError, ConnectionResetError, OSError):
            return
        finally:
            conn.close()

    @contextlib.contextmanager
    def _defaultAuthRelay(
        self, endpoint: str, api_key: str, timeout_sec: float
    ) -> Iterator[str]:
        """Run an ephemeral 127.0.0.1 HTTP relay injecting Bearer auth."""
        parsed = urllib.parse.urlsplit(endpoint)
        scheme = parsed.scheme or "http"
        netloc = parsed.netloc
        base_path = parsed.path.rstrip("/")
        driver = self
        t_relay = self._clock_fn()
        turn_counter = [0]
        lock = threading.Lock()

        def _onTurn(msg: str) -> None:
            if getattr(driver, "_active_stream", False):
                with lock:
                    driver._emitProgress(driver._clock_fn() - t_relay, msg)

        def _handle(handler: http.server.BaseHTTPRequestHandler) -> None:
            driver._proxyRelayRequest(
                handler, scheme, netloc, api_key, timeout_sec,
                turn_cb=_onTurn, counter=turn_counter,
            )

        handler_cls = type(
            "_AuthRelayHandler",
            (http.server.BaseHTTPRequestHandler,),
            {
                "protocol_version": "HTTP/1.1",
                "do_GET": _handle,
                "do_POST": _handle,
                "do_PUT": _handle,
                "do_DELETE": _handle,
                "log_message": lambda *_a: None,
            },
        )
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler_cls)
        server.daemon_threads = True
        port = int(server.server_address[1])
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{port}{base_path}"
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=1.0)

    def _buildProgressHooks(
        self, sdk_mod: Any, workspaces: List[str], t_start: float
    ) -> List[Any]:
        """Build read-only SDK post_tool_call and on_tool_error progress hooks."""
        hooks_mod = getattr(sdk_mod, "hooks", None)
        post_tool = getattr(hooks_mod, "post_tool_call", None)
        on_err = getattr(hooks_mod, "on_tool_error", None)
        built: List[Any] = []
        if callable(post_tool):
            @post_tool
            def _onToolDone(res: Any) -> None:
                name = str(getattr(res, "name", None) or getattr(res, "tool_name", None) or "tool")
                hint = self._summarizeToolArgs(getattr(res, "args", None) or getattr(res, "arguments", None), workspaces)
                err = getattr(res, "error", None)
                sfx = f" [err: {str(err)[:60]}]" if err else ""
                self._emitProgress(self._clock_fn() - t_start, f"tool {name}: {hint}{sfx}" if hint else f"tool {name}{sfx}")

            built.append(_onToolDone)
        if callable(on_err):
            @on_err
            def _onToolErr(exc: Exception) -> None:
                self._emitProgress(self._clock_fn() - t_start, f"tool error: {str(exc)[:96]}")

            built.append(_onToolErr)
        return built

    def _buildSdkConfig(
        self,
        sdk_mod: Any,
        norm: Mapping[str, Any],
        target_url: str,
        accepted: Optional[Set[str]],
    ) -> Any:
        """Build LocalOpenAIAgentConfig with workspaces, hooks, and policies."""
        cfg_cls = sdk_mod.LocalOpenAIAgentConfig
        model = str(norm.get("model") or self.default_model).strip()
        workspaces = self._resolveWorkspaces(norm)
        kwargs: Dict[str, Any] = {"base_url": target_url, "model": model}
        if self._api_key:
            if accepted is None or "api_key" in accepted:
                kwargs["api_key"] = self._api_key
            elif "http_headers" in accepted:
                kwargs["http_headers"] = {"Authorization": f"Bearer {self._api_key}"}
        if workspaces and (accepted is None or "workspaces" in accepted):
            kwargs["workspaces"] = workspaces
        if accepted is not None and "system_instructions" in accepted:
            kwargs["system_instructions"] = (
                "Use only declared built-in tools (view_file, create_file, edit_file, "
                "run_command, grep_search, find_by_name, list_dir); do not invent tool names."
            )

        policy_mod = getattr(sdk_mod, "policy", None) or getattr(
            getattr(sdk_mod, "hooks", None), "policy", None
        )
        mode_val = str(norm.get("mode") or "auto").strip().lower()
        if (
            policy_mod is not None
            and mode_val != "plan"
            and hasattr(policy_mod, "allow_all")
            and (accepted is None or "policies" in accepted)
        ):
            policies: List[Any] = []
            if workspaces and hasattr(policy_mod, "workspace_only"):
                policies.append(policy_mod.workspace_only(workspaces))
            policies.append(policy_mod.allow_all())
            kwargs["policies"] = policies

        if norm.get("stream") and (accepted is None or "hooks" in accepted):
            hooks_list = self._buildProgressHooks(sdk_mod, workspaces, self._clock_fn())
            if hooks_list:
                kwargs["hooks"] = hooks_list

        schema = norm.get("json_schema")
        if isinstance(schema, Mapping) and (
            accepted is None or "response_schema" in accepted
        ):
            kwargs["response_schema"] = dict(schema)

        cfg = cfg_cls(**kwargs)
        if hasattr(cfg, "lightweight") and callable(cfg.lightweight):
            cfg = cfg.lightweight()
        return cfg

    @staticmethod
    def _extractSdkUsage(agent: Any, resp: Any) -> Optional[Dict[str, Any]]:
        """Extract JSON-safe token usage metadata from SDK response or session."""
        conv = getattr(agent, "conversation", None)
        usage_obj = getattr(conv, "total_usage", None) or getattr(
            resp, "usage_metadata", None
        )
        if usage_obj is None:
            return None
        if isinstance(usage_obj, Mapping):
            return {"usage": dict(usage_obj)}
        dump_fn = getattr(usage_obj, "model_dump", None)
        if callable(dump_fn):
            dumped = dump_fn()
            if isinstance(dumped, Mapping):
                return {"usage": dict(dumped)}
        return None

    async def _consumeSdkResponse(self, resp: Any) -> str:
        """Drain SDK chat response via await response.text() or async iteration."""
        if isinstance(resp, str):
            return resp
        text_fn = getattr(resp, "text", None)
        if callable(text_fn):
            val = text_fn()
            return str((await val) if inspect.isawaitable(val) else val)
        if hasattr(resp, "__aiter__"):
            parts = [str(chunk) async for chunk in resp]
            return "".join(parts)
        if isinstance(resp, Mapping):
            return self._extractCompletionText(resp) or json.dumps(resp)
        return str(resp)

    @staticmethod
    def _runCoroutine(coro: Any, timeout_sec: float) -> Any:
        """Execute async SDK coroutine with timeout across sync or async callers."""
        async def _bounded() -> Any:
            return await asyncio.wait_for(coro, timeout=max(1.0, timeout_sec))

        try:
            asyncio.get_running_loop()
            has_loop = True
        except RuntimeError:
            has_loop = False
        if not has_loop:
            return asyncio.run(_bounded())
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            return pool.submit(asyncio.run, _bounded()).result()

    def _executeAsyncAgent(
        self, agent_cls: Any, cfg: Any, norm: Mapping[str, Any]
    ) -> Tuple[str, Any]:
        """Enter async with Agent(cfg) session, run chat turn, and emit heartbeats."""
        stream_on = bool(norm.get("stream"))
        timeout_sec = float(norm.get("timeout_sec") or self.DEFAULT_TIMEOUT_SEC)
        model = str(norm.get("model") or self.default_model).strip()
        t_start = self._clock_fn()

        async def _session() -> Tuple[str, Any]:
            if stream_on:
                self._emitProgress(
                    0.0, f"starting google.antigravity session (model={model})..."
                )
            beat_task: Optional[asyncio.Task[None]] = None
            if stream_on:
                async def _heartbeat() -> None:
                    while True:
                        await asyncio.sleep(self._heartbeat_sec)
                        self._emitProgress(
                            self._clock_fn() - t_start, "running agentic turn..."
                        )

                beat_task = asyncio.create_task(_heartbeat())
            try:
                async with agent_cls(cfg) as agent:
                    chat_fn = getattr(agent, "chat", None) or getattr(
                        agent, "run", None
                    )
                    if not callable(chat_fn):
                        raise RuntimeError("SDK Agent exposes no chat/run method.")
                    raw_resp = chat_fn(str(norm["prompt"]))
                    resp = (
                        (await raw_resp)
                        if inspect.isawaitable(raw_resp)
                        else raw_resp
                    )
                    text_out = await self._consumeSdkResponse(resp)
                    usage = self._extractSdkUsage(agent, resp)
                    if stream_on:
                        self._emitProgress(
                            self._clock_fn() - t_start, "completed agentic turn"
                        )
                    return text_out, usage
            finally:
                if beat_task is not None:
                    beat_task.cancel()
                    with contextlib.suppress(asyncio.CancelledError):
                        await beat_task

        return self._runCoroutine(_session(), timeout_sec)

    def _runViaSdk(
        self, sdk_mod: Any, norm: Mapping[str, Any]
    ) -> Tuple[str, Any]:
        """Execute prompt using async Agent(LocalOpenAIAgentConfig.lightweight())."""
        cfg_cls = sdk_mod.LocalOpenAIAgentConfig
        accepted = self._acceptedConfigFields(cfg_cls)
        timeout_sec = float(norm.get("timeout_sec") or self.DEFAULT_TIMEOUT_SEC)
        needs_relay = (
            bool(self._api_key)
            and accepted is not None
            and "api_key" not in accepted
            and "http_headers" not in accepted
        )
        self._active_stream = bool(norm.get("stream"))
        relay_cm = (
            self._relay_factory(self.endpoint, self._api_key, timeout_sec)
            if needs_relay
            else contextlib.nullcontext(self.endpoint)
        )
        try:
            with relay_cm as target_url:
                cfg = self._buildSdkConfig(sdk_mod, norm, target_url, accepted)
                agent_cls = getattr(sdk_mod, "Agent", None)
                if agent_cls is not None:
                    return self._executeAsyncAgent(agent_cls, cfg, norm)
                for attr in ("run", "invoke"):
                    fn = getattr(cfg, attr, None)
                    if callable(fn):
                        raw = fn(norm["prompt"])
                        if isinstance(raw, Mapping):
                            return self._extractCompletionText(raw) or json.dumps(raw), dict(raw)
                        return str(raw), None
                if callable(cfg):
                    return str(cfg(norm["prompt"])), None
                raise RuntimeError("google.antigravity exposes no Agent class.")
        finally:
            self._active_stream = False

    def _runViaHttp(self, norm: Mapping[str, Any]) -> Tuple[str, Any]:
        """Execute prompt via stdlib urllib POST to /chat/completions."""
        url = self.buildChatUrl()
        body = json.dumps(self.buildChatPayload(norm)).encode("utf-8")
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        with self._http_opener(req, float(norm["timeout_sec"])) as resp:
            raw_bytes = resp.read()
        raw_txt = (
            raw_bytes.decode("utf-8", errors="replace")
            if isinstance(raw_bytes, (bytes, bytearray))
            else str(raw_bytes)
        )
        parsed = json.loads(raw_txt)
        return self._extractCompletionText(parsed), parsed

    def run(self, request: Mapping[str, Any]) -> Dict[str, Any]:
        """Run one local_farm task via Agent SDK when available, else urllib HTTP."""
        t0 = self._clock_fn()
        norm = HarnessSpec.normalizeRequest(
            {**dict(request), "provider": "local_farm", "transport": "openai_http"}
        )
        if not self.endpoint:
            return HarnessSpec.buildResult(
                provider="local_farm",
                transport="openai_http",
                ok=False,
                exit_code=1,
                error="LocalFarmDriver endpoint is not configured.",
            )
        sdk_mod = self._loadSdk()
        backend = (
            "google_antigravity_sdk"
            if sdk_mod is not None
            else "urllib_openai_http"
        )
        try:
            if sdk_mod is not None:
                output, parsed = self._runViaSdk(sdk_mod, norm)
            else:
                output, parsed = self._runViaHttp(norm)
            elapsed_ms = int((self._clock_fn() - t0) * 1000)
            return HarnessSpec.buildResult(
                provider="local_farm",
                transport="openai_http",
                ok=True,
                output=output,
                exit_code=0,
                duration_ms=elapsed_ms,
                parsed_json=parsed,
                meta={
                    "backend": backend,
                    "endpoint": self.endpoint,
                    "model": norm.get("model") or self.default_model,
                },
            )
        except urllib.error.HTTPError as exc:
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="replace").strip()
            except OSError:
                pass
            elapsed_ms = int((self._clock_fn() - t0) * 1000)
            return HarnessSpec.buildResult(
                provider="local_farm",
                transport="openai_http",
                ok=False,
                exit_code=int(exc.code),
                duration_ms=elapsed_ms,
                stderr=err_body,
                error=f"HTTP {exc.code}: {err_body or exc.reason}",
                meta={"backend": backend, "endpoint": self.endpoint},
            )
        except Exception as exc:
            elapsed_ms = int((self._clock_fn() - t0) * 1000)
            err_txt = str(exc).strip() or f"{type(exc).__name__} after {norm['timeout_sec']}s"
            return HarnessSpec.buildResult(
                provider="local_farm",
                transport="openai_http",
                ok=False,
                exit_code=1,
                duration_ms=elapsed_ms,
                error=err_txt,
                meta={"backend": backend, "endpoint": self.endpoint},
            )
