"""Unit tests for mxy.core.platform.ServiceUnitRenderer."""

import plistlib
import sys
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import platform  # OsAdapter, ServiceUnitRenderer  # noqa: E402


class TestServiceUnitRenderer(unittest.TestCase):
    """Verify launchd, systemd --user, and Windows headless unit rendering."""

    def test_defaultInstallPath_macos(self) -> None:
        """Verify macOS LaunchAgents path uses homeDir/Library/LaunchAgents."""
        adapter = platform.OsAdapter(
            platform_name="darwin", environ={}, home_dir="/Users/alice"
        )
        renderer = platform.ServiceUnitRenderer(os_adapter=adapter)
        path = renderer.defaultInstallPath("org.metaxy.chatx")
        self.assertEqual(
            path,
            Path("/Users/alice/Library/LaunchAgents/org.metaxy.chatx.plist"),
        )
        self.assertIn("ServiceUnitRenderer", dir(platform))

    def test_defaultInstallPath_linux(self) -> None:
        """Verify Linux systemd --user path honors XDG_CONFIG_HOME."""
        adapter = platform.OsAdapter(
            platform_name="linux",
            environ={"XDG_CONFIG_HOME": "/home/bob/.cfg"},
            home_dir="/home/bob",
        )
        renderer = platform.ServiceUnitRenderer(os_adapter=adapter)
        path = renderer.defaultInstallPath("chelax-bridge")
        self.assertEqual(
            path, Path("/home/bob/.cfg/systemd/user/chelax-bridge.service")
        )

    def test_defaultInstallPath_windows(self) -> None:
        """Verify Windows Startup .bat and Task Scheduler .xml install paths."""
        adapter = platform.OsAdapter(
            platform_name="win32",
            environ={"APPDATA": "C:\\Users\\operator\\AppData\\Roaming"},
        )
        renderer = platform.ServiceUnitRenderer(os_adapter=adapter)
        bat_p = renderer.defaultInstallPath("chelax", windows_kind="bat")
        self.assertEqual(
            bat_p.as_posix(),
            "C:/Users/operator/AppData/Roaming/Microsoft/Windows/"
            "Start Menu/Programs/Startup/chelax.bat",
        )
        xml_p = renderer.defaultInstallPath("chelax", windows_kind="xml")
        self.assertEqual(
            xml_p.as_posix(),
            "C:/Users/operator/AppData/Roaming/wmc/tasks/chelax.xml",
        )
        with self.assertRaises(ValueError):
            renderer.defaultInstallPath("chelax", windows_kind="msi")

    def test_renderLaunchdPlist(self) -> None:
        """Verify renderLaunchdPlist emits valid XML parseable by plistlib."""
        renderer = platform.ServiceUnitRenderer()
        raw = renderer.renderLaunchdPlist(
            label="org.metaxy.chatx",
            argv=["/usr/bin/python3", "/opt/wmc/chelax.py", "--port", "8766"],
            working_dir="/opt/wmc",
            env={"PYTHONUTF8": "1", "TAG": "a&b<c>"},
            stdout_path="/tmp/chelax.out.log",
            stderr_path="/tmp/chelax.err.log",
        )
        parsed = plistlib.loads(raw.encode("utf-8"))
        self.assertEqual(parsed["Label"], "org.metaxy.chatx")
        self.assertEqual(
            parsed["ProgramArguments"],
            ["/usr/bin/python3", "/opt/wmc/chelax.py", "--port", "8766"],
        )
        self.assertEqual(parsed["WorkingDirectory"], "/opt/wmc")
        self.assertEqual(
            parsed["EnvironmentVariables"],
            {"PYTHONUTF8": "1", "TAG": "a&b<c>"},
        )
        self.assertTrue(parsed["RunAtLoad"])
        self.assertTrue(parsed["KeepAlive"])
        self.assertEqual(parsed["StandardOutPath"], "/tmp/chelax.out.log")
        self.assertEqual(parsed["StandardErrorPath"], "/tmp/chelax.err.log")

    def test_renderSystemdUnit(self) -> None:
        """Verify systemd --user unit quotes spaces, escapes %, and sets logs."""
        renderer = platform.ServiceUnitRenderer()
        unit = renderer.renderSystemdUnit(
            service_name="chelax-server",
            argv=["/usr/bin/python3", "/opt/my app/srv.py", "--fmt=%Y"],
            description="ChelaX Bridge",
            working_dir="/opt/my app",
            env={"TOKEN": 'val"100%'},
            restart="always",
            restart_sec=3,
            stdout_path="/var/log/chelax.out",
            stderr_path="/var/log/chelax.err",
        )
        for needle in (
            "[Unit]",
            "Description=ChelaX Bridge",
            'ExecStart=/usr/bin/python3 "/opt/my app/srv.py" --fmt=%%Y',
            "Restart=always",
            "RestartSec=3",
            'WorkingDirectory="/opt/my app"',
            'Environment="TOKEN=val\\"100%%"',
            "StandardOutput=append:/var/log/chelax.out",
            "StandardError=append:/var/log/chelax.err",
            "WantedBy=default.target",
        ):
            self.assertTrue(
                needle in unit,
                f"Missing {needle!r} in {len(unit)}B systemd unit",
            )

    def test_renderWindowsStartupBat(self) -> None:
        """Verify Windows .bat swaps python.exe to pythonw.exe and escapes %."""
        adapter = platform.OsAdapter(
            platform_name="win32",
            executable="C:\\Python312\\python.exe",
            which_fn=lambda _: None,
            path_exists_fn=lambda p: p.endswith("pythonw.exe"),
        )
        renderer = platform.ServiceUnitRenderer(os_adapter=adapter)
        bat = renderer.renderWindowsStartupBat(
            service_name="chelax-server",
            argv=["C:\\Python312\\python.exe", "C:\\wmc\\srv.py", "--fmt=%s"],
            working_dir="C:\\wmc",
            env={"PYTHONUTF8": "1", "PCT": "50%"},
        )
        for needle in (
            "@echo off",
            'cd /d "C:\\wmc"',
            'set "PCT=50%%"',
            'set "PYTHONUTF8=1"',
            'start "" /b "C:\\Python312\\pythonw.exe" "C:\\wmc\\srv.py" "--fmt=%%s"',
        ):
            self.assertTrue(
                needle in bat,
                f"Missing {needle!r} in {len(bat)}B batch script",
            )

    def test_renderWindowsTaskXml(self) -> None:
        """Verify Windows Task Scheduler XML parses cleanly with pythonw.exe."""
        adapter = platform.OsAdapter(
            platform_name="win32",
            executable="C:\\Python312\\python.exe",
            which_fn=lambda _: None,
            path_exists_fn=lambda p: p.endswith("pythonw.exe"),
        )
        renderer = platform.ServiceUnitRenderer(os_adapter=adapter)
        xml_txt = renderer.renderWindowsTaskXml(
            task_name="chelax-server",
            argv=[
                "C:\\Python312\\python.exe",
                "C:\\My Apps\\srv.py",
                "--tag",
                "a&b",
            ],
            description="ChelaX <Bridge> & Sync",
            working_dir="C:\\My Apps",
            restart_minutes=2,
            restart_count=5,
        )
        ns = {"t": "http://schemas.microsoft.com/windows/2004/02/mit/task"}
        root = ET.fromstring(xml_txt)
        cmd_el = root.find(".//t:Exec/t:Command", ns)
        arg_el = root.find(".//t:Exec/t:Arguments", ns)
        wd_el = root.find(".//t:Exec/t:WorkingDirectory", ns)
        desc_el = root.find(".//t:RegistrationInfo/t:Description", ns)
        self.assertIsNotNone(cmd_el)
        self.assertIsNotNone(arg_el)
        self.assertIsNotNone(wd_el)
        self.assertIsNotNone(desc_el)
        assert cmd_el is not None and arg_el is not None
        assert wd_el is not None and desc_el is not None
        self.assertEqual(cmd_el.text, "C:\\Python312\\pythonw.exe")
        self.assertEqual(arg_el.text, '"C:\\My Apps\\srv.py" --tag a&b')
        self.assertEqual(wd_el.text, "C:\\My Apps")
        self.assertEqual(desc_el.text, "ChelaX <Bridge> & Sync")

    def test_renderForOs(self) -> None:
        """Verify renderForOs dispatches macOS, Linux, and Windows cleanly."""
        mac_r = platform.ServiceUnitRenderer(
            platform.OsAdapter(
                platform_name="darwin", environ={}, home_dir="/Users/u"
            )
        )
        mac_out = mac_r.renderForOs("mxy.demo", ["/usr/bin/python3", "a.py"])
        self.assertEqual(mac_out["format"], "launchd-plist")
        self.assertEqual(mac_out["filename"], "mxy.demo.plist")

        lin_r = platform.ServiceUnitRenderer(
            platform.OsAdapter(
                platform_name="linux", environ={}, home_dir="/home/u"
            )
        )
        lin_out = lin_r.renderForOs("wmc-demo", ["/usr/bin/python3", "a.py"])
        self.assertEqual(lin_out["format"], "systemd-user")
        self.assertEqual(lin_out["filename"], "wmc-demo.service")

        win_r = platform.ServiceUnitRenderer(
            platform.OsAdapter(
                platform_name="win32",
                environ={"APPDATA": "C:\\Users\\u\\AppData\\Roaming"},
                executable="C:\\Py\\python.exe",
                which_fn=lambda _: None,
                path_exists_fn=lambda _: False,
            )
        )
        win_xml = win_r.renderForOs(
            "wmc-demo", ["C:\\Py\\python.exe", "a.py"], windows_kind="xml"
        )
        self.assertEqual(win_xml["format"], "windows-task-xml")
        self.assertEqual(win_xml["filename"], "wmc-demo.xml")

    def test_renderForOs_invalid(self) -> None:
        """Verify invalid names, control chars, and unknown OS raise errors."""
        renderer = platform.ServiceUnitRenderer()
        with self.assertRaises(ValueError):
            renderer.renderSystemdUnit("../bad", ["/bin/true"])
        with self.assertRaises(ValueError):
            renderer.renderSystemdUnit("ok", ["/bin/echo", "line1\nline2"])
        with self.assertRaises(ValueError):
            renderer.renderLaunchdPlist("ok", ["/bin/true"], env={"1BAD": "x"})
        with self.assertRaises(NotImplementedError):
            renderer.renderForOs("ok", ["/bin/true"], os_family="plan9")


if __name__ == "__main__":
    unittest.main()
