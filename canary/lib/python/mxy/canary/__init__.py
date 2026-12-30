"""Lazy one-class-per-file exports for mxy.canary."""

from mxy.core.workspace.PackageExports import PackageExports

__all__, __getattr__, __dir__ = PackageExports.bindPackage(
    __name__, __path__, globals(), eager=False
)
