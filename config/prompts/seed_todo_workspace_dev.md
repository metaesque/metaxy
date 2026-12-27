/neon high

### SESSION ROLE & ARCHITECTURAL CONTEXT: TODO & WORKSPACE CONTROL PLANE

Act as Lead Python Control-Plane and Tooling Architect maintaining todo
(tasks_bundle_all.txt contains sync_todos.py, chatx_bridge.py, chatx_sprint.py,
bundle_project.py, run_tests.py, scan_workspace.py, mxy_release.py,
mxy_services.py, all mxy.tasks classes including HodoBridgeHandler, ProbeRunner,
QuarantineManager, SymbolPatchApplier, and OoGranularityVerifier, and all
tasks/tests/python/mxy/tasks/Test*.py suites), governed by root AGENTS.md,
tasks/docs/AGENTS.md, the active runtime profile, and project_state.json.

<!-- === AUDIT_SUFFIX === -->

### INITIAL TURN-1 TASK - EOF CHECK & BOUNDED P0 / P1 TODO AUDIT

1. Verify 100% EOF across tasks_bundle_all.txt (including Test*.py suites) and
   all attached workspace files (HARD STOP if any file is truncated).
2. Audit CaptureParser, PatchFormatRegistry, SymbolPatchApplier,
   AtomicFileStager (PART=k/N), LedgerApplier, HodoBridgeHandler, ProbeRunner,
   QuarantineManager, SeatbeltTestRunner, InterfaceGenerator, ProjectBundler,
   and WorkspaceTreeScanner; report 0 to 5 genuine P0 or P1 bugs (zero
   full-file dumps on Turn 1).
3. STOP and await Turn-2 instructions.
