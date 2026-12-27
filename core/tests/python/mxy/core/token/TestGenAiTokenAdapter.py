"""Offline unit tests for mxy.core.token.GenAiTokenAdapter."""

import importlib
import unittest

from mxy.core import token  # GenAiTokenAdapter


def _genaiAdapterClass():
    """Resolve GenAiTokenAdapter via package export or direct module."""
    cls = getattr(token, "GenAiTokenAdapter", None)
    if isinstance(cls, type):
        return cls
    return importlib.import_module(
        "mxy.core.token.GenAiTokenAdapter"
    ).GenAiTokenAdapter


class _FakeCountResponse:
    """Minimal google.genai CountTokensResponse double."""

    def __init__(self, total_tokens: int) -> None:
        self.total_tokens = total_tokens


class _FakeModelsApi:
    """Records count_tokens calls without touching the network."""

    def __init__(self, count: int) -> None:
        self.count = count
        self.calls = []

    def count_tokens(self, model: str, contents: str):
        self.calls.append((model, contents))
        return _FakeCountResponse(self.count)


class _FakeGenAiClient:
    """Minimal google.genai Client double exposing models.count_tokens."""

    def __init__(self, api_key: str, count: int = 19) -> None:
        self.api_key = api_key
        self.models = _FakeModelsApi(count)


class TestGenAiTokenAdapter(unittest.TestCase):
    """Verify offline fail-closed gate, env key lookup, and count_tokens seam."""

    def test_resolveApiKey(self) -> None:
        """Prefer GEMINI_API_KEY and fall back to GOOGLE_API_KEY."""
        cls = _genaiAdapterClass()
        a = cls(environ={"GEMINI_API_KEY": "k1", "GOOGLE_API_KEY": "k2"})
        self.assertEqual(a.resolveApiKey(), "k1")
        b = cls(environ={"GOOGLE_API_KEY": "k2"})
        self.assertEqual(b.resolveApiKey(), "k2")
        c = cls(environ={})
        self.assertEqual(c.resolveApiKey(), "")

    def test_isConfigured(self) -> None:
        """Return False when allow_network is False even if factory is present."""
        cls = _genaiAdapterClass()
        offline = cls(
            allow_network=False,
            client_factory=lambda k: _FakeGenAiClient(k),
        )
        self.assertFalse(offline.isConfigured())
        online = cls(
            allow_network=True,
            client_factory=lambda k: _FakeGenAiClient(k),
        )
        self.assertTrue(online.isConfigured())

    def test_extractTokenCount(self) -> None:
        """Extract total_tokens from response objects, mappings, and ints."""
        cls = _genaiAdapterClass()
        self.assertEqual(cls.extractTokenCount(_FakeCountResponse(42)), 42)
        self.assertEqual(cls.extractTokenCount({"total_tokens": 17}), 17)
        self.assertEqual(cls.extractTokenCount(9), 9)
        with self.assertRaises(ValueError):
            cls.extractTokenCount({"total_tokens": -1})

    def test_countText_offline(self) -> None:
        """Fail closed with PermissionError and zero factory calls offline."""
        cls = _genaiAdapterClass()
        called = []
        adapter = cls(
            allow_network=False,
            environ={"GEMINI_API_KEY": "secret"},
            client_factory=lambda k: (called.append(k), _FakeGenAiClient(k))[1],
        )
        spec = {"requested_model": "4-carbon", "canonical_model": "4-carbon", "genai_model": "gemini-2.5-pro"}
        with self.assertRaises(PermissionError):
            adapter.countText("hello world", spec)
        self.assertEqual(called, [])

    def test_countText_online(self) -> None:
        """Invoke injected client factory when allow_network=True and annotate spans."""
        cls = _genaiAdapterClass()
        clients = []

        def _factory(api_key: str):
            client = _FakeGenAiClient(api_key, count=23)
            clients.append(client)
            return client

        adapter = cls(
            allow_network=True,
            environ={"GEMINI_API_KEY": "demo-key"},
            client_factory=_factory,
        )
        spec = {
            "requested_model": "4-neon",
            "canonical_model": "4-neon",
            "genai_model": "gemini-2.5-flash",
        }
        res = adapter.countText("hello world", spec, source="note.txt", include_spans=True)
        self.assertEqual(res.backend, "google_genai")
        self.assertTrue(res.exact)
        self.assertEqual(res.token_count, 23)
        self.assertEqual(res.source, "note.txt")
        self.assertEqual(clients[0].api_key, "demo-key")
        self.assertEqual(clients[0].models.calls, [("gemini-2.5-flash", "hello world")])
        self.assertTrue(any("subword spans" in n for n in res.notes))


if __name__ == "__main__":
    unittest.main()
