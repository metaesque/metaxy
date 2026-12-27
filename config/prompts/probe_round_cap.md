Probe Round Cap Reached ({{PROBE_ROUND}}/{{MAX_ROUNDS}} - Converge Now):

- **Zero Additional Probes:** Emit zero READ or PROBE blocks; if root cause is
  proven from the evidence gathered above, state which hypotheses were
  falsified vs. confirmed before the code fence, then
  {{SNIPPET:mode_b_capture_rules}}
- **Fail-Closed Mode A Stop:** If root cause remains unproven, stop in Mode A
  (zero speculative FILE or PATCH writes) and state the exact architectural
  decision, diagnostic instrumentation, or manual UI check needed next.
