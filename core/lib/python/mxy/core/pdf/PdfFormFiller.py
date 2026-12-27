"""High-level pypdf form filler with values separation, signature matting, and schedules."""

from __future__ import annotations

from io import BytesIO
import json
from pathlib import Path
import re
from typing import Any

from pypdf import PdfWriter
from pypdf.generic import ArrayObject, NameObject

from .PdfDocumentReader import PdfDocumentReader
from .PdfFontMetrics import PdfFontMetrics
from .PdfPageBuilder import PdfPageBuilder
from .PdfPngSignatureCodec import PdfPngSignatureCodec
from .PdfStreamPainter import PdfStreamPainter


class PdfFormFiller:
    """Applies JSON values, stepped underline overlays, checkmarks, signatures, and schedules."""

    _RE_PLACEHOLDER = re.compile(r"\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}")
    _WORKSPACE_ROOT = Path(__file__).resolve().parents[6]

    def __init__(self, pdf_bytes: bytes) -> None:
        """Bind an in-memory PDF template via PdfDocumentReader."""
        self.reader = PdfDocumentReader(pdf_bytes)

    @classmethod
    def fromFile(cls, pdf_path: Path | str) -> PdfFormFiller:
        """Load a PDF template from disk."""
        return cls(Path(pdf_path).read_bytes())

    @staticmethod
    def loadSpecJson(spec_path: Path | str) -> dict[str, Any]:
        """Parse a UTF-8 JSON form specification and attach _spec_dir."""
        resolved_path = Path(spec_path).resolve()
        data = json.loads(resolved_path.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            data.setdefault("_spec_dir", str(resolved_path.parent))
        return data

    def inspectDocument(self) -> dict[str, Any]:
        """Return page count, AcroForm map, text lines, rules, and boxes."""
        total = self.reader.pageCount()
        return {
            "page_count": total,
            "acroform_fields": self.reader.getAcroformFields(),
            "pages": [
                self.reader.extractPageLayout(i + 1) for i in range(total)
            ],
        }

    def generateGridBytes(self, step: float = 25.0) -> bytes:
        """Return PDF bytes with a coordinate ruler grid on every page."""
        pages = self.reader.getPages()
        overlays: dict[int, bytes] = {}
        for idx, page in enumerate(pages, start=1):
            mb = page["media_box"]
            painter = PdfStreamPainter()
            painter.drawCalibrationGrid(
                width=mb[2] - mb[0], height=mb[3] - mb[1], step=step
            )
            overlays[idx] = painter.toBytes()
        return self._renderOutputPdf(
            overlays=overlays,
            page_images={},
            schedule_pages=[],
            acroform_fields={},
            flatten_widgets=False,
        )

    def fillFromSpec(self, spec: dict[str, Any]) -> bytes:
        """Interpolate values and apply text, checkboxes, signatures, & pages."""
        resolved = self._interpolateSpec(spec)
        values = resolved.get("values", {})
        spec_dir = Path(resolved.get("_spec_dir", self._WORKSPACE_ROOT))
        total = self.reader.pageCount()
        layouts = {
            i + 1: self.reader.extractPageLayout(i + 1) for i in range(total)
        }
        painters: dict[int, PdfStreamPainter] = {}
        page_images: dict[int, list[dict[str, Any]]] = {}
        default_rgb = tuple(resolved.get("ink_rgb", [0.05, 0.16, 0.36]))

        for field in resolved.get("fields", []):
            pnum = int(field["page"])
            val_key = field.get("value_key")
            text = str(
                values.get(val_key, "") if val_key else field.get("text", "")
            ).strip()
            if pnum not in layouts or not text:
                continue
            painter = painters.setdefault(pnum, PdfStreamPainter())
            self._paintTextField(
                painter, field, text, layouts[pnum], default_rgb
            )

        for cb in resolved.get("checkboxes", []):
            pnum = int(cb["page"])
            val_key = cb.get("value_key")
            choice = str(
                values.get(val_key, "") if val_key else cb.get("choice", "")
            ).strip()
            if pnum not in layouts or not choice:
                continue
            painter = painters.setdefault(pnum, PdfStreamPainter())
            bx, by, bw, bh, draw_frame = self._resolveCheckboxBox(
                cb, choice, layouts[pnum]
            )
            painter.drawCheckmark(bx, by, bw, bh, draw_frame=draw_frame)

        for idx, sig in enumerate(resolved.get("signatures", []), start=1):
            self._applySignatureEntry(
                idx, sig, values, spec_dir, layouts, painters, page_images
            )

        overlays = {pnum: p.toBytes() for pnum, p in painters.items()}
        acro_fields = dict(resolved.get("acroform_fields", {}))
        flatten = bool(resolved.get("flatten_widgets", not bool(acro_fields)))
        return self._renderOutputPdf(
            overlays=overlays,
            page_images=page_images,
            schedule_pages=resolved.get("schedule_pages", []),
            acroform_fields=acro_fields,
            flatten_widgets=flatten,
        )

    def _applySignatureEntry(
        self,
        idx: int,
        sig: dict[str, Any],
        values: dict[str, Any],
        spec_dir: Path,
        layouts: dict[int, dict[str, Any]],
        painters: dict[int, PdfStreamPainter],
        page_images: dict[int, list[dict[str, Any]]],
    ) -> None:
        """Load, matte, scale, and place one PNG signature XObject entry."""
        pnum = int(sig["page"])
        if pnum not in layouts:
            return
        val_key = sig.get("value_key")
        raw_path = str(
            values.get(val_key, "") if val_key else sig.get("image_path", "")
        ).strip()
        if not raw_path:
            return
        img_path = self._resolveAssetPath(raw_path, spec_dir)
        if not img_path.is_file():
            if sig.get("optional", False):
                return
            raise FileNotFoundError(f"Signature PNG not found: {img_path}")
        decoded = PdfPngSignatureCodec.loadSignatureXobject(
            img_path,
            auto_transparent_bg=bool(sig.get("auto_transparent_bg", True)),
            auto_trim=bool(sig.get("auto_trim", True)),
        )
        sx, sy, slot_w = self._resolveSignatureOrigin(sig, layouts[pnum])
        max_w = min(float(sig.get("max_width", 170.0)), slot_w)
        max_h = float(sig.get("max_height", 34.0))
        draw_w, draw_h = PdfPngSignatureCodec.fitBoxPreservingAspect(
            int(decoded["width"]), int(decoded["height"]), max_w, max_h
        )
        xobj_name = f"ImSig{idx}"
        decoded["name"] = xobj_name
        page_images.setdefault(pnum, []).append(decoded)
        painters.setdefault(pnum, PdfStreamPainter()).drawImage(
            xobj_name, sx, sy, draw_w, draw_h
        )

    @classmethod
    def _resolveAssetPath(cls, raw_path: str, spec_dir: Path) -> Path:
        """Resolve a signature asset path against workspace root or spec_dir."""
        cand = Path(raw_path)
        if cand.is_absolute():
            return cand
        ws_cand = cls._WORKSPACE_ROOT / cand
        if ws_cand.is_file():
            return ws_cand
        spec_cand = spec_dir / cand
        return spec_cand if spec_cand.is_file() else ws_cand

    @staticmethod
    def _resolveSignatureOrigin(
        sig: dict[str, Any], layout: dict[str, Any]
    ) -> tuple[float, float, float]:
        """Resolve lower-left (x, y) and available width for a signature."""
        dip = float(sig.get("baseline_dip", 3.5))
        dx = float(sig.get("dx", 8.0))
        anchor = str(sig.get("anchor", "")).strip().lower()
        matched = (
            next(
                (ln for ln in layout["lines"] if anchor in ln["text"].lower()),
                None,
            )
            if anchor
            else None
        )
        if matched is not None:
            inline_u = next(
                (
                    u
                    for u in layout.get("underlines", [])
                    if abs(u["y"] - matched["y"]) <= 5.0
                    and u["x1"] > matched["x1"] + 20.0
                ),
                None,
            )
            if inline_u is not None:
                sx = max(inline_u["x0"] + 2.0, matched["x1"] + dx)
                return sx, inline_u["y"] - dip, max(inline_u["x1"] - sx, 80.0)
            return (
                matched["x1"] + dx,
                matched["y"] - dip,
                float(sig.get("max_width", 170.0)),
            )
        return (
            float(sig.get("x", 110.0)),
            float(sig.get("y", 207.0)),
            float(sig.get("max_width", 170.0)),
        )

    @classmethod
    def _interpolateSpec(cls, spec: dict[str, Any]) -> dict[str, Any]:
        """Interpolate {{key}} placeholders from spec['values'] recursively."""
        values = {str(k): str(v) for k, v in spec.get("values", {}).items()}
        if not values:
            return spec

        def sub(node: Any) -> Any:
            if isinstance(node, str):
                return cls._RE_PLACEHOLDER.sub(
                    lambda m: values.get(m.group(1), m.group(0)), node
                )
            if isinstance(node, list):
                return [sub(item) for item in node]
            if isinstance(node, dict):
                return {k: sub(v) for k, v in node.items()}
            return node

        cloned = dict(spec)
        for key in (
            "fields",
            "checkboxes",
            "signatures",
            "schedule_pages",
            "acroform_fields",
        ):
            if key in cloned:
                cloned[key] = sub(cloned[key])
        return cloned

    def _paintTextField(
        self,
        painter: PdfStreamPainter,
        field: dict[str, Any],
        text: str,
        layout: dict[str, Any],
        default_rgb: tuple[Any, ...],
    ) -> None:
        """Resolve field slots and draw slotted WinAnsi text onto painter."""
        font_size = float(field.get("font_size", 9.0))
        min_font_size = float(field.get("min_font_size", 7.6))
        bold = bool(field.get("bold", False))
        rgb = tuple(field.get("rgb", default_rgb))
        slots = self._resolveFieldSlots(field, layout)
        painter.drawSlottedText(
            text,
            slots=slots,
            font_size=font_size,
            min_font_size=min_font_size,
            bold=bold,
            rgb=(float(rgb[0]), float(rgb[1]), float(rgb[2])),
        )

    @classmethod
    def _resolveFieldSlots(
        cls, field: dict[str, Any], layout: dict[str, Any]
    ) -> list[dict[str, float]]:
        """Resolve explicit, underline-discovered, or fallback text slots."""
        if isinstance(field.get("slots"), list) and field["slots"]:
            return [
                {"x": float(s["x"]), "y": float(s["y"]), "w": float(s["w"])}
                for s in field["slots"]
            ]
        anchor = str(field.get("anchor", "")).strip().lower()
        matched = (
            next(
                (ln for ln in layout["lines"] if anchor in ln["text"].lower()),
                None,
            )
            if anchor
            else None
        )
        if matched is not None and field.get("mode", "underlines") != "manual":
            discovered = cls._discoverUnderlineSlots(field, matched, layout)
            if discovered:
                return discovered
        return cls._fallbackSlots(field, matched)

    @staticmethod
    def _discoverUnderlineSlots(
        field: dict[str, Any],
        matched: dict[str, Any],
        layout: dict[str, Any],
    ) -> list[dict[str, float]]:
        """Discover inline and stepped horizontal underline slots below anchor."""
        underlines = layout.get("underlines", [])
        if not underlines:
            return []
        dx = float(field.get("dx", 6.0))
        lift = float(field.get("baseline_lift", 2.2))
        min_x = float(field.get("min_x", 0.0))
        stop_anchor = str(field.get("stop_before_anchor", "")).strip().lower()
        stop_line = (
            next(
                (
                    ln
                    for ln in layout["lines"]
                    if stop_anchor in ln["text"].lower()
                ),
                None,
            )
            if stop_anchor
            else None
        )
        stop_y = (stop_line["y"] + 11.0) if stop_line is not None else 36.0
        slots: list[dict[str, float]] = []

        if field.get("placement", "auto") != "below":
            inline_u = next(
                (
                    u
                    for u in underlines
                    if abs(u["y"] - matched["y"]) <= 5.0
                    and u["x1"] > matched["x1"] + 24.0
                ),
                None,
            )
            if inline_u is not None:
                sx = max(inline_u["x0"] + 1.5, matched["x1"] + dx, min_x)
                sw = inline_u["x1"] - sx - 2.0
                if sw >= 45.0:
                    slots.append(
                        {
                            "x": round(sx, 2),
                            "y": round(inline_u["y"] + lift, 2),
                            "w": round(sw, 2),
                        }
                    )

        max_lines = int(
            field.get("max_lines", 1 if slots and not stop_anchor else 6)
        )
        below_u = [u for u in underlines if stop_y < u["y"] < matched["y"] - 5.0]
        for u in sorted(below_u, key=lambda item: (-item["y"], item["x0"])):
            if len(slots) >= max_lines:
                break
            slots.append(
                {
                    "x": round(u["x0"] + 1.5, 2),
                    "y": round(u["y"] + lift, 2),
                    "w": round(u["w"] - 3.0, 2),
                }
            )

        extra = int(field.get("extra_lines_below", 0))
        step = float(field.get("line_height", 14.4))
        full_x = float(field.get("continuation_x", 54.0))
        full_w = float(field.get("continuation_width", 520.0))
        for _ in range(extra):
            if len(slots) >= max_lines:
                break
            last_y = slots[-1]["y"] if slots else (matched["y"] + lift)
            cand_y = round(last_y - step, 2)
            if cand_y <= stop_y + lift:
                break
            slots.append({"x": full_x, "y": cand_y, "w": full_w})
        return slots

    @staticmethod
    def _fallbackSlots(
        field: dict[str, Any], matched: dict[str, Any] | None
    ) -> list[dict[str, float]]:
        """Synthesize uniform or stepped line slots when no underlines exist."""
        max_w = float(field.get("max_width", 420.0))
        step = float(field.get("line_height", 13.5))
        count = int(field.get("max_lines", 3))
        dx = float(field.get("dx", 8.0))
        dy = float(field.get("dy", 0.0))
        if matched is None:
            bx, by = float(field.get("x", 72.0)), float(field.get("y", 700.0))
            return [
                {"x": bx, "y": by - i * step, "w": max_w} for i in range(count)
            ]
        if field.get("placement") == "below":
            bx = float(field.get("x", matched["x0"] + dx))
            drop = abs(dy) if dy != 0.0 else 13.5
            by = matched["y"] - drop
            return [
                {"x": bx, "y": by - i * step, "w": max_w} for i in range(count)
            ]
        sx = max(matched["x1"] + dx, float(field.get("min_x", 0.0)))
        sy = matched["y"] + dy
        cont_x = float(field.get("continuation_x", matched["x0"]))
        cont_w = float(field.get("continuation_width", max_w))
        first_w = (
            max(float(field.get("right_x", 575.0)) - sx, 80.0)
            if "max_width" not in field
            else max_w
        )
        out = [{"x": sx, "y": sy, "w": first_w}]
        for i in range(1, count):
            out.append({"x": cont_x, "y": sy - i * step, "w": cont_w})
        return out

    def _renderOutputPdf(
        self,
        overlays: dict[int, bytes],
        page_images: dict[int, list[dict[str, Any]]],
        schedule_pages: list[dict[str, Any]],
        acroform_fields: dict[str, Any],
        flatten_widgets: bool = False,
    ) -> bytes:
        """Clone base PDF, merge stream overlays, append schedules, & write."""
        writer = PdfWriter(clone_from=self.reader.pypdf_reader)
        if acroform_fields and self.reader.getAcroformFields():
            for page in writer.pages:
                writer.update_page_form_field_values(
                    page, acroform_fields, auto_regenerate=False
                )
        elif flatten_widgets:
            self._stripFormWidgets(writer)

        page_infos = self.reader.getPages()
        for pnum, stream_bytes in overlays.items():
            if 1 <= pnum <= len(writer.pages):
                page_mb = page_infos[pnum - 1]["media_box"]
                w, h = page_mb[2] - page_mb[0], page_mb[3] - page_mb[1]
                ov_page = PdfPageBuilder.buildStreamPage(
                    stream_bytes,
                    width=w,
                    height=h,
                    images=page_images.get(pnum),
                )
                writer.pages[pnum - 1].merge_page(ov_page, over=True)

        base_mb = (
            page_infos[0]["media_box"]
            if page_infos
            else [0.0, 0.0, 612.0, 792.0]
        )
        sw, sh = base_mb[2] - base_mb[0], base_mb[3] - base_mb[1]
        for s_spec in schedule_pages:
            s_bytes = PdfStreamPainter.renderSchedulePage(
                s_spec, width=sw, height=sh
            )
            writer.add_page(
                PdfPageBuilder.buildStreamPage(s_bytes, width=sw, height=sh)
            )

        out = BytesIO()
        writer.write(out)
        return out.getvalue()

    @staticmethod
    def _stripFormWidgets(writer: PdfWriter) -> None:
        """Remove /AcroForm and /Widget annotations when flattening forms."""
        if NameObject("/AcroForm") in writer._root_object:
            del writer._root_object[NameObject("/AcroForm")]
        for page in writer.pages:
            if NameObject("/Annots") not in page:
                continue
            kept = [
                annot_ref
                for annot_ref in page[NameObject("/Annots")]
                if annot_ref.get_object().get("/Subtype") != "/Widget"
            ]
            if kept:
                page[NameObject("/Annots")] = ArrayObject(kept)
            else:
                del page[NameObject("/Annots")]

    @staticmethod
    def _resolveCheckboxBox(
        cb: dict[str, Any], choice: str, layout: dict[str, Any]
    ) -> tuple[float, float, float, float, bool]:
        """Locate target checkbox box coordinates for Yes/No or custom choice."""
        choice_idx = 0 if choice.lower() in ("yes", "0", "true") else 1
        anchor = str(cb.get("anchor", "")).strip().lower()
        matched = (
            next(
                (ln for ln in layout["lines"] if anchor in ln["text"].lower()),
                None,
            )
            if anchor
            else None
        )
        if matched is not None:
            ly = matched["y"]
            near = [b for b in layout["checkboxes"] if abs(b["y"] - ly) <= 24.0]
            if len(near) >= 2:
                best_y = min(near, key=lambda b: abs(b["y"] - ly))["y"]
                row = sorted(
                    [b for b in near if abs(b["y"] - best_y) <= 4.5],
                    key=lambda b: b["x"],
                )
                if len(row) >= 2:
                    picked = row[min(choice_idx, len(row) - 1)]
                    return (
                        picked["x"],
                        picked["y"],
                        picked["w"],
                        picked["h"],
                        False,
                    )
            word = "yes" if choice_idx == 0 else "no"
            for sp in matched.get("spans", []):
                idx = sp["text"].lower().find(word)
                if idx >= 0:
                    off = PdfFontMetrics.measureTextPt(
                        sp["text"][:idx], sp.get("font_size", 10.0)
                    )
                    return sp["x0"] + off - 12.0, ly - 1.0, 9.0, 9.0, True
        size = float(cb.get("size", 9.0))
        return (
            float(cb.get("x", 300.0)),
            float(cb.get("y", 400.0)),
            size,
            size,
            bool(cb.get("draw_frame", False)),
        )

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    from_file = fromFile
    load_spec_json = loadSpecJson
    inspect_document = inspectDocument
    generate_grid_bytes = generateGridBytes
    fill_from_spec = fillFromSpec
    _apply_signature_entry = _applySignatureEntry
    _resolve_asset_path = _resolveAssetPath
    _resolve_signature_origin = _resolveSignatureOrigin
    _interpolate_spec = _interpolateSpec
    _paint_text_field = _paintTextField
    _resolve_field_slots = _resolveFieldSlots
    _discover_underline_slots = _discoverUnderlineSlots
    _fallback_slots = _fallbackSlots
    _render_output_pdf = _renderOutputPdf
    _strip_form_widgets = _stripFormWidgets
    _resolve_checkbox_box = _resolveCheckboxBox
