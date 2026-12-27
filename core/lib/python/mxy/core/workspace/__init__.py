"""Dynamic PEP 549/562 one-class-per-file loader for mxy.core.workspace."""

import pkgutil
from typing import List

from mxy.core.workspace.PackageExports import PackageExports as _PackageExports

__path__ = pkgutil.extend_path(__path__, __name__)
__all__: List[str] = []

__all__, __getattr__, __dir__ = _PackageExports.bind_package(
    __name__, __path__, globals(), eager=False
)
