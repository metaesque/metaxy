"""Dynamic PEP 549/562 one-class-per-file loader for mxy.core.archive."""

import pkgutil
from typing import List

import mxy.core.workspace as _workspace

__path__ = pkgutil.extend_path(__path__, __name__)
__all__: List[str] = []

__all__, __getattr__, __dir__ = _workspace.PackageExports.bind_package(
    __name__, __path__, globals(), eager=False
)
