- **Trailing [QA_INDEX] & [CHAT_GEMS_INDEX] JSON Arrays:**
  - Emit [QA_INDEX] on its own line, a valid RFC 8259 JSON array of objects
    with keys "topic_id", "question", "self_contained_answer", "sources",
    "spec_targets", and "capture_status", followed by [/QA_INDEX].
  - On chat dossiers, also emit [CHAT_GEMS_INDEX] on its own line, a valid RFC
    8259 JSON array of objects with keys "gem_id", "title", "summary",
    "sources", "spec_targets", and "disposition", followed by
    [/CHAT_GEMS_INDEX].
