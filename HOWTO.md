# HOWTO

How to do various things. Directed towards humans rather than LLMs, but
presumably useful for both. Broken into per-project sections.

## GENERAL

### Sync World

% make sync-common
% make sync-prompts
% make install-env
% make -C todo services-restart
% make -C todo services-status
% make index

After those commands finish, complete three quick runtime checks:

- Reload the ChelaX Extension & Refresh Open Gemini Tabs: Click Reload
  ChelaX in the HUD (or reload on chrome://extensions) and press Cmd+R
  on open gemini[.]google[.]com tabs (clicking X rather than Cancel if
  Chrome displays the debugger banner) so MAIN-world picker and
  uploader globals re-inject the updated scripts.

- Restart Optional Interactive Project Servers: Only ChelaX Server
  (port 8766) and AudioX FFmpeg Bridge (port 8765) run under macOS
  launchd via mxy_services.py; if you have port-7705 MetaMedia
  (serve_api.py) or port-7701 HIP Portal running in a terminal tab,
  restart that process so it loads the newly landed Python modules.

- Clean Leftover Top-Level Shim Files on Leaf Projects: Discovery
  Probe #2 showed that while subpackage codemods
  rewired callers into subpackages, Mode B FILE/PATCH blocks do not
  unlink old filenames from disk. Sprint 2 below adds a safe
  file-removal / shim-pruning workflow, and Sprint 4 schedules an
  explicit cleanup action for retired top-level files.

## hcip

### Meetings (Audio Files)

- Check current 5-file readiness and pending audio chunks without writing to disk via
   % make -C hcip meetings-status
   % make -C hcip meetings-preflight

- Import any new Recorder .m4a files from ~/Downloads
   % make -C audio import-hcip

- transcribe raw chunks via
   % make -C hcip meetings-transcribe

- audit/resolve speaker names via
   % make -C hcip meetings-audit-speakers
   % make -C hcip meetings-sanitize-speakers

- export/run synthesis waves via
   % make -C hcip meetings-synthesize-waves
  or
   % make -C hcip meetings-analyze-all # to chain into NEXT_STEPS.md

### Gemini Chats (transcripts)

- Once your Google Takeout zip lands in ~/Downloads, unpack and merge it via
   % make -C qs takeout-import
   % make -C qs gemini-ingest

- audit against live ChatX mirrors via
   % make -C qs sync-audit

- export lossless transcripts via
   % make -C qs transcript

- project tagged HCIP strategy chats into 5-file folders via
   % make -C qs export-hcip-chats

### YouTube / Moonshots (transcripts)

- Check and pull missing channel transcripts via
   % make -C hcip yt-status
   % make -C hcip yt-sync

- audit spoken-corpus action gaps via
   % make -C hcip todo-gaps
   % make -C hcip next-steps
   % make -C hcip spec-release-v12

- To inspect your local Moonshots watermark and see which recent uploads are
  missing transcripts
   % python3 hcip/bin/fetch_yt_markdown.py --status moonshots
   - add --offline to check local counts without querying YouTube)

- To download all uploads newer than your local watermark—automatically skipping
  videos that already have a local transcript.md, run % python3
   % hcip/bin/fetch_yt_markdown.py --sync moonshots.

- If there are older gaps before the watermark, pass a window size such as
   % python3 hcip/bin/fetch_yt_markdown.py --sync moonshots --backfill --find 40; existing transcript.md files are still skipped unless --force is set.  

## alberta

## audiox

## common

## compactorx

## config

## diskcleaner

## fixme

## gemx

## audio (project meetings pipeline)
### Obtain Meeting Status summary
% python3 audio/bin/run_meetings_pipeline.py -p <project> --transcribe-only --plan-only
% python3 audio/bin/run_meetings_pipeline.py --project <project> --collections meetings --dry-run

## metafin

## metafix

## metamedia

### Add urls to a Group

% python3 media/bin/media.py videos add --from-file urls.txt -r sample -g video/pmv

### Process a social (instagram, tiktok, reddit, etc.) profile (aka username) into a Group 

% python3 media/bin/media.py social ingest u/<reddit_handle> -r sample -g reddit/<reddit_handle> --all
% python3 media/bin/media.py social ingest @<instagram_handle> -r sample -g reddit/<instagram_handle> --all

## qs

### List most recent chats

% python3 qs/bin/qs_takeout.py list -n 300

### Audit ALL chats

% python3 qs/bin/qs_takeout.py sync-audit

## rfq

## self

## todo

