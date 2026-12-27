"""Lazy PEP 562 loader for mxy.core (archive, log, mail, pdf, web, workspace)."""

import importlib
import importlib.machinery
import pkgutil
import sys
import types
from pathlib import Path
from typing import Any, Dict, List, Set

__path__ = pkgutil.extend_path(__path__, __name__)

_SUBPACKAGES: Set[str] = set()
_LEAF_MODULES: Set[str] = set()
_CLASS_TO_SUBPKG: Dict[str, str] = {}
__all__: List[str] = []


class _CommonPackageModule(types.ModuleType):
    """PEP 549 module subclass unwrapping legacy flat submodule aliases."""

    def __setattr__(self, name: str, value: Any) -> None:
        """Bind exported class instead of leaf module for legacy aliases."""
        if (
            name in _CLASS_TO_SUBPKG
            and isinstance(value, types.ModuleType)
            and not hasattr(value, "__path__")
            and hasattr(value, name)
        ):
            value = getattr(value, name)
        super().__setattr__(name, value)


def _scanExports() -> None:
    """Populate lazy subpackage and leaf class lookup tables lexically."""
    for _finder, mod_name, is_pkg in pkgutil.iter_modules(__path__):
        if not mod_name or mod_name.startswith("_") or mod_name.startswith("Test"):
            continue
        if is_pkg:
            _SUBPACKAGES.add(mod_name)
            if mod_name not in __all__:
                __all__.append(mod_name)
            for base_dir in __path__:
                sub_dir = Path(base_dir) / mod_name
                if not sub_dir.is_dir():
                    continue
                for _sf, cls_name, cls_is_pkg in pkgutil.iter_modules([str(sub_dir)]):
                    if cls_is_pkg or not cls_name:
                        continue
                    if cls_name.startswith("_") or cls_name.startswith("Test"):
                        continue
                    _CLASS_TO_SUBPKG.setdefault(cls_name, mod_name)
                    if cls_name not in __all__:
                        __all__.append(cls_name)
        else:
            _LEAF_MODULES.add(mod_name)
            if mod_name not in __all__:
                __all__.append(mod_name)
    __all__.sort()


def _findLegacySpec(
    fullname: str,
    _path: Any = None,
    _target: Any = None,
) -> Any:
    """Return a lazy ModuleSpec for legacy mxy.core.<ClassName> imports."""
    prefix = f"{__name__}."
    if not fullname.startswith(prefix):
        return None
    leaf = fullname[len(prefix) :]
    if "." in leaf or leaf not in _CLASS_TO_SUBPKG:
        return None
    return importlib.machinery.ModuleSpec(fullname, _LEGACY_FINDER)


def _createLegacyModule(spec: Any) -> types.ModuleType:
    """Import and return the canonical leaf module for a legacy alias spec."""
    leaf = spec.name.rsplit(".", 1)[-1]
    sub_name = _CLASS_TO_SUBPKG[leaf]
    return importlib.import_module(f"{__name__}.{sub_name}.{leaf}")


def _execLegacyModule(_module: types.ModuleType) -> None:
    """No-op exec hook because canonical leaf module is already executed."""


_LEGACY_FINDER = types.SimpleNamespace(
    _wmc_common_alias_finder=True,
    find_spec=_findLegacySpec,
    create_module=_createLegacyModule,
    exec_module=_execLegacyModule,
)


def _installLazyHooks() -> None:
    """Install PEP 549 package module class and idempotent meta_path finder."""
    pkg_mod = sys.modules.get(__name__)
    if isinstance(pkg_mod, types.ModuleType) and not isinstance(
        pkg_mod, _CommonPackageModule
    ):
        try:
            pkg_mod.__class__ = _CommonPackageModule
        except TypeError:
            pass
    sys.meta_path[:] = [
        f for f in sys.meta_path if not getattr(f, "_wmc_common_alias_finder", False)
    ]
    sys.meta_path.append(_LEGACY_FINDER)


_scanExports()
_installLazyHooks()


def __getattr__(name: str) -> Any:
    """Lazily import mxy.core subpackages and legacy class aliases."""
    if name in _SUBPACKAGES:
        sub = importlib.import_module(f"{__name__}.{name}")
        globals()[name] = sub
        return sub
    if name in _CLASS_TO_SUBPKG:
        sub_name = _CLASS_TO_SUBPKG[name]
        sub = importlib.import_module(f"{__name__}.{sub_name}")
        val = getattr(sub, name)
        globals()[name] = val
        cls_mod_key = f"{__name__}.{sub_name}.{name}"
        if cls_mod_key in sys.modules:
            sys.modules[f"{__name__}.{name}"] = sys.modules[cls_mod_key]
        return val
    if name in _LEAF_MODULES:
        mod = importlib.import_module(f"{__name__}.{name}")
        val = getattr(mod, name) if hasattr(mod, name) else mod
        globals()[name] = val
        return val
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")


def __dir__() -> List[str]:
    """Return sorted public and bound attributes for mxy.core."""
    return sorted(set(globals().keys()) | set(__all__))
