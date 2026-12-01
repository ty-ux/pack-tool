import json
import os
import shutil
import subprocess
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path
from xml.etree import ElementTree

from server.app_key import ANDROID, check_app_key
from server.config import DEFAULT_CONFIG
from server.paths import SCRIPTS_DIR


class AppKeyTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="packtool app key ")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.integrate = self.root / "integrate"
        self.manifest = self.integrate / "simpleDemo" / "src" / "main" / "AndroidManifest.xml"
        self.manifest.parent.mkdir(parents=True)
        self.config = deepcopy(DEFAULT_CONFIG)
        self.config["paths"]["integrateDir"] = str(self.integrate)

    def write_manifest(self, application):
        self.manifest.write_text(
            f'<manifest xmlns:android="{ANDROID[1:-1]}">\n    {application}\n</manifest>', encoding="utf-8"
        )

    def test_missing_and_legacy_app_keys_only_check_direct_application_metadata(self):
        meta = '<meta-data android:name="dcloud_appkey" android:value="existing"/>'
        self.write_manifest(f"<application><activity>{meta}</activity></application>")
        self.assertEqual(check_app_key(self.config)[0], "error")
        self.write_manifest(f"<application>{meta}</application>")
        self.assertEqual(check_app_key(self.config)[0], "warn")
        self.write_manifest(f"<application>{meta}{meta}</application>")
        self.assertEqual(check_app_key(self.config)[0], "error")
        self.config["android"]["appKey"] = "fresh-key"
        self.assertEqual(check_app_key(self.config)[0], "ok")
        self.config["android"]["appKey"] = "key with space"
        self.assertEqual(check_app_key(self.config)[0], "error")

    @unittest.skipUnless(os.name == "nt" and shutil.which("powershell.exe"), "Windows PowerShell is required")
    def test_apk_script_inserts_updates_and_reuses_the_key(self):
        project = self.root / "project"
        project.mkdir()
        (project / "manifest.json").write_text('{"versionName":"1.0.0","versionCode":1}', encoding="utf-8")
        cli = self.root / "hbuilderx.bat"
        cli.write_text(
            '@echo off\nset "www=%~dp0project\\unpackage\\resources\\__UNI__TEST\\www"\n'
            'if not exist "%www%" mkdir "%www%"\necho entry>"%www%\\index.html"\n'
            'echo {}>"%www%\\manifest.json"\nexit /b 0\n', encoding="ascii"
        )
        (self.integrate / "gradlew.bat").write_text(
            '@echo off\nset "out=simpleDemo\\build\\outputs\\apk\\debug"\n'
            'if not exist "%out%" mkdir "%out%"\necho fixture>"%out%\\simpleDemo-debug.apk"\n'
            'echo BUILD SUCCESSFUL\nexit /b 0\n', encoding="ascii"
        )
        self.config["paths"].update(hbuilderxCli=str(cli), projectDir=str(project))
        self.config["app"]["appid"] = "__UNI__TEST"
        self.config["android"]["packageName"] = "com.example.app"
        run_config = self.root / "build.json"
        environment = {**os.environ, "PACK_TOOL_DATA_DIR": str(self.root)}

        def build(key):
            self.config["android"]["appKey"] = key
            run_config.write_text(json.dumps(self.config), encoding="utf-8")
            return subprocess.run(
                ["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
                 str(SCRIPTS_DIR / "build_apk.ps1"), "-Config", str(run_config)],
                env=environment, capture_output=True, encoding="utf-8", errors="replace", timeout=30,
            )

        def app_entries():
            application = ElementTree.parse(self.manifest).find("application")
            return {entry.get(ANDROID + "name"): entry for entry in application.findall("meta-data")}

        self.write_manifest('<application><meta-data android:name="other" android:value="keep"/></application>')
        missing = build("")
        self.assertNotEqual(missing.returncode, 0)
        self.assertIn("缺少 Android 离线 AppKey", missing.stdout)
        self.assertNotIn("dcloud_appkey", self.manifest.read_text(encoding="utf-8"))

        for configured, expected in (('  key&<"one  ', 'key&<"one'), ("another-key", "another-key"), ("", "another-key")):
            with self.subTest(configured=configured):
                result = build(configured)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertIn("BUILD-OK", result.stdout)
                self.assertNotIn(expected, result.stdout)
                entries = app_entries()
                self.assertEqual(entries["dcloud_appkey"].get(ANDROID + "value"), expected)
                self.assertEqual(entries["other"].get(ANDROID + "value"), "keep")
                self.assertEqual(self.manifest.read_text(encoding="utf-8").count("dcloud_appkey"), 1)
