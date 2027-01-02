# Gemini Web Sub-5-Second Fast Errors, Tool-Router Misfires, & Session Poisoning

Scope: Empirical failure taxonomy and mitigations for rapid (typically 1-5s)
generation aborts observed on gemini[.]google[.]com when driven by ChelaX /
GemX and the port-8766 companion bridge.

## 1. Observed Fast-Error Signatures

Unlike mid-stream network drops or 65.5k output-ceiling truncations after
tens of seconds, fast errors terminate within 1-5 seconds of composer submit
and surface a generic web UI error toast before emitting visible Mode B fences.
Across automated sprint waves and interactive chats, three distinct clusters
account for the majority of fast-return aborts:

- **Cluster A - Turn-1 Attachment-Binding Race:** Occurs predominantly on Turn
  1 of newly opened chats carrying multi-KB .txt discovery or MVIP packs when
  submit fires immediately after DOM file-chip insertion.
- **Cluster B - False Nano Banana & Canvas Tool-Router Triggers:** Occurs on
  prompts discussing image tools, contact sheets, montages, icons, UI layouts,
  or visual canvas components even when the task only requests Python/JS code
  or Recon [READ] / [PROBE] fences.
- **Cluster C - Post-Error Recovery Asymmetry (Carbon vs. Neon):** Following a
  fast error, 4 Carbon HIGH usually succeeds on an immediate try-2 resubmit in
  the same chat, whereas 4 Neon (MED or HIGH) frequently fails repeatedly on
  subsequent retries in that thread until rotated to a fresh chat or switched
  via an explicit model-family override.

## 2. Turn-1 Attachment-Binding Race Errors

### Observed Facts

- **Symptom Timing:** When GemX attaches a pack file on Turn 1 and triggers
  send as soon as the composer chip renders, the web UI intermittently returns
  an immediate error toast within ~1-3 seconds.
- **Try-2 Clearance:** Waiting briefly and resubmitting the prompt after the
  attachment chip has settled (or staging after a lightweight warmup / settled
  upload state) generally succeeds without modifying prompt text.

### Competing Backend Hypotheses (Unverified)

- **H1 - Asynchronous Upload Handle Resolution (Unverified):** The browser UI
  enables the submit button once local upload progress completes, while
  backend blob indexing or virus/safety scanning on the attachment handle lags
  by several hundred milliseconds; early submit references an unbound file ID.
- **H2 - New-Thread Session Initialization Race (Unverified):** Cold Turn-1
  requests allocate conversation state and attachment ACLs concurrently,
  creating a race absent on Turn 2+ where thread metadata already exists.

## 3. Nano Banana & Canvas False Tool-Router Triggers

### Observed Facts

- **Lexical Sensitivity:** Prompts containing dense visual or workspace nouns
  (such as image crops, thumbnails, gallery grids, posters, diagrams, or
  interactive canvas apps) exhibit elevated fast-error rates or attempt to
  open Gemini Canvas / image cards instead of streaming fenced text in chat.
- **Disabled-Tool / Pre-LLM Abort:** In accounts, enterprise profiles, or
  picker modes where Nano Banana image generation or Canvas sidecars fail
  preconditions or conflict with attached code packs, the turn aborts in < 5s
  rather than falling back to plain text.

### Competing Backend Hypotheses (Unverified)

- **H1 - Lightweight Pre-LLM Intent Classifier (Unverified):** An upstream
  router scores prompt tokens before main decoding and dispatches apparent
  image or interactive-app requests to Nano Banana or Canvas tool pipelines,
  which reject text-pack or unsupported-mode requests immediately.
- **H2 - Early Forced Tool-Call Decoding Failure (Unverified):** System tool
  declarations bias early tokens toward an internal image_generation or canvas
  call; when tool schema validation or policy gates reject the call, the web
  stream aborts with a generic UI error banner.

## 4. 4 Carbon HIGH Try-2 Recovery vs. 4 Neon Session Poisoning

### Observed Facts

- **Carbon Try-2 Resilience:** On 4 Carbon (MEDIUM or HIGH), a Turn-1 race or
  transient fast error generally recovers cleanly on try 2 inside the same
  conversation once attachment binding settles.
- **Neon Sticky Failure Loop:** On 4 Neon, once a turn records a fast error in
  a thread, try 2 and try 3 in that same chat disproportionately repeat the
  < 5s error even after multi-second backoff, burning retry attempts until the
  runner escalates model family or opens a clean chat.

### Competing Backend Hypotheses (Unverified)

- **H1 - Poisoned Draft / Failed-Turn History Node (Unverified):** The failed
  turn leaves an incomplete assistant draft or error marker in server-side
  thread state that 4 Neon's stricter turn-alternation or tool-state parser
  rejects on replay, whereas 4 Carbon sanitizes or ignores failed turn stubs.
- **H2 - Sticky Per-Thread Backend Replica Affinity (Unverified):** Session
  routing pins a conversation ID to a degraded or quota-throttled Neon worker
  shard, so same-chat Neon retries hit the same failing backend path while a
  family switch to Carbon routes to a separate serving pool.

## 5. Operational & Engineering Mitigations

1. **Attachment Settle & Paced Turn-1 Submit:** In ChelaX / GemX attachment
   staging, wait for upload completion indicators and enforce a post-chip
   settle delay before firing Turn-1 composer submit rather than clicking send
   on initial DOM mutation.
2. **Explicit Text-Only No-Canvas / No-Image Guards:** Include a concise
   plain-text guard in runtime profiles (config/prompts/profiles/gemini_web.md)
   and mechanical Turn-1 templates (config/prompts/sprint_recon.md) stating
   that output stays in plain chat text and invokes zero Canvas or image tools.
3. **Neutral Data-Flow Phrasing in Media / UI Prompts:** Frame media and UI
   sprint prompts around concrete Python/JS class names, CLI flags, FFmpeg
   filtergraphs, and JSON schemas rather than open-ended requests to 'create
   images', 'draw layouts', or 'build a canvas'.
4. **Asymmetric Retry & Thread Rotation Policy:** Allow one paced in-place
   retry on 4 Carbon after a Turn-1 fast error, but treat repeated 4 Neon fast
   errors as potential session poisoning: escalate tier/family (such as
   temporary `/carbon high` or `/carbon med`) or rotate to a fresh chat tab
   instead of looping same-thread Neon retries.
