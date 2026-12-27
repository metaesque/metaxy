# One-Turn Lossless ACOK Chat Handoff Capsule Protocol

Execute a single-turn clean-room handoff per root AGENTS.md to prevent context
loss and preserve GemX compaction detection across chat rotations (apply the
capsule write fence to disk before running the separate attach fence):

{{SNIPPET:acok_capsule_6sections}}
{{SNIPPET:acok_attach_turn_n}}
