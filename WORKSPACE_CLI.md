# MetaClaw Workspace CLI & Make Reference (WORKSPACE_CLI.md)

Consolidated Zero-CWD CLI and Make target router. See PROJECT/docs/CLI.md for full option text.

## 1. Installed CLI Wrappers (env/bin/metaxy & bin/)

- **mxy:** subcommands: bridge=tasks/bin/chatx_bridge.py, bump-version=tasks/bin/bump_version.py, bundle=tasks/bin/bundle_project.py, codemod=core/bin/codemod_style.py, env=core/bin/install_workspace_env.py, exec=tasks/bin/chatx_exec.py, fill-pdf=core/bin/fill_pdf.py, git=tasks/bin/mxy_git.py, health=tasks/bin/mxy_health.py, ingest=tasks/bin/sync_todos.py, mail-creds=core/bin/init_mail_credentials.py, prompt=tasks/bin/chatx_prompt.py, release=tasks/bin/mxy_release.py, repos=core/bin/mxy_repos.py, scan=tasks/bin/scan_workspace.py, services=tasks/bin/mxy_services.py, sprint=tasks/bin/chatx_sprint.py, status=tasks/bin/mxy_services.py (prepends: diagnose), sync-prompts=core/bin/sync_prompts.py, sync-vendor=core/bin/sync_vendor.py, tabs=tasks/bin/chatx_tabs.py, test=tasks/bin/run_tests.py, tests=tasks/bin/run_tests.py, tokens=core/bin/count_tokens.py, work=tasks/bin/mxy_work.py
- **mtasks:** default: tasks/bin/sync_todos.py | subcommands: bridge=tasks/bin/chatx_bridge.py, bump-version=tasks/bin/bump_version.py, bundle=tasks/bin/bundle_project.py, chrome=tasks/bin/launch_chrome.py, exec=tasks/bin/chatx_exec.py, git=tasks/bin/mxy_git.py, health=tasks/bin/mxy_health.py, ingest=tasks/bin/sync_todos.py, net-doctor=tasks/bin/net_doctor.py, prompt=tasks/bin/chatx_prompt.py, release=tasks/bin/mxy_release.py, scan=tasks/bin/scan_workspace.py, services=tasks/bin/mxy_services.py, sprint=tasks/bin/chatx_sprint.py, status=tasks/bin/mxy_services.py (prepends: diagnose), tabs=tasks/bin/chatx_tabs.py, test=tasks/bin/run_tests.py, tests=tasks/bin/run_tests.py, work=tasks/bin/mxy_work.py
- **mchatx:** subcommands: bridge=tasks/bin/chatx_bridge.py, bundle=tasks/bin/bundle_project.py, check=chatx/bin/check_chatx.js, ctl=chatx/bin/chatx_ctl.py, dom-audit=chatx/bin/dom_audit.js, exec=tasks/bin/chatx_exec.py, ingest=tasks/bin/sync_todos.py, prompt=tasks/bin/chatx_prompt.py, scan=tasks/bin/scan_workspace.py, serve=chatx/bin/chatx_server.py, server=chatx/bin/chatx_server.py, services=tasks/bin/mxy_services.py, sprint=tasks/bin/chatx_sprint.py, status=tasks/bin/mxy_services.py (prepends: diagnose), tabs=tasks/bin/chatx_tabs.py, test=tasks/bin/run_tests.py
- **chatx:** subcommands: bridge=tasks/bin/chatx_bridge.py, bundle=tasks/bin/bundle_project.py, check=chatx/bin/check_chatx.js, ctl=chatx/bin/chatx_ctl.py, dom-audit=chatx/bin/dom_audit.js, exec=tasks/bin/chatx_exec.py, ingest=tasks/bin/sync_todos.py, prompt=tasks/bin/chatx_prompt.py, scan=tasks/bin/scan_workspace.py, serve=chatx/bin/chatx_server.py, server=chatx/bin/chatx_server.py, services=tasks/bin/mxy_services.py, sprint=tasks/bin/chatx_sprint.py, status=tasks/bin/mxy_services.py (prepends: diagnose), tabs=tasks/bin/chatx_tabs.py, test=tasks/bin/run_tests.py
- **maudio:** subcommands: bundle=audio/bin/bundle_analysis.py, clean=audio/bin/clean_interview_audio.py, corpus=audio/bin/export_corpus_queue.py, html=audio/bin/render_conversation_html.py, import=audio/bin/import_recordings.py, live=audio/bin/audio_live.py, meetings=audio/bin/run_meetings_pipeline.py, migrate=audio/bin/migrate_audio_layout.py, pipeline=audio/bin/run_meetings_pipeline.py, prep=audio/bin/prep_interview_audio.py, reversion=audio/bin/reversion_audio.py, serve=audio/bin/prep_interview_audio.py, speakers=audio/bin/resolve_speakers.py, summaries=audio/bin/bundle_summaries.py
- **mmail:** default: mail/bin/dispatch_rfqs.py | subcommands: auto=mail/bin/run_rfq_auto.py, dispatch=mail/bin/dispatch_rfqs.py, hub=mail/bin/mail_hub.py
- **mqs:** default: qs/bin/qs.py | subcommands: chrome=qs/bin/qs_chrome.py, food=qs/bin/qs_food.py, hostmon=qs/bin/qs_hostmon.py, journal=qs/bin/qs_journal.py, takeout=qs/bin/qs_takeout.py, vlc=qs/bin/qs_vlc.py, web=qs/bin/qs_web.py
- **mfinance:** default: finance/bin/finance_cli.py | subcommands: serve=finance/bin/serve_finance.py
- **mfin:** default: finance/bin/finance_cli.py | subcommands: serve=finance/bin/serve_finance.py
- **mmedia:** default: media/bin/media.py | subcommands: capture-fixture=media/bin/capture_site_fixture.py, daemon=media/bin/run_daemon.py, deploy-cloudrun=media/bin/deploy_cloudrun.py, ingest-social=media/bin/ingest_social.py, serve-api=media/bin/serve_api.py, web-shell=media/bin/generate_web_shell.py
- **mm:** default: media/bin/media.py | subcommands: capture-fixture=media/bin/capture_site_fixture.py, daemon=media/bin/run_daemon.py, deploy-cloudrun=media/bin/deploy_cloudrun.py, ingest-social=media/bin/ingest_social.py, serve-api=media/bin/serve_api.py, web-shell=media/bin/generate_web_shell.py
- **mlearn:** default: learn/bin/learn_server.py | subcommands: check=learn/bin/check_learn.js
- **mnode:** default: node/bin/node_cli.py | subcommands: usbc=node/bin/node_usbc.py
- **mfood:** default: food/bin/food.py
- **mtrawler:** default: trawler/bin/trawler_cli.py
- **trawler:** default: trawler/bin/trawler_cli.py
- **magent:** default: agent/bin/magent.py | subcommands: env=agent/bin/env_instantiate.py, orchestrate=agent/bin/orchestrate.py, pull=agent/bin/pull_sync.py, setup=agent/bin/cluster_setup.py, status=agent/bin/cluster_status.py, symlinks=agent/bin/orchestrate.py, todo=agent/bin/todo.py
- **hcip:** subcommands: atmb=hcip/bin/scrape_atmb.py, blueprint=hcip/bin/render_site_blueprint.py, bom=hcip/bin/compile_bom.py, corpus=hcip/bin/compile_corpus_indexes.py, cpa=hcip/bin/compile_cpa_workbook.py, deck=hcip/bin/build_deck.py, dot=hcip/bin/render_dot.py, era=hcip/bin/build_era_eoi.py, family=hcip/bin/build_family_guide.py, gantt=hcip/bin/render_gantt.py, migrate=hcip/bin/migrate_hcip_data.py, portal=hcip/bin/publish_hip_portal.py, site=hcip/bin/build_site.py, spec=hcip/bin/build_spec.py, split-md=hcip/bin/split_md_for_gemini.py, test=hcip/bin/run_hcip_tests.py, tests=hcip/bin/run_hcip_tests.py, web=hcip/bin/build_website.py, website=hcip/bin/build_website.py, yt=hcip/bin/fetch_yt_markdown.py
- **mhays:** default: hays/bin/publish_portal.py | subcommands: check-deck=hays/bin/check_meeting_deck.py, deck=hays/bin/check_meeting_deck.py
- **hays:** default: hays/bin/publish_portal.py | subcommands: check-deck=hays/bin/check_meeting_deck.py, deck=hays/bin/check_meeting_deck.py

## 2. Workspace Root & Shared Make Targets

- **make help**
- **make list-projects**
- **make install-env**
- **make check-env**
- **make sync-core**
- **make check-core**
- **make sync-prompts**
- **make check-prompts**
- **make test**
- **make build**
- **make index**
- **make bundle**
- **make bundle-dl**
- **make bundle-tests**
- **make pack**
- **make clean**
- **make verify**
- **make git-status**
- **make cockpit**
- **make chatx-serve**
- **make chatx-bridge**
- **make ingest**
- **make ingest-clip**
- **make ingest-draft**
- **make scan**
- **make scan-copy**
- **make yt-status**
- **make yt-sync**
- **make mail-status**
- **make mail-sync**
- **make mail-draft**
- **make audio-serve**
- **make audio-clean**
- **Per-Project Shared (.Makefile.inherit):** make -C PROJECT {help, test, index, bundle, bundle-dl, bundle-tests, scan, build, version-check, release-preflight, clean-temp, clean}

## Project: agent (agent/docs/CLI.md)

- **Project Make Targets:** no_default, test, mc-update, customize, install-docker, setup, setup-local, wizard-cluster, symlinks, sync-cluster, pushcfg-%*, pull, pullcfg, bootstrap, network, clean-network, __undock, __undock_halt, apply, status, status-local, models, sudo-nopasswd, gui, tui, logurl, logs, wizard, wizard-batch, docs, wizard-run, clean-state, clean-state-halt, factory-reset, halt, factory-reset-soft, factory-reset-hard, cluster-apply, cluster-models, cluster-sudo-nopasswd, cluster-halt, cluster-down, verify-shutdown, verify-halt, cluster-verify-shutdown, cluster-verify-halt, manifest, zip, wksplist, spend-%*, jspend-%*, todo, meta-push, meta-cmp, meta-pull, meta-down, FORCE, tst

### agent/bin/audit_conduits.py

- **Summary:** Zero-CWD 3-segment cable, switch, router, WAN, USB hub, and SSD auditor.
- **Invoke:** python3 agent/bin/audit_conduits.py
- **Flags:** --sample-mb, --wan-mbps, --details, --no-progress, --skip-disk, --skip-net, --skip-wan, --local-only, --json, --json-local

### agent/bin/bootstrap_farm_env.py

- **Summary:** Zero-CWD transactional farm uv, ~/.bashrc, and venv bootstrap CLI.
- **Invoke:** python3 agent/bin/bootstrap_farm_env.py
- **Flags:** --dry-run, --apply, --profile, --nodes, --metaxy-root, -v, --verbose

### agent/bin/browser.py

- **Invoke:** python3 agent/bin/browser.py

### agent/bin/cluster_exec.py

- **Summary:** Zero-CWD CLI to execute a Make target across all configured cluster nodes.
- **Invoke:** python3 agent/bin/cluster_exec.py
- **Flags:** target, --profile

### agent/bin/cluster_setup.py

- **Invoke:** python3 agent/bin/cluster_setup.py

### agent/bin/cluster_status.py

- **Summary:** Zero-CWD cluster Git SHA parity and optional service status CLI.
- **Invoke:** python3 agent/bin/cluster_status.py
- **Flags:** --profile, --fetch, --services, -v, --verbose

### agent/bin/compile_md.py

- **Summary:** Zero-CWD CLI compiling service taxonomy Markdown catalogs and HTML guides.
- **Invoke:** python3 agent/bin/compile_md.py
- **Flags:** -i, --input, -o, --output, --html, -s, --setup

### agent/bin/create_modelfile.py

- **Summary:** Zero-CWD CLI to build and register custom Ollama Modelfile wrappers.
- **Invoke:** python3 agent/bin/create_modelfile.py
- **Flags:** -b, --base-model, -n, --new-model, -s, --system, -t, --temperature, -c, --num-ctx, --stop, --template, --agent-root

### agent/bin/customize.py

- **Summary:** Zero-CWD interactive CLI to customize routing strategy and host paths.
- **Invoke:** python3 agent/bin/customize.py
- **Flags:** --profile

### agent/bin/env_instantiate.py

- **Summary:** Zero-CWD CLI to render .env files and migrate .env.json secrets.
- **Invoke:** python3 agent/bin/env_instantiate.py
- **Flags:** --dir, --set KEY=VAL, --set-stdin, --all, --teardown, --migrate-secrets, --delete-legacy, --keep-legacy, -v, --verbose

### agent/bin/fetch_arena.py

- **Summary:** Zero-CWD headless Playwright scraper for LMArena leaderboard Gradio state.
- **Invoke:** python3 agent/bin/fetch_arena.py
- **Flags:** --url URL

### agent/bin/fetch_hardware_state.py

- **Summary:** Zero-CWD CLI to pull per-node hardware JSON files back into METACLAW_CONFIG.
- **Invoke:** python3 agent/bin/fetch_hardware_state.py
- **Flags:** --profile, --dry-run

### agent/bin/gateway-logs.py

- **Summary:** Zero-CWD OpenClaw Gateway container JSONL log formatter.
- **Invoke:** python3 agent/bin/gateway-logs.py
- **Flags:** -n, --lines LINES, --container CONTAINER, --date DATE

### agent/bin/highlight.py

- **Summary:** Zero-CWD ANSI terminal substring highlighter for plain-text log files.
- **Invoke:** python3 agent/bin/highlight.py
- **Flags:** LOGFILE, TOKEN

### agent/bin/litellm_test.py

- **Summary:** Zero-CWD LiteLLM proxy routing tester backed by isolated SecretStore.
- **Invoke:** python3 agent/bin/litellm_test.py
- **Flags:** -t, --type, -w, --timeout, --host, --tool-test

### agent/bin/magent.py

- **Summary:** Zero-CWD Meta(Agent) CLI entrypoint for cluster sync, setup, and diagnostics.
- **Invoke:** python3 agent/bin/magent.py

### agent/bin/node_setup.py

- **Summary:** Zero-CWD local node hardware profile matcher and ClawDisk mesh launcher.
- **Invoke:** python3 agent/bin/node_setup.py

### agent/bin/openclaw_releases.py

- **Summary:** Zero-CWD OpenClaw GitHub releases analyzer writing into state/agent.
- **Invoke:** python3 agent/bin/openclaw_releases.py
- **Flags:** -t, --term, -u, --until, --include-betas, -b, --breaking, -o, --output, --agent-root

### agent/bin/openclaw_test.py

- **Summary:** Zero-CWD OpenClaw Gateway routing tester backed by HostPaths and SecretStore.
- **Invoke:** python3 agent/bin/openclaw_test.py
- **Flags:** -t, --type, -p, --prompt, -a, --agent, --host, --timeout

### agent/bin/orchestrate.py

- **Summary:** Zero-CWD CLI entrypoint for Meta(Agent) node service orchestration.
- **Invoke:** python3 agent/bin/orchestrate.py
- **Flags:** --profile

### agent/bin/parse_prompts_gem.py

- **Summary:** Zero-CWD viewer for OpenClaw Gateway per-agent JSONL session transcripts.
- **Invoke:** python3 agent/bin/parse_prompts_gem.py
- **Flags:** agent_name, --agent-root, --state-dir

### agent/bin/postgres_analysis.py

- **Summary:** Zero-CWD LiteLLM PostgreSQL spend-log query and summary CLI.
- **Invoke:** python3 agent/bin/postgres_analysis.py
- **Flags:** --spend, --hours, -j, --json

### agent/bin/profile_ssd_clusters.py

- **Summary:** Zero-CWD directory size aggregator for multi-SSD find -ls inventory dumps.
- **Invoke:** python3 agent/bin/profile_ssd_clusters.py
- **Flags:** CLUSTER_FILE, threshold

### agent/bin/pull_sync.py

- **Summary:** Zero-CWD cluster Git fast-forward, config rsync, and SHA parity CLI.
- **Invoke:** python3 agent/bin/pull_sync.py
- **Flags:** --profile, --hard, --dry-run, --skip-config, --local-url, --sparse-dirs, --skip-local, -v, --verbose

### agent/bin/sync_cluster.py

- **Summary:** Zero-CWD CLI synchronizing state/agent/profile.json across cluster nodes.
- **Invoke:** python3 agent/bin/sync_cluster.py
- **Flags:** --profile, --dry-run

### agent/bin/sysprofile.py

- **Invoke:** python3 agent/bin/sysprofile.py
- **Flags:** -t, --tier, -p, --planes, -w, --wan, -hl, --headless, -o, --order

### agent/bin/todo.py

- **Summary:** Zero-CWD roadmap viewer and service taxonomy metadata validator.
- **Invoke:** python3 agent/bin/todo.py

### agent/bin/verify_shutdown.py

- **Summary:** Zero-CWD verifier confirming managed containers and runners have stopped.
- **Invoke:** python3 agent/bin/verify_shutdown.py
- **Flags:** mode

### agent/bin/wizard_cluster.py

- **Summary:** Zero-CWD distributed cluster wizard-batch deployment runner.
- **Invoke:** python3 agent/bin/wizard_cluster.py
- **Flags:** --profile

## Project: audio (audio/docs/CLI.md)

- **Project Make Targets:** import, import-%*, prep, transcribe, synthesize, meetings-status, meetings-transcribe, meetings-analyze-all, meetings-preflight, meetings-audit-speakers, meetings-sanitize-speakers, meetings-export-triage, meetings-apply-triage, meetings-repair-timestamps, meetings-transcribe-waves, meetings-synthesize-waves, meetings-html, serve, live-serve, live-status, chunk, chunk-%*, html, html-%*, html-all, assemble-conversations, corpus-queue, meetings-bundle, rollup-analysis, rollup-summaries, clean-chunks, clean-chunks-dry, clean-top-shims-dry, clean-top-shims, migrate-dry, migrate

### audio/bin/audio_live.py

- **Summary:** Zero-CWD CLI for Metaudio Live Opus ingest, triggers, and co-pilot.
- **Invoke:** python3 audio/bin/audio_live.py
- **Flags:** --project, --projects-root, --audio-root, --host, --port, --serve, --status, --start SLUG, --title, --speakers, --session-id, --stop

### audio/bin/bundle_analysis.py

- **Summary:** Zero-CWD CLI bundling summary.md and/or context.md rollups with sentinels.
- **Invoke:** python3 audio/bin/bundle_analysis.py
- **Flags:** items, -s, --summary, -c, --context, --require-context, --project, --audiox-root, --collections, --start, --end, -n, --limit, --reverse, -o, --output

### audio/bin/bundle_meeting_metas.py

- **Summary:** Version-aware Zero-CWD CLI bundler for audiox meeting and channel items.
- **Invoke:** python3 audio/bin/bundle_meeting_metas.py
- **Flags:** paths, --project, --collection, --max-version, -o, --output

### audio/bin/bundle_summaries.py

- **Summary:** Zero-CWD CLI wrapper around bundle_analysis defaulting to --summary.
- **Invoke:** python3 audio/bin/bundle_summaries.py

### audio/bin/clean_interview_audio.py

- **Summary:** Zero-CWD CLI for audiox chunk cleanup, timestamp repair, and retirement.
- **Invoke:** python3 audio/bin/clean_interview_audio.py
- **Flags:** paths, --projects-root PATH, --project, --repair-timestamps, --retire-ext, --retire-shims, -n, --dry-run, -q, --quiet

### audio/bin/export_corpus_queue.py

- **Summary:** Zero-CWD CLI preparing chunks, exporting waves, and compiling HTML.
- **Invoke:** python3 audio/bin/export_corpus_queue.py
- **Flags:** --projects-root PATH, -p, --project SLUG, --target-version VER, --collections, --status, --prep, --transcribe, --gear, --synthesize, --html, --archive-pre-v29, --assemble

### audio/bin/import_recordings.py

- **Summary:** Zero-CWD CLI to stage Recorder downloads and scaffold speaker context.md.
- **Invoke:** python3 audio/bin/import_recordings.py
- **Flags:** --projects-root PATH, -s, --source PATH, -p, --project SLUG, -c, --collection SLUG, -t, --target SLUG, --dry-run, --json

### audio/bin/migrate_audio_layout.py

- **Summary:** Zero-CWD CLI migrating data/audio and data/youtube into data/audiox.
- **Invoke:** python3 audio/bin/migrate_audio_layout.py
- **Flags:** --project, --version, --apply, --dry-run, --keep-legacy-youtube

### audio/bin/prep_interview_audio.py

- **Summary:** Zero-CWD CLI for multi-profile FFmpeg chunking and HTTP companion bridge.
- **Invoke:** python3 audio/bin/prep_interview_audio.py
- **Flags:** input_file, --project, --profile, --switch-profile MM:SS:PROFILE, --chunk-mins, --overlap-secs, --serve, --audio-root, --port

### audio/bin/render_conversation_html.py

- **Summary:** Zero-CWD CLI compiling audiox conversation.md files into conversation.html.
- **Invoke:** python3 audio/bin/render_conversation_html.py
- **Flags:** targets, -o, --output, --project, --all, --collapse-transcript, --open

### audio/bin/resolve_speakers.py

- **Summary:** Zero-CWD CLI auditing, triaging, and resolving unknown speakers.
- **Invoke:** python3 audio/bin/resolve_speakers.py
- **Flags:** --projects-root PATH, -p, --project SLUG, --collections, --audit, --export-triage, --apply-triage, --map-file PATH, --auto-context, --no-samples, --map OLD=NEW, --dry-run, --json

### audio/bin/reversion_audio.py

- **Summary:** Zero-CWD CLI renaming *_vFROM.* to *_vTO.* or purging summary_v*.md.
- **Invoke:** python3 audio/bin/reversion_audio.py
- **Flags:** --project, --from-version, --to-version, --purge-versioned-summaries, --apply, --dry-run, --overwrite

### audio/bin/run_meetings_pipeline.py

- **Summary:** Zero-CWD CLI orchestrating chained multi-wave HCIP meeting sprints.
- **Invoke:** python3 audio/bin/run_meetings_pipeline.py
- **Flags:** --projects-root PATH, -p, --project SLUG, --collections, --target-version VER, --tier, --model MODEL, --gear, --status, --transcribe-only, --transcribe, --dry-run, --plan-only, --stage-only

## Project: canary (canary/docs/CLI.md)

- **Project Make Targets:** probe, reset, eval-list, eval-micro, eval-batch, eval-%*

### canary/bin/canary_cli.py

- **Summary:** Zero-CWD CLI entrypoint for the canary proving-ground project.
- **Invoke:** python3 canary/bin/canary_cli.py
- **Flags:** --project-root, --label, --check, --json

## Project: chatx (chatx/docs/CLI.md)

- **Project Make Targets:** check-gemx, sync-common, serve, dom-audit, ctl-status, ctl-doctor, status

### chatx/bin/chatx_ctl.py

- **Summary:** Zero-CWD cross-OS lifecycle CLI for ChelaX Server.
- **Invoke:** python3 chatx/bin/chatx_ctl.py
- **Subcommands:** setup, start, stop, status, doctor, install-service, uninstall-service
- **Flags:** --projects-root, --host, --port, --json, --no-activate, --no-deactivate

### chatx/bin/chatx_server.py

- **Summary:** Zero-CWD canonical CLI entrypoint for ChelaX Server on 127.0.0.1:8766.
- **Invoke:** python3 chatx/bin/chatx_server.py
- **Flags:** --projects-root, --project, --host, --port, --downloads-dir, -v, --verbose, --serve, --self-check, --diagnose, --no-checks, --json, --watch-code

### chatx/bin/check_chatx.js

- **Summary:** Zero-CWD static verifier for the MetaClaw gemx Chrome MV3 extension.
- **Invoke:** node chatx/bin/check_chatx.js
- **Flags:** --check-jsdoc, --check, --no-warnings, --experimental-vm-modules, --input-type, --files

### chatx/bin/dom_audit.js

- **Summary:** Zero-CWD DomCanary structural golden audit CLI for make -C gemx dom-audit.
- **Invoke:** node chatx/bin/dom_audit.js
- **Flags:** --json, --all-surfaces, --goldens, --html

## Project: core (core/docs/CLI.md)

- **Project Make Targets:** sync-vendor, check-vendor, check-vendor-strict

### core/bin/codemod_style.py

- **Summary:** Zero-CWD AST codemod for wmc module-only imports and Option 1B renames.
- **Invoke:** python3 core/bin/codemod_style.py
- **Flags:** targets, --projects-root, --dry-run, --apply, --rename-map, --no-rewrite-imports

### core/bin/count_tokens.py

- **Summary:** Zero-CWD CLI for multi-model offline and opt-in online token counting.
- **Invoke:** python3 core/bin/count_tokens.py
- **Flags:** targets, --model, --compare-models, --backend, --tokenizer-path, --online, --strict, --show-tokens, --max-tokens-shown, --glob, --exclude, --no-recursive

### core/bin/fill_pdf.py

- **Summary:** Zero-CWD CLI to inspect PDF coordinates, render grids, and fill forms.
- **Invoke:** python3 core/bin/fill_pdf.py
- **Flags:** --input, -i, --spec, -s, --output, -o, --inspect PDF, --grid PDF, --grid-step

### core/bin/init_mail_credentials.py

- **Summary:** Zero-CWD initializer and verifier for 0600 mail_credentials.json.
- **Invoke:** python3 core/bin/init_mail_credentials.py
- **Flags:** --init, --account, --email, --display-name, --imap-host, --imap-port, --drafts-mailbox, --all-mail-mailbox, --password-env, --password-stdin, --default, --list

### core/bin/install_workspace_env.py

- **Summary:** Zero-CWD CLI to install or verify metaxy_workspace.pth, .venv, and CLIs.
- **Invoke:** python3 core/bin/install_workspace_env.py
- **Flags:** --install, --check, --dispatch BINARY, --projects-root, --venv, --require-venv, --no-root-bin, --no-sync, --no-node-check, --json, dispatch_args

### core/bin/mxy_repos.py

- **Summary:** Zero-CWD CLI for split repository manifests, Git status, and OPSEC leak audits.
- **Invoke:** python3 core/bin/mxy_repos.py
- **Subcommands:** register, unregister, list, status, verify, audit
- **Flags:** --id, --dir, --target-dir, --owner, --repo, --visibility, --license, --ssh-host, --remote-url, --package, --cli, --port

### core/bin/sync_prompts.py

- **Summary:** Zero-CWD CLI to compile, prune, or verify MV3 prompts_catalog.json files.
- **Invoke:** python3 core/bin/sync_prompts.py
- **Flags:** --apply, --prune, --dry-run, --check, --disallow-backups, -t, --target, --projects-root

### core/bin/sync_vendor.py

- **Summary:** Zero-CWD cross-OS CLI to sync, prune, or verify pinned mxy/common JS.
- **Invoke:** python3 core/bin/sync_vendor.py
- **Flags:** --apply, --prune, --dry-run, --check, --allow-pinned, -t, --target, --projects-root

## Project: finance (finance/docs/CLI.md)

- **Project Make Targets:** serve, stage, export, demo, reports, reconcile, publish-dry, verify

### finance/bin/finance_cli.py

- **Summary:** Zero-CWD CLI for Metafin ingestion, reconciliation, CPA exports, and publishing.
- **Invoke:** python3 finance/bin/finance_cli.py
- **Subcommands:** ingest, reconcile, rollup, reports, simulate, stage, publish, demo, verify
- **Flags:** --projects-root, --data-dir, statement_file, --account, --account-id, --currency, --entity, --window-days, --dry-run, --year, --out-dir, --seed

### finance/bin/serve_finance.py

- **Summary:** Zero-CWD HTTP server entrypoint for Metafin Borg portal on port 7708.
- **Invoke:** python3 finance/bin/serve_finance.py
- **Flags:** --projects-root, --data-dir, --host, --port, --version, --enable-bridge, --no-auto-stage

## Project: food (food/docs/CLI.md)

- **Project Make Targets:** parse, report, charts, export-qs, catalog, catalog-%*, stage-web, serve, serve-local, web

### food/bin/food.py

- **Summary:** Zero-CWD CLI entrypoint for MetaFood nutrition DSL, DRI charts, and server.
- **Invoke:** python3 food/bin/food.py

## Project: learn (learn/docs/CLI.md)

- **Project Make Targets:** serve, serve-local, check-config, check-ext, lint

### learn/bin/learn_server.py

- **Summary:** Zero-CWD CLI entrypoint for the MetaLearn :7710 / Cloud Run Web Workbench.
- **Invoke:** python3 learn/bin/learn_server.py
- **Subcommands:** serve, check-config
- **Flags:** --host, --port, --config, --local-root, --print-token, --print-root-token, --json

### learn/bin/check_learn.js

- **Summary:** Zero-CWD static verifier for the sandboxed MetaLearn MV3 extension.
- **Invoke:** node learn/bin/check_learn.js
- **Flags:** --check, --check-jsdoc

## Project: mail (mail/docs/CLI.md)

- **Project Make Targets:** status-hcip, status-html-hcip, sync-hcip, cockpit-hcip, prep-hcip, cycle-hcip, apply-hcip, draft-hcip, nudge-hcip, calls-hcip, preview-hcip, synthesize-hcip, stitch-hcip, next-steps-hcip, watch-hcip, hub-serve-hcip, status-hays75, status-html-hays75, sync-hays75, cockpit-hays75, prep-hays75, cycle-hays75, apply-hays75, draft-hays75, nudge-hays75, calls-hays75, preview-hays75, synthesize-hays75, stitch-hays75, next-steps-hays75, watch-hays75, hub-serve-hays75, dmarc-check-haysinnovation.ca, dmarc-check-metaxy.org, dmarc-graduate-haysinnovation.ca, dmarc-graduate-metaxy.org, dmarc-graduate-%*, dmarc-check-%*, status-html-%*, status-%*, sync-copy-%*, sync-%*, cockpit-%*, prep-cycle-%*, prep-%*, cycle-%*, apply-%*, draft-overwrite-%*, draft-%*, nudge-dry-%*, nudge-%*, calls-interactive-%*, calls-%*, preview-%*, synthesize-%*, stitch-%*, next-steps-%*, watch-suggest-%*, watch-remove-%*, watch-list-%*, watch-add-%*, watch-%*, hub-serve-%*, hub-contacts-%*, hub-profiles-%*, hub-threads-%*, status, status-html, calls, calls-interactive, sync, sync-copy, preview, draft, draft-overwrite, nudge, nudge-dry, stage, stage-restage, send, log, watch, cockpit, prep-cycle, synthesize, stitch, next-steps, auto-cycle, auto-apply, auto-cockpit, hub-contacts, hub-profiles, hub-threads, hub-ingest, hub-stage, hub-approve, hub-serve

### mail/bin/dispatch_rfqs.py

- **Summary:** Zero-CWD CLI entrypoint for the project-isolated RFQ and outreach engine.
- **Invoke:** python3 mail/bin/dispatch_rfqs.py

### mail/bin/mail_hub.py

- **Summary:** Zero-CWD CLI entrypoint for the MetaComm multi-channel switchboard and hub.
- **Invoke:** python3 mail/bin/mail_hub.py

### mail/bin/run_rfq_auto.py

- **Summary:** Zero-CWD CLI entrypoint for the human-gated RFQ Sync-to-Gemini-to-Draft pipeline.
- **Invoke:** python3 mail/bin/run_rfq_auto.py
- **Flags:** project_pos, --project, --projects-root, --data-dir, --bridge-url, --sync, --enqueue, --no-enqueue, --tier, --await-ingest, --apply-draft, --refresh-cockpit

## Project: node (node/docs/CLI.md)

- **Project Make Targets:** lint, sample, distill, distill-%*, status, status-%*, watch, usbc-probe, usbc-watch, usbc-tare, usbc-bench-%*, usbc-scorecard, usbc-history, usbc-report, usbc-matrix

### node/bin/node_cli.py

- **Summary:** Zero-CWD CLI entrypoint for hostmon host telemetry and QS episode bridge.
- **Invoke:** python3 node/bin/node_cli.py

### node/bin/node_usbc.py

- **Summary:** Zero-CWD CLI entrypoint for hostmon USB-C cable and charger benchmarks.
- **Invoke:** python3 node/bin/node_usbc.py

## Project: qs (qs/docs/CLI.md)

- **Project Make Targets:** daily, daily-all, stream-list, stream-build, stream-stats, takeout-catalog, audit-privacy, list, list-%*, chat-sources, sync-audit, clean-shims-dry, clean-shims, pb-verify, pb-residuals, inspect-latest, last-turn, index-chats, quota, quota-chats, quota-graphs, quota-verbose, quota-7d, quota-30d, quota-%*, calibrate-quota, audit-titles, audit-titles-apply, sprint-pack, sprint-pack-last4, sprint-pack-unreviewed, sprint-pareto, sprint-audit, memory, harvest-memories, story-weaver, web-stage, web-serve, web-local, web, takeout-import, migrate-tier1-dry, migrate-tier1, migrate-paths-dry, migrate-paths, reconstruct-takeout, gmail-ingest, gmail-status, gmail-reconstruct, gchat-ingest, gchat-status, gchat-reconstruct, contacts-ingest, contacts-stats, contacts-search-%*, contacts-reconstruct, myactivity-ingest, myactivity-stats, myactivity-products, myactivity-search-%*, myactivity-reconstruct, bash-ingest, bash-ingest-%*, bash-stats, bash-search-%*, emacs-ingest, emacs-ingest-%*, emacs-stats, emacs-search-%*, vlc-ingest, vlc-stats, vlc-search-%*, chrome-ingest, chrome-stats, chrome-search-%*, tko-chrome-ingest, tko-chrome-stats, tko-chrome-search-%*, tko-chrome-bookmarks, tko-chrome-reconstruct, food-ingest, food-stats, food-search-%*, journal-ingest, journal-stats, journal-search-%*, hostmon-ingest, hostmon-ingest-%*, hostmon-stats, hostmon-search-%*, pilot-chat, pilot-chat-preflight, synthesize, chats-queue, chats-queue-summaries, chats-queue-details, export-hcip-chats, gemini-ingest, gemini-stats, gemini-list, gemini-bundle, gemini-audit, transcript, gemini-transcript, gemini-debloat, search-%*, chats-index, gemini-quota

### qs/bin/qs.py

- **Summary:** Zero-CWD primary CLI entrypoint for MetaClaw Quantified Self (qs).
- **Invoke:** python3 qs/bin/qs.py

### qs/bin/qs_chrome.py

- **Summary:** Zero-CWD CLI entrypoint for the mxy.qs.streams.chrome pipeline.
- **Invoke:** python3 qs/bin/qs_chrome.py

### qs/bin/qs_food.py

- **Summary:** Zero-CWD CLI entrypoint for the decoupled QS MetaFood stream.
- **Invoke:** python3 qs/bin/qs_food.py

### qs/bin/qs_hostmon.py

- **Summary:** Zero-CWD standalone CLI entrypoint for mxy.qs.streams.hostmon episodes.
- **Invoke:** python3 qs/bin/qs_hostmon.py

### qs/bin/qs_journal.py

- **Summary:** Zero-CWD CLI wrapper for mxy.qs.streams.journal.JournalCli.
- **Invoke:** python3 qs/bin/qs_journal.py

### qs/bin/qs_takeout.py

- **Summary:** Zero-CWD CLI entrypoint for mxy.qs Takeout, de-bloating, chat indexing, and batch queues.
- **Invoke:** python3 qs/bin/qs_takeout.py

### qs/bin/qs_vlc.py

- **Summary:** Zero-CWD standalone CLI entrypoint for mxy.qs.streams.vlc playback logs.
- **Invoke:** python3 qs/bin/qs_vlc.py

### qs/bin/qs_web.py

- **Summary:** Zero-CWD CLI entrypoint for the MetaClaw QS Story Weaver and Borg Portal.
- **Invoke:** python3 qs/bin/qs_web.py

## Project: tasks (tasks/docs/CLI.md)

- **Project Make Targets:** ingest, ingest-clip, ingest-file, ingest-draft, chatx-serve, serve, status, services-install, services-uninstall, services-status, services-restart, services-logs, health-run, health-serve, net-doctor, chrome, sprint-digest, dashboard, open, gcal, gcal-dry, normalize-addendum, work-split-dry, work-index, work-next

### tasks/bin/bump_version.py

- **Summary:** Zero-CWD per-project SemVer parity verifier and bumper.
- **Invoke:** python3 tasks/bin/bump_version.py
- **Flags:** version, --projects-root, --project SLUG, --bump, --check, --all-mv3, -q, --quiet

### tasks/bin/bundle_project.py

- **Summary:** Zero-CWD CLI to generate {INTERFACE,CLI,INVENTORY}.md, workspace indexes, and bundles.
- **Invoke:** python3 tasks/bin/bundle_project.py
- **Flags:** projects, --all, --projects-root, --interface-only, --force, --no-data, --with-tests, -d, --copy-downloads, -q, --quiet

### tasks/bin/chatx_bridge.py

- **Summary:** Zero-CWD CLI entrypoint for gemclaw-serve / gemx-bridge on 127.0.0.1:8766.
- **Invoke:** python3 tasks/bin/chatx_bridge.py
- **Flags:** --projects-root, --project, --downloads-dir, --host, --port, -v, --verbose, --serve, --watch-code, --no-watch-code, --log-file, --capabilities, --ping

### tasks/bin/chatx_exec.py

- **Summary:** Zero-CWD CLI for human-only @@EXEC spans and [EXEC] queue inspection/execution.
- **Invoke:** python3 tasks/bin/chatx_exec.py
- **Flags:** --projects-root, --bridge-url, --template, --list, --all, --show, --run, --send, --skip, --kill, --buffer-file, --line

### tasks/bin/chatx_git.py

- **Summary:** Zero-CWD ChelaX CLI entrypoint delegating git seal/status/log/push to wmc_git.
- **Invoke:** python3 tasks/bin/chatx_git.py
- **Subcommands:** seal, status, log, push
- **Flags:** --projects-root PROJECTS_ROOT, --json

### tasks/bin/chatx_prompt.py

- **Summary:** Zero-CWD CLI to extract =76-col @@PROMPT spans, switch tabs, or jump to quarantine.
- **Invoke:** python3 tasks/bin/chatx_prompt.py
- **Flags:** --projects-root, --bridge-url, --buffer-file, --line, --stdin, --text, --template, --handoff, --list-tabs, --switch-tab, --latest-quarantine, --mode

### tasks/bin/chatx_server.py

- **Summary:** Thin deprecation forwarder delegating ChelaX Server to chatx/bin/chatx_server.py.
- **Invoke:** python3 tasks/bin/chatx_server.py
- **Flags:** --projects-root PROJECTS_ROOT, --project PROJECT, --host HOST, --port PORT, --downloads-dir DOWNLOADS_DIR, -v, --verbose, --serve, --self-check, --diagnose, --no-checks, --json, --watch-code

### tasks/bin/chatx_sprint.py

- **Summary:** Zero-CWD CLI to inspect, pause, complete, and sync GemX SprintStateLedger state.
- **Invoke:** python3 tasks/bin/chatx_sprint.py
- **Subcommands:** list, pause, complete, supersede, models, actions, queue, sync-scopes, status
- **Flags:** -n, --limit N, --status STATUS, --active-only, --completed-on YYYY-MM-DD, --since, --start YYYY-MM-DD, --until, --end YYYY-MM-DD, --wide, --full-id, --projects-root PATH, --json, --sync-scopes, --reason REASON

### tasks/bin/chatx_tabs.py

- **Summary:** Zero-CWD CLI entrypoint for 'chelax tabs' per-tab server telemetry.
- **Invoke:** python3 tasks/bin/chatx_tabs.py

### tasks/bin/launch_chrome.py

- **Summary:** Zero-CWD single-stack IPv4 MetaClaw Chrome launcher with silent debugger flag.
- **Invoke:** python3 tasks/bin/launch_chrome.py
- **Flags:** --config, --chrome-bin, --url, --user-data-dir, --skip-preflight, --strict-preflight, --no-forwarder, --serve-forwarder, --dry-run, --json

### tasks/bin/mxy_git.py

- **Summary:** Zero-CWD CLI for path-scoped per-sprint git sealing, status, log, and push.
- **Invoke:** python3 tasks/bin/mxy_git.py
- **Subcommands:** seal, status, log, push
- **Flags:** --projects-root, --json, sprint_id, --dry-run, --ff-main, --no-ff-main, --provider, --remote, --extra-path, -n, --limit, --confirm

### tasks/bin/mxy_health.py

- **Summary:** Zero-CWD CLI for workspace test/canary health sweeps and port-7707 portal.
- **Invoke:** python3 tasks/bin/mxy_health.py
- **Subcommands:** run, summary, loop, serve
- **Flags:** --projects-root, --history-file, projects, --canary-mode, --domain, --no-canaries, --no-record, -q, --quiet, --json, --days, --interval, --max-cycles

### tasks/bin/mxy_release.py

- **Summary:** Zero-CWD project version manifest, preflight delta, and release tag CLI.
- **Invoke:** python3 tasks/bin/mxy_release.py
- **Subcommands:** check, preflight, init, bump, tag
- **Flags:** --projects-root, project, --version, --stage, --strict, --overwrite, version, --create-manifest, -m, --message, --confirm, --allow-dirty

### tasks/bin/mxy_services.py

- **Summary:** Zero-CWD CLI for MetaClaw macOS launchd bridge daemons and log inspection.
- **Invoke:** python3 tasks/bin/mxy_services.py
- **Subcommands:** diagnose, logs, supervise-audio

- **Truncated:** Inspect PROJECT/docs/CLI.md for remaining details.
