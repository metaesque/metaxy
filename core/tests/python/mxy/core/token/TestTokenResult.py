"""Unit tests for mxy.core.token.TokenResult."""

import importlib
import unittest

from mxy.core import token  # TokenResult


def _tokenResultClass():
    """Resolve TokenResult class via package export or direct module load."""
    cls = getattr(token, "TokenResult", None)
    if isinstance(cls, type):
        return cls
    return importlib.import_module("mxy.core.token.TokenResult").TokenResult


class TestTokenResult(unittest.TestCase):
    """Verify TokenResult metrics, span formatting, serialization, and sums."""

    def test_textMetrics(self) -> None:
        """Compute exact char, UTF-8 byte, and line counts including Unicode."""
        tr_cls = _tokenResultClass()
        self.assertEqual(tr_cls.textMetrics(""), (0, 0, 0))
        self.assertEqual(tr_cls.textMetrics("hello\nworld"), (11, 11, 2))
        chars, utf8_b, lines = tr_cls.textMetrics("caf\u00e9\n")
        self.assertEqual((chars, utf8_b, lines), (5, 6, 1))

    def test_escapeDisplay(self) -> None:
        """Render whitespace, SentencePiece marker, and control chars safely."""
        tr_cls = _tokenResultClass()
        self.assertEqual(tr_cls.escapeDisplay("\u2581hello\n\t\r\x07"), "_hello\\n\\t\\r\\x07")

    def test_normalizeSpan(self) -> None:
        """Normalize legacy span aliases into canonical integer and text keys."""
        tr_cls = _tokenResultClass()
        span = tr_cls.normalizeSpan(
            {"token_id": 42, "piece": "\u2581hi", "char_start": 0, "char_end": 2},
            default_index=3,
        )
        self.assertEqual(span["index"], 3)
        self.assertEqual(span["id"], 42)
        self.assertEqual(span["display"], "_hi")
        self.assertEqual(span["start"], 0)
        self.assertEqual(span["end"], 2)
        self.assertEqual(span["utf8_bytes"], len("\u2581hi".encode("utf-8")))

    def test_charsPerToken(self) -> None:
        """Return rounded chars per token and 0.0 when token_count is zero."""
        tr_cls = _tokenResultClass()
        res = tr_cls("4-carbon", "4-carbon", "gemini_offline", 4, char_count=15)
        self.assertEqual(res.charsPerToken(), 3.75)
        zero = tr_cls("4-carbon", "4-carbon", "gemini_offline", 0, char_count=0)
        self.assertEqual(zero.charsPerToken(), 0.0)

    def test_bytesPerToken(self) -> None:
        """Return rounded bytes per token and 0.0 when token_count is zero."""
        tr_cls = _tokenResultClass()
        res = tr_cls("gpt-4o", "gpt-4o", "tiktoken", 5, utf8_bytes=22)
        self.assertEqual(res.bytesPerToken(), 4.4)
        zero = tr_cls("gpt-4o", "gpt-4o", "tiktoken", 0, utf8_bytes=0)
        self.assertEqual(zero.bytesPerToken(), 0.0)

    def test_toDict_roundtrip(self) -> None:
        """Round-trip TokenResult through toDict and fromDict with span caps."""
        tr_cls = _tokenResultClass()
        spans = [
            {"id": 1, "piece": "alpha", "start": 0, "end": 5},
            {"id": 2, "piece": " beta", "start": 5, "end": 10},
        ]
        orig = tr_cls(
            model="4-carbon",
            canonical_model="4-carbon",
            backend="hf_tokenizer",
            token_count=2,
            exact=True,
            char_count=10,
            utf8_bytes=10,
            line_count=1,
            source="sample.txt",
            spans=spans,
            tokenizer_path="/tmp/tok.json",
            notes=["offline"],
        )
        capped = orig.toDict(include_spans=True, max_spans=1)
        self.assertEqual(len(capped["spans"]), 1)
        self.assertTrue(capped["spans_truncated"])
        self.assertEqual(capped["spans_total"], 2)
        rebuilt = tr_cls.fromDict(orig.toDict(include_spans=True))
        self.assertEqual(rebuilt.token_count, 2)
        self.assertEqual(rebuilt.source, "sample.txt")
        self.assertEqual(len(rebuilt.spans), 2)

    def test_formatSpans(self) -> None:
        """Format subword spans with bounded truncation footer."""
        tr_cls = _tokenResultClass()
        res = tr_cls(
            "4-carbon",
            "4-carbon",
            "hf_tokenizer",
            3,
            spans=[
                {"id": 10, "piece": "a", "start": 0, "end": 1},
                {"id": 11, "piece": "\n", "start": 1, "end": 2},
                {"id": 12, "piece": "b", "start": 2, "end": 3},
            ],
        )
        rendered = res.formatSpans(max_tokens=2)
        self.assertTrue("id=10" in rendered, f"Missing id=10 in {rendered!r}")
        self.assertTrue("'\\n'" in rendered, f"Missing newline escape in {rendered!r}")
        self.assertTrue("1 more spans omitted" in rendered, f"Missing cap note in {rendered!r}")

    def test_formatSummary(self) -> None:
        """Format single-line summary distinguishing exact and estimated counts."""
        tr_cls = _tokenResultClass()
        est = tr_cls(
            "gpt-4o",
            "gpt-4o",
            "heuristic",
            12,
            exact=False,
            char_count=48,
            utf8_bytes=48,
            line_count=2,
            source="doc.md",
        )
        line = est.formatSummary()
        self.assertTrue("doc.md" in line, f"Missing source in {line!r}")
        self.assertTrue("est]" in line, f"Missing est marker in {line!r}")

    def test_aggregate(self) -> None:
        """Aggregate totals and propagate exact=False when any input is estimated."""
        tr_cls = _tokenResultClass()
        a = tr_cls("gpt-4o", "gpt-4o", "tiktoken", 10, True, 40, 40, 2, "a.txt")
        b = tr_cls("gpt-4o", "gpt-4o", "heuristic", 5, False, 20, 22, 1, "b.txt", notes=["fallback"])
        total = tr_cls.aggregate([a, b], source="<all>")
        self.assertEqual(total.token_count, 15)
        self.assertEqual(total.char_count, 60)
        self.assertEqual(total.utf8_bytes, 62)
        self.assertEqual(total.line_count, 3)
        self.assertFalse(total.exact)
        self.assertEqual(total.notes, ("fallback",))

    def test_init_invalid(self) -> None:
        """Reject empty model, empty backend, and negative counts."""
        tr_cls = _tokenResultClass()
        with self.assertRaises(ValueError):
            tr_cls("", "x", "heuristic", 1)
        with self.assertRaises(ValueError):
            tr_cls("x", "x", "", 1)
        with self.assertRaises(ValueError):
            tr_cls("x", "x", "heuristic", -1)


if __name__ == "__main__":
    unittest.main()
