"""PEP 549 and PEP 562 one-class-per-file lazy package export binder."""

import importlib
import pkgutil
import sys
import types
from typing import Any, Callable, Iterable, List, MutableMapping, Optional, Tuple


class _PackageExportModule(types.ModuleType):
    """PEP 549 ModuleType subclass intercepting leaf submodule bindings."""

    def __getattribute__(self, name: str) -> Any:
        """Refresh bound class attribute when its leaf submodule is reloaded."""
        val = super().__getattribute__(name)
        if name.startswith("_"):
            return val
        mod_dict = super().__getattribute__("__dict__")
        bound_map = mod_dict.get("_wmc_bound_exports")
        if isinstance(bound_map, dict) and bound_map.get(name) is val:
            pkg_name = mod_dict.get("__name__", "")
            submod = sys.modules.get(f"{pkg_name}.{name}")
            if isinstance(submod, types.ModuleType) and hasattr(submod, name):
                latest = getattr(submod, name)
                if latest is not val:
                    bound_map[name] = latest
                    mod_dict[name] = latest
                    return latest
        return val

    def __setattr__(self, name: str, value: Any) -> None:
        """Bind exported class instead of leaf submodule on package setattr."""
        pkg_name = super().__getattribute__("__name__")
        mod_dict = super().__getattribute__("__dict__")
        resolved = PackageExports.unwrapSubmoduleAttr(pkg_name, name, value)
        super().__setattr__(name, resolved)
        if name.startswith("_"):
            return
        bound_map = mod_dict.get("_wmc_bound_exports")
        if not isinstance(bound_map, dict):
            bound_map = {}
            mod_dict["_wmc_bound_exports"] = bound_map
        if resolved is not value:
            bound_map[name] = resolved
            all_list = mod_dict.get("__all__")
            if isinstance(all_list, list) and name not in all_list:
                all_list.append(name)
        elif (
            isinstance(resolved, type)
            and getattr(resolved, "__module__", None) == f"{pkg_name}.{name}"
            and getattr(resolved, "__name__", None) == name
        ):
            bound_map[name] = resolved
        else:
            bound_map.pop(name, None)


class PackageExports:
    """Binds one-class-per-file leaf packages lazily via PEP 549 and PEP 562."""

    ExportModule = _PackageExportModule

    @classmethod
    def isExportableModule(cls, mod_name: str, is_pkg: bool = False) -> bool:
        """Return True when mod_name is a public non-test leaf class module."""
        if is_pkg or not mod_name:
            return False
        return not (mod_name.startswith("_") or mod_name.startswith("Test"))

    @classmethod
    def discoverClassNames(cls, pkg_path: Iterable[str]) -> List[str]:
        """Return sorted exportable class module names found in pkg_path."""
        names: List[str] = []
        for _finder, mod_name, is_pkg in pkgutil.iter_modules(pkg_path):
            if cls.isExportableModule(mod_name, is_pkg) and mod_name not in names:
                names.append(mod_name)
        names.sort()
        return names

    @classmethod
    def unwrapSubmoduleAttr(
        cls,
        pkg_name: str,
        symbol_name: str,
        value: Any,
    ) -> Any:
        """Extract class attribute when value is a matching leaf submodule."""
        if (
            isinstance(value, types.ModuleType)
            and not hasattr(value, "__path__")
            and cls.isExportableModule(symbol_name, is_pkg=False)
            and getattr(value, "__name__", None) == f"{pkg_name}.{symbol_name}"
            and hasattr(value, symbol_name)
        ):
            return getattr(value, symbol_name)
        return value

    @classmethod
    def installModuleClass(cls, pkg_name: str) -> Optional[types.ModuleType]:
        """Upgrade sys.modules[pkg_name] in place to PEP 549 export module."""
        mod = sys.modules.get(pkg_name)
        if isinstance(mod, types.ModuleType) and not isinstance(
            mod, _PackageExportModule
        ):
            try:
                mod.__class__ = _PackageExportModule
            except TypeError:
                return mod
        if isinstance(mod, types.ModuleType):
            mod.__dict__.setdefault("_wmc_bound_exports", {})
            return mod
        return None

    @classmethod
    def _recordBoundExport(
        cls,
        pkg_globals: MutableMapping[str, Any],
        symbol_name: str,
        value: Any,
    ) -> None:
        """Track a submodule-backed export in pkg_globals for reload sync."""
        bound_map = pkg_globals.get("_wmc_bound_exports")
        if not isinstance(bound_map, dict):
            bound_map = {}
            pkg_globals["_wmc_bound_exports"] = bound_map
        bound_map[symbol_name] = value

    @classmethod
    def loadSymbol(
        cls,
        pkg_name: str,
        pkg_globals: MutableMapping[str, Any],
        symbol_name: str,
    ) -> Any:
        """Import pkg_name.symbol_name, cache class in globals, and return it."""
        if symbol_name in pkg_globals:
            existing = pkg_globals[symbol_name]
            unwrapped = cls.unwrapSubmoduleAttr(pkg_name, symbol_name, existing)
            if unwrapped is not existing:
                pkg_globals[symbol_name] = unwrapped
                cls._recordBoundExport(pkg_globals, symbol_name, unwrapped)
            return unwrapped
        if not cls.isExportableModule(symbol_name, is_pkg=False):
            raise AttributeError(
                f"module {pkg_name!r} has no attribute {symbol_name!r}"
            )
        try:
            module = importlib.import_module(f"{pkg_name}.{symbol_name}")
        except ModuleNotFoundError as exc:
            if exc.name == f"{pkg_name}.{symbol_name}":
                raise AttributeError(
                    f"module {pkg_name!r} has no attribute {symbol_name!r}"
                ) from exc
            raise
        if not hasattr(module, symbol_name):
            raise AttributeError(
                f"module {pkg_name!r} has no attribute {symbol_name!r}"
            )
        value = getattr(module, symbol_name)
        pkg_globals[symbol_name] = value
        cls._recordBoundExport(pkg_globals, symbol_name, value)
        all_list = pkg_globals.get("__all__")
        if isinstance(all_list, list) and symbol_name not in all_list:
            all_list.append(symbol_name)
        return value

    @classmethod
    def makeGetattr(
        cls,
        pkg_name: str,
        pkg_globals: MutableMapping[str, Any],
    ) -> Callable[[str], Any]:
        """Build a PEP 562 module __getattr__ hook backed by loadSymbol."""

        def _pkgGetattr(name: str) -> Any:
            return cls.loadSymbol(pkg_name, pkg_globals, name)

        return _pkgGetattr

    @classmethod
    def makeDir(
        cls,
        pkg_globals: MutableMapping[str, Any],
    ) -> Callable[[], List[str]]:
        """Build a PEP 562 module __dir__ hook merging globals and __all__."""

        def _pkgDir() -> List[str]:
            exported = list(pkg_globals.get("__all__") or ())
            visible = {k for k in pkg_globals.keys() if k != "_wmc_bound_exports"}
            return sorted(visible | set(exported))

        return _pkgDir

    @classmethod
    def bindPackage(
        cls,
        pkg_name: str,
        pkg_path: Iterable[str],
        pkg_globals: MutableMapping[str, Any],
        eager: bool = False,
    ) -> Tuple[List[str], Callable[[str], Any], Callable[[], List[str]]]:
        """Install PEP 549 module class, populate __all__, and bind hooks."""
        pkg_globals.setdefault("_wmc_bound_exports", {})
        cls.installModuleClass(pkg_name)
        discovered = cls.discoverClassNames(pkg_path)
        all_names: List[str] = list(pkg_globals.get("__all__") or ())
        for mod_name in discovered:
            if mod_name in pkg_globals:
                cur_val = pkg_globals[mod_name]
                unwrapped = cls.unwrapSubmoduleAttr(pkg_name, mod_name, cur_val)
                if unwrapped is not cur_val:
                    pkg_globals[mod_name] = unwrapped
                    cls._recordBoundExport(pkg_globals, mod_name, unwrapped)
            if eager:
                module = importlib.import_module(f"{pkg_name}.{mod_name}")
                if hasattr(module, mod_name):
                    val = getattr(module, mod_name)
                    pkg_globals[mod_name] = val
                    cls._recordBoundExport(pkg_globals, mod_name, val)
                    if mod_name not in all_names:
                        all_names.append(mod_name)
            elif mod_name not in all_names:
                all_names.append(mod_name)
        pkg_globals["__all__"] = all_names
        getattr_fn = cls.makeGetattr(pkg_name, pkg_globals)
        dir_fn = cls.makeDir(pkg_globals)
        pkg_globals["__getattr__"] = getattr_fn
        pkg_globals["__dir__"] = dir_fn
        return all_names, getattr_fn, dir_fn

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    is_exportable_module = isExportableModule
    discover_class_names = discoverClassNames
    unwrap_submodule_attr = unwrapSubmoduleAttr
    install_module_class = installModuleClass
    _record_bound_export = _recordBoundExport
    load_symbol = loadSymbol
    make_getattr = makeGetattr
    make_dir = makeDir
    bind_package = bindPackage
