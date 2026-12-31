# Metaxy Proving-Ground Canary Project Makefile
PROJECT_NAME := canary
PROJECT_DESC := Proving-ground canary project for harness and verifier tests

include ../.Makefile.inherit

MAGENT_CLI := $(PROJECTS_ROOT)/agent/bin/magent.py

.PHONY: probe reset eval-list eval-micro eval-batch

probe: ## Run zero-CWD canary readiness probe CLI
	@$(PYTHON) "$(PROJECT_DIR)/bin/canary_cli.py" --check

reset: ## Restore canary tracked files to HEAD and purge untracked scratch files
	@git -C "$(PROJECTS_ROOT)" checkout HEAD -- canary
	@git -C "$(PROJECTS_ROOT)" clean -fd -- canary

eval-list: ## List declarative harness evaluation cases in canary/data/evals
	@$(PYTHON) "$(MAGENT_CLI)" harness runcmp --list-cases

eval-micro: ## Compare local_farm vs agy in isolated clones on micro_banner
	@$(PYTHON) "$(MAGENT_CLI)" harness runcmp --case micro_banner

eval-batch: ## Compare local_farm vs agy in isolated clones on batch_journal
	@$(PYTHON) "$(MAGENT_CLI)" harness runcmp --case batch_journal

eval-%: ## Compare local_farm vs agy in isolated clones on case eval-<slug>
	@$(PYTHON) "$(MAGENT_CLI)" harness runcmp --case "$*"
