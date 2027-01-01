# core CLI & Make Target Reference

Auto-generated Zero-CWD CLI and Make target index for core.

## 1. Make Targets

- **make -C core sync-vendor** - Copy mxy/common JS subpackages into MV3 extensions and prune stale files
- **make -C core check-vendor** - Verify vendored mxy/common JS copies match their SHA-256 banner (pinned-safe)
- **make -C core check-vendor-strict** - Verify all vendored mxy/common JS copies match upstream with 0 stale files
- **Inherited (.Makefile.inherit):** help, test, index, bundle, bundle-dl, bundle-tests, scan, build, version-check, release-preflight, clean-temp, clean

## 2. CLI Entrypoints (bin/)

### core/bin/codemod_style.py

- **Summary:** Zero-CWD AST codemod for wmc module-only imports and Option 1B renames.
- **Invoke:** python3 core/bin/codemod_style.py
- **Options:**
  - targets - Project slugs, directories, or workspace-relative .py files.
  - --projects-root - Explicit PROJECTS_ROOT directory (defaults to script anchor).
  - --dry-run - Preview files and edit counts without mutating disk (default).
  - --apply - Atomically write transformed Python files to disk.
  - --rename-map - Optional JSON file mapping legacy class/method names to new names.
  - --no-rewrite-imports - Skip direct wmc class import rewriting and run rename-map only.

### core/bin/count_tokens.py

- **Summary:** Zero-CWD CLI for multi-model offline and opt-in online token counting.
- **Invoke:** python3 core/bin/count_tokens.py
- **Options:**
  - targets - Files, directories, or '-' for stdin (defaults to piped stdin).
  - --model - Single model alias or tokenizer file path (default: 4-carbon).
  - --compare-models - Comma-separated model list for side-by-side comparison matrix.
  - --backend - Force a specific backend (gemini_offline, hf_tokenizer, sentencepiece, tiktoken, google_genai, heuristic).
  - --tokenizer-path - Explicit local .model or tokenizer.json file path.
  - --online - Opt in to online google.genai count_tokens API calls.
  - --strict - Fail closed when no exact tokenizer backend is available.
  - --show-tokens - Include subword token spans with IDs and character offsets.
  - --max-tokens-shown - Maximum subword spans displayed per input (default: 64).
  - --glob - Repeatable include glob filter for directory walks (e.g. *.py).
  - --exclude - Repeatable exclude glob filter for directory walks.
  - --no-recursive - Disable recursive descent when scanning directory targets.
  - --json - Emit machine-readable JSON output.
  - -o, --output - Write rendered output atomically to path and print SHA receipt.
  - --projects-root - Explicit PROJECTS_ROOT override for .tokenizers discovery.
  - --list-models - List canonical built-in model identifiers and exit.

### core/bin/fill_pdf.py

- **Summary:** Zero-CWD CLI to inspect PDF coordinates, render grids, and fill forms.
- **Invoke:** python3 core/bin/fill_pdf.py
- **Options:**
  - --input, -i - Input template PDF path.
  - --spec, -s - JSON form specification path.
  - --output, -o - Output completed PDF path.
  - --inspect PDF - Dump extracted page dimensions, text anchors, and checkboxes.
  - --grid PDF - Generate a 25-pt coordinate calibration grid overlay.
  - --grid-step - Grid line spacing in points when --grid is used (default: 25.0).

### core/bin/init_mail_credentials.py

- **Summary:** Zero-CWD initializer and verifier for 0600 mail_credentials.json.
- **Invoke:** python3 core/bin/init_mail_credentials.py
- **Options:**
  - --init - Create or update an IMAP account entry with 0600 permissions.
  - --account - Account slug to initialize or verify (default: default).
  - --email - IMAP account email address (required with --init).
  - --display-name - Optional RFC 5322 display name for From headers.
  - --imap-host - IMAP hostname (default: imap.gmail.com).
  - --imap-port - IMAP SSL port (default: 993).
  - --drafts-mailbox - IMAP Drafts mailbox name.
  - --all-mail-mailbox - IMAP All Mail mailbox name.
  - --password-env - Optional environment variable holding the IMAP app password.
  - --password-stdin - Read the IMAP app password from stdin without echoing.
  - --default - Mark this account as default_account.
  - --list - List configured accounts with passwords redacted.
  - --verify - Verify 0600 permissions, zero SMTP keys, and credentials schema.
  - --check-imap - Attempt live IMAP login and show recent subjects during --verify.
  - --path - Override path to mail_credentials.json.
  - --json - Emit machine-readable JSON output with passwords redacted.

### core/bin/install_workspace_env.py

- **Summary:** Zero-CWD CLI to install or verify metaxy_workspace.pth, .venv, and CLIs.
- **Invoke:** python3 core/bin/install_workspace_env.py
- **Options:**
  - --install - Ensure .venv, sync requirements, write .pth, wrappers, and overlays.
  - --check - Verify .pth, wrappers, requirements.stamp, Node = 22, and overlays.
  - --dispatch BINARY - Dispatch named CLI wrapper BINARY with trailing arguments.
  - --projects-root - Explicit PROJECTS_ROOT directory override.
  - --venv - Explicit Python virtualenv root directory override.
  - --require-venv - Fail closed when no active Python virtualenv is detected.
  - --no-root-bin - Skip installing or checking wrappers under PROJECTS_ROOT/bin.
  - --no-sync - Skip .venv creation/requirements sync on --install or stamp check on --check.
  - --no-node-check - Skip Node = 22 and stray node_modules verification on --check.
  - --json - Emit machine-readable JSON status output.
  - dispatch_args - Arguments forwarded when --dispatch BINARY is specified.

### core/bin/mxy_repos.py

- **Summary:** Zero-CWD CLI for split repository manifests, Git status, and OPSEC leak audits.
- **Invoke:** python3 core/bin/mxy_repos.py
- **Options:**
  - --id - Repo slug.
  - --dir - Current workspace dir.
  - --target-dir - Target Stage-6 dir.
  - --owner - GitHub account owner.
  - --repo - Remote repository name.
  - --visibility - Repository visibility (routes private to config/local/repos.json).
  - --license - SPDX license string.
  - --ssh-host - SSH config host alias.
  - --remote-url - Explicit git URL.
  - --package - Python/JS package name.
  - --cli - Named CLI wrapper token.
  - --port - Reserved local TCP port.
  - --lfs - Git LFS glob.
  - --required - Mark repository as required.
  - --local - Force config/local/repos.json.
  - identifier - Repo id, dir, or target_dir.
  - --local-only - Search only config/local/repos.json.
  - --public-only - Search only config/repos.json.
  - --projects-root - Optional override for PROJECTS_ROOT.
  - --present-only - Include only present repos.
  - --json - Emit JSON output.
  - repos - Optional repo ids or dirs.
  - --dirty-only - Show only dirty or unsynced repos.
  - --strict-registered - Fail on unregistered dirs.
  - --strict - Fail on Tier B in addition to Tier A.
  - --all-registered - Audit absent public entries too.
- **Subcommands:**
  - **register** - Register or update a repository entry.
  - **unregister** - Remove a repository from manifest.
  - **list** - List merged repository entries.
  - **status** - Inspect Git branch, HEAD, dirty state, and upstream sync.
  - **verify** - Verify OPSEC split and 1..N subset scale invariants.
  - **audit** - Run two-tier PublicLeakAuditor across public repos.

### core/bin/sync_prompts.py

- **Summary:** Zero-CWD CLI to compile, prune, or verify MV3 prompts_catalog.json files.
- **Invoke:** python3 core/bin/sync_prompts.py
- **Options:**
  - --apply - Write compiled data/prompts_catalog.json files across targets.
  - --prune - Remove *.bak/*~ backups and unreferenced retired snippets.
  - --dry-run - Preview catalog updates and prunes without mutating disk.
  - --check - Verify compiled prompts_catalog.json files match config/prompts.
  - --disallow-backups - With --check, fail if any *.bak/*~ file exists under config/prompts.
  - -t, --target - Restrict sync or check to project(s) (gemx, audiox).
  - --projects-root - Optional override for PROJECTS_ROOT.

### core/bin/sync_vendor.py

- **Summary:** Zero-CWD cross-OS CLI to sync, prune, or verify pinned mxy/common JS.
- **Invoke:** python3 core/bin/sync_vendor.py
- **Options:**
  - --apply - Copy upstream core/lib/javascript/mxy/core/**/*.js into targets.
  - --prune - Remove stale sync_vendor-generated files absent from manifest.
  - --dry-run - Preview files that --apply/--prune would update without writing.
  - --check - Verify vendored copies match their SHA-256 provenance headers.
  - --allow-pinned - With --check, allow intact older SHA-256 pins while rejecting edits.
  - -t, --target - Restrict sync/check to specific project(s) (e.g., --target metalearn).
  - --projects-root - Optional override for PROJECTS_ROOT.
