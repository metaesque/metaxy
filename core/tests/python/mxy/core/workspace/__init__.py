"""Namespace-extended leaf test package initializer for mxy.core.workspace."""

import importlib
import pkgutil
import sys
from pathlib import Path
from typing import List

_COMMON_ROOT = Path(__file__).resolve().parents[5]
_LIB_PYTHON = _COMMON_ROOT / "lib" / "python"
if _LIB_PYTHON.is_dir() and str(_LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(_LIB_PYTHON))

__path__ = pkgutil.extend_path(__path__, __name__)
_LIB_SUBPKG = _LIB_PYTHON / "mxy" / "core" / "workspace"
if _LIB_SUBPKG.is_dir() and str(_LIB_SUBPKG) not in __path__:
    __path__.append(str(_LIB_SUBPKG))

__all__: List[str] = []
for _finder, _mod_name, _is_pkg in pkgutil.iter_modules(__path__):
    if _is_pkg or _mod_name.startswith("_") or _mod_name.startswith("Test"):
        continue
    _module = importlib.import_module(f"{__name__}.{_mod_name}")
    if hasattr(_module, _mod_name):
        globals()[_mod_name] = getattr(_module, _mod_name)
        if _mod_name not in __all__:
            __all__.append(_mod_name)
