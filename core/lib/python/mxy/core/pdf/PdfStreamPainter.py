"""Builds PDF page content streams for slotted text, checkmarks, and grids."""

from __future__ import annotations

from typing import Any

from .PdfFontMetrics import PdfFontMetrics


class PdfStreamPainter:
    """Generates PDF graphics, image XObject placements, and text streams."""

    FONT_REGULAR = "/F_WMC_REG"
    FONT_BOLD = "/F_WMC_BOLD"

    def __init__(self) -> None:
        """Initialize an isolated PDF graphics-state operator buffer."""
        self._ops: list[str] = ["q"]

    def drawText(
        self,
        text: str,
        x: float,
        y: float,
        font_size: float = 9.5,
        bold: bool = False,
        rgb: tuple[float, float, float] = (0.05, 0.16, 0.36),
    ) -> None:
        """Draw a single line of WinAnsi text at user-space coordinates."""
        if not text:
            return
        font_name = self.FONT_BOLD if bold else self.FONT_REGULAR
        r, g, b = rgb
        escaped = PdfFontMetrics.escapePdfLiteral(text)
        self._ops.append(
            f"BT {r:.3f} {g:.3f} {b:.3f} rg {font_name} {font_size:.2f} Tf "
            f"1 0 0 1 {x:.2f} {y:.2f} Tm {escaped} Tj ET"
        )

    def drawSlottedText(
        self,
        text: str,
        slots: list[dict[str, float]],
        font_size: float = 9.0,
        min_font_size: float = 7.6,
        bold: bool = False,
        rgb: tuple[float, float, float] = (0.05, 0.16, 0.36),
    ) -> float:
        """Fit and draw text across variable-width line slots; return final y."""
        chosen_size, placed = PdfFontMetrics.fitIntoSlots(
            text,
            slots,
            font_size=font_size,
            min_font_size=min_font_size,
            bold=bold,
        )
        last_y = slots[0]["y"] if slots else 0.0
        for sx, sy, line_txt in placed:
            self.drawText(
                line_txt, sx, sy, font_size=chosen_size, bold=bold, rgb=rgb
            )
            last_y = sy
        return last_y

    def drawWrappedText(
        self,
        text: str,
        x: float,
        y_top: float,
        max_width: float,
        font_size: float = 9.0,
        line_height: float | None = None,
        bold: bool = False,
        max_lines: int | None = None,
        rgb: tuple[float, float, float] = (0.05, 0.16, 0.36),
    ) -> float:
        """Draw uniform-width wrapped text starting at y_top; return final y."""
        step = (
            line_height
            if line_height is not None
            else round(font_size * 1.26, 2)
        )
        if max_lines is not None and max_lines > 0:
            slots = [
                {"x": x, "y": y_top - i * step, "w": max_width}
                for i in range(max_lines)
            ]
            return self.drawSlottedText(
                text,
                slots,
                font_size=font_size,
                min_font_size=7.6,
                bold=bold,
                rgb=rgb,
            )
        lines = PdfFontMetrics.wrapText(text, max_width, font_size, bold=bold)
        cur_y = y_top
        for idx, line in enumerate(lines):
            cur_y = y_top - idx * step
            if line:
                self.drawText(
                    line, x, cur_y, font_size=font_size, bold=bold, rgb=rgb
                )
        return cur_y

    def drawImage(
        self, xobject_name: str, x: float, y: float, w: float, h: float
    ) -> None:
        """Place an embedded PDF image XObject at (x, y) scaled to (w, h)."""
        name = (
            xobject_name if xobject_name.startswith("/") else f"/{xobject_name}"
        )
        self._ops.append(
            f"q {w:.2f} 0 0 {h:.2f} {x:.2f} {y:.2f} cm {name} Do Q"
        )

    def drawCheckmark(
        self,
        x: float,
        y: float,
        w: float = 9.0,
        h: float = 9.0,
        draw_frame: bool = False,
        rgb: tuple[float, float, float] = (0.03, 0.18, 0.44),
    ) -> None:
        """Draw a bold, high-contrast vector checkmark inside box (x, y, w, h)."""
        r, g, b = rgb
        if draw_frame:
            self._ops.append(
                f"q 0.90 w {r:.3f} {g:.3f} {b:.3f} RG "
                f"{x:.2f} {y:.2f} {w:.2f} {h:.2f} re S Q"
            )
        x1, y1 = x + w * 0.15, y + h * 0.52
        x2, y2 = x + w * 0.41, y + h * 0.18
        x3, y3 = x + w * 0.88, y + h * 0.85
        self._ops.append(
            f"q 1.95 w 1 J 1 j {r:.3f} {g:.3f} {b:.3f} RG "
            f"{x1:.2f} {y1:.2f} m {x2:.2f} {y2:.2f} l {x3:.2f} {y3:.2f} l S Q"
        )

    def drawFilledRect(
        self,
        x: float,
        y: float,
        w: float,
        h: float,
        rgb: tuple[float, float, float],
    ) -> None:
        """Draw a solid filled rectangle at (x, y, w, h)."""
        r, g, b = rgb
        self._ops.append(
            f"q {r:.3f} {g:.3f} {b:.3f} rg "
            f"{x:.2f} {y:.2f} {w:.2f} {h:.2f} re f Q"
        )

    def drawRule(
        self,
        x0: float,
        y0: float,
        x1: float,
        y1: float,
        width: float = 0.6,
        rgb: tuple[float, float, float] = (0.72, 0.76, 0.82),
    ) -> None:
        """Draw a stroked line segment from (x0, y0) to (x1, y1)."""
        r, g, b = rgb
        self._ops.append(
            f"q {width:.2f} w {r:.3f} {g:.3f} {b:.3f} RG "
            f"{x0:.2f} {y0:.2f} m {x1:.2f} {y1:.2f} l S Q"
        )

    def drawCalibrationGrid(
        self, width: float = 612.0, height: float = 792.0, step: float = 25.0
    ) -> None:
        """Overlay a coordinate ruler grid for visual layout verification."""
        x = 0.0
        while x <= width:
            major = int(round(x)) % 100 == 0
            self.drawRule(
                x,
                0.0,
                x,
                height,
                width=0.55 if major else 0.22,
                rgb=(0.82, 0.35, 0.35) if major else (0.78, 0.84, 0.92),
            )
            if int(round(x)) % 50 == 0 and x > 0:
                lbl = f"x={int(round(x))}"
                self.drawText(
                    lbl, x + 1.5, 8.0, font_size=6.0, rgb=(0.75, 0.15, 0.15)
                )
                self.drawText(
                    lbl,
                    x + 1.5,
                    height - 12.0,
                    font_size=6.0,
                    rgb=(0.75, 0.15, 0.15),
                )
            x += step
        y = 0.0
        while y <= height:
            major = int(round(y)) % 100 == 0
            self.drawRule(
                0.0,
                y,
                width,
                y,
                width=0.55 if major else 0.22,
                rgb=(0.82, 0.35, 0.35) if major else (0.78, 0.84, 0.92),
            )
            if int(round(y)) % 25 == 0 and 0 < y < height:
                self.drawText(
                    f"y={int(round(y))}",
                    4.0,
                    y + 1.5,
                    font_size=6.0,
                    rgb=(0.75, 0.15, 0.15),
                )
            y += step

    @classmethod
    def renderSchedulePage(
        cls,
        page_spec: dict[str, Any],
        width: float = 612.0,
        height: float = 792.0,
    ) -> bytes:
        """Render a standalone corporate schedule page to PDF stream bytes."""
        painter = cls()
        margin_x = 46.0
        usable_w = width - 2 * margin_x
        painter.drawFilledRect(
            0.0, height - 58.0, width, 58.0, (0.06, 0.17, 0.32)
        )
        painter.drawText(
            page_spec.get("header", "SUPPLEMENTAL COMPLIANCE SCHEDULE"),
            margin_x,
            height - 26.0,
            font_size=10.8,
            bold=True,
            rgb=(1.0, 1.0, 1.0),
        )
        painter.drawText(
            page_spec.get("subheader", ""),
            margin_x,
            height - 43.0,
            font_size=8.2,
            bold=False,
            rgb=(0.82, 0.90, 0.98),
        )
        cur_y = height - 80.0
        for sec in page_spec.get("sections", []):
            heading = sec.get("heading", "")
            if heading:
                painter.drawText(
                    heading,
                    margin_x,
                    cur_y,
                    font_size=9.6,
                    bold=True,
                    rgb=(0.06, 0.17, 0.32),
                )
                painter.drawRule(
                    margin_x,
                    cur_y - 3.5,
                    width - margin_x,
                    cur_y - 3.5,
                    width=0.5,
                )
                cur_y -= 15.5
            for para in sec.get("paragraphs", []):
                cur_y = painter.drawWrappedText(
                    para,
                    margin_x,
                    cur_y,
                    max_width=usable_w,
                    font_size=8.4,
                    line_height=11.0,
                    rgb=(0.12, 0.16, 0.22),
                )
                cur_y -= 13.0
            for bullet in sec.get("bullets", []):
                painter.drawText(
                    "\u2022",
                    margin_x + 3.0,
                    cur_y,
                    font_size=8.5,
                    bold=True,
                    rgb=(0.06, 0.17, 0.32),
                )
                cur_y = painter.drawWrappedText(
                    bullet,
                    margin_x + 14.0,
                    cur_y,
                    max_width=usable_w - 14.0,
                    font_size=8.3,
                    line_height=10.8,
                    rgb=(0.12, 0.16, 0.22),
                )
                cur_y -= 12.6
            cur_y -= 3.0
        footer = page_spec.get("footer", "")
        if footer:
            painter.drawRule(margin_x, 42.0, width - margin_x, 42.0, width=0.5)
            painter.drawText(
                footer, margin_x, 28.0, font_size=7.6, rgb=(0.38, 0.43, 0.50)
            )
        return painter.toBytes()

    def toBytes(self) -> bytes:
        """Serialize accumulated graphics and text operators to Latin-1 bytes."""
        return ("\n".join(self._ops + ["Q"]) + "\n").encode("latin-1")

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    draw_text = drawText
    draw_slotted_text = drawSlottedText
    draw_wrapped_text = drawWrappedText
    draw_image = drawImage
    draw_checkmark = drawCheckmark
    draw_filled_rect = drawFilledRect
    draw_rule = drawRule
    draw_calibration_grid = drawCalibrationGrid
    render_schedule_page = renderSchedulePage
    to_bytes = toBytes
