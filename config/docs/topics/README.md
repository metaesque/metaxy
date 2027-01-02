# MetaClaw Engineering & Platform Topic Dossiers

Focused Tier-2 technical dossiers under config/docs/topics/ capture empirical
platform behavior, failure modes, and mitigations that are too detailed for
always-on root AGENTS.md but essential when debugging transport bridges,
quotas, or model routing.

## 1. Authoring & Epistemic Hygiene Rules

- **Observed Facts vs. Hypotheses:** When documenting opaque external systems
  (such as gemini[.]google[.]com web endpoints, silent tool routers, or
  undocumented quota throttles), separate verbatim client/bridge observations
  from competing server-side explanations (H1..Hk) and label unproven internal
  mechanisms as Unverified.
- **Typography & Sanitizer Safety:** Wrap prose and lists at <= 80 columns
  with one blank line around ATX headings and before lists. Omit inline
  backticks on single tokens, avoid em-dashes and raw angle-bracket HTML tags,
  and defang external domains with bracketed dots.
- **Actionable Mitigations:** Link every cataloged failure mode to concrete
  prompt guards, ChelaX / GemX pacing rules, or deterministic Python verifiers.

## 2. Active Topic Catalog

- **config/docs/topics/gemini_web_fast_errors.md:** Empirical taxonomy of
  sub-5-second Gemini Web fast-error aborts covering Turn-1 attachment-binding
  races, Nano Banana and Canvas false tool-router triggers, 4 Carbon HIGH
  try-2 recovery versus 4 Neon session poisoning, and operational mitigations.
