"""Headless single-turn JSON print driver for unmodified CLI coding agents."""

import json
from pathlib import Path
import subprocess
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
    ) -> None:
        """Bind injectable subprocess, binary lookup, and clock seams."""
        self._cmd_runner: CmdRunner = cmd_runner or self._defaultRun
        self._which_fn: Optional[WhichFn] = which_fn
        self._clock_fn: ClockFn = clock_fn or time.monotonic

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
        """Build agy --print=<prompt> argv keeping flags ahead of prompt."""
        cmd: List[str] = [exe, "--output-format", "json"]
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
        """Parse single JSON or JSONL stdout into (parsed_obj, extracted_text)."""
        raw = str(stdout_text or "").strip()
        if not raw:
            return None, ""
        try:
            parsed = json.loads(raw)
            return parsed, cls._extractTextFromObj(parsed) or raw
        except ValueError:
            pass
        events: List[Any] = []
        for line in raw.splitlines():
            clean = line.strip()
            if not clean or not clean.startswith("{"):
                continue
            try:
                events.append(json.loads(clean))
            except ValueError:
                continue
        if events:
            return events, cls._extractTextFromObj(events) or raw
        return None, raw

    def run(self, request: Mapping[str, Any]) -> Dict[str, Any]:
        """Execute one headless JSON print task and return a canonical result."""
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
        cmd = self.buildCommand(norm, binary_path=bin_path)
        cwd_path = Path(norm["cwd"]).expanduser().resolve() if norm["cwd"] else Path.cwd()
        proc = self._cmd_runner(cmd, cwd_path, float(norm["timeout_sec"]))
        elapsed_ms = int((self._clock_fn() - t0) * 1000)
        parsed, text_out = self.parseJsonOutput(proc.stdout or "")
        denial_err = self._detectSoftDenial(parsed, proc.stderr or "")
        ok = (proc.returncode == 0) and not denial_err
        if denial_err and isinstance(parsed, Mapping) and not str(parsed.get("response") or "").strip():
            text_out = ""
        exit_code = proc.returncode if ok else (proc.returncode or 1)
        err_msg = "" if ok else (denial_err or (proc.stderr or "").strip() or f"exit {proc.returncode}")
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
