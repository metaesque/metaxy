"""Cross-account Cloud Run build stager, infra provisioner, deployer, and domain mapper."""

import json
import os
import shutil
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence

from mxy.core import workspace  # BaseWorkspacePaths


class CloudRunPortalDeployer:
    """Stages multi-project Cloud Build trees and cross-account gcloud commands."""

    DEFAULT_RUNNER_SA = "portal-runner"
    DEFAULT_MEMORY = "1Gi"
    CLOUD_RUN_SOURCE_REPO = "cloud-run-source-deploy"
    REQUIRED_DEPLOY_APIS = (
        "run.googleapis.com",
        "artifactregistry.googleapis.com",
        "cloudbuild.googleapis.com",
        "iam.googleapis.com",
        "iamcredentials.googleapis.com",
        "storage.googleapis.com",
    )
    DEFAULT_SECRET_MARKERS = ("SECRET", "PASSWORD", "PRIVATE_KEY")
    IGNORE_NAMES = frozenset(
        {
            "__pycache__",
            ".DS_Store",
            ".dart_tool",
            "build",
            "node_modules",
            "_farm_cache",
            "_overlays",
            "_local_state",
        }
    )

    def __init__(
        self,
        project_name: str = "common",
        projects_root: Optional[str | Path] = None,
    ) -> None:
        """Bind target project and workspace root without Path.cwd()."""
        self.paths = workspace.BaseWorkspacePaths(
            projects_root=(
                str(projects_root) if projects_root is not None else None
            ),
            project_name=project_name,
        )

    @staticmethod
    def _clearTargetTree(target: Path) -> None:
        """Remove existing children inside target without following symlinks."""
        if target.is_symlink():
            target.unlink()
            return
        if not target.exists():
            return
        for walk_root, dir_names, file_names in os.walk(
            target, topdown=False, followlinks=False
        ):
            base = Path(walk_root)
            for fname in file_names:
                (base / fname).unlink(missing_ok=True)
            for dname in dir_names:
                cand = base / dname
                if cand.is_symlink():
                    cand.unlink(missing_ok=True)
                else:
                    cand.rmdir()

    @classmethod
    def _ignoreFilter(cls, _directory: str, contents: List[str]) -> List[str]:
        """Filter transient cache, build, and backup entries during copytree."""
        return [
            name
            for name in contents
            if name in cls.IGNORE_NAMES
            or name.endswith(
                (".pyc", ".bak", ".tmp", ".partial", ".quarantined")
            )
        ]

    @staticmethod
    def _appendAccount(cmd: List[str], gcloud_account: str = "") -> List[str]:
        """Append --account flag when an explicit gcloud_account is supplied."""
        acct = str(gcloud_account or "").strip()
        return [*cmd, "--account", acct] if acct else cmd

    @classmethod
    def _stepEntry(
        cls,
        label: str,
        cmd: List[str],
        allow_exists: bool,
        gcloud_account: str,
    ) -> Dict[str, Any]:
        """Wrap one provisioning gcloud command descriptor with account flags."""
        return {
            "label": label,
            "cmd": cls._appendAccount(cmd, gcloud_account),
            "allow_exists": allow_exists,
        }

    @staticmethod
    def extractBucketName(uri: str) -> Optional[str]:
        """Extract GCS bucket name from gs://bucket[/prefix], else None."""
        parsed = urllib.parse.urlparse(str(uri or "").strip())
        if parsed.scheme != "gs" or not parsed.netloc:
            return None
        return parsed.netloc.strip()

    @classmethod
    def defaultServiceAccountEmail(
        cls,
        gcp_project: str,
        sa_name: str = DEFAULT_RUNNER_SA,
    ) -> str:
        """Format '<sa_name>@<gcp_project>.iam.gserviceaccount.com' email."""
        return f"{sa_name.strip()}@{gcp_project.strip()}.iam.gserviceaccount.com"

    @staticmethod
    def buildArtifactCleanupPolicy(keep_count: int = 2) -> List[Dict[str, Any]]:
        """Build Artifact Registry cleanup policy keeping keep_count images."""
        safe_keep = max(1, int(keep_count))
        return [
            {
                "name": "delete-stale-revisions",
                "action": {"type": "Delete"},
                "condition": {"tagState": "ANY", "olderThan": "86400s"},
            },
            {
                "name": f"keep-most-recent-{safe_keep}",
                "action": {"type": "Keep"},
                "mostRecentVersions": {"keepCount": safe_keep},
            },
        ]

    @classmethod
    def writeCleanupPolicyFile(
        cls, target_path: Path, keep_count: int = 2
    ) -> Path:
        """Write Artifact Registry JSON cleanup policy file to target_path."""
        resolved = Path(target_path)
        resolved.parent.mkdir(parents=True, exist_ok=True)
        payload = cls.buildArtifactCleanupPolicy(keep_count=keep_count)
        resolved.write_text(
            json.dumps(payload, indent=2) + "\n", encoding="utf-8"
        )
        return resolved

    @classmethod
    def formatGcloudEnvArg(cls, env_map: Mapping[str, str]) -> str:
        """Format gcloud --set-env-vars using '^|^' delimiter for comma values."""
        pairs = [f"{k}={v}" for k, v in sorted(env_map.items())]
        return "^|^" + "|".join(pairs)

    @classmethod
    def redactCommandForDisplay(
        cls,
        cmd: Sequence[str],
        secret_markers: Sequence[str] = DEFAULT_SECRET_MARKERS,
    ) -> List[str]:
        """Redact sensitive env-var values before printing gcloud commands."""
        markers = tuple(m.upper() for m in secret_markers if m)
        redacted: List[str] = []
        for tok in cmd:
            if "=" in tok and any(m in tok.upper() for m in markers):
                parts = tok.split("|")
                clean_parts: List[str] = []
                for part in parts:
                    if "=" in part:
                        key_part = part.split("=", 1)[0]
                        if any(m in key_part.upper() for m in markers):
                            clean_parts.append(f"{key_part}=<REDACTED>")
                            continue
                    clean_parts.append(part)
                redacted.append("|".join(clean_parts))
            else:
                redacted.append(str(tok))
        return redacted

    @classmethod
    def _buildBucketAndIamSteps(
        cls,
        proj: str,
        reg: str,
        bucket: Optional[str],
        sa_email: str,
        sa_display_name: str,
        gcloud_account: str,
    ) -> List[Dict[str, Any]]:
        """Build idempotent regional bucket, runtime SA, and IAM binding steps."""
        steps: List[Dict[str, Any]] = []
        if bucket:
            bucket_cmd = [
                "gcloud",
                "storage",
                "buckets",
                "create",
                f"gs://{bucket}",
                "--project",
                proj,
                "--location",
                reg,
                "--default-storage-class",
                "STANDARD",
                "--uniform-bucket-level-access",
                "--public-access-prevention",
                "--quiet",
            ]
            steps.append(
                cls._stepEntry(
                    f"Ensure Always-Free regional bucket 'gs://{bucket}' in {reg}",
                    bucket_cmd,
                    True,
                    gcloud_account,
                )
            )
        if sa_email.endswith(f"@{proj}.iam.gserviceaccount.com"):
            sa_short = sa_email.split("@", 1)[0]
            sa_cmd = [
                "gcloud",
                "iam",
                "service-accounts",
                "create",
                sa_short,
                "--display-name",
                sa_display_name,
                "--project",
                proj,
                "--quiet",
            ]
            steps.append(
                cls._stepEntry(
                    f"Ensure least-privilege runtime SA '{sa_email}'",
                    sa_cmd,
                    True,
                    gcloud_account,
                )
            )
        if bucket:
            bind_cmd = [
                "gcloud",
                "storage",
                "buckets",
                "add-iam-policy-binding",
                f"gs://{bucket}",
                "--member",
                f"serviceAccount:{sa_email}",
                "--role",
                "roles/storage.objectUser",
                "--quiet",
            ]
            steps.append(
                cls._stepEntry(
                    f"Grant bucket-scoped storage.objectUser on gs://{bucket}",
                    bind_cmd,
                    False,
                    gcloud_account,
                )
            )
        return steps

    @classmethod
    def _buildRegistrySteps(
        cls,
        proj: str,
        reg: str,
        policy_file_path: Optional[Path],
        gcloud_account: str,
    ) -> List[Dict[str, Any]]:
        """Build Artifact Registry repository creation and cleanup policy steps."""
        ar_cmd = [
            "gcloud",
            "artifacts",
            "repositories",
            "create",
            cls.CLOUD_RUN_SOURCE_REPO,
            "--repository-format",
            "docker",
            "--location",
            reg,
            "--project",
            proj,
            "--description",
            "Cloud Run source deploy images with automatic retention cap",
            "--quiet",
        ]
        steps = [
            cls._stepEntry(
                f"Ensure Artifact Registry '{cls.CLOUD_RUN_SOURCE_REPO}' in {reg}",
                ar_cmd,
                True,
                gcloud_account,
            )
        ]
        if policy_file_path is not None:
            pol_cmd = [
                "gcloud",
                "artifacts",
                "repositories",
                "set-cleanup-policies",
                cls.CLOUD_RUN_SOURCE_REPO,
                "--project",
                proj,
                "--location",
                reg,
                "--policy",
                str(policy_file_path),
                "--no-dry-run",
                "--quiet",
            ]
            steps.append(
                cls._stepEntry(
                    f"Apply image retention cleanup policy in {reg}",
                    pol_cmd,
                    False,
                    gcloud_account,
                )
            )
        return steps

    @classmethod
    def buildInfraProvisioningCommands(
        cls,
        gcp_project: str,
        bucket_uri: str = "",
        region: str = "us-west1",
        service_account_email: Optional[str] = None,
        sa_display_name: str = "MetaClaw Cloud Run Runtime",
        policy_file_path: Optional[Path] = None,
        gcloud_account: str = "",
    ) -> List[Dict[str, Any]]:
        """Build idempotent gcloud steps for APIs, bucket, SA, and AR policy."""
        proj = gcp_project.strip()
        reg = region.strip()
        sa_email = service_account_email or cls.defaultServiceAccountEmail(proj)
        bucket = cls.extractBucketName(bucket_uri)
        api_cmd = [
            "gcloud",
            "services",
            "enable",
            *cls.REQUIRED_DEPLOY_APIS,
            "--project",
            proj,
            "--quiet",
        ]
        steps = [
            cls._stepEntry(
                f"Enable Cloud Run, IAM, Storage, & Build APIs in '{proj}'",
                api_cmd,
                False,
                gcloud_account,
            )
        ]
        steps.extend(
            cls._buildBucketAndIamSteps(
                proj, reg, bucket, sa_email, sa_display_name, gcloud_account
            )
        )
        steps.extend(
            cls._buildRegistrySteps(proj, reg, policy_file_path, gcloud_account)
        )
        return steps

    def stageBuildContext(
        self,
        dest_dir: Path,
        include_subdirs: Sequence[str] = ("bin", "lib/python", "web", "data"),
        extra_projects: Sequence[str] = (),
    ) -> Path:
        """Stage self-contained Cloud Build tree bundling common and project."""
        target = Path(dest_dir).expanduser().resolve()
        self._clearTargetTree(target)
        target.mkdir(parents=True, exist_ok=True)

        common_py = self.paths.projects_root / "core" / "lib" / "python"
        if not common_py.is_dir():
            raise FileNotFoundError(
                f"Missing shared common Python tree: {common_py}"
            )
        shutil.copytree(
            common_py,
            target / "core" / "lib" / "python",
            ignore=self._ignoreFilter,
            dirs_exist_ok=True,
        )

        proj_root = self.paths.project_root
        dockerfile = proj_root / "Dockerfile"
        if dockerfile.is_file():
            shutil.copy2(dockerfile, target / "Dockerfile")

        projects_to_copy = [self.paths.project_name] + [
            p
            for p in extra_projects
            if p and p not in ("common", self.paths.project_name)
        ]
        for proj_slug in projects_to_copy:
            src_proj = self.paths.projects_root / proj_slug
            dst_proj = target / proj_slug
            dst_proj.mkdir(parents=True, exist_ok=True)
            req_txt = src_proj / "requirements.txt"
            if req_txt.is_file():
                shutil.copy2(req_txt, dst_proj / "requirements.txt")
            for rel_sub in include_subdirs:
                src_sub = src_proj / rel_sub
                if src_sub.is_dir():
                    shutil.copytree(
                        src_sub,
                        dst_proj / rel_sub,
                        ignore=self._ignoreFilter,
                        dirs_exist_ok=True,
                    )

        return target

    @classmethod
    def buildDeployCommand(
        cls,
        service_name: str,
        gcp_project: str,
        source_dir: Path,
        env_map: Mapping[str, str],
        region: str = "us-west1",
        service_account: Optional[str] = None,
        memory: str = DEFAULT_MEMORY,
        cpu: str = "1",
        max_instances: int = 2,
        min_instances: int = 0,
        port: int = 8080,
        gcloud_account: str = "",
    ) -> List[str]:
        """Build least-privilege cross-account 'gcloud run deploy' argv list."""
        proj = gcp_project.strip()
        sa_email = service_account or cls.defaultServiceAccountEmail(proj)
        base_cmd: List[str] = [
            "gcloud",
            "run",
            "deploy",
            service_name.strip(),
            "--project",
            proj,
            "--region",
            region.strip(),
            "--source",
            str(Path(source_dir).resolve()),
            "--platform",
            "managed",
            "--service-account",
            sa_email,
            "--allow-unauthenticated",
            "--min-instances",
            str(max(0, int(min_instances))),
            "--max-instances",
            str(max(1, int(max_instances))),
            "--cpu",
            str(cpu).strip(),
            "--memory",
            memory.strip(),
            "--cpu-throttling",
            "--port",
            str(int(port)),
        ]
        if env_map:
            base_cmd.extend(["--set-env-vars", cls.formatGcloudEnvArg(env_map)])
        return cls._appendAccount(base_cmd, gcloud_account)

    @classmethod
    def buildDomainMappingCommands(
        cls,
        service_name: str,
        custom_domain: str,
        gcp_project: str,
        region: str = "us-west1",
        gcloud_account: str = "",
    ) -> List[Dict[str, Any]]:
        """Build Cloud Run custom domain mapping create and DNS inspect steps."""
        svc = service_name.strip()
        dom = custom_domain.strip().lower().rstrip(".")
        proj = gcp_project.strip()
        reg = region.strip()
        if not svc or not dom or "." not in dom:
            raise ValueError(
                f"Invalid service/domain for Cloud Run mapping: {svc!r}, {dom!r}"
            )
        create_cmd = [
            "gcloud",
            "beta",
            "run",
            "domain-mappings",
            "create",
            "--service",
            svc,
            "--domain",
            dom,
            "--region",
            reg,
            "--project",
            proj,
            "--quiet",
        ]
        desc_cmd = [
            "gcloud",
            "beta",
            "run",
            "domain-mappings",
            "describe",
            "--domain",
            dom,
            "--region",
            reg,
            "--project",
            proj,
            "--format",
            "json",
        ]
        return [
            cls._stepEntry(
                f"Map custom domain '{dom}' to Cloud Run service '{svc}'",
                create_cmd,
                True,
                gcloud_account,
            ),
            cls._stepEntry(
                f"Inspect required DNS resource records for '{dom}'",
                desc_cmd,
                False,
                gcloud_account,
            ),
        ]

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    _clear_target_tree = _clearTargetTree
    _ignore_filter = _ignoreFilter
    _append_account = _appendAccount
    _step_entry = _stepEntry
    extract_bucket_name = extractBucketName
    default_service_account_email = defaultServiceAccountEmail
    build_artifact_cleanup_policy = buildArtifactCleanupPolicy
    write_cleanup_policy_file = writeCleanupPolicyFile
    format_gcloud_env_arg = formatGcloudEnvArg
    redact_command_for_display = redactCommandForDisplay
    _build_bucket_and_iam_steps = _buildBucketAndIamSteps
    _build_registry_steps = _buildRegistrySteps
    build_infra_provisioning_commands = buildInfraProvisioningCommands
    stage_build_context = stageBuildContext
    build_deploy_command = buildDeployCommand
    build_domain_mapping_commands = buildDomainMappingCommands
