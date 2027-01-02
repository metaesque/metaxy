[MED]

### METACLAW SPRINT TURN-1 RECON (FAST MECHANICAL LOCALIZATION ONLY)

Execute fast Turn-1 Recon in mechanical 4 Neon MED for the single sprint
objective below using the attached root AGENTS.md, active runtime profile,
Makefiles, target {project}/docs/AGENTS.md, and project
docs/{INTERFACE,INVENTORY}.md routers.

### RECON RULES

- **Concise Single-Objective Scope:** Expect a <= 500-char single-objective
  Recon prompt with max_discovery_turns=1 and target {project}/docs/AGENTS.md
  attached. Emit at most 4-6 terse target-lookup bullets BEFORE the fence, and
  do NOT draft an architectural design or batch split before reading live code.
- **Single Discovery Fence Only:** Emit ONE column-0 5-backtick text fence
  containing self-selected [READ] specs (1..12 #Symbol, #Lx-Ly, or small-file
  entries) and/or allowlisted pipe-free [PROBE] checks. Emit zero [SPRINT],
  [FILE:...], or [PATCH:...] blocks during Recon so Turn-2 Blueprint can run in
  standard 4 Neon HIGH.
- **Full-Path & Blast-Radius Checks:** Trace end-to-end seams across turns,
  hooks, and fallbacks; read {project}/docs/CHANGELOG.md or DECISIONS.md when
  touching subtle subsystems; grep tests/ for semantic blast radius on changed
  behaviors, flags, or constants; check shared path/spec single-source
  constants; and calibrate any stricter verifier against the live corpus first.
- **Text-Only Guard:** Emit plain text only; invoke zero Canvas or image tools.

### SPRINT OBJECTIVE & SCOPE

{{TASK_DESCRIPTION}}
