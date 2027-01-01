"""Headless single-turn JSON print driver for unmodified CLI coding agents."""

import io
import json
import os
from pathlib import Path
import select
import subprocess
import sys
import threading
import time
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from .HarnessSpec import HarnessSpec, WhichFn

"""Headless single-turn JSON print driver for unmodified CLI coding agents."""

"""Headless single-turn JSON print driver for unmodified CLI coding agents."""

import io
import json
import os
from pathlib import Path
import select
import subprocess
import sys
import threading
import time
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from .HarnessSpec import HarnessSpec, WhichFn

CmdRunner = Callable[
    [Sequence[str], Path, float], subprocess.CompletedProcess[str]
]
ClockFn = Callable[[], float]


class PrintDriver:
    """Invokes agy, gemini, claude, and codex exec --json in single-turn mode."""

    def __init__(
        self,
        cmd_runner: Optional[CmdRunner] = None,
        which_fn: Optional[WhichFn] = None,
        clock_fn: Optional[ClockFn] = None,
        popen_fn: Optional[Callable[..., Any]] = None,
        progress_fn: Optional[Callable[[str], None]] = None,
        heartbeat_sec: float = 15.0,
    ) -> None:
        """Bind injectable subprocess, streaming, lookup, and clock seams."""
        self._cmd_runner: CmdRunner = cmd_runner or self._defaultRun
        self._which_fn: Optional[WhichFn] = which_fn
        self._clock_fn: ClockFn = clock_fn or time.monotonic
        self._popen_fn: Callable[..., Any] = popen_fn or subprocess.Popen
        self._progress_fn: Optional[Callable[[str], None]] = progress_fn
        self._heartbeat_sec: float = max(0.05, float(heartbeat_sec))

    @staticmethod
    def _defaultRun(
        cmd: Sequence[str], cwd: Path, timeout_sec: float
    ) -> subprocess.CompletedProcess[str]:
        """Run one CLI command with captured UTF-8 output and bounded timeout."""
        try:
            return subprocess.run(
                list(cmd),
                cwd=str(cwd),
                capture_output=True,
                text=True,
                timeout=timeout_sec,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            out = exc.stdout if isinstance(exc.stdout, str) else ""
            err = f"Command timed out after {timeout_sec}s"
            return subprocess.CompletedProcess(list(cmd), 124, out, err)
        except (OSError, subprocess.SubprocessError) as exc:
            return subprocess.CompletedProcess(list(cmd), 127, "", str(exc))

    @classmethod
    def _serializeSchema(cls, schema: Any) -> Optional[str]:
        """Convert dict or string json_schema into a compact JSON CLI argument."""
        if schema is None:
            return None
        if isinstance(schema, str):
            clean = schema.strip()
            return clean or None
        return json.dumps(schema, separators=(",", ":"))

    def buildCommand(
        self,
        request: Mapping[str, Any],
        binary_path: Optional[str] = None,
    ) -> List[str]:
        """Construct provider-accurate headless print argv without vendor drift."""
        spec = HarnessSpec.getProvider(str(request["provider"]))
        pid = spec["id"]
        if "print" not in spec["transports"]:
            raise ValueError(f"Provider {pid!r} does not support print transport.")
        exe = str(binary_path or spec["binary"])
        prompt = str(request["prompt"])
        if pid == "agy":
            return self._buildAgyCommand(exe, request, prompt)
        if pid == "codex":
            return self._buildCodexCommand(exe, request, prompt)
        cmd: List[str] = [exe, "-p", prompt, "--output-format", "json"]
        if request.get("model"):
            cmd.extend(["--model", str(request["model"])])
        if pid == "gemini" and request.get("sandbox"):
            cmd.append("--sandbox")
        if pid == "claude":
            for add_dir in request.get("add_dirs") or ():
                cmd.extend(["--add-dir", str(add_dir)])
        return cmd

    @classmethod
    def _buildAgyCommand(
        cls, exe: str, request: Mapping[str, Any], prompt: str
    ) -> List[str]:
        """Build agy --print=<prompt> argv using json or stream-json format."""
        out_fmt = "stream-json" if request.get("stream") else "json"
        cmd: List[str] = [exe, "--output-format", out_fmt]
        if request.get("effort"):
            cmd.extend(["--effort", str(request["effort"])])
        if request.get("mode"):
            cmd.extend(["--mode", str(request["mode"])])
        if request.get("model"):
            cmd.extend(["--model", str(request["model"])])
        for add_dir in request.get("add_dirs") or ():
            cmd.extend(["--add-dir", str(add_dir)])
        schema_txt = cls._serializeSchema(request.get("json_schema"))
        if schema_txt:
            cmd.extend(["--json-schema", schema_txt])
        if request.get("sandbox"):
            cmd.append("--sandbox")
        cmd.append(f"--print={prompt}")
        return cmd

    @classmethod
    def _buildCodexCommand(
        cls, exe: str, request: Mapping[str, Any], prompt: str
    ) -> List[str]:
        """Build codex exec --json argv (never -p, which selects a profile)."""
        cmd: List[str] = [exe, "exec", "--json"]
        if request.get("model"):
            cmd.extend(["--model", str(request["model"])])
        cmd.append(prompt)
        return cmd

    @staticmethod
    def _defaultProgress(line: str) -> None:
        """Write one live progress line to stderr and flush immediately."""
        sys.stderr.write(f"{line}\n")
        sys.stderr.flush()

    def _emitProgress(self, provider: str, elapsed_sec: float, msg: str) -> None:
        """Format and dispatch a timestamped single-line progress update."""
        sink = self._progress_fn or self._defaultProgress
        sink(f"[{provider} +{max(0, int(elapsed_sec))}s] {msg}")

    @classmethod
    def _unwrapEnvelope(cls, event: Any) -> Any:
        """Flatten agy 1.6.5 {'event': kind, kind: {...}} NDJSON envelopes."""
        if not isinstance(event, Mapping):
            return event
        ev_name = event.get("event")
        if isinstance(ev_name, str) and ev_name:
            nested = event.get(ev_name)
            if isinstance(nested, Mapping):
                outer = {k: v for k, v in event.items() if k != ev_name}
                merged = {**outer, **dict(nested)}
                merged.setdefault("type", ev_name)
                return merged
        return event

    @staticmethod
    def _relativizeHint(raw_val: str, cwd: Optional[Path] = None) -> str:
        """Shorten sandbox or workspace prefixes before slicing progress text."""
        clean = " ".join(str(raw_val or "").strip().split())
        if cwd is not None:
            for base in (cwd, cwd.parent):
                prefix = str(base).rstrip("/") + "/"
                if clean.startswith(prefix):
                    clean = clean[len(prefix) :]
                    break
        return clean[:72]

    @classmethod
    def _summarizeToolTarget(
        cls, params: Any, cwd: Optional[Path] = None
    ) -> str:
        """Extract a short relative path or command hint from tool parameters."""
        if not isinstance(params, Mapping):
            return ""
        lower_map = {str(k).lower(): v for k, v in params.items()}
        for key in (
            "path",
            "file_path",
            "target",
            "command",
            "commandline",
            "cmd",
            "directorypath",
            "pattern",
        ):
            val = lower_map.get(key)
            if isinstance(val, str) and val.strip():
                return cls._relativizeHint(val, cwd=cwd)
        return ""

    @classmethod
    def formatStreamEvent(
        cls, event: Mapping[str, Any], cwd: Optional[Path] = None
    ) -> Optional[str]:
        """Summarize one stream-json NDJSON event into a concise progress line."""
        unwrapped = cls._unwrapEnvelope(event)
        if not isinstance(unwrapped, Mapping):
            return None
        ev_type = str(
            unwrapped.get("type") or unwrapped.get("event") or ""
        ).strip().lower()
        if ev_type == "init":
            cid = str(unwrapped.get("conversation_id") or "").strip()
            short_id = cid[:8]
            return f"session started ({short_id})" if short_id else "session started"
        if cls._isTerminalEvent(unwrapped):
            status = str(unwrapped.get("status") or "done").strip()
            usage = unwrapped.get("usage")
            toks = usage.get("total_tokens") if isinstance(usage, Mapping) else None
            return (
                f"completed ({status}, tokens={toks})"
                if toks is not None
                else f"completed ({status})"
            )
        step = (
            unwrapped.get("step")
            if isinstance(unwrapped.get("step"), Mapping)
            else unwrapped
        )
        st = str(step.get("status") or step.get("state") or "").strip().lower()
        s_type = str(step.get("step_type") or ev_type).strip().lower()
        dur = step.get("duration_seconds")
        dur_lbl = f", {float(dur):.1f}s" if isinstance(dur, (int, float)) else ""

        if (
            s_type == "agent_response"
            and st == "done"
            and not unwrapped.get("text_delta")
            and not step.get("text_delta")
            and isinstance(step.get("usage"), Mapping)
        ):
            u_map = step["usage"]
            idx = step.get("step_index", "?")
            in_t = u_map.get("input_tokens", 0)
            out_t = u_map.get("output_tokens", 0)
            th_t = u_map.get("thinking_tokens", 0)
            d_txt = f"{float(dur):.1f}s" if isinstance(dur, (int, float)) else "done"
            return f"step {idx} llm ({d_txt}): in={in_t} out={out_t} think={th_t}"

        t_info = step.get("tool_info") or unwrapped.get("tool_info")
        if isinstance(t_info, Mapping):
            t_name = str(
                t_info.get("name")
                or t_info.get("tool_name")
                or step.get("tool_name")
                or "tool"
            ).strip()
            hint = cls._summarizeToolTarget(
                t_info.get("parameters") or t_info.get("args"), cwd=cwd
            )
            state_tag = (
                f" ({st}{dur_lbl})" if st in ("active", "done", "error") else ""
            )
            prefix = f"tool {t_name}{state_tag}"
            return f"{prefix}: {hint}" if hint else prefix
        if ev_type in ("tool_use", "tool_call", "command_execution"):
            name = str(
                unwrapped.get("name") or unwrapped.get("tool") or ev_type
            ).strip()
            hint = cls._summarizeToolTarget(
                unwrapped.get("input") or unwrapped.get("arguments"), cwd=cwd
            )
            return f"tool {name}: {hint}" if hint else f"tool {name}"
        sub = step.get("subagent_info") or unwrapped.get("subagent_info")
        if isinstance(sub, Mapping):
            s_name = str(sub.get("name") or sub.get("agent") or "subagent").strip()
            return f"subagent {s_name}"
        if (
            unwrapped.get("text_delta")
            or step.get("text_delta")
            or s_type
            in ("text_delta", "content_block_delta", "assistant", "agent_response")
        ):
            return "generating response..."
        return None

    @staticmethod
    def _pollStdoutLine(stream: Any, wait_sec: float) -> Optional[str]:
        """Poll stream up to wait_sec; return line, '' on EOF, or None on idle."""
        if os.name == "posix" and hasattr(stream, "fileno"):
            try:
                fd = stream.fileno()
                ready, _w, _x = select.select([fd], [], [], max(0.01, wait_sec))
                if not ready:
                    return None
            except (OSError, ValueError, io.UnsupportedOperation):
                pass
        return str(stream.readline() or "")

    def _consumeStreamLines(
        self,
        proc: Any,
        provider: str,
        t0: float,
        timeout_sec: float,
        cwd: Optional[Path] = None,
    ) -> Tuple[List[str], bool]:
        """Drain child stdout NDJSON lines while emitting progress and heartbeats."""
        lines: List[str] = []
        last_msg = ""
        last_beat = t0
        events_seen = 0
        while True:
            now = self._clock_fn()
            elapsed = now - t0
            if elapsed >= timeout_sec:
                return lines, True
            if (now - last_beat) >= self._heartbeat_sec:
                self._emitProgress(
                    provider, elapsed, f"working... ({events_seen} events)"
                )
                last_beat = now
            line = self._pollStdoutLine(proc.stdout, min(1.0, timeout_sec - elapsed))
            if line is None:
                continue
            if line == "":
                return lines, False
            lines.append(line)
            clean = line.strip()
            if clean.startswith("{"):
                try:
                    obj = json.loads(clean)
                except ValueError:
                    obj = None
                if isinstance(obj, Mapping):
                    events_seen += 1
                    summary = self.formatStreamEvent(obj, cwd=cwd)
                    if summary and summary != last_msg:
                        now_ev = self._clock_fn()
                        self._emitProgress(provider, now_ev - t0, summary)
                        last_msg = summary
                        last_beat = now_ev

    def _runStreaming(
        self,
        cmd: Sequence[str],
        cwd: Path,
        timeout_sec: float,
        provider: str,
        t0: float,
    ) -> subprocess.CompletedProcess[str]:
        """Execute command via Popen while streaming NDJSON progress updates."""
        try:
            proc = self._popen_fn(
                list(cmd),
                cwd=str(cwd),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                bufsize=1,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            return subprocess.CompletedProcess(list(cmd), 127, "", str(exc))
        err_holder: List[str] = []

        def _drainErr() -> None:
            if getattr(proc, "stderr", None) is not None:
                err_holder.append(str(proc.stderr.read() or ""))

        err_thread = threading.Thread(target=_drainErr, daemon=True)
        err_thread.start()
        self._emitProgress(provider, 0.0, "starting headless stream...")
        out_lines, timed_out = self._consumeStreamLines(
            proc, provider, t0, timeout_sec, cwd=cwd
        )
        if timed_out and proc.poll() is None:
            proc.kill()
        rc = proc.wait()
        err_thread.join(timeout=1.0)
        stderr_txt = "".join(err_holder)
        if timed_out:
            msg = f"Command timed out after {timeout_sec}s"
            stderr_txt = f"{stderr_txt}\n{msg}".strip()
            rc = 124
        return subprocess.CompletedProcess(
            list(cmd), int(rc), "".join(out_lines), stderr_txt
        )

    @classmethod
    def _isTerminalEvent(cls, obj: Any) -> bool:
        """Return True when obj is a final summary envelope in a stream-json run."""
        unwrapped = cls._unwrapEnvelope(obj)
        if not isinstance(unwrapped, Mapping):
            return False
        ev_type = str(
            unwrapped.get("type") or unwrapped.get("event") or ""
        ).strip().lower()
        if ev_type == "result":
            return True
        return "status" in unwrapped and (
            "response" in unwrapped
            or "usage" in unwrapped
            or "denied_actions" in unwrapped
        )

    @classmethod
    def _extractTextFromObj(cls, obj: Any) -> str:
        """Extract assistant output text from parsed CLI JSON payloads."""
        if isinstance(obj, str):
            return obj
        if isinstance(obj, Mapping):
            for key in ("result", "response", "output", "text", "content"):
                val = obj.get(key)
                if isinstance(val, str) and val.strip():
                    return val
            for nested in ("message", "item", "data"):
                sub = obj.get(nested)
                if isinstance(sub, Mapping):
                    txt = cls._extractTextFromObj(sub)
                    if txt:
                        return txt
        if isinstance(obj, list):
            for item in reversed(obj):
                txt = cls._extractTextFromObj(item)
                if txt:
                    return txt
        return ""

    @classmethod
    def _detectSoftDenial(cls, parsed: Any, stderr_text: str) -> str:
        """Return actionable error text when headless CLI soft-denies tools."""
        if not isinstance(parsed, Mapping):
            return ""
        denied = parsed.get("denied_actions")
        if not isinstance(denied, list) or not denied:
            return ""
        resp_txt = str(parsed.get("response") or "").strip()
        if resp_txt:
            return ""
        names: List[str] = []
        for item in denied:
            if isinstance(item, Mapping):
                lbl = str(item.get("display_name") or item.get("action") or "").strip()
                if lbl and lbl not in names:
                    names.append(lbl)
        joined = ", ".join(names) or "tool"
        hint = (stderr_text or "").strip()
        if hint:
            return f"Headless tool permission denied ({joined}): {hint}"
        return f"Headless tool permission denied ({joined}); try --mode auto."

    @classmethod
    def parseJsonOutput(cls, stdout_text: str) -> Tuple[Optional[Any], str]:
        """Parse single JSON or NDJSON stdout into (parsed_obj, extracted_text)."""
        raw = str(stdout_text or "").strip()
        if not raw:
            return None, ""
        try:
            parsed = cls._unwrapEnvelope(json.loads(raw))
            return parsed, cls._extractTextFromObj(parsed) or raw
        except ValueError:
            pass
        events: List[Any] = []
        for line in raw.splitlines():
            clean = line.strip()
            if not clean or not clean.startswith("{"):
                continue
            try:
                events.append(cls._unwrapEnvelope(json.loads(clean)))
            except ValueError:
                continue
        if events:
            last = events[-1]
            if cls._isTerminalEvent(last):
                txt = cls._extractTextFromObj(last) or cls._extractTextFromObj(events)
                return last, txt or raw
            return events, cls._extractTextFromObj(events) or raw
        return None, raw

    @staticmethod
    def _withParentWorkspaceDir(
        norm: Mapping[str, Any], cwd_path: Path
    ) -> Dict[str, Any]:
        """Grant parent Makefile and symlinked core read access under Seatbelt."""
        updated = dict(norm)
        if updated.get("provider") not in ("agy", "claude"):
            return updated
        parent_dir = cwd_path.parent
        if not (parent_dir / ".Makefile.inherit").is_file():
            return updated
        existing = list(updated.get("add_dirs") or ())
        resolved_set = {str(cwd_path)}
        for item in existing:
            cand = Path(str(item)).expanduser()
            resolved_set.add(
                str(cand.resolve() if cand.is_absolute() else (cwd_path / cand).resolve())
            )
        extras = [parent_dir]
        if (parent_dir / "core").exists():
            extras.append((parent_dir / "core").resolve())
        for extra_dir in extras:
            if str(extra_dir) not in resolved_set:
                existing.append(str(extra_dir))
                resolved_set.add(str(extra_dir))
        updated["add_dirs"] = existing
        return updated

    def run(self, request: Mapping[str, Any]) -> Dict[str, Any]:
        """Execute one headless JSON or stream-json print task and return result."""
        t0 = self._clock_fn()
        norm = HarnessSpec.normalizeRequest({**dict(request), "transport": "print"})
        provider = norm["provider"]
        bin_path = HarnessSpec.resolveBinary(provider, "print", which_fn=self._which_fn)
        if not bin_path:
            return HarnessSpec.buildResult(
                provider=provider,
                transport="print",
                ok=False,
                exit_code=127,
                error=f"CLI binary not found on PATH for {provider}",
            )
        cwd_path = (
            Path(norm["cwd"]).expanduser().resolve() if norm["cwd"] else Path.cwd()
        )
        cmd_req = self._withParentWorkspaceDir(norm, cwd_path)
        cmd = self.buildCommand(cmd_req, binary_path=bin_path)
        if norm.get("stream"):
            proc = self._runStreaming(
                cmd, cwd_path, float(norm["timeout_sec"]), provider, t0
            )
        else:
            proc = self._cmd_runner(cmd, cwd_path, float(norm["timeout_sec"]))
        elapsed_ms = int((self._clock_fn() - t0) * 1000)
        parsed, text_out = self.parseJsonOutput(proc.stdout or "")
        denial_err = self._detectSoftDenial(parsed, proc.stderr or "")
        ok = (proc.returncode == 0) and not denial_err
        if (
            denial_err
            and isinstance(parsed, Mapping)
            and not str(parsed.get("response") or "").strip()
        ):
            text_out = ""
        exit_code = proc.returncode if ok else (proc.returncode or 1)
        err_msg = (
            ""
            if ok
            else (denial_err or (proc.stderr or "").strip() or f"exit {proc.returncode}")
        )
        return HarnessSpec.buildResult(
            provider=provider,
            transport="print",
            ok=ok,
            output=text_out,
            exit_code=exit_code,
            duration_ms=elapsed_ms,
            parsed_json=parsed,
            stderr=proc.stderr or "",
            error=err_msg,
            meta={"command": cmd},
        )
