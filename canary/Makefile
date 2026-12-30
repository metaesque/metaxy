# Metaxy Proving-Ground Canary Project Makefile
PROJECT_NAME := canary
PROJECT_DESC := Proving-ground canary project for harness and verifier tests

include ../.Makefile.inherit

.PHONY: probe reset

probe: ## Run zero-CWD canary readiness probe CLI
	@$(PYTHON) "$(PROJECT_DIR)/bin/canary_cli.py" --check

reset: ## Restore canary tracked files to HEAD and purge untracked scratch files
	@git -C "$(PROJECTS_ROOT)" checkout HEAD -- canary
	@git -C "$(PROJECTS_ROOT)" clean -fd -- canary
