import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from .AtomicFileWriter import AtomicFileWriter
from .BaseWorkspacePaths import BaseWorkspacePaths
from .CliWrapperCatalog import CliWrapperCatalog
from .DependencyHygieneVerifier import DependencyHygieneVerifier
from .LocalOverlayLinker import LocalOverlayLinker
from .VenvSyncEngine import VenvSyncEngine

"""PEP 420 virtualenv .pth bootstrapper and zero-CWD named PATH CLI installer."""

"""PEP 420 virtualenv .pth bootstrapper and zero-CWD named PATH CLI installer."""

import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from .AtomicFileWriter import AtomicFileWriter
from .BaseWorkspacePaths import BaseWorkspacePaths
from .CliWrapperCatalog import CliWrapperCatalog
from .LocalOverlayLinker import LocalOverlayLinker


class WorkspaceEnvInstaller:
    """Installs metaclaw_workspace.pth and zero-CWD named CLI wrappers."""

    PTH_FILENAME = "metaclaw_workspace.pth"
    WORKSPACE_ENV_VAR = BaseWorkspacePaths.WORKSPACE_ROOT_ENV_VAR
    METAXY_BIN_SUBDIR = "metaxy"
    WRAPPER_MARKER = "Zero-CWD MetaClaw PATH CLI wrapper"
    SUBCOMMAND_PREPEND_ARGS: Dict[str, Dict[str, Tuple[str, ...]]] = {
        "chelax": { "status": ("diagnose",), }
    }
    NAMED_BINARIES: Tuple[str, ...] = (
        "mm", "metamedia", "qs", "hcip", "rfq", "audiox", "hays75", "metafin", "sprint", "chelax",
        "wmc"
    )
    PRIMARY_TARGETS: Dict[str, Optional[str]] = {
        "mm": "metamedia/bin/metamedia.py", "metamedia": "metamedia/bin/metamedia.py",
        "qs": "qs/bin/qs_takeout.py", "hcip": None, "rfq": "rfq/bin/dispatch_rfqs.py",
        "audiox": None, "hays75": "hays75/bin/publish_portal.py",
        "metafin": "metafin/bin/metafin_cli.py", "sprint": "todo/bin/gemx_sprint.py",
        "chelax": None, "wmc": None
    }
    SUBCOMMAND_TARGETS: Dict[str, Dict[str, str]] = {
        "metamedia": {
            "serve-api": "metamedia/bin/serve_api.py", "daemon": "metamedia/bin/run_daemon.py",
            "ingest-social": "metamedia/bin/ingest_social.py",
            "deploy-cloudrun": "metamedia/bin/deploy_cloudrun.py",
            "web-shell": "metamedia/bin/generate_web_shell.py",
            "capture-fixture": "metamedia/bin/capture_site_fixture.py"
        },
        "qs": {"web": "qs/bin/qs_web.py"},
        "rfq": {
            "hub": "rfq/bin/metacomm_hub.py", "auto": "rfq/bin/run_rfq_auto.py",
            "dispatch": "rfq/bin/dispatch_rfqs.py"
        },
        "hays75": {
            "deck": "hays75/bin/check_meeting_deck.py",
            "check-deck": "hays75/bin/check_meeting_deck.py",
        },
        "metafin": {"serve": "metafin/bin/serve_metafin.py"},
        "hcip": {
            "spec": "hcip/bin/build_spec.py",
            "site": "hcip/bin/build_site.py",
            "website": "hcip/bin/build_website.py",
            "web": "hcip/bin/build_website.py",
            "bom": "hcip/bin/compile_bom.py",
            "era": "hcip/bin/build_era_eoi.py",
            "deck": "hcip/bin/build_deck.py",
            "family": "hcip/bin/build_family_guide.py",
            "portal": "hcip/bin/publish_hip_portal.py",
            "yt": "hcip/bin/fetch_yt_markdown.py",
            "test": "hcip/bin/run_hcip_tests.py",
            "tests": "hcip/bin/run_hcip_tests.py",
            "gantt": "hcip/bin/render_gantt.py",
            "dot": "hcip/bin/render_dot.py",
            "blueprint": "hcip/bin/render_site_blueprint.py",
            "corpus": "hcip/bin/compile_corpus_indexes.py",
            "cpa": "hcip/bin/compile_cpa_workbook.py",
            "atmb": "hcip/bin/scrape_atmb.py",
            "migrate": "hcip/bin/migrate_hcip_data.py",
            "split-md": "hcip/bin/split_md_for_gemini.py",
        },
        "audiox": {
            "meetings": "audiox/bin/run_meetings_pipeline.py",
            "pipeline": "audiox/bin/run_meetings_pipeline.py",
            "import": "audiox/bin/import_recordings.py",
            "prep": "audiox/bin/prep_interview_audio.py",
            "serve": "audiox/bin/prep_interview_audio.py", "live": "audiox/bin/metaudio_live.py",
            "corpus": "audiox/bin/export_corpus_queue.py",
            "html": "audiox/bin/render_conversation_html.py",
            "speakers": "audiox/bin/resolve_speakers.py",
            "clean": "audiox/bin/clean_interview_audio.py",
            "bundle": "audiox/bin/bundle_analysis.py", "summaries": "audiox/bin/bundle_summaries.py"
        },
        "chelax": {
            "server": "todo/bin/chelax_server.py", "bridge": "todo/bin/gemx_bridge.py",
            "serve": "todo/bin/chelax_server.py", "status": "todo/bin/wmc_services.py",
            "tabs": "todo/bin/chelax_tabs.py", "ingest": "todo/bin/sync_todos.py",
            "hodo": "todo/bin/sync_todos.py", "sprint": "todo/bin/chelax_sprint.py",
            "exec": "todo/bin/chelax_exec.py", "prompt": "todo/bin/chelax_prompt.py",
            "services": "todo/bin/wmc_services.py", "test": "todo/bin/run_tests.py",
            "bundle": "todo/bin/bundle_project.py", "scan": "todo/bin/scan_workspace.py",
            "check-gemx": "gemx/bin/check_gemx.js"
        },
        "wmc": {
            "env": "common/bin/install_workspace_env.py",
            "test": "todo/bin/run_tests.py",
            "tests": "todo/bin/run_tests.py",
            "sprint": "todo/bin/gemx_sprint.py",
            "bridge": "todo/bin/gemx_bridge.py",
            "ingest": "todo/bin/sync_todos.py",
            "hodo": "todo/bin/sync_todos.py",
            "bundle": "todo/bin/bundle_project.py",
            "scan": "todo/bin/scan_workspace.py",
            "release": "todo/bin/wmc_release.py",
            "bump-version": "todo/bin/bump_version.py",
            "services": "todo/bin/wmc_services.py",
            "exec": "todo/bin/gemx_exec.py",
            "prompt": "todo/bin/gemx_prompt.py",
            "sync-vendor": "common/bin/sync_vendor.py",
            "fill-pdf": "common/bin/fill_pdf.py",
            "codemod": "common/bin/codemod_style.py",
        },
    }

    def __init__(
        self, projects_root: Optional[str | Path] = None, venv_root: Optional[str | Path] = None,
        default_venv: Optional[str | Path] = None, site_packages_dir: Optional[str | Path] = None,
        python_executable: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None,
        sys_prefix: Optional[str | Path] = None, sys_base_prefix: Optional[str | Path] = None,
        runner: Optional[Callable[[List[str], Dict[str, str]], int]] = None,
        venv_sync: Optional[VenvSyncEngine] = None,
        dep_verifier: Optional[DependencyHygieneVerifier] = None
    ) -> None:
        """Configure workspace root, virtualenv seams, and subprocess runner."""
        self.environ: Mapping[str, str] = os.environ if environ is None else environ
        self.projects_root: Path = BaseWorkspacePaths.resolveWorkspaceRoot(
            projects_root=projects_root, environ=self.environ
        )
        self._explicit_venv = Path(venv_root).expanduser() if venv_root else None
        self._fallback_venv = Path(default_venv).expanduser() if default_venv else None
        self._explicit_site_packages = (
            Path(site_packages_dir).expanduser() if site_packages_dir else None
        )
        self._explicit_python = (
            Path(python_executable).expanduser() if python_executable else None
        )
        self.sys_prefix: Path = (
            Path(sys_prefix).expanduser().resolve()
            if sys_prefix is not None else Path(sys.prefix).resolve()
        )
        self.sys_base_prefix: Path = (
            Path(sys_base_prefix).expanduser().resolve()
            if sys_base_prefix is not None else Path(sys.base_prefix).resolve()
        )
        self._runner = runner
        self._venv_sync = venv_sync
        self._dep_verifier = dep_verifier

    def _usesCoreCutover(self) -> bool:
        """Return True once common/ has been cut over to core/ on disk."""
        return (self.projects_root / "core").is_dir()

    def _activePthFilename(self) -> str:
        """Return metaxy_workspace.pth post-cutover, else legacy .pth name."""
        if self._usesCoreCutover():
            return CliWrapperCatalog.PTH_FILENAME
        return self.PTH_FILENAME

    def _activeBinaries(self) -> Tuple[str, ...]:
        """Return 19-binary Stage-6 CLI roster once core/ exists on disk."""
        if self._usesCoreCutover():
            return CliWrapperCatalog.NAMED_BINARIES
        return self.NAMED_BINARIES

    def discoverPythonLibDirs(self) -> List[Path]:
        """Return ordered <project>/lib/python paths with core/common first."""
        formal = BaseWorkspacePaths.discoverFormalProjects(self.projects_root)
        lead = "core" if self._usesCoreCutover() else "common"
        ordered = [lead] + [p for p in formal if p != lead]
        seen: set = set()
        lib_dirs: List[Path] = []
        for proj in ordered:
            cand = (self.projects_root / proj / "lib" / "python").resolve()
            if cand.is_dir() and cand not in seen:
                seen.add(cand)
                lib_dirs.append(cand)
        return lib_dirs

    def resolveVenvRoot(self) -> Optional[Path]:
        """Resolve virtualenv root preferring explicit arg or unified .venv."""
        if self._explicit_venv is not None:
            resolved = self._explicit_venv.resolve()
            if not resolved.is_dir():
                raise FileNotFoundError(f"Virtualenv root not found: {resolved}")
            return resolved
        ws_venv = self.projects_root / ".venv"
        if (ws_venv / "pyvenv.cfg").is_file():
            return ws_venv.resolve()
        raw_env = str(self.environ.get("VIRTUAL_ENV") or "").strip()
        if raw_env:
            env_venv = Path(raw_env).expanduser().resolve()
            if env_venv.is_dir():
                return env_venv
        if (
            self.sys_prefix != self.sys_base_prefix
            or (self.sys_prefix / "pyvenv.cfg").is_file()
        ):
            return self.sys_prefix
        for cand in (self._fallback_venv, self.projects_root.parent / ".venv"):
            if cand is not None and (cand / "pyvenv.cfg").is_file():
                return cand.resolve()
        return None

    def resolveSitePackagesDir(self, venv_root: Optional[Path] = None) -> Optional[Path]:
        """Locate site-packages inside the resolved virtualenv root."""
        if self._explicit_site_packages is not None:
            return self._explicit_site_packages.resolve()
        eff_venv = venv_root if venv_root is not None else self.resolveVenvRoot()
        if eff_venv is None:
            return None
        py_ver = f"python{sys.version_info.major}.{sys.version_info.minor}"
        preferred = eff_venv / "lib" / py_ver / "site-packages"
        if preferred.is_dir():
            return preferred.resolve()
        lib_root = eff_venv / "lib"
        if lib_root.is_dir():
            matches = sorted(
                p.resolve() for p in lib_root.glob("python*/site-packages") if p.is_dir()
            )
            if matches:
                return matches[-1]
        win_site = eff_venv / "Lib" / "site-packages"
        if win_site.is_dir():
            return win_site.resolve()
        return None

    @staticmethod
    def _resolveVenvBinDir(venv_root: Path) -> Path:
        """Return POSIX bin/ or Windows Scripts/ directory inside venv_root."""
        scripts_dir = venv_root / "Scripts"
        if (venv_root / "bin").is_dir() or not scripts_dir.is_dir():
            return venv_root / "bin"
        return scripts_dir

    @classmethod
    def _resolveMetaxyVenvBinDir(cls, venv_root: Path) -> Path:
        """Return isolated bin/metaxy (or Scripts/metaxy) inside venv_root."""
        return cls._resolveVenvBinDir(venv_root) / cls.METAXY_BIN_SUBDIR

    @classmethod
    def _isMetaxyWrapperFile(cls, candidate: Path) -> bool:
        """Return True when candidate carries a Metaxy or MetaClaw marker."""
        return CliWrapperCatalog.isGeneratedWrapper(candidate)

    def _findLegacyVenvWrappers(
        self, venv_root: Optional[Path], include_root_bin: bool = False
    ) -> List[str]:
        """List stale wrappers in venv bin and retired wrappers in bin dirs."""
        found: List[str] = []
        if venv_root is not None:
            raw_bin = self._resolveVenvBinDir(venv_root)
            if raw_bin.is_dir():
                for name in CliWrapperCatalog.allPrunableNames():
                    cand = raw_bin / name
                    if self._isMetaxyWrapperFile(cand):
                        found.append(cand.as_posix())
        if self._usesCoreCutover():
            managed_dirs: List[Path] = []
            if include_root_bin:
                managed_dirs.append(self.projects_root / "bin")
            if venv_root is not None:
                managed_dirs.append(self._resolveMetaxyVenvBinDir(venv_root))
            for b_dir in managed_dirs:
                if not b_dir.is_dir():
                    continue
                for retired in CliWrapperCatalog.RETIRED_BINARIES:
                    cand = b_dir / retired
                    if self._isMetaxyWrapperFile(cand):
                        found.append(cand.as_posix())
        return list(dict.fromkeys(found))

    def _pruneLegacyVenvWrappers(
        self,
        venv_root: Optional[Path],
        site_pkg: Optional[Path] = None,
        include_root_bin: bool = False,
    ) -> List[str]:
        """Remove stale venv wrappers, retired CLIs, and legacy .pth files."""
        pruned: List[str] = []
        for path_str in self._findLegacyVenvWrappers(
            venv_root, include_root_bin=include_root_bin
        ):
            try:
                Path(path_str).unlink()
                pruned.append(path_str)
            except OSError:
                continue
        if self._usesCoreCutover() and site_pkg is not None:
            for leg_pth in CliWrapperCatalog.LEGACY_PTH_FILENAMES:
                cand_pth = site_pkg / leg_pth
                if cand_pth.is_file():
                    try:
                        cand_pth.unlink()
                        pruned.append(cand_pth.as_posix())
                    except OSError:
                        continue
        return pruned

    def resolvePythonExecutable(self, venv_root: Optional[Path] = None) -> Path:
        """Return target Python executable preferring the active virtualenv."""
        if self._explicit_python is not None:
            return self._explicit_python
        eff_venv = venv_root if venv_root is not None else self.resolveVenvRoot()
        if eff_venv is not None:
            bin_dir = self._resolveVenvBinDir(eff_venv)
            for name in ("python3", "python", "python.exe"):
                cand = bin_dir / name
                if cand.is_file() or cand.is_symlink():
                    return cand
        return Path(sys.executable)

    def renderPthContent(self) -> str:
        """Render PEP 420 .pth content ordering core/common lib/python first."""
        brand = "Metaxy" if self._usesCoreCutover() else "MetaClaw"
        header = (
            f"# Generated by {brand} WorkspaceEnvInstaller (zero-PYTHONPATH PEP 420)"
        )
        lines = [header] + [p.as_posix() for p in self.discoverPythonLibDirs()]
        return "\n".join(lines) + "\n"

    def renderWrapperScript(
        self,
        binary_name: str,
        python_exe: Optional[Path] = None,
        venv_root: Optional[Path] = None,
    ) -> str:
        """Render zero-CWD executable Python CLI wrapper for binary_name."""
        clean_name = str(binary_name or "").strip()
        active_bins = self._activeBinaries()
        if clean_name not in active_bins:
            raise ValueError(f"Unsupported workspace binary wrapper: {clean_name!r}")
        is_core = self._usesCoreCutover()
        marker = (
            CliWrapperCatalog.WRAPPER_MARKER if is_core else self.WRAPPER_MARKER
        )
        core_slug = "core" if is_core else "common"
        eff_venv = venv_root if venv_root is not None else self.resolveVenvRoot()
        eff_py = python_exe or self.resolvePythonExecutable(eff_venv)
        py_str = str(eff_py)
        shebang = (
            f"#!{py_str}"
            if (" " not in py_str and len(py_str) <= 240)
            else "#!/usr/bin/env python3"
        )
        root_literal = repr(self.projects_root.as_posix())
        venv_literal = (
            f"Path({eff_venv.as_posix()!r})" if eff_venv is not None else "None"
        )
        env_literal = repr(self.WORKSPACE_ENV_VAR)
        name_literal = repr(clean_name)
        return "\n".join(
            [
                shebang,
                f'"""{marker} for {clean_name}."""',
                "",
                "import os",
                "import sys",
                "from pathlib import Path",
                "",
                f"_DEFAULT_ROOT = Path({root_literal})",
                f"_DEFAULT_VENV = {venv_literal}",
                f"_RAW_ENV = os.environ.get({env_literal}, '').strip()",
                "_ROOT = (",
                "    Path(_RAW_ENV).expanduser().resolve()",
                "    if _RAW_ENV and Path(_RAW_ENV).expanduser().is_dir()",
                "    else _DEFAULT_ROOT",
                ")",
                f"os.environ.setdefault({env_literal}, str(_ROOT))",
                f"_CORE_LIB = _ROOT / {core_slug!r} / 'lib' / 'python'",
                "if _CORE_LIB.is_dir() and str(_CORE_LIB) not in sys.path:",
                "    sys.path.insert(0, str(_CORE_LIB))",
                "",
                f"from mxy.{core_slug} import workspace  # noqa: E402",
                "",
                "if __name__ == '__main__':",
                "    _inst = workspace.WorkspaceEnvInstaller(",
                "        projects_root=_ROOT, default_venv=_DEFAULT_VENV",
                "    )",
                f"    raise SystemExit(_inst.dispatchCli({name_literal}, sys.argv[1:]))",
                "",
            ]
        )

    @staticmethod
    def _writeExecutableAtomic(target_path: Path, content: str) -> None:
        """Atomically write executable UTF-8 script and set mode 0o755."""
        AtomicFileWriter.writeTextAtomic(target_path, content)
        target_path.chmod(0o755)

    def installEnv(
        self,
        require_venv: bool = False,
        include_root_bin: bool = True,
        sync_deps: bool = False,
    ) -> Dict[str, Any]:
        """Write .pth, sync .venv deps, install CLI wrappers, and wire overlays."""
        sync_res: Optional[Dict[str, Any]] = None
        synced_venv: Optional[Path] = None
        if sync_deps:
            eng = self._venv_sync or VenvSyncEngine(
                projects_root=self.projects_root,
                venv_root=self._explicit_venv,
                environ=self.environ,
            )
            sync_res = eng.syncRequirements()
            if not sync_res["ok"]:
                raise RuntimeError(str(sync_res.get("error") or "Venv sync failed."))
            if (eng.venv_root / "pyvenv.cfg").is_file():
                synced_venv = eng.venv_root
        venv_root = synced_venv if synced_venv is not None else self.resolveVenvRoot()
        site_pkg = self.resolveSitePackagesDir(venv_root)
        if require_venv and (venv_root is None or site_pkg is None):
            raise RuntimeError("No active Python virtualenv with site-packages detected.")
        py_exe = self.resolvePythonExecutable(venv_root)
        lib_dirs = self.discoverPythonLibDirs()
        pth_name, active_bins = self._activePthFilename(), self._activeBinaries()
        pth_path: Optional[Path] = None
        if site_pkg is not None:
            site_pkg.mkdir(parents=True, exist_ok=True)
            pth_path = site_pkg / pth_name
            AtomicFileWriter.writeTextAtomic(pth_path, self.renderPthContent())
        bin_targets: List[Path] = [self.projects_root / "bin"] if include_root_bin else []
        venv_metaxy = self._resolveMetaxyVenvBinDir(venv_root) if venv_root else None
        if venv_metaxy is not None and venv_metaxy not in bin_targets:
            bin_targets.append(venv_metaxy)
        written_wrappers: List[str] = []
        for bin_dir in bin_targets:
            bin_dir.mkdir(parents=True, exist_ok=True)
            for name in active_bins:
                wrapper_path = bin_dir / name
                script_text = self.renderWrapperScript(
                    name, python_exe=py_exe, venv_root=venv_root
                )
                self._writeExecutableAtomic(wrapper_path, script_text)
                written_wrappers.append(wrapper_path.as_posix())
        pruned_legacy = self._pruneLegacyVenvWrappers(
            venv_root, site_pkg=site_pkg, include_root_bin=include_root_bin
        )
        overlay = LocalOverlayLinker(self.projects_root, environ=self.environ).installLinks()
        venv_bin_str = venv_metaxy.as_posix() if venv_metaxy is not None else None
        return {
            "ok": bool(overlay["ok"]),
            "projects_root": self.projects_root.as_posix(),
            "venv_detected": venv_root is not None,
            "venv_root": venv_root.as_posix() if venv_root is not None else None,
            "site_packages": site_pkg.as_posix() if site_pkg is not None else None,
            "pth_written": pth_path is not None,
            "pth_path": pth_path.as_posix() if pth_path is not None else None,
            "lib_dirs": [p.as_posix() for p in lib_dirs],
            "root_bin_dir": (self.projects_root / "bin").as_posix() if include_root_bin else None,
            "venv_bin_dir": venv_bin_str,
            "venv_metaxy_bin_dir": venv_bin_str,
            "binaries": list(active_bins),
            "written_wrappers": written_wrappers,
            "pruned_legacy_wrappers": pruned_legacy,
            "overlay_links": overlay,
            "venv_sync": sync_res,
        }

    def _verifyPthEntries(
        self,
        venv_root: Optional[Path],
        site_pkg: Optional[Path],
        lib_dirs: Sequence[str],
        require_venv: bool,
    ) -> Tuple[Optional[Path], bool, List[str]]:
        """Verify active .pth presence, lib/python entries, and stale .pth absence."""
        errors: List[str] = []
        pth_name = self._activePthFilename()
        pth_path = (site_pkg / pth_name) if site_pkg is not None else None
        if venv_root is None or site_pkg is None:
            if require_venv:
                errors.append("No active Python virtualenv detected.")
            return pth_path, False, errors
        if pth_path is None or not pth_path.is_file():
            errors.append(f"Missing .pth file: {pth_path}")
            return pth_path, False, errors
        if self._usesCoreCutover():
            for leg_name in CliWrapperCatalog.LEGACY_PTH_FILENAMES:
                leg_p = site_pkg / leg_name
                if leg_p.is_file():
                    errors.append(f"Stale legacy .pth file present: {leg_p}")
        present = {
            ln.strip()
            for ln in pth_path.read_text(encoding="utf-8").splitlines()
            if ln.strip() and not ln.strip().startswith("#")
        }
        missing = [d for d in lib_dirs if d not in present]
        if missing:
            errors.append(f"Missing lib/python entries in {pth_path}: {missing}")
            return pth_path, False, errors
        return pth_path, len(errors) == 0, errors

    def checkEnv(
        self,
        require_venv: bool = False,
        include_root_bin: bool = True,
        check_deps: bool = False,
        check_node: bool = False,
    ) -> Dict[str, Any]:
        """Verify .pth, CLI wrappers, stamps, Node >= 22, and overlay symlinks."""
        venv_root = self.resolveVenvRoot()
        site_pkg = self.resolveSitePackagesDir(venv_root)
        lib_dirs = [p.as_posix() for p in self.discoverPythonLibDirs()]
        pth_path, pth_ok, errors = self._verifyPthEntries(
            venv_root, site_pkg, lib_dirs, require_venv
        )
        active_bins = self._activeBinaries()
        bin_dirs: List[Path] = [self.projects_root / "bin"] if include_root_bin else []
        venv_metaxy = self._resolveMetaxyVenvBinDir(venv_root) if venv_root else None
        if venv_metaxy is not None and venv_metaxy not in bin_dirs:
            bin_dirs.append(venv_metaxy)
        missing_binaries: List[str] = []
        installed_binaries: List[str] = []
        for bin_dir in bin_dirs:
            for name in active_bins:
                cand = bin_dir / name
                if cand.is_file() and os.access(cand, os.X_OK):
                    installed_binaries.append(cand.as_posix())
                else:
                    missing_binaries.append(cand.as_posix())
        if missing_binaries:
            errors.append(f"Missing or non-executable CLI wrappers: {missing_binaries}")
        legacy_wrappers = self._findLegacyVenvWrappers(
            venv_root, include_root_bin=include_root_bin
        )
        if legacy_wrappers:
            errors.append(
                f"Legacy or retired CLI wrappers still present (run --install to prune): {legacy_wrappers}"
            )
        venv_stamp: Optional[Dict[str, Any]] = None
        if check_deps and venv_root is not None:
            eng = self._venv_sync or VenvSyncEngine(
                projects_root=self.projects_root, venv_root=venv_root, environ=self.environ
            )
            venv_stamp = eng.checkStamp()
            if not venv_stamp["in_sync"]:
                errors.append("Virtualenv requirements.stamp is missing or out of date.")
        node_check: Optional[Dict[str, Any]] = None
        stray_nm: List[str] = []
        if check_node:
            dep_ver = self._dep_verifier or DependencyHygieneVerifier(
                projects_root=self.projects_root
            )
            node_check = dep_ver.checkNodeVersion()
            stray_nm = dep_ver.findStrayNodeModules()
            if not node_check["ok"]:
                errors.extend(node_check["errors"])
            if stray_nm:
                errors.append(f"Stray node_modules directories present: {stray_nm}")
        overlay = LocalOverlayLinker(self.projects_root, environ=self.environ).checkLinks()
        errors.extend(overlay["errors"])
        venv_bin_str = venv_metaxy.as_posix() if venv_metaxy is not None else None
        return {
            "ok": len(errors) == 0,
            "projects_root": self.projects_root.as_posix(),
            "venv_detected": venv_root is not None,
            "venv_root": venv_root.as_posix() if venv_root is not None else None,
            "site_packages": site_pkg.as_posix() if site_pkg is not None else None,
            "pth_path": pth_path.as_posix() if pth_path is not None else None,
            "pth_ok": pth_ok,
            "lib_dirs": lib_dirs,
            "root_bin_dir": (self.projects_root / "bin").as_posix() if include_root_bin else None,
            "venv_bin_dir": venv_bin_str,
            "venv_metaxy_bin_dir": venv_bin_str,
            "installed_binaries": installed_binaries,
            "missing_binaries": missing_binaries,
            "legacy_wrappers": legacy_wrappers,
            "overlay_links": overlay,
            "venv_stamp": venv_stamp,
            "node_check": node_check,
            "stray_node_modules": stray_nm,
            "errors": errors,
        }

    def _formatSuiteHelp(self, binary_name: str) -> str:
        """Render concise zero-backtick subcommand usage text for suite CLIs."""
        is_core = self._usesCoreCutover()
        sub_map = (
            CliWrapperCatalog.subcommandTargets(binary_name)
            if is_core
            else (self.SUBCOMMAND_TARGETS.get(binary_name) or {})
        )
        brand = "Metaxy" if is_core else "MetaClaw"
        lines = [
            f"{brand} {binary_name} CLI dispatcher ({self.projects_root})",
            f"Usage: {binary_name} <subcommand> [args...]",
            "Subcommands:",
        ]
        for sub, rel in sorted(sub_map.items()):
            lines.append(f"  {sub:<16} -> {rel}")
        return "\n".join(lines)

    def resolveDispatchTarget(
        self, binary_name: str, argv: Sequence[str] = ()
    ) -> Tuple[Optional[Path], List[str], Optional[str]]:
        """Resolve (script_path, forwarded_args, message) for binary_name."""
        clean = str(binary_name or "").strip()
        is_core = self._usesCoreCutover()
        active_bins = self._activeBinaries()
        if clean not in active_bins:
            return None, [], f"Unknown workspace CLI wrapper: {clean}"
        args = [str(a) for a in argv]
        sub_map = (
            CliWrapperCatalog.subcommandTargets(clean)
            if is_core
            else (self.SUBCOMMAND_TARGETS.get(clean) or {})
        )
        primary_rel = (
            CliWrapperCatalog.primaryTarget(clean)
            if is_core
            else self.PRIMARY_TARGETS.get(clean)
        )
        suite_proj = (
            CliWrapperCatalog.projectDirForSuite(clean) if is_core else clean
        )

        if args and not args[0].startswith("-"):
            first = args[0]
            if first in sub_map:
                target = BaseWorkspacePaths.resolveContainedPath(
                    self.projects_root, sub_map[first]
                )
                prefix = list(
                    CliWrapperCatalog.prependArgs(clean, first)
                    if is_core
                    else ((self.SUBCOMMAND_PREPEND_ARGS.get(clean) or {}).get(first) or ())
                )
                return target, [*prefix, *args[1:]], None
            if (
                primary_rel is None
                and (self.projects_root / suite_proj / "bin").is_dir()
            ):
                stem = first.replace("-", "_")
                dyn_rel = f"{suite_proj}/bin/{stem}.py"
                dyn_p = BaseWorkspacePaths.resolveContainedPath(
                    self.projects_root, dyn_rel
                )
                if dyn_p is not None and dyn_p.is_file():
                    return dyn_p, args[1:], None

        if primary_rel is not None:
            target = BaseWorkspacePaths.resolveContainedPath(
                self.projects_root, primary_rel
            )
            return target, args, None

        if not args or args[0] in ("-h", "--help", "help"):
            return None, [], self._formatSuiteHelp(clean)
        return (
            None,
            [],
            f"Unknown {clean} subcommand {args[0]!r}.\n"
            + self._formatSuiteHelp(clean),
        )

    def dispatchCli(
        self, binary_name: str, argv: Sequence[str] = ()
    ) -> int:
        """Dispatch binary_name with argv to its Zero-CWD target script."""
        args_list = [str(a) for a in argv]
        target, rest, message = self.resolveDispatchTarget(binary_name, args_list)
        active_bins = self._activeBinaries()
        primary_rel = (
            CliWrapperCatalog.primaryTarget(binary_name)
            if self._usesCoreCutover()
            else self.PRIMARY_TARGETS.get(binary_name)
        )
        if target is None:
            is_help = not args_list or args_list[0] in ("-h", "--help", "help")
            if (
                message
                and is_help
                and binary_name in active_bins
                and primary_rel is None
            ):
                print(message)
                return 0
            print(message or f"Unable to dispatch {binary_name}.", file=sys.stderr)
            return 2
        if not target.is_file():
            print(
                f"Target CLI script not found for {binary_name}: {target}",
                file=sys.stderr,
            )
            return 2
        venv_root = self.resolveVenvRoot()
        site_pkg = self.resolveSitePackagesDir(venv_root)
        pth_name = self._activePthFilename()
        has_pth = bool(site_pkg is not None and (site_pkg / pth_name).is_file())
        if target.suffix.lower() in (".js", ".mjs", ".cjs"):
            interp = shutil.which("node") or "node"
        else:
            interp = str(self.resolvePythonExecutable(venv_root))
        cmd = [interp, str(target), *rest]
        child_env = dict(self.environ)
        child_env[self.WORKSPACE_ENV_VAR] = str(self.projects_root)
        launcher = str(child_env.get("__PYVENV_LAUNCHER__") or "").strip()
        if venv_root is not None and launcher and not launcher.startswith(str(venv_root)):
            child_env.pop("__PYVENV_LAUNCHER__", None)
        if not has_pth:
            existing_pp = [
                p for p in str(child_env.get("PYTHONPATH") or "").split(os.pathsep) if p
            ]
            merged_pp = list(existing_pp)
            for lib_dir in self.discoverPythonLibDirs():
                lib_str = str(lib_dir)
                if lib_str not in merged_pp:
                    merged_pp.append(lib_str)
            if merged_pp:
                child_env["PYTHONPATH"] = os.pathsep.join(merged_pp)
        if self._runner is not None:
            return int(self._runner(cmd, child_env))
        return int(subprocess.run(cmd, env=child_env, check=False).returncode)

    discover_python_lib_dirs = discoverPythonLibDirs
    resolve_venv_root = resolveVenvRoot
    resolve_site_packages_dir = resolveSitePackagesDir
    resolve_python_executable = resolvePythonExecutable
    render_pth_content = renderPthContent
    render_wrapper_script = renderWrapperScript
    install_env = installEnv
    check_env = checkEnv
    resolve_dispatch_target = resolveDispatchTarget
    dispatch_cli = dispatchCli
