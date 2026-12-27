"""Unit tests for mxy.core.workspace.GeminiTokenCounter (pure-Rust & fallback modes)."""

from concurrent.futures import ThreadPoolExecutor
import json
import sys
import tempfile
import unittest
import urllib.error
from pathlib import Path
from typing import Any, Dict, List, Tuple
from unittest import mock

from mxy.core import workspace


class _FakeEncoded:
    """Minimal stand-in for tokenizers.Encoding exposing an ids list."""

    def __init__(self, ids: List[int]) -> None:
        """Store synthetic token IDs."""
        self.ids = ids


class _FakeRustTokenizer:
    """Thread-safe stand-in verifying no_padding, no_truncation, and add_special_tokens=False."""

    def __init__(self) -> None:
        """Initialize call counters for padding, truncation, and encode."""
        self.no_padding_calls = 0
        self.no_truncation_calls = 0
        self.encode_calls: List[Tuple[str, bool]] = []

    def no_padding(self) -> None:
        """Record no_padding configuration."""
        self.no_padding_calls += 1

    def no_truncation(self) -> None:
        """Record no_truncation configuration."""
        self.no_truncation_calls += 1

    def encode(self, text: str, add_special_tokens: bool = True) -> _FakeEncoded:
        """Split text on whitespace and punctuation into deterministic token IDs."""
        self.encode_calls.append((text, add_special_tokens))
        if add_special_tokens:
            raise AssertionError("Expected add_special_tokens=False")
        pieces = [p for p in text.replace("\n", " ").split(" ") if p]
        return _FakeEncoded(list(range(len(pieces))))


class TestGeminiTokenCounter(unittest.TestCase):
    """Tests zero-PyTorch imports, Rust tokenizer caching, HF staging, REST, and byte fallback."""

    def tearDown(self) -> None:
        """Reset singleton state between test methods."""
        workspace.GeminiTokenCounter.resetSingleton()

    def test_countText_zero_torch_imports(self) -> None:
        """Confirm GeminiTokenCounter never imports torch or transformers."""
        gtc = workspace.GeminiTokenCounter
        blocked = {"torch": None, "transformers": None}
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            tok_file = (
                root / "tasks" / "data" / ".tokenizers" / "gemini_tokenizer.json"
            )
            tok_file.parent.mkdir(parents=True, exist_ok=True)
            tok_file.write_text('{"version": "1.0"}', encoding="utf-8")
            fake_tok = _FakeRustTokenizer()

            with mock.patch.dict(sys.modules, blocked):
                counter = gtc(
                    projects_root=root,
                    environ={},
                    tokenizer_loader=lambda _p: fake_tok,
                )
                count, source = counter.countText("hello clean room world")
                self.assertEqual(count, 4)
                self.assertEqual(source, gtc.SOURCE_RUST_TOKENIZER)
                self.assertIsNone(sys.modules.get("torch"))
                self.assertIsNone(sys.modules.get("transformers"))

    def test_countTokens_lazy_multithreaded(self) -> None:
        """Load Tokenizer once and execute countTokens thread-safely."""
        gtc = workspace.GeminiTokenCounter
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            tok_path = root / "custom_tokenizer.json"
            tok_path.write_text('{"model": "gemma4"}', encoding="utf-8")
            load_calls: List[str] = []
            fake_tok = _FakeRustTokenizer()

            def loader(p: str) -> _FakeRustTokenizer:
                load_calls.append(p)
                return fake_tok

            counter = gtc(
                projects_root=root,
                tokenizer_path=tok_path,
                environ={},
                tokenizer_loader=loader,
            )
            self.assertEqual(load_calls, [])

            self.assertEqual(
                counter.countText(""), (0, gtc.SOURCE_RUST_TOKENIZER)
            )
            self.assertEqual(len(load_calls), 1)
            self.assertEqual(fake_tok.no_padding_calls, 1)
            self.assertEqual(fake_tok.no_truncation_calls, 1)

            prompts = [f"alpha beta gamma {i}" for i in range(16)]
            with ThreadPoolExecutor(max_workers=4) as pool:
                results = list(pool.map(counter.countTokens, prompts))
            self.assertEqual(results, [4] * 16)
            self.assertEqual(counter.count_tokens("alpha beta"), 2)
            self.assertEqual(len(load_calls), 1)

    def test_countText_real_rust_wheel(self) -> None:
        """Exercise real tokenizers.Tokenizer.from_file when installed."""
        gtc = workspace.GeminiTokenCounter
        try:
            from tokenizers import Tokenizer  # type: ignore[import-untyped]
            from tokenizers.models import WordLevel  # type: ignore[import-untyped]
            from tokenizers.pre_tokenizers import Whitespace  # type: ignore[import-untyped]
        except ImportError:
            self.skipTest("Rust tokenizers wheel not installed")

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            vocab = {"[UNK]": 0, "hello": 1, "gemini": 2, "rust": 3}
            tok_obj = Tokenizer(WordLevel(vocab=vocab, unk_token="[UNK]"))
            tok_obj.pre_tokenizer = Whitespace()
            ws_tok = root / gtc.WORKSPACE_CACHE_REL
            ws_tok.parent.mkdir(parents=True, exist_ok=True)
            tok_obj.save(str(ws_tok))

            counter = gtc(
                projects_root=root,
                home_dir=root / "empty_home",
                environ={},
            )
            count, source = counter.countText("hello gemini rust")
            self.assertEqual(count, 3)
            self.assertEqual(source, gtc.SOURCE_RUST_TOKENIZER)

    def test_resolveTokenizerPath_and_cache(self) -> None:
        """Verify discoverHfTokenizerJson, resolve priority, & workspace stage."""
        gtc = workspace.GeminiTokenCounter
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            fake_home = root / "home"
            gemma3_snap = (
                fake_home
                / ".cache"
                / "huggingface"
                / "hub"
                / "models--google--gemma-3-4b"
                / "snapshots"
                / "abc111"
            )
            gemma4_snap = (
                fake_home
                / ".cache"
                / "huggingface"
                / "hub"
                / "models--google--gemma-4-27b-it"
                / "snapshots"
                / "def222"
            )
            gemma3_snap.mkdir(parents=True, exist_ok=True)
            gemma4_snap.mkdir(parents=True, exist_ok=True)
            (gemma3_snap / "tokenizer.json").write_text(
                '{"tier": "gemma3"}', encoding="utf-8"
            )
            (gemma4_snap / "tokenizer.json").write_text(
                '{"tier": "gemma4"}', encoding="utf-8"
            )

            self.assertEqual(
                gtc.discoverHfTokenizerJson(home_dir=fake_home, environ={}),
                gemma4_snap / "tokenizer.json",
            )
            hf_resolved = gtc.resolveTokenizerPath(
                projects_root=root, home_dir=fake_home, environ={}
            )
            self.assertEqual(hf_resolved, gemma4_snap / "tokenizer.json")

            staged = gtc.ensureWorkspaceCache(
                projects_root=root, home_dir=fake_home, environ={}
            )
            expected_ws = root / gtc.WORKSPACE_CACHE_REL
            self.assertEqual(staged, expected_ws)
            self.assertEqual(
                json.loads(expected_ws.read_text(encoding="utf-8"))["tier"],
                "gemma4",
            )

            staged_again = gtc.ensure_workspace_cache(
                projects_root=root, home_dir=root / "missing_home", environ={}
            )
            self.assertEqual(staged_again, expected_ws)

            env_tok = root / "env_tok.json"
            env_tok.write_text('{"tier": "env"}', encoding="utf-8")
            self.assertEqual(
                gtc.resolveTokenizerPath(
                    projects_root=root,
                    home_dir=fake_home,
                    environ={gtc.ENV_TOKENIZER_PATH: str(env_tok)},
                ),
                env_tok,
            )

            exp_tok = root / "exp_tok.json"
            exp_tok.write_text('{"tier": "explicit"}', encoding="utf-8")
            self.assertEqual(
                gtc.resolve_tokenizer_path(
                    projects_root=root,
                    explicit_path=exp_tok,
                    home_dir=fake_home,
                    environ={gtc.ENV_TOKENIZER_PATH: str(env_tok)},
                ),
                exp_tok,
            )

    def test_estimateTokensFromBytes_fallback(self) -> None:
        """Fall back cleanly to estimateTokensFromBytes when tokenizer absent."""
        gtc = workspace.GeminiTokenCounter
        self.assertEqual(gtc.estimateTokensFromBytes("", is_code=False), 0)
        self.assertEqual(gtc.estimateTokensFromBytes("a" * 40, is_code=False), 10)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            empty_home = root / "unseeded_home"
            self.assertIsNone(
                gtc.ensureWorkspaceCache(
                    projects_root=root, home_dir=empty_home, environ={}
                )
            )
            counter = gtc(
                projects_root=root, home_dir=empty_home, environ={}
            )
            self.assertEqual(
                counter.countText(""), (0, gtc.SOURCE_BYTES_ESTIMATE)
            )
            prose_cnt, prose_src = counter.countText("a" * 40, is_code=False)
            code_cnt, code_src = counter.count_text("a" * 40, is_code=True)
            self.assertEqual(prose_cnt, 10)
            self.assertEqual(prose_src, gtc.SOURCE_BYTES_ESTIMATE)
            self.assertEqual(code_cnt, 12)
            self.assertEqual(code_src, gtc.SOURCE_BYTES_ESTIMATE)

    def test_countTurnParts_and_countBatch(self) -> None:
        """Verify countTurnParts, countBatch, and injectable REST fallback."""
        gtc = workspace.GeminiTokenCounter
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            tok_path = root / "tok.json"
            tok_path.write_text('{"ok": true}', encoding="utf-8")
            fake_tok = _FakeRustTokenizer()

            seen_requests: List[Tuple[str, Dict[str, Any], Dict[str, str]]] = []

            def fake_post(
                url: str, body: bytes, headers: Dict[str, str], _timeout: float
            ) -> bytes:
                payload = json.loads(body.decode("utf-8"))
                seen_requests.append((url, payload, headers))
                txt = payload["contents"][0]["parts"][0]["text"]
                return json.dumps(
                    {"totalTokens": len(txt.split()) * 10}
                ).encode("utf-8")

            counter = gtc(
                projects_root=root,
                tokenizer_path=tok_path,
                environ={"GEMINI_API_KEY": "test-key-123"},
                tokenizer_loader=lambda _p: fake_tok,
                http_post_fn=fake_post,
            )

            parts = counter.countTurnParts(
                prompt_text="one two",
                thinking_text="three four five",
                response_text="six",
            )
            self.assertEqual(
                parts,
                {
                    "prompt_tokens": 2,
                    "thinking_tokens": 3,
                    "response_tokens": 1,
                    "total_tokens": 6,
                    "token_count_source": gtc.SOURCE_RUST_TOKENIZER,
                },
            )

            batch_res = counter.countBatch(["alpha beta", "", "gamma"])
            self.assertEqual(batch_res["counts"], [2, 0, 1])
            self.assertEqual(batch_res["total_tokens"], 3)
            self.assertEqual(
                batch_res["token_count_source"], gtc.SOURCE_RUST_TOKENIZER
            )

            online_cnt, online_src = counter.countText(
                "alpha beta gamma", prefer_online=True, model="gemini-2.5-pro"
            )
            self.assertEqual(online_cnt, 30)
            self.assertEqual(online_src, gtc.SOURCE_REST_API)
            self.assertEqual(len(seen_requests), 1)
            self.assertEqual(seen_requests[0][2]["x-goog-api-key"], "test-key-123")

            failing_counter = gtc(
                projects_root=root,
                tokenizer_path=tok_path,
                environ={"GEMINI_API_KEY": "test-key-123"},
                tokenizer_loader=lambda _p: fake_tok,
                http_post_fn=lambda *_a: (_ for _ in ()).throw(
                    urllib.error.URLError("offline")
                ),
            )
            fb_cnt, fb_src = failing_counter.countText(
                "alpha beta", prefer_online=True
            )
            self.assertEqual(fb_cnt, 2)
            self.assertEqual(fb_src, gtc.SOURCE_RUST_TOKENIZER)

    def test_getDefault_and_resetSingleton(self) -> None:
        """Verify getDefault returns singleton until resetSingleton clears it."""
        gtc = workspace.GeminiTokenCounter
        first = gtc.getDefault()
        second = gtc.get_default()
        self.assertIs(first, second)
        gtc.resetSingleton()
        third = gtc.getDefault()
        self.assertIsNot(first, third)


if __name__ == "__main__":
    unittest.main()
