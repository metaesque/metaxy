"""Idempotent stdlib logging wrapper for MetaClaw Python scripts and modules."""

import logging
import sys
from typing import Optional, TextIO, Union

LevelArg = Union[int, str, None]


class _FlushingStreamHandler(logging.StreamHandler):
    """StreamHandler flushing every emitted record and resolving stderr lazily."""

    def __init__(
        self,
        stream: Optional[TextIO] = None,
        json_mode: bool = False,
    ) -> None:
        """Bind an explicit TextIO stream or lazy sys.stderr fallback."""
        super().__init__(stream)
        self._explicit_stream: Optional[TextIO] = stream
        self._json_mode: bool = bool(json_mode)
        self._wmc_handler: bool = True

    def emit(self, record: logging.LogRecord) -> None:
        """Write and flush record to explicit stream or current sys.stderr."""
        if self._explicit_stream is None:
            self.stream = sys.stderr
        else:
            self.stream = self._explicit_stream
        super().emit(record)
        self.flush()


class Logger:
    """Configures flushed, duplicate-free stdlib logging.Logger instances."""

    DEFAULT_FORMAT: str = "%(asctime)s %(levelname)s %(name)s: %(message)s"
    DEFAULT_DATEFMT: str = "%H:%M:%S"

    @classmethod
    def resolveLevel(cls, level: LevelArg = logging.INFO) -> int:
        """Resolve an integer or named stdlib logging level into an int."""
        if level is None:
            return logging.INFO
        if isinstance(level, bool):
            raise ValueError(f"Invalid log level: {level!r}.")
        if isinstance(level, int):
            return level
        name = str(level).strip().upper()
        if not name:
            return logging.INFO
        mapping = {
            "CRITICAL": logging.CRITICAL,
            "FATAL": logging.CRITICAL,
            "ERROR": logging.ERROR,
            "WARNING": logging.WARNING,
            "WARN": logging.WARNING,
            "INFO": logging.INFO,
            "DEBUG": logging.DEBUG,
            "NOTSET": logging.NOTSET,
        }
        if name in mapping:
            return mapping[name]
        raise ValueError(f"Unknown log level: {level!r}.")

    @classmethod
    def buildFormatter(
        cls,
        fmt: Optional[str] = None,
        datefmt: Optional[str] = None,
    ) -> logging.Formatter:
        """Construct a stdlib Formatter with concise default timestamp layout."""
        eff_fmt = fmt if fmt is not None else cls.DEFAULT_FORMAT
        eff_datefmt = datefmt if datefmt is not None else cls.DEFAULT_DATEFMT
        return logging.Formatter(fmt=eff_fmt, datefmt=eff_datefmt)

    @classmethod
    def configureHandler(
        cls,
        logger: logging.Logger,
        stream: Optional[TextIO] = None,
        level: LevelArg = logging.INFO,
        fmt: Optional[str] = None,
        datefmt: Optional[str] = None,
        json_mode: bool = False,
    ) -> logging.StreamHandler:
        """Idempotently attach or update the WMC flushing handler on logger."""
        lvl = cls.resolveLevel(level)
        formatter = cls.buildFormatter(fmt=fmt, datefmt=datefmt)
        for existing in logger.handlers:
            if getattr(existing, "_wmc_handler", False) and isinstance(
                existing, _FlushingStreamHandler
            ):
                existing._explicit_stream = stream
                existing._json_mode = bool(json_mode)
                if stream is not None:
                    existing.setStream(stream)
                existing.setLevel(lvl)
                existing.setFormatter(formatter)
                return existing
        handler = _FlushingStreamHandler(stream=stream, json_mode=json_mode)
        handler.setLevel(lvl)
        handler.setFormatter(formatter)
        logger.addHandler(handler)
        return handler

    @classmethod
    def getLogger(
        cls,
        name: str,
        level: LevelArg = logging.INFO,
        stream: Optional[TextIO] = None,
        fmt: Optional[str] = None,
        datefmt: Optional[str] = None,
        propagate: bool = False,
        json_mode: bool = False,
    ) -> logging.Logger:
        """Return a configured stdlib logger without duplicate WMC handlers."""
        clean_name = str(name or "").strip() or "wmc"
        lvl = cls.resolveLevel(level)
        logger = logging.getLogger(clean_name)
        logger.setLevel(lvl)
        logger.propagate = bool(propagate)
        cls.configureHandler(
            logger,
            stream=stream,
            level=lvl,
            fmt=fmt,
            datefmt=datefmt,
            json_mode=json_mode,
        )
        return logger

    @classmethod
    def detachHandlers(cls, logger: logging.Logger) -> int:
        """Remove and close all WMC-managed handlers attached to logger."""
        removed = 0
        for handler in list(logger.handlers):
            if getattr(handler, "_wmc_handler", False):
                logger.removeHandler(handler)
                handler.close()
                removed += 1
        return removed

    # Legacy snake_case compatibility aliases.
    resolve_level = resolveLevel
    build_formatter = buildFormatter
    configure_handler = configureHandler
    get_logger = getLogger
    detach_handlers = detachHandlers
