"""Cross-OS user-level background service unit and manifest renderer."""

from pathlib import Path
import plistlib
import re
from typing import Any, Dict, List, Mapping, Optional, Sequence
from xml.sax.saxutils import escape as xml_escape

from .OsAdapter import OsAdapter


class ServiceUnitRenderer:
    """Renders launchd, systemd --user, and Windows headless service units."""

    _NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
    _ENV_KEY_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
    _PYTHON_LEAVES = frozenset({"python", "python3", "python.exe", "python3.exe"})

    def __init__(self, os_adapter: Optional[OsAdapter] = None) -> None:
        """Initialize service renderer with an optional injected OsAdapter."""
        self.os_adapter = OsAdapter() if os_adapter is None else os_adapter

    @classmethod
    def _validateName(cls, raw_name: str) -> str:
        """Validate a safe service or label identifier without path chars."""
        name = str(raw_name or "").strip()
        if not name or not cls._NAME_RE.match(name) or ".." in name:
            raise ValueError(f"Invalid service name or label: {raw_name!r}")
        return name

    @staticmethod
    def _rejectControlChars(value: str, field_name: str) -> str:
        """Reject NUL, CR, or LF characters to prevent unit file injection."""
        text = str(value)
        if "\x00" in text or "\r" in text or "\n" in text:
            raise ValueError(
                f"Control character forbidden in {field_name}: {value!r}"
            )
        return text

    @classmethod
    def _normalizeArgv(cls, argv: Sequence[str]) -> List[str]:
        """Validate non-empty argv and reject control characters in tokens."""
        if isinstance(argv, (str, bytes)):
            raise ValueError("argv must be a sequence of arguments, not str")
        items = [cls._rejectControlChars(str(a), "argv") for a in argv]
        if not items or not items[0].strip():
            raise ValueError("argv must contain a non-empty executable token")
        return items

    @classmethod
    def _normalizeEnv(
        cls,
        env: Optional[Mapping[str, str]],
    ) -> Dict[str, str]:
        """Validate environment variable names and values deterministically."""
        if not env:
            return {}
        clean: Dict[str, str] = {}
        for raw_key in sorted(env.keys()):
            key = str(raw_key or "").strip()
            if not cls._ENV_KEY_RE.match(key):
                raise ValueError(f"Invalid environment variable key: {raw_key!r}")
            clean[key] = cls._rejectControlChars(str(env[raw_key]), f"env[{key}]")
        return clean

    @staticmethod
    def _quoteSystemdArg(token: str) -> str:
        """Escape a single argument token for systemd ExecStart lines."""
        esc = token.replace("\\", "\\\\").replace('"', '\\"').replace("%", "%%")
        if not esc or any(ch.isspace() for ch in esc) or any(
            ch in esc for ch in ('"', "'", "$", ";", "&", "|", "<", ">")
        ):
            return f'"{esc}"'
        return esc

    @staticmethod
    def _quoteSystemdEnv(key: str, value: str) -> str:
        """Format a single systemd Environment= assignment safely."""
        esc = value.replace("\\", "\\\\").replace('"', '\\"').replace("%", "%%")
        return f'"{key}={esc}"'

    @staticmethod
    def _quoteBatArg(token: str) -> str:
        """Quote a token safely for Windows .bat launch commands."""
        if '"' in token:
            raise ValueError(f"Double quote unsupported in .bat arg: {token!r}")
        esc = token.replace("%", "%%")
        return f'"{esc}"'

    @staticmethod
    def _quoteWinCliArg(token: str) -> str:
        """Quote a single argument for Windows Task Scheduler Arguments."""
        if not token:
            return '""'
        if not any(ch.isspace() or ch == '"' for ch in token):
            return token
        escaped = re.sub(r'(\\*)"', r'\1\1\\"', token)
        escaped = re.sub(r"(\\+)$", r"\1\1", escaped)
        return f'"{escaped}"'

    def _rewritePythonToPythonw(
        self,
        argv: Sequence[str],
        prefer_pythonw: bool,
    ) -> List[str]:
        """Swap python.exe to headless pythonw.exe for Windows background jobs."""
        items = list(argv)
        if not prefer_pythonw or not items:
            return items
        exe = items[0]
        norm = exe.replace("\\", "/")
        leaf = norm.rsplit("/", 1)[-1].lower()
        if leaf == "pythonw.exe":
            return items
        if leaf not in self._PYTHON_LEAVES:
            return items
        if self.os_adapter.isWindows():
            found = self.os_adapter.pythonwExecutable(fallback_python=False)
            if found:
                items[0] = found
                return items
        if "/" in norm:
            sep = "\\" if "\\" in exe else "/"
            parent = norm.rsplit("/", 1)[0]
            items[0] = f"{parent}/pythonw.exe".replace("/", sep)
        else:
            items[0] = "pythonw.exe"
        return items

    def defaultInstallPath(
        self,
        service_name: str,
        os_family: Optional[str] = None,
        windows_kind: str = "bat",
    ) -> Path:
        """Return OS-idiomatic per-user install path for a rendered unit."""
        name = self._validateName(service_name)
        family = (
            self.os_adapter.osFamily()
            if os_family is None
            else OsAdapter.detectOsFamily(os_family)
        )
        if family == OsAdapter.OS_MACOS:
            return (
                self.os_adapter.homeDir()
                / "Library"
                / "LaunchAgents"
                / f"{name}.plist"
            )
        if family == OsAdapter.OS_LINUX:
            cfg_parent = self.os_adapter.userConfigDir("wmc").parent
            return cfg_parent / "systemd" / "user" / f"{name}.service"
        if family == OsAdapter.OS_WINDOWS:
            kind = str(windows_kind or "bat").strip().lower()
            if kind == "bat":
                appdata = self.os_adapter.userConfigDir("wmc").parent
                return (
                    appdata
                    / "Microsoft"
                    / "Windows"
                    / "Start Menu"
                    / "Programs"
                    / "Startup"
                    / f"{name}.bat"
                )
            if kind == "xml":
                return self.os_adapter.userConfigDir("wmc") / "tasks" / f"{name}.xml"
            raise ValueError(f"Unsupported windows_kind: {windows_kind!r}")
        raise NotImplementedError(f"Unsupported OS family: {family!r}")

    def renderLaunchdPlist(
        self,
        label: str,
        argv: Sequence[str],
        working_dir: Optional[str | Path] = None,
        env: Optional[Mapping[str, str]] = None,
        run_at_load: bool = True,
        keep_alive: bool = True,
        stdout_path: Optional[str | Path] = None,
        stderr_path: Optional[str | Path] = None,
    ) -> str:
        """Render a macOS LaunchAgents XML .plist manifest."""
        clean_label = self._validateName(label)
        clean_argv = self._normalizeArgv(argv)
        clean_env = self._normalizeEnv(env)
        payload: Dict[str, Any] = {
            "Label": clean_label,
            "ProgramArguments": clean_argv,
            "RunAtLoad": bool(run_at_load),
            "KeepAlive": bool(keep_alive),
        }
        if working_dir is not None:
            payload["WorkingDirectory"] = self._rejectControlChars(
                str(working_dir), "working_dir"
            )
        if clean_env:
            payload["EnvironmentVariables"] = clean_env
        if stdout_path is not None:
            payload["StandardOutPath"] = self._rejectControlChars(
                str(stdout_path), "stdout_path"
            )
        if stderr_path is not None:
            payload["StandardErrorPath"] = self._rejectControlChars(
                str(stderr_path), "stderr_path"
            )
        xml_bytes = plistlib.dumps(
            payload, fmt=plistlib.FMT_XML, sort_keys=True
        )
        return xml_bytes.decode("utf-8").replace("\r\n", "\n")

    def renderSystemdUnit(
        self,
        service_name: str,
        argv: Sequence[str],
        description: str = "",
        working_dir: Optional[str | Path] = None,
        env: Optional[Mapping[str, str]] = None,
        restart: str = "on-failure",
        restart_sec: int = 5,
        stdout_path: Optional[str | Path] = None,
        stderr_path: Optional[str | Path] = None,
    ) -> str:
        """Render a Linux systemd --user .service INI unit file."""
        clean_name = self._validateName(service_name)
        clean_argv = self._normalizeArgv(argv)
        clean_env = self._normalizeEnv(env)
        desc = self._rejectControlChars(
            description or f"MetaClaw {clean_name} user service", "description"
        )
        restart_policy = self._rejectControlChars(
            str(restart or "on-failure").strip(), "restart"
        )
        exec_line = " ".join(self._quoteSystemdArg(a) for a in clean_argv)

        lines: List[str] = [
            "[Unit]",
            f"Description={desc}",
            "After=network-online.target",
            "",
            "[Service]",
            "Type=simple",
            f"ExecStart={exec_line}",
            f"Restart={restart_policy}",
            f"RestartSec={max(0, int(restart_sec))}",
        ]
        if working_dir is not None:
            wd = self._rejectControlChars(str(working_dir), "working_dir")
            lines.append(f"WorkingDirectory={self._quoteSystemdArg(wd)}")
        for key, val in clean_env.items():
            lines.append(f"Environment={self._quoteSystemdEnv(key, val)}")
        if stdout_path is not None:
            out_p = self._rejectControlChars(str(stdout_path), "stdout_path")
            lines.append(f"StandardOutput=append:{out_p}")
        if stderr_path is not None:
            err_p = self._rejectControlChars(str(stderr_path), "stderr_path")
            lines.append(f"StandardError=append:{err_p}")
        lines.extend(["", "[Install]", "WantedBy=default.target", ""])
        return "\n".join(lines)

    def renderWindowsStartupBat(
        self,
        service_name: str,
        argv: Sequence[str],
        working_dir: Optional[str | Path] = None,
        env: Optional[Mapping[str, str]] = None,
        prefer_pythonw: bool = True,
    ) -> str:
        """Render a Windows Startup folder headless pythonw.exe .bat wrapper."""
        clean_name = self._validateName(service_name)
        clean_argv = self._rewritePythonToPythonw(
            self._normalizeArgv(argv), prefer_pythonw=prefer_pythonw
        )
        clean_env = self._normalizeEnv(env)
        lines: List[str] = [
            "@echo off",
            "setlocal",
            f"rem MetaClaw headless launcher for {clean_name}",
        ]
        if working_dir is not None:
            wd = self._rejectControlChars(str(working_dir), "working_dir")
            lines.append(f"cd /d {self._quoteBatArg(wd)}")
        for key, val in clean_env.items():
            if '"' in val:
                raise ValueError(
                    f"Double quote unsupported in .bat env[{key}]: {val!r}"
                )
            esc_val = val.replace("%", "%%")
            lines.append(f'set "{key}={esc_val}"')
        quoted_cmd = " ".join(self._quoteBatArg(tok) for tok in clean_argv)
        lines.append(f'start "" /b {quoted_cmd}')
        lines.append("endlocal")
        lines.append("")
        return "\n".join(lines)

    def renderWindowsTaskXml(
        self,
        task_name: str,
        argv: Sequence[str],
        description: str = "",
        working_dir: Optional[str | Path] = None,
        prefer_pythonw: bool = True,
        restart_minutes: int = 1,
        restart_count: int = 3,
    ) -> str:
        """Render a Windows Task Scheduler 1.2 XML manifest using pythonw.exe."""
        clean_name = self._validateName(task_name)
        clean_argv = self._rewritePythonToPythonw(
            self._normalizeArgv(argv), prefer_pythonw=prefer_pythonw
        )
        desc = self._rejectControlChars(
            description or f"MetaClaw {clean_name} background task",
            "description",
        )
        command_xml = xml_escape(clean_argv[0])
        args_str = " ".join(self._quoteWinCliArg(a) for a in clean_argv[1:])
        args_xml = xml_escape(args_str)
        wd_lines: List[str] = []
        if working_dir is not None:
            wd = self._rejectControlChars(str(working_dir), "working_dir")
            wd_lines.append(
                f"      <WorkingDirectory>{xml_escape(wd)}</WorkingDirectory>"
            )
        arg_lines = (
            [f"      <Arguments>{args_xml}</Arguments>"] if args_str else []
        )
        mins = max(1, int(restart_minutes))
        cnt = max(0, int(restart_count))
        lines: List[str] = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">',
            "  <RegistrationInfo>",
            f"    <URI>\\MetaClaw\\{xml_escape(clean_name)}</URI>",
            f"    <Description>{xml_escape(desc)}</Description>",
            "  </RegistrationInfo>",
            "  <Triggers>",
            "    <LogonTrigger>",
            "      <Enabled>true</Enabled>",
            "    </LogonTrigger>",
            "  </Triggers>",
            "  <Settings>",
            "    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>",
            "    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>",
            "    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>",
            "    <AllowHardTerminate>true</AllowHardTerminate>",
            "    <StartWhenAvailable>true</StartWhenAvailable>",
            "    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>",
            "    <Hidden>true</Hidden>",
            "    <RestartOnFailure>",
            f"      <Interval>PT{mins}M</Interval>",
            f"      <Count>{cnt}</Count>",
            "    </RestartOnFailure>",
            "  </Settings>",
            "  <Actions Context=\"Author\">",
            "    <Exec>",
            f"      <Command>{command_xml}</Command>",
            *arg_lines,
            *wd_lines,
            "    </Exec>",
            "  </Actions>",
            "</Task>",
            "",
        ]
        return "\n".join(lines)

    def renderForOs(
        self,
        service_name: str,
        argv: Sequence[str],
        os_family: Optional[str] = None,
        description: str = "",
        working_dir: Optional[str | Path] = None,
        env: Optional[Mapping[str, str]] = None,
        stdout_path: Optional[str | Path] = None,
        stderr_path: Optional[str | Path] = None,
        windows_kind: str = "bat",
        prefer_pythonw: bool = True,
    ) -> Dict[str, Any]:
        """Render the appropriate service unit and metadata for target OS."""
        family = (
            self.os_adapter.osFamily()
            if os_family is None
            else OsAdapter.detectOsFamily(os_family)
        )
        install_path = self.defaultInstallPath(
            service_name, os_family=family, windows_kind=windows_kind
        )
        if family == OsAdapter.OS_MACOS:
            content = self.renderLaunchdPlist(
                label=service_name,
                argv=argv,
                working_dir=working_dir,
                env=env,
                stdout_path=stdout_path,
                stderr_path=stderr_path,
            )
            fmt = "launchd-plist"
        elif family == OsAdapter.OS_LINUX:
            content = self.renderSystemdUnit(
                service_name=service_name,
                argv=argv,
                description=description,
                working_dir=working_dir,
                env=env,
                stdout_path=stdout_path,
                stderr_path=stderr_path,
            )
            fmt = "systemd-user"
        elif family == OsAdapter.OS_WINDOWS:
            kind = str(windows_kind or "bat").strip().lower()
            if kind == "xml":
                content = self.renderWindowsTaskXml(
                    task_name=service_name,
                    argv=argv,
                    description=description,
                    working_dir=working_dir,
                    prefer_pythonw=prefer_pythonw,
                )
                fmt = "windows-task-xml"
            else:
                content = self.renderWindowsStartupBat(
                    service_name=service_name,
                    argv=argv,
                    working_dir=working_dir,
                    env=env,
                    prefer_pythonw=prefer_pythonw,
                )
                fmt = "windows-startup-bat"
        else:
            raise NotImplementedError(f"Unsupported OS family: {family!r}")
        return {
            "os_family": family,
            "format": fmt,
            "filename": install_path.name,
            "install_path": install_path,
            "content": content,
        }
