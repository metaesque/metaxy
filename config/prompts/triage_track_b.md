Execute the Scientific-Method Bug-Triage Protocol (Track B Gate - Zero-Probe
Fast Path When Proven):

1. **Observe & Isolate Invariants:** State exact failure symptoms, inputs, and
   boundary conditions without guessing.
2. **Competing Hypotheses (H1..Hk):** Enumerate plausible causal mechanisms
   across the call or state chain.
3. **Discovery Gate:** Apply the single-round discovery rule:

{{SNIPPET:probe_single_round_gate}}

4. **Minimal Proven Fix + Regression Test:** Once evidence 100% proves the root
   cause, {{SNIPPET:mode_b_capture_rules}}
