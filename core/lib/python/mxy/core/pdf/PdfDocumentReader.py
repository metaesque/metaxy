"""pypdf-powered PDF layout inspector for text, underlines, and checkboxes."""

from __future__ import annotations

from io import BytesIO
import re
from typing import Any

from pypdf import PdfReader

from .PdfFontMetrics import PdfFontMetrics


class PdfDocumentReader:
    """Extracts page boxes, AcroForm fields, text lines, rules, and boxes."""

    _CHECKBOX_CHARS = {
        "\u2610",
        "\u2611",
        "\u2612",
        "\u25a1",
        "\u25fb",
        "\uf06f",
        "\uf0a8",
    }

    def __init__(self, pdf_bytes: bytes) -> None:
        """Validate %PDF- header and initialize an in-memory pypdf PdfReader."""
        if not pdf_bytes.startswith(b"%PDF-"):
            raise ValueError(
                "Input bytes do not begin with a valid %PDF- header."
            )
        self.pdf_bytes = pdf_bytes
        self.pypdf_reader = PdfReader(BytesIO(pdf_bytes))

    def pageCount(self) -> int:
        """Return total number of pages in the PDF."""
        return len(self.pypdf_reader.pages)

    def getAcroformFields(self) -> dict[str, Any]:
        """Return simplified AcroForm field name to value and type mapping."""
        raw_fields = self.pypdf_reader.get_fields() or {}
        return {
            str(name): {
                "field_type": str(field_obj.get("/FT", "")),
                "value": (
                    str(field_obj.get("/V", "")) if "/V" in field_obj else None
                ),
            }
            for name, field_obj in raw_fields.items()
        }

    def getPages(self) -> list[dict[str, Any]]:
        """Return ordered page descriptors with 1-based numbers and MediaBoxes."""
        out: list[dict[str, Any]] = []
        for idx, page in enumerate(self.pypdf_reader.pages, start=1):
            mb = page.mediabox
            out.append(
                {
                    "page_number": idx,
                    "media_box": [
                        round(float(mb.left), 2),
                        round(float(mb.bottom), 2),
                        round(float(mb.right), 2),
                        round(float(mb.top), 2),
                    ],
                }
            )
        return out

    def extractPageLayout(self, page_number: int) -> dict[str, Any]:
        """Extract merged text lines, underlines, and checkboxes for a page."""
        total = self.pageCount()
        if page_number < 1 or page_number > total:
            raise IndexError(
                f"Page {page_number} out of range (1..{total})."
            )
        page = self.pypdf_reader.pages[page_number - 1]
        mb = page.mediabox
        media_box = [
            round(float(mb.left), 2),
            round(float(mb.bottom), 2),
            round(float(mb.right), 2),
            round(float(mb.top), 2),
        ]
        spans: list[dict[str, Any]] = []
        boxes: list[dict[str, float]] = []
        underlines: list[dict[str, float]] = []
        path_state: dict[str, Any] = {"cur": None, "segs": []}

        def on_op(
            op: bytes, args: list[Any], cm: list[float], _tm: list[float]
        ) -> None:
            self._handlePathOp(op, args, cm, path_state, boxes, underlines)

        def on_text(
            text: str,
            cm: list[float],
            tm: list[float],
            _font_dict: Any,
            font_size: float,
        ) -> None:
            self._recordVisitorText(text, cm, tm, font_size, spans, boxes)

        page.extract_text(visitor_operand_before=on_op, visitor_text=on_text)
        return {
            "page_number": page_number,
            "media_box": media_box,
            "lines": self._mergeSpansIntoLines(spans),
            "underlines": self._dedupeUnderlines(underlines),
            "checkboxes": self._dedupeBoxes(boxes),
        }

    @classmethod
    def _handlePathOp(
        cls,
        op: bytes,
        args: list[Any],
        cm: list[float],
        path_state: dict[str, Any],
        boxes: list[dict[str, float]],
        underlines: list[dict[str, float]],
    ) -> None:
        """Track move, line, stroke, and rectangle PDF graphics operators."""
        if op == b"m" and len(args) >= 2:
            try:
                path_state["cur"] = cls._transformPoint(
                    cm, float(args[0]), float(args[1])
                )
            except (TypeError, ValueError):
                path_state["cur"] = None
        elif op == b"l" and len(args) >= 2 and path_state["cur"] is not None:
            try:
                nxt = cls._transformPoint(cm, float(args[0]), float(args[1]))
                cx, cy = path_state["cur"]
                path_state["segs"].append((cx, cy, nxt[0], nxt[1]))
                path_state["cur"] = nxt
            except (TypeError, ValueError):
                pass
        elif op in (b"S", b"s", b"B", b"b"):
            for x0, y0, x1, y1 in path_state["segs"]:
                if abs(y1 - y0) <= 1.5 and abs(x1 - x0) >= 45.0:
                    lx, rx = min(x0, x1), max(x0, x1)
                    underlines.append(
                        {
                            "x0": lx,
                            "x1": rx,
                            "y": (y0 + y1) / 2.0,
                            "w": rx - lx,
                        }
                    )
            path_state["segs"].clear()
            path_state["cur"] = None
        elif op in (b"f", b"F", b"f*", b"n"):
            path_state["segs"].clear()
            path_state["cur"] = None
        elif op == b"re" and len(args) >= 4:
            cls._recordRectElement(args, cm, boxes, underlines)

    @classmethod
    def _recordRectElement(
        cls,
        args: list[Any],
        cm: list[float],
        boxes: list[dict[str, float]],
        underlines: list[dict[str, float]],
    ) -> None:
        """Classify a PDF rectangle operator as a checkbox box or underline."""
        try:
            rx, ry, rw, rh = [float(x) for x in args[-4:]]
        except (TypeError, ValueError):
            return
        ux, uy = cls._transformPoint(cm, rx, ry)
        ux2, uy2 = cls._transformPoint(cm, rx + rw, ry + rh)
        bw, bh = abs(ux2 - ux), abs(uy2 - uy)
        if 5.0 <= bw <= 18.0 and 5.0 <= bh <= 18.0 and abs(bw - bh) <= 3.5:
            boxes.append(
                {"x": min(ux, ux2), "y": min(uy, uy2), "w": bw, "h": bh}
            )
        elif bh <= 2.2 and bw >= 45.0:
            lx, rx_pt = min(ux, ux2), max(ux, ux2)
            underlines.append(
                {"x0": lx, "x1": rx_pt, "y": (uy + uy2) / 2.0, "w": bw}
            )

    @classmethod
    def _recordVisitorText(
        cls,
        text: str,
        cm: list[float],
        tm: list[float],
        font_size: float,
        spans: list[dict[str, Any]],
        boxes: list[dict[str, float]],
    ) -> None:
        """Record extracted text spans and Unicode ballot-box glyph bounds."""
        if not text:
            return
        ux, uy = cls._transformPoint(cm, float(tm[4]), float(tm[5]))
        tm_scale = abs(float(tm[0])) if abs(float(tm[0])) > 0.01 else 1.0
        cm_scale = max(abs(float(cm[0])), abs(float(cm[3])), 0.01)
        eff_size = max(
            abs(float(font_size or 10.0)) * tm_scale * cm_scale, 4.0
        )
        for idx, ch in enumerate(text):
            if ch in cls._CHECKBOX_CHARS:
                bx = ux + idx * eff_size * 0.52
                boxes.append(
                    {
                        "x": bx,
                        "y": uy,
                        "w": eff_size * 0.85,
                        "h": eff_size * 0.85,
                    }
                )
        cleaned = "".join(" " if ch in cls._CHECKBOX_CHARS else ch for ch in text)
        stripped = cleaned.replace("\r", " ").replace("\n", " ").strip()
        if stripped:
            est_w = PdfFontMetrics.measureTextPt(stripped, eff_size * 0.96)
            spans.append(
                {
                    "text": stripped,
                    "x0": round(ux, 2),
                    "y": round(uy, 2),
                    "x1": round(ux + est_w, 2),
                    "font_size": round(eff_size, 2),
                }
            )

    @staticmethod
    def _transformPoint(
        m: list[float], x: float, y: float
    ) -> tuple[float, float]:
        """Apply a 6-element PDF affine transformation matrix to (x, y)."""
        return (
            x * float(m[0]) + y * float(m[2]) + float(m[4]),
            x * float(m[1]) + y * float(m[3]) + float(m[5]),
        )

    @staticmethod
    def _mergeSpansIntoLines(
        spans: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        """Cluster horizontal text spans sharing baseline y into lines."""
        if not spans:
            return []
        clusters: list[list[dict[str, Any]]] = []
        for sp in sorted(spans, key=lambda s: (-s["y"], s["x0"])):
            if clusters and abs(clusters[-1][0]["y"] - sp["y"]) <= 2.8:
                clusters[-1].append(sp)
            else:
                clusters.append([sp])
        lines: list[dict[str, Any]] = []
        for grp in clusters:
            grp.sort(key=lambda s: s["x0"])
            parts: list[str] = []
            prev_x1: float | None = None
            for s in grp:
                if prev_x1 is not None and s["x0"] - prev_x1 > 3.5:
                    if not parts[-1].endswith(" ") and not s["text"].startswith(
                        " "
                    ):
                        parts.append(" ")
                parts.append(s["text"])
                prev_x1 = max(prev_x1 or 0.0, s["x1"])
            joined = re.sub(r"\s+", " ", "".join(parts)).strip()
            if joined:
                lines.append(
                    {
                        "text": joined,
                        "x0": grp[0]["x0"],
                        "y": round(sum(s["y"] for s in grp) / len(grp), 2),
                        "x1": max(s["x1"] for s in grp),
                        "spans": grp,
                    }
                )
        return lines

    @staticmethod
    def _dedupeUnderlines(
        underlines: list[dict[str, float]],
    ) -> list[dict[str, float]]:
        """Deduplicate overlapping horizontal underline segments."""
        unique: list[dict[str, float]] = []
        for u in sorted(underlines, key=lambda item: (-item["y"], item["x0"])):
            if not any(
                abs(e["y"] - u["y"]) < 2.5 and abs(e["x0"] - u["x0"]) < 4.0
                for e in unique
            ):
                unique.append(
                    {
                        "x0": round(u["x0"], 2),
                        "x1": round(u["x1"], 2),
                        "y": round(u["y"], 2),
                        "w": round(u["w"], 2),
                    }
                )
        return unique

    @staticmethod
    def _dedupeBoxes(
        boxes: list[dict[str, float]],
    ) -> list[dict[str, float]]:
        """Deduplicate overlapping checkbox rectangle candidates."""
        unique: list[dict[str, float]] = []
        for b in sorted(boxes, key=lambda item: (-item["y"], item["x"])):
            if not any(
                abs(u["x"] - b["x"]) < 3.0 and abs(u["y"] - b["y"]) < 3.0
                for u in unique
            ):
                unique.append(
                    {
                        "x": round(b["x"], 2),
                        "y": round(b["y"], 2),
                        "w": round(b["w"], 2),
                        "h": round(b["h"], 2),
                    }
                )
        return unique

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    page_count = pageCount
    get_acroform_fields = getAcroformFields
    get_pages = getPages
    extract_page_layout = extractPageLayout
    _handle_path_op = _handlePathOp
    _record_rect_element = _recordRectElement
    _record_visitor_text = _recordVisitorText
    _transform_point = _transformPoint
    _merge_spans_into_lines = _mergeSpansIntoLines
    _dedupe_underlines = _dedupeUnderlines
    _dedupe_boxes = _dedupeBoxes
