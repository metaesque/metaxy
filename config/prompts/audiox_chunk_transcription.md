# AudioX Diarized Chunk Transcription and Continuation Templates

## Wave Brief

# AudioX Chunk Transcription Wave Brief: {{ITEM_NAME}}

- **Output Format:** Emit one Mode B FILE block per turn containing pure
  diarized Markdown lines formatted as [MM:SS] Speaker Name: verbatim speech
  with zero inline backticks, zero em-dashes, and zero commentary.
- **Timestamp Law:** Use cumulative master [MM:SS] timestamps anchored to 00:00
  of original.m4a across all chunks (for example [30:15] at 15 seconds into a
  chunk starting at 30:00).
- **Speaker Continuity Law:** Keep exact full speaker names consistent across
  chunks 1..N; for chunks 2..N reuse the established speaker roster and
  continue seamlessly after the trailing 4 lines of chunk k-1.
{{EXTRA_WAVE_SECTIONS}}

## Chunk Batch Prompt

{{GEAR_PREFIX}}Transcribe attached audio chunk {{PART_LABEL}} verbatim into
[FILE:{{TARGET_MD_REL}}] ... [/FILE:{{TARGET_MD_REL}}] inside one column-0
5-backtick text fence (0 inline backticks, 0 commentary). Use cumulative master
[MM:SS] timestamps across {{CHECKPOINTS_LINE}} formatted as [MM:SS] Speaker
Name: verbatim speech.{{RESTAURANT_CLAUSE}}{{SPEAKER_CONTEXT_CLAUSE}}{{PREV_CARRY_CLAUSE}}

## Mid-Chunk Continuation

{{GEAR_PREFIX}}Continue transcribing attached audio chunk {{PART_LABEL}} from
cumulative timestamp {{LAST_SEEN_MMSS}} through {{END_MMSS}} ({{REMAINING_SECS}}s
remaining) into [FILE:{{TARGET_MD_REL}}] ... [/FILE:{{TARGET_MD_REL}}] inside
one column-0 5-backtick text fence (0 repeated prefix, 0 inline backticks, 0
commentary).{{RESTAURANT_CLAUSE}} Resume immediately after:
{{LAST_FOUR_LINES}}
