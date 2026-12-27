[HIGH]

Continue generating **Part {{PART_NUMBER}} of {{STEP_ID}} ({{STEP_LABEL}})**
inside a single code block ({{ACTIVE_FENCE}}{{FENCE_LANG}}):

- **Exact Resumption Point:** Resume immediately on the next line after where
  your previous turn paused (...{{TAIL_CONTEXT}}) with zero repeated prefix and
  zero omitted content (do NOT restart from line 1, and do NOT invoke Python or
  code-execution tools).
- **Turn Capacity Window:** Utilize up to {{CAP_HINT}} without counting
  characters in hidden thoughts.
- **Completion vs. Further Overflow:** If another turn is needed, close your
  code block and end with [Canary: OVERFLOW_CONTINUE | {{STEP_CANARY}}]; once
  100% of {{STEP_ID}} is complete, close your code block and end with
  [Canary: INTACT | {{STEP_CANARY}}].
