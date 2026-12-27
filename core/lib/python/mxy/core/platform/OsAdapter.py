"""Cross-OS environment, user directory, and Python executable adapter."""

import os
from pathlib import Path
import shutil
import sys
from typing import Callable, Mapping, Optional, Sequence


class OsAdapter:
    """Normalizes OS family detection, user dirs, and executable lookup."""

    OS_MACOS = "macos"
    OS_LINUX = "linux"
    OS_WINDOWS = "windows"
    OS_UNKNOWN = "unknown"

    def __init__(
        self,
        platform_name: Optional[str] = None,
        environ: Optional[Mapping[str, str]] = None,
        home_dir: Optional[str | Path] = None,
        which_fn: Optional[Callable[[str], Optional[str]]] = None,
        executable: Optional[str] = None,
        path_exists_fn: Optional[Callable[[str], bool]] = None,
    ) -> None:
        """Initialize OS adapter with optional injected host seams."""
        self._platform_name = (
            sys.platform if platform_name is None else str(platform_name)
        )
        self._environ: Mapping[str, str] = (
            os.environ if environ is None else environ
        )
        self._home_dir = home_dir
        self._which_fn = shutil.which if which_fn is None else which_fn
        self._executable = executable
        self._path_exists_fn = (
            (lambda p: Path(p).is_file())
            if path_exists_fn is None
            else path_exists_fn
        )

    @classmethod
    def detectOsFamily(cls, platform_name: Optional[str] = None) -> str:
        """Map sys.platform string to macos, linux, windows, or unknown."""
        raw = sys.platform if platform_name is None else platform_name
        norm = str(raw or "").strip().lower()
        if norm.startswith(("darwin", "macos")):
            return cls.OS_MACOS
        if norm.startswith("linux"):
            return cls.OS_LINUX
        if norm.startswith(("win", "cygwin", "msys")):
            return cls.OS_WINDOWS
        return cls.OS_UNKNOWN

    def osFamily(self) -> str:
        """Return canonical OS family name for this adapter instance."""
        return self.detectOsFamily(self._platform_name)

    def isMacOs(self) -> bool:
        """Return True when this adapter targets macOS."""
        return self.osFamily() == self.OS_MACOS

    def isLinux(self) -> bool:
        """Return True when this adapter targets Linux."""
        return self.osFamily() == self.OS_LINUX

    def isWindows(self) -> bool:
        """Return True when this adapter targets Windows."""
        return self.osFamily() == self.OS_WINDOWS

    @staticmethod
    def _cleanPath(raw: str | Path) -> Path:
        """Convert raw path string to Path while normalizing Windows slashes."""
        text = str(raw or "").strip()
        if os.name != "nt" and "\\" in text:
            text = text.replace("\\", "/")
        return Path(text)

    @staticmethod
    def _cleanAppName(app_name: str) -> str:
        """Validate and strip app_name directory segment."""
        clean = str(app_name or "").strip().strip("/\\")
        if not clean or "/" in clean or "\\" in clean or ".." in clean:
            raise ValueError(f"Invalid app_name segment: {app_name!r}")
        return clean

    def homeDir(self) -> Path:
        """Resolve the user home directory from seam, env, or Path.home()."""
        if self._home_dir is not None:
            return self._cleanPath(self._home_dir)
        if self.isWindows():
            user_prof = self._environ.get("USERPROFILE")
            if user_prof:
                return self._cleanPath(user_prof)
            drive = self._environ.get("HOMEDRIVE", "")
            home_path = self._environ.get("HOMEPATH", "")
            if drive and home_path:
                return self._cleanPath(f"{drive}{home_path}")
        home_env = self._environ.get("HOME")
        if home_env:
            return self._cleanPath(home_env)
        return Path.home()

    def userConfigDir(self, app_name: str = "wmc") -> Path:
        """Return OS-idiomatic per-user configuration directory for app_name."""
        app = self._cleanAppName(app_name)
        family = self.osFamily()
        if family == self.OS_WINDOWS:
            base = self._environ.get("APPDATA")
            root = (
                self._cleanPath(base)
                if base
                else (self.homeDir() / "AppData" / "Roaming")
            )
            return root / app
        if family == self.OS_MACOS:
            xdg = self._environ.get("XDG_CONFIG_HOME")
            if xdg:
                return self._cleanPath(xdg) / app
            return self.homeDir() / "Library" / "Application Support" / app
        xdg = self._environ.get("XDG_CONFIG_HOME")
        root = self._cleanPath(xdg) if xdg else (self.homeDir() / ".config")
        return root / app

    def userCacheDir(self, app_name: str = "wmc") -> Path:
        """Return OS-idiomatic per-user cache directory for app_name."""
        app = self._cleanAppName(app_name)
        family = self.osFamily()
        if family == self.OS_WINDOWS:
            base = self._environ.get("LOCALAPPDATA")
            root = (
                self._cleanPath(base)
                if base
                else (self.homeDir() / "AppData" / "Local")
            )
            return root / app / "Cache"
        if family == self.OS_MACOS:
            xdg = self._environ.get("XDG_CACHE_HOME")
            if xdg:
                return self._cleanPath(xdg) / app
            return self.homeDir() / "Library" / "Caches" / app
        xdg = self._environ.get("XDG_CACHE_HOME")
        root = self._cleanPath(xdg) if xdg else (self.homeDir() / ".cache")
        return root / app

    def userStateDir(self, app_name: str = "wmc") -> Path:
        """Return OS-idiomatic per-user persistent state directory."""
        app = self._cleanAppName(app_name)
        family = self.osFamily()
        if family == self.OS_WINDOWS:
            base = self._environ.get("LOCALAPPDATA")
            root = (
                self._cleanPath(base)
                if base
                else (self.homeDir() / "AppData" / "Local")
            )
            return root / app / "State"
        if family == self.OS_MACOS:
            xdg = self._environ.get("XDG_STATE_HOME")
            if xdg:
                return self._cleanPath(xdg) / app
            return (
                self.homeDir()
                / "Library"
                / "Application Support"
                / app
                / "state"
            )
        xdg = self._environ.get("XDG_STATE_HOME")
        root = (
            self._cleanPath(xdg)
            if xdg
            else (self.homeDir() / ".local" / "state")
        )
        return root / app

    def findExecutable(self, names: str | Sequence[str]) -> Optional[str]:
        """Return first executable found on PATH from candidate names."""
        candidates = [names] if isinstance(names, str) else list(names)
        for raw_name in candidates:
            name = str(raw_name or "").strip()
            if not name:
                continue
            try:
                found = self._which_fn(name)
            except OSError:
                found = None
            if found:
                return str(found)
        return None

    def pythonExecutable(self) -> str:
        """Return active or discovered Python interpreter executable path."""
        if self._executable is not None:
            cand = str(self._executable).strip()
            if cand:
                return cand
        if sys.executable:
            return str(sys.executable)
        found = self.findExecutable(("python3", "python", "python.exe"))
        return found or "python3"

    def pythonwExecutable(self, fallback_python: bool = False) -> Optional[str]:
        """Return headless pythonw.exe on Windows or active Python on POSIX."""
        if not self.isWindows():
            return self.pythonExecutable()
        py_path = self.pythonExecutable()
        norm = py_path.replace("\\", "/")
        sep = "\\" if "\\" in py_path else "/"
        if norm.lower().endswith("pythonw.exe"):
            return py_path
        if "/" in norm:
            parent, leaf = norm.rsplit("/", 1)
            if leaf.lower() in ("python.exe", "python3.exe", "python"):
                sib_posix = f"{parent}/pythonw.exe"
                sib_native = sib_posix.replace("/", sep)
                if self._path_exists_fn(sib_native) or self._path_exists_fn(sib_posix):
                    return sib_native
        found = self.findExecutable(("pythonw.exe", "pythonw"))
        if found:
            return found
        return py_path if fallback_python else None
