"""ACP v1 stdio JSON-RPC 2.0 execution driver for unmodified CLI agents."""

import io
import json
import os
from pathlib import Path
import select
import subprocess
import time
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from .HarnessSpec import HarnessSpec, WhichFn

PopenFn = Callable[..., Any]
ClockFn = Callable[[], float]


class AcpDriver:
    """Drives ACP v1 JSON-RPC 2.0 stdio sessions with bounded timeouts."""

    PROTOCOL_VERSION: int = 1
    CLIENT_INFO: Dict[str, str] = {"name": "mxy-core-harness", "version": "1.0.0"}

    def __init__(
        self,
        popen_fn: Optional[PopenFn] = None,
        which_fn: Optional[WhichFn] = None,
        clock_fn: Optional[ClockFn] = None,
    ) -> None:
        """Bind injectable subprocess, binary lookup, and monotonic clock seams."""
        self._popen_fn: PopenFn = popen_fn or subprocess.Popen
        self._which_fn: Optional[WhichFn] = which_fn
        self._clock_fn: ClockFn = clock_fn or time.monotonic

    def buildCommand(
        self,
        request: Mapping[str, Any],
        binary_path: Optional[str] = None,
    ) -> List[str]:
        """Build unmodified ACP v1 stdio command argv for the target provider."""
        spec = HarnessSpec.getProvider(str(request["provider"]))
        if "acp" not in spec["transports"]:
            raise ValueError(f"Provider {spec['id']!r} does not support ACP.")
        exe = str(binary_path or spec["acp_binary"] or spec["binary"])
        cmd: List[str] = [exe, *list(spec.get("acp_args") or ())]
        if spec["id"] == "agy":
            for add_dir in request.get("add_dirs") or ():
                cmd.extend(["--add-dir", str(add_dir)])
        return cmd

    @classmethod
    def encodeRpc(
        cls,
        method: str,
        params: Optional[Mapping[str, Any]] = None,
        req_id: Optional[int] = None,
    ) -> str:
        """Serialize one newline-delimited JSON-RPC 2.0 message."""
        msg: Dict[str, Any] = {"jsonrpc": "2.0", "method": str(method)}
        if req_id is not None:
            msg["id"] = int(req_id)
        if params is not None:
            msg["params"] = dict(params)
        return json.dumps(msg, separators=(",", ":")) + "\n"

    @classmethod
    def parseRpcLine(cls, raw_line: str) -> Optional[Dict[str, Any]]:
        """Parse one stdout line as a JSON-RPC object, returning None if noise."""
        txt = str(raw_line or "").strip()
        if not txt or not txt.startswith("{"):
            return None
        try:
            loaded = json.loads(txt)
        except ValueError:
            return None
        return loaded if isinstance(loaded, dict) else None

    @classmethod
    def _extractChunkText(cls, payload: Any) -> str:
        """Extract assistant text from an ACP session/update or prompt result."""
        if isinstance(payload, str):
            return payload
        if not isinstance(payload, Mapping):
            return ""
        for key in ("text", "output", "delta", "message"):
            val = payload.get(key)
            if isinstance(val, str) and val:
                return val
        for nested_key in ("update", "content", "result"):
            nested = payload.get(nested_key)
            if isinstance(nested, Mapping):
                found = cls._extractChunkText(nested)
                if found:
                    return found
            elif isinstance(nested, list):
                parts = [cls._extractChunkText(item) for item in nested]
                joined = "".join(p for p in parts if p)
                if joined:
                    return joined
        return ""

    def _readLine(self, stream: Any, deadline: float) -> str:
        """Read one line from stream before deadline or raise TimeoutError."""
        remaining = deadline - self._clock_fn()
        if remaining <= 0:
            raise TimeoutError("ACP stdio timed out waiting for response.")
        if os.name == "posix" and hasattr(stream, "fileno"):
            try:
                fd = stream.fileno()
                ready, _w, _x = select.select([fd], [], [], remaining)
                if not ready:
                    raise TimeoutError("ACP stdio timed out waiting for data.")
            except (OSError, ValueError, io.UnsupportedOperation):
                pass
        line = stream.readline()
        if self._clock_fn() > deadline:
            raise TimeoutError("ACP stdio exceeded deadline.")
        return str(line or "")

    def _exchangeRpc(
        self,
        proc: Any,
        req_id: int,
        method: str,
        params: Mapping[str, Any],
        deadline: float,
    ) -> Tuple[Dict[str, Any], List[str]]:
        """Send one JSON-RPC request and read until the matching id response."""
        wire = self.encodeRpc(method, params=params, req_id=req_id)
        proc.stdin.write(wire)
        proc.stdin.flush()
        chunks: List[str] = []
        while True:
            line = self._readLine(proc.stdout, deadline)
            if not line:
                raise RuntimeError(f"ACP EOF before response to {method}")
            msg = self.parseRpcLine(line)
            if msg is None:
                continue
            if msg.get("id") == req_id:
                if "error" in msg and msg["error"] is not None:
                    raise RuntimeError(f"ACP {method} error: {msg['error']}")
                res = msg.get("result")
                return (dict(res) if isinstance(res, Mapping) else {}), chunks
            if msg.get("method") == "session/update":
                chunk = self._extractChunkText(msg.get("params"))
                if chunk:
                    chunks.append(chunk)

    @classmethod
    def _terminateProcess(cls, proc: Any) -> Tuple[int, str]:
        """Close stdin, terminate process cleanly, and collect stderr."""
        try:
            if getattr(proc, "stdin", None) is not None:
                proc.stdin.close()
        except OSError:
            pass
        stderr_txt = ""
        try:
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=2.0)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait(timeout=2.0)
            if getattr(proc, "stderr", None) is not None:
                stderr_txt = str(proc.stderr.read() or "")
        except OSError:
            pass
        code = proc.poll()
        return (0 if code is None else int(code)), stderr_txt

    def _runSession(
        self,
        proc: Any,
        req: Mapping[str, Any],
        cwd_path: Path,
        deadline: float,
    ) -> Tuple[str, Dict[str, Any], str]:
        """Execute initialize, session/new, session/prompt, and shutdown."""
        init_res, _ = self._exchangeRpc(
            proc,
            1,
            "initialize",
            {
                "protocolVersion": self.PROTOCOL_VERSION,
                "clientInfo": dict(self.CLIENT_INFO),
                "clientCapabilities": {},
            },
            deadline,
        )
        sess_res, _ = self._exchangeRpc(
            proc,
            2,
            "session/new",
            {"cwd": str(cwd_path), "mcpServers": []},
            deadline,
        )
        sess_id = str(sess_res.get("sessionId") or sess_res.get("id") or "")
        if not sess_id:
            raise RuntimeError("ACP session/new returned no sessionId.")
        prompt_res, chunks = self._exchangeRpc(
            proc,
            3,
            "session/prompt",
            {
                "sessionId": sess_id,
                "prompt": [{"type": "text", "text": req["prompt"]}],
            },
            deadline,
        )
        try:
            proc.stdin.write(self.encodeRpc("shutdown", params={}))
            proc.stdin.flush()
        except OSError:
            pass
        output = "".join(chunks) or self._extractChunkText(prompt_res)
        return output, {"initialize": init_res, "prompt": prompt_res}, sess_id

    def run(self, request: Mapping[str, Any]) -> Dict[str, Any]:
        """Run one bounded ACP v1 stdio task and return a canonical result."""
        t0 = self._clock_fn()
        norm = HarnessSpec.normalizeRequest({**dict(request), "transport": "acp"})
        provider = norm["provider"]
        bin_path = HarnessSpec.resolveBinary(provider, "acp", which_fn=self._which_fn)
        if not bin_path:
            return HarnessSpec.buildResult(
                provider=provider,
                transport="acp",
                ok=False,
                exit_code=127,
                error=f"ACP binary not found on PATH for {provider}",
            )
        cmd = self.buildCommand(norm, binary_path=bin_path)
        cwd_path = Path(norm["cwd"]).expanduser().resolve() if norm["cwd"] else Path.cwd()
        deadline = t0 + float(norm["timeout_sec"])
        proc = None
        try:
            proc = self._popen_fn(
                cmd,
                cwd=str(cwd_path),
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                bufsize=1,
            )
            output, parsed, sess_id = self._runSession(proc, norm, cwd_path, deadline)
            exit_code, stderr_txt = self._terminateProcess(proc)
            elapsed_ms = int((self._clock_fn() - t0) * 1000)
            return HarnessSpec.buildResult(
                provider=provider,
                transport="acp",
                ok=True,
                output=output,
                exit_code=exit_code,
                duration_ms=elapsed_ms,
                parsed_json=parsed,
                stderr=stderr_txt,
                meta={"command": cmd, "session_id": sess_id},
            )
        except (OSError, RuntimeError, TimeoutError, ValueError) as exc:
            exit_code, stderr_txt = (
                self._terminateProcess(proc) if proc is not None else (1, "")
            )
            elapsed_ms = int((self._clock_fn() - t0) * 1000)
            return HarnessSpec.buildResult(
                provider=provider,
                transport="acp",
                ok=False,
                exit_code=exit_code or 1,
                duration_ms=elapsed_ms,
                stderr=stderr_txt,
                error=str(exc),
                meta={"command": cmd},
            )
