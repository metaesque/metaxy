Apply the Track A / Track B Bug-Triage Gate (auto-triaged as Track A -
Localized Defect, escalating to Track B only when root cause spans multiple
layers or unobserved runtime state):

- **Track A (Direct Verified Fix):** Pinpoint the exact failing line and
  contract before the code fence, then {{SNIPPET:mode_b_capture_rules}}
- **Track B (Escalate If Non-Obvious):** State observed invariants, list
  competing hypotheses (H1, H2, ...), and emit 1 consolidated Mode B READ
  and/or PROBE block (1..24 READ slices and <= 24 pipe-free allowlisted cmd:
  diagnostics or ask: UI checks; never mixed with FILE or PATCH) before editing.
