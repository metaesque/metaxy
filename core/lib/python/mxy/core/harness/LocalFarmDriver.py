"""Local-farm LiteLLM driver with optional SDK and stdlib urllib fallback."""

import importlib
import json
import time
from typing import Any, Callable, Dict, Mapping, Optional, Tuple
import urllib.error
import urllib.request

from .HarnessSpec import HarnessSpec

SdkLoader = Callable[[], Optional[Any]]
HttpOpener = Callable[[urllib.request.Request, float], Any]
ClockFn = Callable[[], float]


class LocalFarmDriver:
    """Executes prompts against local litellm-proxy via SDK or OpenAI HTTP."""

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
    ) -> None:
        """Bind endpoint, secret key, and injectable SDK, HTTP, and clock seams."""
        self.endpoint: str = self._normalizeEndpoint(endpoint)
        self._api_key: str = str(api_key or "").strip()
        self.default_model: str = str(default_model or self.DEFAULT_MODEL).strip()
        self._sdk_loader: SdkLoader = sdk_loader or self._defaultSdkLoader
        self._http_opener: HttpOpener = http_opener or self._defaultHttpOpen
        self._clock_fn: ClockFn = clock_fn or time.monotonic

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

    def _runViaSdk(
        self, sdk_mod: Any, norm: Mapping[str, Any]
    ) -> Tuple[str, Any]:
        """Execute prompt using google.antigravity LocalOpenAIAgentConfig."""
        model = str(norm.get("model") or self.default_model).strip()
        cfg = sdk_mod.LocalOpenAIAgentConfig(
            base_url=self.endpoint,
            api_key=self._api_key or "local",
            model=model,
        )
        agent = cfg.lightweight()
        if hasattr(agent, "run") and callable(agent.run):
            raw = agent.run(norm["prompt"])
        elif hasattr(agent, "invoke") and callable(agent.invoke):
            raw = agent.invoke(norm["prompt"])
        elif callable(agent):
            raw = agent(norm["prompt"])
        else:
            raise RuntimeError("Lightweight agent exposes no run/invoke callable.")
        if isinstance(raw, Mapping):
            return self._extractCompletionText(raw) or json.dumps(raw), dict(raw)
        return str(raw), None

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
        """Run one local_farm prompt via SDK when available, else urllib HTTP."""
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
        backend = "google_antigravity_sdk" if sdk_mod is not None else "urllib_openai_http"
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
        except (OSError, RuntimeError, ValueError, urllib.error.URLError) as exc:
            elapsed_ms = int((self._clock_fn() - t0) * 1000)
            return HarnessSpec.buildResult(
                provider="local_farm",
                transport="openai_http",
                ok=False,
                exit_code=1,
                duration_ms=elapsed_ms,
                error=str(exc),
                meta={"backend": backend, "endpoint": self.endpoint},
            )
