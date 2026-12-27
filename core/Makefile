PROJECT_DESC := Shared MetaClaw Python & Chrome MV3 ES6 subpackages + pinned vendor-sync
PROJECT_BUILD_TARGETS := check-vendor

include ../.Makefile.inherit

.PHONY: sync-vendor check-vendor check-vendor-strict

sync-vendor: ## Copy mxy/common JS subpackages into MV3 extensions and prune stale files
	@$(PYTHON) "$(PROJECT_DIR)/bin/sync_vendor.py" --apply --prune $(ARGS)

check-vendor: ## Verify vendored mxy/common JS copies match their SHA-256 banner (pinned-safe)
	@$(PYTHON) "$(PROJECT_DIR)/bin/sync_vendor.py" --check --allow-pinned $(ARGS)

check-vendor-strict: ## Verify all vendored mxy/common JS copies match upstream with 0 stale files
	@$(PYTHON) "$(PROJECT_DIR)/bin/sync_vendor.py" --check $(ARGS)
