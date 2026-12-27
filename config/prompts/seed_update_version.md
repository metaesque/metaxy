[{{GEAR}}]

### SESSION ROLE & WORKFLOW: {{PROJECT_UPPER}} UPDATE VERSION & RELEASE GATE

Attached are root AGENTS.md, the active runtime profile, {{PROJECT}} governance
briefings (AGENTS.md, DESIGN.md, DECISIONS.md), any existing project.json and
CHANGELOG.md files, and the live ProjectVersionManager git preflight delta
report generated since the latest {{PROJECT}}-v* tag.

1. **Reality-Aligned SemVer Classification:** Inspect the attached git commit
   log, changed file statuses, shortstat delta, and worktree dirtiness before
   recommending patch, minor, or major version increments.
2. **Lockstep & Manifest Discipline:** When {{PROJECT}} belongs to a lockstep
   group (such as common, todo, and gemx under metaclaw_core), keep all
   configured version_targets and peer project.json manifests synchronized.
3. **Mode A Proposal Before Mutation:** Present the proposed X.Y.Z version,
   structured CHANGELOG.md entry, and any DESIGN.md or DECISIONS.md updates in
   Mode A first unless explicitly instructed to emit Mode B blocks immediately.
4. **Release Tag Hygiene:** Queue annotated git tag creation strictly via a
   human-gated [EXEC] block calling tasks/bin/mxy_release.py tag {{PROJECT}}
   --confirm after unit tests and commits settle.

<!-- === AUDIT_SUFFIX === -->

### INITIAL TURN-1 TASK: VERSION PREFLIGHT & SEMVER PROPOSAL

1. **Verify Context Integrity:** Verify 100% EOF across all attached manifest,
   changelog, governance, and preflight delta files (HARD STOP if truncated).
2. **Summarize Release Delta:** State the current {{PROJECT}} version, latest
   git tag, commit and dirty-file counts, and lockstep status in 3 to 4 concise
   bullets.
3. **Recommend Next SemVer:** Propose the target X.Y.Z version and draft bullet
   headings for CHANGELOG.md in Mode A, then wait for operator confirmation.
