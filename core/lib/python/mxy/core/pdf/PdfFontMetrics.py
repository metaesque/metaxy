"""Exact Helvetica AFM width metrics, WinAnsi encoding, and slot wrapping."""

from __future__ import annotations


class PdfFontMetrics:
    """Provides Type1 Helvetica AFM character metrics and slot wrapping."""

    _UNICODE_TO_WINANSI: dict[str, int] = {
        "\u2014": 0x97,
        "\u2013": 0x96,
        "\u2018": 0x91,
        "\u2019": 0x92,
        "\u201c": 0x93,
        "\u201d": 0x94,
        "\u2022": 0x95,
        "\u2026": 0x85,
        "\u2122": 0x99,
        "\u00a0": 0x20,
    }

    _UNICODE_FALLBACK_ASCII: dict[str, str] = {
        "\u2605": "*",
        "\u2713": "v",
        "\u2714": "v",
        "\u2610": "[ ]",
        "\u2611": "[x]",
        "\u2192": "->",
        "\u2264": "<=",
        "\u2265": ">=",
        "\u00b1": "+/-",
    }

    # Exact Adobe AFM advance widths (1/1000 em) for ASCII 32..126 Helvetica.
    _HELV_REG_AFM: tuple[int, ...] = (
        278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
        556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
        1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
        667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
        333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
        556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
    )

    # Exact Adobe AFM advance widths (1/1000 em) for ASCII 32..126 Bold.
    _HELV_BOLD_AFM: tuple[int, ...] = (
        278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
        556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
        975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
        667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
        333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
        611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
    )

    _SPECIAL_WIDTH_EM: dict[str, float] = {
        "\u2014": 1.000,
        "\u2013": 0.556,
        "\u2022": 0.350,
        "\u2026": 1.000,
        "\u2018": 0.222,
        "\u2019": 0.222,
        "\u201c": 0.333,
        "\u201d": 0.333,
    }

    @classmethod
    def toWinansiBytes(cls, text: str) -> bytes:
        """Encode Unicode text into single-byte WinAnsi bytes with fallbacks."""
        out = bytearray()
        for ch in text:
            if ch in cls._UNICODE_TO_WINANSI:
                out.append(cls._UNICODE_TO_WINANSI[ch])
            elif ch in cls._UNICODE_FALLBACK_ASCII:
                out.extend(cls._UNICODE_FALLBACK_ASCII[ch].encode("ascii"))
            else:
                code = ord(ch)
                if 0x20 <= code <= 0x7E or 0xA1 <= code <= 0xFF:
                    out.append(code)
                elif ch in ("\t", "\n", "\r"):
                    out.append(0x20)
                else:
                    out.append(ord("?"))
        return bytes(out)

    @classmethod
    def escapePdfLiteral(cls, text: str) -> str:
        """Format Unicode text as an escaped PDF literal string '(...)'."""
        raw = cls.toWinansiBytes(text)
        parts: list[str] = ["("]
        for b in raw:
            if b == 0x5C:
                parts.append("\\\\")
            elif b == 0x28:
                parts.append("\\(")
            elif b == 0x29:
                parts.append("\\)")
            elif 0x20 <= b <= 0x7E:
                parts.append(chr(b))
            else:
                parts.append(f"\\{b:03o}")
        parts.append(")")
        return "".join(parts)

    @classmethod
    def charWidthEm(cls, ch: str, bold: bool = False) -> float:
        """Return exact AFM advance width in em units for Helvetica."""
        if ch in cls._SPECIAL_WIDTH_EM:
            return cls._SPECIAL_WIDTH_EM[ch] * (1.04 if bold else 1.02)
        code = ord(ch)
        if 32 <= code <= 126:
            table = cls._HELV_BOLD_AFM if bold else cls._HELV_REG_AFM
            return (table[code - 32] / 1000.0) * 1.02
        return 0.58 * (1.05 if bold else 1.0)

    @classmethod
    def measureTextPt(
        cls, text: str, font_size: float, bold: bool = False
    ) -> float:
        """Measure rendered Helvetica string width in PDF points."""
        return sum(cls.charWidthEm(ch, bold=bold) for ch in text) * font_size

    @classmethod
    def wrapText(
        cls,
        text: str,
        max_width_pt: float,
        font_size: float,
        bold: bool = False,
    ) -> list[str]:
        """Word-wrap text across uniform-width lines of max_width_pt points."""
        if max_width_pt <= 0:
            return [text]
        lines: list[str] = []
        for paragraph in text.splitlines() or [""]:
            stripped = paragraph.strip()
            if not stripped:
                lines.append("")
                continue
            words = stripped.split()
            cur = words[0]
            for word in words[1:]:
                candidate = f"{cur} {word}"
                if (
                    cls.measureTextPt(candidate, font_size, bold=bold)
                    <= max_width_pt
                ):
                    cur = candidate
                else:
                    lines.append(cur)
                    cur = word
            lines.append(cur)
        return lines

    @classmethod
    def fitIntoSlots(
        cls,
        text: str,
        slots: list[dict[str, float]],
        font_size: float,
        min_font_size: float = 7.6,
        bold: bool = False,
        overflow_suffix: str = " (see Schedule)",
    ) -> tuple[float, list[tuple[float, float, str]]]:
        """Pack text across stepped variable-width line slots."""
        cleaned = " ".join(text.split())
        if not cleaned or not slots:
            return font_size, []
        cur_size = float(font_size)
        floor_size = min(float(min_font_size), cur_size)
        while cur_size >= floor_size - 1e-6:
            placed, leftover = cls._packWordsIntoSlots(
                cleaned.split(), slots, cur_size, bold
            )
            if not leftover:
                return round(cur_size, 2), placed
            cur_size = round(cur_size - 0.25, 2)

        placed, leftover = cls._packWordsIntoSlots(
            cleaned.split(), slots, floor_size, bold
        )
        if leftover and placed:
            lx, ly, last_txt = placed[-1]
            last_w = float(slots[len(placed) - 1]["w"])
            combined = f"{last_txt} {' '.join(leftover)}"
            trimmed = cls._trimToWidthWithSuffix(
                combined, last_w, floor_size, bold, overflow_suffix
            )
            placed[-1] = (lx, ly, trimmed)
        return round(floor_size, 2), placed

    @classmethod
    def _packWordsIntoSlots(
        cls,
        words: list[str],
        slots: list[dict[str, float]],
        font_size: float,
        bold: bool,
    ) -> tuple[list[tuple[float, float, str]], list[str]]:
        """Pack sequential words greedily across variable-width line slots."""
        placed: list[tuple[float, float, str]] = []
        idx = 0
        for slot in slots:
            if idx >= len(words):
                break
            max_w = float(slot["w"])
            if (
                cls.measureTextPt(words[idx], font_size, bold=bold) > max_w
                and len(slots) > 1
            ):
                continue
            cur = words[idx]
            idx += 1
            while idx < len(words):
                cand = f"{cur} {words[idx]}"
                if cls.measureTextPt(cand, font_size, bold=bold) <= max_w:
                    cur = cand
                    idx += 1
                else:
                    break
            placed.append((float(slot["x"]), float(slot["y"]), cur))
        return placed, words[idx:]

    @classmethod
    def _trimToWidthWithSuffix(
        cls,
        text: str,
        max_w: float,
        font_size: float,
        bold: bool,
        suffix: str,
    ) -> str:
        """Trim trailing words until text plus suffix fits inside max_w."""
        sfx_w = cls.measureTextPt(suffix, font_size, bold=bold)
        budget = max(max_w - sfx_w, 20.0)
        words = text.split()
        acc = ""
        for w in words:
            cand = f"{acc} {w}".strip()
            if cls.measureTextPt(cand, font_size, bold=bold) <= budget:
                acc = cand
            else:
                break
        return (acc.rstrip(".,;:- ") + suffix).strip()

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    to_winansi_bytes = toWinansiBytes
    escape_pdf_literal = escapePdfLiteral
    char_width_em = charWidthEm
    measure_text_pt = measureTextPt
    wrap_text = wrapText
    fit_into_slots = fitIntoSlots
    _pack_words_into_slots = _packWordsIntoSlots
    _trim_to_width_with_suffix = _trimToWidthWithSuffix
