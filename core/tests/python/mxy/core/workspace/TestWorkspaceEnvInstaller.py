"""Unit tests for mxy.common.workspace.WorkspaceEnvInstaller."""

import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Dict, List

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # noqa: E402


class TestWorkspaceEnvInstaller(unittest.TestCase):
    """Verifies PEP 420 .pth generation, named PATH binaries, and zero-CWD dispatch."""

    def _scaffoldWorkspace(self, root: Path) -> Path:
        """Create synthetic pre-cutover workspace with workspace modules."""
        ws_root = root / "ws"
        for proj in ("common", "alpha", "todo", "metamedia", "qs"):
            for sub in ("bin", "data", "docs", "lib", "tests"):
                (ws_root / proj / sub).mkdir(parents=True, exist_ok=True)
            (ws_root / proj / "lib" / "python" / "mxy" / proj).mkdir(
                parents=True, exist_ok=True
            )
        real_ws_pkg = Path(workspace.__file__).resolve().parent
        dest_ws_pkg = (
            ws_root / "common" / "lib" / "python" / "mxy" / "common" / "workspace"
        )
        dest_ws_pkg.mkdir(parents=True, exist_ok=True)
        for py_file in real_ws_pkg.glob("*.py"):
            raw_py = py_file.read_text(encoding="utf-8")
            (dest_ws_pkg / py_file.name).write_text(
                raw_py.replace("mxy.core", "mxy.common"), encoding="utf-8"
            )
        real_common_init = real_ws_pkg.parent / "__init__.py"
        if real_common_init.is_file():
            raw_init = real_common_init.read_text(encoding="utf-8")
            (
                ws_root / "common" / "lib" / "python" / "mxy" / "common" / "__init__.py"
            ).write_text(
                raw_init.replace("mxy.core", "mxy.common"), encoding="utf-8"
            )
        (ws_root / "alpha" / "lib" / "python" / "mxy" / "alpha" / "Greeter.py").write_text(
            "def greet() -> str:\n    return 'pep420-ok'\n",
            encoding="utf-8",
        )
        return ws_root

    def _scaffoldVenv(self, root: Path) -> Path:
        """Create a synthetic POSIX virtualenv layout with pyvenv.cfg and python3."""
        venv_dir = root / "venv"
        py_ver = f"python{sys.version_info.major}.{sys.version_info.minor}"
        (venv_dir / "bin").mkdir(parents=True, exist_ok=True)
        (venv_dir / "lib" / py_ver / "site-packages").mkdir(parents=True, exist_ok=True)
        (venv_dir / "pyvenv.cfg").write_text("home = /usr/bin\n", encoding="utf-8")
        (venv_dir / "bin" / "python3").symlink_to(Path(sys.executable))
        return venv_dir

    def test_discoverPythonLibDirs(self) -> None:
        """Order common/lib/python first followed by sorted formal sibling projects."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = self._scaffoldWorkspace(root)
            inst = workspace.WorkspaceEnvInstaller(projects_root=ws_root, environ={})
            dirs = inst.discoverPythonLibDirs()
            rels = [p.relative_to(ws_root).as_posix() for p in dirs]
            self.assertEqual(
                rels,
                [
                    "common/lib/python",
                    "alpha/lib/python",
                    "metamedia/lib/python",
                    "qs/lib/python",
                    "todo/lib/python",
                ],
            )

    def test_resolveVenvRoot_and_sitePackages(self) -> None:
        """Resolve virtualenv root and site-packages via explicit arg, env, or prefix."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = self._scaffoldWorkspace(root)
            venv_dir = self._scaffoldVenv(root)

            none_inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                environ={},
                sys_prefix="/usr",
                sys_base_prefix="/usr",
            )
            self.assertIsNone(none_inst.resolveVenvRoot())
            self.assertIsNone(none_inst.resolveSitePackagesDir())

            env_inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                environ={"VIRTUAL_ENV": str(venv_dir)},
                sys_prefix="/usr",
                sys_base_prefix="/usr",
            )
            self.assertEqual(env_inst.resolveVenvRoot(), venv_dir)
            site_pkg = env_inst.resolveSitePackagesDir()
            self.assertIsNotNone(site_pkg)
            assert site_pkg is not None
            self.assertTrue(site_pkg.name == "site-packages")

            with self.assertRaises(FileNotFoundError):
                workspace.WorkspaceEnvInstaller(
                    projects_root=ws_root, venv_root=root / "missing_venv"
                ).resolveVenvRoot()

    def test_resolveVenvRoot_unified(self) -> None:
        """Prefer PROJECTS_ROOT/.venv over stale VIRTUAL_ENV unless --venv set."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = self._scaffoldWorkspace(root)
            stale_venv = self._scaffoldVenv(root)
            unified_venv = ws_root / ".venv"
            (unified_venv / "bin").mkdir(parents=True, exist_ok=True)
            (unified_venv / "pyvenv.cfg").write_text(
                "home = /usr/bin\n", encoding="utf-8"
            )

            inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                environ={"VIRTUAL_ENV": str(stale_venv)},
                sys_prefix="/usr",
                sys_base_prefix="/usr",
            )
            self.assertEqual(inst.resolveVenvRoot(), unified_venv.resolve())

            explicit_inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                venv_root=stale_venv,
                environ={"VIRTUAL_ENV": str(stale_venv)},
            )
            self.assertEqual(explicit_inst.resolveVenvRoot(), stale_venv.resolve())

    def test_installEnv_isolated(self) -> None:
        """Install wrappers into venv/bin/metaxy, prune legacy shims, and verify."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = self._scaffoldWorkspace(root)
            venv_dir = self._scaffoldVenv(root)
            inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                venv_root=venv_dir,
                environ={},
            )

            legacy_shim = venv_dir / "bin" / "chelax"
            legacy_shim.write_text(
                "#!/usr/bin/env python3\n"
                '"""Zero-CWD MetaClaw PATH CLI wrapper for chelax."""\n',
                encoding="utf-8",
            )
            third_party = venv_dir / "bin" / "mm"
            third_party.write_text("#!/bin/sh\necho third-party\n", encoding="utf-8")

            pre_check = inst.checkEnv(require_venv=True)
            self.assertFalse(pre_check["ok"])
            self.assertIn(legacy_shim.as_posix(), pre_check["legacy_wrappers"])

            res = inst.installEnv(require_venv=True)
            self.assertTrue(res["ok"])
            self.assertTrue(res["pth_written"])
            self.assertEqual(res["venv_metaxy_bin_dir"], (venv_dir / "bin" / "metaxy").as_posix())
            self.assertEqual(res["pruned_legacy_wrappers"], [legacy_shim.as_posix()])
            self.assertFalse(legacy_shim.exists())
            self.assertTrue(third_party.is_file())

            pth_file = Path(res["pth_path"])
            self.assertEqual(pth_file.name, "metaclaw_workspace.pth")
            self.assertTrue(pth_file.is_file())

            for bin_dir in (ws_root / "bin", venv_dir / "bin" / "metaxy"):
                for name in inst.NAMED_BINARIES:
                    wrapper = bin_dir / name
                    self.assertTrue(wrapper.is_file(), f"Missing {wrapper}")
                    self.assertTrue(os.access(wrapper, os.X_OK))

            post_check = inst.checkEnv(require_venv=True)
            self.assertTrue(post_check["ok"], f"Errors: {post_check['errors']}")
            self.assertTrue(post_check["pth_ok"])
            self.assertEqual(post_check["legacy_wrappers"], [])

            legacy_shim.write_text(
                "#!/usr/bin/env python3\n"
                '"""Zero-CWD MetaClaw PATH CLI wrapper for chelax."""\n',
                encoding="utf-8",
            )
            dirty_check = inst.checkEnv(require_venv=True)
            self.assertFalse(dirty_check["ok"])
            self.assertIn(legacy_shim.as_posix(), dirty_check["legacy_wrappers"])

    def test_dispatchCli_routesAllNamedBinaries(self) -> None:
        """Route primary CLIs, chelax subcommands, and zero-arg suite help."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = self._scaffoldWorkspace(root)
            for rel in (
                "metamedia/bin/metamedia.py",
                "qs/bin/qs_takeout.py",
                "qs/bin/qs_web.py",
                "hcip/bin/build_spec.py",
                "rfq/bin/dispatch_rfqs.py",
                "rfq/bin/metacomm_hub.py",
                "audiox/bin/run_meetings_pipeline.py",
                "hays75/bin/publish_portal.py",
                "metafin/bin/metafin_cli.py",
                "todo/bin/gemx_sprint.py",
                "todo/bin/gemx_bridge.py",
                "todo/bin/chelax_server.py",
                "todo/bin/chelax_sprint.py",
                "todo/bin/chelax_exec.py",
                "todo/bin/chelax_prompt.py",
                "todo/bin/wmc_services.py",
                "todo/bin/run_tests.py",
            ):
                script = ws_root / rel
                script.parent.mkdir(parents=True, exist_ok=True)
                script.write_text("#!/usr/bin/env python3\n", encoding="utf-8")

            calls: List[List[str]] = []
            envs: List[Dict[str, str]] = []

            def fakeRunner(cmd: List[str], env: Dict[str, str]) -> int:
                calls.append(cmd)
                envs.append(env)
                return 0

            inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root, environ={}, runner=fakeRunner
            )
            self.assertEqual(inst.dispatchCli("mm", ["status"]), 0)
            self.assertTrue(calls[-1][1].endswith("metamedia/bin/metamedia.py"))
            self.assertEqual(calls[-1][2:], ["status"])
            self.assertEqual(envs[-1]["METACLAW_WORKSPACE_ROOT"], str(ws_root))

            self.assertEqual(inst.dispatchCli("qs", ["web", "--port", "7704"]), 0)
            self.assertTrue(calls[-1][1].endswith("qs/bin/qs_web.py"))
            self.assertEqual(calls[-1][2:], ["--port", "7704"])

            self.assertEqual(inst.dispatchCli("hcip", ["spec", "--verify"]), 0)
            self.assertTrue(calls[-1][1].endswith("hcip/bin/build_spec.py"))
            self.assertEqual(calls[-1][2:], ["--verify"])

            self.assertEqual(inst.dispatchCli("rfq", ["hub", "--serve"]), 0)
            self.assertTrue(calls[-1][1].endswith("rfq/bin/metacomm_hub.py"))

            self.assertEqual(inst.dispatchCli("audiox", ["meetings", "--status"]), 0)
            self.assertTrue(calls[-1][1].endswith("audiox/bin/run_meetings_pipeline.py"))

            self.assertEqual(inst.dispatchCli("sprint", ["list", "-n", "5"]), 0)
            self.assertTrue(calls[-1][1].endswith("todo/bin/gemx_sprint.py"))

            self.assertEqual(inst.dispatchCli("chelax", ["server", "--serve"]), 0)
            self.assertTrue(calls[-1][1].endswith("todo/bin/chelax_server.py"))
            self.assertEqual(calls[-1][2:], ["--serve"])

            self.assertEqual(inst.dispatchCli("chelax", ["sprint", "list"]), 0)
            self.assertTrue(calls[-1][1].endswith("todo/bin/chelax_sprint.py"))
            self.assertEqual(calls[-1][2:], ["list"])

            self.assertEqual(inst.dispatchCli("chelax", ["exec", "--list"]), 0)
            self.assertTrue(calls[-1][1].endswith("todo/bin/chelax_exec.py"))

            self.assertEqual(inst.dispatchCli("chelax", ["prompt", "--list-tabs"]), 0)
            self.assertTrue(calls[-1][1].endswith("todo/bin/chelax_prompt.py"))

            self.assertEqual(inst.dispatchCli("chelax", ["status", "--json"]), 0)
            self.assertTrue(calls[-1][1].endswith("todo/bin/wmc_services.py"))
            self.assertEqual(calls[-1][2:], ["diagnose", "--json"])

            self.assertEqual(inst.dispatchCli("chelax", ["bridge", "--ping"]), 0)
            self.assertTrue(calls[-1][1].endswith("todo/bin/gemx_bridge.py"))

            self.assertEqual(inst.dispatchCli("wmc", ["test", "common"]), 0)
            self.assertTrue(calls[-1][1].endswith("todo/bin/run_tests.py"))
            self.assertEqual(inst.dispatchCli("wmc", ["--help"]), 0)
            self.assertEqual(inst.dispatchCli("wmc", ["bogus-subcmd"]), 2)

    def test_resolveDispatchTarget_chelaxTabs(self) -> None:
        """Route chelax tabs to todo/bin/chelax_tabs.py with forwarded flags."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = self._scaffoldWorkspace(root)
            tabs_cli = ws_root / "todo" / "bin" / "chelax_tabs.py"
            tabs_cli.parent.mkdir(parents=True, exist_ok=True)
            tabs_cli.write_text("#!/usr/bin/env python3\n", encoding="utf-8")

            calls: List[List[str]] = []
            inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                environ={},
                runner=lambda cmd, _env: (calls.append(cmd) or 0),
            )
            target, rest, msg = inst.resolveDispatchTarget(
                "chelax", ["tabs", "--window", "all", "--sort", "cpu"]
            )
            self.assertIsNone(msg)
            self.assertEqual(target, tabs_cli)
            self.assertEqual(rest, ["--window", "all", "--sort", "cpu"])
            self.assertEqual(
                inst.dispatchCli("chelax", ["tabs", "--window", "1m", "--json"]), 0
            )
            self.assertTrue(calls[-1][1].endswith("todo/bin/chelax_tabs.py"))
            self.assertEqual(calls[-1][2:], ["--window", "1m", "--json"])

    def test_flow_zeroPythonpathAndZeroCwdExec(self) -> None:
        """Import mxy.* via .pth and execute isolated wrapper outside CWD."""
        import venv

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = self._scaffoldWorkspace(root)
            real_venv = root / "real_venv"
            venv.EnvBuilder(symlinks=True, with_pip=False).create(real_venv)
            outside_cwd = root / "outside_cwd"
            outside_cwd.mkdir(parents=True, exist_ok=True)

            sprint_cli = ws_root / "todo" / "bin" / "gemx_sprint.py"
            sprint_cli.write_text(
                "import os, sys\n"
                "from mxy.alpha import Greeter\n"
                "from mxy.common import workspace\n"
                "p = workspace.BaseWorkspacePaths()\n"
                "has_pp = bool(os.environ.get('PYTHONPATH'))\n"
                "print(Greeter.greet(), p.projects_root.name, has_pp, sys.argv[1:])\n",
                encoding="utf-8",
            )

            inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                venv_root=real_venv,
                environ={},
            )
            installed = inst.installEnv(require_venv=True)
            self.assertTrue(installed["pth_written"])
            venv_py = inst.resolvePythonExecutable(real_venv)

            clean_env = {
                k: v
                for k, v in os.environ.items()
                if k
                not in (
                    "PYTHONPATH",
                    "METACLAW_WORKSPACE_ROOT",
                    "VIRTUAL_ENV",
                    "__PYVENV_LAUNCHER__",
                )
            }
            pth_proc = subprocess.run(
                [
                    str(venv_py),
                    "-c",
                    "from mxy.alpha import Greeter; "
                    "from mxy.common import workspace; "
                    "print(Greeter.greet(), 'mxy.common' in workspace.__name__)",
                ],
                cwd=outside_cwd,
                env=clean_env,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(pth_proc.returncode, 0, pth_proc.stderr)
            self.assertEqual(pth_proc.stdout.strip(), "pep420-ok True")

            for wrapper_bin in (
                ws_root / "bin" / "sprint",
                real_venv / "bin" / "metaxy" / "sprint",
            ):
                wrapper_proc = subprocess.run(
                    [str(wrapper_bin), "status", "--json"],
                    cwd=outside_cwd,
                    env=clean_env,
                    capture_output=True,
                    text=True,
                    check=False,
                )
                self.assertEqual(wrapper_proc.returncode, 0, wrapper_proc.stderr)
                self.assertEqual(
                    wrapper_proc.stdout.strip(),
                    "pep420-ok ws False ['status', '--json']",
                )

    def test_installWorkspaceEnvCli(self) -> None:
        """Verify install_workspace_env.py CLI flags and zero backticks."""
        import json

        repo_root = Path(__file__).resolve().parents[6]
        core_cli = repo_root / "core" / "bin" / "install_workspace_env.py"
        cli_script = (
            core_cli
            if core_cli.is_file()
            else repo_root / "common" / "bin" / "install_workspace_env.py"
        )
        self.assertTrue(cli_script.is_file())
        cli_src = cli_script.read_text(encoding="utf-8")
        self.assertTrue("`" not in cli_src, "CLI source must contain zero backticks")

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = self._scaffoldWorkspace(root)
            venv_dir = self._scaffoldVenv(root)
            echo_cli = ws_root / "todo" / "bin" / "gemx_sprint.py"
            echo_cli.write_text(
                "import sys\nprint('cli-dispatch-ok', sys.argv[1:])\n",
                encoding="utf-8",
            )
            base_cmd = [
                sys.executable, str(cli_script),
                "--projects-root", str(ws_root), "--venv", str(venv_dir),
            ]
            pre_res = subprocess.run(
                [*base_cmd, "--check", "--require-venv", "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(pre_res.returncode, 1)
            self.assertFalse(json.loads(pre_res.stdout)["ok"])

            inst_res = subprocess.run(
                [*base_cmd, "--install", "--require-venv", "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(inst_res.returncode, 0, inst_res.stderr)
            inst_payload = json.loads(inst_res.stdout)
            self.assertTrue(inst_payload["ok"])
            self.assertTrue(inst_payload["pth_written"])

            chk_res = subprocess.run(
                [*base_cmd, "--check", "--require-venv"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(chk_res.returncode, 0, chk_res.stderr)
            self.assertTrue("[OK]" in chk_res.stdout)

            disp_res = subprocess.run(
                [*base_cmd, "--dispatch", "sprint", "--", "list"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(disp_res.returncode, 0, disp_res.stderr)
            self.assertTrue("cli-dispatch-ok ['list']" in disp_res.stdout)

    def test_metaclawEnvSh_idempotentPath(self) -> None:
        """Verify config/init.sh splits CLI PATH from opt-in venv activation."""
        repo_root = Path(__file__).resolve().parents[6]
        init_sh = repo_root / "config" / "init.sh"
        self.assertTrue(init_sh.is_file())

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = self._scaffoldWorkspace(root)
            venv_dir = ws_root / ".venv"
            (venv_dir / "bin" / "metaxy").mkdir(parents=True, exist_ok=True)
            (ws_root / "bin").mkdir(parents=True, exist_ok=True)
            (venv_dir / "bin" / "activate").write_text(
                f'VIRTUAL_ENV="{venv_dir}"; export VIRTUAL_ENV; '
                f'PATH="{venv_dir}/bin:$PATH"; export PATH\n',
                encoding="utf-8",
            )
            copied_sh = ws_root / "config" / "init.sh"
            copied_sh.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(init_sh, copied_sh)

            sh_cmd = (
                f'. "{copied_sh}" && . "{copied_sh}" && '
                'printf "%s\\n%s\\n%s\\n" "$PROJECTS_ROOT" "$PATH" "${VIRTUAL_ENV:-}"'
            )
            base_env = {
                "METAXY_ROOT": str(ws_root),
                "PATH": "/usr/bin:/bin",
            }
            p_off = subprocess.run(
                ["/bin/sh", "-c", sh_cmd],
                cwd=root,
                env=base_env,
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(p_off.returncode, 0, p_off.stderr)
            out_off = p_off.stdout.splitlines()
            self.assertEqual(out_off[0], str(ws_root))
            parts_off = out_off[1].split(":")
            self.assertEqual(parts_off[0], str(venv_dir / "bin" / "metaxy"))
            self.assertEqual(parts_off.count(str(venv_dir / "bin" / "metaxy")), 1)
            self.assertEqual(parts_off.count(str(ws_root / "bin")), 1)
            self.assertNotIn(str(venv_dir / "bin"), parts_off)

            p_on = subprocess.run(
                ["/bin/sh", "-c", sh_cmd],
                cwd=root,
                env={**base_env, "MXY_AUTO_ACTIVATE": "1"},
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(p_on.returncode, 0, p_on.stderr)
            parts_on = p_on.stdout.splitlines()[1].split(":")
            self.assertEqual(parts_on[0], str(venv_dir / "bin" / "metaxy"))
            self.assertIn(str(venv_dir / "bin"), parts_on)

            p_act = subprocess.run(
                [
                    "/bin/sh", "-c",
                    f'. "{copied_sh}" && mxy_activate && printf "%s\\n%s\\n" "$VIRTUAL_ENV" "$PATH"',
                ],
                cwd=root,
                env=base_env,
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(p_act.returncode, 0, p_act.stderr)
            act_lines = p_act.stdout.splitlines()
            self.assertEqual(act_lines[0], str(venv_dir))
            self.assertIn(str(venv_dir / "bin"), act_lines[1].split(":"))

    def test_gitignore_anchorsRootBinOnly(self) -> None:
        """Ensure root .gitignore ignores /bin/ without masking <project>/bin/."""
        repo_root = Path(__file__).resolve().parents[6]
        gitignore_text = (repo_root / ".gitignore").read_text(encoding="utf-8")
        lines = [ln.strip() for ln in gitignore_text.splitlines()]
        self.assertIn("/bin/", lines)
        self.assertNotIn("bin/", lines)

        makefile_text = (repo_root / "Makefile").read_text(encoding="utf-8")
        self.assertTrue("install-env:" in makefile_text)
        self.assertTrue("check-env:" in makefile_text)

    def test_gemxMakefile_status(self) -> None:
        """Verify gemx/Makefile defines zero-variable status delegating to diagnose."""
        repo_root = Path(__file__).resolve().parents[6]
        mk_text = (repo_root / "chatx" / "Makefile").read_text(encoding="utf-8")
        self.assertTrue("status:" in mk_text, "Missing status target in gemx/Makefile")
        self.assertTrue(
            "tasks/bin/mxy_services.py\" diagnose" in mk_text,
            "chatx/Makefile status must delegate to tasks/bin/mxy_services.py diagnose",
        )

    def test_installEnv_coreCutover(self) -> None:
        """Install metaxy_workspace.pth and 20 m* CLIs once core/ exists."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = root / "ws_mxy"
            for proj in ("core", "tasks", "chatx", "audio", "finance", "hcip", "mail"):
                for sub in ("bin", "data", "docs", "lib", "tests"):
                    (ws_root / proj / sub).mkdir(parents=True, exist_ok=True)
                (ws_root / proj / "lib" / "python" / "mxy" / proj).mkdir(
                    parents=True, exist_ok=True
                )
            venv_dir = self._scaffoldVenv(root)
            site_pkg = next((venv_dir / "lib").glob("python*/site-packages"))
            old_pth = site_pkg / "metaclaw_workspace.pth"
            old_pth.write_text("# legacy\n", encoding="utf-8")

            for retired_p in (
                ws_root / "bin" / "sprint",
                venv_dir / "bin" / "metaxy" / "chelax",
                venv_dir / "bin" / "wmc",
            ):
                retired_p.parent.mkdir(parents=True, exist_ok=True)
                retired_p.write_text(
                    '#!/usr/bin/env python3\n"""Zero-CWD MetaClaw PATH CLI wrapper."""\n',
                    encoding="utf-8",
                )
            for rel_s in (
                "tasks/bin/mxy_services.py", "chatx/bin/chatx_server.py",
                "finance/bin/finance_cli.py", "audio/bin/audio.py",
                "audio/bin/audio_live.py", "hcip/bin/hcip.py",
                "hcip/bin/build_spec.py", "mail/bin/dispatch_rfqs.py",
                "mail/bin/mail_hub.py",
            ):
                sp = ws_root / rel_s
                sp.parent.mkdir(parents=True, exist_ok=True)
                sp.write_text("#!/usr/bin/env python3\n", encoding="utf-8")

            calls: List[List[str]] = []
            inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root, venv_root=venv_dir, environ={},
                runner=lambda cmd, _e: (calls.append(cmd) or 0),
            )
            self.assertEqual(inst.PRIMARY_TARGETS["maudio"], "audio/bin/audio.py")
            self.assertEqual(inst.PRIMARY_TARGETS["hcip"], "hcip/bin/hcip.py")
            self.assertEqual(inst.PRIMARY_TARGETS["mmail"], "mail/bin/dispatch_rfqs.py")
            res = inst.installEnv(require_venv=True)
            self.assertTrue(res["ok"])
            self.assertEqual(Path(res["pth_path"]).name, "metaxy_workspace.pth")
            self.assertFalse(old_pth.exists())
            self.assertEqual(len(res["binaries"]), len(workspace.CliWrapperCatalog.NAMED_BINARIES))
            self.assertFalse((ws_root / "bin" / "sprint").exists())
            self.assertFalse((venv_dir / "bin" / "metaxy" / "chelax").exists())
            self.assertFalse((venv_dir / "bin" / "wmc").exists())
            self.assertTrue("from mxy.core import workspace" in (ws_root / "bin" / "mxy").read_text(encoding="utf-8"))
            self.assertTrue(inst.checkEnv(require_venv=True)["ok"])

            self.assertEqual(inst.dispatchCli("mxy", ["status", "--json"]), 0)
            self.assertTrue(calls[-1][1].endswith("tasks/bin/mxy_services.py"))
            self.assertEqual(calls[-1][2:], ["diagnose", "--json"])
            self.assertEqual(inst.dispatchCli("chatx", ["serve"]), 0)
            self.assertTrue(calls[-1][1].endswith("chatx/bin/chatx_server.py"))
            self.assertEqual(inst.dispatchCli("mfin", ["report"]), 0)
            self.assertTrue(calls[-1][1].endswith("finance/bin/finance_cli.py"))
            self.assertEqual(inst.dispatchCli("maudio", ["--help"]), 0)
            self.assertTrue(calls[-1][1].endswith("audio/bin/audio.py") and calls[-1][2:] == ["--help"])
            self.assertEqual(inst.dispatchCli("maudio", ["live"]), 0)
            self.assertTrue(calls[-1][1].endswith("audio/bin/audio_live.py"))
            self.assertEqual(inst.dispatchCli("hcip", []), 0)
            self.assertTrue(calls[-1][1].endswith("hcip/bin/hcip.py") and calls[-1][2:] == [])
            self.assertEqual(inst.dispatchCli("hcip", ["spec", "--verify"]), 0)
            self.assertTrue(calls[-1][1].endswith("hcip/bin/build_spec.py"))
            self.assertEqual(inst.dispatchCli("mmail", ["--help"]), 0)
            self.assertTrue(calls[-1][1].endswith("mail/bin/dispatch_rfqs.py") and calls[-1][2:] == ["--help"])
            self.assertEqual(inst.dispatchCli("mmail", ["hub"]), 0)
            self.assertTrue(calls[-1][1].endswith("mail/bin/mail_hub.py"))

    def test_installEnv_syncDeps(self) -> None:
        """Delegate unified .venv creation/sync and stamp .venv python shebang."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = root / "ws_sync"
            for proj in ("core", "tasks"):
                for sub in ("bin", "data", "docs", "lib", "tests"):
                    (ws_root / proj / sub).mkdir(parents=True, exist_ok=True)
                (ws_root / proj / "lib" / "python" / "mxy" / proj).mkdir(
                    parents=True, exist_ok=True
                )
            (ws_root / "core" / "requirements.txt").write_text(
                "pypdf>=5.0\n", encoding="utf-8"
            )
            py_ver = f"python{sys.version_info.major}.{sys.version_info.minor}"
            seen_cmds: List[List[str]] = []

            def fake_run(
                argv: List[str], cwd: str, env: Dict[str, str]
            ) -> subprocess.CompletedProcess[str]:
                seen_cmds.append(list(argv))
                v_dir = ws_root / ".venv"
                if "venv" in argv:
                    (v_dir / "bin").mkdir(parents=True, exist_ok=True)
                    (v_dir / "lib" / py_ver / "site-packages").mkdir(
                        parents=True, exist_ok=True
                    )
                    (v_dir / "pyvenv.cfg").write_text(
                        "home = /usr/bin\n", encoding="utf-8"
                    )
                    py_p = v_dir / "bin" / "python3"
                    py_p.write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
                    py_p.chmod(0o755)
                return subprocess.CompletedProcess(argv, 0, stdout="ok\n", stderr="")

            sync_eng = workspace.VenvSyncEngine(
                projects_root=ws_root,
                which_fn=lambda name: "/opt/bin/uv" if name == "uv" else None,
                run_cmd=fake_run,
            )
            inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                environ={},
                sys_prefix="/usr",
                sys_base_prefix="/usr",
                venv_sync=sync_eng,
            )
            res = inst.installEnv(require_venv=True, sync_deps=True)
            self.assertTrue(res["ok"])
            self.assertEqual(res["venv_root"], (ws_root / ".venv").as_posix())
            self.assertTrue(res["venv_sync"]["synced"])
            self.assertTrue((ws_root / ".venv" / "requirements.stamp").is_file())
            wrapper_head = (
                ws_root / ".venv" / "bin" / "metaxy" / "mxy"
            ).read_text(encoding="utf-8").splitlines()[0]
            self.assertEqual(
                wrapper_head, f"#!{(ws_root / '.venv' / 'bin' / 'python3').as_posix()}"
            )
            self.assertEqual(len(seen_cmds), 3)

    def test_checkEnv_hygiene(self) -> None:
        """Verify requirements.stamp, Node >= 22, and zero stray node_modules."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            ws_root = root / "ws_chk"
            for proj in ("core", "tasks"):
                for sub in ("bin", "data", "docs", "lib", "tests"):
                    (ws_root / proj / sub).mkdir(parents=True, exist_ok=True)
                (ws_root / proj / "lib" / "python" / "mxy" / proj).mkdir(
                    parents=True, exist_ok=True
                )
            venv_dir = self._scaffoldVenv(root)
            sync_eng = workspace.VenvSyncEngine(
                projects_root=ws_root,
                venv_root=venv_dir,
                which_fn=lambda _n: None,
                run_cmd=lambda argv, cwd, env: subprocess.CompletedProcess(
                    argv, 0, stdout="", stderr=""
                ),
            )
            good_dep = workspace.DependencyHygieneVerifier(
                projects_root=ws_root,
                which_fn=lambda n: "/usr/bin/node" if n == "node" else None,
                run_cmd=lambda argv, cwd: subprocess.CompletedProcess(
                    argv, 0, stdout="v22.14.0\n", stderr=""
                ),
            )
            inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                venv_root=venv_dir,
                environ={},
                venv_sync=sync_eng,
                dep_verifier=good_dep,
            )
            inst.installEnv(require_venv=True, sync_deps=True)
            ok_res = inst.checkEnv(require_venv=True, check_deps=True, check_node=True)
            self.assertTrue(ok_res["ok"], f"Errors: {ok_res['errors']}")
            self.assertTrue(ok_res["venv_stamp"]["in_sync"])
            self.assertTrue(ok_res["node_check"]["ok"])

            (ws_root / "tasks" / "node_modules").mkdir(parents=True)
            (ws_root / "core" / "requirements.txt").write_text(
                "pypdf>=5.0\n", encoding="utf-8"
            )
            bad_dep = workspace.DependencyHygieneVerifier(
                projects_root=ws_root,
                which_fn=lambda n: "/usr/bin/node" if n == "node" else None,
                run_cmd=lambda argv, cwd: subprocess.CompletedProcess(
                    argv, 0, stdout="v18.0.0\n", stderr=""
                ),
            )
            bad_inst = workspace.WorkspaceEnvInstaller(
                projects_root=ws_root,
                venv_root=venv_dir,
                environ={},
                venv_sync=sync_eng,
                dep_verifier=bad_dep,
            )
            bad_res = bad_inst.checkEnv(
                require_venv=True, check_deps=True, check_node=True
            )
            self.assertFalse(bad_res["ok"])
            self.assertEqual(bad_res["stray_node_modules"], ["tasks/node_modules"])
            self.assertFalse(bad_res["venv_stamp"]["in_sync"])
            self.assertFalse(bad_res["node_check"]["ok"])


if __name__ == "__main__":
    unittest.main()
