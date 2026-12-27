"""Immutable execution policy for platform-agnostic sandbox runners."""

import math
import os
from pathlib import Path
from typing import Any, Dict, Iterable, List, Mapping, Optional, Tuple


class Policy:
    """Defines filesystem, network, timeout, env, and cwd sandbox bounds."""

    DEFAULT_TIMEOUT_SEC = 30.0
    DEFAULT_ENV_ALLOWLIST: Tuple[str, ...] = (
        "PATH",
        "LANG",
        "LC_ALL",
        "TMPDIR",
        "TEMP",
        "TMP",
        "SYSTEMROOT",
        "COMSPEC",
    )

    def __init__(
        self,
        read_roots: Iterable[str | Path] = (),
        write_roots: Iterable[str | Path] = (),
        allow_network: bool = False,
        timeout_sec: float = DEFAULT_TIMEOUT_SEC,
        env_allowlist: Optional[Iterable[str]] = None,
        cwd: Optional[str | Path] = None,
    ) -> None:
        """Initialize and validate normalized sandbox policy constraints."""
        self.read_roots: Tuple[Path, ...] = self._normalizePaths(read_roots)
        self.write_roots: Tuple[Path, ...] = self._normalizePaths(write_roots)
        self.allow_network: bool = bool(allow_network)
        self.timeout_sec: float = float(timeout_sec)
        raw_env = (
            self.DEFAULT_ENV_ALLOWLIST
            if env_allowlist is None
            else env_allowlist
        )
        self.env_allowlist: Tuple[str, ...] = self._normalizeEnvKeys(raw_env)
        self.cwd: Optional[Path] = (
            Path(cwd).expanduser().resolve() if cwd is not None else None
        )
        self.validate()

    @staticmethod
    def _normalizePaths(paths: Iterable[str | Path]) -> Tuple[Path, ...]:
        """Deduplicate and resolve an iterable of filesystem root paths."""
        seen: List[Path] = []
        for item in paths:
            raw = str(item or "").strip()
            if not raw:
                raise ValueError("Sandbox root path must be non-empty")
            resolved = Path(raw).expanduser().resolve()
            if resolved not in seen:
                seen.append(resolved)
        return tuple(seen)

    @staticmethod
    def _normalizeEnvKeys(keys: Iterable[str]) -> Tuple[str, ...]:
        """Deduplicate and validate allowed environment variable names."""
        seen: List[str] = []
        for key in keys:
            name = str(key or "").strip()
            if not name or "=" in name or "\x00" in name:
                raise ValueError(f"Invalid env_allowlist key: {key!r}")
            if name not in seen:
                seen.append(name)
        return tuple(seen)

    def validate(self) -> None:
        """Validate timeout, roots, cwd, and environment allowlist bounds."""
        if not math.isfinite(self.timeout_sec) or self.timeout_sec <= 0.0:
            raise ValueError(
                f"timeout_sec must be finite and > 0, got {self.timeout_sec!r}"
            )
        for root in (*self.read_roots, *self.write_roots):
            if not isinstance(root, Path) or not root.is_absolute():
                raise ValueError(f"Sandbox root must be absolute Path: {root!r}")
        if self.cwd is not None and not self.cwd.is_absolute():
            raise ValueError(f"Sandbox cwd must be absolute Path: {self.cwd!r}")

    def effectiveReadRoots(self) -> Tuple[Path, ...]:
        """Return deduplicated read roots including write_roots and cwd."""
        ordered: List[Path] = []
        candidates: List[Path] = [*self.read_roots, *self.write_roots]
        if self.cwd is not None:
            candidates.append(self.cwd)
        for path in candidates:
            if path not in ordered:
                ordered.append(path)
        return tuple(ordered)

    def buildEnv(
        self,
        base_env: Optional[Mapping[str, str]] = None,
        extra_env: Optional[Mapping[str, str]] = None,
    ) -> Dict[str, str]:
        """Build a scrubbed environment dictionary restricted to env_allowlist."""
        source = os.environ if base_env is None else base_env
        env: Dict[str, str] = {}
        for key in self.env_allowlist:
            if key in source and source[key] is not None:
                env[key] = str(source[key])
        if extra_env is not None:
            for key, value in extra_env.items():
                name = str(key or "").strip()
                if not name or "=" in name or "\x00" in name:
                    raise ValueError(f"Invalid extra_env key: {key!r}")
                env[name] = str(value)
        return env

    def toDict(self) -> Dict[str, Any]:
        """Serialize policy fields into a JSON-compatible dictionary."""
        return {
            "read_roots": [str(p) for p in self.read_roots],
            "write_roots": [str(p) for p in self.write_roots],
            "allow_network": self.allow_network,
            "timeout_sec": self.timeout_sec,
            "env_allowlist": list(self.env_allowlist),
            "cwd": str(self.cwd) if self.cwd is not None else None,
        }

    @classmethod
    def fromDict(cls, data: Mapping[str, Any]) -> "Policy":
        """Reconstruct a validated Policy from a serialized dictionary."""
        return cls(
            read_roots=data.get("read_roots") or (),
            write_roots=data.get("write_roots") or (),
            allow_network=bool(data.get("allow_network", False)),
            timeout_sec=float(data.get("timeout_sec", cls.DEFAULT_TIMEOUT_SEC)),
            env_allowlist=data.get("env_allowlist"),
            cwd=data.get("cwd"),
        )

    def __eq__(self, other: object) -> bool:
        """Compare two Policy instances by normalized field values."""
        if not isinstance(other, Policy):
            return NotImplemented
        return self.toDict() == other.toDict()

    def __repr__(self) -> str:
        """Return compact diagnostic representation of Policy."""
        return (
            f"Policy(read_roots={len(self.read_roots)}, "
            f"write_roots={len(self.write_roots)}, "
            f"allow_network={self.allow_network}, "
            f"timeout_sec={self.timeout_sec})"
        )
