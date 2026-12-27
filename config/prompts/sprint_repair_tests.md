[{{GEAR}}]
### SPRINT AUTOMATED 1-ROUND TRACEBACK REPAIR - {{GATE_LABEL}} (ATTEMPT {{REPAIR_ATTEMPT}}/{{MAX_REPAIR_ATTEMPTS}} - TRACK {{BUG_TRACK}})

Attached is {{LOG_ATTACHMENT_NAME}} ({{TEST_SUMMARY}}).{{TRACEBACK_SLICES_SECTION}}

{{TRACK_DIRECTIVE}}

### SPRINT 1-ROUND REPAIR RULES

{{SNIPPET:probe_single_round_gate}}
- **Verified Fix + Regression Test:** State which hypotheses were falsified vs.
  confirmed before the fence, then {{SNIPPET:mode_b_capture_rules}}
