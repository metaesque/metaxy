"""Namespace-extended package bridge for mxy.core unit test discovery."""

import pkgutil
import sys
from pathlib import Path

_COMMON_ROOT = Path(__file__).resolve().parents[4]
_LIB_PYTHON = _COMMON_ROOT / "lib" / "python"
if _LIB_PYTHON.is_dir() and str(_LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(_LIB_PYTHON))

__path__ = pkgutil.extend_path(__path__, __name__)
_LIB_PKG = _LIB_PYTHON / "mxy" / "core"
if _LIB_PKG.is_dir() and str(_LIB_PKG) not in __path__:
    __path__.append(str(_LIB_PKG))
