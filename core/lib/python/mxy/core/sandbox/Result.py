"""Immutable execution result value class for sandbox subprocess runs."""

from typing import Any, Dict, Mapping


class Result:
    """Stores exit status, captured streams, timing, and backend metadata."""

    def __init__(
        self,
        exit_code: int,
        stdout: str = "",
        stderr: str = "",
        elapsed_ms: int | float = 0,
        timed_out: bool = False,
        backend_name: str = "",
    ) -> None:
        """Initialize normalized sandbox execution outcome fields."""
        self.exit_code: int = int(exit_code)
        self.stdout: str = "" if stdout is None else str(stdout)
        self.stderr: str = "" if stderr is None else str(stderr)
        self.elapsed_ms: int = max(0, int(round(float(elapsed_ms))))
        self.timed_out: bool = bool(timed_out)
        self.backend_name: str = str(backend_name or "").strip()

    @property
    def ok(self) -> bool:
        """Return True when the command exited 0 without timing out."""
        return self.exit_code == 0 and not self.timed_out

    def combinedOutput(self) -> str:
        """Return stdout and stderr concatenated cleanly without extra blanks."""
        parts = [p for p in (self.stdout, self.stderr) if p]
        return "\n".join(parts)

    def toDict(self) -> Dict[str, Any]:
        """Serialize result fields into a JSON-compatible dictionary."""
        return {
            "exit_code": self.exit_code,
            "stdout": self.stdout,
            "stderr": self.stderr,
            "elapsed_ms": self.elapsed_ms,
            "timed_out": self.timed_out,
            "backend_name": self.backend_name,
            "ok": self.ok,
        }

    @classmethod
    def fromDict(cls, data: Mapping[str, Any]) -> "Result":
        """Reconstruct a Result instance from a serialized dictionary."""
        return cls(
            exit_code=int(data.get("exit_code", 0)),
            stdout=str(data.get("stdout") or ""),
            stderr=str(data.get("stderr") or ""),
            elapsed_ms=int(data.get("elapsed_ms") or 0),
            timed_out=bool(data.get("timed_out", False)),
            backend_name=str(data.get("backend_name") or ""),
        )

    def __eq__(self, other: object) -> bool:
        """Compare two Result instances by serialized fields."""
        if not isinstance(other, Result):
            return NotImplemented
        return self.toDict() == other.toDict()

    def __repr__(self) -> str:
        """Return compact diagnostic representation of Result."""
        return (
            f"Result(exit_code={self.exit_code}, timed_out={self.timed_out}, "
            f"elapsed_ms={self.elapsed_ms}, backend_name={self.backend_name!r})"
        )
