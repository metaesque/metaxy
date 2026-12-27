"""Unit tests for mxy.core.workspace.VendorSyncEngine."""

import importlib.util
import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import workspace  # noqa: E402


class TestVendorSyncEngine(unittest.TestCase):
    """Verify subpath sync, pinning, tamper checks, pruning, & root policy."""

    def test_computeSha12_and_parseVendoredModule(self) -> None:
        """Verify SHA-12 digest and 2-line provenance header round-trip."""
        vse = workspace.VendorSyncEngine
        sha = vse.computeSha12("\nexport const X = 1;\n")
        self.assertEqual(len(sha), 12)
        self.assertEqual(sha, vse.compute_sha12("\r\nexport const X = 1;\n"))

        rendered = vse.renderVendoredModule(
            "core/lib/javascript/mxy/core/Demo.js",
            "export const X = 1;\n",
        )
        parsed = vse.parseVendoredModule(rendered)
        self.assertIsNotNone(parsed)
        assert parsed is not None
        self.assertEqual(
            parsed["source_rel"],
            "core/lib/javascript/mxy/core/Demo.js",
        )
        self.assertEqual(parsed["declared_sha12"], parsed["actual_body_sha12"])
        self.assertIsNone(vse.parse_vendored_module("export const X = 1;\n"))

    def test_renderVendoredModule_and_loadConfig(self) -> None:
        """Verify loadConfig validates missing or malformed manifests."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            missing_eng = workspace.VendorSyncEngine(
                projects_root=root, config_path=root / "missing.json"
            )
            with self.assertRaises(FileNotFoundError):
                missing_eng.loadConfig()

            bad_cfg = root / "bad_vendor.json"
            bad_cfg.write_text('{"schemaVersion": 2}', encoding="utf-8")
            bad_eng = workspace.VendorSyncEngine(
                projects_root=root, config_path=bad_cfg
            )
            with self.assertRaises(ValueError):
                bad_eng.load_config()

    @staticmethod
    def _writeTwoTargetFixture(root: Path):
        """Create a minimal two-target vendor sync fixture under root."""
        src_dir = root / "core" / "lib" / "javascript" / "mxy" / "core"
        (src_dir / "chromex").mkdir(parents=True)
        (src_dir / "markdown").mkdir(parents=True)
        data_dir = root / "core" / "data"
        data_dir.mkdir(parents=True)

        wt_file = src_dir / "chromex" / "WorkerTimer.js"
        wt_file.write_text(
            "export class WorkerTimer { static v = 1; }\n", encoding="utf-8"
        )
        (src_dir / "markdown" / "MarkdownFenceCodec.js").write_text(
            "export class MarkdownFenceCodec {}\n", encoding="utf-8"
        )
        cfg_file = data_dir / "vendor_targets.json"
        cfg_file.write_text(
            json.dumps(
                {
                    "schemaVersion": 2,
                    "sourceDir": "core/lib/javascript/mxy/core",
                    "targets": [
                        {
                            "project": "audio",
                            "destDir": "audio/lib/javascript/mxy/core",
                            "modules": [
                                "chromex/WorkerTimer.js",
                                "markdown/MarkdownFenceCodec.js",
                            ],
                        },
                        {
                            "project": "compactorx",
                            "destDir": "compactorx/lib/javascript/mxy/core",
                            "modules": [
                                "chromex/WorkerTimer.js",
                                "markdown/MarkdownFenceCodec.js",
                            ],
                        },
                    ],
                }
            ),
            encoding="utf-8",
        )
        engine = workspace.VendorSyncEngine(
            projects_root=root, config_path=cfg_file
        )
        return engine, wt_file

    @staticmethod
    def _writePolicyFixture(root: Path):
        """Create a root-policy JSON and gemx vendor target fixture."""
        src_dir = root / "core" / "lib" / "javascript" / "mxy" / "core"
        data_dir = root / "core" / "data"
        src_dir.mkdir(parents=True)
        data_dir.mkdir(parents=True)

        policy_file = data_dir / "workspace_root_policy.json"
        policy_payload = {
            "schemaVersion": 1,
            "files": [
                {
                    "name": "AGENTS.md",
                    "mode_b_allowed": True,
                    "catalog_category": "doc",
                    "inventory_governance": True,
                },
                {
                    "name": "DESIGN.md",
                    "mode_b_allowed": True,
                    "catalog_category": "doc",
                    "inventory_governance": True,
                },
                {
                    "name": "DECISIONS.md",
                    "mode_b_allowed": True,
                    "catalog_category": "doc",
                    "inventory_governance": True,
                },
            ],
        }
        policy_file.write_text(json.dumps(policy_payload), encoding="utf-8")
        cfg_file = data_dir / "vendor_targets.json"
        cfg_file.write_text(
            json.dumps(
                {
                    "schemaVersion": 2,
                    "sourceDir": "core/lib/javascript/mxy/core",
                    "targets": [
                        {
                            "project": "chatx",
                            "destDir": "chatx/lib/javascript/mxy/core",
                            "modules": ["sprint/WorkspaceRootPolicy.js"],
                        }
                    ],
                }
            ),
            encoding="utf-8",
        )
        engine = workspace.VendorSyncEngine(
            projects_root=root,
            config_path=cfg_file,
            root_policy_path=policy_file,
        )
        return engine, src_dir, policy_file, policy_payload

    def test_syncTargets_and_checkTargets(self) -> None:
        """Verify syncTargets copies modules and prunes stale generated files."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            engine, _wt = self._writeTwoTargetFixture(root)

            legacy_flat = (
                root / "audio" / "lib" / "javascript" / "mxy" / "core" / "WorkerTimer.js"
            )
            legacy_flat.parent.mkdir(parents=True, exist_ok=True)
            legacy_flat.write_text(
                engine.renderVendoredModule(
                    "core/lib/javascript/mxy/core/WorkerTimer.js",
                    "export class WorkerTimer { static v = 0; }\n",
                ),
                encoding="utf-8",
            )
            custom_file = legacy_flat.with_name("CustomLocal.js")
            custom_file.write_text("export const LOCAL = true;\n", encoding="utf-8")

            res1 = engine.syncTargets(prune_stale=False)
            self.assertEqual(len(res1["written"]), 4)
            unpruned = engine.checkTargets(allow_pinned=False)
            self.assertFalse(unpruned["ok"])
            self.assertTrue(
                any("Stale vendored file" in e for e in unpruned["errors"])
            )

            res_prune = engine.syncTargets(prune_stale=True)
            self.assertEqual(
                res_prune["pruned"],
                ["audio/lib/javascript/mxy/core/WorkerTimer.js"],
            )
            self.assertFalse(legacy_flat.exists())
            self.assertTrue(custom_file.is_file())
            self.assertTrue(engine.checkTargets(allow_pinned=False)["ok"])

    def test_checkTargets_pinned(self) -> None:
        """Verify pinned-safe verification allows old pins but catches tampering."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            engine, wt_file = self._writeTwoTargetFixture(root)
            engine.syncTargets(prune_stale=True)

            wt_file.write_text(
                "export class WorkerTimer { static v = 2; }\n", encoding="utf-8"
            )
            targeted = engine.sync_targets(only_projects=["compactorx"])
            self.assertEqual(
                targeted["written"],
                ["compactorx/lib/javascript/mxy/core/chromex/WorkerTimer.js"],
            )

            pinned = engine.checkTargets(allow_pinned=True)
            self.assertTrue(pinned["ok"])
            self.assertEqual(len(pinned["pinned_behind"]), 1)
            self.assertFalse(engine.check_targets(allow_pinned=False)["ok"])

            audiox_copy = (
                root / "audio" / "lib" / "javascript" / "mxy" / "core"
                / "chromex" / "WorkerTimer.js"
            )
            audiox_copy.write_text(
                audiox_copy.read_text(encoding="utf-8") + "// manual hack\n",
                encoding="utf-8",
            )
            tamper = engine.checkTargets(allow_pinned=True)
            self.assertFalse(tamper["ok"])
            self.assertTrue(any("Tampered" in e for e in tamper["errors"]))

    def test_renderRootPolicyModule_and_sync(self) -> None:
        """Verify WorkspaceRootPolicy.js generation and downstream sync."""
        workspace.BaseWorkspacePaths.clearRootPolicyCache()
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            engine, src_dir, _pf, _pp = self._writePolicyFixture(root)

            dry_res = engine.syncTargets(dry_run=True)
            exp_gen = "core/lib/javascript/mxy/core/sprint/WorkspaceRootPolicy.js"
            exp_dst = "chatx/lib/javascript/mxy/core/sprint/WorkspaceRootPolicy.js"
            self.assertEqual(dry_res["generated"], [exp_gen])
            self.assertEqual(dry_res["written"], [exp_dst])

            live_res = engine.syncTargets(dry_run=False)
            self.assertEqual(live_res["generated"], [exp_gen])
            gen_js = (src_dir / "sprint" / "WorkspaceRootPolicy.js").read_text(
                encoding="utf-8"
            )
            gemx_js = (root / exp_dst).read_text(encoding="utf-8")
            hdr1 = workspace.VendorSyncEngine.HEADER_LINE_1
            self.assertEqual(gen_js.count(hdr1), 1)
            self.assertEqual(gemx_js.count(hdr1), 1)
            self.assertTrue('"DESIGN.md"' in gemx_js)
            self.assertTrue('"DECISIONS.md"' in gemx_js)
            self.assertTrue(engine.checkTargets(allow_pinned=False)["ok"])

    def test_checkTargets_policyDrift(self) -> None:
        """Verify out-of-date and tampered WorkspaceRootPolicy.js detection."""
        workspace.BaseWorkspacePaths.clearRootPolicyCache()
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            engine, src_dir, policy_file, policy_payload = (
                self._writePolicyFixture(root)
            )
            engine.syncTargets(dry_run=False)

            policy_payload["files"].append(
                {
                    "name": "Dockerfile",
                    "mode_b_allowed": True,
                    "catalog_category": "manifest",
                    "inventory_governance": True,
                }
            )
            workspace.BaseWorkspacePaths.clearRootPolicyCache()
            policy_file.write_text(json.dumps(policy_payload), encoding="utf-8")
            stale = engine.checkTargets(allow_pinned=False)
            self.assertFalse(stale["ok"])
            self.assertTrue(
                any("Out-of-date generated module" in e for e in stale["errors"])
            )

            engine.syncTargets(dry_run=False)
            gen_p = src_dir / "sprint" / "WorkspaceRootPolicy.js"
            gen_p.write_text(
                gen_p.read_text(encoding="utf-8") + "// manual edit\n",
                encoding="utf-8",
            )
            tampered = engine.checkTargets(allow_pinned=True)
            self.assertFalse(tampered["ok"])
            self.assertTrue(
                any("Tampered generated module" in e for e in tampered["errors"])
            )

    def test_syncVendor_stampsFileAttributions(self) -> None:
        """Verify sync_vendor CLI stamps writer_kind=sync_vendor attributions."""
        cli_path = Path(__file__).resolve().parents[5] / "bin" / "sync_vendor.py"
        spec = importlib.util.spec_from_file_location("sync_vendor_cli", cli_path)
        assert spec is not None and spec.loader is not None
        cli_mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cli_mod)

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            chromex_dir = (
                root / "core" / "lib" / "javascript" / "mxy" / "core" / "chromex"
            )
            data_dir = root / "core" / "data"
            todo_data_dir = root / "tasks" / "data"
            chromex_dir.mkdir(parents=True)
            data_dir.mkdir(parents=True)
            todo_data_dir.mkdir(parents=True)

            src_mod = chromex_dir / "WorkerTimer.js"
            src_mod.write_text("export const V = 1;\n", encoding="utf-8")
            (data_dir / "vendor_targets.json").write_text(
                json.dumps(
                    {
                        "schemaVersion": 2,
                        "sourceDir": "core/lib/javascript/mxy/core",
                        "targets": [
                            {
                                "project": "chatx",
                                "destDir": "chatx/lib/javascript/mxy/core",
                                "modules": ["chromex/WorkerTimer.js"],
                            }
                        ],
                    }
                ),
                encoding="utf-8",
            )
            attr_file = todo_data_dir / "file_attributions.json"
            attr_file.write_text(
                json.dumps(
                    {"schema_version": 1, "ingest_seq": 7, "test_run_id": 4, "files": {}}
                ),
                encoding="utf-8",
            )

            with redirect_stdout(io.StringIO()):
                cli_mod.main(["--apply", "--projects-root", str(root)])

            rel = "chatx/lib/javascript/mxy/core/chromex/WorkerTimer.js"
            saved1 = json.loads(attr_file.read_text(encoding="utf-8"))
            self.assertEqual(saved1["ingest_seq"], 7)
            self.assertEqual(saved1["test_run_id"], 4)
            rec1 = saved1["files"][rel]
            self.assertEqual(rec1["writer_kind"], "sync_vendor")
            self.assertIsNone(rec1["prev_sha256"])

            src_mod.write_text("export const V = 2;\n", encoding="utf-8")
            with redirect_stdout(io.StringIO()):
                cli_mod.main(["--apply", "--projects-root", str(root)])

            saved2 = json.loads(attr_file.read_text(encoding="utf-8"))
            rec2 = saved2["files"][rel]
            self.assertEqual(rec2["writer_kind"], "sync_vendor")
            self.assertEqual(rec2["prev_sha256"], rec1["sha256"])
            self.assertNotEqual(rec2["sha256"], rec1["sha256"])

    def test_syncTargets_optional(self) -> None:
        """Verify optional metalearn target skips when absent or uninitialized."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            chromex_dir = (
                root / "core" / "lib" / "javascript" / "mxy" / "core" / "chromex"
            )
            data_dir = root / "core" / "data"
            chromex_dir.mkdir(parents=True)
            data_dir.mkdir(parents=True)
            (chromex_dir / "TabOwnerMutex.js").write_text(
                "export class TabOwnerMutex {}\n", encoding="utf-8"
            )
            cfg_file = data_dir / "vendor_targets.json"
            cfg_file.write_text(
                json.dumps(
                    {
                        "schemaVersion": 2,
                        "sourceDir": "core/lib/javascript/mxy/core",
                        "targets": [
                            {
                                "project": "learn",
                                "optional": True,
                                "destDir": "learn/lib/javascript/mxy/core",
                                "modules": ["chromex/TabOwnerMutex.js"],
                            }
                        ],
                    }
                ),
                encoding="utf-8",
            )
            engine = workspace.VendorSyncEngine(
                projects_root=root, config_path=cfg_file
            )

            absent_sync = engine.syncTargets()
            self.assertEqual(absent_sync["written"], [])
            self.assertEqual(len(absent_sync["skipped_optional"]), 1)
            self.assertTrue(engine.checkTargets(allow_pinned=False)["ok"])

            (root / "learn").mkdir()
            uninit_pinned = engine.checkTargets(allow_pinned=True)
            self.assertTrue(uninit_pinned["ok"])
            self.assertEqual(len(uninit_pinned["skipped_optional"]), 1)
            self.assertFalse(engine.checkTargets(allow_pinned=False)["ok"])

            synced = engine.syncTargets()
            self.assertEqual(
                synced["written"],
                ["learn/lib/javascript/mxy/core/chromex/TabOwnerMutex.js"],
            )
            self.assertTrue(engine.checkTargets(allow_pinned=False)["ok"])

    def test_syncTargets_lfBytes(self) -> None:
        """Verify vendored copies use pure regular UTF-8/LF files with zero CR."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            chromex_dir = (
                root / "core" / "lib" / "javascript" / "mxy" / "core" / "chromex"
            )
            data_dir = root / "core" / "data"
            chromex_dir.mkdir(parents=True)
            data_dir.mkdir(parents=True)
            (chromex_dir / "WorkerTimer.js").write_bytes(
                "export const MSG = 'caf\u00e9';\r\n".encode("utf-8")
            )
            cfg_file = data_dir / "vendor_targets.json"
            cfg_file.write_text(
                json.dumps(
                    {
                        "schemaVersion": 2,
                        "sourceDir": "core/lib/javascript/mxy/core",
                        "targets": [
                            {
                                "project": "chatx",
                                "destDir": "chatx/lib/javascript/mxy/core",
                                "modules": [
                                    "chromex/WorkerTimer.js",
                                    "chromex/WorkerTimer.js",
                                ],
                            }
                        ],
                    }
                ),
                encoding="utf-8",
            )
            engine = workspace.VendorSyncEngine(
                projects_root=root, config_path=cfg_file
            )
            res = engine.syncTargets()
            self.assertEqual(len(res["written"]), 1)
            dest = (
                root / "chatx" / "lib" / "javascript" / "mxy" / "core"
                / "chromex" / "WorkerTimer.js"
            )
            self.assertFalse(dest.is_symlink())
            raw = dest.read_bytes()
            self.assertNotIn(b"\r", raw)
            self.assertTrue("caf\u00e9" in raw.decode("utf-8"))


if __name__ == "__main__":
    unittest.main()
