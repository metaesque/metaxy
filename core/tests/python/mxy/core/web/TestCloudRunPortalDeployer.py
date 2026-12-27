"""Unit tests for mxy.core.web.CloudRunPortalDeployer."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

_PROJ_ROOT = Path(__file__).resolve().parents[5]
if str(_PROJ_ROOT / "lib" / "python") not in sys.path:
    sys.path.insert(0, str(_PROJ_ROOT / "lib" / "python"))

from mxy.core import web  # noqa: E402


class TestCloudRunPortalDeployer(unittest.TestCase):
    """Verify Cloud Run provisioning, build staging, deploy, and domains."""

    def test_extractBucketName_and_saEmail(self) -> None:
        """Expose via mxy.core.web, parse gs:// buckets, and format SA."""
        cls_d = web.CloudRunPortalDeployer
        self.assertTrue("CloudRunPortalDeployer" in dir(web))
        self.assertEqual(
            cls_d.extractBucketName("gs://hip-portal-usw1/bundles"),
            "hip-portal-usw1",
        )
        self.assertIsNone(cls_d.extract_bucket_name("/tmp/local"))
        self.assertEqual(
            cls_d.defaultServiceAccountEmail("hip-portal-prod", "hip-sa"),
            "hip-sa@hip-portal-prod.iam.gserviceaccount.com",
        )
        self.assertEqual(
            cls_d.default_service_account_email("hip-portal-prod"),
            "portal-runner@hip-portal-prod.iam.gserviceaccount.com",
        )

    def test_buildArtifactCleanupPolicy_and_write(self) -> None:
        """Generate and persist Artifact Registry image retention policy JSON."""
        cls_d = web.CloudRunPortalDeployer
        pol = cls_d.buildArtifactCleanupPolicy(keep_count=3)
        self.assertEqual(len(pol), 2)
        with tempfile.TemporaryDirectory() as td:
            target = Path(td).resolve() / "ar_policy.json"
            written = cls_d.writeCleanupPolicyFile(target, keep_count=3)
            parsed = json.loads(written.read_text(encoding="utf-8"))
            self.assertEqual(parsed, pol)
            self.assertEqual(
                cls_d.build_artifact_cleanup_policy(3), parsed
            )

    def test_buildInfraProvisioningCommands(self) -> None:
        """Attach --project and --account flags across provisioning steps."""
        cls_d = web.CloudRunPortalDeployer
        with tempfile.TemporaryDirectory() as td:
            pol = cls_d.write_cleanup_policy_file(Path(td).resolve() / "p.json")
            steps = cls_d.buildInfraProvisioningCommands(
                gcp_project="hip-portal-prod",
                bucket_uri="gs://hip-portal-usw1/v1",
                region="us-west1",
                policy_file_path=pol,
                gcloud_account="wade@hq.example.com",
            )
            self.assertEqual(len(steps), 6)
            for step in steps:
                self.assertTrue("--account" in step["cmd"])
                self.assertTrue("wade@hq.example.com" in step["cmd"])
            self.assertTrue("gs://hip-portal-usw1" in steps[1]["cmd"])
            self.assertTrue("roles/storage.objectUser" in steps[3]["cmd"])
            self.assertEqual(
                len(
                    cls_d.build_infra_provisioning_commands(
                        "hip-portal-prod", gcloud_account="wade@hq.example.com"
                    )
                ),
                3,
            )

    def test_stageBuildContext(self) -> None:
        """Stage shared common Python tree, project Dockerfile, and web/ dir."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            ws = root / "ws"
            common_dir = ws / "core" / "lib" / "python" / "mxy" / "core"
            common_dir.mkdir(parents=True)
            (common_dir / "Mod.py").write_text("X = 1\n", encoding="utf-8")
            (common_dir / "Skip.pyc").write_bytes(b"\x00")
            for sub in ("bin", "data", "docs", "lib/python", "tests", "web"):
                (ws / "portal" / sub).mkdir(parents=True)
            (ws / "portal" / "Dockerfile").write_text(
                "FROM python:3.12-slim\n", encoding="utf-8"
            )
            (ws / "portal" / "requirements.txt").write_text(
                "pypdf\n", encoding="utf-8"
            )
            (ws / "portal" / "web" / "index.html").write_text(
                "ok\n", encoding="utf-8"
            )

            build_ctx = root / "build_ctx"
            build_ctx.mkdir()
            (build_ctx / "obsolete.txt").write_text(
                "old\n", encoding="utf-8"
            )

            deployer = web.CloudRunPortalDeployer("portal", projects_root=ws)
            staged = deployer.stageBuildContext(build_ctx)
            self.assertFalse((staged / "obsolete.txt").exists())
            self.assertTrue((staged / "Dockerfile").is_file())
            self.assertTrue(
                (
                    staged
                    / "core"
                    / "lib"
                    / "python"
                    / "mxy"
/ "core"
                    / "Mod.py"
                ).is_file()
            )
            self.assertFalse(
                (
                    staged
                    / "core"
                    / "lib"
                    / "python"
                    / "mxy"
/ "core"
                    / "Skip.pyc"
                ).exists()
            )
            self.assertTrue((staged / "portal" / "web" / "index.html").is_file())
            self.assertEqual(deployer.stage_build_context(build_ctx), staged)

    def test_buildDeployCommand_and_domainMapping(self) -> None:
        """Build Cloud Run deploy, env delimiters, and domain mapping steps."""
        cls_d = web.CloudRunPortalDeployer
        self.assertEqual(
            cls_d.formatGcloudEnvArg({"B": "1,2", "A": "ok"}),
            "^|^A=ok|B=1,2",
        )
        with tempfile.TemporaryDirectory() as td:
            src = Path(td).resolve()
            deploy_cmd = cls_d.buildDeployCommand(
                service_name="hip-portal",
                gcp_project="hip-portal-prod",
                source_dir=src,
                env_map={
                    "PORTAL_ROLES": "public,advisor,family,root",
                    "PORTAL_JWT_SECRET": "x" * 24,
                },
                gcloud_account="wade@hq.example.com",
            )
            self.assertTrue("hip-portal" in deploy_cmd)
            self.assertTrue("hip-portal-prod" in deploy_cmd)
            self.assertEqual(deploy_cmd[-2:], ["--account", "wade@hq.example.com"])
            self.assertEqual(
                cls_d.build_deploy_command(
                    "hip-portal", "hip-portal-prod", src, {}
                )[:4],
                ["gcloud", "run", "deploy", "hip-portal"],
            )

            dom_steps = cls_d.buildDomainMappingCommands(
                service_name="hip-portal",
                custom_domain="hip.hq.example.com",
                gcp_project="hip-portal-prod",
                gcloud_account="wade@hq.example.com",
            )
            self.assertEqual(len(dom_steps), 2)
            self.assertTrue("hip.hq.example.com" in dom_steps[0]["cmd"])
            self.assertTrue("domain-mappings" in dom_steps[0]["cmd"])
            with self.assertRaises(ValueError):
                cls_d.build_domain_mapping_commands(
                    "hip-portal", "invalid_domain", "hip-portal-prod"
                )

    def test_redactCommandForDisplay(self) -> None:
        """Mask SECRET and PASSWORD values inside '^|^' env-var arguments."""
        cls_d = web.CloudRunPortalDeployer
        cmd = [
            "gcloud",
            "run",
            "deploy",
            "--set-env-vars",
            "^|^APP_ENV=prod|PORTAL_JWT_SECRET=super-secret-value",
        ]
        redacted = " ".join(cls_d.redactCommandForDisplay(cmd))
        self.assertTrue("super-secret-value" not in redacted)
        self.assertTrue("PORTAL_JWT_SECRET=<REDACTED>" in redacted)
        self.assertTrue("APP_ENV=prod" in redacted)
        self.assertEqual(
            cls_d.redact_command_for_display(cmd),
            cls_d.redactCommandForDisplay(cmd),
        )


if __name__ == "__main__":
    unittest.main()
