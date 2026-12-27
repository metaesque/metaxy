"""Pure-Python PNG decoder, paper alpha matter, trimmer, and SMask splitter."""

from __future__ import annotations

from pathlib import Path
import struct
import zlib


class PdfPngSignatureCodec:
    """Decodes PNG signatures, strips paper backgrounds, and splits SMask."""

    _PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
    _CHANNELS_BY_COLOR_TYPE = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}

    @classmethod
    def loadSignatureXobject(
        cls,
        png_path: Path | str,
        auto_transparent_bg: bool = True,
        auto_trim: bool = True,
    ) -> dict[str, object]:
        """Load a PNG file and return width, height, RGB, and SMask bytes."""
        raw = Path(png_path).read_bytes()
        return cls.decodeSignatureBytes(
            raw, auto_transparent_bg=auto_transparent_bg, auto_trim=auto_trim
        )

    @classmethod
    def decodeSignatureBytes(
        cls,
        png_bytes: bytes,
        auto_transparent_bg: bool = True,
        auto_trim: bool = True,
    ) -> dict[str, object]:
        """Decode PNG bytes into {width, height, rgb_bytes, alpha_bytes}."""
        w, h, rgba = cls._decodePngToRgba(png_bytes)
        if auto_transparent_bg and not cls._hasTransparentBorder(w, h, rgba):
            rgba = cls._mattePaperBackground(w, h, rgba)
        if auto_trim:
            w, h, rgba = cls._trimTransparentBounds(w, h, rgba, pad_px=2)
        rgb = bytearray(w * h * 3)
        alpha = bytearray(w * h)
        for idx in range(w * h):
            base = idx * 4
            rgb[idx * 3 : idx * 3 + 3] = rgba[base : base + 3]
            alpha[idx] = rgba[base + 3]
        return {
            "width": w,
            "height": h,
            "rgb_bytes": bytes(rgb),
            "alpha_bytes": bytes(alpha),
        }

    @classmethod
    def fitBoxPreservingAspect(
        cls, img_w: int, img_h: int, max_width: float, max_height: float
    ) -> tuple[float, float]:
        """Scale (img_w, img_h) proportionally to fit inside max box points."""
        if img_w <= 0 or img_h <= 0:
            return max_width, max_height
        scale = min(
            float(max_width) / float(img_w), float(max_height) / float(img_h)
        )
        return round(img_w * scale, 2), round(img_h * scale, 2)

    @classmethod
    def _decodePngToRgba(cls, data: bytes) -> tuple[int, int, bytearray]:
        """Parse PNG chunks, decompress IDAT scanlines, and expand to RGBA."""
        if not data.startswith(cls._PNG_MAGIC):
            raise ValueError("Signature file is not a valid PNG binary.")
        pos = 8
        width = height = bit_depth = color_type = interlace = 0
        palette: bytes = b""
        trns: bytes = b""
        idat = bytearray()
        while pos + 8 <= len(data):
            length, ctype = struct.unpack(">I4s", data[pos : pos + 8])
            chunk = data[pos + 8 : pos + 8 + length]
            pos += 12 + length
            if ctype == b"IHDR":
                (
                    width,
                    height,
                    bit_depth,
                    color_type,
                    _,
                    _,
                    interlace,
                ) = struct.unpack(">IIBBBBB", chunk[:13])
            elif ctype == b"PLTE":
                palette = chunk
            elif ctype == b"tRNS":
                trns = chunk
            elif ctype == b"IDAT":
                idat.extend(chunk)
            elif ctype == b"IEND":
                break
        if (
            interlace != 0
            or bit_depth not in (8, 16)
            or color_type not in cls._CHANNELS_BY_COLOR_TYPE
        ):
            raise ValueError(
                f"Unsupported PNG format (depth={bit_depth}, "
                f"color={color_type}, interlace={interlace})."
            )
        raw_rows = cls._unfilterScanlines(
            zlib.decompress(bytes(idat)), width, height, bit_depth, color_type
        )
        rgba = cls._rowsToRgba(
            raw_rows, width, height, bit_depth, color_type, palette, trns
        )
        return width, height, rgba

    @classmethod
    def _unfilterScanlines(
        cls,
        raw: bytes,
        width: int,
        height: int,
        bit_depth: int,
        color_type: int,
    ) -> list[bytearray]:
        """Reconstruct PNG scanlines across Sub, Up, Average, and Paeth."""
        channels = cls._CHANNELS_BY_COLOR_TYPE[color_type]
        bpp = channels * (2 if bit_depth == 16 else 1)
        stride = width * bpp
        rows: list[bytearray] = []
        prev = bytearray(stride)
        offset = 0
        for _ in range(height):
            ftype = raw[offset]
            cur = bytearray(raw[offset + 1 : offset + 1 + stride])
            offset += 1 + stride
            if ftype == 1:
                for i in range(bpp, stride):
                    cur[i] = (cur[i] + cur[i - bpp]) & 0xFF
            elif ftype == 2:
                for i in range(stride):
                    cur[i] = (cur[i] + prev[i]) & 0xFF
            elif ftype == 3:
                for i in range(stride):
                    left = cur[i - bpp] if i >= bpp else 0
                    cur[i] = (cur[i] + ((left + prev[i]) >> 1)) & 0xFF
            elif ftype == 4:
                for i in range(stride):
                    a = cur[i - bpp] if i >= bpp else 0
                    b = prev[i]
                    c = prev[i - bpp] if i >= bpp else 0
                    p = a + b - c
                    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                    pr = (
                        a
                        if (pa <= pb and pa <= pc)
                        else (b if pb <= pc else c)
                    )
                    cur[i] = (cur[i] + pr) & 0xFF
            rows.append(cur)
            prev = cur
        return rows

    @staticmethod
    def _rowsToRgba(
        rows: list[bytearray],
        width: int,
        height: int,
        bit_depth: int,
        color_type: int,
        palette: bytes,
        trns: bytes,
    ) -> bytearray:
        """Convert unfiltered PNG scanlines into packed 8-bit RGBA bytes."""
        step = 2 if bit_depth == 16 else 1
        out = bytearray(width * height * 4)
        idx = 0
        for row in rows:
            if step == 2:
                row = bytearray(row[0::2])
            for x in range(width):
                if color_type == 6:
                    s = x * 4
                    out[idx : idx + 4] = row[s : s + 4]
                elif color_type == 2:
                    s = x * 3
                    out[idx : idx + 3] = row[s : s + 3]
                    out[idx + 3] = 255
                elif color_type == 4:
                    g, a = row[x * 2], row[x * 2 + 1]
                    out[idx : idx + 4] = bytes((g, g, g, a))
                elif color_type == 0:
                    g = row[x]
                    out[idx : idx + 4] = bytes((g, g, g, 255))
                elif color_type == 3:
                    p = row[x]
                    pr, pg, pb = palette[p * 3 : p * 3 + 3]
                    pa = trns[p] if p < len(trns) else 255
                    out[idx : idx + 4] = bytes((pr, pg, pb, pa))
                idx += 4
        return out

    @staticmethod
    def _hasTransparentBorder(
        width: int, height: int, rgba: bytearray
    ) -> bool:
        """Return True when >= 10% of border pixels already carry alpha."""
        border_alphas: list[int] = []
        for x in range(width):
            border_alphas.append(rgba[x * 4 + 3])
            border_alphas.append(rgba[((height - 1) * width + x) * 4 + 3])
        for y in range(height):
            border_alphas.append(rgba[(y * width) * 4 + 3])
            border_alphas.append(rgba[(y * width + width - 1) * 4 + 3])
        transparent_cnt = sum(1 for a in border_alphas if a < 220)
        return transparent_cnt >= max(1, len(border_alphas) // 10)

    @staticmethod
    def _mattePaperBackground(
        width: int, height: int, rgba: bytearray
    ) -> bytearray:
        """Strip uneven paper background pixels to transparent alpha."""
        rs: list[int] = []
        gs: list[int] = []
        bs: list[int] = []
        for x in range(width):
            for y in (0, height - 1):
                off = (y * width + x) * 4
                rs.append(rgba[off])
                gs.append(rgba[off + 1])
                bs.append(rgba[off + 2])
        for y in range(height):
            for x in (0, width - 1):
                off = (y * width + x) * 4
                rs.append(rgba[off])
                gs.append(rgba[off + 1])
                bs.append(rgba[off + 2])
        rs.sort()
        gs.sort()
        bs.sort()
        mid = len(rs) // 2
        bg_r, bg_g, bg_b = float(rs[mid]), float(gs[mid]), float(bs[mid])
        bg_lum = max(0.299 * bg_r + 0.587 * bg_g + 0.114 * bg_b, 64.0)

        out = bytearray(len(rgba))
        for idx in range(width * height):
            off = idx * 4
            r = float(rgba[off])
            g = float(rgba[off + 1])
            b = float(rgba[off + 2])
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            dark_diff = max(0.0, bg_lum - lum)
            chroma_diff = (
                abs(bg_r - r) + abs(bg_g - g) + abs(bg_b - b)
            ) / 3.0
            score = max(dark_diff, 0.65 * chroma_diff) / bg_lum
            if score <= 0.15:
                out[off : off + 4] = b"\x00\x00\x00\x00"
                continue
            alpha_f = min(1.0, (score - 0.15) / 0.27)
            af = max(alpha_f, 0.15)
            cr = int(min(255.0, max(0.0, (r - (1.0 - af) * bg_r) / af)))
            cg = int(min(255.0, max(0.0, (g - (1.0 - af) * bg_g) / af)))
            cb = int(min(255.0, max(0.0, (b - (1.0 - af) * bg_b) / af)))
            out[off : off + 4] = bytes(
                (cr, cg, cb, int(round(alpha_f * 255.0)))
            )
        return out

    @staticmethod
    def _trimTransparentBounds(
        width: int, height: int, rgba: bytearray, pad_px: int = 2
    ) -> tuple[int, int, bytearray]:
        """Crop transparent outer borders around non-empty ink pixels."""
        min_x, min_y, max_x, max_y = width, height, -1, -1
        for y in range(height):
            row_base = y * width * 4
            for x in range(width):
                if rgba[row_base + x * 4 + 3] >= 20:
                    if x < min_x:
                        min_x = x
                    if x > max_x:
                        max_x = x
                    if y < min_y:
                        min_y = y
                    if y > max_y:
                        max_y = y
        if max_x < min_x or max_y < min_y:
            return width, height, rgba
        x0 = max(0, min_x - pad_px)
        y0 = max(0, min_y - pad_px)
        x1 = min(width - 1, max_x + pad_px)
        y1 = min(height - 1, max_y + pad_px)
        nw, nh = x1 - x0 + 1, y1 - y0 + 1
        cropped = bytearray(nw * nh * 4)
        for ry in range(nh):
            src_start = ((y0 + ry) * width + x0) * 4
            dst_start = ry * nw * 4
            cropped[dst_start : dst_start + nw * 4] = rgba[
                src_start : src_start + nw * 4
            ]
        return nw, nh, cropped

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    load_signature_xobject = loadSignatureXobject
    decode_signature_bytes = decodeSignatureBytes
    fit_box_preserving_aspect = fitBoxPreservingAspect
    _decode_png_to_rgba = _decodePngToRgba
    _unfilter_scanlines = _unfilterScanlines
    _rows_to_rgba = _rowsToRgba
    _has_transparent_border = _hasTransparentBorder
    _matte_paper_background = _mattePaperBackground
    _trim_transparent_bounds = _trimTransparentBounds
