"""Customizable columnar loop progress table with section-local monotonic clock."""

import sys
import time
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, TextIO, Union

from .ProgressColumn import ProgressColumn

ColumnSpec = Union[ProgressColumn, Mapping[str, Any], str]


class ProgressTable:
    """Emits aligned columnar loop progress tables with eager headers and heartbeats."""

    COLUMN_SEP: str = "  "
    DEFAULT_HEARTBEAT_SEC: float = 5.0
    DEFAULT_REPEAT_HEADER_EVERY: int = 40
    TARGET_ROWS: int = 20

    def __init__(
        self,
        title: str,
        total: int,
        columns: Optional[Sequence[ColumnSpec]] = None,
        every: Optional[int] = None,
        heartbeat_sec: float = DEFAULT_HEARTBEAT_SEC,
        repeat_header_every: int = DEFAULT_REPEAT_HEADER_EVERY,
        stream: Optional[TextIO] = None,
        json_mode: bool = False,
        quiet: bool = False,
        clock: Optional[Callable[[], float]] = None,
        eager_header: bool = True,
    ) -> None:
        """Bind section title, total count, columns, cadence, stream, and clock."""
        tot_i = max(0, int(total))
        if every is not None and int(every) < 1:
            raise ValueError(f"every must be >= 1 or None; got {every!r}.")
        if float(heartbeat_sec) < 0.0:
            raise ValueError(
                f"heartbeat_sec must be >= 0.0; got {heartbeat_sec!r}."
            )
        if int(repeat_header_every) < 0:
            raise ValueError(
                f"repeat_header_every must be >= 0; got {repeat_header_every!r}."
            )
        self.title: str = ProgressColumn.sanitizeText(title or "Progress")
        self.total: int = tot_i
        self.columns: List[ProgressColumn] = self._buildColumns(columns, tot_i)
        self.every: int = (
            int(every) if every is not None else self.autoStepEvery(tot_i)
        )
        self.heartbeat_sec: float = float(heartbeat_sec)
        self.repeat_header_every: int = int(repeat_header_every)
        self._stream: Optional[TextIO] = stream
        self.json_mode: bool = bool(json_mode)
        self.quiet: bool = bool(quiet)
        self.eager_header: bool = bool(eager_header)
        self._clock: Callable[[], float] = (
            clock if clock is not None else time.monotonic
        )
        now = float(self._clock())
        self._started_at: float = now
        self._last_emit_at: float = now
        self.current: int = 0
        self.emitted_rows: int = 0
        self._rows_since_header: int = 0
        self._header_emitted: bool = False
        self._header_dirty: bool = False
        if self.eager_header:
            self.start()

    def __enter__(self) -> "ProgressTable":
        """Flush section banner and column headers on context-manager entry."""
        self.start()
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        """Exit context manager without suppressing exceptions."""
        return None

    @classmethod
    def _buildColumns(
        cls,
        raw_columns: Optional[Sequence[ColumnSpec]],
        total: int,
    ) -> List[ProgressColumn]:
        """Normalize columns, prepending '#' and appending 'sec' when omitted."""
        if raw_columns is None:
            return [
                ProgressColumn.indexColumn(total),
                ProgressColumn.uidColumn(),
                ProgressColumn.elapsedColumn(),
            ]
        cols = [ProgressColumn.coerce(spec) for spec in raw_columns]
        keys = {col.key for col in cols}
        if "#" not in keys:
            cols.insert(0, ProgressColumn.indexColumn(total))
        if "sec" not in keys:
            cols.append(ProgressColumn.elapsedColumn())
        return cols

    @classmethod
    def autoStepEvery(cls, total: int) -> int:
        """Compute a clean 1-2-5 step cadence targeting ~20 emitted rows."""
        tot_i = max(0, int(total))
        if tot_i <= cls.TARGET_ROWS:
            return 1
        target = tot_i / float(cls.TARGET_ROWS)
        decade = 1
        while True:
            for mult in (1, 2, 5):
                candidate = mult * decade
                if candidate >= target:
                    return candidate
            decade *= 10

    def _resolveStream(self) -> TextIO:
        """Return explicit stream or dynamic sys.stderr/sys.stdout by json_mode."""
        if self._stream is not None:
            return self._stream
        return sys.stderr if self.json_mode else sys.stdout

    def _writeLines(self, lines: Sequence[str]) -> None:
        """Write newline-terminated lines to the active stream and flush."""
        if not lines:
            return
        target = self._resolveStream()
        target.write("\n".join(lines) + "\n")
        target.flush()

    def start(self) -> bool:
        """Idempotently flush blank line, section title, headers, and divider."""
        if self.quiet or self.total <= 0 or self._header_emitted:
            return False
        lines: List[str] = ["", self.formatTitle()]
        lines.extend(self.formatHeaderLines())
        self._writeLines(lines)
        self._header_emitted = True
        self._rows_since_header = 0
        self._header_dirty = False
        return True

    def elapsedSec(self) -> int:
        """Return non-negative section-local integer elapsed seconds."""
        now = float(self._clock())
        return int(max(0.0, now - self._started_at))

    def formatTitle(self) -> str:
        """Format the section title line appending '(N total)' when absent."""
        lower = self.title.lower()
        if lower.endswith("total)"):
            return self.title
        return f"{self.title} ({self.total} total)"

    def formatHeaderLines(self) -> List[str]:
        """Render the 1-line aligned column header and matching hyphen divider."""
        header = self.COLUMN_SEP.join(col.formatHeader() for col in self.columns)
        divider = self.COLUMN_SEP.join(col.formatDivider() for col in self.columns)
        return [header, divider]

    def formatRow(self, values: Mapping[str, Any]) -> str:
        """Render one aligned data row across all configured columns."""
        return self.COLUMN_SEP.join(
            col.formatCell(values.get(col.key)) for col in self.columns
        )

    def _shouldEmit(self, index: int, now: float) -> bool:
        """Return True when item index or heartbeat interval triggers emission."""
        if index == 1 or index == self.total:
            return True
        if (index % self.every) == 0:
            return True
        if self.heartbeat_sec > 0.0 and (now - self._last_emit_at) >= self.heartbeat_sec:
            return True
        return False

    def step(self, **values: Any) -> bool:
        """Advance item counter by 1 and emit an aligned row when cadence hits."""
        self.current += 1
        if self.quiet or self.total <= 0:
            return False
        now = float(self._clock())
        if not self._shouldEmit(self.current, now):
            return False
        lines: List[str] = []
        if not self._header_emitted:
            lines.append("")
            lines.append(self.formatTitle())
            lines.extend(self.formatHeaderLines())
            self._header_emitted = True
            self._rows_since_header = 0
            self._header_dirty = False
        elif self._header_dirty or (
            self.repeat_header_every > 0
            and self._rows_since_header >= self.repeat_header_every
        ):
            lines.extend(self.formatHeaderLines())
            self._rows_since_header = 0
            self._header_dirty = False
        row_data: Dict[str, Any] = dict(values)
        row_data.setdefault("#", self.current)
        row_data.setdefault("sec", int(max(0.0, now - self._started_at)))
        lines.append(self.formatRow(row_data))
        self._writeLines(lines)
        self._last_emit_at = now
        self.emitted_rows += 1
        self._rows_since_header += 1
        return True

    def note(self, msg: str) -> bool:
        """Emit an interleaved sanitized warning or note and flag header reprint."""
        if self.quiet or self.total <= 0:
            return False
        clean = ProgressColumn.sanitizeText(msg)
        if not clean:
            return False
        self._writeLines([f"  ! {clean}"])
        if self._header_emitted:
            self._header_dirty = True
        return True

    # Legacy snake_case compatibility aliases.
    auto_step_every = autoStepEvery
    elapsed_sec = elapsedSec
    format_title = formatTitle
    format_header_lines = formatHeaderLines
    format_row = formatRow
