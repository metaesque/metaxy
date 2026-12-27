- **Same-Turn Compaction-Safe ATTACH Fence:** In the same turn as the capsule
  write fence, emit ONE separate standalone ATTACH JSON fence (target "new",
  gear "HIGH", ".txt" pack_name) packing the capsule, AGENTS.md, and
  config/prompts/profiles/gemini_web.md. Apply the capsule write fence to disk
  first, start ATTACH.prompt with "[HIGH]\n\n", and omit literal WMC-KV or
  WMC-KV-PAD tokens so a fresh Turn-1 pad mints.
