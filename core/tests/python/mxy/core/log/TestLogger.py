#!/usr/bin/env python3
"""Unit tests for mxy.core.log.Logger."""

import contextlib
import io
import logging
from pathlib import Path
import sys
import unittest

PROJECT_ROOT = Path(__file__).resolve().parents[5]
COMMON_LIB = PROJECT_ROOT / "lib" / "python"
if COMMON_LIB.is_dir() and str(COMMON_LIB) not in sys.path:
    sys.path.insert(0, str(COMMON_LIB))

from mxy.core import log  # noqa: E402  # Logger


class _FlushCountingIO(io.StringIO):
    """In-memory stream tracking explicit flush calls."""

    def __init__(self) -> None:
        super().__init__()
        self.flush_calls = 0

    def flush(self) -> None:
        self.flush_calls += 1
        super().flush()


class TestLogger(unittest.TestCase):
    """Verify stdlib logger configuration, idempotency, and level resolution."""

    def test_resolveLevel(self) -> None:
        """Parse integer, case-insensitive string, and None levels."""
        self.assertEqual(log.Logger.resolveLevel(None), logging.INFO)
        self.assertEqual(log.Logger.resolveLevel("debug"), logging.DEBUG)
        self.assertEqual(log.Logger.resolveLevel("WARN"), logging.WARNING)
        self.assertEqual(log.Logger.resolveLevel(logging.ERROR), logging.ERROR)

    def test_resolveLevel_invalid(self) -> None:
        """Reject unknown level names and boolean values."""
        with self.assertRaises(ValueError):
            log.Logger.resolveLevel("VERBOSE")
        with self.assertRaises(ValueError):
            log.Logger.resolveLevel(True)

    def test_buildFormatter(self) -> None:
        """Build stdlib Formatter honoring custom format strings."""
        formatter = log.Logger.buildFormatter(fmt="%(levelname)s:%(message)s")
        record = logging.LogRecord(
            name="mxy.test",
            level=logging.INFO,
            pathname=__file__,
            lineno=1,
            msg="hello",
            args=(),
            exc_info=None,
        )
        self.assertEqual(formatter.format(record), "INFO:hello")

    def test_configureHandler(self) -> None:
        """Attach a flushing handler and update it in place on repeat calls."""
        logger = logging.getLogger("mxy.test.configure_handler")
        buf_a = _FlushCountingIO()
        buf_b = _FlushCountingIO()
        try:
            log.Logger.detachHandlers(logger)
            h1 = log.Logger.configureHandler(
                logger, stream=buf_a, level="INFO", fmt="%(message)s"
            )
            h2 = log.Logger.configureHandler(
                logger, stream=buf_b, level="DEBUG", fmt="%(levelname)s %(message)s"
            )
            self.assertIs(h1, h2)
            logger.setLevel(logging.DEBUG)
            logger.debug("rebound")
            self.assertEqual(buf_a.getvalue(), "")
            self.assertEqual(buf_b.getvalue().strip(), "DEBUG rebound")
            self.assertGreaterEqual(buf_b.flush_calls, 1)
        finally:
            log.Logger.detachHandlers(logger)

    def test_getLogger_idempotent(self) -> None:
        """Return the same logger without accumulating duplicate handlers."""
        name = "mxy.test.idempotent"
        buf = _FlushCountingIO()
        logger = log.Logger.getLogger(
            name, level="INFO", stream=buf, fmt="%(message)s"
        )
        try:
            logger_again = log.Logger.get_logger(
                name, level="INFO", stream=buf, fmt="%(message)s"
            )
            self.assertIs(logger, logger_again)
            wmc_handlers = [
                h for h in logger.handlers if getattr(h, "_wmc_handler", False)
            ]
            self.assertEqual(len(wmc_handlers), 1)
            self.assertFalse(logger.propagate)
            logger.info("once")
            self.assertEqual(buf.getvalue().splitlines(), ["once"])
        finally:
            log.Logger.detachHandlers(logger)

    def test_getLogger_json(self) -> None:
        """Route default stderr dynamically when json_mode is enabled."""
        name = "mxy.test.json_stderr"
        logger = log.Logger.getLogger(
            name, level="WARNING", fmt="%(levelname)s:%(message)s", json_mode=True
        )
        captured = _FlushCountingIO()
        try:
            with contextlib.redirect_stderr(captured):
                logger.warning("stderr-only")
            self.assertEqual(captured.getvalue().strip(), "WARNING:stderr-only")
            self.assertGreaterEqual(captured.flush_calls, 1)
        finally:
            log.Logger.detachHandlers(logger)

    def test_detachHandlers(self) -> None:
        """Remove all WMC-managed handlers and return count removed."""
        name = "mxy.test.detach"
        buf = io.StringIO()
        logger = log.Logger.getLogger(name, stream=buf)
        removed = log.Logger.detachHandlers(logger)
        self.assertEqual(removed, 1)
        self.assertEqual(log.Logger.detachHandlers(logger), 0)


if __name__ == "__main__":
    unittest.main()
