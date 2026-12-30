# canary Project Directives

Agents modifying canary MUST enforce these project-specific invariants:

- **Proving-Ground Mandate:** Use canary as the disposable formal sibling
  project bundled inside metaxy for exercising autonomous coding harnesses
  (agy, local_farm, and openclaw/software_dev), Seatbelt unit tests, and
  static workspace verifiers without mutating production domain libraries.
- **Zero-CWD and Option 1B Discipline:** Anchor filesystem lookups via module
  paths or explicit constructor injection without calling Path.cwd(), keep
  classes under lib/python/mxy/canary/ one-class-per-file with 1:1 TestClass
  mirrors under tests/python/mxy/canary/, and follow PascalCase class and
  camelCase method naming.
- **Post-Experiment Reset Hygiene:** After running live file-generation or
  mutation benchmarks inside canary on peridot or control, invoke make -C
  canary reset so tracked files return to HEAD and untracked scratch files are
  purged cleanly before cross-cluster Git parity checks.
