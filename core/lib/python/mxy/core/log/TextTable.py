"""General-purpose static and streaming ASCII/UTF-8 columnar CLI table renderer."""

import sys
from typing import Any, Iterable, List, Mapping, Optional, Sequence, TextIO, Union

from .ProgressColumn import ProgressColumn

ColumnSpec = Union[ProgressColumn, Mapping[str, Any], str]
RowInput = Union[Mapping[str, Any], Sequence[Any]]


class TextTable:
    """Renders aligned static or streaming CLI tables with '$' cell truncation."""

    DEFAULT_SEP: str = "  "
    DEFAULT_TRUNCATE_MARKER: str = ProgressColumn.DEFAULT_TRUNCATE_MARKER

    def __init__(
        self,
        columns: Sequence[ColumnSpec],
        title: Optional[str] = None,
        sep: str = DEFAULT_SEP,
        max_width: Optional[int] = None,
        show_header: bool = True,
        show_divider: bool = True,
        truncate_marker: str = DEFAULT_TRUNCATE_MARKER,
        stream: Optional[TextIO] = None,
        json_mode: bool = False,
        groups: Optional[Sequence[tuple[str, str, str]]] = None,
    ) -> None:
        """Bind columns, separator, optional spanning groups, and output stream."""
        if not columns:
            raise ValueError("TextTable requires at least one column.")
        if not isinstance(sep, str):
            raise TypeError(f"TextTable sep must be str; got {type(sep).__name__}.")
        if max_width is not None and int(max_width) < 1:
            raise ValueError(
                f"TextTable max_width must be >= 1 or None; got {max_width!r}."
            )
        self.sep: str = sep
        self.truncate_marker: str = (
            ProgressColumn.sanitizeText(truncate_marker) if truncate_marker else ""
        )
        self.title: Optional[str] = (
            ProgressColumn.sanitizeText(title) if title is not None and str(title).strip() else None
        )
        self.show_header: bool = bool(show_header)
        self.show_divider: bool = bool(show_divider)
        self.max_width: Optional[int] = int(max_width) if max_width is not None else None
        self._stream: Optional[TextIO] = stream
        self.json_mode: bool = bool(json_mode)
        self.groups: List[tuple[str, str, str]] = list(groups or [])
        coerced = [
            ProgressColumn.coerce(spec, default_truncate_marker=self.truncate_marker)
            for spec in columns
        ]
        self.columns: List[ProgressColumn] = self._clampColumns(
            coerced, self.sep, self.max_width
        )

    @classmethod
    def _clampColumns(
        cls,
        columns: Sequence[ProgressColumn],
        sep: str,
        max_width: Optional[int],
    ) -> List[ProgressColumn]:
        """Clamp column widths deterministically so total line width <= max_width."""
        widths = [col.width for col in columns]
        if max_width is None:
            return list(columns)
        sep_total = len(sep) * max(0, len(columns) - 1)
        budget = max(len(columns), max_width - sep_total)
        while sum(widths) > budget:
            best_idx = -1
            best_key = (-1, -1, -1)
            for idx, col in enumerate(columns):
                if widths[idx] <= 1:
                    continue
                is_left = 1 if col.align == "left" else 0
                cand_key = (widths[idx], is_left, idx)
                if cand_key > best_key:
                    best_key = cand_key
                    best_idx = idx
            if best_idx < 0:
                break
            widths[best_idx] -= 1
        return [
            col.withWidth(widths[idx]) if widths[idx] != col.width else col
            for idx, col in enumerate(columns)
        ]

    def _resolveStream(self, stream: Optional[TextIO] = None) -> TextIO:
        """Return explicit stream or dynamic sys.stderr/sys.stdout by json_mode."""
        if stream is not None:
            return stream
        if self._stream is not None:
            return self._stream
        return sys.stderr if self.json_mode else sys.stdout

    def _writeLines(
        self, lines: Sequence[str], stream: Optional[TextIO] = None
    ) -> None:
        """Write newline-terminated lines to target stream and flush immediately."""
        if not lines:
            return
        target = self._resolveStream(stream)
        target.write("\n".join(lines) + "\n")
        target.flush()

    def totalWidth(self) -> int:
        """Return rendered single-line character width across columns and separators."""
        if not self.columns:
            return 0
        sep_total = len(self.sep) * (len(self.columns) - 1)
        return sum(col.width for col in self.columns) + sep_total

    def _formatGroupHeader(self) -> Optional[str]:
        """Render optional multi-column group banner aligned above column labels."""
        if not self.groups or not self.columns:
            return None
        key_idx = {col.key: idx for idx, col in enumerate(self.columns)}
        spans: List[tuple[int, int, str]] = []
        for raw_lbl, start_k, end_k in self.groups:
            if start_k not in key_idx or end_k not in key_idx:
                continue
            s_idx, e_idx = sorted((key_idx[start_k], key_idx[end_k]))
            lbl = ProgressColumn.sanitizeText(raw_lbl).strip()
            if not lbl or any(not (e_idx < ps or s_idx > pe) for ps, pe, _ in spans):
                continue
            spans.append((s_idx, e_idx, lbl))
        if not spans:
            return None
        by_start = {s_idx: (e_idx, lbl) for s_idx, e_idx, lbl in spans}
        parts: List[str] = []
        idx = 0
        while idx < len(self.columns):
            hit = by_start.get(idx)
            if hit is None:
                parts.append(" " * self.columns[idx].width)
                idx += 1
                continue
            end_idx, lbl = hit
            span_w = sum(
                self.columns[i].width for i in range(idx, end_idx + 1)
            ) + len(self.sep) * (end_idx - idx)
            if len(lbl) > span_w:
                parts.append(lbl[:span_w])
            elif span_w >= len(lbl) + 4:
                rem = span_w - len(lbl) - 2
                left_d = rem // 2
                parts.append(f"{'-' * left_d} {lbl} {'-' * (rem - left_d)}")
            else:
                parts.append(lbl.center(span_w))
            idx = end_idx + 1
        return self.sep.join(parts)

    def formatHeaderLines(self) -> List[str]:
        """Render optional title, spanning group line, header, and divider."""
        lines: List[str] = []
        if self.title:
            lines.append(self.title)
        if self.show_header:
            grp_line = self._formatGroupHeader()
            if grp_line is not None:
                lines.append(grp_line)
            lines.append(self.sep.join(col.formatHeader() for col in self.columns))
        if self.show_divider:
            lines.append(self.sep.join(col.formatDivider() for col in self.columns))
        return lines

    def formatRow(self, values: RowInput) -> str:
        """Render one aligned data row from a key mapping or positional sequence."""
        if isinstance(values, Mapping):
            cells = [col.formatCell(values.get(col.key)) for col in self.columns]
        else:
            seq = list(values)
            cells = [
                col.formatCell(seq[idx] if idx < len(seq) else None)
                for idx, col in enumerate(self.columns)
            ]
        return self.sep.join(cells)

    def renderLines(self, rows: Iterable[RowInput]) -> List[str]:
        """Render header lines followed by all formatted data rows as a line list."""
        lines = self.formatHeaderLines()
        for row in rows:
            lines.append(self.formatRow(row))
        return lines

    def render(self, rows: Iterable[RowInput]) -> str:
        """Render the complete table into a single newline-joined string."""
        return "\n".join(self.renderLines(rows))

    def writeHeader(self, stream: Optional[TextIO] = None) -> bool:
        """Write and immediately flush title, header, and divider lines."""
        lines = self.formatHeaderLines()
        if not lines:
            return False
        self._writeLines(lines, stream=stream)
        return True

    def writeRow(
        self, values: RowInput, stream: Optional[TextIO] = None
    ) -> str:
        """Format, write, and immediately flush one streaming data row."""
        line = self.formatRow(values)
        self._writeLines([line], stream=stream)
        return line

    def writeRows(
        self,
        rows: Iterable[RowInput],
        stream: Optional[TextIO] = None,
        include_header: bool = True,
    ) -> int:
        """Stream header and rows with immediate flush per write; return row count."""
        if include_header:
            self.writeHeader(stream=stream)
        count = 0
        for row in rows:
            self.writeRow(row, stream=stream)
            count += 1
        return count

    # Legacy snake_case compatibility aliases.
    total_width = totalWidth
    format_header_lines = formatHeaderLines
    format_row = formatRow
    render_lines = renderLines
    write_header = writeHeader
    write_row = writeRow
    write_rows = writeRows
