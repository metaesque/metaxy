"""Offline Seatbelt tests for zero-CWD core/bin/count_tokens.py CLI."""

import hashlib
import importlib.util
import io
import json
import os
import tempfile
import unittest
from pathlib import Path

from mxy.core import token  # GenAiTokenAdapter, LocalTokenizerAdapter, ModelRegistry, MultiModelTokenCounter
from mxy.core import workspace  # BaseWorkspacePaths


def _loadCliModule():
    """Load core/bin/count_tokens.py via zero-CWD workspace root anchor."""
    root = workspace.BaseWorkspacePaths.resolveWorkspaceRoot(
        anchor_file=Path(__file__)
    )
    cli_path = root / "core" / "bin" / "count_tokens.py"
    spec = importlib.util.spec_from_file_location("wmc_count_tokens_cli", cli_path)
    mod = importlib.util.module_from_spec(spec)
    assert spec is not None and spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


class _FakePipeStream(io.StringIO):
    """Non-TTY StringIO stream simulating piped stdin."""

    def isatty(self) -> bool:
        return False


class _FakeTtyStream(io.StringIO):
    """TTY StringIO stream simulating interactive terminal with no pipe."""

    def isatty(self) -> bool:
        return True


class _StubHfEncoding:
    """Minimal HF encoding stub splitting on whitespace."""

    def __init__(self, text: str) -> None:
        parts = text.split()
        self.ids = list(range(10, 10 + len(parts)))
        self.tokens = parts
        self.offsets = []
        pos = 0
        for part in parts:
            idx = text.find(part, pos)
            self.offsets.append((idx, idx + len(part)))
            pos = idx + len(part)


class _StubHfTokenizer:
    """Minimal HF Tokenizer double for offline CLI tests."""

    def encode(self, text: str, add_special_tokens: bool = False):
        return _StubHfEncoding(text)


class _StubTikEnc:
    """Minimal tiktoken encoding double counting 4-char chunks."""

    def encode(self, text: str, disallowed_special=()):
        if not text:
            return []
        return list(range(200, 200 + max(1, (len(text) + 3) // 4)))

    def decode_single_token_bytes(self, tid: int) -> bytes:
        return f"tk{tid}".encode("utf-8")


class _StubTikMod:
    """Minimal tiktoken module double."""

    def get_encoding(self, _name: str):
        return _StubTikEnc()


class TestCountTokensCli(unittest.TestCase):
    """Verify count_tokens.py flags, stdin, receipts, and zero-CWD execution."""

    def _makeStubCounter(self, root: Path):
        """Construct an offline MultiModelTokenCounter with deterministic stubs."""
        tok_file = root / "tasks" / "data" / ".tokenizers" / "gemini_tokenizer.json"
        tok_file.parent.mkdir(parents=True, exist_ok=True)
        tok_file.write_text("{}", encoding="utf-8")
        reg = token.ModelRegistry(projects_root=root, environ={})
        local = token.LocalTokenizerAdapter(
            gemini_factory=lambda: None,
            hf_factory=lambda _p: _StubHfTokenizer(),
            tiktoken_factory=lambda: _StubTikMod(),
        )
        genai = token.GenAiTokenAdapter(allow_network=False, environ={})
        return token.MultiModelTokenCounter(
            registry=reg,
            local_adapter=local,
            genai_adapter=genai,
            allow_network=False,
        )

    def test_buildParser(self) -> None:
        """Verify CLI parser defaults and zero-backtick help text."""
        cli = _loadCliModule()
        parser = cli.buildParser()
        help_text = parser.format_help()
        self.assertTrue("`" not in help_text, "CLI help must not contain backticks")
        args = parser.parse_args(["--compare-models", "4-carbon,gpt-4o", "--show-tokens"])
        self.assertEqual(args.compare_models, "4-carbon,gpt-4o")
        self.assertTrue(args.show_tokens)
        self.assertFalse(args.online)

    def test_main_compare(self) -> None:
        """Compare multiple models on a directory and render spans and JSON."""
        cli = _loadCliModule()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            src = root / "docs"
            src.mkdir()
            (src / "a.txt").write_text("one two three four", encoding="utf-8")
            counter = self._makeStubCounter(root)
            out = io.StringIO()
            err = io.StringIO()
            rc = cli.main(
                [
                    "--compare-models",
                    "4-carbon,gpt-4o",
                    "--show-tokens",
                    "--max-tokens-shown",
                    "2",
                    "--json",
                    str(src),
                ],
                stdin_stream=_FakeTtyStream(),
                stdout_stream=out,
                stderr_stream=err,
                counter=counter,
            )
            self.assertEqual(rc, 0)
            payload = json.loads(out.getvalue())
            self.assertEqual(payload["mode"], "compare")
            self.assertEqual(payload["totals"]["4-carbon"]["token_count"], 4)
            spans = payload["entries"][0]["results"]["4-carbon"]["spans"]
            self.assertEqual(len(spans), 2)

    def test_main_stdin(self) -> None:
        """Read piped stdin automatically and support explicit hyphen target."""
        cli = _loadCliModule()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            counter = self._makeStubCounter(root)
            out_pipe = io.StringIO()
            rc_pipe = cli.main(
                ["--model", "4-carbon", "--json"],
                stdin_stream=_FakePipeStream("alpha beta gamma"),
                stdout_stream=out_pipe,
                stderr_stream=io.StringIO(),
                counter=counter,
            )
            self.assertEqual(rc_pipe, 0)
            data_pipe = json.loads(out_pipe.getvalue())
            self.assertEqual(data_pipe["totals"]["4-carbon"]["token_count"], 3)

            out_dash = io.StringIO()
            rc_dash = cli.main(
                ["--model", "4-carbon", "-"],
                stdin_stream=_FakePipeStream("delta epsilon"),
                stdout_stream=out_dash,
                stderr_stream=io.StringIO(),
                counter=counter,
            )
            self.assertEqual(rc_dash, 0)
            text_dash = out_dash.getvalue()
            self.assertTrue("<stdin>" in text_dash, f"Missing <stdin> in {text_dash!r}")

    def test_main_output(self) -> None:
        """Write -o report atomically and verify SHA-256 receipt matches file."""
        cli = _loadCliModule()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            sample = root / "sample.md"
            sample.write_text("hello world from hays", encoding="utf-8")
            dest = root / "reports" / "tokens.txt"
            counter = self._makeStubCounter(root)
            out = io.StringIO()
            rc = cli.main(
                [
                    "--compare-models",
                    "4-carbon,gpt-4o",
                    "--show-tokens",
                    "-o",
                    str(dest),
                    str(sample),
                ],
                stdin_stream=_FakeTtyStream(),
                stdout_stream=out,
                stderr_stream=io.StringIO(),
                counter=counter,
            )
            self.assertEqual(rc, 0)
            self.assertTrue(dest.is_file())
            raw = dest.read_bytes()
            sha12 = hashlib.sha256(raw).hexdigest()[:12]
            receipt_line = out.getvalue()
            self.assertTrue(
                f"sha256:{sha12}" in receipt_line,
                f"Expected sha256:{sha12} in {receipt_line!r}",
            )

    def test_main_zerocwd(self) -> None:
        """Execute cleanly from an unrelated temp CWD using real offline fallback."""
        cli = _loadCliModule()
        orig_cwd = os.getcwd()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            sample = root / "note.txt"
            sample.write_text("zero cwd verification text", encoding="utf-8")
            out = io.StringIO()
            err = io.StringIO()
            try:
                os.chdir(str(root))
                rc = cli.main(
                    ["--model", "gpt-4o", "--backend", "heuristic", "--json", str(sample)],
                    stdin_stream=_FakeTtyStream(),
                    stdout_stream=out,
                    stderr_stream=err,
                )
            finally:
                os.chdir(orig_cwd)
            self.assertEqual(rc, 0)
            payload = json.loads(out.getvalue())
            self.assertEqual(payload["totals"]["gpt-4o"]["backend"], "heuristic")
            self.assertFalse(payload["totals"]["gpt-4o"]["exact"])

    def test_main_strict(self) -> None:
        """Fail closed with exit code 1 when strict mode cannot find exact backend."""
        cli = _loadCliModule()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            reg = token.ModelRegistry(projects_root=root, environ={})
            local = token.LocalTokenizerAdapter(
                importer=lambda _m: (_ for _ in ()).throw(ModuleNotFoundError(_m)),
                gemini_factory=lambda: None,
            )
            counter = token.MultiModelTokenCounter(
                registry=reg,
                local_adapter=local,
                genai_adapter=token.GenAiTokenAdapter(allow_network=False, environ={}),
            )
            out = io.StringIO()
            err = io.StringIO()
            rc = cli.main(
                ["--model", "gpt-4o", "--strict", "-"],
                stdin_stream=_FakePipeStream("hello"),
                stdout_stream=out,
                stderr_stream=err,
                counter=counter,
            )
            self.assertEqual(rc, 1)
            self.assertTrue("[ERROR]" in err.getvalue())

    def test_main_list(self) -> None:
        """List built-in canonical models via --list-models --json."""
        cli = _loadCliModule()
        out = io.StringIO()
        rc = cli.main(
            ["--list-models", "--json"],
            stdin_stream=_FakeTtyStream(),
            stdout_stream=out,
            stderr_stream=io.StringIO(),
        )
        self.assertEqual(rc, 0)
        payload = json.loads(out.getvalue())
        self.assertTrue("4-carbon" in payload["models"])
        self.assertTrue("gpt-4o" in payload["models"])

    def test_main_exports(self) -> None:
        """Keep mxy.core.token exports bound as classes after CLI load."""
        _loadCliModule()
        for name in (
            "MultiModelTokenCounter",
            "TokenResult",
            "ModelRegistry",
            "LocalTokenizerAdapter",
            "GenAiTokenAdapter",
        ):
            attr = getattr(token, name)
            self.assertIsInstance(attr, type, f"Expected class for token.{name}")


if __name__ == "__main__":
    unittest.main()
