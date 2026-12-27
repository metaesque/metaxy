#!/usr/bin/env python3
"""Zero-CWD CLI to inspect PDF coordinates, render grids, and fill forms."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

_COMMON_PY = Path(__file__).resolve().parents[1] / "lib" / "python"
if _COMMON_PY.is_dir() and str(_COMMON_PY) not in sys.path:
    sys.path.insert(0, str(_COMMON_PY))

from mxy.core import pdf  # PdfFormFiller  # noqa: E402


def _bootstrapPath() -> None:
    """Ensure core/lib/python is present on sys.path without CWD reliance."""
    if _COMMON_PY.is_dir() and str(_COMMON_PY) not in sys.path:
        sys.path.insert(0, str(_COMMON_PY))


_bootstrap_path = _bootstrapPath


def buildParser() -> argparse.ArgumentParser:
    """Build CLI argument parser for inspecting, gridding, and filling PDFs."""
    parser = argparse.ArgumentParser(
        description=(
            "Inspect flat PDFs, stamp calibration grids, or fill "
            "JSON-configured PDF forms."
        )
    )
    parser.add_argument(
        "--input", "-i", type=Path, help="Input template PDF path."
    )
    parser.add_argument(
        "--spec", "-s", type=Path, help="JSON form specification path."
    )
    parser.add_argument(
        "--output", "-o", type=Path, help="Output completed PDF path."
    )
    parser.add_argument(
        "--inspect",
        type=Path,
        metavar="PDF",
        help="Dump extracted page dimensions, text anchors, and checkboxes.",
    )
    parser.add_argument(
        "--grid",
        type=Path,
        metavar="PDF",
        help="Generate a 25-pt coordinate calibration grid overlay.",
    )
    parser.add_argument(
        "--grid-step",
        type=float,
        default=25.0,
        help="Grid line spacing in points when --grid is used (default: 25.0).",
    )
    return parser


build_parser = buildParser


def main(argv: list[str] | None = None) -> int:
    """Execute zero-CWD fill_pdf CLI and return POSIX exit code."""
    _bootstrapPath()
    parser = buildParser()
    args = parser.parse_args(argv)
    filler_cls = pdf.PdfFormFiller

    if args.inspect is not None:
        filler = filler_cls.fromFile(args.inspect)
        print(json.dumps(filler.inspectDocument(), indent=2))
        return 0

    if args.grid is not None:
        if args.output is None:
            parser.error("--output is required when using --grid.")
        filler = filler_cls.fromFile(args.grid)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(filler.generateGridBytes(step=args.grid_step))
        print(f"Wrote calibration grid PDF: {args.output}")
        return 0

    if args.input is None or args.spec is None or args.output is None:
        parser.error(
            "--input, --spec, and --output are required to fill a PDF form."
        )

    filler = filler_cls.fromFile(args.input)
    spec = filler_cls.loadSpecJson(args.spec)
    completed_bytes = filler.fillFromSpec(spec)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(completed_bytes)
    print(f"Wrote completed PDF ({len(completed_bytes):,} bytes): {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
