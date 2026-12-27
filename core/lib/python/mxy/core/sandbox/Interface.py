"""Abstract platform-agnostic sandbox runner interface and OS factory."""

from abc import ABC, abstractmethod
import importlib
import inspect
import sys
from typing import Any, List, Optional, Sequence

from .Policy import Policy
from .Result import Result


class Interface(ABC):
    """Abstract base contract for OS-specific bounded subprocess sandboxes."""

    _PLATFORM_BACKENDS = (
        ("darwin", "MacOs"),
        ("macos", "MacOs"),
        ("linux", "Linux"),
        ("win", "Windows"),
        ("cygwin", "Windows"),
        ("msys", "Windows"),
    )

    @abstractmethod
    def execute(
        self,
        argv: Sequence[str],
        policy: Optional[Policy] = None,
    ) -> Result:
        """Execute argv inside the sandbox under policy and return Result."""

    @abstractmethod
    def killTree(self, proc: Any) -> bool:
        """Terminate proc and descendant processes; return True if killed."""

    @abstractmethod
    def isSupported(self) -> bool:
        """Return True when this sandbox backend can run on the active host."""

    @classmethod
    def _resolveBackendClassName(cls, platform_name: str) -> str:
        """Map a sys.platform identifier to its sandbox backend class name."""
        norm = str(platform_name or "").strip().lower()
        for prefix, class_name in cls._PLATFORM_BACKENDS:
            if norm.startswith(prefix):
                return class_name
        raise NotImplementedError(
            f"Unsupported sandbox platform: {platform_name!r}"
        )

    @staticmethod
    def forCurrentOs(
        platform_name: Optional[str] = None,
        **kwargs: Any,
    ) -> "Interface":
        """Instantiate the matching OS sandbox backend for platform_name."""
        raw_plat = sys.platform if platform_name is None else platform_name
        class_name = Interface._resolveBackendClassName(raw_plat)
        pkg_name = __package__ or "mxy.core.sandbox"
        mod = importlib.import_module(f"{pkg_name}.{class_name}")
        backend_cls = getattr(mod, class_name)
        call_kwargs = dict(kwargs)
        if platform_name is not None and "platform_name" not in call_kwargs:
            try:
                params = inspect.signature(backend_cls.__init__).parameters
            except (TypeError, ValueError):
                params = {}
            if "platform_name" in params:
                call_kwargs["platform_name"] = platform_name
        return backend_cls(**call_kwargs)

    @staticmethod
    def _normalizeArgv(argv: Sequence[str]) -> List[str]:
        """Validate non-empty argv and coerce each token to a string."""
        if isinstance(argv, (str, bytes)):
            raise ValueError("argv must be a sequence of arguments, not str")
        items = [str(arg) for arg in argv]
        if not items or not items[0].strip():
            raise ValueError("argv must contain a non-empty executable token")
        return items

    @staticmethod
    def _resolvePolicy(policy: Optional[Policy]) -> Policy:
        """Validate policy or construct a default read-only Policy."""
        eff = Policy() if policy is None else policy
        if not isinstance(eff, Policy):
            raise TypeError(f"Expected Policy instance, got {type(eff)!r}")
        eff.validate()
        return eff

    @staticmethod
    def _coerceText(stream: Any) -> str:
        """Convert str, bytes, or None subprocess stream data to UTF-8 str."""
        if stream is None:
            return ""
        if isinstance(stream, bytes):
            return stream.decode("utf-8", errors="replace")
        return str(stream)

    @staticmethod
    def _joinPartial(first: str, second: str) -> str:
        """Concatenate pre-kill and post-kill stream fragments cleanly."""
        if first and second and second != first:
            return first + second
        return first or second
