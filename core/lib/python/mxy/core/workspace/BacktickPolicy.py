"""Option B boundary-ambiguous inline backtick validator for Markdown docs."""

import re
from typing import Any, Dict, List


class BacktickPolicy:
    """Permits space-bearing multi-token literals; blocks single-token clutter."""

    CODE_FORBIDDEN = "INLINE_BACKTICK_FORBIDDEN"
    MAX_PROSE_DENSITY_RATIO = 0.03
    MIN_DENSITY_ALLOWANCE_CHARS = 120
    FENCE_RE = re.compile(r"^[ \t]{0,3}(`{3,}|~{3,})(.*)$")
    INLINE_SPAN_RE = re.compile(r"(?<!`)(`+)([^`\n]+?)\1(?!`)")

    @classmethod
    def isAllowedSpan(cls, inner: str) -> bool:
        """Return True when an inline backtick span is a multi-token literal."""
        clean = str(inner or "").strip()
        if len(clean) < 3:
            return False
        return len(clean.split()) >= 2

    @classmethod
    def inspectLine(
        cls, rel_path: str, line_no: int, line: str
    ) -> List[Dict[str, Any]]:
        """Validate inline backtick spans on a single non-fence Markdown line."""
        if "`" not in line:
            return []
        violations: List[Dict[str, Any]] = []
        for match in cls.INLINE_SPAN_RE.finditer(line):
            if not cls.isAllowedSpan(match.group(2)):
                snippet = match.group(0)[:36]
                violations.append(
                    {
                        "code": cls.CODE_FORBIDDEN,
                        "rel_path": rel_path,
                        "line": line_no,
                        "message": (
                            f"{rel_path}:{line_no} contains forbidden "
                            f"single-token backtick span {snippet!r}; reserve "
                            "inline backticks for space-bearing multi-token "
                            "CLI commands or literal queries."
                        ),
                    }
                )
        remainder = cls.INLINE_SPAN_RE.sub("", line)
        if "`" in remainder:
            violations.append(
                {
                    "code": cls.CODE_FORBIDDEN,
                    "rel_path": rel_path,
                    "line": line_no,
                    "message": (
                        f"{rel_path}:{line_no} contains unmatched or empty "
                        "backtick delimiter."
                    ),
                }
            )
        return violations

    @classmethod
    def inspectMarkdown(
        cls, rel_path: str, content: str
    ) -> List[Dict[str, Any]]:
        """Validate Option B inline backtick rules and <=3% density on Markdown."""
        if "`" not in content:
            return []
        in_fence, fence_ch, fence_len = False, "", 0
        prose_chars, tick_chars, first_tick_line = 0, 0, 1
        violations: List[Dict[str, Any]] = []
        for idx, raw_ln in enumerate(content.splitlines(), 1):
            m_fence = cls.FENCE_RE.match(raw_ln)
            if m_fence:
                tok, rest = m_fence.group(1), m_fence.group(2)
                if not in_fence and not (tok[0] == "`" and "`" in rest):
                    in_fence, fence_ch, fence_len = True, tok[0], len(tok)
                    continue
                if (
                    in_fence
                    and tok[0] == fence_ch
                    and len(tok) >= fence_len
                    and not rest.strip()
                ):
                    in_fence = False
                    continue
            if in_fence:
                continue
            prose_chars += len(raw_ln)
            if "`" in raw_ln:
                if tick_chars == 0:
                    first_tick_line = idx
                for m_sp in cls.INLINE_SPAN_RE.finditer(raw_ln):
                    tick_chars += len(m_sp.group(2))
                violations.extend(cls.inspectLine(rel_path, idx, raw_ln))

        cap = max(
            cls.MIN_DENSITY_ALLOWANCE_CHARS,
            int(prose_chars * cls.MAX_PROSE_DENSITY_RATIO),
        )
        if tick_chars > cap:
            pct = (tick_chars * 100.0) / float(max(1, prose_chars))
            violations.append(
                {
                    "code": cls.CODE_FORBIDDEN,
                    "rel_path": rel_path,
                    "line": first_tick_line,
                    "message": (
                        f"{rel_path}:{first_tick_line} inline backticks span "
                        f"{pct:.1f}% of prose (max 3.0%); keep paths, "
                        "symbols, and flags unbackticked."
                    ),
                }
            )
        return violations

    @classmethod
    def formatErrors(cls, rel_path: str, content: str) -> List[str]:
        """Format Mode B ingest error strings for disallowed inline backticks."""
        return [
            (
                f"Markdown inline backtick forbidden in [FILE:{rel_path}] "
                f"line {v['line']}: {v['message']}"
            )
            for v in cls.inspectMarkdown(rel_path, content)
        ]

    # Legacy snake_case compatibility aliases.
    is_allowed_span = isAllowedSpan
    inspect_line = inspectLine
    inspect_markdown = inspectMarkdown
    format_errors = formatErrors
