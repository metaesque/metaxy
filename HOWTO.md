* HOWTO

How to do various things. Directed towards humans rather than LLMs, but
presumably useful for both. Broken into per-project sections.

** GENERAL

*** Sync World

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

** alberta

** audiox

** common

** compactorx

** config

** diskcleaner

** fixme

** gemx

** audio (project meetings pipeline)
*** Obtain Meeting Status summary
% python3 audio/bin/run_meetings_pipeline.py -p <project> --transcribe-only --plan-only
% python3 audio/bin/run_meetings_pipeline.py --project <project> --collections meetings --dry-run

** metafin

** metafix

** metamedia

*** Add urls to a Group

% python3 media/bin/media.py videos add --from-file urls.txt -r sample -g video/pmv

*** Process a social (instagram, tiktok, reddit, etc.) profile (aka username) into a Group 

% python3 media/bin/media.py social ingest u/<reddit_handle> -r sample -g reddit/<reddit_handle> --all
% python3 media/bin/media.py social ingest @<instagram_handle> -r sample -g reddit/<instagram_handle> --all

** qs

*** List most recent chats

% python3 qs/bin/qs_takeout.py list -n 300

*** Audit ALL chats

% python3 qs/bin/qs_takeout.py sync-audit

** rfq

** self

** todo

