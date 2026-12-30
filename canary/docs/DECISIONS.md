# canary Architectural Decision Records

## ADR 1: Bundled Proving-Ground Seed With Atomic Git Reset

- **Decision:** Bundle canary inside metaesque/metaxy alongside core and
  expose an atomic make -C canary reset target restoring canary/ to HEAD.

### Evaluated Options and Why Rejected or Superseded

- **Mutating Production Libraries During Live Harness Benchmarks:** Rejected
  because ad-hoc harness edits inside core or agent risk unintended regressions
  and block ClusterSyncer fast-forward pulls on dirty worktrees.
- **Separate Standalone Git Repository for canary:** Superseded for baseline
  distribution so fresh metaxy clones include an immediately runnable formal
  proving-ground target out of the box.
