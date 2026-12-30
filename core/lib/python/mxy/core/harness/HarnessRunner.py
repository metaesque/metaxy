"""Vendor-neutral execution harness orchestrating drivers and verifiers."""

from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional

from .AcpDriver import AcpDriver
from .HarnessSpec import HarnessSpec, WhichFn
from .LocalFarmDriver import LocalFarmDriver
from .PostRunVerifier import PostRunVerifier
from .PrintDriver import PrintDriver


class HarnessRunner:
    """Coordinates provider readiness, transport dispatch, and post-run checks."""

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        which_fn: Optional[WhichFn] = None,
        acp_driver: Optional[AcpDriver] = None,
        print_driver: Optional[PrintDriver] = None,
        farm_driver: Optional[LocalFarmDriver] = None,
        verifier: Optional[PostRunVerifier] = None,
    ) -> None:
        """Bind workspace root, transport drivers, and post-run verifier seams."""
        self.projects_root: Optional[Path] = (
            Path(projects_root).expanduser().resolve()
            if projects_root is not None
            else None
        )
        self._which_fn: Optional[WhichFn] = which_fn
        self.acp_driver: AcpDriver = acp_driver or AcpDriver(which_fn=which_fn)
        self.print_driver: PrintDriver = print_driver or PrintDriver(which_fn=which_fn)
        self.farm_driver: LocalFarmDriver = farm_driver or LocalFarmDriver()
        self.verifier: PostRunVerifier = verifier or PostRunVerifier(
            projects_root=self.projects_root, which_fn=which_fn
        )

    def listProviders(self) -> List[Dict[str, Any]]:
        """Return readiness rows for all CLI and local-farm providers."""
        return HarnessSpec.detectProviders(
            which_fn=self._which_fn,
            farm_config=self.farm_driver.describe(),
        )

    def doctor(self) -> Dict[str, Any]:
        """Return aggregate provider readiness and local-farm diagnostic report."""
        providers = self.listProviders()
        ready_ids = [row["id"] for row in providers if row["ready"]]
        return {
            "ok": bool(ready_ids),
            "ready_count": len(ready_ids),
            "total_count": len(providers),
            "ready_providers": ready_ids,
            "providers": providers,
            "farm": self.farm_driver.describe(),
        }

    def _dispatchTransport(self, norm: Mapping[str, Any]) -> Dict[str, Any]:
        """Dispatch normalized request to the matching transport driver."""
        tr = norm["transport"]
        if tr == "acp":
            return self.acp_driver.run(norm)
        if tr == "print":
            return self.print_driver.run(norm)
        if tr == "openai_http":
            return self.farm_driver.run(norm)
        raise ValueError(f"Unsupported transport: {tr!r}")

    def runTask(self, request: Mapping[str, Any]) -> Dict[str, Any]:
        """Normalize request, execute driver, and optionally run PostRunVerifier."""
        norm = HarnessSpec.normalizeRequest(request)
        if not norm["cwd"] and self.projects_root is not None:
            norm["cwd"] = str(self.projects_root)
        result = self._dispatchTransport(norm)
        if norm["verify"] and result.get("ok"):
            ver_res = self.verifier.verifyAll(
                norm["changed_files"], run_tests=True
            )
            result["verification"] = ver_res
            if not ver_res["ok"]:
                result["ok"] = False
                errs = "; ".join(ver_res.get("errors") or ("verification failed",))
                result["error"] = f"Post-run verification failed: {errs}"
        return result
