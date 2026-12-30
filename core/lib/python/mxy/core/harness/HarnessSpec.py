"""Vendor-neutral provider catalog, request normalization, and result schema."""

from copy import deepcopy
import shutil
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence

WhichFn = Callable[[str], Optional[str]]


class HarnessSpec:
    """Defines provider specs, transport rules, and normalized harness I/O."""

    VALID_TRANSPORTS: tuple[str, ...] = ("acp", "print", "openai_http")
    DEFAULT_TIMEOUT_SEC: float = 120.0
    MAX_TIMEOUT_SEC: float = 1800.0

    PROVIDERS: Dict[str, Dict[str, Any]] = {
        "agy": {
            "id": "agy",
            "label": "Antigravity CLI",
            "binary": "agy",
            "acp_binary": "agy",
            "transports": ["acp", "print"],
            "default_transport": "acp",
            "acp_args": ["acp", "--stdio", "--process-per-session"],
            "print_args": ["--output-format", "json"],
            "tos_mode": "unmodified_cli",
        },
        "gemini": {
            "id": "gemini",
            "label": "Gemini CLI",
            "binary": "gemini",
            "acp_binary": "gemini",
            "transports": ["acp", "print"],
            "default_transport": "acp",
            "acp_args": ["--experimental-acp"],
            "print_args": ["-p", "--output-format", "json"],
            "tos_mode": "unmodified_cli",
        },
        "claude": {
            "id": "claude",
            "label": "Claude Code CLI",
            "binary": "claude",
            "acp_binary": "claude-agent-acp",
            "transports": ["acp", "print"],
            "default_transport": "print",
            "acp_args": [],
            "print_args": ["-p", "--output-format", "json"],
            "tos_mode": "unmodified_cli",
        },
        "codex": {
            "id": "codex",
            "label": "Codex CLI",
            "binary": "codex",
            "acp_binary": "codex-acp",
            "transports": ["acp", "print"],
            "default_transport": "print",
            "acp_args": [],
            "print_args": ["exec", "--json"],
            "tos_mode": "unmodified_cli",
        },
        "local_farm": {
            "id": "local_farm",
            "label": "Local Farm LiteLLM",
            "binary": None,
            "acp_binary": None,
            "transports": ["openai_http"],
            "default_transport": "openai_http",
            "acp_args": [],
            "print_args": [],
            "tos_mode": "local_openai_http",
        },
    }

    @classmethod
    def listProviders(cls) -> List[Dict[str, Any]]:
        """Return sorted deep copies of all registered provider specs."""
        return [deepcopy(cls.PROVIDERS[key]) for key in sorted(cls.PROVIDERS)]

    @classmethod
    def getProvider(cls, provider_id: str) -> Dict[str, Any]:
        """Return a deep copy of the named provider spec or raise ValueError."""
        key = str(provider_id or "").strip().lower()
        if key not in cls.PROVIDERS:
            known = ", ".join(sorted(cls.PROVIDERS))
            raise ValueError(f"Unknown provider {provider_id!r}; expected: {known}")
        return deepcopy(cls.PROVIDERS[key])

    @classmethod
    def resolveBinary(
        cls,
        provider_id: str,
        transport: Optional[str] = None,
        which_fn: Optional[WhichFn] = None,
    ) -> Optional[str]:
        """Resolve executable path for provider and transport via which_fn."""
        spec = cls.getProvider(provider_id)
        tr = str(transport or spec["default_transport"]).strip().lower()
        bin_name = spec["acp_binary"] if tr == "acp" else spec["binary"]
        if not bin_name:
            return None
        lookup = which_fn or shutil.which
        found = lookup(str(bin_name))
        return str(found) if found else None

    @classmethod
    def _detectFarmReadiness(
        cls,
        spec: Mapping[str, Any],
        farm_config: Optional[Mapping[str, Any]],
    ) -> Dict[str, Any]:
        """Build readiness entry for the local_farm OpenAI-compatible provider."""
        cfg = dict(farm_config or {})
        endpoint = str(cfg.get("endpoint") or "").strip()
        has_key = bool(cfg.get("has_api_key"))
        sdk_ok = bool(cfg.get("sdk_available"))
        ready = bool(endpoint)
        if not endpoint:
            reason = "Missing litellm-proxy endpoint"
        elif not has_key:
            reason = "Endpoint resolved; ACTIVE_PROXY_KEY missing"
        else:
            reason = "SDK + HTTP ready" if sdk_ok else "OpenAI HTTP fallback ready"
        return {
            "id": spec["id"],
            "label": spec["label"],
            "ready": ready,
            "binary_path": None,
            "acp_binary_path": None,
            "transports": list(spec["transports"]),
            "available_transports": ["openai_http"] if ready else [],
            "default_transport": spec["default_transport"],
            "endpoint": endpoint,
            "has_api_key": has_key,
            "sdk_available": sdk_ok,
            "reason": reason,
        }

    @classmethod
    def detectProviders(
        cls,
        which_fn: Optional[WhichFn] = None,
        farm_config: Optional[Mapping[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        """Probe host binaries and farm config offline and return readiness rows."""
        rows: List[Dict[str, Any]] = []
        for spec in cls.listProviders():
            pid = spec["id"]
            if pid == "local_farm":
                rows.append(cls._detectFarmReadiness(spec, farm_config))
                continue
            print_bin = cls.resolveBinary(pid, "print", which_fn=which_fn)
            acp_bin = cls.resolveBinary(pid, "acp", which_fn=which_fn)
            avail: List[str] = []
            if acp_bin and "acp" in spec["transports"]:
                avail.append("acp")
            if print_bin and "print" in spec["transports"]:
                avail.append("print")
            ready = bool(avail)
            reason = "Installed" if ready else f"Binary not on PATH ({spec['binary']})"
            rows.append(
                {
                    "id": pid,
                    "label": spec["label"],
                    "ready": ready,
                    "binary_path": print_bin,
                    "acp_binary_path": acp_bin,
                    "transports": list(spec["transports"]),
                    "available_transports": avail,
                    "default_transport": spec["default_transport"],
                    "reason": reason,
                }
            )
        return rows

    @classmethod
    def _cleanStrList(cls, raw: Any) -> List[str]:
        """Coerce None, string, or sequence into a deduplicated string list."""
        if raw is None:
            return []
        if isinstance(raw, str):
            items: Sequence[Any] = [raw]
        elif isinstance(raw, Sequence):
            items = raw
        else:
            raise ValueError("Expected string or sequence of strings.")
        out: List[str] = []
        for item in items:
            txt = str(item or "").strip()
            if txt and txt not in out:
                out.append(txt)
        return out

    @classmethod
    def normalizeRequest(cls, payload: Mapping[str, Any]) -> Dict[str, Any]:
        """Validate and normalize a vendor-neutral harness task request dict."""
        if not isinstance(payload, Mapping):
            raise ValueError("Harness request payload must be a mapping.")
        spec = cls.getProvider(str(payload.get("provider") or "agy"))
        transport = str(
            payload.get("transport") or spec["default_transport"]
        ).strip().lower()
        if transport not in spec["transports"]:
            allowed = ", ".join(spec["transports"])
            raise ValueError(
                f"Transport {transport!r} unsupported for {spec['id']}; use: {allowed}"
            )
        prompt = str(payload.get("prompt") or "").strip()
        if not prompt:
            raise ValueError("Harness request requires a non-empty prompt.")
        raw_to = payload.get("timeout_sec", cls.DEFAULT_TIMEOUT_SEC)
        timeout_sec = float(raw_to)
        if timeout_sec <= 0 or timeout_sec > cls.MAX_TIMEOUT_SEC:
            raise ValueError(
                f"timeout_sec must be in (0, {cls.MAX_TIMEOUT_SEC}]; got {raw_to!r}"
            )
        return {
            "provider": spec["id"],
            "transport": transport,
            "prompt": prompt,
            "cwd": str(payload.get("cwd") or "").strip() or None,
            "add_dirs": cls._cleanStrList(payload.get("add_dirs")),
            "model": str(payload.get("model") or "").strip() or None,
            "effort": str(payload.get("effort") or "").strip() or None,
            "mode": str(payload.get("mode") or "").strip() or None,
            "json_schema": payload.get("json_schema"),
            "sandbox": bool(payload.get("sandbox", False)),
            "stream": bool(payload.get("stream", False)),
            "timeout_sec": timeout_sec,
            "verify": bool(payload.get("verify", False)),
            "changed_files": cls._cleanStrList(payload.get("changed_files")),
            "projects_root": str(payload.get("projects_root") or "").strip() or None,
        }

    @classmethod
    def buildResult(
        cls,
        provider: str,
        transport: str,
        ok: bool,
        output: str = "",
        exit_code: int = 0,
        duration_ms: int = 0,
        parsed_json: Optional[Any] = None,
        stderr: str = "",
        error: str = "",
        verification: Optional[Dict[str, Any]] = None,
        meta: Optional[Mapping[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Construct canonical JSON-serializable execution result payload."""
        return {
            "ok": bool(ok),
            "provider": str(provider),
            "transport": str(transport),
            "exit_code": int(exit_code),
            "duration_ms": max(0, int(duration_ms)),
            "output": str(output),
            "parsed_json": parsed_json,
            "stderr": str(stderr),
            "error": str(error),
            "verification": verification,
            "meta": dict(meta or {}),
        }
