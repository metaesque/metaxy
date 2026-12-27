#!/usr/bin/env python3
"""Zero-CWD CLI for multi-model offline and opt-in online token counting."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, List, Optional, Sequence, TextIO, Tuple

_PROJECTS_ROOT = Path(__file__).resolve().parents[2]
_COMMON_LIB = _PROJECTS_ROOT / "core" / "lib" / "python"
if _COMMON_LIB.is_dir() and str(_COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(_COMMON_LIB))

from mxy.core import token  # MultiModelTokenCounter, TokenResult  # noqa: E402
from mxy.core import workspace  # BaseWorkspacePaths  # noqa: E402


def configureUtf8Streams() -> None:
    """Reconfigure stdout and stderr to UTF-8 with safe error replacement."""
    for stream in (sys.stdout, sys.stderr):
        reconfig = getattr(stream, "reconfigure", None)
        if callable(reconfig):
            try:
                reconfig(encoding="utf-8", errors="replace")
            except (OSError, ValueError):
                pass


def buildParser() -> argparse.ArgumentParser:
    """Build zero-CWD argument parser with backtick-free help descriptions."""
    parser = argparse.ArgumentParser(
        description=(
            "Count tokens across files, directories, and stdin using offline "
            "Gemini/SentencePiece/HF/tiktoken adapters or opt-in google-genai."
        )
    )
    parser.add_argument(
        "targets",
        nargs="*",
        help="Files, directories, or '-' for stdin (defaults to piped stdin).",
    )
    parser.add_argument(
        "--model",
        default=token.MultiModelTokenCounter.DEFAULT_MODEL,
        help="Single model alias or tokenizer file path (default: 4-carbon).",
    )
    parser.add_argument(
        "--compare-models",
        default=None,
        help="Comma-separated model list for side-by-side comparison matrix.",
    )
    parser.add_argument(
        "--backend",
        default=None,
        help=(
            "Force a specific backend (gemini_offline, hf_tokenizer, "
            "sentencepiece, tiktoken, google_genai, heuristic)."
        ),
    )
    parser.add_argument(
        "--tokenizer-path",
        default=None,
        help="Explicit local .model or tokenizer.json file path.",
    )
    parser.add_argument(
        "--online",
        action="store_true",
        help="Opt in to online google.genai count_tokens API calls.",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Fail closed when no exact tokenizer backend is available.",
    )
    parser.add_argument(
        "--show-tokens",
        action="store_true",
        help="Include subword token spans with IDs and character offsets.",
    )
    parser.add_argument(
        "--max-tokens-shown",
        type=int,
        default=token.TokenResult.DEFAULT_MAX_SPANS,
        help="Maximum subword spans displayed per input (default: 64).",
    )
    parser.add_argument(
        "--glob",
        action="append",
        default=[],
        help="Repeatable include glob filter for directory walks (e.g. *.py).",
    )
    parser.add_argument(
        "--exclude",
        action="append",
        default=[],
        help="Repeatable exclude glob filter for directory walks.",
    )
    parser.add_argument(
        "--no-recursive",
        action="store_true",
        help="Disable recursive descent when scanning directory targets.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Emit machine-readable JSON output.",
    )
    parser.add_argument(
        "-o",
        "--output",
        default=None,
        help="Write rendered output atomically to path and print SHA receipt.",
    )
    parser.add_argument(
        "--projects-root",
        default=None,
        help="Explicit PROJECTS_ROOT override for .tokenizers discovery.",
    )
    parser.add_argument(
        "--list-models",
        action="store_true",
        help="List canonical built-in model identifiers and exit.",
    )
    return parser


def resolveInputs(
    raw_targets: Sequence[str],
    stdin_stream: TextIO,
) -> Tuple[List[str], Optional[str]]:
    """Separate path targets from explicit hyphen or piped stdin text."""
    targets = [str(item) for item in raw_targets if str(item) != "-"]
    wants_stdin = "-" in raw_targets
    if not raw_targets:
        is_tty = getattr(stdin_stream, "isatty", None)
        if callable(is_tty) and not is_tty():
            wants_stdin = True
    stdin_text = stdin_stream.read() if wants_stdin else None
    return (targets, stdin_text)


def emitError(
    message: str,
    as_json: bool,
    err_stream: TextIO,
    out_stream: TextIO,
) -> int:
    """Emit structured JSON or stderr error text and return exit code 1."""
    if as_json:
        print(json.dumps({"ok": False, "error": message}, indent=2), file=out_stream)
    else:
        print(f"[ERROR] {message}", file=err_stream)
    return 1


def main(
    argv: Optional[Sequence[str]] = None,
    stdin_stream: Optional[TextIO] = None,
    stdout_stream: Optional[TextIO] = None,
    stderr_stream: Optional[TextIO] = None,
    counter: Optional[Any] = None,
) -> int:
    """Execute zero-CWD token counting CLI across files, dirs, and stdin."""
    if stdout_stream is None and stderr_stream is None:
        configureUtf8Streams()
    in_s = sys.stdin if stdin_stream is None else stdin_stream
    out_s = sys.stdout if stdout_stream is None else stdout_stream
    err_s = sys.stderr if stderr_stream is None else stderr_stream

    parser = buildParser()
    args = parser.parse_args(argv)
    resolved_root = (
        Path(args.projects_root).expanduser().resolve()
        if args.projects_root
        else workspace.BaseWorkspacePaths.resolveWorkspaceRoot(
            anchor_file=Path(__file__)
        )
    )
    active_counter = counter or token.MultiModelTokenCounter(
        projects_root=resolved_root,
        allow_network=bool(args.online),
    )

    if args.list_models:
        models = active_counter.registry.listModels()
        if args.json:
            print(json.dumps({"models": models}, indent=2), file=out_s)
        else:
            print("\n".join(models), file=out_s)
        return 0

    targets, stdin_text = resolveInputs(args.targets, in_s)
    if not targets and stdin_text is None:
        return emitError(
            "No input files, directories, or piped stdin provided.",
            bool(args.json),
            err_s,
            out_s,
        )

    models_arg = args.compare_models if args.compare_models else args.model
    try:
        report = active_counter.countTargets(
            targets=targets,
            models=models_arg,
            stdin_text=stdin_text,
            backend=args.backend,
            tokenizer_path=args.tokenizer_path,
            allow_network=bool(args.online),
            include_spans=bool(args.show_tokens),
            strict=bool(args.strict),
            recursive=not bool(args.no_recursive),
            include_globs=args.glob,
            exclude_globs=args.exclude,
        )
        if args.output:
            receipt = active_counter.writeReport(
                args.output,
                report,
                as_json=bool(args.json),
                show_tokens=bool(args.show_tokens),
                max_tokens_shown=max(0, int(args.max_tokens_shown)),
            )
            if args.json:
                print(json.dumps(receipt, indent=2), file=out_s)
            else:
                print(active_counter.formatReceipt(receipt), file=out_s)
            return 0
        if args.json:
            payload = active_counter.toJsonPayload(
                report,
                include_spans=bool(args.show_tokens),
                max_tokens_shown=(
                    max(0, int(args.max_tokens_shown))
                    if args.show_tokens
                    else None
                ),
            )
            print(json.dumps(payload, indent=2), file=out_s)
        else:
            rendered = active_counter.renderTable(
                report,
                show_tokens=bool(args.show_tokens),
                max_tokens_shown=max(0, int(args.max_tokens_shown)),
            )
            print(rendered, file=out_s)
        return 0
    except (OSError, PermissionError, RuntimeError, ValueError) as exc:
        return emitError(str(exc), bool(args.json), err_s, out_s)


if __name__ == "__main__":
    raise SystemExit(main())
