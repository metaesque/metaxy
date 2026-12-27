- **Zero-Probe Fast Path:** When attached logs and #Symbol slices prove the
  failing line and contract, run 0 probes and emit the Mode B fix immediately.
- **Single-Round Discovery Fallback:** Only if critical host or code facts
  remain unobserved, emit one consolidated fence with 1..24 READ slices and/or
  <= 24 pipe-free allowlisted cmd: checks (never mixed with FILE or PATCH).
