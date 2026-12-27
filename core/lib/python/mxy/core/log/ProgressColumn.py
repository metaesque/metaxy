"""Declarative single-line column definition for columnar CLI and progress tables."""

from typing import Any, Callable, Mapping, Optional, Union

ColumnFormat = Union[str, Callable[[Any], str], None]


class ProgressColumn:
    """Formats header, divider, and aligned cells for one columnar table column."""

    VALID_ALIGNS = ("left", "right")
    DEFAULT_WIDTH: int = 8
    DEFAULT_UID_WIDTH: int = 8
    DEFAULT_SEC_WIDTH: int = 4
    DEFAULT_TRUNCATE_MARKER: str = "$"

    def __init__(
        self,
        key: str,
        label: Optional[str] = None,
        width: int = DEFAULT_WIDTH,
        align: str = "right",
        fmt: ColumnFormat = None,
        truncate_marker: str = DEFAULT_TRUNCATE_MARKER,
    ) -> None:
        """Validate column key, label, width, align, formatter, and truncate marker."""
        clean_key = str(key or "").strip()
        if not clean_key:
            raise ValueError("ProgressColumn key must be a non-empty string.")
        width_i = int(width)
        if width_i < 1:
            raise ValueError(f"ProgressColumn width must be >= 1; got {width!r}.")
        align_s = str(align or "right").strip().lower()
        if align_s not in self.VALID_ALIGNS:
            raise ValueError(
                f"ProgressColumn align must be 'left' or 'right'; got {align!r}."
            )
        if fmt is not None and not isinstance(fmt, str) and not callable(fmt):
            raise TypeError(
                f"ProgressColumn fmt must be str, callable, or None; got {type(fmt).__name__}."
            )
        if truncate_marker is not None and not isinstance(truncate_marker, str):
            raise TypeError(
                f"ProgressColumn truncate_marker must be str or None; got {type(truncate_marker).__name__}."
            )
        self.key: str = clean_key
        raw_label = clean_key if label is None else str(label).strip()
        self.label: str = self.sanitizeText(raw_label or clean_key)
        self.width: int = width_i
        self.align: str = align_s
        self.fmt: ColumnFormat = fmt
        self.truncate_marker: str = (
            self.sanitizeText(truncate_marker) if truncate_marker else ""
        )

    def __repr__(self) -> str:
        """Return a concise developer representation of this column."""
        return (
            f"ProgressColumn(key={self.key!r}, label={self.label!r}, "
            f"width={self.width}, align={self.align!r}, "
            f"truncate_marker={self.truncate_marker!r})"
        )

    @staticmethod
    def sanitizeText(raw_text: Any) -> str:
        """Strip backticks, em-dashes, and newlines into single-line safe text."""
        cleaned = (
            str(raw_text or "")
            .replace("\x60", "")
            .replace("\u2014", "--")
            .replace("\u2013", "-")
        )
        return " ".join(cleaned.split())

    def _fitAndAlign(self, text: str) -> str:
        """Sanitize, clamp text to column width with truncate_marker, and align."""
        clean = self.sanitizeText(text)
        if len(clean) > self.width:
            marker = self.truncate_marker
            if marker and self.width > len(marker):
                clean = clean[: self.width - len(marker)].rstrip() + marker
            else:
                clean = clean[: self.width]
        if self.align == "left":
            return clean.ljust(self.width)
        return clean.rjust(self.width)

    def withWidth(self, width: int) -> "ProgressColumn":
        """Return a copy of this column resized to width without mutating self."""
        return ProgressColumn(
            key=self.key,
            label=self.label,
            width=width,
            align=self.align,
            fmt=self.fmt,
            truncate_marker=self.truncate_marker,
        )

    def formatHeader(self) -> str:
        """Render the aligned single-line column header label."""
        return self._fitAndAlign(self.label)

    def formatDivider(self) -> str:
        """Render the single-line hyphen underline matching column width."""
        return "-" * self.width

    def formatValue(self, value: Any) -> str:
        """Format a raw cell value via callable or format spec before alignment."""
        if value is None:
            return ""
        if callable(self.fmt):
            return self.sanitizeText(self.fmt(value))
        if isinstance(self.fmt, str) and self.fmt:
            try:
                return self.sanitizeText(format(value, self.fmt))
            except (TypeError, ValueError):
                return self.sanitizeText(value)
        return self.sanitizeText(value)

    def formatCell(self, value: Any) -> str:
        """Format, sanitize, clamp, and align one data cell for this column."""
        return self._fitAndAlign(self.formatValue(value))

    @classmethod
    def indexColumn(
        cls,
        total: int = 0,
        zero_pad: bool = False,
        key: str = "#",
        label: str = "#",
    ) -> "ProgressColumn":
        """Build the leading item-index column sized to max(3, len(str(total)))."""
        tot_i = max(0, int(total))
        width = max(3, len(str(tot_i)))
        fmt = f"0{width}d" if zero_pad else "d"
        return cls(key=key, label=label, width=width, align="right", fmt=fmt)

    @classmethod
    def uidColumn(
        cls,
        width: int = DEFAULT_UID_WIDTH,
        key: str = "uid",
        label: str = "uid",
    ) -> "ProgressColumn":
        """Build a left-aligned identifier column defaulting to width 8."""
        return cls(key=key, label=label, width=width, align="left")

    @classmethod
    def counterColumn(
        cls,
        key: str,
        label: Optional[str] = None,
        width: int = DEFAULT_WIDTH,
        fmt: str = ",d",
    ) -> "ProgressColumn":
        """Build a right-aligned numeric counter column."""
        return cls(key=key, label=label, width=width, align="right", fmt=fmt)

    @classmethod
    def elapsedColumn(
        cls,
        width: int = DEFAULT_SEC_WIDTH,
        key: str = "sec",
        label: str = "sec",
    ) -> "ProgressColumn":
        """Build the trailing section-local integer elapsed seconds column."""
        return cls(key=key, label=label, width=width, align="right", fmt="d")

    @classmethod
    def coerce(
        cls,
        spec: Union["ProgressColumn", Mapping[str, Any], str],
        default_truncate_marker: str = DEFAULT_TRUNCATE_MARKER,
    ) -> "ProgressColumn":
        """Coerce a ProgressColumn, mapping descriptor, or key string."""
        if isinstance(spec, cls):
            return spec
        if isinstance(spec, str):
            return cls(key=spec, truncate_marker=default_truncate_marker)
        if isinstance(spec, Mapping):
            marker = spec.get("truncate_marker", default_truncate_marker)
            return cls(
                key=str(spec.get("key", "")),
                label=spec.get("label"),
                width=int(spec.get("width", cls.DEFAULT_WIDTH)),
                align=str(spec.get("align", "right")),
                fmt=spec.get("fmt"),
                truncate_marker=marker,
            )
        raise TypeError(
            f"Unsupported ProgressColumn spec type: {type(spec).__name__}."
        )

    # Legacy snake_case compatibility aliases.
    sanitize_text = sanitizeText
    with_width = withWidth
    format_header = formatHeader
    format_divider = formatDivider
    format_value = formatValue
    format_cell = formatCell
    index_column = indexColumn
    uid_column = uidColumn
    counter_column = counterColumn
    elapsed_column = elapsedColumn
