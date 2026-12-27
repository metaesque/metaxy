"""Opt-in online google.genai count_tokens adapter with offline default."""

import importlib
import os
from typing import Any, Callable, Mapping, Optional

from .TokenResult import TokenResult


class GenAiTokenAdapter:
    """Wraps optional google.genai count_tokens strictly behind allow_network."""

    ENV_KEYS = ("GEMINI_API_KEY", "GOOGLE_API_KEY")

    def __init__(
        self,
        allow_network: bool = False,
        environ: Optional[Mapping[str, str]] = None,
        importer: Optional[Callable[[str], Any]] = None,
        client_factory: Optional[Callable[[str], Any]] = None,
    ) -> None:
        """Bind offline-by-default network gate, env seam, and client factory."""
        self.allow_network = bool(allow_network)
        self._environ = dict(os.environ if environ is None else environ)
        self._importer = importer or importlib.import_module
        self._client_factory = client_factory
        self._client: Optional[Any] = None

    def resolveApiKey(self) -> str:
        """Return first non-empty Gemini API key from injected environment."""
        for key in self.ENV_KEYS:
            val = str(self._environ.get(key) or "").strip()
            if val:
                return val
        return ""

    def isConfigured(self) -> bool:
        """Return True only when network is enabled and a client can be built."""
        if not self.allow_network:
            return False
        if self._client_factory is not None:
            return True
        if not self.resolveApiKey():
            return False
        try:
            return self._importer("google.genai") is not None
        except (ImportError, ModuleNotFoundError):
            return False

    def _getClient(self) -> Any:
        """Build or return cached google.genai client after verifying gate."""
        if not self.allow_network:
            raise PermissionError(
                "google.genai count_tokens is disabled in offline mode; "
                "pass allow_network=True or --online to opt in."
            )
        if self._client is not None:
            return self._client
        api_key = self.resolveApiKey()
        if self._client_factory is not None:
            self._client = self._client_factory(api_key)
            return self._client
        if not api_key:
            raise RuntimeError(
                "Missing GEMINI_API_KEY or GOOGLE_API_KEY for google.genai."
            )
        try:
            genai_mod = self._importer("google.genai")
        except (ImportError, ModuleNotFoundError) as exc:
            raise RuntimeError(
                "google-genai package is not installed in this environment."
            ) from exc
        self._client = genai_mod.Client(api_key=api_key)
        return self._client

    @staticmethod
    def extractTokenCount(response: Any) -> int:
        """Extract non-negative total_tokens integer from a count_tokens response."""
        if isinstance(response, int) and not isinstance(response, bool):
            val = response
        elif isinstance(response, Mapping):
            val = response.get("total_tokens", response.get("token_count"))
        else:
            val = getattr(response, "total_tokens", None)
        if not isinstance(val, int) or isinstance(val, bool) or val < 0:
            raise ValueError(f"Invalid count_tokens response payload: {response!r}")
        return val

    def countText(
        self,
        text: str,
        spec: Mapping[str, Any],
        source: str = "<text>",
        include_spans: bool = False,
    ) -> TokenResult:
        """Call google.genai count_tokens when explicitly opted in online."""
        client = self._getClient()
        genai_model = str(
            spec.get("genai_model")
            or spec.get("canonical_model")
            or spec.get("requested_model")
            or ""
        ).strip()
        if not genai_model:
            raise ValueError("spec must specify genai_model or canonical_model")
        raw = str(text or "")
        response = client.models.count_tokens(model=genai_model, contents=raw)
        count = self.extractTokenCount(response)
        chars, utf8_b, lines = TokenResult.textMetrics(raw)
        notes = []
        if include_spans:
            notes.append("google_genai count_tokens API does not return subword spans")
        return TokenResult(
            model=str(spec.get("requested_model") or genai_model),
            canonical_model=str(spec.get("canonical_model") or genai_model),
            backend="google_genai",
            token_count=count,
            exact=True,
            char_count=chars,
            utf8_bytes=utf8_b,
            line_count=lines,
            source=source,
            notes=notes,
        )
