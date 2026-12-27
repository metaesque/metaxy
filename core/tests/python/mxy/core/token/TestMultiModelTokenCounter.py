"""Offline unit tests for mxy.core.token.MultiModelTokenCounter."""

import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path

from mxy.core import token  # GenAiTokenAdapter, LocalTokenizerAdapter, ModelRegistry, MultiModelTokenCounter


class _StubHfEncoding:
    """Minimal HF encoding stub for deterministic subword span tests."""

    def __init__(self, text: str) -> None:
        parts = text.split()
        self.ids = list(range(1, len(parts) + 1))
        self.tokens = parts
        self.offsets = []
        cursor = 0
        for part in parts:
            pos = text.find(part, cursor)
            self.offsets.append((pos, pos + len(part)))
            cursor = pos + len(part)


class _StubHfTokenizer:
    """Minimal HF Tokenizer double counting whitespace-separated words."""

    def encode(self, text: str, add_special_tokens: bool = False):
        return _StubHfEncoding(text)


class _StubTikEnc:
    """Minimal tiktoken encoding double counting 3-char chunks."""

    def encode(self, text: str, disallowed_special=()):
        if not text:
            return []
        return list(range(100, 100 + max(1, (len(text) + 2) // 3)))

    def decode_single_token_bytes(self, tid: int) -> bytes:
        return f"t{tid}".encode("utf-8")


class _StubTikMod:
    """Minimal tiktoken module double."""

    def get_encoding(self, _name: str):
        return _StubTikEnc()


class _StubOnlineModels:
    """Records online count_tokens invocations without touching the network."""

    def __init__(self, fixed: int = 31) -> None:
        self.fixed = fixed
        self.calls = []

    def count_tokens(self, model: str, contents: str):
        self.calls.append((model, contents))
        return {"total_tokens": self.fixed}


class _StubOnlineClient:
    """Minimal google.genai Client double."""

    def __init__(self, fixed: int = 31) -> None:
        self.models = _StubOnlineModels(fixed=fixed)


class TestMultiModelTokenCounter(unittest.TestCase):
    """Verify MultiModelTokenCounter discovery, comparison, tables, and receipts."""

    def _makeCounter(
        self,
        root: Path,
        allow_network: bool = False,
        online_calls: list = None,
    ):
        """Build a fully offline counter backed by deterministic stub adapters."""
        tok_file = root / "tasks" / "data" / ".tokenizers" / "gemini_tokenizer.json"
        tok_file.parent.mkdir(parents=True, exist_ok=True)
        tok_file.write_text("{}", encoding="utf-8")
        reg = token.ModelRegistry(projects_root=root, environ={})
        local = token.LocalTokenizerAdapter(
            gemini_factory=lambda: None,
            hf_factory=lambda _p: _StubHfTokenizer(),
            tiktoken_factory=lambda: _StubTikMod(),
        )
        client = _StubOnlineClient(fixed=31)
        if online_calls is not None:
            online_calls.append(client.models.calls)
        genai = token.GenAiTokenAdapter(
            allow_network=allow_network,
            environ={"GEMINI_API_KEY": "stub"},
            client_factory=lambda _k: client,
        )
        return token.MultiModelTokenCounter(
            registry=reg,
            local_adapter=local,
            genai_adapter=genai,
            allow_network=allow_network,
        )

    def test_isBinaryFile(self) -> None:
        """Detect NUL bytes as binary while accepting UTF-8 text files."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            txt = root / "note.txt"
            txt.write_text("hello caf\u00e9\n", encoding="utf-8")
            raw = root / "blob.bin"
            raw.write_bytes(b"\x89PNG\x00\x01\x02")
            self.assertFalse(token.MultiModelTokenCounter.isBinaryFile(txt))
            self.assertTrue(token.MultiModelTokenCounter.isBinaryFile(raw))

    def test_discoverFiles(self) -> None:
        """Prune hidden/build dirs, skip binaries, and apply glob filters."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            src = root / "proj"
            (src / ".git").mkdir(parents=True)
            (src / "__pycache__").mkdir(parents=True)
            (src / "sub").mkdir(parents=True)
            (src / ".git" / "config").write_text("ignore", encoding="utf-8")
            (src / "__pycache__" / "x.py").write_text("ignore", encoding="utf-8")
            a = src / "a.py"
            b = src / "sub" / "b.py"
            c = src / "c.md"
            d = src / "bin.py"
            a.write_text("print(1)\n", encoding="utf-8")
            b.write_text("print(2)\n", encoding="utf-8")
            c.write_text("# doc\n", encoding="utf-8")
            d.write_bytes(b"\x00binary")
            counter = self._makeCounter(root)
            found, skipped = counter.discoverFiles(
                [src], include_globs=["*.py"], exclude_globs=["sub/*"]
            )
            self.assertEqual(found, [a])
            reasons = {item["reason"] for item in skipped}
            self.assertTrue("binary" in reasons)
            self.assertTrue("excluded" in reasons)

    def test_countText_online(self) -> None:
        """Route to GenAiTokenAdapter only when allow_network=True."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            calls_ref = []
            offline_counter = self._makeCounter(root, allow_network=False, online_calls=calls_ref)
            res_off = offline_counter.countText("one two three", model="4-carbon")
            self.assertEqual(res_off.backend, "hf_tokenizer")
            self.assertEqual(res_off.token_count, 3)
            self.assertEqual(calls_ref[0], [])
            res_on = offline_counter.countText(
                "one two three", model="4-carbon", allow_network=True
            )
            self.assertEqual(res_on.backend, "google_genai")
            self.assertEqual(res_on.token_count, 31)
            self.assertEqual(len(calls_ref[0]), 1)

    def test_compareText(self) -> None:
        """Compare multiple models with aggregate totals and baseline deltas."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            counter = self._makeCounter(root)
            report = counter.compareText(
                "alpha beta gamma",
                models="4-carbon,gpt-4o",
                include_spans=True,
            )
            self.assertEqual(report["mode"], "compare")
            self.assertEqual(report["models"], ["4-carbon", "gpt-4o"])
            self.assertEqual(report["totals"]["4-carbon"].token_count, 3)
            self.assertEqual(report["totals"]["gpt-4o"].token_count, 6)
            self.assertEqual(report["deltas"]["gpt-4o"]["token_delta"], 3)

    def test_countTargets(self) -> None:
        """Combine stdin and directory files across multi-model comparison."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            docs = root / "docs"
            docs.mkdir()
            (docs / "one.txt").write_text("hello world", encoding="utf-8")
            (docs / "two.txt").write_text("foo bar baz", encoding="utf-8")
            counter = self._makeCounter(root)
            report = counter.countTargets(
                targets=[docs],
                models=["4-carbon", "gpt-4o"],
                stdin_text="piped input",
                include_spans=True,
            )
            self.assertEqual(report["file_count"], 3)
            self.assertEqual(report["totals"]["4-carbon"].token_count, 7)

    def test_renderTable(self) -> None:
        """Render comparison table and bounded subword span output."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            counter = self._makeCounter(root)
            report = counter.compareText(
                "one two three four",
                models="4-carbon,gpt-4o",
                include_spans=True,
            )
            rendered = counter.renderTable(
                report, show_tokens=True, max_tokens_shown=2
            )
            self.assertTrue(
                "Multi-Model Token Comparison" in rendered,
                f"Missing header in {len(rendered)}B (head={rendered[:120]!r})",
            )
            self.assertTrue(
                "Model Summary:" in rendered,
                f"Missing summary in {len(rendered)}B",
            )
            self.assertTrue(
                "2 more spans omitted" in rendered,
                f"Missing span cap note in {len(rendered)}B",
            )

    def test_writeReport(self) -> None:
        """Write JSON report atomically and verify SHA-256 receipt matches disk."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            counter = self._makeCounter(root)
            report = counter.compareText(
                "alpha beta", models="4-carbon,gpt-4o", include_spans=True
            )
            out_file = root / "out" / "report.json"
            receipt = counter.writeReport(
                out_file,
                report,
                as_json=True,
                show_tokens=True,
                max_tokens_shown=1,
            )
            raw = out_file.read_bytes()
            self.assertEqual(receipt["bytes_written"], len(raw))
            self.assertEqual(receipt["sha256"], hashlib.sha256(raw).hexdigest())
            self.assertTrue(receipt["exact"])
            parsed = json.loads(raw.decode("utf-8"))
            self.assertEqual(parsed["mode"], "compare")
            self.assertEqual(len(parsed["entries"][0]["results"]["4-carbon"]["spans"]), 1)
            line = counter.formatReceipt(receipt)
            self.assertTrue("[WROTE]" in line, f"Missing [WROTE] in {line!r}")

    def test_exports_lazy(self) -> None:
        """Verify mxy.core.token exports all five classes with zero ML imports."""
        expected = {
            "GenAiTokenAdapter",
            "LocalTokenizerAdapter",
            "ModelRegistry",
            "MultiModelTokenCounter",
            "TokenResult",
        }
        self.assertTrue(expected.issubset(set(token.__all__)))
        for heavy in token.LocalTokenizerAdapter.HEAVY_ML_MODULES:
            self.assertTrue(heavy not in sys.modules, f"Heavy ML imported: {heavy}")


if __name__ == "__main__":
    unittest.main()
