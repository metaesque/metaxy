# Metaxy Workspace Root Makefile (PROJECTS_ROOT)
# Iterates standard targets across all formal sibling projects.

PROJECTS_ROOT := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))
VENV_PYTHON := $(PROJECTS_ROOT)/.venv/bin/python3
ifeq ($(shell test -x "$(VENV_PYTHON)" && echo yes),yes)
PYTHON ?= $(VENV_PYTHON)
else
PYTHON ?= python3
endif
NODE ?= node
ARGS ?=
PROJECT ?=
SCAN_OUT ?= $(HOME)/Downloads/workspace_scan.md
PACK_OUT ?= $(HOME)/Downloads/handoff_pack.txt
OUT ?= $(PACK_OUT)
FILES ?=
LISTFILE ?=

PROJECTS ?= $(shell $(PYTHON) -c 'from pathlib import Path; r=Path("$(PROJECTS_ROOT)"); req=("bin","data","docs","lib","tests"); print(" ".join(sorted(p.name for p in r.iterdir() if p.is_dir() and not p.is_symlink() and not p.name.startswith((".", "_")) and all((p/d).is_dir() for d in req))))')
MAIL_PROJECTS ?= $(shell $(PYTHON) -c 'from pathlib import Path; r=Path("$(PROJECTS_ROOT)"); print(" ".join(sorted(p.name for p in r.iterdir() if p.is_dir() and not p.is_symlink() and not p.name.startswith((".", "_")) and (p/"data"/"mail"/"rfq_config.json").is_file())))')

.DEFAULT_GOAL := help

.PHONY: help list-projects install-env check-env sync-core check-core \
	sync-prompts check-prompts test build index bundle bundle-dl \
	bundle-tests pack clean verify git-status cockpit chatx-serve chatx-bridge \
	ingest ingest-clip ingest-draft scan scan-copy yt-status yt-sync \
	mail-status mail-sync mail-draft audio-serve audio-clean

help: ## Show workspace-wide targets and per-project Make usage
	@printf "\n\033[1;36mMetaxy Workspace Root\033[0m (%s)\n" "$(PROJECTS_ROOT)"
	@printf "Discovered Projects: \033[32m%s\033[0m\n" "$(PROJECTS)"
	@printf "Mail Campaigns     : \033[32m%s\033[0m\n" "$(MAIL_PROJECTS)"
	@printf "Per-Project Help   : \033[33mmake -C [project] help\033[0m\n\n"
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_.-]+:.*## / {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@printf "\n"

list-projects: ## List dynamically discovered formal sibling projects
	@printf "%s\n" $(PROJECTS)

install-env: ## Install metaxy_workspace.pth in active venv and m* CLI wrappers
	@$(PYTHON) "$(PROJECTS_ROOT)/core/bin/install_workspace_env.py" --install

check-env: ## Verify active venv metaxy_workspace.pth and m* PATH CLI wrappers
	@$(PYTHON) "$(PROJECTS_ROOT)/core/bin/install_workspace_env.py" --check

sync-core: ## Sync and prune pinned mxy/core JS modules into MV3 extensions
	@$(PYTHON) "$(PROJECTS_ROOT)/core/bin/sync_vendor.py" --apply --prune $(ARGS)

check-core: ## Verify vendored mxy/core JS modules were not hand-edited downstream
	@$(PYTHON) "$(PROJECTS_ROOT)/core/bin/sync_vendor.py" --check --allow-pinned $(ARGS)

sync-prompts: ## Compile config/prompts templates and snippets into prompts_catalog.json
	@$(PYTHON) "$(PROJECTS_ROOT)/core/bin/sync_prompts.py" --apply --prune --projects-root "$(PROJECTS_ROOT)"

check-prompts: ## Verify MV3 prompt catalogs, snippet byte bounds, shingles, and DRY gates
	@$(PYTHON) "$(PROJECTS_ROOT)/core/bin/sync_prompts.py" --check --disallow-backups --projects-root "$(PROJECTS_ROOT)"
	@$(PYTHON) "$(PROJECTS_ROOT)/core/lib/python/mxy/core/workspace/PromptDryVerifier.py" --projects-root "$(PROJECTS_ROOT)"

test: ## Run unit test suites across all projects
	@for proj in $(PROJECTS); do \
		printf "\n>>> [test] %s\n" "$$proj"; \
		$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/$$proj" test ARGS="$(ARGS)" || exit $$?; \
	done

build: ## Run build and interface indexing across all projects
	@for proj in $(PROJECTS); do \
		printf "\n>>> [build] %s\n" "$$proj"; \
		$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/$$proj" build ARGS="$(ARGS)" || exit $$?; \
	done
	@if [ -f "$(PROJECTS_ROOT)/tasks/bin/bundle_project.py" ]; then \
		$(PYTHON) "$(PROJECTS_ROOT)/tasks/bin/bundle_project.py" --all --interface-only; \
	else \
		printf "[SKIP] tasks/bin/bundle_project.py absent; skipping workspace index.\n"; \
	fi

index: ## Regenerate INTERFACE.md, WORKSPACE_INTERFACE.md, and project_state.json
	@if [ -f "$(PROJECTS_ROOT)/tasks/bin/bundle_project.py" ]; then \
		$(PYTHON) "$(PROJECTS_ROOT)/tasks/bin/bundle_project.py" --all --interface-only $(ARGS); \
	else \
		printf "[SKIP] tasks/bin/bundle_project.py absent; skipping workspace index.\n"; \
	fi

bundle: ## Build project code, test, and data bundles across all projects
	@$(PYTHON) "$(PROJECTS_ROOT)/tasks/bin/bundle_project.py" --all $(ARGS)

bundle-dl: ## Build all project bundles and copy to ~/Downloads
	@$(PYTHON) "$(PROJECTS_ROOT)/tasks/bin/bundle_project.py" --all -d $(ARGS)

bundle-tests: bundle-dl ## Alias for bundle-dl

pack: ## Pack FILES into OUT via tasks/bin/scan_workspace.py
	@test -n "$(FILES)$(LISTFILE)" || (echo 'Usage: make pack FILES="proj/a.py proj/b.js"' && exit 1)
	@$(PYTHON) "$(PROJECTS_ROOT)/tasks/bin/scan_workspace.py" -w --pack "$(OUT)" $(if $(LISTFILE),-l "$(LISTFILE)",) $(FILES) $(ARGS)

clean: ## Clean *.bak/*.tmp/__pycache__ across workspace
	@for proj in $(PROJECTS); do \
		printf ">>> [clean] %s\n" "$$proj"; \
		$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/$$proj" clean || exit $$?; \
	done
	@find "$(PROJECTS_ROOT)" -maxdepth 1 -type f \( -name "*.bak" -o -name "*.tmp" \) -print -delete

verify: check-core check-prompts test ## Pre-compaction gate across core, prompts, tests, and hcip
	@if [ -d "$(PROJECTS_ROOT)/hcip" ]; then \
		$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/hcip" audit && \
		$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/hcip" build; \
	fi
	@printf "\n\033[1;32m[VERIFY OK]\033[0m All tests, prompt DRY gates, simulator invariants, and artifacts green.\n"

git-status: ## Show Git branch, HEAD, dirty state, and sync across all present repos
	@$(PYTHON) "$(PROJECTS_ROOT)/core/bin/mxy_repos.py" status --projects-root "$(PROJECTS_ROOT)" $(ARGS)

cockpit: ## Offline daily sitrep across tasks, mail campaigns, YT watermarks, and git
	@printf "\n=== 1. TASKS DAG & TELEMETRY ===\n"
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/tasks" dashboard
	@printf "\n=== 2. MAIL CAMPAIGN STATUS (OFFLINE) ===\n"
	@for rproj in $(MAIL_PROJECTS); do \
		printf "\n--- [mail] %s ---\n" "$$rproj"; \
		$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/mail" status PROJECT="$$rproj" || exit $$?; \
	done
	@printf "\n=== 3. YOUTUBE TRANSCRIPT CHANNELS (OFFLINE) ===\n"
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/hcip" yt-status-offline
	@printf "\n=== 4. GIT WORKTREE STATUS ===\n"
	@$(PYTHON) "$(PROJECTS_ROOT)/core/bin/mxy_repos.py" status --projects-root "$(PROJECTS_ROOT)" || git -C "$(PROJECTS_ROOT)" status -sb || true

chatx-serve: ## Launch localhost:8766 ChatX companion HTTP bridge
	@$(PYTHON) "$(PROJECTS_ROOT)/tasks/bin/chatx_bridge.py" --serve $(ARGS)

chatx-bridge: chatx-serve ## Alias for chatx-serve on localhost:8766

ingest: ## Ingest newest ~/Downloads capture block and refresh tasks dashboard
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/tasks" ingest ARGS="$(ARGS)"

ingest-clip: ## Ingest 5-backtick capture block directly from system clipboard
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/tasks" ingest-clip ARGS="$(ARGS)"

ingest-draft: ## Ingest capture block and stage Gmail reply drafts
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/tasks" ingest-draft ARGS="$(ARGS)"

scan: ## Write token-concise workspace inventory to $(SCAN_OUT)
	@$(PYTHON) "$(PROJECTS_ROOT)/tasks/bin/scan_workspace.py" -w -o "$(SCAN_OUT)" $(ARGS)

scan-copy: ## Write workspace inventory to $(SCAN_OUT) and copy to clipboard
	@$(PYTHON) "$(PROJECTS_ROOT)/tasks/bin/scan_workspace.py" -w -o "$(SCAN_OUT)" --copy $(ARGS)

yt-status: ## Check live YouTube channel watermarks against local transcripts
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/hcip" yt-status ARGS="$(ARGS)"

yt-sync: ## Incrementally fetch missing YouTube transcripts across registered channels
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/hcip" yt-sync ARGS="$(ARGS)"

mail-status: ## Print offline mail/RFQ status for PROJECT=slug
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/mail" status PROJECT="$(PROJECT)" ARGS="$(ARGS)"

mail-sync: ## Sync Gmail IMAP threads for PROJECT=slug
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/mail" sync PROJECT="$(PROJECT)" ARGS="$(ARGS)"

mail-draft: ## Stage Gmail reply drafts for PROJECT=slug
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/mail" draft PROJECT="$(PROJECT)" ARGS="$(ARGS)"

audio-serve: ## Launch localhost:8765 audio FFmpeg companion HTTP bridge
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/audio" serve ARGS="$(ARGS)"

audio-clean: ## Purge regenerable audio chunk intermediates on finished recordings
	@$(MAKE) --no-print-directory -C "$(PROJECTS_ROOT)/audio" clean-chunks ARGS="$(ARGS)"
