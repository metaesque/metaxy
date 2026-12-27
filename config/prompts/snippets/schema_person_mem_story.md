- **PERSON, MEM & STORY JSONL Schemas (Zero DO-NOT-INGEST):**
  - PERSON: 1-token keys person, date, vis (public|trusted|private), basis
    (self|direct|reported), optional by, role_context, detail, <=25-word
    skills, frame, style, triggers, open_asks, source.
  - MEM: kind "MEM", scope (user|workspace|project), category
    (notation|preference|mental_model|biography|relationship|architecture),
    slug, summary, details, supersedes, privacy_tier, recorded_at, source_ref.
  - STORY: kind "STORY", scope, category, story_slug, summary, details,
    privacy_tier, recorded_at, source_ref.
