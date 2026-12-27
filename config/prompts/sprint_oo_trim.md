# Sprint Single-File OO-Trim and Stage-4 Host Verification Prompts

## One-File OO-Trim Turn

[{{GEAR}}]
### AUTOMATED 1-FILE OO-TRIM TURN - BATCH {{BATCH_ID}}: {{TARGET_REL}}

hodo soft-committed Batch {{BATCH_ID}}, and OoGranularityVerifier flagged OO
line or method-span debt on {{TARGET_REL}} ({{CURRENT_LINES}} / {{MAX_LINES}}L):

{{DEBT_SUMMARY}}

- **Scoped Write Authorization:** Hydrated in this turn is ONLY {{TARGET_REL}}.
  Modify {{TARGET_REL}} via surgical [PATCH:{{TARGET_REL}}] (or full FILE if <
  12 KB) and optionally extract at most ONE cohesive sibling collaborator class
  in {{SIBLING_SCOPE_NOTE}} plus its 1:1 TestClass mirror
  ({{TEST_MIRROR_NOTE}}) inside ONE column-0 5-backtick text fence.
- **Zero Behavior Regression:** Preserve 100% of public contracts, edge-case
  guards, and docstrings/JSDocs (never satisfy line caps by deleting guards or
  minifying multiple statements onto one line).

## Stage-4 Host Action Verification

### STAGE-4 FINAL GATE PASSED - VERIFY HOST MANUAL ACTIONS ({{SPRINT_ID}})

All scoped unit tests and static verifiers passed for Sprint {{SPRINT_ID}}
({{SPRINT_TITLE}}). Review and execute the queued operator host action(s) below
(or click Mark Host Actions Verified in GemX once confirmed):

{{MANUAL_ACTIONS_SECTION}}
