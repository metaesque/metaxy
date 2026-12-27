"""Offline unit tests for mxy.core.token.LocalTokenizerAdapter."""

import importlib
import sys
import tempfile
import unittest
from pathlib import Path

from mxy.core import token  # LocalTokenizerAdapter


def _adapterClass():
    """Resolve LocalTokenizerAdapter via package export or direct module."""
    cls = getattr(token, "LocalTokenizerAdapter", None)
    if isinstance(cls, type):
        return cls
    return importlib.import_module(
        "mxy.core.token.LocalTokenizerAdapter"
    ).LocalTokenizerAdapter


class _FakeSpm:
    """Minimal SentencePieceProcessor double for offline unit tests."""

    def encode_as_ids(self, text: str):
        return [101, 102] if text else []

    def encode_as_pieces(self, text: str):
        return ["\u2581hello", "\u2581world"] if text else []


class _FakeHfEncoding:
    """Minimal tokenizers.Encoding double carrying ids, tokens, and offsets."""

    def __init__(self, ids, tokens, offsets) -> None:
        self.ids = ids
        self.tokens = tokens
        self.offsets = offsets


class _FakeHfTokenizer:
    """Minimal tokenizers.Tokenizer double for offline unit tests."""

    def encode(self, text: str, add_special_tokens: bool = False):
        if not text:
            return _FakeHfEncoding([], [], [])
        return _FakeHfEncoding(
            [11, 12],
            ["Alpha", " Beta"],
            [(0, 5), (5, 10)],
        )


class _FakeTiktokenEnc:
    """Minimal tiktoken.Encoding double for offline unit tests."""

    def encode(self, text: str, disallowed_special=()):
        return [500, 501] if text else []

    def decode_single_token_bytes(self, tid: int) -> bytes:
        return b"foo" if tid == 500 else b" bar"


class _FakeTiktokenMod:
    """Minimal tiktoken module double exposing get_encoding."""

    def get_encoding(self, name: str):
        if name == "o200k_base":
            return _FakeTiktokenEnc()
        raise KeyError(name)


class _FakeGeminiCounter:
    """Minimal GeminiTokenCounter double exposing countTokens."""

    is_exact = True

    def countTokens(self, text: str) -> int:
        return 7 if text else 0


class TestLocalTokenizerAdapter(unittest.TestCase):
    """Verify offline tokenizer adapters, span alignment, fallback, and strict mode."""

    def test_countText_sentencepiece(self) -> None:
        """Count tokens and extract spans via injected SentencePiece double."""
        cls = _adapterClass()
        with tempfile.TemporaryDirectory() as tmp:
            spm_file = Path(tmp).resolve() / "gemma.model"
            spm_file.write_bytes(b"fake-spm")
            adapter = cls(spm_factory=lambda _p: _FakeSpm())
            spec = {
                "requested_model": "gemma",
                "canonical_model": "4-helium",
                "backends": ("sentencepiece", "heuristic"),
                "tokenizer_path": str(spm_file),
            }
            res = adapter.countText("hello world", spec, include_spans=True)
            self.assertEqual(res.backend, "sentencepiece")
            self.assertTrue(res.exact)
            self.assertEqual(res.token_count, 2)
            self.assertEqual(len(res.spans), 2)
            self.assertEqual(res.spans[0]["display"], "_hello")
            self.assertEqual((res.spans[0]["start"], res.spans[0]["end"]), (0, 5))

    def test_countText_hf(self) -> None:
        """Count tokens and preserve exact offsets via injected HF double."""
        cls = _adapterClass()
        with tempfile.TemporaryDirectory() as tmp:
            hf_file = Path(tmp).resolve() / "gemini_tokenizer.json"
            hf_file.write_text("{}", encoding="utf-8")
            adapter = cls(hf_factory=lambda _p: _FakeHfTokenizer())
            spec = {
                "requested_model": "4-carbon",
                "canonical_model": "4-carbon",
                "backends": ("hf_tokenizer", "heuristic"),
                "tokenizer_path": str(hf_file),
            }
            res = adapter.countText("Alpha Beta", spec, include_spans=True)
            self.assertEqual(res.backend, "hf_tokenizer")
            self.assertEqual(res.token_count, 2)
            self.assertEqual(res.spans[1]["id"], 12)
            self.assertEqual((res.spans[1]["start"], res.spans[1]["end"]), (5, 10))

    def test_countText_tiktoken(self) -> None:
        """Count tokens and decode single-token bytes via injected tiktoken double."""
        cls = _adapterClass()
        adapter = cls(tiktoken_factory=lambda: _FakeTiktokenMod())
        spec = {
            "requested_model": "gpt-4o",
            "canonical_model": "gpt-4o",
            "backends": ("tiktoken", "heuristic"),
            "tiktoken_encoding": "o200k_base",
        }
        res = adapter.countText("foo bar", spec, include_spans=True)
        self.assertEqual(res.backend, "tiktoken")
        self.assertTrue(res.exact)
        self.assertEqual(res.token_count, 2)
        self.assertEqual(res.spans[0]["piece"], "foo")
        self.assertEqual(res.spans[1]["piece"], " bar")

    def test_countText_gemini(self) -> None:
        """Use workspace Gemini counter for fast counts and HF asset for spans."""
        cls = _adapterClass()
        with tempfile.TemporaryDirectory() as tmp:
            hf_file = Path(tmp).resolve() / "gemini_tokenizer.json"
            hf_file.write_text("{}", encoding="utf-8")
            adapter = cls(
                gemini_factory=lambda: _FakeGeminiCounter(),
                hf_factory=lambda _p: _FakeHfTokenizer(),
            )
            spec = {
                "requested_model": "4-carbon",
                "canonical_model": "4-carbon",
                "backends": ("gemini_offline", "heuristic"),
                "tokenizer_path": str(hf_file),
            }
            fast = adapter.countText("Alpha Beta", spec, include_spans=False)
            self.assertEqual(fast.backend, "gemini_offline")
            self.assertEqual(fast.token_count, 7)
            with_spans = adapter.countText("Alpha Beta", spec, include_spans=True)
            self.assertEqual(with_spans.backend, "hf_tokenizer")
            self.assertEqual(len(with_spans.spans), 2)

    def test_countText_fallback(self) -> None:
        """Degrade cleanly to heuristic with notes when tiktoken is absent."""
        cls = _adapterClass()

        def _missing(name: str):
            raise ModuleNotFoundError(name)

        adapter = cls(importer=_missing)
        spec = {
            "requested_model": "gpt-4o",
            "canonical_model": "gpt-4o",
            "backends": ("tiktoken", "heuristic"),
            "tiktoken_encoding": "o200k_base",
            "chars_per_token": 4.0,
        }
        res = adapter.countText("abcdefgh", spec, include_spans=True)
        self.assertEqual(res.backend, "heuristic")
        self.assertFalse(res.exact)
        self.assertEqual(res.token_count, 2)
        self.assertTrue(len(res.notes) >= 1)
        self.assertTrue(len(res.spans) >= 1)

    def test_countText_strict(self) -> None:
        """Raise RuntimeError in strict mode when no exact backend is available."""
        cls = _adapterClass()

        def _missing(name: str):
            raise ModuleNotFoundError(name)

        adapter = cls(importer=_missing)
        spec = {
            "requested_model": "gpt-4o",
            "canonical_model": "gpt-4o",
            "backends": ("tiktoken", "heuristic"),
            "tiktoken_encoding": "o200k_base",
        }
        with self.assertRaises(RuntimeError):
            adapter.countText("hello", spec, strict=True)

    def test_availableBackends(self) -> None:
        """Report backend availability without loading heavy ML libraries."""
        cls = _adapterClass()

        def _missing(name: str):
            raise ModuleNotFoundError(name)

        adapter = cls(importer=_missing, tiktoken_factory=lambda: _FakeTiktokenMod())
        status = adapter.availableBackends()
        self.assertTrue(status["heuristic"])
        self.assertTrue(status["tiktoken"])
        self.assertFalse(status["sentencepiece"])
        for heavy in cls.HEAVY_ML_MODULES:
            self.assertTrue(heavy not in sys.modules, f"Unexpected ML import: {heavy}")


if __name__ == "__main__":
    unittest.main()
