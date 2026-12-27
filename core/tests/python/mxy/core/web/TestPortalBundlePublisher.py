"""Unit tests for mxy.core.web.PortalBundlePublisher."""

import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path
from typing import List, Tuple

_PROJ_ROOT = Path(__file__).resolve().parents[5]
if str(_PROJ_ROOT / "lib" / "python") not in sys.path:
    sys.path.insert(0, str(_PROJ_ROOT / "lib" / "python"))

from mxy.core import web  # noqa: E402


class TestPortalBundlePublisher(unittest.TestCase):
    """Verify role-bundle staging, SHA-256 manifests, and gcloud rsync."""

    def test_computeFileSha256(self) -> None:
        """Stream file SHA-256 and byte counts and expose web package export."""
        pub_cls = web.PortalBundlePublisher
        self.assertTrue("PortalBundlePublisher" in dir(web))
        with self.assertRaises(ValueError):
            pub_cls("")

        with tempfile.TemporaryDirectory() as td:
            sample = Path(td).resolve() / "bundle.bin"
            payload = b"metaclaw-portal-bundle-" * 40
            sample.write_bytes(payload)
            expected = hashlib.sha256(payload).hexdigest()
            sha, size = pub_cls.computeFileSha256(sample)
            self.assertEqual((sha, size), (expected, len(payload)))
            self.assertEqual(
                pub_cls.compute_file_sha256(sample), (expected, len(payload))
            )

    def test_stageRoleBundles(self) -> None:
        """Stage role-partitioned files and write catalog/artifacts.json."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            src_dir = root / "src"
            src_dir.mkdir()
            pub_html = src_dir / "3d_v12.html"
            adv_js = src_dir / "sim_advisor.js"
            pub_html.write_bytes(b"<!doctype html>\n3D Scene Ready\n")
            adv_js.write_bytes(b"export const SIM = 1;\n")

            stage_dir = root / "staged"
            (stage_dir / "stale_sub").mkdir(parents=True)
            (stage_dir / "stale_sub" / "old.txt").write_text(
                "stale\n", encoding="utf-8"
            )

            pub = web.PortalBundlePublisher(
                "gs://hip-portal-usw1/bundles",
                clock_fn=lambda: 1_700_000_000.0,
            )
            manifest = pub.stageRoleBundles(
                stage_dir,
                artifacts=[
                    {
                        "id": "site_3d",
                        "source_path": pub_html,
                        "roles": ["public"],
                    },
                    {
                        "id": "sim_adv",
                        "source_path": adv_js,
                        "dest_path": "advisor/sim_bundle.js",
                        "roles": ["advisor", "root"],
                        "gate": "Anchor Compute Tenant",
                    },
                ],
                bundle_version="12.1.0",
            )
            self.assertEqual(manifest["artifact_count"], 2)
            self.assertFalse((stage_dir / "stale_sub" / "old.txt").exists())
            self.assertTrue((stage_dir / "public" / "3d_v12.html").is_file())
            self.assertTrue(
                (stage_dir / "advisor" / "sim_bundle.js").is_file()
            )
            saved = json.loads(
                (stage_dir / "catalog" / "artifacts.json").read_text(
                    encoding="utf-8"
                )
            )
            self.assertEqual(saved["bundle_version"], "12.1.0")
            self.assertEqual(len(saved["artifacts"][0]["sha256"]), 64)

    def test_stageRoleBundles_rejects_escape(self) -> None:
        """Reject path-traversal dest_path escapes and missing source files."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            f_ok = root / "ok.txt"
            f_ok.write_text("hi\n", encoding="utf-8")
            pub = web.PortalBundlePublisher(root / "out")
            with self.assertRaises(ValueError):
                pub.stageRoleBundles(
                    root / "st1",
                    [
                        {
                            "source_path": f_ok,
                            "dest_path": "../escape.txt",
                            "roles": ["public"],
                        }
                    ],
                )
            with self.assertRaises(FileNotFoundError):
                pub.stage_role_bundles(
                    root / "st2",
                    [
                        {
                            "source_path": root / "missing.txt",
                            "roles": ["public"],
                        }
                    ],
                )

    def test_buildRsyncCommand(self) -> None:
        """Include checksums, delete-unmatched, project, and account flags."""
        with tempfile.TemporaryDirectory() as td:
            src = Path(td).resolve()
            pub = web.PortalBundlePublisher(
                "gs://hip-portal-usw1/live/",
                gcp_project="hip-portal-prod",
                gcloud_account="wade@hq.example.com",
            )
            cmd = pub.buildRsyncCommand(src)
            self.assertEqual(cmd[:3], ["gcloud", "storage", "rsync"])
            self.assertTrue("gs://hip-portal-usw1/live" in cmd)
            self.assertTrue("--checksums-only" in cmd)
            self.assertTrue("--delete-unmatched-destination-objects" in cmd)
            self.assertTrue("hip-portal-prod" in cmd)
            self.assertTrue("wade@hq.example.com" in cmd)
            self.assertEqual(pub.build_rsync_command(src), cmd)

            local_pub = web.PortalBundlePublisher(src / "local_out")
            with self.assertRaises(ValueError):
                local_pub.buildRsyncCommand(src)

    def test_publishStagedDir_and_dry_run(self) -> None:
        """Verify missing-manifest guard, dry_run preview, and rsync errors."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            empty_stage = root / "empty_stage"
            empty_stage.mkdir()
            fail_pub = web.PortalBundlePublisher(
                "gs://hip-portal-usw1/live",
                command_runner=lambda _cmd: (1, "", "denied"),
            )
            with self.assertRaises(FileNotFoundError):
                fail_pub.publishStagedDir(empty_stage)

            doc = root / "brief.pdf"
            doc.write_bytes(b"%PDF-1.7\n")
            fail_pub.stageRoleBundles(
                empty_stage, [{"source_path": doc, "roles": ["public"]}]
            )
            dry_res = fail_pub.publishStagedDir(empty_stage, dry_run=True)
            self.assertTrue(dry_res["dry_run"])
            self.assertEqual(dry_res["mode"], "gcs_rsync")
            with self.assertRaises(RuntimeError):
                fail_pub.publish_staged_dir(empty_stage, dry_run=False)

    def test_publishArtifacts_gcs_and_local(self) -> None:
        """Publish staged artifacts via GCS rsync runner and local sync."""
        seen_cmds: List[List[str]] = []

        def fake_runner(cmd: List[str]) -> Tuple[int, str, str]:
            seen_cmds.append(list(cmd))
            return 0, "Synced 2 objects", ""

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            doc = root / "litepaper.pdf"
            doc.write_bytes(b"%PDF-1.7")
            gcs_pub = web.PortalBundlePublisher(
                "gs://hip-portal-usw1/live",
                gcp_project="hip-portal-prod",
                gcloud_account="wade@hq.example.com",
                command_runner=fake_runner,
            )
            gcs_res = gcs_pub.publishArtifacts(
                [{"id": "lp", "source_path": doc, "roles": ["public"]}]
            )
            self.assertTrue(gcs_res["ok"])
            self.assertEqual(gcs_res["mode"], "gcs_rsync")
            self.assertEqual(len(seen_cmds), 1)
            self.assertEqual(gcs_res["manifest"]["artifact_count"], 1)

            src_file = root / "family_tree.md"
            src_file.write_text("# Holst History\n", encoding="utf-8")
            dest_dir = root / "published_local"
            dest_dir.mkdir()
            stale = dest_dir / "old_stale.txt"
            stale.write_text("stale\n", encoding="utf-8")

            local_pub = web.PortalBundlePublisher(dest_dir)
            loc_res = local_pub.publish_artifacts(
                [{"id": "hist", "source_path": src_file, "roles": ["family"]}],
                delete_unmatched=True,
            )
            self.assertTrue(loc_res["ok"])
            self.assertFalse(stale.exists())
            self.assertTrue(
                (dest_dir / "family" / "family_tree.md").is_file()
            )
            self.assertTrue(
                (dest_dir / "catalog" / "artifacts.json").is_file()
            )


if __name__ == "__main__":
    unittest.main()
