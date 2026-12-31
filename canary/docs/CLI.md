# canary CLI & Make Target Reference

Auto-generated Zero-CWD CLI and Make target index for canary.

## 1. Make Targets

- **make -C canary probe** - Run zero-CWD canary readiness probe CLI
- **make -C canary reset** - Restore canary tracked files to HEAD and purge untracked scratch files
- **make -C canary eval-list** - List declarative harness evaluation cases in canary/data/evals
- **make -C canary eval-micro** - Compare local_farm vs agy in isolated clones on micro_banner
- **make -C canary eval-batch** - Compare local_farm vs agy in isolated clones on batch_journal
- **make -C canary eval-%** (pattern) - Compare local_farm vs agy in isolated clones on case eval-SLUG
- **Inherited (.Makefile.inherit):** help, test, index, bundle, bundle-dl, bundle-tests, scan, build, version-check, release-preflight, clean-temp, clean

## 2. CLI Entrypoints (bin/)

### canary/bin/canary_cli.py

- **Summary:** Zero-CWD CLI entrypoint for the canary proving-ground project.
- **Invoke:** python3 canary/bin/canary_cli.py
- **Options:**
  - --project-root - Optional override for the canary project root directory.
  - --label - Diagnostic label echoed in the readiness result.
  - --check - Exit non-zero unless canary seed metadata validates cleanly.
  - --json - Emit machine-readable JSON readiness output.
