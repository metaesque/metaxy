# WORKSPACE INVENTORY: projects
Scope: ALL | Projects: 12 | Listed Files: 2419

## Table of Contents

- root: Root governance files (7 files)
- agent: agent/docs/INVENTORY.md (375 files, 25.3K)
- audio: audio/docs/INVENTORY.md (206 files, 25.9K)
- chatx: chatx/docs/INVENTORY.md (332 files, 41.7K)
- core: core/docs/INVENTORY.md (251 files, 30.5K)
- finance: finance/docs/INVENTORY.md (78 files, 6.0K)
- food: food/docs/INVENTORY.md (32 files, 2.9K)
- learn: learn/docs/INVENTORY.md (56 files, 5.5K)
- mail: mail/docs/INVENTORY.md (154 files, 16.8K)
- node: node/docs/INVENTORY.md (62 files, 6.2K)
- qs: qs/docs/INVENTORY.md (469 files, 52.2K)
- tasks: tasks/docs/INVENTORY.md (356 files, 49.4K)
- trawler: trawler/docs/INVENTORY.md (41 files, 3.9K)

---

## / (7 files, 1.7M)
- AGENTS.md | 24.8K
- Makefile | 8.4K
- .Makefile.inherit | 4.3K
- .gitignore | 2.7K
- project_state.json | 41.4K
- WORKSPACE_INTERFACE.md | 1.6M
- WORKSPACE_CLI.md | 34.1K

---

## Project: agent

Source: agent/docs/INVENTORY.md

## agent (5 files, 43.8K)
- .gitignore | 734B 57L 12-29
- LICENSE | 10.5K 190L 12-28
- Makefile | 28.1K 627L 12-29
- project.json | 260B 13L 12-29 | json:dict(schema_version,name,version,+5)
- README.md | 4.2K 89L 12-28

## agent/bin (40 files, 212.0K)
- .gitignore | 13B 1L 06-25
- audit_conduits.py | 26.0K 688L 12-29 | cli; fn:formatNegotiated,resolveTheoreticalMbs,classifyConduit,+12
- browser.py | 5.6K 157L 06-25 | cli; fn:is_browser_running,kill_browser_on_port,get_system_chrome,+1
- check_config.sh | 1.0K 22L 06-25
- cluster_exec.py | 3.6K 106L 12-29 | cli; fn:isDumbTerminal,buildParser,main
- cluster_setup.py | 19.5K 507L 12-29 | cli; fn:get_local_ip,is_tailscale_active,get_local_tailscale_ip,+8
- cluster_status.py | 2.1K 67L 12-28 | cli; fn:buildParser,main
- compare_config.sh | 1.6K 51L 12-29
- compile_md.py | 3.4K 108L 12-29 | cli; fn:buildParser,resolveInputPath,main
- create_modelfile.py | 3.4K 81L 07-28 | cli; fn:main
- customize.py | 5.5K 144L 12-29 | cli; fn:promptRoutingStrategy,promptHostPaths,buildParser,+1
- destruct.py | 2.2K 68L 12-28 | cli; fn:buildParser,main
- env_instantiate.py | 4.7K 157L 12-28 | cli; fn:buildParser,main
- fetch_arena.py | 3.3K 90L 12-28 | cli; fn:buildParser,fetchLeaderboard,main
- fetch_hardware_state.py | 3.6K 106L 12-29 | cli; fn:getSshKey,buildParser,main
- gateway-logs.py | 2.9K 91L 12-28 | cli; fn:buildParser,main
- highlight.py | 1.4K 49L 12-28 | cli; fn:buildParser,main
- install_docker.sh | 3.5K 84L 06-27
- litellm_test.py | 9.2K 301L 12-29 | cli; fn:loadDotenvFile,loadProxyEnv,buildParser,+2
- magent.py | 19.5K 555L 12-29 | cli; fn:buildParser,collectDoctorReport,runDoctor,+9
- Makefile | 1.5K 33L 12-29
- newcode.py | 11.1K 329L 12-28 | cli; fn:diffFiles,processBlock,generateSetupOutput,+4
- newpwd.py | 758B 24L 06-25 | cli; fn:generate_password,main
- node_setup.py | 2.0K 60L 12-28 | cli; fn:main
- openclaw_releases.py | 8.0K 241L 10-15 | cli; fn:clean_bullet_text,is_relevant_change,extract_sections_from_markdown,+2
- openclaw_test.py | 5.5K 150L 12-29 | cli; fn:loadLocalEnv,resolveTestPrompt,buildParser,+1
- orchestrate.py | 1.8K 58L 12-28 | cli; fn:buildParser,main
- parse_prompts_gem.py | 4.4K 132L 12-28 | cli; fn:buildParser,formatTimestamp,main
- parse_prompts_oc.py | 8.0K 192L 10-14 | cli; fn:wrap_markdown,main
- postgres_analysis.py | 6.5K 194L 12-29 | cli; fn:buildParser,main
- profile_ssd_clusters.py | 3.3K 96L 12-28 | cli; fn:buildParser,buildTree,main
- pull_sync.py | 2.3K 73L 12-28 | cli; fn:buildParser,main
- render_templates.py | 1.4K 44L 08-06 | cli; fn:main
- requirements.txt | 236B 19L 07-31
- setup_plane.sh | 7.1K 170L 12-28
- sync_cluster.py | 4.2K 134L 12-29 | cli; fn:getLocalIp,buildParser,main
- sysprofile.py | 13.9K 432L 12-29 | cli; fn:platform_details,main
- todo.py | 1.4K 48L 12-28 | cli; fn:main
- verify_shutdown.py | 2.7K 84L 12-28 | cli; fn:buildParser,main
- wizard_cluster.py | 4.1K 125L 12-29 | cli; fn:buildParser,getRequiredSshKey,main

## agent/bin/demos (1 files, 5.9K)
- competitor_research.py | 5.9K 141L 06-25 | cli; fn:demo_searcher,demo_fetcher,demo_browser

## agent/bin/legacy (1 files, 8.6K)
- meta_sync.py | 8.6K 212L 06-25 | cli; fn:get_manifest_files,do_push,do_pull,+1

## agent/docs (11 files, 105.6K)
- AGENTS.md | 3.7K 57L 12-29
- AUDIT_ARGON_P0.md | 5.6K 86L 12-29
- CHANGELOG.md | 7.4K 165L 12-29
- CLI.md | 17.2K 373L 12-29
- CORE.files | 1.2K bin 12-29
- DECISIONS.md | 14.3K 254L 12-29
- DESIGN.md | 8.4K 135L 12-29
- IMPLEMENTATION.md | 8.8K 154L 12-29
- INTERFACE.md | 23.0K 186L 12-29
- Makefile | 260B 12L 12-29
- MANIFEST.files | 15.7K bin 12-29

## agent/docs/legacy (13 files, 221.0K)
- AGENTS.md | 11.4K 246L 07-30
- ARCHITECTURE.md | 59.8K 1124L 10-14
- CHANGELOG.md | 14.9K 281L 09-18
- DEMOS.md | 1.7K 23L 06-25
- HOWTO.md | 23.4K 591L 09-18
- index.html | 8.2K 122L 12-27
- index.md | 4.4K 82L 07-05
- INFO.md | 909B 24L 06-26
- INSTALL.md | 61.8K 1195L 12-28
- LLM.md | 13.0K 234L 08-06
- PLANES.md | 10.4K 201L 08-02
- SERVICES.md | 8.5K 215L 08-02
- TIERS.md | 2.6K 55L 08-02

## agent/features (2 files, 4.1K)
- DECISIONS.md | 2.1K 36L 08-07
- DESIGN.md | 2.0K 23L 08-07

## agent/features/clawdisk/bin (2 files, 23.0K)
- clawdisk_setup.py | 17.0K 451L 12-29 | cli; fn:setup_clawdisk
- scandisk.py | 6.0K 164L 09-16 | cli; cls:ScanTimeout(0m); fn:get_dir_size,find_large_directories,main

## agent/features/clawdisk/docs (2 files, 5.8K)
- DECISIONS.md | 3.4K 36L 08-07
- DESIGN.md | 2.3K 30L 08-07

## agent/features/kasa/assets/collectors/telegraf (1 files, 1012B)
- kasa.conf | 1012B 32L 08-07

## agent/features/kasa/assets/visualizers/grafana/dashboards (1 files, 242B)
- dashboards.yaml | 242B 12L 08-04

## agent/features/kasa/assets/visualizers/grafana/dashboards/kasa (1 files, 17.5K)
- dashboard.json | 17.5K 748L 08-07 | json:dict(__elements,__requires,annotations,+18)

## agent/features/kasa/assets/visualizers/grafana/datasources (1 files, 207B)
- datasources.yaml | 207B 12L 08-04

## agent/features/kasa/bin (9 files, 37.4K)
- disk_telemetry.py | 3.4K 106L 12-28 | cli; fn:getAttachedUuids,main
- gpu_telemetry.py | 5.8K 158L 08-06 | cli; fn:get_host_ram_mb,get_host_cpu_util,poll_nvidia,+1
- kasa_alert.sh | 1.3K 46L 08-04
- manage_electricity_price.py | 4.9K 133L 08-07 | cli; fn:parse_args,dump_history,verify_write,+1
- power_kasa.py | 9.4K 262L 12-29 | cli; cls:_FallbackDeviceType(0m),_FallbackModule(0m),+1; fn:get_hardware_registry,save_device_registry,emit_hardware_metadata,+4
- ssd_info.sh | 878B 28L 08-10
- stress.py | 5.4K 172L 12-28 | cli; fn:getKasaWatts,getNodeCpuCount,buildCpuSteps,+2
- test_gpu_telemetry.py | 3.4K 83L 08-05 | cli; cls:TestGpuTelemetry(3m:test_poll_nvidia,test_poll_nvidia_unified_memory,test_poll_amd_sysfs)
- test_power_kasa.py | 2.9K 97L 08-05 | cli; cls:FakeEnergyModule(0m),FakePlug(0m),+4

## agent/features/kasa/data (1 files, 1.1K)
- alerts.yaml | 1.1K 30L 08-04

## agent/features/kasa/docs (4 files, 8.6K)
- AGENTS.md | 1.1K 34L 08-04
- DESIGN.md | 3.0K 69L 08-04
- IMPLEMENTATION.md | 2.5K 57L 08-08
- ROADMAP.md | 1.9K 47L 08-05

## agent/lib/python/mxy/agent/core (6 files, 95.0K)
- __init__.py | 230B 7L 12-28
- ClusterSyncer.py | 27.7K 734L 12-29 | ✓test; cls:ClusterSyncer(9m:resolveSshKey,loadProfile,buildGitProbeCmd,parseProbeOutput,probeNodeRepos,checkShaParity,renderSummaryTable,syncCluster,+1)
- EnvInstantiator.py | 10.9K 297L 12-29 | ✓test; cls:EnvInstantiator(4m:generatePassword,resolveEnvPath,instantiateDir,instantiateAll)
- HostPaths.py | 12.2K 318L 12-29 | ✓test; cls:HostPaths(13m:isNestedInProjects,inferAgentRoot,resolveParentDir,resolveProjectsDir,resolveWorkspace,resolveConfigDir,resolveExternalDir,resolveSecretsDir,+5)
- NodeOrchestrator.py | 29.9K 722L 12-29 | ✓test; cls:NodeOrchestrator(8m:tierWeight,isAmdApuLinux,loadServicesMap,resolveComputeUrls,resolveTierUrls,resolveMeshBindIp,writeClusterDns,reconcile)
- SecretStore.py | 14.1K 393L 12-29 | ✓test; cls:SecretStore(11m:scopeKey,secretPath,legacyPath,defaultArchivePath,ensureDir,loadScope,saveScope,deleteScope,+3)

## agent/lib/python/mxy/agent/hardware (4 files, 17.8K)
- __init__.py | 234B 7L 12-28
- ComputeNode.py | 9.9K 257L 12-28 | ✓test; cls:ComputeNode(3m:cpus,hardwareSpecs,updateData)
- Device.py | 2.0K 52L 12-28 | ✓test; cls:Device(5m:ip,info,macAddress,plugs,mounts)
- HardwareRegistry.py | 5.7K 154L 12-28 | ✓test; cls:HardwareRegistry(7m:hardwareDir,loadRaw,saveDevice,buildDevice,loadDevices,findNode,mapProfileNodes)

## agent/lib/python/mxy/agent/services (3 files, 17.8K)
- __init__.py | 234B 7L 12-28
- HarnessService.py | 10.0K 247L 12-29 | ✓test; cls:HarnessService(7m:resolveFarmConfig,buildRunner,listProviders,doctor,runTask,formatProvidersTable,formatDoctorText)
- ServiceProbe.py | 7.6K 204L 12-29 | ✓test; cls:ServiceProbe(6m:fromProviderSpec,resolveLogPath,resolvePidPath,status,isRunning,logs)

## agent/lib/python/mxy/agent/taxonomy (4 files, 41.7K)
- __init__.py | 234B 7L 12-28
- ClusterPlanner.py | 10.7K 299L 12-29 | ✓test; cls:ClusterPlanner(3m:isSparkGb10,reconcileProfile,updateCluster)
- DocCompiler.py | 18.3K 432L 12-29 | ✓test; cls:DocCompiler(5m:normalizeLists,parseAst,toHtml,compileFile,compileCatalog)
- ServiceCatalog.py | 12.5K 339L 12-28 | ✓test; cls:ServiceCatalog(7m:rootDir,loadStructure,subpath,validate,destructure,backupFile,saveFile)

## agent/services (1 files, 474B)
- .gitignore | 474B 30L 12-28

## agent/services/acoustic-runners (1 files, 252B)
- Makefile | 252B 9L 12-28

## agent/services/acoustic-runners/stableaudio (4 files, 2.4K)
- docker-compose.amd.yml | 196B 7L 09-13
- docker-compose.nvidia.yml | 199B 9L 09-13
- docker-compose.yml | 706B 24L 12-29
- Makefile | 1.3K 31L 12-29

## agent/services/browsers (2 files, 1.5K)
- index.md | 1.2K 35L 08-02
- Makefile | 247B 9L 12-28

## agent/services/browsers/agentbrowser (1 files, 874B)
- index.md | 874B 18L 08-02

## agent/services/browsers/browseruse (3 files, 3.1K)
- docker-compose.yml | 827B 27L 12-29
- index.md | 1.1K 22L 08-02
- Makefile | 1.2K 29L 12-28

## agent/services/browsers/hyperbrowser (1 files, 816B)
- index.md | 816B 18L 08-02

## agent/services/browsers/lavague (1 files, 892B)
- index.md | 892B 19L 08-02

## agent/services/browsers/skyvern (1 files, 875B)
- index.md | 875B 17L 08-02

## agent/services/browsers/stagehand (1 files, 844B)
- index.md | 844B 17L 08-02

## agent/services/browsers/steel (1 files, 880B)
- index.md | 880B 19L 08-02

## agent/services/caches (1 files, 2.2K)
- index.md | 2.2K 45L 08-02

## agent/services/caches/context-lakes (1 files, 1.1K)
- index.md | 1.1K 22L 08-02

## agent/services/caches/convex (1 files, 1.0K)
- index.md | 1.0K 20L 08-02

## agent/services/caches/memcached (1 files, 1.1K)
- index.md | 1.1K 21L 08-02

## agent/services/caches/memori (1 files, 1.1K)
- index.md | 1.1K 21L 08-02

## agent/services/caches/redis (3 files, 3.4K)
- docker-compose.yml | 784B 31L 12-29
- index.md | 1.4K 27L 08-02
- Makefile | 1.2K 28L 12-28

## agent/services/caches/turso (1 files, 1.1K)
- index.md | 1.1K 20L 08-02

## agent/services/ci (2 files, 427B)
- index.md | 182B 24L 08-02
- Makefile | 245B 9L 12-28

## agent/services/ci/bitbucket-pipelines (1 files, 56B)
- index.md | 56B 3L 08-02

## agent/services/ci/buildkite (1 files, 36B)
- index.md | 36B 3L 08-02

## agent/services/ci/drone (1 files, 34B)
- index.md | 34B 3L 08-02

## agent/services/ci/github-actions (1 files, 46B)
- index.md | 46B 3L 08-02

## agent/services/ci/gitlab-ci (1 files, 39B)
- index.md | 39B 3L 08-02

## agent/services/ci/jenkins (1 files, 32B)
- index.md | 32B 3L 08-02

## agent/services/ci/woodpecker (1 files, 41B)
- index.md | 41B 3L 08-02

## agent/services/collectors (2 files, 1.1K)
- index.md | 918B 28L 08-02
- Makefile | 248B 9L 12-28

## agent/services/collectors/datadog-agent (1 files, 44B)
- index.md | 44B 3L 08-02

## agent/services/collectors/grafana-alloy (1 files, 44B)
- index.md | 44B 3L 08-02

## agent/services/collectors/opentelemetry-collector (1 files, 64B)
- index.md | 64B 3L 08-02

## agent/services/collectors/prometheus-agent (1 files, 50B)
- index.md | 50B 3L 08-02

## agent/services/collectors/telegraf (5 files, 5.4K)
- docker-compose.yml | 1.3K 35L 12-28
- Dockerfile | 747B 19L 08-07
- index.md | 555B 13L 08-02
- Makefile | 1.2K 28L 12-28
- telegraf.conf | 1.5K 47L 08-07

## agent/services/collectors/vector (1 files, 30B)
- index.md | 30B 3L 08-02

## agent/services/diffusion-runners (1 files, 254B)
- Makefile | 254B 9L 12-28

## agent/services/diffusion-runners/comfyui (4 files, 2.7K)
- docker-compose.amd.yml | 193B 7L 09-13
- docker-compose.nvidia.yml | 196B 9L 09-13
- docker-compose.yml | 1008B 28L 12-29
- Makefile | 1.4K 33L 12-29

## agent/services/events (2 files, 334B)
- index.md | 94B 12L 08-02
- Makefile | 240B 9L 12-28

## agent/services/events/hookdeck (1 files, 34B)
- index.md | 34B 3L 08-02

## agent/services/events/ngrok (1 files, 45B)
- index.md | 45B 3L 08-02

## agent/services/events/svix (1 files, 26B)
- index.md | 26B 3L 08-02

## agent/services/fetchers (2 files, 1.5K)
- index.md | 1.2K 33L 08-02
- Makefile | 240B 9L 12-28

## agent/services/fetchers/browseai (1 files, 786B)
- index.md | 786B 17L 08-02

## agent/services/fetchers/crawl4ai (3 files, 3.0K)
- docker-compose.yml | 891B 31L 12-29
- index.md | 969B 19L 08-02
- Makefile | 1.2K 30L 12-28

## agent/services/fetchers/firecrawl (1 files, 889B)
- index.md | 889B 18L 08-02

## agent/services/fetchers/jinareader (1 files, 854B)
- index.md | 854B 18L 08-02

## agent/services/fetchers/octoparse (1 files, 812B)
- index.md | 812B 17L 08-02

## agent/services/fetchers/scrapegraphai (1 files, 840B)
- index.md | 840B 18L 08-02

## agent/services/fetchers/zyte (1 files, 851B)
- index.md | 851B 18L 08-02

## agent/services/forwarders (2 files, 560B)
- index.md | 360B 13L 08-02
- Makefile | 200B 7L 12-28

## agent/services/forwarders/fluentbit (4 files, 4.1K)
- docker-compose.yml | 711B 20L 12-28
- fluent-bit.conf | 2.0K 54L 08-04
- index.md | 347B 9L 08-02
- Makefile | 1.1K 27L 12-28

## agent/services/forwarders/logstash (1 files, 44B)
- index.md | 44B 3L 08-02

## agent/services/forwarders/vector (1 files, 39B)
- index.md | 39B 3L 08-02

## agent/services/gateways (1 files, 2.9K)
- index.md | 2.9K 72L 08-02

## agent/services/gateways/claudecode (1 files, 1.2K)
- index.md | 1.2K 22L 08-02

## agent/services/gateways/knolliai (1 files, 1.1K)
- index.md | 1.1K 21L 08-02

## agent/services/gateways/manisai (1 files, 1.0K)
- index.md | 1.0K 21L 08-02

## agent/services/gateways/moltis (1 files, 1.3K)
- index.md | 1.3K 24L 08-02

## agent/services/gateways/n8n (1 files, 1.2K)
- index.md | 1.2K 22L 08-02

## agent/services/gateways/nanobot (1 files, 1.1K)
- index.md | 1.1K 21L 08-02

## agent/services/gateways/nanoclaw (1 files, 1.2K)
- index.md | 1.2K 23L 08-02

## agent/services/gateways/nullclaw (1 files, 1.1K)
- index.md | 1.1K 21L 08-02

## agent/services/gateways/openclaw (7 files, 40.2K)
- .gitignore | 8B 1L 06-25
- auto_approve.py | 5.2K 169L 12-29 | cli; fn:buildParser,isHeadless,getPendingUuids,+1
- docker-compose.yml | 1.2K 33L 12-29
- index.md.fixme | 4.9K bin 06-25
- index.template.md | 344B 12L 06-25
- Makefile | 8.6K 161L 12-29
- patch_routing.py | 20.0K 588L 12-29 | cli; fn:resolveAgentTools,buildParser,setdefaultPath,+7

## agent/services/gateways/openclaw/bin (1 files, 8B)
- .gitignore | 8B 1L 06-25

## agent/services/gateways/openclaw/modules/routing (4 files, 15.1K)
- lexical_predictive.js | 7.7K 198L 12-29 | fn:logLine,extractPromptText,loadRoutingMeta,+4
- package.json | 23B 3L 12-29 | json:dict(type)
- pass_through.js | 553B 12L 07-02
- semantic_predictive.js | 6.9K 185L 12-29 | fn:cosineSimilarity,clearEmbeddingCache,getSkillEmbeddings,+1

## agent/services/gateways/picoclaw (1 files, 1.1K)
- index.md | 1.1K 20L 08-02

## agent/services/gateways/trustclaw (1 files, 1.2K)
- index.md | 1.2K 22L 08-02

## agent/services/gateways/zeroclaw (1 files, 1.2K)
- index.md | 1.2K 23L 08-02

## agent/services/graphdbs (1 files, 243B)
- Makefile | 243B 9L 12-28

## agent/services/graphdbs/neo4j (2 files, 2.2K)
- docker-compose.yml | 1.1K 34L 12-29
- Makefile | 1.1K 29L 12-28

## agent/services/iam (2 files, 327B)
- index.md | 100B 12L 08-02
- Makefile | 227B 9L 12-28

## agent/services/iam/authelia (1 files, 34B)
- index.md | 34B 3L 08-02

## agent/services/iam/authentik (1 files, 36B)
- index.md | 36B 3L 08-02

## agent/services/iam/keycloak (1 files, 34B)
- index.md | 34B 3L 08-02

## agent/services/ingresses (1 files, 237B)
- Makefile | 237B 9L 12-28

## agent/services/loggers (1 files, 853B)
- index.md | 853B 24L 08-02

## agent/services/loggers/graylog (1 files, 1.1K)
- index.md | 1.1K 22L 08-02

## agent/services/loggers/loki (1 files, 1.1K)
- index.md | 1.1K 21L 08-02

## agent/services/loggers/opensearch (1 files, 1.1K)
- index.md | 1.1K 22L 08-02

## agent/services/loggers/quickwit (1 files, 1.4K)
- index.md | 1.4K 26L 08-02

## agent/services/loggers/signoz (1 files, 1.4K)
- index.md | 1.4K 25L 07-19

## agent/services/loggers/victorialogs (3 files, 3.3K)
- docker-compose.yml | 651B 22L 12-29
- index.md | 1.5K 28L 08-02
- Makefile | 1.2K 26L 12-29

## agent/services/networks (1 files, 1.4K)
- index.md | 1.4K 27L 08-02

## agent/services/networks/cloudflare-tunnels (1 files, 1.4K)
- index.md | 1.4K 25L 08-02

## agent/services/networks/tailscale (3 files, 6.9K)
- docker-compose.yml | 1.9K 40L 08-04
- index.md | 2.8K 49L 08-02
- Makefile | 2.2K 46L 12-29

## agent/services/networks/zerotier (1 files, 1.5K)
- index.md | 1.5K 28L 08-02

## agent/services/proxies (1 files, 1.4K)
- index.md | 1.4K 37L 08-02

## agent/services/proxies/bifrost (1 files, 1.4K)
- index.md | 1.4K 26L 08-02

## agent/services/proxies/helicone (1 files, 1.4K)
- index.md | 1.4K 26L 08-02

## agent/services/proxies/litellm (8 files, 46.5K)
- .gitignore | 13B 1L 06-25
- config.yaml | 5.3K 165L 12-29
- docker-compose.yml | 1.5K 36L 12-29
- index.md | 1.7K 31L 08-02
- Makefile | 2.3K 49L 12-29
- utterances-agents.yaml | 9.7K 219L 07-28
- utterances-interests.yaml | 12.8K 175L 10-14
- utterances-tiers.yaml | 13.2K 184L 07-17

## agent/services/proxies/litellm/advanced (6 files, 35.7K)
- entrypoint.sh | 434B 12L 06-25
- generate_router.py | 4.8K 162L 12-29 | cli; fn:buildParser,resolvePaths,main
- patch_entrypoint.py | 13.8K 381L 12-29 | cli; cls:ToolCallInterceptor(1m:async_post_call_success_hook); fn:chunked_encode_queries,extractDeclaredTools,parseToolPayload,+3
- plot_clusters.py | 8.0K 242L 12-29 | cli; fn:buildParser,loadProxySettings,resolveProxyEndpoints,+3
- test_thresholds.py | 7.2K 191L 12-29 | cli; fn:buildParser,loadProxySettings,resolveProxyEndpoints,+3
- upgrade_proxy.sh | 1.5K 55L 06-25

## agent/services/proxies/manifest (1 files, 1.5K)
- index.md | 1.5K 26L 08-02

## agent/services/proxies/openrouter (1 files, 1.5K)
- index.md | 1.5K 26L 08-02

## agent/services/proxies/portkey (1 files, 1.4K)
- index.md | 1.4K 25L 08-02

## agent/services/proxies/truefoundry (1 files, 1.4K)
- index.md | 1.4K 24L 08-02

## agent/services/queues (2 files, 344B)
- index.md | 104B 15L 08-02
- Makefile | 240B 9L 12-28

## agent/services/queues/kafka (1 files, 35B)
- index.md | 35B 3L 08-02

## agent/services/queues/nats (1 files, 26B)
- index.md | 26B 3L 08-02

## agent/services/queues/rabbitmq (1 files, 34B)
- index.md | 34B 3L 08-02

## agent/services/queues/redis-streams (1 files, 44B)
- index.md | 44B 3L 08-02

## agent/services/reldbs/postgres (3 files, 3.8K)
- docker-compose.yml | 959B 30L 12-29
- init-roles.sh | 1.2K 29L 08-07
- Makefile | 1.7K 37L 12-28

## agent/services/runners (1 files, 3.2K)
- index.md | 3.2K 66L 08-02

## agent/services/runners/gpt4all (1 files, 998B)
- index.md | 998B 18L 08-02

## agent/services/runners/jan (1 files, 913B)
- index.md | 913B 19L 08-02

## agent/services/runners/koboldcpp (1 files, 1012B)
- index.md | 1012B 18L 08-02

## agent/services/runners/llamacpp (1 files, 1.1K)
- index.md | 1.1K 22L 08-02

## agent/services/runners/lmstudio (1 files, 1.0K)
- index.md | 1.0K 20L 08-02

## agent/services/runners/localai (1 files, 1.1K)
- index.md | 1.1K 21L 08-02

## agent/services/runners/msty (1 files, 888B)
- index.md | 888B 19L 08-02

## agent/services/runners/ollama (5 files, 25.8K)
- .gitignore | 11B 3L 08-04
- index.md | 1.2K 22L 08-02
- install.sh | 6.5K 184L 12-29
- Makefile | 7.2K 151L 12-29
- pull_models.py | 10.9K 314L 12-29 | cli; fn:buildParser,loadRunnerConfig,resolveProbeEndpoint,+7

## agent/services/runners/textgenwebui (1 files, 980B)
- index.md | 980B 19L 08-02

## agent/services/runners/vllm (4 files, 31.4K)
- docker-compose.yml | 6.4K 163L 12-29
- index.md | 1.1K 22L 08-02
- Makefile | 5.0K 114L 12-29
- pull_models.py | 18.9K 535L 12-29 | cli; cls:UnixDockerConnection(1m:connect),_CrossHostAuthRedirect(1m); fn:formatBytes,formatEta,parseImageRef,+9

## agent/services/sandboxes (1 files, 672B)
- index.md | 672B 24L 08-02

## agent/services/sandboxes/docker (1 files, 1.2K)
- index.md | 1.2K 23L 08-02

## agent/services/sandboxes/docker-dood (4 files, 3.9K)
- docker-compose.yml | 685B 23L 12-29
- index.md | 1.2K 22L 08-02
- index.md.fixme | 1.1K bin 06-25
- Makefile | 991B 24L 12-29

## agent/services/sandboxes/e2b (1 files, 24B)
- index.md | 24B 3L 08-02

## agent/services/sandboxes/firecracker (1 files, 40B)
- index.md | 40B 3L 08-02

## agent/services/sandboxes/gvisor (2 files, 676B)
- index.md | 30B 3L 08-02
- Makefile | 646B 18L 12-28

## agent/services/searchers (2 files, 378B)
- index.md | 138B 21L 08-02
- Makefile | 240B 9L 12-28

## agent/services/searchers/brave (1 files, 39B)
- index.md | 39B 3L 08-02

## agent/services/searchers/exa (1 files, 24B)
- index.md | 24B 3L 08-02

## agent/services/searchers/linkup (1 files, 30B)
- index.md | 30B 3L 08-02

## agent/services/searchers/parallelai (1 files, 46B)
- index.md | 46B 3L 08-02

## agent/services/searchers/searxng (3 files, 3.0K)
- docker-compose.yml | 800B 27L 12-29
- index.md | 32B 3L 08-02
- Makefile | 2.2K 33L 12-29

## agent/services/searchers/searxng/config (1 files, 90B)
- settings.yml | 90B 7L 06-25

## agent/services/searchers/tavily (1 files, 30B)
- index.md | 30B 3L 08-02

## agent/services/secrets (2 files, 371B)
- index.md | 125B 15L 08-02
- Makefile | 246B 9L 12-28

## agent/services/secrets/bitwarden (1 files, 52B)
- index.md | 52B 3L 08-02

## agent/services/secrets/doppler (1 files, 32B)
- index.md | 32B 3L 08-02

## agent/services/secrets/infisical (1 files, 36B)
- index.md | 36B 3L 08-02

## agent/services/secrets/vault (1 files, 38B)
- index.md | 38B 3L 08-02

## agent/services/speech-runners (1 files, 248B)
- Makefile | 248B 9L 12-28

## agent/services/speech-runners/kokoro (2 files, 1.7K)
- docker-compose.yml | 662B 22L 12-29
- Makefile | 1.0K 24L 12-29

## agent/services/tracers (2 files, 372B)
- index.md | 125B 15L 08-02
- Makefile | 247B 9L 12-28

## agent/services/tracers/langfuse (1 files, 34B)
- index.md | 34B 3L 08-02

## agent/services/tracers/opentelemetry (1 files, 63B)
- index.md | 63B 3L 08-02

## agent/services/tracers/phoenix (1 files, 32B)
- index.md | 32B 3L 08-02

## agent/services/tracers/signoz (1 files, 30B)
- index.md | 30B 3L 08-02

## agent/services/tsdbs (2 files, 1.4K)
- index.md | 1.1K 32L 08-02
- Makefile | 246B 9L 12-28

## agent/services/tsdbs/greptimedb (1 files, 387B)
- index.md | 387B 10L 08-02

## agent/services/tsdbs/influxdb (1 files, 353B)
- index.md | 353B 10L 08-02

## agent/services/tsdbs/m3db (1 files, 26B)
- index.md | 26B 3L 08-02

## agent/services/tsdbs/prometheus (1 files, 454B)
- index.md | 454B 11L 08-02

## agent/services/tsdbs/questdb (1 files, 423B)
- index.md | 423B 11L 08-02

## agent/services/tsdbs/timescaledb (1 files, 490B)
- index.md | 490B 12L 08-02

## agent/services/tsdbs/victoriametrics (3 files, 2.7K)
- docker-compose.yml | 701B 22L 12-29
- index.md | 890B 18L 08-02
- Makefile | 1.2K 26L 12-29

## agent/services/vcses (2 files, 289B)
- index.md | 48B 3L 08-02
- Makefile | 241B 9L 12-28

## agent/services/vectordbs (1 files, 245B)
- Makefile | 245B 9L 12-28

## agent/services/vectordbs/qdrant (2 files, 1.5K)
- docker-compose.yml | 500B 19L 12-29
- Makefile | 998B 27L 12-28

## agent/services/visualizers (2 files, 1.3K)
- index.md | 1.0K 30L 08-02
- Makefile | 247B 9L 12-28

## agent/services/visualizers/chronograf (1 files, 38B)
- index.md | 38B 3L 08-02

## agent/services/visualizers/grafana (3 files, 3.5K)
- docker-compose.yml | 1.9K 45L 12-29
- index.md | 575B 13L 08-02
- Makefile | 1.1K 27L 12-28

## agent/services/visualizers/kibana (1 files, 30B)
- index.md | 30B 3L 08-02

## agent/services/visualizers/openobserve (1 files, 40B)
- index.md | 40B 3L 08-02

## agent/services/visualizers/perses (1 files, 30B)
- index.md | 30B 3L 08-02

## agent/services/visualizers/signoz (1 files, 30B)
- index.md | 30B 3L 08-02

## agent/tests/javascript (1 files, 5.6K)
- TestOpenclawRouting.test.mjs | 5.6K 169L 12-29

## agent/tests/python (1 files, 5.5K)
- TestMagentHarness.py | 5.5K 154L 12-29 | cli; cls:_MockHarnessService(5m),TestMagentHarness(3m)

## agent/tests/python/mxy/agent/core (5 files, 78.9K)
- TestClusterSyncer.py | 14.6K 382L 12-29 | cli; cls:TestClusterSyncer(12m)
- TestEnvInstantiator.py | 10.6K 250L 12-29 | cli; cls:TestEnvInstantiator(8m)
- TestHostPaths.py | 10.8K 264L 12-29 | cli; cls:TestHostPaths(15m)
- TestNodeOrchestrator.py | 31.3K 750L 12-29 | cli; cls:TestNodeOrchestrator(15m)
- TestSecretStore.py | 11.7K 273L 12-29 | cli; cls:TestSecretStore(11m)

## agent/tests/python/mxy/agent/hardware (3 files, 22.0K)
- TestComputeNode.py | 6.7K 183L 12-28 | cli; cls:TestComputeNode(6m)
- TestDevice.py | 2.7K 82L 12-28 | cli; cls:TestDevice(5m)
- TestHardwareRegistry.py | 12.5K 290L 12-29 | cli; cls:TestHardwareRegistry(9m)

## agent/tests/python/mxy/agent/services (2 files, 14.0K)
- TestHarnessService.py | 6.5K 171L 12-29 | cli; cls:_FakeRunner(3m),TestHarnessService(4m)
- TestServiceProbe.py | 7.6K 201L 12-29 | cli; cls:TestServiceProbe(8m)

## agent/tests/python/mxy/agent/taxonomy (3 files, 28.9K)
- TestClusterPlanner.py | 14.0K 353L 12-29 | cli; cls:TestClusterPlanner(8m)
- TestDocCompiler.py | 7.3K 182L 12-29 | cli; cls:TestDocCompiler(7m)
- TestServiceCatalog.py | 7.6K 183L 12-28 | cli; cls:TestServiceCatalog(8m)

## agent/tmp (14 files, 3.30M)
- DOCS.files | 386B bin 12-29
- docs.txt | 144.4K 3150L 12-29
- docs2.txt | 153.7K 2766L 12-29
- flow.dot | 5.0K 143L 12-29
- flow.pdf | 60.8K bin 12-29
- flow.png | 1.24M bin 12-29
- flow.svg | 30.4K bin 12-29
- metaclaw.txt | 237.8K 6000L 12-29
- metaclaw2.txt | 276.9K 6283L 12-29
- metaclaw3.txt | 248.4K 6172L 12-29
- metaclaw4.txt | 278.7K 6472L 12-29
- metaclaw5.txt | 290.1K 6172L 12-29
- metaclaw6.txt | 64.8K 1609L 12-29
- workspace.txt | 322.3K 5835L 12-29

---

## Project: audio

Source: audio/docs/INVENTORY.md

## audio (5 files, 20.1K)
- .gitignore | 1.3K 79L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 7.6K 138L 12-26
- project.json | 207B 13L 12-26 | json:dict(name,port,style,+1)
- README.md | 549B 21L 12-27

## audio/bin (13 files, 107.7K)
- audio_live.py | 9.4K 278L 12-27 | cli; fn:buildParser,build_parser,buildPortal,+4
- bundle_analysis.py | 5.7K 184L 12-26 | cli; fn:buildParser,build_parser,runCli,+2
- bundle_meeting_metas.py | 6.1K 206L 12-26 | cli; fn:inferCollectionFromPaths,infer_collection_from_paths,buildParser,+4
- bundle_summaries.py | 1.7K 54L 12-26 | cli; fn:buildParser,build_parser,runCli,+2
- clean_interview_audio.py | 7.5K 218L 12-26 | cli; fn:buildParser,build_parser,runCli,+2
- export_corpus_queue.py | 26.2K 723L 12-26 | cli; fn:buildParser,build_parser,runCli,+2
- import_recordings.py | 6.6K 210L 12-26 | cli; fn:resolveTargetSlug,resolve_target_slug,buildParser,+4
- migrate_audio_layout.py | 3.6K 119L 12-26 | cli; fn:buildParser,build_parser,runCli,+2
- prep_interview_audio.py | 6.7K 212L 12-26 | cli; fn:buildParser,build_parser,formatWorkspaceReceiptPath,+6
- render_conversation_html.py | 5.3K 173L 12-26 | cli; fn:buildParser,build_parser,runCli,+2
- resolve_speakers.py | 11.5K 343L 12-26 | cli; fn:buildParser,build_parser,runCli,+2
- reversion_audio.py | 4.4K 146L 12-26 | cli; fn:purgeVersionedSummaries,purge_versioned_summaries,buildParser,+4
- run_meetings_pipeline.py | 13.0K 379L 12-26 | cli; fn:resolveWorkspacePython,resolve_workspace_python,buildParser,+4

## audio/data (4 files, 133.1K)
- .gitignore | 63B 4L 12-18
- audiox_defaults.json | 1000B 46L 12-26 | json:dict(schemaVersion,defaultProject,defaultCollection,+7)
- chunk_prompt_templates.md | 2.3K 35L 12-17
- prompts_catalog.json | 129.8K 448L 12-27 | json:dict(schema_version,catalog_sha12,prompts,+2)

## audio/docs (8 files, 229.3K)
- AGENTS.md | 3.4K 52L 12-26
- CHANGELOG.md | 17.4K 296L 12-18
- CLI.md | 13.6K 258L 12-26
- DECISIONS.md | 3.6K 63L 12-06
- DESIGN.md | 9.2K 144L 12-26
- IMPLEMENTATION.md | 1.4K 25L 12-26
- INTERFACE.md | 179.5K 1448L 12-27
- ROADMAP.md | 1.1K 23L 12-26

## audio/lib/javascript/mxy/audio (18 files, 368.1K)
- AudioxBridgeClient.js | 6.5K 204L 12-26 | ✓test; cls:AudioxBridgeClient(5m:ping,syncSymlinks,prepareAudio,isFreshProgressPayload,waitForFfmpegCompletion)
- AudioxConfig.js | 19.9K 536L 12-26 | ✓test; cls:AudioxConfig(10m:formatVersionedFilename,formatDetailsFilename,formatUnversionedDetailsFilename,formatRollupDetailsFilename,formatSynthesisPartialFilename,formatResumeBundleFilename,resolveMaxItemsForBatchMode,mergeDirectoryContext,+2); fn:rawJsonObjIsObject
- AudioxItemInspector.js | 26.1K 595L 12-26 | ✓test; cls:AudioxItemInspector(16m:classifyItemFiles,inspectItemDir,scanCollectionItems,filterBatchQueue,setItemArchived,readItemContext,readItemProposedContext,writeItemProposedContext,+8)
- AudioxProjectCatalog.js | 30.0K 750L 12-26 | ✓test; cls:AudioxProjectCatalog(16m:tryGetDirectory,hasFile,inspectPickedHandle,detectProjectVersion,loadProjectDescriptor,classifyRollupFilename,deriveRollupDetailsFilename,deriveRollupActionsFilename,+8)
- BatchAndRollupRunner.js | 22.5K 609L 12-26 | ✓test; cls:BatchAndRollupRunner(4m:resolveParseOptionsForMode,runBatchQueue,runRollupBundle,harvestLastTurn)
- BatchCaptureParser.js | 12.9K 316L 12-10 | ✓test; cls:BatchCaptureParser(16m:generateHexToken,armTurn1OneTimePad,verifyTurn1PadEcho,extractPackEofSentinel,verifyPackEofEcho,formatPackFilename,selectNextPack,fuseContextAndSummary,+8)
- ChunkMetadataParser.js | 24.6K 654L 12-26 | ✓test; cls:ChunkMetadataParser(22m:formatCumulativeMMSS,parseChunkFilename,parseVersionedArtifactFilename,extractTimestampRangeFromMarkdown,extractLastTimestampFromMarkdown,normalizeChunkTranscriptTimestamps,isNoFurtherSpeechNotice,inferChunkPartIndexFromTranscript,+14)
- GeminiDomRunner.js | 26.1K 550L 12-26 | ✓test; cls:GeminiDomRunner(4m:getMainWorldUnthrottler,getInPageRunner,pageRunner,sendToTab)
- GeminiTurnCoordinator.js | 21.7K 635L 12-26 | ✓test; cls:GeminiTurnCoordinator(16m:createEmptyBatchSession,resetBatchSession,sleepCancellable,formatLockedTabLabel,getNewChatUrl,resolveLockedTab,navigateFreshChat,verifyOrSelectModel,+8)
- ItemSynthesisStore.js | 19.5K 487L 12-26 | ✓test; cls:ItemSynthesisStore(11m:stripJsonlAndIndexBlocks,promoteLegacySummaryToAnalysis,writeItemProposedContext,readItemAnalysis,readItemSummary,readFusedAnalysisPayload,refreshExistingConversations,writeAnalysisOnly,+3)
- LayerEpochStamper.js | 26.7K 688L 12-26 | ✓test; cls:LayerEpochStamper(15m:sha256Hex,computePromptSha12,parseLayerAHeader,parseLayerBHeader,isLegacyLayerASummary,promoteLegacySummaryToAnalysis,formatLayerAHeaderLines,formatLayerBHeaderLines,+7)
- PromptBuilder.js | 23.6K 398L 12-26 | ✓test; cls:PromptBuilder(14m:resolvePromptGearPrefix,buildSecurityGuardClause,buildSymmetricFactCheckCharter,buildForensicSummarySpecBullets,buildExecutiveBriefSpecBullets,buildDetailsSpecBullets,buildActionsSpecBullets,isRestaurantSuppressActive,+6)
- RecordsJsonlSanitizer.js | 16.8K 478L 12-27 | ✓test; cls:RecordsJsonlSanitizer(9m:buildPromptSchemaInstructions,normalizePrivacyTier,normalizePersonRecord,normalizeMemOrStoryRecord,scrubText,normalizeTopicField,sanitizeSingleRecord,sanitizeRecordsJsonlBlocks,+1)
- SingleItemPipelineRunner.js | 29.9K 878L 12-26 | ✓test; cls:SingleItemPipelineRunner(11m:transcriptionChatState,transcriptionChatOpenedForKey,resetChatKeys,resetSynthesisChatKey,hydrateItemDiskState,computeResumeOptions,areAllChunksTranscribed,persistIncrementalTranscript,+3)
- SynthesisOutputParser.js | 21.5K 557L 12-10 | ✓test; cls:SynthesisOutputParser(9m:classifyArtifactLeaf,scrubFounderAndCurrencyText,sanitizeZeroJsonlBrief,extractProposedContextBlock,sanitizeQaIndexBlocks,resolveStampConfig,parseMultiFileOutput,parseRollupFileOutput,+1)
- SynthesisPromptCatalog.js | 17.6K 308L 12-26 | ✓test; cls:SynthesisPromptCatalog(15m:hasInlineBackticks,buildThinkingAndHygieneRules,buildLosslessSignalLaws,buildSymmetricFactCheckCharter,buildPrimerScopeClause,buildLayerAMetadataRule,buildLayerBMetadataRule,buildProposedContextInstructions,+7)
- TranscriptionSessionTracker.js | 9.9K 273L 12-26 | ✓test; cls:TranscriptionSessionTracker(7m:createEmptyState,estimateChunkTokens,reset,canReuseChatForSynthesis,prepareChunkTurn,recordTurnUsage,evaluateChunkTurnOutput)
- TurnHarvestCoordinator.js | 12.5K 342L 12-26 | ✓test; cls:TurnHarvestCoordinator(3m:resolveParseOptionsForMode,persistParsedBatchItem,harvestLastTurn)

## audio/lib/javascript/mxy/core/chromex (30 files, 742.3K)
- AlternatePickerAdapter.js | 71.7K 747L 12-26 | ✓vendored-test; cls:AlternatePickerAdapter
- CdpTabKeepAwake.js | 57.0K 749L 12-26 | ✓vendored-test; cls:CdpTabKeepAwake; fn:installCdpTabKeepAwakeRouter
- DomFileChipHelper.js | 26.0K 312L 12-26 | ✓vendored-test; cls:DomFileChipHelper
- FlightEventRingBuffer.js | 6.1K 161L 12-26 | ✓vendored-test; cls:FlightEventRingBuffer
- FsHandleStore.js | 5.6K 170L 12-26 | ✓vendored-test; cls:FsHandleStore
- GeminiAccountIdentity.js | 11.0K 231L 12-26 | ✓vendored-test; cls:GeminiAccountIdentity; fn:extractVerifiedAccountIdentity,buildAccountScopedGeminiUrl
- GeminiComposerUploader.js | 80.0K 490L 12-26 | ✓vendored-test; cls:GeminiComposerUploader
- GeminiMainWorldKernel.js | 25.3K 406L 12-26 | ✓vendored-test; cls:GeminiMainWorldKernel
- GeminiModalAndPickerRuntime.js | 62.2K 709L 12-26 | ✓vendored-test; cls:GeminiModalAndPickerRuntime
- GeminiModelCatalogScraper.js | 18.1K 335L 12-26 | ✓vendored-test; cls:GeminiModelCatalogScraper
- GeminiPageRuntime.js | 17.6K 303L 12-26 | ✓vendored-test; cls:GeminiPageRuntime
- GeminiPickerAndIdentity.js | 15.2K 233L 12-26 | ✓vendored-test; cls:GeminiPickerAndIdentity
- GeminiSidebarController.js | 13.8K 227L 12-26 | ✓vendored-test; cls:GeminiSidebarController
- GeminiStreamAndStopRuntime.js | 55.4K 472L 12-26 | ✓vendored-test; cls:GeminiStreamAndStopRuntime
- GeminiUiAnomalySerializer.js | 17.2K 274L 12-26 | ✓vendored-test; cls:GeminiUiAnomalySerializer; fn:serializeUiAnomalySnapshot
- GeminiUsageScraper.js | 19.5K 467L 12-26 | ✓vendored-test; cls:GeminiUsageScraper
- GemMenuPopoverAdapter.js | 14.4K 229L 12-26 | ✓vendored-test; cls:GemMenuPopoverAdapter
- HumanPaceClock.js | 7.8K 172L 12-26 | ✓vendored-test; cls:HumanPaceClock
- KvPossessionLedger.js | 34.3K 752L 12-26 | ✓vendored-test; cls:KvPossessionLedger
- PeriodicTablePickerGuard.js | 13.5K 248L 12-26 | ✓vendored-test; cls:PeriodicTablePickerGuard
- PickerClosedPillResolver.js | 35.6K 608L 12-26 | ✓vendored-test; cls:PickerClosedPillResolver
- PickerSubmenuHelper.js | 17.4K 312L 12-26 | ✓vendored-test; cls:PickerSubmenuHelper
- PromptAttachmentGuard.js | 30.2K 743L 12-26 | ✓vendored-test; cls:PromptAttachmentGuard
- SafeTabSpawner.js | 20.0K 470L 12-26 | ✓vendored-test; cls:SafeTabSpawner
- TabIpcBreaker.js | 9.9K 221L 12-26 | ✓vendored-test; cls:TabIpcBreaker
- TabSidePanelRouter.js | 13.1K 401L 12-26 | ✓vendored-test; cls:TabSidePanelRouter
- ThinkingIdleGuard.js | 8.8K 233L 12-26 | ✓vendored-test; cls:ThinkingIdleGuard
- UploadSpinnerTimeoutHelper.js | 11.3K 178L 12-26 | ✓vendored-test; cls:UploadSpinnerTimeoutHelper
- WebTurnReadinessMonitor.js | 17.6K 492L 12-26 | ✓vendored-test; cls:WebTurnReadinessMonitor
- WorkerTimer.js | 6.8K 219L 12-26 | ✓vendored-test; cls:WorkerTimer

## audio/lib/javascript/mxy/core/markdown (1 files, 10.6K)
- MarkdownFenceCodec.js | 10.6K 293L 12-26 | ✓vendored-test; cls:MarkdownFenceCodec

## audio/lib/javascript/mxy/core/prompts (1 files, 12.9K)
- PromptCatalog.js | 12.9K 373L 12-26 | ✓vendored-test; cls:PromptCatalog

## audio/lib/python/mxy/audio (1 files, 1.3K)
- __init__.py | 1.3K 42L 12-26

## audio/lib/python/mxy/audio/chunk (10 files, 186.6K)
- __init__.py | 533B 16L 12-26
- AudioChunkPlanner.py | 21.9K 559L 12-13 | ✓test; cls:AudioChunkPlanner(9m:buildAfChain,resolveProfileTimeline,resolveChunkFilterSpec,chunkSecondsFromMinutes,formatHhmmss,formatCumulativeMmss,formatPartChunkFilename,buildChunkMetadata,+1)
- AudioxBridgeHandler.py | 21.2K 575L 12-26 | ✓test; cls:AudioxBridgeHandler(6m:createServer,log_message,isAllowedOrigin,do_OPTIONS,do_GET,do_POST)
- ChunkPromptRenderer.py | 18.7K 491L 12-26 | ✓test; cls:ChunkPromptRenderer(13m:formatContextPackName,normalizeModelOption,normalizeGearOption,formatSlashHeader,computeClipCheckpoints,extractProperNounHints,cleanUtteranceLine,extractPreviousCarry,+5)
- ChunkTimestampNormalizer.py | 18.4K 481L 12-23 | ✓test; cls:ChunkTimestampNormalizer(12m:parseSeconds,formatTimestamp,formatClipTimestamp,canonicalizeSpeaker,cleanPayload,resolveBounds,computeShiftOffset,normalizeMarkdown,+4)
- ChunkTranscriptPostHook.py | 27.9K 658L 12-26 | ✓test; cls:ChunkTranscriptPostHook(11m:parseTimestampSeconds,parseChunkDescriptor,collectSpeakerRoster,normalizeChunkMarkdown,mergeContinuationLines,isChunkTruncated,buildContinuationUpdate,stitchCompleteTranscript,+3)
- ChunkTranscriptRepairer.py | 12.3K 311L 12-26 | ✓test; cls:ChunkTranscriptRepairer(5m:stitchCompleteTranscript,assembleConversationIfEligible,discoverRepairItemDirs,repairItemDir,repairProjectTimestamps)
- ChunkWaveManifestBuilder.py | 25.1K 604L 12-26 | ✓test; cls:ChunkWaveManifestBuilder(11m:buildRawFileSpec,discoverPendingItems,ensureItemChunks,isRestaurantActive,computeCheckpoints,extractProperNounHints,resolveTranscribedChunk,extractPreviousChunkCarry,+3)
- ChunkWavePacker.py | 11.8K 316L 12-26 | ✓test; cls:ChunkWavePacker(5m:buildRawFileSpec,chunkDurationSec,partitionWaveChunks,buildWaveSprintDict,emitItemWaves)
- FfmpegChunkEngine.py | 28.9K 729L 12-26 | ✓test; cls:FfmpegChunkEngine(9m:getJobStatus,waitForJob,getDurationSeconds,probeChunkDuration,ensureChunkDurations,writeProgress,runFfmpegWithProgress,processAudioFile,+1)

## audio/lib/python/mxy/audio/core (10 files, 147.6K)
- __init__.py | 532B 16L 12-26
- AudioRecordingCleaner.py | 21.7K 588L 12-26 | ✓test; cls:AudioRecordingCleaner(9m:isPartialFilename,isProtectedFilename,isRemovableIntermediate,inspectRecordingDir,cleanRecordingDir,discoverRecordingDirs,cleanTargets,retireLegacyExtension,+1)
- AudioxLayoutMigrator.py | 28.7K 657L 12-27 | ✓test; cls:AudioxLayoutMigrator(7m:slugifyTitle,deriveYoutubeFolderName,splitCombinedSynthesisText,splitYoutubeMarkdown,buildDefaultHcipProjectConfig,reversionSyntheses,migrateProject)
- AudioxProjectConfig.py | 15.3K 407L 12-26 | ✓test; cls:AudioxProjectConfig(10m:loadEngineDefaults,normalizeAttachmentSpec,loadProjectConfig,extractVersionInt,detectProjectVersion,hydratePattern,toSafeUploadName,resolveContextAttachments,+2)
- AudioxWorkspacePaths.py | 10.4K 245L 12-26 | ✓test; cls:AudioxWorkspacePaths(16m:resolveLexicalContainedPath,domainDataDir,defaultAudioxRoot,legacyAudioRoot,legacyYoutubeRoot,defaultAudioRoot,meetingsCollectionDir,collectionDir,+8)
- ContextAttachmentResolver.py | 11.3K 309L 12-26 | ✓test; cls:ContextAttachmentResolver(4m:normalizeAttachmentSpec,hydratePattern,toSafeUploadName,resolveContextAttachments)
- LegacyArtifactRetirer.py | 6.9K 186L 12-26 | ✓test; cls:LegacyArtifactRetirer(4m:hasActiveJsModules,removePathTree,retireLegacyExtension,retireTopLevelShims)
- RecorderImportStager.py | 23.3K 584L 12-26 | ✓test; cls:RecorderImportStager(9m:computeFileSha256,slugifyTitle,probeMediaMeta,deriveEdmontonTimestamp,discoverSources,matchSpeakers,renderContextMd,stageCandidate,+1)
- RecorderMediaProber.py | 14.6K 374L 12-13 | ✓test; cls:RecorderMediaProber(5m:computeFileSha256,slugifyTitle,probeMediaMeta,deriveEdmontonTimestamp,discoverSources)
- SymlinkMaintainer.py | 14.8K 403L 12-13 | ✓test; cls:SymlinkMaintainer(8m:parseLayerBVersion,listConversationVersions,resolveLayerBPath,resolveActiveLayerBPath,findHighestCompleteVersion,syncItemSymlink,syncRollupSymlinks,syncTree)

## audio/lib/python/mxy/audio/corpus (22 files, 336.7K)
- __init__.py | 994B 23L 12-26
- AnalysisRollupBundler.py | 19.1K 513L 12-26 | ✓test; cls:AnalysisRollupBundler(11m:resolveBundleKind,normalizeYmdBound,extractItemDateYmd,formatIsoDate,isLegacyLayerASummary,extractAnalysisSection1,resolveExplicitItemPath,discoverCandidates,+3)
- BridgeWaveClient.py | 8.5K 226L 12-26 | ✓test; cls:BridgeWaveClient(6m:buildHeaders,isLoopbackUrl,buildOpener,resolvePackName,postJson,stageWave)
- ChainLockRecoverer.py | 20.9K 562L 12-26 | ✓test; cls:ChainLockRecoverer(8m:countCommittedOutputs,isWaveSatisfiedOnDisk,findActiveWave,lookupSprintLedger,lookupComposerQueueItem,inspectQueueState,recoverQueueFile,buildStatusSummary)
- ConversationAssembler.py | 14.3K 387L 12-26 | ✓test; cls:ConversationAssembler(7m:formatContextSection,isLegacyLayerASummary,discoverTargetVersions,assembleItemVersion,assembleItemDir,discoverItemDirs,assembleTree)
- CorpusJsonlSanitizer.py | 11.9K 317L 12-13 | ✓test; cls:CorpusJsonlSanitizer(8m:computeSha12,scrubScalarText,hasForbiddenSummaryBlock,parseHeaderMeta,sanitizeRecordsJsonl,sanitizeQaAndGemsBlocks,verifyZeroJsonlSummary,buildStandaloneSummary)
- CorpusLayerPostHook.py | 25.8K 673L 12-26 | ✓test; cls:CorpusLayerPostHook(12m:computeSha12,scrubScalarText,sanitizeRecordsJsonl,sanitizeQaAndGemsBlocks,verifyZeroJsonlSummary,buildStandaloneSummary,stampLayerAMarkdown,stampLayerBMarkdown,+4)
- MeetingMetaBundler.py | 18.2K 484L 12-26 | ✓test; cls:MeetingMetaBundler(4m:inspectRecordingDir,collectMeetingEntries,renderBundleMarkdown,bundleToFile)
- MeetingPipelineChainer.py | 28.7K 696L 12-26 | ✓test; cls:MeetingPipelineChainer(10m:resolveWorkspacePython,queueStatePath,inspectMeetingItems,measureInducedContext,buildPipelinePlan,finalizePipeline,startPipeline,advancePipeline,+2)
- MeetingStageScanner.py | 8.1K 198L 12-26 | ✓test; cls:MeetingStageScanner(6m:formatRel,hasValidLayerA,hasValidLayerB,classifyItemDir,inspectMeetingItems,measureInducedContext)
- MeetingWavePacker.py | 23.7K 610L 12-26 | ✓test; cls:MeetingWavePacker(14m:formatRel,formatContextPackName,resolveSynthesisTierSpec,hasValidLayerA,hasValidLayerB,inspectMeetingItems,measureInducedContext,resolvePhaseContextFiles,+6)
- PipelineFinalizer.py | 8.2K 211L 12-26 | ✓test; cls:PipelineFinalizer(5m:resolveWorkspacePython,runCorpusIndexScript,buildTranscribeOnlyFinalization,finalizePipeline,getPipelineStatus)
- PipelinePreflight.py | 10.5K 281L 12-26 | ✓test; cls:PipelinePreflight(4m:runTimestampRepair,partitionSynthesisItems,renderDeferredTable,formatRepairSummary)
- ReadinessAuditor.py | 14.5K 386L 12-26 | ✓test; cls:ReadinessAuditor(5m:normalizeCollections,resolveCollectionDirs,inspectItem,auditCollections,renderStatusTable)
- ReadinessTableFormatter.py | 15.8K 404L 12-26 | ✓test; cls:ReadinessTableFormatter(7m:classifyDisplayStage,resolveNextCommand,truncateCell,formatItemRow,wrapBannerLines,renderReadinessReport,renderPipelineStatus)
- RollupMarkdownRenderer.py | 15.5K 414L 12-13 | ✓test; cls:RollupMarkdownRenderer(9m:resolveBundleKind,normalizeYmdBound,extractItemDateYmd,formatIsoDate,hasHeaderKey,isLegacyLayerASummary,extractAnalysisSection1,renderRollupMarkdown,+1)
- SpeakerAuditor.py | 19.5K 408L 12-26 | ✓test; cls:SpeakerAuditor(11m:canonicalizeName,isUnknownSpeaker,parseTranscriptTurns,selectSampleExchanges,extractCandidateHints,inspectItem,auditCollections,inferAutoContextItem,+3)
- SpeakerContextInferrer.py | 21.3K 503L 12-26 | ✓test; cls:SpeakerContextInferrer(9m:isCandidatePerson,extractSlugCandidates,extractMarkdownCandidates,loadProjectRoster,extractCandidateHints,samePerson,inferTwoUnknownOrder,inferAutoContextItem,+1)
- SpeakerInteractivePrompt.py | 5.7K 153L 12-18 | ✓test; cls:SpeakerInteractivePrompt(4m:formatItemHeader,formatSampleLines,promptSingleUnknown,runInteractive)
- SpeakerPatcher.py | 22.6K 594L 12-26 | ✓test; cls:SpeakerPatcher(10m:parseMapSpecs,resolveItemMappings,rewriteTranscriptMarkdown,upsertContextSpeakers,patchItem,applyMappings,applyTriage,runInteractive,+2)
- SpeakerTriage.py | 20.1K 536L 12-26 | ✓test; cls:SpeakerTriage(6m:isMetadataNoise,filterCandidateNames,extractContextCandidates,exportTriage,loadResolutionMap,applyTriage)
- SummaryRollupBundler.py | 2.7K 77L 12-13 | ✓test; cls:SummaryRollupBundler(2m:discoverCandidates,bundleToFile)

## audio/lib/python/mxy/audio/live (6 files, 93.4K)
- __init__.py | 536B 16L 12-26
- LiveAsrNormalizer.py | 8.2K 225L 12-13 | ✓test; cls:LiveAsrNormalizer(5m:mockAsrAdapter,inferChunkExtension,decodeChunkedStream,normalizeAsrSegments,buildMultipartRequest)
- LiveTranscriptAppender.py | 22.5K 602L 12-26 | ✓test; cls:LiveTranscriptAppender(12m:sanitizeSlug,formatTimestamp,parseTimestamp,scrubText,startSession,readState,listSessions,appendTurns,+4)
- MetaudioLiveServer.py | 19.2K 513L 12-13 | ✓test; cls:MetaudioLiveServer(11m:mockAsrAdapter,inferChunkExtension,decodeChunkedStream,normalizeAsrSegments,startSession,stopSession,getStatus,addBookmark,+3)
- MetaudioWebPortal.py | 23.1K 643L 12-26 | ✓test; cls:MetaudioWebPortal(7m:buildDefaultPolicy,issueTriggerToken,rewriteBorgAlias,authenticateLiveRequest,dispatchLiveApi,dispatchRequest,createHttpServer)
- WarmKvVoiceCopilot.py | 20.0K 527L 12-26 | ✓test; cls:WarmKvVoiceCopilot(9m:computePrefixHash,scrubSpokenText,mockTtsWav,mockChatAdapter,discoverProjectContextFiles,loadPinnedPrefix,buildMessages,synthesizeSpeech,+1)

## audio/lib/python/mxy/audio/render (6 files, 89.4K)
- __init__.py | 538B 16L 12-26
- ConversationDomBuilder.py | 23.1K 612L 12-13 | ✓test; cls:ConversationDomBuilder(9m:renderInline,buildSectionTree,computeSectionMetrics,speakerColorClass,renderListGroups,renderLeafBlock,renderSectionNode,renderTocNodes,+1)
- ConversationHtmlRenderer.py | 14.8K 402L 12-26 | ✓test; cls:ConversationHtmlRenderer(11m:parseTimestampSeconds,resolveNearestTurnSecond,stripSingleMatchedBackticks,renderInline,splitTableRow,parseMarkdownBlocks,buildSectionTree,renderMarkdownToHtml,+3)
- ConversationHtmlTheme.py | 23.3K 452L 12-13 | ✓test; cls:ConversationHtmlTheme(8m:buildElement,expandTags,renderThemeVariablesCss,renderLayoutChromeCss,renderSectionCardCss,renderContentCss,renderClientScript,buildShellTemplate)
- ConversationMarkdownParser.py | 18.8K 514L 12-13 | ✓test; cls:ConversationMarkdownParser(5m:parseTimestampSeconds,resolveNearestTurnSecond,stripSingleMatchedBackticks,splitTableRow,parseMarkdownBlocks)
- ConversationSectionLayout.py | 8.8K 222L 12-13 | ✓test; cls:ConversationSectionLayout(5m:classifyPillar,shouldExpandSection,annotateSectionRoots,computeNodeMetrics,computeTreeMetrics)

## audio/tests/javascript/mxy/audio (18 files, 167.4K)
- TestAudioxBridgeClient.js | 3.3K 105L 12-26
- TestAudioxConfig.js | 4.4K 91L 12-26
- TestAudioxItemInspector.js | 10.1K 266L 12-26
- TestAudioxProjectCatalog.js | 9.6K 280L 12-26
- TestBatchAndRollupRunner.js | 20.1K 599L 12-26 | cls:MemDir
- TestBatchCaptureParser.js | 8.3K 217L 12-26
- TestChunkMetadataParser.js | 6.6K 181L 12-26
- TestGeminiDomRunner.js | 13.2K 435L 12-26
- TestGeminiTurnCoordinator.js | 11.9K 419L 12-26
- TestItemSynthesisStore.js | 6.8K 183L 12-26
- TestLayerEpochStamper.js | 8.8K 223L 12-26
- TestPromptBuilder.js | 10.7K 259L 12-26
- TestRecordsJsonlSanitizer.js | 7.3K 147L 12-27
- TestSingleItemPipelineRunner.js | 20.3K 628L 12-26
- TestSynthesisOutputParser.js | 5.6K 142L 12-26
- TestSynthesisPromptCatalog.js | 9.4K 208L 12-26
- TestTranscriptionSessionTracker.js | 3.3K 94L 12-26
- TestTurnHarvestCoordinator.js | 7.7K 243L 12-26

## audio/tests/python/mxy/audio/chunk (9 files, 138.0K)
- TestAudioChunkPlanner.py | 9.9K 246L 12-26 | cli; cls:TestAudioChunkPlanner(8m)
- TestAudioxBridgeHandler.py | 20.2K 496L 12-26 | cli; cls:_SingleChunkPopen(2m),TestAudioxBridgeHandler(6m)
- TestChunkPromptRenderer.py | 10.3K 243L 12-26 | cli; cls:TestChunkPromptRenderer(10m)
- TestChunkTimestampNormalizer.py | 11.1K 254L 12-26 | cli; cls:TestChunkTimestampNormalizer(11m)
- TestChunkTranscriptPostHook.py | 18.0K 414L 12-26 | cli; cls:TestChunkTranscriptPostHook(8m)
- TestChunkTranscriptRepairer.py | 8.8K 197L 12-26 | cli; cls:TestChunkTranscriptRepairer(5m)
- TestChunkWaveManifestBuilder.py | 32.9K 747L 12-26 | cli; cls:_StubPopen(2m),TestChunkWaveManifestBuilder(18m)
- TestChunkWavePacker.py | 11.1K 263L 12-26 | cli; cls:TestChunkWavePacker(8m)
- TestFfmpegChunkEngine.py | 15.7K 363L 12-26 | cli; cls:_FakePopen(2m),TestFfmpegChunkEngine(8m)

## audio/tests/python/mxy/audio/core (9 files, 80.8K)
- TestAudioRecordingCleaner.py | 15.6K 362L 12-26 | cli; cls:TestAudioRecordingCleaner(6m)
- TestAudioxLayoutMigrator.py | 8.0K 191L 12-26 | cli; cls:TestAudioxLayoutMigrator(3m)
- TestAudioxProjectConfig.py | 14.3K 365L 12-26 | cli; cls:TestAudioxProjectConfig(9m)
- TestAudioxWorkspacePaths.py | 7.6K 191L 12-26 | cli; cls:TestAudioxWorkspacePaths(4m)
- TestContextAttachmentResolver.py | 8.4K 209L 12-26 | cli; cls:TestContextAttachmentResolver(6m)
- TestLegacyArtifactRetirer.py | 5.8K 127L 12-26 | cli; cls:TestLegacyArtifactRetirer(5m)
- TestRecorderImportStager.py | 10.9K 283L 12-26 | cli; cls:TestRecorderImportStager(4m)
- TestRecorderMediaProber.py | 5.1K 135L 12-26 | cli; cls:TestRecorderMediaProber(3m)
- TestSymlinkMaintainer.py | 5.0K 123L 12-26 | cli; cls:TestSymlinkMaintainer(4m)

## audio/tests/python/mxy/audio/corpus (21 files, 264.3K)
- TestAnalysisRollupBundler.py | 8.5K 200L 12-26 | cli; cls:TestAnalysisRollupBundler(4m)
- TestBridgeWaveClient.py | 10.8K 282L 12-26 | cli; cls:_FakeHttpResponse(3m),TestBridgeWaveClient(7m)
- TestChainLockRecoverer.py | 17.8K 430L 12-26 | cli; cls:TestChainLockRecoverer(13m)
- TestConversationAssembler.py | 9.1K 226L 12-26 | cli; cls:TestConversationAssembler(4m)
- TestCorpusJsonlSanitizer.py | 5.5K 126L 12-26 | cli; cls:TestCorpusJsonlSanitizer(4m)
- TestCorpusLayerPostHook.py | 10.7K 272L 12-26 | cli; cls:TestCorpusLayerPostHook(7m)
- TestMeetingMetaBundler.py | 11.7K 292L 12-26 | cli; cls:TestMeetingMetaBundler(4m)
- TestMeetingPipelineChainer.py | 37.8K 749L 12-26 | cli; cls:TestMeetingPipelineChainer(20m)
- TestMeetingStageScanner.py | 6.8K 169L 12-26 | cli; cls:TestMeetingStageScanner(6m)
- TestMeetingWavePacker.py | 11.8K 263L 12-26 | cli; cls:TestMeetingWavePacker(8m)
- TestPipelineFinalizer.py | 8.9K 217L 12-26 | cli; cls:TestPipelineFinalizer(8m)
- TestPipelinePreflight.py | 12.3K 313L 12-26 | cli; cls:TestPipelinePreflight(7m)
- TestReadinessAuditor.py | 25.9K 612L 12-26 | cli; cls:TestReadinessAuditor(10m)
- TestReadinessTableFormatter.py | 9.9K 250L 12-26 | cli; cls:TestReadinessTableFormatter(5m)
- TestRollupMarkdownRenderer.py | 4.5K 115L 12-26 | cli; cls:TestRollupMarkdownRenderer(3m)
- TestSpeakerAuditor.py | 24.8K 604L 12-26 | cli; cls:TestSpeakerAuditor(16m)
- TestSpeakerContextInferrer.py | 7.5K 186L 12-26 | cli; cls:TestSpeakerContextInferrer(10m)
- TestSpeakerInteractivePrompt.py | 6.0K 154L 12-26 | cli; cls:TestSpeakerInteractivePrompt(4m)
- TestSpeakerPatcher.py | 15.2K 394L 12-26 | cli; cls:TestSpeakerPatcher(10m)
- TestSpeakerTriage.py | 10.9K 258L 12-26 | cli; cls:TestSpeakerTriage(7m)
- TestSummaryRollupBundler.py | 7.8K 188L 12-26 | cli; cls:TestSummaryRollupBundler(3m)

## audio/tests/python/mxy/audio/live (5 files, 62.8K)
- TestLiveAsrNormalizer.py | 4.2K 121L 12-26 | cli; cls:TestLiveAsrNormalizer(4m)
- TestLiveTranscriptAppender.py | 10.8K 281L 12-26 | cli; cls:_StepClock(0m),TestLiveTranscriptAppender(7m)
- TestMetaudioLiveServer.py | 11.7K 305L 12-26 | cli; cls:_FakeClock(0m),TestMetaudioLiveServer(9m)
- TestMetaudioWebPortal.py | 19.6K 537L 12-27 | cli; cls:_StepClock(0m),TestMetaudioWebPortal(10m)
- TestWarmKvVoiceCopilot.py | 16.6K 435L 12-26 | cli; cls:_StepClock(0m),TestWarmKvVoiceCopilot(9m)

## audio/tests/python/mxy/audio/render (5 files, 32.8K)
- TestConversationDomBuilder.py | 5.5K 146L 12-27 | cli; cls:TestConversationDomBuilder(4m)
- TestConversationHtmlRenderer.py | 13.3K 329L 12-27 | cli; cls:TestConversationHtmlRenderer(6m)
- TestConversationHtmlTheme.py | 4.3K 119L 12-26 | cli; cls:TestConversationHtmlTheme(4m)
- TestConversationMarkdownParser.py | 5.0K 142L 12-26 | cli; cls:TestConversationMarkdownParser(4m)
- TestConversationSectionLayout.py | 4.7K 128L 12-26 | cli; cls:TestConversationSectionLayout(3m)

## audio/web (4 files, 20.7K)
- app.js | 12.3K 394L 12-06 | fn:el,hydrateAuthFromLocation,buildAuthHeaders,+17
- index.html | 3.6K 85L 12-06
- manifest.json | 819B 19L 12-06 | json:dict(name,short_name,description,+7)
- styles.css | 4.0K 277L 12-06

---

## Project: chatx

Source: chatx/docs/INVENTORY.md

## chatx (9 files, 16.3K)
- .gitignore | 482B 36L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 1.2K 27L 12-26
- manifest.json | 1.2K 55L 12-29 | json:dict(manifest_version,name,version,+8)
- package.json | 307B 7L 12-29 | json:dict(name,version,private,+2)
- project.json | 732B 34L 12-29 | json:dict(schema_version,name,version,+5)
- README.md | 547B 21L 12-27
- Start-ChelaX.bat | 591B bin 12-26
- Start-ChelaX.command | 775B bin 12-19

## chatx/bin (4 files, 48.6K)
- chatx_ctl.py | 5.2K 135L 12-26 | cli; fn:build_parser,main
- chatx_server.py | 11.5K 299L 12-26 | cli; fn:build_parser,main
- check_chatx.js | 28.6K 912L 12-26 | fn:collectJsFiles,validateManifest,checkServiceWorkerImports,+4
- dom_audit.js | 3.3K 89L 12-26 | fn:parseArgs,runDomAudit,formatReport,+1

## chatx/data (3 files, 136.5K)
- dom_canary_goldens.json | 5.9K 79L 12-22 | json:dict(schema_version,updated_at,surfaces)
- gemx_defaults.json | 799B 28L 12-29 | json:dict(schemaVersion,version,bridgeBaseUrl,+14)
- prompts_catalog.json | 129.8K 448L 12-27 | json:dict(schema_version,catalog_sha12,prompts,+2)
- [cache/archive] handoffs/ | 32 files, 463.5K (collapsed)

## chatx/docs (9 files, 433.1K)
- AGENTS.md | 4.3K 67L 12-26
- CHANGELOG.md | 92.9K 1542L 12-24
- CLI.md | 3.6K 79L 12-26
- DECISIONS.md | 6.7K 112L 12-03
- DESIGN.md | 3.4K 54L 12-26
- IMPLEMENTATION.md | 2.2K 34L 12-26
- INSTALL_FRIENDS.md | 3.2K 87L 12-26
- INTERFACE.md | 315.4K 2693L 12-29
- ROADMAP.md | 1.4K 26L 12-26

## chatx/ext (5 files, 119.1K)
- background.js | 90.8K 1294L 12-26 | cls:SprintHeartbeatRegistry(7m:bindChromeApi,register,unregister,has,list,tickAll,dispose),CrossTabStreamSemaphore(8m:enabled,setMaxConcurrentStreams,setEnabled,pruneExpired,acquire,overrideNow,release,getStatus); fn:normalizeThinkingSyncResult,resolveVerifiedNewChatUrl,verifyExtensionContextPreflight,+5
- content.js | 575B 14L 11-17
- gemx_bootstrap.js | 23.1K 506L 12-26 | fn:sendRuntimeMessage,computeSha12Hex,inspectBrowserFileForKv,+6
- portal_grant.html | 1.4K 18L 12-22
- portal_grant.js | 3.2K 79L 12-22 | fn:initPortalGrantPage

## chatx/lib/javascript/mxy/chatx (113 files, 2.66M)
- ArchiveHudController.js | 17.9K 419L 12-26 | ✓test; cls:ArchiveHudController(15m:getStyles,formatToggleLabel,formatHarvestLabel,mountRailControls,syncRailState,loadPersistentSetting,setArchiveEnabled,toggleArchiveEnabled,+7)
- AttachCardController.js | 43.8K 735L 12-26 | ✓test; cls:AttachCardController(19m:syncPathScope,hasAutoEvaluated,markEvaluated,setChainCount,resetChainCount,formatCompanionSummary,parseBlockAttachInfo,formatPrimaryButtonLabel,+11)
- AttachmentMimeNormalizer.js | 5.7K 160L 12-19 | ✓test; cls:AttachmentMimeNormalizer(7m:binaryMimeForPath,isBinaryPath,isTextPath,isBinarySpec,normalizeMimeType,normalizeSpec,normalizeFileSpecs)
- AttachSubCardHelper.js | 25.0K 606L 12-24 | ✓test; cls:AttachSubCardHelper(16m:normalizeAttachIndex,splitSubCardKey,formatSubCardKey,resolveCardKey,resolveRootBlockId,lookupCardState,formatCompanionSummary,parseBlockAttachInfo,+8)
- BackgroundComposerRelay.js | 25.1K 651L 12-24 | ✓test; cls:BackgroundComposerRelay(14m:isGeminiUrl,extractChatScope,bindChromeApi,recordTabActivity,recordTabTelemetry,handleRuntimeMessage,focusTab,collectOpenGeminiTabs,+6)
- BackgroundMediaHydrator.js | 19.0K 434L 12-24 | ✓test; cls:BackgroundMediaHydrator(12m:clearProjectsRootCache,hasRawSource,isStrippedTextSpec,isSafeRelPath,extractRelPath,resolveWorkspaceLocalPath,stripNonSerializableFields,resolveBridge,+4)
- BinaryMediaSpecHydrator.js | 16.6K 431L 12-26 | ✓test; cls:BinaryMediaSpecHydrator(15m:bindHostCallable,inferMediaMimeType,isBinaryMediaPath,isStreamingBinarySpec,normalizeRawFileRoute,toLightweightDescriptor,sanitizeSpecsForIpc,bytesToBase64,+7)
- BlockDispositionTracker.js | 24.2K 511L 12-14 | ✓test; cls:BlockDispositionTracker(11m:isReceiptLine,stripBlockReceipts,syncPathScope,recordDisposition,getDisposition,toggleSkip,evaluatePreSend,showPreSendWarningModal,+3)
- BridgeSocketPool.js | 16.0K 418L 12-24 | ✓test; cls:BridgeSocketPool(11m:normalizeRoute,isRetryableRoute,isTransientError,isHeavyRoute,getStatus,execute,relayBridgeMessage,createPooledBridgeClient,+3)
- BusyStreamWaiter.js | 19.9K 517L 12-26 | ✓test; cls:BusyStreamWaiter(12m:isBusyPageState,extractBusyPageState,isBusyStageResult,evaluatePollReadiness,isActiveBusyPoll,hasPreStageBusySignal,resolveWaitConfig,pollAmbientStream,+4)
- CdkThinkingProbe.js | 14.5K 330L 12-19 | ✓test; cls:CdkThinkingProbe(9m:findMoreMenuButton,resolveMenuOverlay,findThinkingMenuItem,dismissMoreMenu,hasNoThinkingMenu,markNoThinkingMenu,clearNoThinkingMenu,openMoreMenuAndFindThinking,+1)
- CompactionDomRescuer.js | 7.4K 178L 12-23 | ✓test; cls:CompactionDomRescuer(4m:formatRescuePackName,buildRescuePrompt,harvestIntactDomPrefix,rescueAndHandoff)
- CompactionGuardController.js | 37.1K 690L 12-26 | ✓test; cls:CompactionGuardController(16m:getStyles,extractExpectedChallengeFromPrompt,isKvGuardEnabled,toggleKvGuardEnabled,syncPathScope,nextFilePadId,ingestFileSpecs,stampOutboundText,+8)
- ComposerDomStamper.js | 17.6K 466L 12-16 | ✓test; cls:ComposerDomStamper(8m:findComposerEditor,stripZeroWidthText,cleanZeroWidthInDom,serializeEditorMarkdown,removeTrailingKvNodes,stripLeadingGearFromDom,replaceStagedComposerDom,stampComposerDomSync)
- ComposerEnterKeyGuard.js | 15.2K 419L 12-07 | ✓test; cls:ComposerEnterKeyGuard(9m:resolveEditorTarget,classifyEditorEnterKey,insertNewlineInEditor,clickSendButtonFallback,isAttachmentModalOpen,handleKeydown,bindAttachmentGuard,install,+1)
- EmailCardMountAdapter.js | 7.1K 179L 12-23 | ✓test; cls:EmailCardMountAdapter(8m:getStyles,enrichCaptureMeta,isEmailOnlyBlock,formatChannelSummary,syncPathScope,mountStyles,decorateBlock,evaluateAutoEmailRead)
- EmailDraftCardController.js | 19.5K 468L 12-26 | ✓test; cls:EmailDraftCardController(9m:shouldAutoEvaluateBlock,parseBlockEmailDraftInfo,getStyles,ensureCardState,updateDraftField,loadAccounts,stageDraft,copyDraftBody,+1)
- EmailReadCardController.js | 14.0K 366L 12-23 | ✓test; cls:EmailReadCardController(11m:syncPathScope,hasAutoEvaluated,markEvaluated,getStagedTurnSpecs,markStagedTurnSpecsCommitted,parseBlockEmailReadInfo,ensureCardState,shouldAutoEvaluateBlock,+3)
- ExecCardController.js | 12.1K 293L 12-06 | ✓test; cls:ExecCardController(8m:shouldAutoEvaluateBlock,parseBlockExecInfo,ensureCardState,setDraftCommand,setAutoSend,enqueueInteractiveExec,runInteractiveExec,renderWorkbenchPanel)
- ExtensionReloader.js | 14.9K 381L 12-26 | ✓test; cls:ExtensionReloader(11m:isBusyPageState,inspectSemaphoreBusyTabs,inspectQuotaMonitorBusyTabs,probeGeminiTabInMainWorld,inspectLiveGeminiTabs,evaluateIdleReloadReadiness,formatReloadNotice,reloadIfIdle,+3)
- FailedTurnRecoveryTracker.js | 39.2K 748L 12-26 | ✓test; cls:FailedTurnRecoveryTracker(17m:DEFAULT_RETRY_TEMPLATE,syncPathScope,recordStagedFileSpecs,markStagedSpecsCommitted,getUncommittedSpecsForTurn,filterUncommittedSpecs,extractPreCodeProse,extractOutsidePreProse,+9)
- FailureLogDeduplicator.js | 15.3K 330L 12-26 | ✓test; cls:FailureLogDeduplicator(11m:normalizeLogText,computeLogSha12,isFailureLogRecord,recordComposerStagedSpecs,clearComposerStagedSpecs,inspectComposerDomChips,findMatchInComposer,findMatchInUploadRegistry,+3)
- FormCaptureController.js | 17.4K 379L 12-26 | ✓test; cls:FormCaptureController(8m:parseFormDirectiveJson,extractFormPayloads,loadCapturePromptText,listPortalTabs,capturePortalTab,pushFormToPortal,openCaptureModal,renderFormCard)
- GeminiChatHarvester.js | 40.9K 623L 12-26 | ✓test; cls:GeminiChatHarvester(12m:setArchiveEnabled,cancelHarvest,extractChatId,extractCustomChatTitle,resolveAccountIdentity,findConversationScroller,serializePromptMarkdown,serializeResponseMarkdown,+4)
- GeminiHarvestTurnCache.js | 36.6K 723L 12-26 | ✓test; cls:GeminiHarvestTurnCache(16m:normalizeChatId,buildContentTurnKey,disambiguateContentKeys,resolveViewportTurnKeys,cloneTurnRecord,hasTopLevelPrependSpinner,measureTopTurnState,dispatchScrollEvent,+8)
- GemxConfig.js | 44.1K 718L 12-29 | ✓test; cls:GemxConfig(20m:VERSION,isCodeLikeFilename,isTestableWorkspacePath,utf8ByteLength,estimateTokensForBytes,estimateTokensForText,syncVersion1132,classifyContextBand,+12)
- GemxHudView.js | 164.7K 2924L 12-29 | ✓test; cls:GemxHudView(32m:computeScrollTargetTurnIndex,computeReplyTargetTurnIndex,loadPersistentSettings,setAutoAttachMode,setAutoOpenQuarantineInEmacs,mount,showQuotaOverrideToast,showStreamQueueToast,+24)
- GemxRouteGate.js | 5.5K 127L 12-26 | ✓test; cls:GemxRouteGate(6m:extractPathname,isChatRoute,isUsageRoute,parseUsageDocument,runPassiveUsageSnapshot,handleNonChatRoute)
- HarvestSettlementThinkingHelper.js | 21.4K 432L 12-19 | ✓test; cls:HarvestSettlementThinkingHelper(10m:filterTopLevel,parseThoughtDurationSec,findInlineThoughtToggle,extractThoughtTextAndHeadings,findThinkingSidePanel,extractSidePanelThoughts,closeThinkingSidePanel,shouldCaptureOnSettlement,+2)
- HarvestSinglePass.js | 18.0K 358L 12-26 | ✓test; cls:HarvestSinglePass(7m:resolveTurnPaceMs,isThinkingAlreadyCapturedOrExpanded,resolveTitleSync,recordSyncedTitle,syncSidebarRename,collectVisibleTurns,run)
- HodoBridgeClient.js | 40.5K 745L 12-29 | ✓test; cls:HodoBridgeClient(39m:setSessionContext,parseBundleManifestEntries,parseBundleManifestHashes,formatRuntimeError,performHttpRequest,ping,getCapabilities,getStatus,+31)
- HudActionsMenuController.js | 24.3K 560L 12-22 | ✓test; cls:HudActionsMenuController(10m:getStyles,isOpen,open,close,toggle,mount,adoptItem,installOnHud,+2)
- HudDragController.js | 9.3K 172L 12-17 | ✓test; cls:HudDragController(8m:getStyles,clampPosition,computeDrawerShiftX,attach,applyPosition,resetToDefault,loadSavedPosition,destroy)
- HudShortcutModal.js | 16.8K 364L 12-05 | ✓test; cls:HudShortcutModal(12m:getStyles,isEditableTarget,setHandlers,isOpen,filterShortcuts,mount,open,close,+4)
- HudToastSurfaceHelper.js | 10.7K 238L 12-23 | ✓test; cls:HudToastSurfaceHelper(11m:setToastVisible,shouldKeepTestFailureToast,syncQuotaDumpDomButton,normalizeChatScope,resolveTestLogProvenance,buildAbortDismissKey,loadDismissedAborts,saveDismissedAborts,+3)
- HudTopRailCompactHelper.js | 3.2K 74L 12-17 | ✓test; cls:HudTopRailCompactHelper(3m:getCompactRailStyles,formatCompactSprintLabel,applyCompactSprintButton)
- IdleTabDomPollGuard.js | 14.6K 368L 12-23 | ✓test; cls:IdleTabDomPollGuard(11m:isActiveSprintState,isStreamingRuntime,shouldSkipHarvesterPoll,markActivity,isTabUnfocusedOrHidden,isIdle,shouldPausePoll,notifySprintActive,+3)
- IngestReceiptDrawer.js | 18.2K 437L 12-29 | ✓test; cls:IngestReceiptDrawer(12m:getOrCreate,normalizePendingQuarantine,extractPendingFromTurns,syncFromStatus,recordQuarantineFailure,recordIngestOutcome,getPendingQuarantine,clearPendingQuarantine,+4)
- InteractivePickerFailOpenPolicy.js | 9.9K 186L 12-22 | ✓test; cls:InteractivePickerFailOpenPolicy(10m:hasExplicitModelSwitch,isInteractiveNonYolo,hasMountedModelPill,shouldFailOpen,formatDiagnosticsSuffix,formatUnverifiedWarning,evaluateStageResult,evaluateBootstrapGuardFailure,+2)
- KvCacheLedger.js | 32.2K 623L 12-26 | ✓test; cls:KvCacheLedger(5m:estimateAttachmentTokens,parseSliceSpec,indexWorkspaceFiles,matchChipToFileMeta,computeLedger)
- KvGuardAutoArm.js | 7.1K 163L 12-22 | ✓test; cls:KvGuardAutoArm(6m:normalizeScope,shouldAutoArm,pruneExpired,consumeFromMap,armPendingTab,consumePendingTab)
- KvGuardStorageAndUiHelper.js | 25.5K 495L 12-23 | ✓test; cls:KvGuardStorageAndUiHelper(15m:getStyles,formatToggleLabel,isRootScopeKey,computeNextFilePadId,rewriteAndRegisterFileSpec,rehydrateTurnsToleratingDupF1,isEnabled,loadPersistedState,+7)
- LiveTurnIndexTracker.js | 12.1K 292L 12-19 | ✓test; cls:LiveTurnIndexTracker(11m:extractPromptKvTurn,extractTelemetryTurn,extractTurnNodeKey,seedHighWater,getHighWater,resolveTurnIndices,bufferLiveTurn,getBufferedTurn,+3)
- LiveUiSelfTestRunner.js | 14.5K 305L 12-22 | ✓test; cls:LiveUiSelfTestRunner(6m:runFromHud,runAll,checkModelLevelRoundTrip,checkShowThinkingReveal,checkDraftAndChipStageRestore,checkTurnSidebarIdentity)
- ManifestPermissionValidator.js | 4.1K 102L 12-22 | ✓test; cls:ManifestPermissionValidator(4m:findDisallowedOptionalPermissions,findDisallowedHostPermissions,findInvalidOptionalHostPermissions,validateManifest)
- MarkdownTurnSanitizer.js | 8.2K 205L 12-19 | ✓test; cls:MarkdownTurnSanitizer(6m:isAttachmentChipElement,stripAttachmentChipNodes,formatInlineBold,stripAttachmentChipLines,restoreDunderIdentifiers,sanitizeResponseMarkdown)
- ModelTierExecutionHelper.js | 37.3K 739L 12-26 | ✓test; cls:ModelTierExecutionHelper(16m:slugifyModel,extractModelFamily,normalizeTier,normalizeGear,parseHomeRowHeader,formatGearTag,applyGearTagToPrompt,formatSlashHeader,+8)
- PortalFormAssistOverlay.js | 20.7K 369L 12-22 | ✓test; cls:PortalFormAssistOverlay(7m:countWords,evaluateBudget,getStyles,copyValue,mountOverlay,unmountOverlay,getInjectedOverlayFn)
- PortalFormBridgeRouter.js | 23.1K 525L 12-22 | ✓test; cls:PortalFormBridgeRouter(14m:isExternalPortalUrl,toOriginPattern,ensureOriginPermission,install,linkPortalToGemini,getLink,pruneTabLink,listOpenPortalTabs,+6)
- PortalFormFiller.js | 19.4K 390L 12-22 | ✓test; cls:PortalFormFiller(8m:isBlockedTarget,isCopyOnlyWidget,findControl,applyNativeValue,fillField,fillFields,undoFill,getInjectedFillerFn)
- PortalFormScraper.js | 18.8K 353L 12-22 | ✓test; cls:PortalFormScraper(8m:isSensitiveKey,isInsideAssistOverlay,isControlVisible,extractBudgets,resolveLabel,buildSelector,scrapeDocument,getInjectedScraperFn)
- PreMountRollbackRecoveryHelper.js | 21.1K 454L 12-23 | ✓test; cls:PreMountRollbackRecoveryHelper(8m:classifyPollFailure,resolveRollbackFileSpecs,formatUploadSessionGuidance,formatPillOverride,reStageWipedSpecsIfNeeded,runBurstCountdown,runNeonBackoffCountdown,handleWaitStreamFailure)
- PreSendThinkingGuard.js | 32.2K 748L 12-23 | ✓test; cls:PreSendThinkingGuard(5m:readComposerPromptText,isStopResponseButton,resolveManualPickerRequest,buildEnsureThinkingMessage,install)
- ProbeCardController.js | 62.4K 1101L 12-26 | ✓test; cls:ProbeCardController(26m:syncPathScope,hasAutoEvaluated,markEvaluated,hasUnescapedTrailingBackslash,collapseCommandContinuations,joinProbeBlockLines,extractSiblingReadPaths,stripProbeTags,+18)
- PromptAttachmentInjector.js | 52.0K 1023L 12-26 | ✓test; cls:PromptAttachmentInjector(25m:FALLBACK_PROMPT_TEMPLATES,isNewChatRootScope,expandTemplateVars,renderPromptTemplate,renderPrompt,formatSprintFailureLogName,syncSessionScopeIfChanged,setWorkspaceFiles,+17)
- PromptPicklistController.js | 13.6K 344L 12-18 | ✓test; cls:PromptPicklistController(7m:getStyles,filterTemplates,mountStyles,fetchCatalog,fetchTemplateBody,insertPromptBySlug,renderDrawer)
- QuarantineRepairController.js | 37.1K 741L 12-29 | ✓test; cls:QuarantineRepairController(15m:extractTargetPaths,computeErrorSignature,resolveRepairGear,shouldSuppressEmacsPause,extractDiagnosticMetrics,hasStrictMonotonicReduction,evaluateYoloRepairDecision,formatHeadroomContractLines,+7)
- QuarantineView.js | 28.9K 616L 12-29 | ✓test; cls:QuarantineView(10m:formatErrorCopyText,appendCopyErrorButton,sendErrorToFix,openInEmacs,promoteQuarantine,resolvePendingQuarantine,renderPendingQuarantineBanner,renderQuarantinePanel,+2)
- QuotaHudPillController.js | 14.6K 370L 12-26 | ✓test; cls:QuotaHudPillController(11m:getStyles,classifyTone,formatCountdown,formatBadgeText,formatTooltip,resolveSnapshotForScope,mount,updateSnapshot,+3)
- QuotaMonitorService.js | 29.8K 735L 12-26 | ✓test; cls:QuotaMonitorService(16m:formatRolloverAlarmName,parseRolloverAlarmName,bindChromeApi,initialize,recordTabSlot,getSnapshot,getStatusPayload,loadCachedSnapshots,+8)
- ReadCardController.js | 32.3K 707L 12-26 | ✓test; cls:ReadCardController(16m:buildStagedPackKey,setActiveSprintScope,getStagedTurnSpecs,markStagedTurnSpecsCommitted,syncPathScope,hasAutoEvaluated,markEvaluated,parseBlockReadInfo,+8)
- RefusalStrikeLedger.js | 14.1K 307L 12-23 | ✓test; cls:RefusalStrikeLedger(16m:getRetryDelayMs,getStrike1Routing,computeJitteredBackoffMs,isRefusalText,isWipedH1Stub,isStage0Discovery,isCorpusContext,isRefusalTurn,+8)
- ResponseActionBarController.js | 6.6K 168L 12-26 | ✓test; cls:ResponseActionBarController(5m:shouldDecorateTurn,resolveBarHost,copyTurnAction,decorateTurn,decorateTurns)
- RetryDraftFormatter.js | 7.1K 168L 12-23 | ✓test; cls:RetryDraftFormatter(7m:isCannedErrorText,stripCannedErrorLines,hasUnclosedModeBTag,isShortWipedStub,formatFailureReason,formatPhaseTarget,buildRetryDraft)
- RetryFileSpecRelay.js | 9.2K 245L 12-24 | ✓test; cls:RetryFileSpecRelay(5m:normalizeFileSpecs,collectCandidateSpecs,buildAbortedRetryForwardOpts,resolveForController,forwardToStep)
- SeedHudRenderer.js | 26.3K 635L 12-26 | ✓test; cls:SeedHudRenderer(13m:getStyles,mountRailButton,syncRailState,loadPersistentState,savePersistentState,refreshPresets,formatTierLabel,getAvailableTiersForProject,+5)
- SelectionGuard.js | 11.0K 255L 12-16 | ✓test; cls:SelectionGuard(9m:containsNode,isGemxNode,syncAriaHiddenWithInert,collectSelections,hasSelectionIn,hasActiveGemxSelection,copyText,createCopyErrorButton,+1)
- ServiceWorkerImportVerifier.js | 13.4K 430L 12-06 | ✓test; cls:ServiceWorkerImportVerifier(3m:tokenizeModuleSource,inspectSourceImports,verifyServiceWorkerGraph)
- SprintArchetypeHelper.js | 18.5K 445L 12-26 | ✓test; cls:SprintArchetypeHelper(15m:resolveKind,describeKindBadge,createKindBadgeEl,selectSeedTemplateKey,selectReconTemplateKey,buildFallbackDesignPrompt,isDesignBlockedForYolo,isPreSeededCorpusManifest,+7)
- SprintAudioNotifier.js | 18.3K 487L 12-14 | ✓test; cls:SprintAudioNotifier(13m:getStyles,formatPillLabel,isActiveStatus,classifyTransition,loadPersistentSetting,setSoundEnabled,toggleSoundEnabled,syncPill,+5)
- SprintBatchHydrator.js | 52.1K 740L 12-26 | ✓test; cls:SprintBatchHydrator(16m:deriveLibCounterpartPath,prioritizeAndCapBatchFiles,normalizeRelPath,collectMissingBatchFiles,collectHandoffTargetFiles,formatHydratePackName,registerHydratedSpecs,extractReadPackSpecs,+8)
- SprintBatchTableView.js | 12.5K 266L 12-23 | ✓test; cls:SprintBatchTableView(6m:getStyles,recordBatchRouting,formatModelLabel,resolveBatchRowVisualState,resolveBatchRowRouting,buildPlanBatchesTable)
- SprintCompletionAutomator.js | 24.5K 473L 12-26 | ✓test; cls:SprintCompletionAutomator(14m:formatCanonicalTitle,extractChatId,isCompletionStatus,isCleanCompletedWorker,loadSettings,setAutoCloseCleanWorkers,renameChatInSidebar,syncTitleForSprint,+6)
- SprintContextGate.js | 32.6K 718L 12-26 | ✓test; cls:SprintContextGate(16m:computeByteCeilingHint,hasExplicitDataOnlyContextBypass,isDataOnlyContext,buildSeedPackFiles,collectPriorBatchFiles,buildHandoffPackFiles,resolveMonotonicTurnCount,isOverContextGate,+8)
- SprintController.js | 207.4K 3444L 12-26 | ✓test; cls:SprintController(52m:createDefaultState,isBusyStatus,isPausedStatus,isHaltedStatus,isActiveOrPausedStatus,resolveStage4Scope,buildStagedPromptToken,recordStagedComposerPrompt,+44)
- SprintCorpusWaveHydrator.js | 19.8K 439L 12-26 | ✓test; cls:SprintCorpusWaveHydrator(10m:extractStandaloneSprintJson,detectPreSeededManifest,toBinaryFileSpec,partitionBatchInputEntries,prunePriorBatchInputSpecs,filterPendingBatchInputs,hydrateSpecsForTransport,hydrateBatchInputSpecs,+2)
- SprintDiscoveryCoalescer.js | 27.3K 653L 12-26 | ✓test; cls:SprintDiscoveryCoalescer(12m:clampTurnNumber,resolveTurnNumber,stripLeadingGearHeader,resolveNextFilePadId,ownsYoloTab,countConsecutiveReadTurns,appendReadConvergenceNudge,collectTurnDiscovery,+4)
- SprintDuplicateLaunchGuard.js | 20.6K 413L 12-14 | ✓test; cls:SprintDuplicateLaunchGuard(12m:classifySprintStatus,parseTabId,extractAttachSprintId,collectStatusRecords,evaluateLaunchSync,evaluateLaunch,focusRunningTab,clearAttachGuardState,+4)
- SprintEntropyBatchAdvisor.js | 14.3K 271L 12-26 | ✓test; cls:SprintEntropyBatchAdvisor(11m:supportsHeadroomHeader,formatHeadroomTag,resolveValidatorFileCap,estimateEntryOutputBytes,calibrateBatch,partitionKLeafBatches,validateSingleShotSplit,injectStreamDropAdvisory,+3)
- SprintExecutionGatekeeper.js | 47.9K 661L 12-26 | ✓test; cls:SprintExecutionGatekeeper(16m:resolveBridgeProvenance,resetBatchGateProgress,evaluateIncompleteBatchFiles,verifyProjectTestReceipts,stampDiscoveryBlocks,recordBatchAppliedBlocks,updateBatchTestBlockBadges,handleFailedTestGate,+8)
- SprintHandoffRecoveryHelper.js | 32.0K 716L 12-26 | ✓test; cls:SprintHandoffRecoveryHelper(14m:isActiveIntraBatchWork,isGreenAndKvIntact,evaluateTurnAndContextGate,clearPostBatchLeaseState,drainSettledBlocksBeforeContextGate,formatPrePromotionSessionKey,savePrePromotionTabState,loadPrePromotionTabState,+6)
- SprintHudRenderer.js | 33.4K 557L 12-23 | ✓test; cls:SprintHudRenderer(16m:hasActiveDrawerSelection,formatDrawerTitle,getStyles,describeStatus,parseBlockSprintSpec,formatCaptureChannelSummary,buildCardLaunchPackFiles,mountRailControls,+8)
- SprintHydrationSlicePlanner.js | 31.2K 609L 12-26 | ✓test; cls:SprintHydrationSlicePlanner(10m:isUnconditionalConfigPath,isTestFilePath,extractAstSymbolsFromSource,selectMonolithSliceSpecs,shouldPreferSliceHydration,collectActiveKvPaths,planMonolithSliceSpecs,collectReadOnlyPromptFiles,+2)
- SprintIdLock.js | 7.5K 184L 12-22 | ✓test; cls:SprintIdLock(10m:isAutoGeneratedId,normalizeId,extractAuthoritativeId,formatHeadingLine,formatHeaderLine,stampDiscoveryPrompt,applyToSeedState,resolveLockedId,+2)
- SprintManualActionsView.js | 25.3K 479L 12-26 | ✓test; cls:SprintManualActionsView(6m:spawnImplSprintFromDesign,triggerForceOverwriteConflict,buildManualActionsBox,buildCompactedRescueBox,mountDrawerPlannerAndIdleCtrls,renderActivePlanDrawerBox)
- SprintOoTrimHelper.js | 22.2K 581L 12-26 | ✓test; cls:SprintOoTrimHelper(13m:resetOoTrimState,normalizeOoDebtItems,deriveSiblingScope,verifyPromotionAndRecordDebt,selectNextOoTrimTarget,buildOoTrimPrompt,hydrateSingleOverweightFile,hydrateOoTrimStepIfNeeded,+5)
- SprintPackPruner.js | 27.7K 632L 12-26 | ✓test; cls:SprintPackPruner(11m:isSyncedCommonMirror,isGovernanceOrRouterPath,deriveCounterpartPath,formatBatchTombstone,buildDoneBatchTombstones,formatCompletedSummary,indexWorkspaceFileBytes,estimateFallbackBytes,+3)
- SprintPlanCardView.js | 37.6K 681L 12-26 | ✓test; cls:SprintPlanCardView(9m:parseBlockSprintSpec,formatCaptureChannelSummary,buildCardLaunchPackFiles,isSprintBlockSuperseded,packCardLaunchSpecs,buildCardLaunchHandoff,launchSprintCardInNewTab,renderSprintPlanCard,+1)
- SprintPlanLedgerSync.js | 32.6K 638L 12-26 | ✓test; cls:SprintPlanLedgerSync(15m:dedupeManualActions,collectCreditedBatchFiles,ensureUpdateBlockSets,persistUpdateBlockSets,applySingleUpdateIdempotent,syncBatchesFromServerLedger,reconcileMonotonicDoneBatches,prepareHandoffRemainingManifest,+7)
- SprintQueueDrainHelper.js | 4.1K 108L 12-15 | ✓test; cls:SprintQueueDrainHelper(2m:resolveFiveHourPct,maybeDrainSprintQueue)
- SprintQuotaPacer.js | 31.2K 702L 12-15 | ✓test; cls:SprintQuotaPacer(14m:extractQuotaSnapshot,rewritePromptGearTag,isBatchMedEligible,evaluateQuotaDecision,refreshLiveQuotaSnapshot,formatPauseDetail,formatPillOverride,resolveNeonFallbackStep,+6)
- SprintRecoveryCleaner.js | 34.4K 687L 12-26 | ✓test; cls:SprintRecoveryCleaner(16m:bindHostGlobal,bindRuntimeMessenger,wrapHostTimer,bindStreamRetryCallbacks,collectCommittedUploadNames,isIllegalInvocationError,normalizeBridgeError,isMachineStagedDraft,+8)
- SprintRepairDiskGuard.js | 11.8K 302L 12-26 | ✓test; cls:SprintRepairDiskGuard(9m:collectCurrentFileDigests,recordDiskWriteDigestUpdates,snapshotPreTestDiskState,hasNewDiskWritesSinceLastTest,recordProcessedTurnWatermark,isLatestSettledTurnEligible,hasUnprocessedSettledTurn,hasClosedModeBCapture,+1)
- SprintRepairPromotionGuard.js | 18.0K 418L 12-26 | ✓test; cls:SprintRepairPromotionGuard(13m:computePromptHeaderHashes,deduplicatePromptBeforeStage,recordPromptHeaderStage,extractFailingTestFiles,recordFailingCallerTests,resolveAllowedTargetProjects,validateRepairWriteTargets,verifyRepairPromotion,+5)
- SprintRuntimeCoordinator.js | 36.4K 738L 12-24 | ✓test; cls:SprintRuntimeCoordinator(16m:install,mountStreamLockControl,setStreamLockEnabled,syncBridgeStatusDrift,backupSprintState,tryRehydrateReloadedSprint,clearStagedInfoToast,handleTurnAdvanceToastCleanup,+8)
- SprintSessionBackupStore.js | 12.0K 308L 12-16 | ✓test; cls:SprintSessionBackupStore(6m:resolveBackupScopeKey,resolveTabId,resolveTabIdAsync,applyRehydratedSprintState,backupSprintState,tryRehydrateReloadedSprint)
- SprintSettlementRechecker.js | 21.8K 533L 12-14 | ✓test; cls:SprintSettlementRechecker(15m:bindCallable,resolveSleepFn,isHiddenTab,hasPendingFenceSignals,readTurnSnapshot,forceDomLayoutRead,measureResponseChars,confirmPostIdleFenceStability,+7)
- SprintTabKeepAwake.js | 7.1K 155L 12-26 | ✓test; cls:SprintTabKeepAwake(9m:hasDebuggerPermission,requestDebuggerPermission,acquire,uploadFilesViaDebugger,isEditorUnmountedError,reloadTabAndWaitForEditor,ensureEditorReadyWithReload,stageWithColdEscalation,+1)
- SprintTitlePin.js | 8.6K 214L 12-23 | ✓test; cls:SprintTitlePin(8m:formatTitle,extractChatId,pin,ensurePinned,unpin,dispose,syncSidebarTitleOnce,syncForSprint)
- SprintTurnSublistRenderer.js | 11.0K 295L 11-26 | ✓test; cls:SprintTurnSublistRenderer(5m:getStyles,recordTurnEvent,buildActiveBatchEvents,installOnHud,enhanceDrawerDom)
- SprintTurnWatermarkGuard.js | 13.6K 338L 12-17 | ✓test; cls:SprintTurnWatermarkGuard(10m:isNewestSettledTurn,computeBlockSignature,computeTurnSignature,hasProcessedTurnSignature,shouldBypassWatermark,isTurnBlockedByWatermark,recordProcessedTurn,applyStartHereTurnWatermark,+2)
- SprintUploadScope.js | 14.6K 340L 12-17 | ✓test; cls:SprintUploadScope(7m:recordCommittedUploads,purgeBatchDiscoverySpecs,installCommitAndRetryHooks,bindReadControllerScope,syncReadScope,resetBatchGateProgress,maybeAutoRetryEffortHardStop)
- SprintVcsReceiptView.js | 6.2K 148L 12-18 | ✓test; cls:SprintVcsReceiptView(5m:resolveSeal,formatProviderBadge,formatReceiptText,triggerManualSeal,mountReceipt)
- StagedDraftRevoker.js | 22.1K 521L 12-26 | ✓test; cls:StagedDraftRevoker(12m:normalizePromptForHash,computePromptHash,extractChipNames,recordAutoStagedDraft,getAutoStagedDraft,clearProvenance,doesComposerMatchProvenance,clearAutoStagedComposerAndChips,+4)
- StagePayloadNormalizer.js | 7.9K 197L 12-21 | ✓test; cls:StagePayloadNormalizer(6m:isNewTabTarget,isAutomatedSprintTurn,extractBurstClaimOpts,normalize,buildInlineStageFlags,buildStagePayload)
- StreamLockAutoPolicy.js | 13.0K 347L 12-26 | ✓test; cls:StreamLockAutoPolicy(9m:bindCollaborators,isActiveYoloEntry,countYoloSprintsBySlot,evaluateTriggers,setManualEnabled,setManualOverride,evaluate,sync,+1)
- TabPaceIpcGuard.js | 15.6K 288L 12-26 | ✓test; cls:TabPaceIpcGuard(12m:createBreaker,getShared,resetShared,bindContext,shouldSkipTick,resetTab,clearTab,getTabState,+4)
- TabPickerSeeder.js | 34.4K 652L 12-26 | ✓test; cls:TabPickerSeeder(12m:getMainWorldPickerRunner,getMainWorldWakeBridgeRunner,preWakeDiscoveryTab,normalizeModelPrefix,normalizePickerResult,resolvePickerRequest,buildPickerPayload,resetPickerMutex,+4)
- TabTelemetryReporter.js | 9.4K 224L 12-24 | ✓test; cls:TabTelemetryReporter(8m:sampleJsHeap,cleanText,collectSnapshot,buildStatusQueryExtras,emitHeartbeat,formatWindowLine,formatDotTooltip,applyDotTooltip)
- TurnAndThoughtInspector.js | 42.1K 765L 12-26 | ✓test; cls:TurnAndThoughtInspector(14m:filterTopLevelElements,parseCompactSizeBytes,extractCleanText,expandUserPromptIfCollapsed,hasBottomActionBar,detectExplicitTurnError,extractUserAttachmentMeta,extractUserAttachmentNames,+6)
- TurnArchiveBadgeController.js | 9.7K 223L 12-19 | ✓test; cls:TurnArchiveBadgeController(11m:getStyles,extractChatId,syncScope,hydrateFromPayload,markSaving,markArchived,setDriftState,getTurnStatus,+3)
- TurnTelemetryTracker.js | 18.2K 417L 12-26 | ✓test; cls:TurnTelemetryTracker(10m:forContext,extractChatId,normalizeModelSlug,normalizeGear,scrapeLivePicker,markStaged,markSent,markFirstChunk,+2)
- WindowBoundsController.js | 15.6K 381L 12-18 | ✓test; cls:WindowBoundsController(13m:normalizeSpawnMode,sanitizeBounds,formatBoundsSummary,buildWindowUpdateOptions,applyWindowBoundsUpdate,loadPreferences,savePreferences,setSpawnMode,+5)

## chatx/lib/javascript/mxy/chatx/dom (2 files, 18.2K)
- DomCanary.js | 7.0K 209L 12-20 | ✓test; cls:DomCanary(5m:getContracts,auditSurface,auditDocument,auditHtml,auditGoldenBundle)
- DomSkeletonNormalizer.js | 11.3K 299L 12-20 | ✓test; cls:DomSkeletonNormalizer(8m:isStrippedAttribute,normalizeAttributeValue,normalizeClassList,normalizeStyleValue,parseHtmlToDom,serializeElement,normalizeHtml,captureAncestorHtml)

## chatx/lib/javascript/mxy/core/chromex (32 files, 782.5K)
- AlternatePickerAdapter.js | 71.7K 747L 12-26 | ✓vendored-test; cls:AlternatePickerAdapter
- CdpTabKeepAwake.js | 57.0K 749L 12-26 | ✓vendored-test; cls:CdpTabKeepAwake; fn:installCdpTabKeepAwakeRouter
- DomFileChipHelper.js | 26.0K 312L 12-26 | ✓vendored-test; cls:DomFileChipHelper
- FlightEventRingBuffer.js | 6.1K 161L 12-26 | ✓vendored-test; cls:FlightEventRingBuffer
- FsHandleStore.js | 5.6K 170L 12-26 | ✓vendored-test; cls:FsHandleStore
- GeminiAccountIdentity.js | 11.0K 231L 12-26 | ✓vendored-test; cls:GeminiAccountIdentity; fn:extractVerifiedAccountIdentity,buildAccountScopedGeminiUrl
- GeminiComposerUploader.js | 80.0K 490L 12-26 | ✓vendored-test; cls:GeminiComposerUploader
- GeminiMainWorldKernel.js | 25.3K 406L 12-26 | ✓vendored-test; cls:GeminiMainWorldKernel
- GeminiModalAndPickerRuntime.js | 62.2K 709L 12-26 | ✓vendored-test; cls:GeminiModalAndPickerRuntime
- GeminiModelCatalogScraper.js | 18.1K 335L 12-26 | ✓vendored-test; cls:GeminiModelCatalogScraper
- GeminiPageRuntime.js | 17.6K 303L 12-26 | ✓vendored-test; cls:GeminiPageRuntime
- GeminiPageStateMonitor.js | 32.4K 672L 12-26 | ✓vendored-test; cls:GeminiPageStateMonitor
- GeminiPickerAndIdentity.js | 15.2K 233L 12-26 | ✓vendored-test; cls:GeminiPickerAndIdentity
- GeminiResponseActionBar.js | 7.8K 176L 12-26 | ✓vendored-test; cls:GeminiResponseActionBar
- GeminiSidebarController.js | 13.8K 227L 12-26 | ✓vendored-test; cls:GeminiSidebarController
- GeminiStreamAndStopRuntime.js | 55.4K 472L 12-26 | ✓vendored-test; cls:GeminiStreamAndStopRuntime
- GeminiUiAnomalySerializer.js | 17.2K 274L 12-26 | ✓vendored-test; cls:GeminiUiAnomalySerializer; fn:serializeUiAnomalySnapshot
- GeminiUsageScraper.js | 19.5K 467L 12-26 | ✓vendored-test; cls:GeminiUsageScraper
- GemMenuPopoverAdapter.js | 14.4K 229L 12-26 | ✓vendored-test; cls:GemMenuPopoverAdapter
- HumanPaceClock.js | 7.8K 172L 12-26 | ✓vendored-test; cls:HumanPaceClock
- KvPossessionLedger.js | 34.3K 752L 12-26 | ✓vendored-test; cls:KvPossessionLedger
- PeriodicTablePickerGuard.js | 13.5K 248L 12-26 | ✓vendored-test; cls:PeriodicTablePickerGuard
- PickerClosedPillResolver.js | 35.6K 608L 12-26 | ✓vendored-test; cls:PickerClosedPillResolver
- PickerSubmenuHelper.js | 17.4K 312L 12-26 | ✓vendored-test; cls:PickerSubmenuHelper
- PromptAttachmentGuard.js | 30.2K 743L 12-26 | ✓vendored-test; cls:PromptAttachmentGuard
- SafeTabSpawner.js | 20.0K 470L 12-26 | ✓vendored-test; cls:SafeTabSpawner
- TabIpcBreaker.js | 9.9K 221L 12-26 | ✓vendored-test; cls:TabIpcBreaker
- TabSidePanelRouter.js | 13.1K 401L 12-26 | ✓vendored-test; cls:TabSidePanelRouter
- ThinkingIdleGuard.js | 8.8K 233L 12-26 | ✓vendored-test; cls:ThinkingIdleGuard
- UploadSpinnerTimeoutHelper.js | 11.3K 178L 12-26 | ✓vendored-test; cls:UploadSpinnerTimeoutHelper
- WebTurnReadinessMonitor.js | 17.6K 492L 12-26 | ✓vendored-test; cls:WebTurnReadinessMonitor
- WorkerTimer.js | 6.8K 219L 12-26 | ✓vendored-test; cls:WorkerTimer

## chatx/lib/javascript/mxy/core/markdown (1 files, 10.6K)
- MarkdownFenceCodec.js | 10.6K 293L 12-26 | ✓vendored-test; cls:MarkdownFenceCodec

## chatx/lib/javascript/mxy/core/prompts (1 files, 12.9K)
- PromptCatalog.js | 12.9K 373L 12-26 | ✓vendored-test; cls:PromptCatalog

## chatx/lib/javascript/mxy/core/sprint (4 files, 92.7K)
- SprintManifestValidator.js | 43.7K 725L 12-26 | ✓vendored-test; cls:SprintManifestValidator
- SprintPlanReducer.js | 22.9K 477L 12-26 | ✓vendored-test; cls:SprintPlanReducer
- SprintUpdateNormalizer.js | 23.1K 544L 12-26 | ✓vendored-test; cls:SprintUpdateNormalizer
- WorkspaceRootPolicy.js | 3.1K 121L 12-27 | ✓vendored-test; cls:WorkspaceRootPolicy

## chatx/lib/python/mxy/chatx/server (9 files, 110.3K)
- __init__.py | 1.3K 47L 12-29
- BridgeHandler.py | 32.6K 747L 12-29 | ✓test; cls:BridgeHandler(15m:checkRequestAuth,buildStatusPayload,listWorkspaceFiles,executeReadFiles,executeRawFile,executePack,executeIngest,executeRunTests,+7)
- HarnessRoute.py | 4.4K 117L 12-29 | ✓test; cls:HarnessRoute(4m:checkHostOnly,buildDefaultRunner,handleGet,handlePost)
- IngestReceiptBuilder.py | 13.7K 347L 12-29 | ✓test; cls:IngestReceiptBuilder(9m:nextRequestId,extractChatId,parseMergeOptions,snapshotPreState,buildReceipts,emitStartLog,emitCommitLogs,emitQuarantineLog,+1)
- PortableStager.py | 10.5K 268L 12-19 | ✓test; cls:PortableStager(9m:normalizeText,computeSha12,computeFileSha12,writeTextAtomic,stageFiles,applySearchReplacePatch,stagePart,inspectPendingParts,+1)
- ProcessRunner.py | 11.1K 290L 12-26 | ✓test; cls:ProcessRunner(6m:normalizeOs,loadCommonSandbox,popenGroupKwargs,terminateTree,run,describeCapabilities)
- ServiceLifecycle.py | 15.3K 398L 12-26 | ✓test; cls:ServiceLifecycle(10m:serverScriptPath,serviceArtifactPath,setup,start,stop,status,doctor,renderServiceArtifact,+2)
- TodoPluginHook.py | 15.6K 385L 12-29 | ✓test; cls:TodoPluginHook(10m:isAvailable,loadTodoHandlerClass,buildTodoPaths,hasTodoChannels,supportsExtendedRoute,describe,extractIngestOpts,dispatchCaptureBlocks,+2)
- WorkspacePaths.py | 5.9K 143L 12-26 | ✓test; cls:WorkspacePaths(11m:sanitizeScopeId,withScope,normalizeRelPath,resolveSafePath,formatRel,serverDataDir,partialFilesDir,packsDir,+3)

## chatx/tests/javascript/mxy/chatx (130 files, 2.27M)
- GemxHudViewTestHarness.js | 4.3K 160L 12-06 | fn:makeDomNode,collectNodes
- SprintControllerTestHarness.js | 9.0K 261L 12-26 | cls:MemSessionStorage; fn:unwrapCaptureFenceForMockBridge,makeTurnFromRawBlock,buildSampleManifest,+2
- TestArchiveHudController.js | 18.8K 549L 12-27 | cls:MiniRailEl
- TestAttachCardController.js | 51.3K 1167L 12-26 | cls:MemSession
- TestAttachmentMimeNormalizer.js | 5.2K 110L 12-26
- TestAttachSubCardHelper.js | 14.3K 270L 12-26
- TestBackgroundComposerRelay.js | 30.5K 747L 12-26
- TestBackgroundKeepaliveAndAttachSeed.js | 22.6K 619L 12-27
- TestBackgroundMediaHydrator.js | 18.5K 419L 12-27
- TestBackgroundWorker.js | 65.1K 1440L 12-27 | cls:Sprint2cR3StageFirstMockOrderSuite,Sprint2cR5BackgroundKeepAwakeSuite,+1
- TestBinaryMediaSpecHydrator.js | 8.9K 257L 12-26
- TestBlockDispositionTracker.js | 6.4K 140L 12-26 | cls:MemStore
- TestBridgeSocketPool.js | 15.7K 509L 12-26
- TestBusyStreamWaiter.js | 14.7K 443L 12-26 | cls:FakeCoord
- TestCdkThinkingProbe.js | 11.6K 307L 12-26
- TestCompactionDomRescuer.js | 3.9K 108L 12-26
- TestCompactionGuardController.js | 53.4K 1049L 12-26 | cls:Sprint3cR1ComposerQuillListSuite,Sprint2e1bR2CompactionProofAndToastSuite,+2
- TestComposerDomStamper.js | 13.3K 372L 12-27
- TestComposerEnterKeyGuard.js | 17.7K 526L 12-26
- TestEmailCardMountAdapter.js | 6.3K 157L 12-26
- TestEmailDraftCardController.js | 7.0K 199L 12-26
- TestEmailReadCardController.js | 6.2K 194L 12-26
- TestExecCardController.js | 5.6K 182L 12-26
- TestExtensionReloader.js | 8.0K 237L 12-26
- TestFailedTurnRecoveryTracker.js | 42.6K 781L 12-26 | cls:MemSessionStorage
- TestFailureLogDeduplicator.js | 6.6K 172L 12-26 | cls:Sprint2cR3UnmountedUploadGuardSuite
- TestFormCaptureController.js | 8.5K 246L 12-27
- TestGeminiChatHarvester.js | 65.1K 1204L 12-27 | cls:SynthNode
- TestGeminiHarvestTurnCache.js | 17.9K 454L 12-26
- TestGemxBootstrap.js | 27.8K 740L 12-26 | cls:FakeCustomEvent,TrackingObs
- TestGemxConfig.js | 34.1K 747L 12-27
- TestGemxConfigRfq.js | 3.4K 98L 12-26
- TestGemxHudView.js | 81.9K 1617L 12-29
- TestGemxHudViewAttachAndSync.js | 26.1K 760L 12-26
- TestGemxHudViewGuardAndCards.js | 24.6K 642L 12-26
- TestGemxHudViewNavAndQuarantine.js | 24.0K 747L 12-27
- TestGemxHudViewPhasePollAndSeed.js | 7.8K 242L 12-26 | cls:FakeEl
- TestGemxRouteGate.js | 5.5K 144L 12-26
- TestHarvestSettlementThinkingHelper.js | 19.6K 512L 12-26
- TestHarvestSinglePass.js | 8.6K 199L 12-26
- TestHodoBridgeClient.js | 30.1K 786L 12-29
- TestHudActionsMenuController.js | 19.3K 571L 12-27
- TestHudDragController.js | 6.8K 193L 12-26
- TestHudShortcutModal.js | 7.9K 260L 12-26
- TestHudToastSurfaceHelper.js | 8.2K 207L 12-26 | cls:MemSessionStore
- TestHudTopRailCompactHelper.js | 2.6K 60L 12-26
- TestIdleTabDomPollGuard.js | 12.5K 400L 12-26 | cls:FakeMutationObserver,TrackingObserver,+1
- TestIngestReceiptDrawer.js | 8.2K 223L 12-29
- TestInteractivePickerFailOpenPolicy.js | 8.5K 203L 12-26
- TestKvCacheLedger.js | 21.9K 666L 12-26
- TestKvGuardAutoArm.js | 3.3K 109L 12-26
- TestKvGuardStorageAndUiHelper.js | 15.3K 403L 12-26
- TestLiveTurnIndexTracker.js | 5.7K 137L 12-26
- TestLiveUiSelfTestRunner.js | 8.2K 188L 12-27
- TestManifestPermissionValidator.js | 4.7K 150L 12-26
- TestMarkdownTurnSanitizer.js | 3.5K 86L 12-26
- TestModelTierExecutionHelper.js | 32.8K 740L 12-27
- TestPortalFormAssistOverlay.js | 8.4K 220L 12-27
- TestPortalFormBridgeRouter.js | 12.4K 323L 12-26
- TestPortalFormFiller.js | 9.5K 238L 12-27 | cls:FakeEvent,FakeInput,+2
- TestPortalFormScraper.js | 7.6K 199L 12-27
- TestPreMountRollbackRecoveryHelper.js | 15.2K 461L 12-26
- TestPreSendThinkingGuard.js | 9.9K 260L 12-27
- TestProbeCardController.js | 42.4K 978L 12-26 | cls:MemSessionStorage
- TestPromptAttachmentInjector.js | 29.3K 741L 12-26 | cls:MemSessionStorage
- TestPromptPicklistController.js | 6.8K 212L 12-26
- TestQuarantineRepairController.js | 17.7K 456L 12-29 | cls:FakeCtrl
- TestQuarantineView.js | 17.1K 526L 12-29
- TestQuotaHudPillController.js | 8.8K 279L 12-26
- TestQuotaMonitorService.js | 24.8K 731L 12-26
- TestReadCardController.js | 28.2K 743L 12-26 | cls:MemSessionStore
- TestRefusalStrikeLedger.js | 10.0K 227L 12-26
- TestResponseActionBarController.js | 3.6K 99L 12-26
- TestRetryDraftFormatter.js | 7.1K 171L 12-26
- TestRetryFileSpecRelay.js | 5.6K 137L 12-26
- TestSeedHudRenderer.js | 24.7K 738L 12-26 | cls:MiniEl
- TestSelectionGuard.js | 6.8K 183L 12-26
- TestServiceWorkerImportVerifier.js | 4.9K 141L 12-26
- TestSprintArchetypeHelper.js | 9.8K 273L 12-26
- TestSprintAudioNotifier.js | 12.8K 329L 12-26
- TestSprintBatchHydrator.js | 65.9K 1577L 12-26 | cls:StrictReceiverController
- TestSprintBatchTableView.js | 6.7K 150L 12-26
- TestSprintCompletionAutomator.js | 12.9K 370L 12-26 | cls:FakeObserver
- TestSprintContextGate.js | 36.7K 747L 12-26
- TestSprintController.js | 84.5K 1778L 12-26 | cls:Sprint2cR2ErrorStreamDraftSuite
- TestSprintControllerDiscoveryAndQuota.js | 24.0K 746L 12-26
- TestSprintControllerLedgerAndYolo.js | 19.4K 609L 12-26
- TestSprintControllerLoopAndBlocks.js | 15.6K 476L 12-26
- TestSprintControllerQuarantineAndGate.js | 18.3K 591L 12-26
- TestSprintControllerReconcileAndRetry.js | 22.7K 675L 12-26
- TestSprintControllerStabilization.js | 29.4K 743L 12-26
- TestSprintControllerThinkingAndSend.js | 31.6K 672L 12-26
- TestSprintCorpusWaveHydrator.js | 10.2K 267L 12-26
- TestSprintDiscoveryCoalescer.js | 20.0K 533L 12-26
- TestSprintDuplicateLaunchGuard.js | 8.1K 217L 12-26
- TestSprintEntropyBatchAdvisor.js | 6.5K 172L 12-26
- TestSprintExecutionGatekeeper.js | 66.9K 1259L 12-26 | cls:Sprint2cR3ConfigAndRootStage4MappingSuite,Sprint2cR4GatekeeperAndBadgeStateSuite,+2
- TestSprintHandoffRecoveryHelper.js | 23.4K 683L 12-26
- TestSprintHudRenderer.js | 89.5K 2079L 12-26 | cls:Batch2cHaltedResumeHudSuite,Sprint2cR3ScopedStage4PillSuite,+2
- TestSprintHydrationSlicePlanner.js | 10.9K 300L 12-26
- TestSprintIdLock.js | 5.0K 119L 12-26
- TestSprintManualActionsView.js | 7.4K 199L 12-26
- TestSprintOoTrimHelper.js | 10.6K 303L 12-26
- TestSprintPackPruner.js | 17.2K 434L 12-26
- TestSprintPlanCardView.js | 8.7K 204L 12-26
- TestSprintPlanLedgerSync.js | 16.7K 468L 12-26
- TestSprintQueueDrainHelper.js | 2.5K 79L 12-26
- TestSprintQuotaPacer.js | 12.7K 280L 12-26
- TestSprintRecoveryCleaner.js | 16.8K 481L 12-26
- TestSprintRepairDiskGuard.js | 4.3K 131L 12-26
- TestSprintRepairPromotionGuard.js | 10.8K 320L 12-26
- TestSprintRuntimeCoordinator.js | 43.9K 875L 12-26 | cls:Sprint2cR4CoordinatorDedupSuite,Sprint2cR4bCoordinatorCrossSprintGuardSuite,+1
- TestSprintSessionBackupStore.js | 8.1K 228L 12-26
- TestSprintSettlementRechecker.js | 17.5K 562L 12-26
- TestSprintTabKeepAwake.js | 16.9K 403L 12-27
- TestSprintTitlePin.js | 7.0K 199L 12-26 | cls:FakeObserver,TrackingObserver
- TestSprintTurnSublistRenderer.js | 6.0K 178L 12-26
- TestSprintTurnWatermarkGuard.js | 10.9K 344L 12-26
- TestSprintUploadScope.js | 5.8K 155L 12-26
- TestSprintVcsReceiptView.js | 4.2K 135L 12-26
- TestStagedDraftRevoker.js | 20.1K 608L 12-26
- TestStagePayloadNormalizer.js | 9.2K 243L 12-26
- TestStreamLockAutoPolicy.js | 7.6K 236L 12-26
- TestTabPaceIpcGuard.js | 6.5K 193L 12-26
- TestTabPickerSeeder.js | 30.8K 742L 12-26
- TestTabTelemetryReporter.js | 4.8K 141L 12-26
- TestTurnAndThoughtInspector.js | 42.1K 1014L 12-26 | cls:Batch2cTurnWeakMapCacheSuite
- TestTurnArchiveBadgeController.js | 4.8K 143L 12-26
- TestTurnTelemetryTracker.js | 10.7K 285L 12-26
- TestWindowBoundsController.js | 10.0K 314L 12-26

## chatx/tests/javascript/mxy/chatx/dom (2 files, 6.3K)
- TestDomCanary.js | 3.5K 85L 12-26
- TestDomSkeletonNormalizer.js | 2.8K 60L 12-26

## chatx/tests/python/mxy/chatx/server (8 files, 67.1K)
- TestBridgeHandler.py | 19.2K 421L 12-29 | cli; cls:TestBridgeHandler(11m)
- TestHarnessRoute.py | 6.1K 149L 12-29 | cli; cls:_FakeHarnessRunner(2m),TestHarnessRoute(7m)
- TestIngestReceiptBuilder.py | 6.5K 150L 12-29 | cli; cls:TestIngestReceiptBuilder(4m)
- TestPortableStager.py | 5.7K 128L 12-26 | cli; cls:TestPortableStager(7m)
- TestProcessRunner.py | 6.0K 157L 12-26 | cli; cls:_FakeProc(3m),TestProcessRunner(7m)
- TestServiceLifecycle.py | 5.8K 142L 12-26 | cli; cls:TestServiceLifecycle(4m)
- TestTodoPluginHook.py | 12.7K 277L 12-29 | cli; cls:TestTodoPluginHook(7m)
- TestWorkspacePaths.py | 5.1K 118L 12-26 | cli; cls:TestWorkspacePaths(8m)

---

## Project: core

Source: core/docs/INVENTORY.md

## core (4 files, 2.0K)
- .gitignore | 904B 65L 12-26
- Makefile | 712B 15L 12-26
- package.json | 173B 7L 12-26 | json:dict(name,version,private,+2)
- project.json | 265B 13L 12-26 | json:dict(schema_version,name,version,+5)

## core/bin (8 files, 75.8K)
- codemod_style.py | 24.4K 716L 12-26 | cli; fn:isClassToken,rewriteDirectImports,loadRenameMap,+6
- count_tokens.py | 8.3K 254L 12-26 | cli; fn:configureUtf8Streams,buildParser,resolveInputs,+2
- fill_pdf.py | 3.2K 104L 12-26 | cli; fn:buildParser,main
- init_mail_credentials.py | 8.3K 248L 12-26 | cli; fn:buildParser,runCli,main
- install_workspace_env.py | 5.5K 159L 12-26 | cli; fn:buildParser,formatReport,main
- mxy_repos.py | 13.1K 319L 12-27 | cli; fn:buildParser,runCli,main
- sync_prompts.py | 3.7K 128L 12-26 | cli; fn:buildParser,runCli,main
- sync_vendor.py | 9.4K 277L 12-26 | cli; fn:configureUtf8Streams,computeLfSha256,snapshotPreSyncShas,+3

## core/data (2 files, 5.4K)
- vendor_targets.json | 3.5K 99L 12-26 | json:dict(schemaVersion,sourceDir,targets)
- workspace_root_policy.json | 1.9K 83L 12-27 | json:dict(schemaVersion,files)

## core/docs (8 files, 242.0K)
- AGENTS.md | 3.2K 50L 12-26
- CHANGELOG.md | 27.0K 493L 12-24
- CLI.md | 8.4K 160L 12-27
- DECISIONS.md | 5.9K 107L 12-07
- DESIGN.md | 6.6K 106L 12-26
- IMPLEMENTATION.md | 2.6K 40L 12-26
- INTERFACE.md | 187.5K 1545L 12-29
- ROADMAP.md | 1007B 21L 12-26

## core/lib/javascript/mxy/core/chromex (33 files, 787.5K)
- AlternatePickerAdapter.js | 71.5K 744L 12-23 | ✓test; cls:AlternatePickerAdapter(6m:name,ensureThinkingLevel,ensureModelAndThinking,getMainWorldBootstraps,getMainWorldBootstrap,installInCurrentContext)
- CdpTabKeepAwake.js | 56.8K 746L 12-24 | ✓test; cls:CdpTabKeepAwake(14m:bindChromeApi,isHeld,isSuppressedByUser,clearUserSuppression,getTabStatus,createIpcBreaker,acquire,syncActive,+6); fn:installCdpTabKeepAwakeRouter
- DomFileChipHelper.js | 25.9K 309L 12-17 | ✓test; cls:DomFileChipHelper(11m:toSafeUploadName,extractUploadStem,doesChipEntryMatchSpec,hasNewChipForSpec,findMissingSpecsAgainstChips,hasUploadAffordanceInDoc,collectAttachmentChips,collectPriorityDropTargets,+3)
- FlightEventRingBuffer.js | 5.9K 158L 12-08 | ✓test; cls:FlightEventRingBuffer(8m:capacity,size,record,recordStateTransition,snapshot,clear,getMainWorldBootstrap,installInCurrentContext)
- FsHandleStore.js | 5.4K 167L 11-17 | ✓test; cls:FsHandleStore(10m:open,saveHandle,loadHandle,verifyPermission,splitRelPath,resolveDirChain,readTextFile,readBinaryBase64,+2)
- GeminiAccountIdentity.js | 10.8K 228L 12-02 | ✓test; cls:GeminiAccountIdentity(4m:extractVerifiedAccountIdentity,buildAccountScopedGeminiUrl,getMainWorldBootstrap,installInCurrentContext); fn:extractVerifiedAccountIdentity,buildAccountScopedGeminiUrl
- GeminiComposerUploader.js | 79.9K 487L 12-24 | ✓test; cls:GeminiComposerUploader(12m:toSafeUploadName,inferUploadMime,extractUploadStem,doesChipEntryMatchSpec,hasNewChipForSpec,findMissingSpecsAgainstChips,hasUploadAffordanceInDoc,clearComposerAttachmentChips,+4)
- GeminiMainWorldKernel.js | 25.1K 403L 12-23 | ✓test; cls:GeminiMainWorldKernel(4m:getMainWorldBootstrap,getMainWorldBootstraps,getMainWorldSleepBootstrap,installInCurrentContext)
- GeminiModalAndPickerRuntime.js | 62.0K 706L 12-23 | ✓test; cls:GeminiModalAndPickerRuntime(6m:dismissWellnessBreakModal,scrapeCatalogFromDoc,resolveClosestLiveOption,getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- GeminiModelCatalogScraper.js | 17.9K 332L 12-22 | ✓test; cls:GeminiModelCatalogScraper(11m:VERSION,normalizeSlotKey,slugifyModelLabel,normalizeThinkingLevel,scrapeCatalogFromDoc,buildSlotCatalogSnapshot,diffCatalogAgainstExpected,resolveClosestLiveOption,+3)
- GeminiPageRuntime.js | 17.4K 300L 12-24 | ✓test; cls:GeminiPageRuntime(16m:getMainWorldBootstrap,getMainWorldPickerBootstrap,getMainWorldWellnessBootstrap,getMainWorldSleepBootstrap,dismissWellnessBreakModal,serializeUiAnomalySnapshot,extractVerifiedAccountIdentity,buildAccountScopedGeminiUrl,+8)
- GeminiPageStateMonitor.js | 32.2K 669L 12-23 | ✓test; cls:GeminiPageStateMonitor(15m:DEFAULT_CHAR_VELOCITY_WINDOW_MS,DEFAULT_STALE_STREAM_AUTO_HEAL_MS,ensureNodeTurnUid,extractNodeMessageId,buildTurnFingerprint,evaluateBaselineAdvancement,hasCompletedThoughtDurationLabel,evaluateThinkingActivity,+7)
- GeminiPickerAndIdentity.js | 15.0K 230L 12-23 | ✓test; cls:GeminiPickerAndIdentity(3m:getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- GeminiResponseActionBar.js | 7.7K 173L 12-16 | ✓test; cls:GeminiResponseActionBar(6m:findMaxBacktickRun,wrapMarkdownFence,extractRawMarkdown,buildCopyPayload,copyTextToClipboard,buildActionDescriptors)
- GeminiSidebarController.js | 13.6K 224L 12-17 | ✓test; cls:GeminiSidebarController(8m:formatCanonicalSprintTitle,extractChatIdFromUrl,isSidebarMounted,findChatRowInSidebar,renameChatInSidebar,getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- GeminiStreamAndStopRuntime.js | 55.2K 469L 12-23 | ✓test; cls:GeminiStreamAndStopRuntime(4m:detectZombieReconnectBanner,getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- GeminiUiAnomalySerializer.js | 17.0K 271L 12-22 | ✓test; cls:GeminiUiAnomalySerializer(6m:classifyNodePriority,serializeUiAnomalySnapshot,sanitizeShortText,utf8ByteLength,getMainWorldBootstrap,installInCurrentContext); fn:serializeUiAnomalySnapshot
- GeminiUsageScraper.js | 19.4K 464L 12-17 | ✓test; cls:GeminiUsageScraper(8m:extractAccountSlot,buildUsageUrl,parsePercentage,parseResetTimestamp,isSignInOrWafHtml,parseUsageHtml,parseUsageDom,parseUsageSnapshot)
- GemMenuPopoverAdapter.js | 14.2K 226L 12-01 | ✓test; cls:GemMenuPopoverAdapter(5m:name,ensureThinkingLevel,getMainWorldBootstraps,getMainWorldBootstrap,installInCurrentContext)
- HumanPaceClock.js | 7.7K 169L 12-24 | ✓test; cls:HumanPaceClock(6m:resolveRange,sampleDelayMs,dwell,getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- KvPossessionLedger.js | 34.2K 749L 12-23 | ✓test; cls:KvPossessionLedger(15m:classifyTurnBand,generateHexSecret,stripFencedCodeBlocks,allocateFilePadId,nextFilePadId,generateTurn1Pad,generateFileEofPad,registerFilePad,+7)
- PeriodicTablePickerGuard.js | 13.4K 245L 12-22 | ✓test; cls:PeriodicTablePickerGuard(5m:getPreSyncBootstraps,getPostSyncBootstraps,getMainWorldBootstraps,getMainWorldBootstrap,installInCurrentContext)
- PickerClosedPillResolver.js | 35.5K 605L 12-22 | ✓test; cls:PickerClosedPillResolver(14m:isExplicitModeSwitcher,unoccludeMobileSidenav,normalizeSlotKey,normalizeModelAndGear,parseCurrentlyAriaLabel,readPickerSpans,recordVerifiedPickerState,invalidateVerifiedPickerCache,+6)
- PickerSubmenuHelper.js | 17.3K 309L 12-22 | ✓test; cls:PickerSubmenuHelper(12m:FAMILY_TOKENS,normalizeModelText,extractFamily,normalizeGear,parseCurrentlyAriaLabel,isThinkingSubmenuRow,findThinkingSubmenuRow,expandThinkingSubmenu,+4)
- PromptAttachmentGuard.js | 30.0K 740L 12-07 | ✓test; cls:PromptAttachmentGuard(12m:stripIgnoredRegions,normalizeAttachmentToken,editDistance,doesCandidateMatchClaim,extractAttachmentClaims,evaluatePrompt,collectAvailableAttachments,inspectCurrentComposer,+4)
- SafeTabSpawner.js | 19.8K 467L 12-18 | ✓test; cls:SafeTabSpawner(12m:isSorryOrWafUrl,isUnusualTrafficError,formatWafBlockMessage,formatRetryWait,sanitizeWindowBounds,recordWafBlock,clearWafBlock,getWafStatus,+4)
- TabIpcBreaker.js | 9.8K 218L 12-24 | ✓test; cls:TabIpcBreaker(10m:isInFlight,isTabHung,shouldSkipTick,getTabState,resetTab,clearTab,runWithGuard,sendMessage,+2)
- TabOwnerMutex.js | 10.2K 235L 12-20 | ✓test; cls:TabOwnerMutex(10m:normalizeOwner,generateToken,isLeaseStale,readLease,acquire,heartbeat,release,forceTakeover,+2)
- TabSidePanelRouter.js | 12.9K 398L 11-17 | ✓test; cls:TabSidePanelRouter(11m:install,parseTabIdFromSearch,deriveAccountScopedUrl,isTabOpen,resolveInitialTabId,resolveLockedTab,formatTabStateKey,loadIsolatedTabState,+3)
- ThinkingIdleGuard.js | 8.7K 230L 12-23 | ✓test; cls:ThinkingIdleGuard(11m:bindMonitor,bindHostCallable,hasCompletedDuration,evaluateThinking,hasTelemetryFooter,isSettledErrorStubText,canClearPhantomStop,canAutoHealStream,+3)
- UploadSpinnerTimeoutHelper.js | 11.1K 175L 12-24 | ✓test; cls:UploadSpinnerTimeoutHelper(11m:resolveTimeoutMs,isWedgedSpinnerActive,clearWedgedUploadChips,waitForSpinnerOrTimeout,runWithSpinnerTimeoutRetry,waitColdTabPostUploadSettle,dwellHumanPace,getMainWorldBootstrap,+3)
- WebTurnReadinessMonitor.js | 17.4K 489L 12-17 | ✓test; cls:WebTurnReadinessMonitor(9m:bindHostCallable,normalizeProvider,getAdapterSpec,normalizeSignals,extractDomSignals,evaluateReadiness,isBusySnapshot,observe,+1)
- WorkerTimer.js | 6.6K 216L 12-09 | ✓test; cls:WorkerTimer(8m:bindHostFn,canUseBlobWorker,sleep,dispose,resetSharedInstance,formatTabLockName,runWithWakeLock,runWithTabWakeLock)

## core/lib/javascript/mxy/core/markdown (1 files, 10.5K)
- MarkdownFenceCodec.js | 10.5K 290L 12-14 | ✓test; cls:MarkdownFenceCodec(6m:hasSanitizerCorruption,normalizePipeEscapes,stripBracketTrailers,unwrapOuterFence,stripDuplicatedLineOverlap,smartJoinChunks)

## core/lib/javascript/mxy/core/prompts (1 files, 12.7K)
- PromptCatalog.js | 12.7K 370L 12-26 | ✓test; cls:PromptCatalog(12m:normalizeStem,resetCache,setCatalog,loadFromFile,preload,getCatalog,extractSection,hydrateVars,+4)

## core/lib/javascript/mxy/core/sprint (4 files, 92.2K)
- SprintManifestValidator.js | 43.6K 722L 12-16 | ✓test; cls:SprintManifestValidator(16m:isValidSprintId,checkExpectedFilesCap,normalizeRelPath,isAlwaysGatedPath,isSafeRelPath,deriveTestMirrorPath,normalizeGear,normalizeAutonomyMode,+8)
- SprintPlanReducer.js | 22.7K 474L 12-15 | ✓test; cls:SprintPlanReducer(26m:normalizeRelPath,isAlwaysGatedPath,isSafeRelPath,deriveTestMirrorPath,isDataOnlyArtifactPath,isDataOnlyManifestOrSeed,formatSprintPackName,normalizeGear,+18)
- SprintUpdateNormalizer.js | 22.9K 541L 12-16 | ✓test; cls:SprintUpdateNormalizer(9m:deriveTestMirrorPath,pairFilesWithTestMirrors,partitionBatchFiles,autoSplitBatches,autoSplitSplitCurrent,dedupeBatchesById,normalizeSplitCurrent,dedupeUpdateBatches,+1)
- WorkspaceRootPolicy.js | 3.0K 121L 12-27 | ✓test; cls:WorkspaceRootPolicy(3m:rootModeBFiles,rootGovernanceFiles,isRootAllowedFile)

## core/lib/python/mxy/core (1 files, 4.7K)
- __init__.py | 4.7K 141L 12-26 | cls:_CommonPackageModule(0m)
- [cache/archive] archive/ | 4 files, 39.0K (collapsed)

## core/lib/python/mxy/core/harness (7 files, 50.6K)
- __init__.py | 382B 13L 12-29
- AcpDriver.py | 10.2K 277L 12-29 | ✓test; cls:AcpDriver(4m:buildCommand,encodeRpc,parseRpcLine,run)
- HarnessRunner.py | 3.5K 85L 12-29 | ✓test; cls:HarnessRunner(3m:listProviders,doctor,runTask)
- HarnessSpec.py | 9.9K 262L 12-29 | ✓test; cls:HarnessSpec(6m:listProviders,getProvider,resolveBinary,detectProviders,normalizeRequest,buildResult)
- LocalFarmDriver.py | 9.2K 233L 12-29 | ✓test; cls:LocalFarmDriver(5m:isSdkAvailable,describe,buildChatUrl,buildChatPayload,run)
- PostRunVerifier.py | 9.8K 249L 12-29 | ✓test; cls:PostRunVerifier(5m:checkPythonSyntax,checkJsSyntax,checkWorkspaceVerifiers,runAffectedTests,verifyAll)
- PrintDriver.py | 7.7K 200L 12-29 | ✓test; cls:PrintDriver(3m:buildCommand,parseJsonOutput,run)

## core/lib/python/mxy/core/ledger (6 files, 55.1K)
- __init__.py | 359B 13L 12-26
- ByteWatermark.py | 8.1K 222L 12-26 | ✓test; cls:ByteWatermark(7m:loadAll,getEntry,fingerprintFile,isRotated,commitOffset,reset,readNewLines)
- CasBlobStore.py | 6.2K 177L 12-26 | ✓test; cls:CasBlobStore(11m:computeSha256,computeFileSha256,normalizeExt,blobPath,exists,putBytes,putText,putFile,+3)
- DwellSynthesizer.py | 25.5K 727L 12-19 | ✓test; cls:DwellSynthesizer(6m:normEventType,dedupRecords,clampIntervals,synthesize,summarizeDwell,toLedgerRecords)
- EventLedger.py | 8.3K 230L 12-26 | ✓test; cls:EventLedger(8m:dayPath,listDays,append,appendBatch,iterRecords,readDay,compressDay,countRecords)
- LedgerRecord.py | 6.6K 180L 12-19 | ✓test; cls:LedgerRecord(7m:msToDateYmd,computeEventId,validate,toDict,toJsonLine,fromDict,fromJsonLine)

## core/lib/python/mxy/core/log (5 files, 30.2K)
- __init__.py | 349B 13L 12-26
- Logger.py | 5.1K 150L 12-26 | ✓test; cls:_FlushingStreamHandler(1m),Logger(5m:resolveLevel,buildFormatter,configureHandler,getLogger,detachHandlers)
- ProgressColumn.py | 7.4K 204L 12-17 | ✓test; cls:ProgressColumn(11m:sanitizeText,withWidth,formatHeader,formatDivider,formatValue,formatCell,indexColumn,uidColumn,+3)
- ProgressTable.py | 8.5K 227L 12-17 | ✓test; cls:ProgressTable(8m:autoStepEvery,start,elapsedSec,formatTitle,formatHeaderLines,formatRow,step,note)
- TextTable.py | 8.9K 233L 12-29 | ✓test; cls:TextTable(8m:totalWidth,formatHeaderLines,formatRow,renderLines,render,writeHeader,writeRow,writeRows)

## core/lib/python/mxy/core/mail (8 files, 112.3K)
- __init__.py | 349B 13L 12-26
- AccountConfig.py | 13.9K 360L 12-26 | ✓test; cls:AccountConfig(10m:senderHeader,toRedactedDict,resolvePassword,defaultCredentialsPath,checkPermissions,fromDict,listAccounts,fromEnv,+2)
- AttachmentReader.py | 15.2K 395L 12-18 | ✓test; cls:AttachmentReader(10m:extractDocx,extractPptx,ocrPdf,extractText,textDigest,sanitizeStem,shouldInline,buildPreview,+2)
- CredentialsStore.py | 12.0K 316L 12-26 | ✓test; cls:CredentialsStore(7m:credentialsPath,loadRaw,saveRaw,initAccount,removeAccount,listAccounts,verifyFile)
- ImapClient.py | 17.9K 511L 12-18 | ✓test; cls:ImapClient(15m:connect,safeLogout,quoteRaw,selectMailbox,searchRaw,fetchHeaders,indexHeaders,threadIdsForUids,+7)
- MimeCodec.py | 26.9K 719L 12-18 | ✓test; cls:MimeCodec(15m:escapeMdCell,sanitizeProse,stripMd,formatInlineMd,classifyListLine,markdownToHtml,parseEmails,parseDomains,+7)
- OpsecGuard.py | 5.8K 169L 12-18 | ✓test; cls:OpsecGuard(5m:unionForbidden,findViolations,checkOutbound,redactTokens,redactMessage)
- ThreadCleaner.py | 20.2K 544L 12-18 | ✓test; cls:ThreadCleaner(6m:hasInlineCue,stripQuoted,extractBody,detectBounceDsn,isVacationOoo,parseMessage)

## core/lib/python/mxy/core/pdf (7 files, 67.5K)
- __init__.py | 349B 13L 12-26
- PdfDocumentReader.py | 11.8K 332L 12-07 | ✓test; cls:PdfDocumentReader(4m:pageCount,getAcroformFields,getPages,extractPageLayout)
- PdfFontMetrics.py | 8.8K 252L 12-07 | ✓test; cls:PdfFontMetrics(6m:toWinansiBytes,escapePdfLiteral,charWidthEm,measureTextPt,wrapText,fitIntoSlots)
- PdfFormFiller.py | 20.7K 553L 12-07 | ✓test; cls:PdfFormFiller(5m:fromFile,loadSpecJson,inspectDocument,generateGridBytes,fillFromSpec)
- PdfPageBuilder.py | 4.2K 116L 12-07 | ✓test; cls:PdfPageBuilder(1m:buildStreamPage)
- PdfPngSignatureCodec.py | 11.4K 312L 12-07 | ✓test; cls:PdfPngSignatureCodec(3m:loadSignatureXobject,decodeSignatureBytes,fitBoxPreservingAspect)
- PdfStreamPainter.py | 10.3K 324L 12-07 | ✓test; cls:PdfStreamPainter(10m:drawText,drawSlottedText,drawWrappedText,drawImage,drawCheckmark,drawFilledRect,drawRule,drawCalibrationGrid,+2)

## core/lib/python/mxy/core/platform (6 files, 50.0K)
- __init__.py | 361B 13L 12-26
- AtomicUtf8Io.py | 6.6K 205L 12-19 | ✓test; cls:AtomicUtf8Io(7m:normalizeLf,readText,writeBytesAtomic,writeTextAtomic,readJson,writeJsonAtomic,appendLine)
- DesktopLauncher.py | 11.3K 323L 12-19 | ✓test; cls:DesktopLauncher(5m:copyToClipboard,readClipboard,openUrl,openPath,launchEditor)
- OsAdapter.py | 8.4K 223L 12-19 | ✓test; cls:OsAdapter(12m:detectOsFamily,osFamily,isMacOs,isLinux,isWindows,homeDir,userConfigDir,userCacheDir,+4)
- PathNormalizer.py | 6.7K 199L 12-19 | ✓test; cls:PathNormalizer(9m:isWindowsDrive,isUncPath,isAbsoluteCrossOs,toPosix,expandHome,normalizeForOs,toRelativePosix,isWithinRoot,+1)
- ServiceUnitRenderer.py | 16.7K 437L 12-19 | ✓test; cls:ServiceUnitRenderer(6m:defaultInstallPath,renderLaunchdPlist,renderSystemdUnit,renderWindowsStartupBat,renderWindowsTaskXml,renderForOs)

## core/lib/python/mxy/core/sandbox (7 files, 38.1K)
- __init__.py | 360B 13L 12-26
- Interface.py | 3.8K 106L 12-26 | ✓test; cls:Interface(4m:execute,killTree,isSupported,forCurrentOs)
- Linux.py | 7.8K 225L 12-19 | ✓test; cls:Linux(7m:hasBwrap,activeBackendName,isSupported,buildBwrapCommand,buildCommand,killTree,execute)
- MacOs.py | 7.6K 211L 12-19 | ✓test; cls:MacOs(6m:isSupported,escapeSbpl,buildProfile,buildCommand,killTree,execute)
- Policy.py | 5.9K 152L 12-19 | ✓test; cls:Policy(5m:validate,effectiveReadRoots,buildEnv,toDict,fromDict)
- Result.py | 2.6K 71L 12-19 | ✓test; cls:Result(4m:ok,combinedOutput,toDict,fromDict)
- Windows.py | 10.0K 276L 12-19 | ✓test; cls:Windows(4m:isSupported,resolveCwd,killTree,execute)

## core/lib/python/mxy/core/token (6 files, 72.2K)
- __init__.py | 350B 13L 12-26
- GenAiTokenAdapter.py | 4.6K 124L 12-23 | ✓test; cls:GenAiTokenAdapter(4m:resolveApiKey,isConfigured,extractTokenCount,countText)
- LocalTokenizerAdapter.py | 18.9K 492L 12-26 | ✓test; cls:LocalTokenizerAdapter(3m:availableBackends,countHeuristic,countText)
- ModelRegistry.py | 14.5K 406L 12-26 | ✓test; cls:ModelRegistry(8m:normalizeModelKey,parseModelList,registerModel,listModels,searchDirs,findTokenizerAsset,resolve,resolveMany)
- MultiModelTokenCounter.py | 24.4K 631L 12-26 | ✓test; cls:MultiModelTokenCounter(10m:isBinaryFile,discoverFiles,countText,countFile,compareText,countTargets,renderTable,toJsonPayload,+2)
- TokenResult.py | 9.5K 244L 12-23 | ✓test; cls:TokenResult(10m:textMetrics,escapeDisplay,normalizeSpan,charsPerToken,bytesPerToken,toDict,fromDict,formatSpans,+2)

## core/lib/python/mxy/core/web (7 files, 125.0K)
- __init__.py | 349B 13L 12-26
- BlobStoreAdapter.py | 23.3K 611L 12-26 | ✓test; cls:BlobStoreAdapter(9m:parseByteRange,headBlob,getBytes,streamBytes,putBytes,deleteKey,listKeys,getJson,+1)
- BorgWebServer.py | 32.6K 850L 12-26 | ✓test; cls:BorgWebServer(11m:discoverWebProjects,registerAction,buildHealthz,buildStatusz,listArtifacts,streamArtifact,listActions,executeAction,+3)
- CloudRunPortalDeployer.py | 17.8K 553L 12-26 | ✓test; cls:CloudRunPortalDeployer(10m:extractBucketName,defaultServiceAccountEmail,buildArtifactCleanupPolicy,writeCleanupPolicyFile,formatGcloudEnvArg,redactCommandForDisplay,buildInfraProvisioningCommands,stageBuildContext,+2)
- OidcAndMagicLinkAuth.py | 25.6K 670L 12-26 | ✓test; cls:OidcAndMagicLinkAuth(14m:sanitizeRedirectPath,hashPassword,verifyPassword,upsertUser,authenticatePassword,verifyGoogleIdToken,issueMagicLinkToken,buildMagicLinkUrl,+6)
- PortalBundlePublisher.py | 11.8K 346L 12-26 | ✓test; cls:PortalBundlePublisher(5m:computeFileSha256,stageRoleBundles,buildRsyncCommand,publishStagedDir,publishArtifacts)
- RolePolicyEngine.py | 13.7K 362L 12-07 | ✓test; cls:RolePolicyEngine(13m:fromDict,toDict,defineRole,bindUser,isUserAuthorized,resolveUserRoles,expandRoles,effectiveScopes,+5)

## core/lib/python/mxy/core/workspace (18 files, 333.9K)
- __init__.py | 385B 13L 12-26
- AtomicFileWriter.py | 3.2K 105L 12-20 | ✓test; cls:AtomicFileWriter(2m:writeTextAtomic,writeJsonAtomic)
- BaseWorkspacePaths.py | 16.1K 416L 12-27 | ✓test; cls:BaseWorkspacePaths(13m:inferProjectsRoot,resolveWorkspaceRoot,discoverFormalProjects,clearRootPolicyCache,loadRootPolicy,rootModeBFiles,rootGovernanceFiles,rootCatalogFiles,+5)
- CliWrapperCatalog.py | 10.9K 293L 12-28 | ✓test; cls:CliWrapperCatalog(6m:primaryTarget,subcommandTargets,prependArgs,projectDirForSuite,allPrunableNames,isGeneratedWrapper)
- GeminiTokenCounter.py | 16.4K 458L 12-26 | ✓test; cls:GeminiTokenCounter(10m:getDefault,resetSingleton,discoverHfTokenizerJson,resolveTokenizerPath,ensureWorkspaceCache,estimateTokensFromBytes,countText,countTokens,+2)
- NamespaceCodemod.py | 20.8K 504L 12-26 | ✓test; cls:NamespaceCodemod(8m:discoverNamespaceMoves,mapPostMovePath,shouldTransformFile,transformText,planWorkspace,validatePlan,applyPlan,rollbackReceipt)
- PackageExports.py | 9.2K 240L 12-07 | ✓test; cls:_PackageExportModule(0m),PackageExports(8m:isExportableModule,discoverClassNames,unwrapSubmoduleAttr,installModuleClass,loadSymbol,makeGetattr,makeDir,bindPackage)
- ProjectPromptRegistry.py | 30.1K 749L 12-24 | ✓test; cls:ProjectPromptRegistry(9m:discoverProjects,getRuntimeProfile,getProjectAgentsBriefing,renderCompileProjectAgentsPrompt,composeAgentBriefing,validateSprintLifecycleSync,validateSprintPromptTemplates,validateAgentsHygiene,+1)
- ProjectVersionManager.py | 26.2K 649L 12-26 | ✓test; cls:ProjectVersionManager(12m:parseSemver,manifestPath,loadManifest,initManifest,readTargetVersions,checkProjectVersion,bumpVersion,latestGitTag,+4)
- PromptDryVerifier.py | 31.3K 749L 12-26 | ✓test; cli; cls:PromptDryVerifier(12m:discoverProjects,scanCodePrompts,checkSnippetBounds,checkPromptTypography,checkShingleDedup,checkTier1Restatements,checkCoattachmentConflicts,verifyWorkspace,+4); fn:buildParser,main
- PromptLoader.py | 10.9K 301L 12-27 | ✓test; cls:PromptLoader(9m:computeSha12Text,isIgnoredPromptFile,normalizeStem,loadSnippets,expandSnippets,hydrateTemplate,readPromptTemplate,renderPrompt,+1)
- PromptSyncEngine.py | 18.9K 491L 12-27 | ✓test; cls:PromptSyncEngine(11m:normalizeLf,computeSha12,computeSha256,extractSection,compileCatalog,serializeCatalog,resolveTargetPaths,pruneStaleFiles,+3)
- PublicLeakAuditor.py | 25.1K 576L 12-26 | ✓test; cls:PublicLeakAuditor(3m:auditRepo,auditRepos,formatReport)
- RepoManifest.py | 17.7K 436L 12-27 | ✓test; cls:RepoManifest(9m:loadPublic,loadLocal,loadLeakPolicy,isRepoPresent,listRepos,getRepo,registerRepo,unregisterRepo,+1)
- Stage6Cutover.py | 31.9K 712L 12-26 | ✓test; cls:Stage6Cutover(6m:mapPostMovePath,planMoves,shouldTransformFile,transformText,planWorkspace,validatePlan)
- VendorSyncEngine.py | 24.4K 634L 12-26 | ✓test; cls:VendorSyncEngine(7m:computeSha12,renderVendoredModule,parseVendoredModule,loadConfig,renderRootPolicyModule,syncTargets,checkTargets)
- WorkspaceEnvInstaller.py | 30.9K 748L 12-26 | ✓test; cls:WorkspaceEnvInstaller(10m:discoverPythonLibDirs,resolveVenvRoot,resolveSitePackagesDir,resolvePythonExecutable,renderPthContent,renderWrapperScript,installEnv,checkEnv,+2)
- WorkspaceStagingCleaner.py | 9.4K 233L 12-07 | ✓test; cls:WorkspaceStagingCleaner(5m:validateTarget,trashDirFor,rotateToTrash,prepareCleanDir,replaceFromStaging)

## core/tests/javascript/mxy/core/chromex (34 files, 574.8K)
- TestAlternatePickerAdapter.js | 51.9K 795L 12-26 | cls:SyntheticPickerEl,FakeCustomEvent,+1
- TestCdpTabKeepAwake.js | 37.8K 799L 12-26 | cls:FakeFile,FakeDataTransfer
- TestColdTabUploadSettle.js | 8.5K 251L 12-26
- TestDomFileChipHelper.js | 8.6K 196L 12-26
- TestFlightEventRingBuffer.js | 3.1K 88L 12-26
- TestFsHandleStore.js | 4.5K 148L 12-26 | cls:MockIdbFactory,MemDirHandle
- TestGeminiAccountIdentity.js | 6.0K 151L 12-27
- TestGeminiComposerUploader.js | 72.9K 1411L 12-26 | cls:FakeEvent,FakeDragEvent,+7
- TestGeminiMainWorldKernel.js | 21.0K 595L 12-26 | cls:FakeCustomEvent,FakeCustomEvent,+1
- TestGeminiModalAndPickerRuntime.js | 48.8K 793L 12-26
- TestGeminiModelCatalogScraper.js | 7.7K 205L 12-26
- TestGeminiPageRuntime.js | 15.5K 411L 12-27
- TestGeminiPageStateMonitor.js | 25.6K 744L 12-26
- TestGeminiPickerAndIdentity.js | 13.2K 365L 12-27 | cls:FakeCustomEvent
- TestGeminiResponseActionBar.js | 6.4K 163L 12-26
- TestGeminiSidebarController.js | 8.9K 220L 12-26
- TestGeminiStreamAndStopRuntime.js | 39.1K 807L 12-26
- TestGeminiUiAnomalySerializer.js | 12.5K 275L 12-26 | cls:MockSnapshotEl
- TestGeminiUsageScraper.js | 8.0K 204L 12-26
- TestGemMenuPopoverAdapter.js | 6.6K 190L 12-26 | cls:MockGemEl,FakeCustomEvent
- TestHumanPaceClock.js | 4.5K 104L 12-26
- TestKvPossessionLedger.js | 23.3K 490L 12-26
- TestPeriodicTablePickerGuard.js | 4.4K 98L 12-26
- TestPickerClosedPillResolver.js | 27.4K 552L 12-26 | cls:MockPillEl,FakeKeyboardEvent
- TestPickerSubmenuHelper.js | 11.3K 281L 12-26
- TestPromptAttachmentGuard.js | 17.0K 531L 12-26
- TestSafeTabSpawner.js | 20.8K 637L 12-26
- TestTabIpcBreaker.js | 8.2K 217L 12-26
- TestTabOwnerMutex.js | 9.7K 273L 12-26
- TestTabSidePanelRouter.js | 4.3K 138L 12-26
- TestThinkingIdleGuard.js | 11.4K 349L 12-26
- TestUploadSpinnerTimeoutHelper.js | 11.1K 291L 12-26
- TestWebTurnReadinessMonitor.js | 8.2K 260L 12-26
- TestWorkerTimer.js | 6.5K 215L 12-26 | cls:FakeBlob,FakeWorker

## core/tests/javascript/mxy/core/markdown (1 files, 5.9K)
- TestMarkdownFenceCodec.js | 5.9K 172L 12-26

## core/tests/javascript/mxy/core/prompts (1 files, 4.6K)
- TestPromptCatalog.js | 4.6K 158L 12-26

## core/tests/javascript/mxy/core/sprint (4 files, 68.2K)
- TestSprintManifestValidator.js | 27.4K 746L 12-26
- TestSprintPlanReducer.js | 33.7K 892L 12-26 | cls:Sprint2cR4PlanReducerIdempotencySuite
- TestSprintUpdateNormalizer.js | 5.0K 141L 12-26
- TestWorkspaceRootPolicy.js | 2.2K 53L 12-26

## core/tests/python/mxy/core (1 files, 510B)
- __init__.py | 510B 15L 12-26
- [cache/archive] archive/ | 4 files, 20.2K (collapsed)

## core/tests/python/mxy/core/harness (6 files, 35.8K)
- TestAcpDriver.py | 6.5K 177L 12-29 | cli; cls:_FakeAcpProc(4m),TestAcpDriver(6m)
- TestHarnessRunner.py | 5.1K 137L 12-29 | cli; cls:_StubDriver(1m),_StubVerifier(1m),+1
- TestHarnessSpec.py | 5.6K 133L 12-29 | cli; cls:TestHarnessSpec(8m)
- TestLocalFarmDriver.py | 5.7K 157L 12-29 | cli; cls:_FakeHttpResponse(1m),TestLocalFarmDriver(5m)
- TestPostRunVerifier.py | 7.3K 163L 12-29 | cli; cls:TestPostRunVerifier(8m)
- TestPrintDriver.py | 5.6K 155L 12-29 | cli; cls:TestPrintDriver(6m)

## core/tests/python/mxy/core/ledger (5 files, 26.1K)
- TestByteWatermark.py | 4.6K 118L 12-26 | cli; cls:TestByteWatermark(5m)
- TestCasBlobStore.py | 4.1K 104L 12-26 | cli; cls:TestCasBlobStore(5m)
- TestDwellSynthesizer.py | 9.1K 206L 12-26 | cli; cls:TestDwellSynthesizer(11m)
- TestEventLedger.py | 5.0K 126L 12-26 | cli; cls:TestEventLedger(5m)
- TestLedgerRecord.py | 3.3K 96L 12-26 | cli; cls:TestLedgerRecord(5m)

## core/tests/python/mxy/core/log (4 files, 29.8K)
- TestLogger.py | 4.8K 132L 12-26 | cli; cls:_FlushCountingIO(1m),TestLogger(7m)
- TestProgressColumn.py | 7.2K 163L 12-26 | cli; cls:TestProgressColumn(15m)
- TestProgressTable.py | 10.9K 282L 12-26 | cli; cls:_FlushTrackingStream(1m),TestProgressTable(16m)
- TestTextTable.py | 6.9K 171L 12-29 | cli; cls:_FlushTrackingStream(1m),TestTextTable(10m)

## core/tests/python/mxy/core/mail (7 files, 53.9K)
- TestAccountConfig.py | 8.2K 223L 12-26 | cli; cls:TestAccountConfig(7m)
- TestAttachmentReader.py | 7.1K 166L 12-26 | cli; cls:TestAttachmentReader(6m)
- TestCredentialsStore.py | 10.7K 275L 12-26 | cli; cls:_FakeImap(3m),TestCredentialsStore(8m)
- TestImapClient.py | 9.8K 262L 12-26 | cli; cls:_FakeImap(7m),TestImapClient(11m)
- TestMimeCodec.py | 7.4K 191L 12-26 | cli; cls:TestMimeCodec(10m)
- TestOpsecGuard.py | 4.2K 112L 12-26 | cli; cls:TestOpsecGuard(5m)
- TestThreadCleaner.py | 6.4K 175L 12-26 | cli; cls:_StubReader(1m),TestThreadCleaner(7m)

## core/tests/python/mxy/core/pdf (7 files, 27.9K)
- __init__.py | 154B 5L 12-26
- TestPdfDocumentReader.py | 4.2K 115L 12-26 | cli; cls:TestPdfDocumentReader(3m)
- TestPdfFontMetrics.py | 2.8K 79L 12-26 | cli; cls:TestPdfFontMetrics(3m)
- TestPdfFormFiller.py | 12.0K 323L 12-27 | cli; cls:TestPdfFormFiller(5m)
- TestPdfPageBuilder.py | 1.9K 59L 12-27 | cli; cls:TestPdfPageBuilder(1m)
- TestPdfPngSignatureCodec.py | 3.5K 105L 12-26 | cli; cls:TestPdfPngSignatureCodec(2m)
- TestPdfStreamPainter.py | 3.4K 92L 12-27 | cli; cls:TestPdfStreamPainter(3m)

## core/tests/python/mxy/core/platform (5 files, 32.0K)
- TestAtomicUtf8Io.py | 5.1K 132L 12-26 | cli; cls:TestAtomicUtf8Io(7m)
- TestDesktopLauncher.py | 7.1K 184L 12-26 | cli; cls:TestDesktopLauncher(9m)
- TestOsAdapter.py | 5.7K 154L 12-27 | cli; cls:TestOsAdapter(7m)
- TestPathNormalizer.py | 4.3K 114L 12-27 | cli; cls:TestPathNormalizer(6m)
- TestServiceUnitRenderer.py | 9.8K 239L 12-27 | cli; cls:TestServiceUnitRenderer(9m)

## core/tests/python/mxy/core/sandbox (6 files, 35.5K)
- TestInterface.py | 3.8K 102L 12-26 | cli; cls:TestInterface(5m)
- TestLinux.py | 7.8K 208L 12-26 | cli; cls:_FakeProc(2m),TestLinux(8m)
- TestMacOs.py | 8.1K 226L 12-26 | cli; cls:_FakeProc(2m),TestMacOs(8m)
- TestPolicy.py | 4.5K 119L 12-26 | cli; cls:TestPolicy(6m)
- TestResult.py | 2.6K 82L 12-26 | cli; cls:TestResult(4m)
- TestWindows.py | 8.6K 235L 12-26 | cli; cls:_FakeProc(2m),_FakeKernel32(6m),+1

## core/tests/python/mxy/core/token (6 files, 45.7K)
- TestCountTokensCli.py | 10.7K 296L 12-26 | cli; cls:_FakePipeStream(1m),_FakeTtyStream(1m),+5
- TestGenAiTokenAdapter.py | 4.5K 127L 12-26 | cli; cls:_FakeCountResponse(0m),_FakeModelsApi(1m),+2
- TestLocalTokenizerAdapter.py | 8.0K 221L 12-26 | cli; cls:_FakeSpm(2m),_FakeHfEncoding(0m),+5
- TestModelRegistry.py | 6.1K 139L 12-26 | cli; cls:TestModelRegistry(9m)
- TestMultiModelTokenCounter.py | 10.1K 263L 12-26 | cli; cls:_StubHfEncoding(0m),_StubHfTokenizer(1m),+5
- TestTokenResult.py | 6.2K 155L 12-26 | cli; cls:TestTokenResult(10m)

## core/tests/python/mxy/core/web (6 files, 63.9K)
- TestBlobStoreAdapter.py | 8.9K 219L 12-26 | cli; cls:TestBlobStoreAdapter(7m)
- TestBorgWebServer.py | 17.8K 460L 12-27 | cli; cls:TestBorgWebServer(8m)
- TestCloudRunPortalDeployer.py | 7.8K 198L 12-27 | cli; cls:TestCloudRunPortalDeployer(6m)
- TestOidcAndMagicLinkAuth.py | 13.8K 334L 12-27 | cli; cls:TestOidcAndMagicLinkAuth(10m)
- TestPortalBundlePublisher.py | 8.6K 216L 12-27 | cli; cls:TestPortalBundlePublisher(6m)
- TestRolePolicyEngine.py | 7.0K 176L 12-27 | cli; cls:TestRolePolicyEngine(7m)

## core/tests/python/mxy/core/workspace (19 files, 251.8K)
- __init__.py | 1003B 27L 12-26
- TestAtomicFileWriter.py | 4.1K 115L 12-26 | cli; cls:TestAtomicFileWriter(3m)
- TestBaseWorkspacePaths.py | 20.3K 488L 12-27 | cli; cls:TestBaseWorkspacePaths(15m)
- TestCliWrapperCatalog.py | 6.7K 144L 12-28 | cli; cls:TestCliWrapperCatalog(7m)
- TestCodemodStyle.py | 11.2K 277L 12-26 | cli; cls:TestCodemodStyle(7m)
- TestGeminiTokenCounter.py | 13.3K 339L 12-26 | cli; cls:_FakeEncoded(0m),_FakeRustTokenizer(3m),+1
- TestNamespaceCodemod.py | 12.5K 277L 12-26 | cli; cls:TestNamespaceCodemod(7m)
- TestPackageExports.py | 15.5K 372L 12-26 | cli; cls:TestPackageExports(9m)
- TestProjectPromptRegistry.py | 26.4K 624L 12-26 | cli; cls:TestProjectPromptRegistry(13m)
- TestProjectVersionManager.py | 11.0K 248L 12-26 | cli; cls:TestProjectVersionManager(6m)
- TestPromptDryVerifier.py | 12.4K 275L 12-26 | cli; cls:TestPromptDryVerifier(7m)
- TestPromptLoader.py | 8.6K 209L 12-27 | cli; cls:TestPromptLoader(5m)
- TestPromptSyncEngine.py | 11.4K 290L 12-27 | cli; cls:TestPromptSyncEngine(7m)
- TestPublicLeakAuditor.py | 10.1K 226L 12-26 | cli; cls:TestPublicLeakAuditor(5m)
- TestRepoManifest.py | 19.4K 477L 12-27 | cli; cls:TestRepoManifest(11m)
- TestStage6Cutover.py | 18.0K 416L 12-26 | cli; cls:TestStage6Cutover(10m)
- TestVendorSyncEngine.py | 19.1K 469L 12-26 | cli; cls:TestVendorSyncEngine(9m)
- TestWorkspaceEnvInstaller.py | 24.6K 560L 12-26 | cli; cls:TestWorkspaceEnvInstaller(11m)
- TestWorkspaceStagingCleaner.py | 6.2K 150L 12-26 | cli; cls:TestWorkspaceStagingCleaner(6m)

---

## Project: finance

Source: finance/docs/INVENTORY.md

## finance (5 files, 13.3K)
- .gitignore | 843B 54L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 1.2K 28L 12-26
- project.json | 221B 12L 12-26 | json:dict(schema_version,name,version,+3)
- README.md | 541B 21L 12-27

## finance/bin (2 files, 20.9K)
- finance_cli.py | 18.1K 474L 12-26 | cli; fn:buildParser,main
- serve_finance.py | 2.8K 100L 12-26 | cli; fn:buildParser,main

## finance/data (1 files, 194B)
- .gitignore | 194B 7L 12-18

## finance/data/demo (3 files, 558B)
- demo_cad_checking.csv | 269B 7L 12-06
- demo_cad_visa.csv | 96B 3L 12-06
- demo_usd_card.csv | 193B 5L 12-06

## finance/data/ledger (1 files, 18.6K)
- journal.jsonl | 18.6K 22L 12-06

## finance/data/portal/advisor (5 files, 13.5K)
- accountant_pack.html | 5.2K 2L 12-06
- accountant_pack.md | 2.7K 68L 12-06
- cra_t2125.csv | 1021B 9L 12-06
- irs_schedule_c.csv | 684B 6L 12-06
- tax_rollup.json | 4.0K 159L 12-06 | json:dict(year,reconciled,pnl_cad,+3)

## finance/data/portal/catalog (1 files, 3.8K)
- artifacts.json | 3.8K 128L 12-18 | json:dict(schema_version,bundle_version,published_at,+3)

## finance/data/portal/family (2 files, 2.9K)
- trial_balance.json | 2.3K 89L 12-06 | json:dict(entry_count,balanced,currencies)
- trial_balance_cad.csv | 664B 12L 12-06

## finance/data/portal/public (1 files, 17.4K)
- demo_bundle.json | 17.4K 752L 12-18 | json:dict(demo_rollup,monte_carlo_default)

## finance/data/reports (14 files, 31.8K)
- accountant_pack_2026.html | 5.2K 2L 12-06
- accountant_pack_2026.md | 2.7K 68L 12-06
- cra_t2125_2026.csv | 1.0K 9L 12-06
- cra_t2125_2026.json | 1.5K 65L 12-06 | json:dict(jurisdiction,forms,currency,+7)
- irs_schedule_c_2026.csv | 704B 6L 12-06
- irs_schedule_c_2026.json | 956B 42L 12-06 | json:dict(jurisdiction,forms,currency,+6)
- monte_carlo_50y.json | 12.2K 601L 12-18 | json:dict(params,seed,paths,+13)
- pnl_cad_2026.csv | 850B 15L 12-06
- pnl_cad_2026.json | 638B 26L 12-06 | json:dict(currency,entity,year,+12)
- pnl_usd_2026.csv | 662B 12L 12-06
- pnl_usd_2026.json | 533B 22L 12-06 | json:dict(currency,entity,year,+12)
- tax_rollup_2026.json | 4.0K 159L 12-06 | json:dict(year,reconciled,pnl_cad,+3)
- trial_balance_cad_2026.csv | 664B 12L 12-06
- trial_balance_usd_2026.csv | 372B 7L 12-06

## finance/data/reports/staged_sources (11 files, 35.5K)
- accountant_pack.html | 5.2K 2L 12-06
- accountant_pack.md | 2.7K 68L 12-06
- advisor_tax_rollup.json | 4.0K 159L 12-06 | json:dict(year,reconciled,pnl_cad,+3)
- cra_t2125.csv | 1021B 9L 12-06
- family_trial_balance.json | 2.3K 89L 12-06 | json:dict(entry_count,balanced,currencies)
- irs_schedule_c.csv | 684B 6L 12-06
- pnl_cad.csv | 794B 15L 12-06
- pnl_usd.csv | 618B 12L 12-06
- public_demo.json | 17.4K 752L 12-18 | json:dict(demo_rollup,monte_carlo_default)
- trial_balance_cad.csv | 664B 12L 12-06
- trial_balance_usd.csv | 372B 7L 12-06

## finance/docs (6 files, 56.5K)
- AGENTS.md | 3.1K 47L 12-26
- CHANGELOG.md | 1.7K 28L 12-18
- CLI.md | 3.3K 64L 12-26
- DECISIONS.md | 14.0K 253L 12-18
- DESIGN.md | 10.9K 193L 12-26
- INTERFACE.md | 23.6K 167L 12-27

## finance/lib/python/mxy/finance (12 files, 171.0K)
- __init__.py | 490B 19L 12-26
- CategoryEngine.py | 19.3K 469L 12-26 | ✓test; cls:CategoryEngine(10m:normalizeMerchant,categorySpec,listCategories,addRule,loadOverrides,setTxOverride,setMerchantOverride,clearOverride,+2)
- LedgerStore.py | 21.2K 495L 12-26 | ✓test; cls:LedgerStore(10m:validateEntry,loadEntries,knownTxIds,appendEntry,recordStatementTx,ingestTransactions,updateCategory,reconcileTransfers,+2)
- MetafinServer.py | 20.7K 510L 12-26 | ✓test; cls:MetafinServer(8m:buildPolicy,buildActions,resolveHostPort,fromEnv,stageBundles,authenticate,dispatchRequest,createHttpServer)
- MonteCarloSim.py | 12.3K 322L 12-06 | ✓test; cls:MonteCarloSim(5m:defaultParams,validateParams,percentileCents,runSim,compareScenarios)
- Paths.py | 6.3K 178L 12-26 | ✓test; cls:Paths(12m:dataDir,localDir,docsDir,binDir,webDir,ledgerDir,reportsDir,portalDir,+4)
- PortalPublisher.py | 15.3K 417L 12-26 | ✓test; cls:PortalPublisher(5m:demoEntries,buildSpecs,stageBundles,publishBundles,planCloudDeploy)
- ReportExporter.py | 18.0K 424L 12-26 | ✓test; cls:ReportExporter(8m:formatDollars,compileTrial,renderTrialCsv,renderPnlCsv,renderTaxCsv,renderMarkdown,renderHtml,exportAll)
- ReportHtmlRenderer.py | 9.8K 248L 12-26 | ✓test; cls:ReportHtmlRenderer(5m:formatDollars,renderPnlSection,renderTaxSection,renderTrialSection,renderDocument)
- StatementParser.py | 18.7K 457L 12-26 | ✓test; cls:StatementParser(9m:computeSha256,parseAmountCents,parseDateIso,parseCsv,parseOfx,parsePdfText,parsePdfBytes,parseFile,+1)
- TaxRollupCompiler.py | 17.1K 419L 12-26 | ✓test; cls:TaxRollupCompiler(6m:compilePnl,compileCraT2125,compileIrsSchedC,compileAll,writeReports,exportReports)
- TransferReconciler.py | 11.9K 295L 12-26 | ✓test; cls:TransferReconciler(4m:extractBankLeg,isHumanLocked,matchTransfers,reconcileLedger)

## finance/tests/python/mxy/finance (11 files, 112.0K)
- TestCategoryEngine.py | 10.3K 275L 12-26 | cli; cls:TestCategoryEngine(12m)
- TestLedgerStore.py | 14.8K 343L 12-26 | cli; cls:TestLedgerStore(12m)
- TestMetafinServer.py | 18.3K 470L 12-27 | cli; cls:_FastSim(1m),TestMetafinServer(12m)
- TestMonteCarloSim.py | 6.3K 160L 12-26 | cli; cls:TestMonteCarloSim(10m)
- TestPaths.py | 8.9K 232L 12-26 | cli; cls:TestPaths(17m)
- TestPortalPublisher.py | 9.0K 232L 12-26 | cli; cls:_FastSim(1m),TestPortalPublisher(9m)
- TestReportExporter.py | 8.2K 201L 12-26 | cli; cls:TestReportExporter(12m)
- TestReportHtmlRenderer.py | 7.7K 203L 12-26 | cli; cls:TestReportHtmlRenderer(9m)
- TestStatementParser.py | 9.4K 239L 12-26 | cli; cls:TestStatementParser(13m)
- TestTaxRollupCompiler.py | 7.9K 199L 12-26 | cli; cls:TestTaxRollupCompiler(8m)
- TestTransferReconciler.py | 11.1K 271L 12-26 | cli; cls:TestTransferReconciler(7m)

## finance/web (3 files, 27.4K)
- app.js | 15.2K 409L 12-06 | cls:MetafinPortalApp(14m:formatCents,makeEl,buildHeaders,fetchJson,downloadExport,reconcileXfers,bindEvents,renderKpis,+6)
- index.html | 8.5K 189L 12-06
- styles.css | 3.8K 249L 12-06

---

## Project: food

Source: food/docs/INVENTORY.md

## food (5 files, 13.4K)
- .gitignore | 714B 39L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 1.5K 35L 12-26
- project.json | 231B 13L 12-26 | json:dict(schema_version,name,port,+4)
- README.md | 521B 21L 12-27

## food/bin (1 files, 649B)
- food.py | 649B 25L 12-26 | cli; fn:main

## food/data (0 files, 0B)
- [cache/archive] exports/ | 1 files, 35.4K (collapsed)
- [cache/archive] portal_bundle/ | 3 files, 90.3K (collapsed)

## food/data/catalog (2 files, 33.3K)
- dri_bounds.json | 8.1K 209L 12-22 | json:dict(schema_version,source,default_profile,+2)
- usda_branded_catalog.json | 25.2K 401L 12-22 | json:dict(schema_version,source,nutrients,+3)

## food/data/fixtures (1 files, 2.8K)
- sample_2026.log | 2.8K 92L 12-22

## food/docs (5 files, 22.8K)
- AGENTS.md | 2.9K 44L 12-26
- CLI.md | 1.3K 24L 12-26
- DECISIONS.md | 2.7K 50L 12-22
- DESIGN.md | 3.9K 70L 12-26
- INTERFACE.md | 12.0K 120L 12-27

## food/lib/python/mxy/food (9 files, 97.2K)
- __init__.py | 1.6K 50L 12-26 | cls:_MetafoodModule(0m)
- BandChartRenderer.py | 16.9K 497L 12-26 | ✓test; cls:BandChartRenderer(3m:renderSvg,renderDashboard,writeCharts)
- DriEvaluator.py | 9.2K 252L 12-22 | ✓test; cls:DriEvaluator(7m:normSex,ageBand,nutrientUnit,profileBounds,classify,evalDay,evalSeries)
- FoodAliasCatalog.py | 9.7K 250L 12-22 | ✓test; cls:FoodAliasCatalog(8m:fromDict,nutrientKeys,nutrientUnits,resolveFood,resolveRecipe,resolveAny,search,summary)
- LogParser.py | 12.0K 352L 12-22 | ✓test; cls:LogParser(7m:normSlug,normUnit,toGrams,extractMeta,parseIngredient,parseText,parseFile)
- MetafoodCli.py | 15.3K 395L 12-26 | ✓test; cls:MetafoodCli(9m:buildParser,runParse,runReport,runCharts,runExport,runCatalog,runStage,runServe,+1)
- MetafoodServer.py | 16.4K 446L 12-26 | ✓test; cls:MetafoodServer(5m:resolveLogPath,loadState,stageBundle,dispatchRequest,createHttpServer)
- NutrientCalculator.py | 12.6K 318L 12-26 | ✓test; cls:NutrientCalculator(8m:emptyTotals,evalEntry,evalMeal,evalDay,evalDoc,evalFile,toExportRecords,writeExportJsonl)
- Paths.py | 3.6K 102L 12-26 | ✓test; cls:Paths(12m:dataDir,catalogDir,catalogPath,driBoundsPath,overridePath,fixturesDir,sampleLogPath,logsDir,+4)

## food/tests/python/mxy/food (8 files, 42.2K)
- TestBandChartRenderer.py | 3.8K 102L 12-26 | cli; cls:TestBandChartRenderer(5m)
- TestDriEvaluator.py | 4.1K 98L 12-26 | cli; cls:TestDriEvaluator(7m)
- TestFoodAliasCatalog.py | 4.5K 117L 12-26 | cli; cls:TestFoodAliasCatalog(6m)
- TestLogParser.py | 6.1K 148L 12-26 | cli; cls:TestLogParser(8m)
- TestMetafoodCli.py | 6.8K 171L 12-26 | cli; cls:TestMetafoodCli(9m)
- TestMetafoodServer.py | 7.0K 154L 12-26 | cli; cls:TestMetafoodServer(7m)
- TestNutrientCalculator.py | 5.1K 126L 12-26 | cli; cls:TestNutrientCalculator(8m)
- TestPaths.py | 4.8K 121L 12-26 | cli; cls:TestPaths(6m)

## food/web (1 files, 6.0K)
- index.html | 6.0K 123L 12-22

---

## Project: learn

Source: learn/docs/INVENTORY.md

## learn (7 files, 14.8K)
- .gitignore | 802B 49L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 1.2K 21L 12-26
- manifest.json | 1.3K 53L 12-26 | json:dict(manifest_version,name,version,+6)
- package.json | 189B 7L 12-26 | json:dict(name,version,private,+2)
- project.json | 330B 17L 12-26 | json:dict(schema_version,name,version,+5)
- README.md | 529B 21L 12-27

## learn/bin (2 files, 15.0K)
- check_learn.js | 10.0K 265L 12-26 | fn:collectJsFiles,validateManifest,checkZeroModeB,+5
- learn_server.py | 5.0K 137L 12-26 | cli; fn:buildParser,loadInstanceConfig,runCheckConfig,+2

## learn/docs (6 files, 55.2K)
- AGENTS.md | 2.6K 41L 12-26
- CHANGELOG.md | 2.4K 43L 12-23
- CLI.md | 1.7K 37L 12-26
- CURRICULUM.md | 6.2K 110L 12-26
- DESIGN.md | 9.4K 163L 12-26
- INTERFACE.md | 32.9K 280L 12-27

## learn/ext (2 files, 7.2K)
- background.js | 4.9K 129L 12-26 | fn:loadBridgeConfig,saveBridgeConfig,createOutbox,+2
- content.js | 2.3K 77L 12-26

## learn/lib/javascript/mxy/core/chromex (2 files, 17.1K)
- TabOwnerMutex.js | 10.4K 238L 12-26 | ✓vendored-test; cls:TabOwnerMutex
- WorkerTimer.js | 6.8K 219L 12-26 | ✓vendored-test; cls:WorkerTimer

## learn/lib/javascript/mxy/learn (4 files, 32.9K)
- DomainAdapter.js | 10.9K 337L 12-19 | ✓test; cls:DomainAdapter(6m:parseUrlSafe,registerAdapter,listDomains,matchDomain,getAdapter,extractContext)
- EduDirectiveParser.js | 8.9K 304L 12-19 | ✓test; cls:EduDirectiveParser(8m:ALLOWED_TAGS,BLOCKED_DEV_TAGS,isAllowedTag,isBlockedModeBTag,extractFourTickBlocks,parsePayload,parse,formatDirectiveBlock)
- OutboxQueue.js | 8.6K 274L 12-22 | ✓test; cls:OutboxQueue(9m:DEFAULT_ENDPOINT_URL,computeBackoffMs,load,save,enqueue,peekReady,size,clear,+1)
- TabGuard.js | 4.5K 144L 12-19 | ✓test; cls:TabGuard(8m:OWNER_ATTR,OWNER_VALUE,inspectRoot,conflictReason,claim,isOwned,release,getStatus)

## learn/lib/python/mxy/learn (2 files, 12.2K)
- __init__.py | 226B 9L 12-26
- InstanceConfig.py | 12.0K 296L 12-26 | ✓test; cls:InstanceConfig(8m:fromDict,loadFromFile,fromEnv,mergeOverrides,validate,toDict,toRedactedDict,saveToFile)

## learn/lib/python/mxy/learn/bridge (4 files, 71.4K)
- __init__.py | 233B 9L 12-26
- GovernancePack.py | 24.4K 646L 12-23 | ✓test; cls:GovernancePack(12m:annualHourTarget,gradeBand,validateSubjectSplits,resolveActivitySplits,logAttendance,attendanceSummary,buildQuarterlyReport,buildSelfDirectedReport,+4)
- MetalearnServer.py | 30.6K 745L 12-26 | ✓test; cls:MetalearnServer(6m:getLearnerState,issueLocalToken,healthSnapshot,dispatchRequest,createHttpServer,serveForever)
- RoleGuard.py | 16.2K 448L 12-26 | ✓test; cls:RoleGuard(11m:fromInstanceConfig,bindUser,assignLearner,verifyLocalRoot,issueSessionToken,issueMagicLink,authenticateRequest,canPerform,+3)

## learn/lib/python/mxy/learn/curriculum (5 files, 56.0K)
- __init__.py | 237B 9L 12-26
- BudgetPlanner.py | 10.9K 276L 12-19 | ✓test; cls:BudgetPlanner(6m:totalBudgetHours,estimateFireSavings,alignCircadianSlots,dailyPlan,projectHorizon,toDict)
- ConceptDag.py | 18.1K 382L 12-19 | ✓test; cls:ConceptDag(13m:addNode,addEdge,getNode,listNodes,directPrereqs,dependents,transitivePrereqs,topologicalOrder,+5)
- FrontierProbe.py | 14.4K 374L 12-19 | ✓test; cls:FrontierProbe(9m:computeFluency,getPosterior,setPrior,posteriorMap,nextProbe,recordResponse,frontierSummary,toDict,+1)
- FsrsScheduler.py | 12.3K 316L 12-19 | ✓test; cls:FsrsScheduler(9m:computeRetrievability,nextIntervalDays,setDomainDecay,getCard,scheduleReview,applyFireReview,dueQueue,toDict,+1)

## learn/lib/python/mxy/learn/learner (4 files, 43.6K)
- __init__.py | 234B 9L 12-26
- LearnerProfile.py | 15.9K 404L 12-26 | ✓test; cls:LearnerProfile(12m:updateDomain,recordPrediction,brierScore,calibrationBias,recordHourOutcome,bestHours,recommendScaffolding,inspectView,+4)
- SensorAdapter.py | 13.0K 319L 12-19 | ✓test; cls:SensorAdapter(7m:registerKind,listKinds,normalizeWearableQs,normalizeArImu,normalizeProsody,normalize,fuseReadings)
- StateEstimator.py | 14.4K 375L 12-19 | ✓test; cls:StateEstimator(7m:scoreBehavior,estimate,estimateWindow,latestState,recentTransitions,resetHistory,toDict)

## learn/tests/javascript/mxy/learn (4 files, 18.0K)
- TestDomainAdapter.js | 6.1K 177L 12-26
- TestEduDirectiveParser.js | 4.1K 122L 12-26
- TestOutboxQueue.js | 4.5K 134L 12-26
- TestTabGuard.js | 3.3K 101L 12-26

## learn/tests/python/mxy/learn (1 files, 6.1K)
- TestInstanceConfig.py | 6.1K 143L 12-27 | cli; cls:TestInstanceConfig(6m)

## learn/tests/python/mxy/learn/bridge (3 files, 35.4K)
- TestGovernancePack.py | 13.2K 294L 12-26 | cli; cls:TestGovernancePack(15m)
- TestMetalearnServer.py | 13.5K 341L 12-27 | cli; cls:TestMetalearnServer(11m)
- TestRoleGuard.py | 8.7K 205L 12-27 | cli; cls:TestRoleGuard(10m)

## learn/tests/python/mxy/learn/curriculum (4 files, 20.8K)
- TestBudgetPlanner.py | 4.4K 98L 12-26 | cli; cls:TestBudgetPlanner(6m)
- TestConceptDag.py | 5.1K 124L 12-26 | cli; cls:TestConceptDag(9m)
- TestFrontierProbe.py | 6.2K 148L 12-26 | cli; cls:TestFrontierProbe(9m)
- TestFsrsScheduler.py | 5.0K 102L 12-26 | cli; cls:TestFsrsScheduler(8m)

## learn/tests/python/mxy/learn/learner (3 files, 19.3K)
- TestLearnerProfile.py | 5.5K 124L 12-26 | cli; cls:TestLearnerProfile(8m)
- TestSensorAdapter.py | 5.8K 166L 12-26 | cli; cls:TestSensorAdapter(8m)
- TestStateEstimator.py | 7.9K 213L 12-26 | cli; cls:TestStateEstimator(8m)

## learn/web (3 files, 32.0K)
- app.js | 19.8K 523L 12-19 | fn:initSessionToken,showBanner,apiFetch,+10
- index.html | 6.7K 158L 12-19
- styles.css | 5.5K 381L 12-19

---

## Project: mail

Source: mail/docs/INVENTORY.md

## mail (5 files, 28.3K)
- .gitignore | 1.3K 71L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 15.8K 343L 12-27
- project.json | 293B 14L 12-26 | json:dict(schema_version,name,version,+6)
- README.md | 529B 21L 12-27

## mail/bin (3 files, 13.1K)
- dispatch_rfqs.py | 1.8K 54L 12-26 | cli; fn:buildCliParser,parseCliArgs,main
- mail_hub.py | 828B 27L 12-26 | cli; fn:main
- run_rfq_auto.py | 10.4K 319L 12-26 | cli; fn:buildParser,parseArgs,run,+1

## mail/data (4 files, 3.56M)
- .gitignore | 277B 22L 12-26
- draft_output.json | 6.6K 53L 11-14 | json:dict(replies_to_stage,quotes_extracted)
- PENDING_DRAFT_PROMPT.md | 48.0K 815L 11-14
- rfq_uid_cache.json | 3.50M large 12-18
- [cache/archive] _uid_attachments/ | 212 files, 68.02M (collapsed)

## mail/data/prompts (0 files, 0B)
- [cache/archive] archive/ | 14 files, 469.3K (collapsed)

## mail/docs (8 files, 194.2K)
- AGENTS.md | 7.9K 114L 12-26
- CHANGELOG.md | 12.8K 230L 12-27
- CLI.md | 10.4K 142L 12-27
- DECISIONS.md | 15.2K 236L 12-07
- DESIGN.md | 16.0K 248L 12-26
- IMPLEMENTATION.md | 2.3K 39L 12-26
- INTERFACE.md | 128.1K 972L 12-27
- ROADMAP.md | 1.5K 26L 12-26

## mail/lib/python/mxy/mail (1 files, 1.5K)
- __init__.py | 1.5K 49L 12-26

## mail/lib/python/mxy/mail/catalog (8 files, 132.8K)
- __init__.py | 596B 21L 12-26
- ContactDir.py | 19.8K 535L 12-26 | ✓test; cls:ContactDir(8m:handlesPath,normalizeChannel,normalizeHandle,loadOverlay,buildDir,upsertHandles,resolveByHandle,resolveTarget)
- ContactUpserter.py | 22.4K 598L 12-26 | ✓test; cls:ContactUpserter(8m:saveJsonAtomic,appendNote,upsertContact,applyUpserts,loadLedger,mergeFacts,saveLedger,writeSummary)
- MimeBuilder.py | 11.2K 305L 12-27 | ✓test; cls:MimeBuilder(14m:parseEmails,parseDomains,vendorEmails,badEmails,extraCc,cleanSubjLabel,mergeCc,bomMeta,+6)
- PackageCatalog.py | 22.4K 535L 12-26 | ✓test; cls:PackageCatalog(13m:defaultDeadline,shortItemLabel,normalizeBomItems,extractBodyTmpl,personKey,parseRoles,filterByCategory,filterByRegex,+5)
- PartyInspector.py | 22.5K 606L 12-26 | ✓test; cls:PartyInspector(7m:formatDirectory,resolveSingle,latestTargetId,ackParty,resolveTranscriptPath,readTranscript,formatDetail)
- ProfileCatalog.py | 16.3K 443L 12-26 | ✓test; cls:ProfileCatalog(8m:profilesPath,builtinProfiles,loadProfiles,getProfile,saveProfile,resolveHooks,validateOutbound,renderDraft)
- ShardLoader.py | 17.6K 449L 12-26 | ✓test; cls:ShardLoader(8m:normalizeSlug,personKey,parseRoles,filterByCategory,compileRegex,filterByRegex,parseShard,buildContacts)

## mail/lib/python/mxy/mail/cli (11 files, 208.2K)
- __init__.py | 592B 21L 12-26
- AstImportAudit.py | 14.0K 389L 12-26 | ✓test; cls:AstImportAudit(10m:clearCache,parseFile,hasPackageExports,enclosingContext,scanRetiredRefs,checkImportTree,checkClassSpanTree,inspectImports,+2)
- CyclePackager.py | 27.7K 639L 12-26 | ✓test; cls:CyclePackager(12m:outputPath,inspectPrompt,resolveContext,resolveTierSpec,renderAlignmentBlock,enrichPrompt,buildAttachSpec,buildPayload,+4)
- CycleRunner.py | 26.0K 658L 12-26 | ✓test; cls:CycleRunner(10m:statePath,loadState,saveState,snapshotFile,loadRecords,enqueueCycle,awaitIngest,refreshCockpit,+2)
- Dispatcher.py | 26.1K 704L 12-26 | ✓test; cls:Dispatcher(10m:printPaths,runAdd,runLog,runShow,runAck,runStatus,runCalls,runMigrate,+2)
- DmarcRuaAnalyzer.py | 28.0K 626L 12-27 | ✓test; cls:DmarcRuaAnalyzer(10m:parseXmlBytes,parseEmlBytes,loadPath,loadImap,summarize,renderReport,resolveTarget,syncCliFlags,+2)
- HubRunner.py | 17.9K 490L 12-26 | ✓test; cls:HubRunner(4m:buildParser,parseArgs,buildHubAdapter,run)
- OfflineHandlers.py | 10.8K 296L 12-26 | ✓test; cls:OfflineHandlers(6m:printPaths,runAdd,runLog,runShow,runAck,runMigrate)
- PackageAudit.py | 17.5K 444L 12-26 | ✓test; cls:PackageAudit(10m:collectTargets,auditSubpackages,auditFlatShims,auditPart1Refs,auditPart2Refs,inspectImports,inspectClassSpans,auditSourceText,+2)
- Parser.py | 28.7K 636L 12-26 | ✓test; cls:Parser(7m:buildParser,extractRoot,extractDataDir,loadVendorEpilog,extractPosTokens,failMissingProj,parseArgs)
- WatchCommand.py | 10.9K 297L 12-26 | ✓test; cls:WatchCommand(4m:syncCliFlags,registerCli,formatRules,dispatchCli)

## mail/lib/python/mxy/mail/core (10 files, 191.8K)
- __init__.py | 593B 21L 12-26
- IdentityPolicy.py | 9.1K 257L 12-27 | ✓test; cls:IdentityPolicy(10m:extractAddresses,fromConfig,allDomains,allAddresses,isFirstPartyDomain,isFirstPartyAddress,isFirstPartySender,filterExternalAddrs,+2)
- OpsecPolicy.py | 11.4K 310L 12-26 | ✓test; cls:OpsecPolicy(7m:categoryPreset,resolvePolicy,findViolations,validateOutbound,checkOutbound,extractManifestSpecs,summarizeManifest)
- Paths.py | 23.5K 622L 12-26 | ✓test; cls:Paths(46m:discoverProjects,promptsDir,repoPromptsDir,activeStateDir,ensureDirs,missingFiles,configPath,watchlistPath,+38)
- ProjectConfig.py | 23.0K 622L 12-27 | ✓test; cls:ProjectConfig(17m:normalizeCategory,validateCategory,defaultForProject,fromDict,loadStrict,load,categoryPreset,resolvePolicy,+9)
- PromptCatalog.py | 12.2K 319L 12-26 | ✓test; cls:PromptCatalog(8m:readSnippet,expandSnippets,readPrompt,extractSection,hydrateVars,renderJsonSchema,renderManifestSec,renderDraftHeader)
- PromptRenderer.py | 28.0K 681L 12-26 | ✓test; cls:PromptRenderer(6m:writeQuotesVsBom,writeDashboard,writeBounceReport,printAlertBox,printStatusTable,buildDraftPrompt)
- StateStore.py | 24.9K 638L 12-26 | ✓test; cls:StateStore(16m:isOutreach,stripHeavyFields,initThreadState,offlineStatus,isThreadActive,loadUidCache,saveUidCache,loadState,+8)
- VarianceResolver.py | 34.1K 632L 12-27 | ✓test; cls:VarianceResolver(13m:isEnabled,listModes,listSkuIds,classifyDomain,validateOpsec,resolveBopDeltas,resolveBaseline,buildRollup,+5)
- Watchlist.py | 24.9K 625L 12-26 | ✓test; cls:Watchlist(9m:isFreemailDomain,validateRule,loadFile,loadMerged,addRule,removeRule,matchesEntry,buildRawTerms,+1)

## mail/lib/python/mxy/mail/dispatch (9 files, 141.5K)
- __init__.py | 597B 21L 12-26
- CallMutator.py | 12.6K 339L 12-27 | ✓test; cls:CallMutator(4m:saveJsonPretty,opsecBanner,updateEmails,ingestAudio)
- CallWorkflow.py | 22.0K 581L 12-26 | ✓test; cls:CallWorkflow(9m:gmailThreadUrl,opsecBanner,callScript,buildQueue,formatQueue,printQueue,updateEmails,ingestAudio,+1)
- DraftClient.py | 2.6K 76L 12-26 | ✓test; cls:DraftClient(4m:serializeMessage,stageEml,appendImap,stageDraft)
- DraftRunner.py | 23.9K 651L 12-26 | ✓test; cls:DraftRunner(14m:collectBurst,isMultiVendorTo,buildReplyAll,resolveSubjectRefs,validateFullDraft,validateDraft,runPreview,runDraft,+6)
- EmailDraftExporter.py | 15.3K 406L 12-26 | ✓test; cls:EmailDraftExporter(6m:normalizeSlug,buildPayload,formatBlock,formatBlocks,exportReplies,exportNudges)
- OutboundSender.py | 23.0K 632L 12-26 | ✓test; cls:OutboundSender(5m:augmentQuery,runPreview,stageUpsertedInitials,runStage,runSend)
- OutreachStager.py | 19.8K 529L 12-26 | ✓test; cls:OutreachStager(5m:sanitizeText,resolvePolicy,validateOpsec,gmailUrl,upsertAndStage)
- ReplyHeaders.py | 21.6K 550L 12-26 | ✓test; cls:ReplyHeaders(10m:collectBurst,isMultiVendorTo,normalizeReplyTargets,buildReplyAll,ensureRePrefix,normalizeReplySpec,resolveSubjectRefs,buildReplyMime,+2)

## mail/lib/python/mxy/mail/hub (7 files, 79.8K)
- __init__.py | 592B 21L 12-26
- Adapter.py | 5.3K 140L 12-17 | ✓test; cls:Adapter(10m:normalizeEmail,extractDomain,isConsumerAccount,isWorkspaceAccount,selectAdapterKind,adapterKind,supportsAccount,assertSupported,+2)
- ChatAdapter.py | 10.6K 298L 12-26 | ✓test; cls:ChatAdapter(8m:resolveAccountEmail,threadsPath,supportsAccount,loadBindings,resolveThreadKey,buildTargetUrl,buildCardPayload,publishEnvelope)
- MessageEnvelope.py | 11.8K 320L 12-26 | ✓test; cls:MessageEnvelope(10m:utcNowIso,buildThreadKey,buildQuarantineKey,dedupKey,fromWebhook,createOutbound,toDict,toJsonlLine,+2)
- Server.py | 20.7K 565L 12-26 | ✓test; cls:Server(6m:defaultActions,defaultPolicy,verifySignature,dispatchRequest,resolvePort,createHttpServer)
- ThreadRouter.py | 21.7K 592L 12-27 | ✓test; cls:ThreadRouter(12m:ledgerPath,stagingPath,loadEnvelopes,envelopesForContact,refreshTranscript,ingestInbound,loadStaged,listThreads,+4)
- WebAdapter.py | 9.1K 239L 12-26 | ✓test; cls:WebAdapter(7m:feedPath,supportsAccount,loadFeed,formatCard,buildTelegramReq,buildDiscordReq,publishEnvelope)

## mail/lib/python/mxy/mail/message (12 files, 177.7K)
- __init__.py | 596B 21L 12-26
- DmarcGraduationEvaluator.py | 17.6K 452L 12-26 | ✓test; cls:DmarcGraduationEvaluator(5m:computeSpan,recommendedDns,checkSubdomainIsolation,evaluate,renderReport)
- DocExtractor.py | 14.3K 371L 12-26 | ✓test; cls:DocExtractor(5m:extractDocx,extractPptx,ocrPdf,extractText,upgradePdfs)
- EpisodePartitioner.py | 21.0K 601L 12-17 | ✓test; cls:EpisodePartitioner(10m:normalizeSubject,extractHandles,parseRefs,estimateBytes,classifyBulk,filterInbox,rotateShards,mergeMode1,+2)
- HtmlRenderer.py | 7.1K 191L 12-27 | ✓test; cls:HtmlRenderer(9m:escapeMdCell,renumberItems,boldLeadIn,sanitizeProse,formatInlineMd,classifyListLine,markdownToHtml,stripMd,+1)
- ImapIndexer.py | 19.7K 544L 12-26 | ✓test; cls:ImapIndexer(14m:safeLogout,quoteRaw,selectMailbox,ensureLabel,applyLabel,fetchHeaders,indexHeaders,matchVendor,+6)
- MailParser.py | 12.2K 328L 12-26 | ✓test; cls:MailParser(10m:hasInlineCue,stripQuoted,refreshInline,extractRefPrefixes,detectBounceDsn,isVacationOoo,parseEmailBytes,sharedIdentifiers,+2)
- SidecarWriter.py | 11.4K 300L 12-26 | ✓test; cls:SidecarWriter(10m:textDigest,sanitizeStem,assertNotSibling,resolveSidecarPath,formatSidecarDoc,writeAtomicSha256,buildPreview,writeSidecar,+2)
- SyncProgress.py | 8.0K 219L 12-26 | ✓test; cls:SyncProgress(4m:startDownloadTable,startThreadTable,recordThread,emitReceipts)
- ThreadSyncer.py | 28.0K 652L 12-26 | ✓test; cls:ThreadSyncer(1m:syncThreads)
- TranscriptCompiler.py | 27.5K 639L 12-26 | ✓test; cls:TranscriptCompiler(10m:personSlug,isBareAck,isSubstantive,formatYaml,buildParticipants,compileNodes,renderShard,compileRecord,+2)
- VendorMatcher.py | 10.4K 307L 12-26 | ✓test; cls:VendorMatcher(4m:extractRefPrefixes,sharedIdentifiers,scoreSharedText,belongsToVendor)

## mail/lib/python/mxy/mail/status (11 files, 225.2K)
- __init__.py | 595B 21L 12-26
- CardRenderer.py | 22.9K 622L 12-26 | ✓test; cls:CardRenderer(10m:openTag,el,stylesheet,gmailThreadUrl,renderBadge,renderKpiStrip,renderBomTable,renderVendorRows,+2)
- CockpitExporter.py | 25.9K 622L 12-26 | ✓test; cls:CockpitExporter(7m:outputPath,validateRole,classifyBucket,redactEmails,buildPayload,projectForRole,exportCockpit)
- DossierStitcher.py | 22.4K 636L 12-26 | ✓test; cls:DossierStitcher(12m:sanitizeText,isLegacyLayerA,promoteLegacy,parseFrontmatter,nodeRank,inspectFreshness,parseRecordsJsonl,readRecords,+4)
- HtmlRenderer.py | 8.7K 262L 12-26 | ✓test; cls:HtmlRenderer(2m:renderHtml,writeReport)
- ModelBuilder.py | 23.2K 517L 12-26 | ✓test; cls:ModelBuilder(3m:buildBomCategory,buildOutreachCat,buildModel)
- NextStepsCompiler.py | 37.2K 676L 12-26 | ✓test; cls:NextStepsCompiler(10m:mdPath,jsonPath,parseTranscript,analyzeThread,compileRollup,renderMarkdown,writeRollup,syncCliFlags,+2)
- QuoteClassifier.py | 15.7K 485L 12-26 | ✓test; cls:QuoteClassifier(11m:formatMoney,formatVariance,isCapexItem,parseDateTs,computeTiming,numericQuote,allPackageItems,scopedItemNums,+3)
- Reporter.py | 18.4K 501L 12-26 | ✓test; cls:Reporter(11m:formatMoney,formatVariance,parseDateTs,computeTiming,numericQuote,itemQuotesMap,inferScope,classifyUrgency,+3)
- SummaryStore.py | 26.1K 632L 12-26 | ✓test; cls:SummaryStore(14m:saveJsonAtomic,load,resolveEntry,readAnalysisFacts,save,normalizeInput,validateEntry,realMessages,+6)
- WaveExporter.py | 24.2K 583L 12-26 | ✓test; cls:WaveExporter(10m:outputPath,wavesDir,selectCandidates,packWaves,writeWavePacks,buildSprintSpec,exportCorpus,syncCliFlags,+2)

## mail/tests/python/mxy/mail/catalog (7 files, 63.0K)
- TestContactDir.py | 8.7K 227L 12-26 | cli; cls:TestContactDir(6m)
- TestContactUpserter.py | 10.1K 256L 12-26 | cli; cls:TestContactUpserter(7m)
- TestMimeBuilder.py | 7.3K 187L 12-27 | cli; cls:TestMimeBuilder(7m)
- TestPackageCatalog.py | 6.1K 157L 12-27 | cli; cls:TestPackageCatalog(4m)
- TestPartyInspector.py | 17.1K 449L 12-26 | cli; cls:TestPartyInspector(7m)
- TestProfileCatalog.py | 9.2K 232L 12-26 | cli; cls:TestProfileCatalog(5m)
- TestShardLoader.py | 4.5K 125L 12-26 | cli; cls:TestShardLoader(4m)

## mail/tests/python/mxy/mail/cli (10 files, 160.3K)
- TestAstImportAudit.py | 5.1K 130L 12-26 | cli; cls:TestAstImportAudit(6m)
- TestCyclePackager.py | 16.3K 395L 12-26 | cli; cls:TestCyclePackager(8m)
- TestCycleRunner.py | 18.3K 497L 12-26 | cli; cls:TestCycleRunner(9m)
- TestDispatcher.py | 32.2K 739L 12-26 | cli; cls:_FakeImap(6m),TestDispatcher(18m)
- TestDmarcRuaAnalyzer.py | 17.7K 446L 12-27 | cli; cls:_FakeDmarcImap(5m),TestDmarcRuaAnalyzer(8m)
- TestHubRunner.py | 12.5K 336L 12-26 | cli; cls:TestHubRunner(5m)
- TestOfflineHandlers.py | 10.4K 277L 12-26 | cli; cls:TestOfflineHandlers(7m)
- TestPackageAudit.py | 24.1K 589L 12-26 | cli; cls:TestPackageAudit(11m)
- TestParser.py | 16.2K 424L 12-27 | cli; cls:TestParser(13m)
- TestWatchCommand.py | 7.6K 174L 12-27 | cli; cls:TestWatchCommand(6m)

## mail/tests/python/mxy/mail/core (9 files, 89.5K)
- TestIdentityPolicy.py | 8.3K 210L 12-27 | cli; cls:TestIdentityPolicy(12m)
- TestOpsecPolicy.py | 6.4K 171L 12-27 | cli; cls:TestOpsecPolicy(6m)
- TestPaths.py | 9.2K 212L 12-26 | cli; cls:TestPaths(7m)
- TestProjectConfig.py | 12.9K 338L 12-27 | cli; cls:TestProjectConfig(10m)
- TestPromptCatalog.py | 5.9K 141L 12-26 | cli; cls:TestPromptCatalog(4m)
- TestPromptRenderer.py | 13.0K 326L 12-27 | cli; cls:TestPromptRenderer(5m)
- TestStateStore.py | 10.3K 258L 12-27 | cli; cls:TestStateStore(6m)
- TestVarianceResolver.py | 13.1K 315L 12-26 | cli; cls:TestVarianceResolver(6m)
- TestWatchlist.py | 10.3K 224L 12-27 | cli; cls:TestWatchlist(8m)

## mail/tests/python/mxy/mail/dispatch (8 files, 88.5K)
- TestCallMutator.py | 7.6K 200L 12-27 | cli; cls:TestCallMutator(5m)
- TestCallWorkflow.py | 8.9K 249L 12-27 | cli; cls:TestCallWorkflow(4m)
- TestDraftClient.py | 6.5K 165L 12-26 | cli; cls:_FakeImap(2m),TestDraftClient(7m)
- TestDraftRunner.py | 18.1K 454L 12-26 | cli; cls:_FakeImap(4m),TestDraftRunner(15m)
- TestEmailDraftExporter.py | 10.5K 260L 12-26 | cli; cls:TestEmailDraftExporter(6m)
- TestOutboundSender.py | 12.1K 326L 12-26 | cli; cls:_FakeTtyStdin(1m),_FakeImap(4m),+1
- TestOutreachStager.py | 8.2K 215L 12-26 | cli; cls:_FakeImap(2m),TestOutreachStager(6m)
- TestReplyHeaders.py | 16.6K 430L 12-26 | cli; cls:TestReplyHeaders(12m)

## mail/tests/python/mxy/mail/hub (6 files, 57.4K)
- TestAdapter.py | 5.8K 150L 12-27 | cli; cls:_WorkspaceStub(2m),TestAdapter(9m)
- TestChatAdapter.py | 12.5K 321L 12-26 | cli; cls:TestChatAdapter(14m)
- TestMessageEnvelope.py | 5.5K 146L 12-26 | cli; cls:TestMessageEnvelope(7m)
- TestServer.py | 13.5K 385L 12-26 | cli; cls:_StubAuth(1m),TestServer(8m)
- TestThreadRouter.py | 12.0K 317L 12-26 | cli; cls:TestThreadRouter(8m)
- TestWebAdapter.py | 8.2K 204L 12-26 | cli; cls:TestWebAdapter(7m)

## mail/tests/python/mxy/mail/message (11 files, 109.1K)
- TestDmarcGraduationEvaluator.py | 10.3K 261L 12-27 | cli; cls:TestDmarcGraduationEvaluator(7m)
- TestDocExtractor.py | 9.5K 237L 12-26 | cli; cls:TestDocExtractor(6m)
- TestEpisodePartitioner.py | 11.7K 316L 12-27 | cli; cls:TestEpisodePartitioner(6m)
- TestHtmlRenderer.py | 3.3K 88L 12-27 | cli; cls:TestHtmlRenderer(7m)
- TestImapIndexer.py | 12.3K 306L 12-27 | cli; cls:_FakeImap(5m),TestImapIndexer(12m)
- TestMailParser.py | 9.0K 227L 12-27 | cli; cls:TestMailParser(6m)
- TestSidecarWriter.py | 7.0K 173L 12-26 | cli; cls:TestSidecarWriter(7m)
- TestSyncProgress.py | 7.0K 170L 12-26 | cli; cls:TestSyncProgress(6m)
- TestThreadSyncer.py | 16.2K 380L 12-27 | cli; cls:_FakeSyncImap(4m),TestThreadSyncer(4m)
- TestTranscriptCompiler.py | 12.9K 325L 12-27 | cli; cls:TestTranscriptCompiler(5m)
- TestVendorMatcher.py | 9.9K 263L 12-27 | cli; cls:TestVendorMatcher(6m)

## mail/tests/python/mxy/mail/status (10 files, 121.5K)
- TestCardRenderer.py | 8.4K 224L 12-27 | cli; cls:TestCardRenderer(6m)
- TestCockpitExporter.py | 13.8K 359L 12-26 | cli; cls:TestCockpitExporter(4m)
- TestDossierStitcher.py | 14.1K 357L 12-26 | cli; cls:TestDossierStitcher(7m)
- TestHtmlRenderer.py | 6.9K 176L 12-27 | cli; cls:TestHtmlRenderer(3m)
- TestModelBuilder.py | 8.6K 222L 12-27 | cli; cls:TestModelBuilder(3m)
- TestNextStepsCompiler.py | 24.3K 575L 12-27 | cli; cls:TestNextStepsCompiler(9m)
- TestQuoteClassifier.py | 7.5K 197L 12-26 | cli; cls:TestQuoteClassifier(9m)
- TestReporter.py | 7.1K 183L 12-27 | cli; cls:TestReporter(4m)
- TestSummaryStore.py | 18.7K 504L 12-26 | cli; cls:TestSummaryStore(10m)
- TestWaveExporter.py | 12.0K 293L 12-27 | cli; cls:TestWaveExporter(4m)

## mail/web (4 files, 19.1K)
- app.js | 9.1K 272L 12-06
- index.html | 2.4K 72L 12-06
- status_report.css | 4.4K 90L 12-17
- styles.css | 3.2K 211L 12-05

---

## Project: node

Source: node/docs/INVENTORY.md

## node (5 files, 13.9K)
- .gitignore | 546B 36L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 2.2K 52L 12-26
- project.json | 141B 9L 12-26 | json:dict(name,version,style)
- README.md | 533B 21L 12-27

## node/bin (2 files, 1.7K)
- node_cli.py | 849B 31L 12-26 | cli; fn:buildParser,main
- node_usbc.py | 848B 31L 12-26 | cli; fn:buildParser,main

## node/data (0 files, 0B)
- [cache/archive] episodes/ | 1 files, 1.2K (collapsed)
- [cache/archive] raw/ | 1 files, 40.4K (collapsed)
- [cache/archive] state/ | 1 files, 7.9K (collapsed)

## node/data/usbc (2 files, 3.9K)
- catalog.json | 1.6K 73L 12-24 | json:dict(schema_version,items,tare,+1)
- matrix_runs.jsonl | 2.3K 1L 12-24

## node/docs (5 files, 65.5K)
- AGENTS.md | 4.0K 61L 12-26
- CHANGELOG.md | 2.4K 45L 12-24
- CLI.md | 2.0K 34L 12-26
- DESIGN.md | 18.4K 300L 12-27
- INTERFACE.md | 38.6K 316L 12-27

## node/lib/python/mxy/node (11 files, 113.2K)
- __init__.py | 401B 12L 12-26
- AppFocusSampler.py | 9.8K 251L 12-19 | ✓test; cls:AppFocusSampler(5m:parseHidIdle,parseLsappinfo,parseOsascript,parseLinuxFocus,sample)
- CliRunner.py | 12.6K 323L 12-26 | ✓test; cls:CliRunner(7m:buildParser,formatSample,formatDistill,formatStatus,runLint,run,main)
- EpisodeDistiller.py | 18.7K 470L 12-19 | ✓test; cls:EpisodeDistiller(4m:emptyWatermark,episodeId,distill,toQsEvent)
- HostLoadSampler.py | 10.6K 283L 12-19 | ✓test; cls:HostLoadSampler(8m:parseMeminfo,parseVmStat,parseDiskstats,parseIostat,sampleCpu,sampleMemory,sampleDisk,sample)
- MonitorRunner.py | 10.7K 263L 12-26 | ✓test; cls:MonitorRunner(5m:resolveHost,sampleOnce,distill,watch,status)
- NetFlowScanner.py | 16.6K 400L 12-19 | ✓test; cls:NetFlowScanner(9m:parseProcNetDev,parseNetstatIb,computeDeltas,classifyBind,parseSsOutput,parseLsofOutput,parseNetstatSock,diffListeners,+1)
- Paths.py | 5.6K 159L 12-26 | ✓test; cls:Paths(12m:dataDir,docsDir,binDir,normalizeHost,localHost,rawDir,episodesDir,stateDir,+4)
- ProcessScanner.py | 8.4K 227L 12-19 | ✓test; cls:ProcessScanner(5m:parsePsLine,parsePsOutput,scanProcfs,summarize,scan)
- SecretScrubber.py | 9.2K 262L 12-19 | ✓test; cls:SecretScrubber(6m:redact,redactText,hasSecrets,normalizeExe,scrubCmdline,redactEnvMap)
- SnapshotStore.py | 10.6K 274L 12-26 | ✓test; cls:SnapshotStore(11m:rawPath,episodePath,statePath,appendSnapshot,appendEpisodes,iterSnapshots,iterEpisodes,loadState,+3)

## node/lib/python/mxy/node/usbc (14 files, 202.6K)
- __init__.py | 406B 12L 12-26
- BenchRunner.py | 23.0K 657L 12-26 | ✓test; cls:BenchRunner(11m:registerItem,tareOutlet,probeLive,watchLive,runBench,scorecard,history,recordPinout,+3)
- CableCatalog.py | 15.1K 406L 12-26 | ✓test; cls:CableCatalog(13m:catalogPath,runsPath,normalizeId,upsertItem,getItem,listItems,saveTare,loadTare,+5)
- KasaMeter.py | 11.6K 312L 12-23 | ✓test; cls:KasaMeter(6m:xorEncode,xorDecode,listOutlets,readOutlet,tareBaseline,pollDelta)
- LinuxUsbProbe.py | 12.8K 340L 12-24 | ✓test; cls:LinuxUsbProbe(4m:scanSysfs,parseLsusb,detectDowngrades,probe)
- MacPdProbe.py | 20.9K 576L 12-24 | ✓test; cls:MacPdProbe(8m:parseCableVdo,parsePdoWord,parsePortState,parseIoregPd,parseSpPower,parseSpeedMbps,parseSpUsb,probe)
- PinContinuityProfile.py | 16.7K 463L 12-24 | ✓test; cls:PinContinuityProfile(8m:normalizePin,normalizePins,presetPins,analyzeLanes,classify,buildProfile,extractLinkInfo,crossCheckLink)
- PortCableMatrix.py | 25.9K 698L 12-26 | ✓test; cls:PortCableMatrix(7m:matrixPath,summarizeCell,sampleCell,loadFixture,runWalk,classifyMatrix,saveRun)
- PowerEfficiencyCalc.py | 13.8K 391L 12-24 | ✓test; cls:PowerEfficiencyCalc(6m:gradeResistance,calcResistance,calcEfficiency,evaluatePair,summarizeCableResistance,summarizePairEfficiency)
- PowerMath.py | 6.1K 170L 12-23 | ✓test; cls:PowerMath(8m:dcWatts,efficiency,voltageDrop,loopResistance,cableLoss,powerTier,linkTier,evaluate)
- StorageBench.py | 6.4K 185L 12-23 | ✓test; cls:StorageBench(5m:validateTarget,tryNoCache,measureWrite,measureRead,run)
- UsbcCli.py | 29.7K 710L 12-26 | ✓test; cls:UsbcCli(12m:buildParser,formatProbe,formatWatch,formatBench,formatScorecard,formatHistory,formatPinout,formatPairRun,+4)
- UsbcFormatter.py | 9.1K 221L 12-26 | ✓test; cls:UsbcFormatter(3m:formatProbe,formatReport,formatMatrix)
- UsbcWatch.py | 11.2K 305L 12-26 | ✓test; cls:UsbcWatch(4m:diffSample,formatRow,summarize,watch)

## node/tests/python/mxy/node (10 files, 71.7K)
- TestAppFocusSampler.py | 5.7K 148L 12-26 | cli; cls:TestAppFocusSampler(10m)
- TestCliRunner.py | 8.9K 248L 12-26 | cli; cls:_FakeLoad(1m),_FakeProc(1m),+3
- TestEpisodeDistiller.py | 9.3K 205L 12-26 | cli; cls:TestEpisodeDistiller(11m)
- TestHostLoadSampler.py | 6.8K 171L 12-26 | cli; cls:TestHostLoadSampler(9m)
- TestMonitorRunner.py | 7.4K 193L 12-26 | cli; cls:_StubLoad(1m),_StubProc(1m),+3
- TestNetFlowScanner.py | 8.8K 185L 12-26 | cli; cls:TestNetFlowScanner(12m)
- TestPaths.py | 6.1K 153L 12-26 | cli; cls:TestPaths(13m)
- TestProcessScanner.py | 5.7K 142L 12-26 | cli; cls:TestProcessScanner(7m)
- TestSecretScrubber.py | 4.8K 118L 12-26 | cli; cls:TestSecretScrubber(9m)
- TestSnapshotStore.py | 8.2K 177L 12-26 | cli; cls:TestSnapshotStore(13m)

## node/tests/python/mxy/node/usbc (13 files, 129.0K)
- TestBenchRunner.py | 16.6K 422L 12-26 | cli; cls:_FakeProbe(1m),_FakeStorage(1m),+1
- TestCableCatalog.py | 8.9K 210L 12-26 | cli; cls:TestCableCatalog(11m)
- TestKasaMeter.py | 5.8K 159L 12-26 | cli; cls:TestKasaMeter(8m)
- TestLinuxUsbProbe.py | 7.7K 204L 12-26 | cli; cls:TestLinuxUsbProbe(6m)
- TestMacPdProbe.py | 14.0K 335L 12-26 | cli; cls:TestMacPdProbe(14m)
- TestPinContinuityProfile.py | 8.0K 204L 12-26 | cli; cls:TestPinContinuityProfile(10m)
- TestPortCableMatrix.py | 14.0K 351L 12-26 | cli; cls:TestPortCableMatrix(13m)
- TestPowerEfficiencyCalc.py | 6.3K 155L 12-26 | cli; cls:TestPowerEfficiencyCalc(8m)
- TestPowerMath.py | 5.3K 132L 12-26 | cli; cls:TestPowerMath(12m)
- TestStorageBench.py | 4.1K 106L 12-26 | cli; cls:TestStorageBench(7m)
- TestUsbcCli.py | 26.5K 743L 12-26 | cli; cls:_StubProbe(1m),_StubStorage(1m),+1
- TestUsbcFormatter.py | 4.9K 132L 12-26 | cli; cls:TestUsbcFormatter(5m)
- TestUsbcWatch.py | 6.8K 196L 12-26 | cli; cls:TestUsbcWatch(8m)

---

## Project: qs

Source: qs/docs/INVENTORY.md

## qs (6 files, 30.4K)
- .gitignore | 1.7K 76L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 17.6K 344L 12-26
- project.json | 133B 9L 12-18 | json:dict(name,port,style)
- README.md | 520B 21L 12-27
- requirements.txt | 83B 1L 11-21

## qs/bin (8 files, 6.6K)
- qs.py | 877B 35L 12-26 | cli; fn:build_parser,main
- qs_chrome.py | 795B 27L 12-26 | cli; fn:main
- qs_food.py | 645B 25L 12-26 | cli; fn:main
- qs_hostmon.py | 860B 30L 12-26 | cli; fn:main
- qs_journal.py | 665B 25L 12-26 | cli; fn:main
- qs_takeout.py | 1018B 36L 12-26 | cli; fn:build_parser,main
- qs_vlc.py | 1003B 33L 12-26 | cli; fn:main
- qs_web.py | 857B 32L 12-26 | cli; fn:build_parser,main

## qs/data (2 files, 30.8K)
- .gitignore | 14B 2L 11-27
- quota_calibration.json | 30.8K 1003L 12-15 | json:dict(schema_version,generated_at,accounts,+15)
- [cache/archive] account/ | 5545 files, 3260.75M (collapsed)
- [cache/archive] analysis/ | 1108 files, 75.18M (collapsed)
- [cache/archive] bundles/ | 1721 files, 238.85M (collapsed)
- [cache/archive] hcip_chats/ | 244 files, 18.34M (collapsed)
- [cache/archive] memory/ | 28 files, 41.2K (collapsed)
- [cache/archive] portal_bundle/ | 23 files, 32.7K (collapsed)
- [cache/archive] sprints/ | 1 files, 516B (collapsed)
- [cache/archive] stream/ | 54487 files, 3697.81M (collapsed)
- [cache/archive] stream_cas/ | 241 files, 1221.42M (collapsed)

## qs/docs (12 files, 579.9K)
- AGENTS.md | 5.5K 83L 12-26
- CHANGELOG.md | 49.4K 793L 12-27
- CHROME.md | 7.8K 151L 12-27
- CLI.md | 12.6K 157L 12-26
- DECISIONS.md | 45.1K 837L 12-27
- DESIGN.md | 51.4K 814L 12-27
- IMPLEMENTATION.md | 5.7K 106L 12-26
- INTERFACE.md | 349.5K 2765L 12-29
- ROADMAP.md | 2.1K 37L 12-26
- STREAMS.md | 36.0K 644L 12-27
- TKO_CHROME.md | 6.1K 117L 12-26
- VLC.md | 8.8K 164L 12-26

## qs/lib/bash (1 files, 6.8K)
- metaqs.sh | 6.8K 243L 12-19

## qs/lib/emacs (2 files, 25.0K)
- metaqs.el | 12.8K 305L 12-19
- metaqs.elc | 12.2K bin 12-19

## qs/lib/python/mxy/qs (7 files, 52.1K)
- __init__.py | 3.0K 83L 12-26 | cls:_ExportModule(0m)
- PathMigrator.py | 6.6K 175L 12-19 | ✓test; cls:PathMigrator(4m:migrate,plan,autoMigrate,formatReport)
- Paths.py | 16.8K 430L 12-27 | ✓test; cls:Paths(15m:lexicalRel,dataDir,docsDir,binDir,casRoot,accountDir,accounts,snapshotDir,+7)
- ProviderSpec.py | 8.7K 224L 12-11 | ✓test; cls:ProviderSpec(8m:normalize,normFilter,normModelSlug,isLocalFarmModel,inferModelFromText,inferFromUrl,defaultChatUrl,shortCode)
- ShimCleaner.py | 8.8K 219L 12-26 | ✓test; cls:ShimCleaner(6m:isShimFile,scanExternalImports,findTargets,clean,configureParser,runCli)
- Stream.py | 8.1K 207L 12-26 | ✓test; cls:Stream(13m:validateTier,streamName,resolveAccount,resolveScope,streamDir,rawHostDir,interDir,dayLedger,+5)
- WorkspacePaths.py | 147B 7L 12-26 | ✓test

## qs/lib/python/mxy/qs/cli (7 files, 106.1K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- ChatCmd.py | 25.6K 587L 12-27 | ✓test; cls:_ExplicitLimitAction(0m),_AliasSubparsers(1m),+1
- MaintCmd.py | 15.4K 363L 12-26 | ✓test; cls:_VerbosityAction(0m),MaintCmd(6m:configMaint,configGet,runMigratePaths,runSprintPack,runMaint,runGet)
- MemoryQuotaCmd.py | 7.1K 161L 12-26 | ✓test; cls:_AliasSubparsers(1m),MemoryQuotaCmd(4m:configMemory,configQuota,runMemory,runQuota)
- QsCli.py | 18.2K 410L 12-27 | ✓test; cls:QsCli(6m:buildParser,buildLegacyParser,normalizeArgv,runClean,runLegacy,main)
- StreamCmd.py | 26.3K 684L 12-26 | ✓test; cls:StreamCmd(9m:configureParser,buildStreams,collectStats,searchStreams,listStreams,formatBuild,formatStats,formatSearch,+1)
- StreamRegistry.py | 10.9K 279L 12-26 | ✓test; cls:StreamRegistry(9m:discover,errors,listStreams,get,require,hostCliMap,allCliMap,instantiate,+1)

## qs/lib/python/mxy/qs/daily (4 files, 38.8K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- DailyHtmlRenderer.py | 16.1K 370L 12-23 | ✓test; cls:DailyHtmlRenderer(5m:streamColor,formatTime,formatDuration,renderDay,renderIndex)
- DailyTimelineCli.py | 8.4K 224L 12-26 | ✓test; cls:DailyTimelineCli(4m:configureParser,buildTimelines,formatReport,runCli)
- DayTimelineLoader.py | 11.6K 301L 12-26 | ✓test; cls:DayTimelineLoader(5m:discoverStreams,listDates,normalizeEvent,loadDay,loadRange)

## qs/lib/python/mxy/qs/memory (5 files, 87.6K)
- __init__.py | 310B 11L 12-26
- MemoryHarvester.py | 21.7K 566L 12-26 | ✓test; cls:MemoryHarvester(7m:discoverTargets,inferProvenance,harvestMd,dedupRecords,harvestCorpus,configureParser,runCli)
- MemoryRenderer.py | 22.2K 573L 12-26 | ✓test; cls:MemoryRenderer(7m:cleanText,extractSummary,scanSummaries,renderMemoryMd,renderStoriesMd,buildStoreParser,runStoreCli)
- MemoryStore.py | 20.5K 542L 12-26 | ✓test; cls:MemoryStore(12m:cleanText,validateRecord,parsePayload,loadRecords,upsertRecords,archiveRecord,renderMemoryMd,renderStoriesMd,+4)
- TwinCompiler.py | 22.9K 596L 12-26 | ✓test; cls:TwinCompiler(10m:projectTier,renderTimelineMd,renderValuesMd,renderModelsMd,renderStyleMd,renderPersonaMd,compileTier,compileAll,+2)

## qs/lib/python/mxy/qs/privacy (3 files, 31.0K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- PrivacyAuditor.py | 12.4K 298L 12-26 | ✓test; cls:PrivacyAuditor(5m:fromPaths,audit,formatReport,configureParser,runCli)
- SensitivityClassifier.py | 16.0K 408L 12-27 | ✓test; cls:SensitivityClassifier(12m:fromPaths,normalizeTier,normalizeFilter,tierRank,isAllowed,templateConfig,classify,classifyTier,+4)

## qs/lib/python/mxy/qs/proto (8 files, 89.0K)
- __init__.py | 1.3K 46L 12-26 | cls:_ProtoPackage(0m)
- DayLedgerAdapter.py | 7.7K 208L 12-26 | ✓test; cls:DayLedgerAdapter(9m:isValidYmd,dayPath,existingPaths,loadDay,writeDay,appendDay,pruneDay,listDates,+1)
- EntryCodec.py | 10.4K 310L 12-23 | ✓test; cls:EntryCodec(11m:formatDate,parseDate,escapeText,unescapeText,joinUrls,splitUrls,coerceValues,toEntryDict,+3)
- EventFrameStore.py | 8.5K 240L 12-26 | ✓test; cls:EventFrameStore(7m:writeEvents,appendEvents,iterEvents,readEvents,verifyFile,convertJsonl,exportJsonl)
- EventSchema.py | 18.3K 476L 12-26 | ✓test; cls:EventSchema(12m:messageClass,hasProtobuf,normalizeEvent,fromDayRecord,toDayRecord,residualKeys,encodePure,decodePure,+4)
- EventWireCodec.py | 16.9K 440L 12-23 | ✓test; cls:EventWireCodec(9m:encodeVarint,decodeVarint,skipField,encodeDoubles,decodeDoubles,encodeWire,decodeWire,renderText,+1)
- FrameCodec.py | 11.0K 309L 12-18 | ✓test; cls:FrameCodec(10m:isGzipPath,encodeVarint,decodeVarint,encodeFrame,encodeFrames,iterStream,readFrames,writeFrames,+2)
- ProtoCli.py | 14.9K 371L 12-26 | ✓test; cls:ProtoCli(8m:defaultOutPath,discoverTargets,formatStatsTable,formatVerifyTable,auditResiduals,formatResiduals,configureParser,runCli)

## qs/lib/python/mxy/qs/streams (6 files, 63.3K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- BaseStreamCli.py | 6.4K 170L 12-26 | ✓test; cls:BaseStreamCli(9m:emitOutput,renderKvTable,formatDuration,resolveTz,formatHostScope,addHostIngestArgs,addHostStatsArgs,addHostSearchArgs,+1)
- BaseTier1Store.py | 13.2K 357L 12-26 | ✓test; cls:BaseTier1Store(8m:watermarksPath,loadWatermarks,saveWatermarks,hasSha,readBySha,iterRecords,ingestSources,stats)
- BaseTimelineStore.py | 5.8K 156L 12-26 | ✓test; cls:BaseTimelineStore(5m:daysDir,indexPath,loadIndex,writeIndex,resetLedgers)
- HostLayout.py | 21.8K 599L 12-19 | ✓test; cls:HostLayout(10m:defaultHostRoot,resolveZone,parseMetaTs,parseV2Ts,emacsWatermarkKey,bashWatermarkKey,inferEmacsHost,inferBashMeta,+2)
- HostStream.py | 13.5K 340L 12-26 | ✓test; cls:HostStream(9m:tier1Store,timelineStore,defaultSources,resolveSources,discoverHosts,getRaw,splitRaw,cleanRaw,+1)

## qs/lib/python/mxy/qs/streams/bash (8 files, 98.0K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- BashCli.py | 10.8K 269L 12-26 | ✓test; cls:BashCli(5m:formatIngest,formatStats,formatSearch,configureParser,runCli)
- BashStream.py | 8.3K 220L 12-26 | ✓test; cls:BashStream(5m:tier1Store,timelineStore,cleanRaw,search,ingest)
- CommandClassifier.py | 11.0K 310L 12-18 | ✓test; cls:CommandClassifier(4m:splitPipeline,stripWrappers,extractVerbs,classify)
- HistoryParser.py | 24.0K 650L 12-26 | ✓test; cls:HistoryParser(10m:parseTimestamp,inferMeta,parseSessionHeader,parseMetaCommand,parseV2Line,buildRecord,iterStream,iterFile,+2)
- SecretRedactor.py | 8.2K 249L 12-18 | ✓test; cls:SecretRedactor(4m:redact,redactText,hasSecrets,redactEnvMap)
- Tier1Store.py | 8.9K 243L 12-26 | ✓test; cls:Tier1Store(3m:ingestFile,ingestSources,stats)
- TimelineStore.py | 24.2K 601L 12-26 | ✓test; cls:TimelineStore(6m:recordToEvent,buildSessions,upsertRecords,rebuildIndex,search,stats)

## qs/lib/python/mxy/qs/streams/chrome (8 files, 145.0K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- ChromeCli.py | 16.1K 382L 12-26 | ✓test; cls:ChromeCli(7m:formatIngest,formatStats,formatSearch,buildParser,configureParser,runCli,main)
- ChromeStream.py | 16.2K 395L 12-26 | ✓test; cls:ChromeStream(10m:resolveProfile,chromeRoot,discoverProfiles,interDir,tier1Store,timelineStore,getRaw,splitRaw,+2)
- DwellStitcher.py | 22.9K 604L 12-19 | ✓test; cls:DwellStitcher(7m:dedupVisits,collapseAuthChains,synthesizeVisits,extractSearches,buildSessions,stitchAll,summarize)
- HistoryReader.py | 29.2K 748L 12-19 | ✓test; cls:HistoryReader(15m:validateProfile,defaultChromeRoot,discoverProfiles,discoverLogs,parseTimestamp,dedupKey,parseLine,iterLogFile,+7)
- Tier1Store.py | 22.1K 589L 12-26 | ✓test; cls:Tier1Store(12m:watermarksPath,fileSha256,loadWatermarks,saveWatermarks,loadFileWatermarks,saveFileWatermarks,ingestLogs,hasSha,+4)
- TimelineStore.py | 27.4K 678L 12-26 | ✓test; cls:TimelineStore(10m:daysDir,indexPath,visitToEvent,searchToEvent,sessionToEvent,loadIndex,upsertRecords,rebuildIndex,+2)
- UrlScrubber.py | 8.6K 270L 12-19 | ✓test; cls:UrlScrubber(5m:isSensitiveParam,isAuthRedirect,normalizeDomain,extractSearch,scrubUrl)

## qs/lib/python/mxy/qs/streams/emacs (8 files, 104.0K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- BufferScrubber.py | 17.6K 463L 12-26 | ✓test; cls:BufferScrubber(8m:scrubBuffer,scrubPath,scrubCommand,scrubHeading,scrubTramp,inferProject,classifyMode,scrubEntry)
- DwellSynthesizer.py | 24.1K 608L 12-19 | ✓test; cls:DwellSynthesizer(4m:dedupRecords,clampIntervals,synthesize,summarizeDwell)
- EmacsCli.py | 10.8K 267L 12-26 | ✓test; cls:EmacsCli(5m:formatIngest,formatStats,formatSearch,configureParser,runCli)
- EmacsLogReader.py | 19.0K 526L 12-26 | ✓test; cls:EmacsLogReader(10m:normEvent,parseTimestamp,inferMeta,parseV2Line,parseLine,buildRecord,iterStream,iterFile,+2)
- EmacsStream.py | 7.2K 200L 12-26 | ✓test; cls:EmacsStream(4m:tier1Store,timelineStore,search,ingest)
- Tier1Store.py | 6.6K 183L 12-26 | ✓test; cls:Tier1Store(2m:ingestFile,ingestSources)
- TimelineStore.py | 16.0K 385L 12-26 | ✓test; cls:TimelineStore(5m:focusToEvent,upsertRecords,rebuildIndex,search,stats)

## qs/lib/python/mxy/qs/streams/food (6 files, 44.7K)
- __init__.py | 1.7K 50L 12-26 | cls:_FoodPkgModule(0m)
- FoodCli.py | 10.6K 264L 12-26 | ✓test; cls:FoodCli(7m:configureParser,buildParser,formatIngest,formatStats,formatSearch,runCli,main)
- FoodExportReader.py | 9.8K 270L 12-22 | ✓test; cls:FoodExportReader(6m:normScope,toUtcIso,parseLine,readFromOffset,readFile,discoverFiles)
- FoodStream.py | 7.4K 207L 12-26 | ✓test; cls:FoodStream(8m:discoverSources,tier1Store,timelineStore,getRaw,splitRaw,cleanRaw,stats,search)
- Tier1Store.py | 6.2K 172L 12-26 | ✓test; cls:Tier1Store(3m:recordsByScope,discoveredScopes,stats)
- TimelineStore.py | 9.0K 230L 12-26 | ✓test; cls:TimelineStore(5m:recordToEvent,upsertRecords,rebuildIndex,stats,search)

## qs/lib/python/mxy/qs/streams/hostmon (6 files, 54.1K)
- __init__.py | 1.1K 36L 12-26 | cls:_HostmonPackage(0m)
- EpisodeReader.py | 14.1K 387L 12-26 | ✓test; cls:EpisodeReader(7m:normHost,inferHost,discoverFiles,episodeId,contentSha,parseRecord,readFromOffset)
- HostmonCli.py | 9.7K 260L 12-26 | ✓test; cls:HostmonCli(7m:configureParser,buildParser,formatIngest,formatStats,formatSearch,runCli,main)
- HostmonStream.py | 6.4K 181L 12-26 | ✓test; cls:HostmonStream(4m:defaultSources,tier1Store,timelineStore,search)
- Tier1Store.py | 6.1K 166L 12-26 | ✓test; cls:Tier1Store(3m:recordsByHost,discoveredHosts,stats)
- TimelineStore.py | 16.7K 423L 12-26 | ✓test; cls:TimelineStore(5m:recordToEvent,upsertRecords,rebuildIndex,stats,search)

## qs/lib/python/mxy/qs/streams/journal (6 files, 44.2K)
- __init__.py | 1.3K 46L 12-26 | cls:_JournalPackage(0m)
- JournalCli.py | 9.7K 229L 12-26 | ✓test; cls:JournalCli(7m:configureParser,buildParser,formatIngest,formatStats,formatSearch,runCli,main)
- JournalStream.py | 7.4K 212L 12-26 | ✓test; cls:JournalStream(8m:discoverSources,tier1Store,timelineStore,getRaw,splitRaw,cleanRaw,stats,search)
- OrgDayParser.py | 11.9K 339L 12-26 | ✓test; cls:OrgDayParser(6m:normScope,extractUrls,parseClockTime,buildTimestamp,parseText,parseFile)
- Tier1Store.py | 6.1K 170L 12-26 | ✓test; cls:Tier1Store(2m:recordsByScope,stats)
- TimelineStore.py | 7.8K 201L 12-26 | ✓test; cls:TimelineStore(4m:toQsEvent,upsertRecords,stats,search)

## qs/lib/python/mxy/qs/streams/vlc (7 files, 93.3K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- PlaybackSynthesizer.py | 20.0K 515L 12-19 | ✓test; cls:PlaybackSynthesizer(3m:mergeIntervals,synthesize,summarizeSessions)
- Tier1Store.py | 9.1K 255L 12-26 | ✓test; cls:Tier1Store(3m:watermarkKey,ingestFile,ingestSources)
- TimelineStore.py | 19.3K 480L 12-26 | ✓test; cls:TimelineStore(5m:recordToEvent,upsertRecords,rebuildIndex,search,stats)
- VlcCli.py | 14.7K 364L 12-26 | ✓test; cls:VlcCli(7m:parseTzOverrides,formatIngest,formatStats,formatSearch,buildParser,configureParser,runCli)
- VlcLogReader.py | 16.5K 497L 12-26 | ✓test; cls:VlcLogReader(7m:parseTs,decodeMedia,parseAction,parseLine,iterText,iterFile,inferHost)
- VlcStream.py | 11.1K 304L 12-26 | ✓test; cls:VlcStream(6m:defaultSources,tier1Store,timelineStore,getRaw,search,ingest)

## qs/lib/python/mxy/qs/takeout (12 files, 184.0K)
- __init__.py | 2.6K 75L 12-26 | cls:_ExportModule(0m)
- AcquisitionGuide.py | 11.7K 280L 12-20 | ✓test; cls:AcquisitionGuide(2m:renderOverview,renderGuide)
- ActivityCell.py | 19.2K 536L 12-07 | ✓test; cls:_CellShimMeta(0m),ActivityCell(8m:htmlDigest,jsonDigest,primaryUrl,rightImgSrcs,fromHtmlFragment,fromJsonItem,toRecordDict,fromRecordDict)
- ArchiveImporter.py | 25.8K 675L 12-26 | ✓test; cls:ArchiveImporter(8m:parseArchiveName,discoverGroups,validateMemberPath,extractSafely,resolveAccount,importDownloads,configureParser,runCli)
- Attachment.py | 11.2K 319L 12-07 | ✓test; cls:Attachment(8m:parseFilename,isArtifactName,buildNameIndex,indexSnapshotDir,resolveHref,applyCasResult,toDict,fromDict)
- HtmlConverter.py | 15.3K 425L 12-07 | ✓test; cls:_DomBuilder(4m),HtmlConverter(3m:chooseCodeFence,formatInlineCode,htmlToMd)
- HtmlReader.py | 17.5K 475L 12-26 | ✓test; cls:HtmlReader(8m:iterHtmlText,iterHtmlFile,loadCellMap,readManifest,iterManifest,iterActivityDir,compactToCas,compactHtmlToCas)
- JsonReader.py | 8.2K 245L 12-09 | ✓test; cls:JsonReader(3m:iterStream,iterFile,iterText)
- ProgressReporter.py | 17.7K 506L 12-26 | ✓test; cls:ProgressReporter(15m:forStderr,forStdout,coerce,scoped,isEnabled,reset,snapshot,formatLine,+7)
- StreamRouter.py | 16.1K 418L 12-26 | ✓test; cls:StreamRouter(9m:registerHostClis,hostCliHandlers,ingestGmail,ingestGchat,ingestContacts,ingestMyActivity,ingestChrome,ingestSecondary,+1)
- TakeoutCatalog.py | 14.9K 239L 12-26 | ✓test; cls:TakeoutCatalog(9m:allServices,byDataId,byFolder,byStream,byTier,activeServices,resolve,tierSummary,+1)
- TakeoutExtractor.py | 23.7K 592L 12-26 | ✓test; cls:TakeoutExtractor(6m:resolveAccount,classifyServices,extractDownloads,formatSummary,configureParser,runCli)

## qs/lib/python/mxy/qs/takeout/chrome (9 files, 125.5K)
- __init__.py | 2.4K 70L 12-26 | cls:_ExportModule(0m)
- BookmarksHtmlParser.py | 10.3K 301L 12-26 | ✓test; cls:_NetscapeParser(4m),BookmarksHtmlParser(6m:findBookmarksFile,normTimestamp,normalizeItem,iterStream,iterText,iterFile)
- ChromeHistoryStreamer.py | 13.8K 404L 12-26 | ✓test; cls:ChromeHistoryStreamer(7m:findHistoryFile,normTimestamp,normTransition,normalizeItem,iterStream,iterText,iterFile)
- ChromeMetaParser.py | 12.3K 366L 12-26 | ✓test; cls:ChromeMetaParser(9m:findMetaFiles,isSensitiveKey,scrubValue,normExtension,normSetting,iterExtensions,iterSyncSettings,parseExtensions,+1)
- ChromeTakeoutCli.py | 12.3K 273L 12-26 | ✓test; cls:ChromeTakeoutCli(8m:configureParser,buildParser,formatIngest,formatStats,formatSearch,formatBookmarks,runCli,main)
- ChromeTakeoutStream.py | 14.4K 365L 12-26 | ✓test; cls:ChromeTakeoutStream(8m:tier1Store,timelineStore,discoverSnapshots,getRaw,splitRaw,cleanRaw,ingest,reconstruct)
- Tier1Store.py | 23.8K 593L 12-26 | ✓test; cls:Tier1Store(9m:manifestPathFor,discoverSources,verifyManifest,compactDir,iterManifest,iterRecords,readBySha,stats,+1)
- TimelineStore.py | 27.9K 695L 12-26 | ✓test; cls:TimelineStore(11m:daysDir,indexPath,visitToEvent,bookmarkToEvent,buildFolderTree,loadMeta,upsertRecords,rebuildIndex,+3)
- VisitUnifier.py | 8.3K 226L 12-26 | ✓test; cls:VisitUnifier(6m:count,addLocalVisit,loadTier2,loadSqlite,matchVisit,unifyVisits)

## qs/lib/python/mxy/qs/takeout/contacts (9 files, 172.0K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- ContactMerger.py | 29.3K 717L 12-23 | ✓test; cls:ContactMerger(7m:normEmail,normName,normPhone,personId,fromCard,mergePair,mergeAll)
- ContactsCli.py | 15.7K 310L 12-26 | ✓test; cls:ContactsCli(7m:formatIngest,formatStats,formatLookup,formatSearch,formatReconstruct,configureParser,runCli)
- ContactsStream.py | 21.0K 527L 12-26 | ✓test; cls:ContactsStream(8m:tier1Store,personDirectory,discoverTargets,getRaw,splitRaw,cleanRaw,ingest,reconstruct)
- PersonDirectory.py | 21.4K 564L 12-26 | ✓test; cls:PersonDirectory(12m:personsPath,dirIndexPath,indexPath,loadPersons,loadDirIndex,lookupPerson,lookupEmail,lookupPhone,+4)
- SidecarArchiver.py | 19.9K 525L 12-23 | ✓test; cls:SidecarArchiver(8m:isSidecar,listSidecars,ensureGateway,parseStem,archiveFile,archiveLabelDir,linkCards,resolveBlob)
- Tier1Store.py | 21.4K 537L 12-26 | ✓test; cls:Tier1Store(14m:manifestPathFor,treeManifestPath,unitSha256,buildUnit,archivePhoto,compactVcf,discoverTree,compactTree,+6)
- TreeStore.py | 17.0K 431L 12-26 | ✓test; cls:TreeStore(4m:manifestPath,discover,compact,reconstruct)
- VcardParser.py | 23.6K 648L 12-23 | ✓test; cls:VcardParser(9m:unfoldLines,decodeQp,parseProp,decodePhoto,snapshotRev,parseCard,iterStream,iterFile,+1)

## qs/lib/python/mxy/qs/takeout/gchat (8 files, 118.4K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- AttachmentArchiver.py | 8.1K 232L 12-18 | ✓test; cls:AttachmentArchiver(6m:isCoreFile,listAttachments,ensureGateway,archiveFile,archiveGroupDir,bindMessageMeta)
- ChatStreamer.py | 20.6K 564L 12-26 | ✓test; cls:ChatStreamer(8m:groupSlug,parseTimestamp,readGroupInfo,normalizeMessage,iterStream,iterFile,iterText,iterGroupDir)
- GchatCli.py | 18.4K 451L 12-26 | ✓test; cls:GchatCli(7m:resolveAccount,formatIngest,formatStatus,formatThread,formatMutations,configureParser,runCli)
- GchatStream.py | 16.7K 436L 12-26 | ✓test; cls:GchatStream(8m:tier1Store,threadStore,groupsDir,discoverTargets,getRaw,splitRaw,cleanRaw,ingest)
- ThreadStitcher.py | 10.0K 279L 12-18 | ✓test; cls:ThreadStitcher(6m:normOwnerEmails,scoreMessage,nativeThreadId,gapThreadId,stitchGroup,summarizeThreads)
- ThreadStore.py | 17.4K 451L 12-26 | ✓test; cls:ThreadStore(12m:groupsDir,threadsDir,indexPath,groupPath,threadPath,messageToEvent,loadGroup,loadThread,+4)
- Tier1Store.py | 24.6K 648L 12-26 | ✓test; cls:Tier1Store(11m:groupStore,manifestPathFor,logicalIndexPath,mutationsPath,unitSha256,loadMutations,compactGroup,verifyParity,+3)

## qs/lib/python/mxy/qs/takeout/gemini (9 files, 4.7K)
- __init__.py | 2.5K 72L 12-26 | cls:_ExportModule(0m)
- Chat.py | 295B 13L 12-26 | ✓test
- ChatCatalogHeaderCache.py | 280B 7L 12-26 | ✓test; cls:ChatCatalogHeaderCache(0m)
- ChatDigestBundler.py | 265B 7L 12-26 | ✓test; cls:ChatDigestBundler(0m)
- CorpusBatchManifestBuilder.py | 287B 7L 12-26 | ✓test; cls:CorpusBatchManifestBuilder(0m)
- CorpusSprintPacker.py | 256B 7L 12-26 | ✓test; cls:CorpusSprintPacker(0m)
- CorpusWavePreflight.py | 261B 7L 12-26 | ✓test; cls:CorpusWavePreflight(0m)
- GeminiChatMirrorStore.py | 280B 7L 12-26 | ✓test; cls:GeminiChatMirrorStore(0m)
- Prompt.py | 252B 7L 12-26 | ✓test

## qs/lib/python/mxy/qs/takeout/gemini/catalog (11 files, 216.1K)
- __init__.py | 803B 26L 12-26
- ArchetypeClassifier.py | 8.9K 230L 12-26 | ✓test; cls:ArchetypeClassifier(3m:classifyChat,classifyArchetype,summarizeCatalog)
- ChatCatalog.py | 30.5K 647L 12-26 | ✓test; cls:ChatCatalog(9m:discoverAccounts,normSelector,resolveChat,canonicalDigestRel,listChats,loadSprintIndex,formatListTable,bundleChats,+1)
- ChatSearcher.py | 25.8K 583L 12-26 | ✓test; cls:ChatSearcher(10m:compileQuery,matchesHeader,matchesChat,extractSnippet,scanTranscriptFile,scanChatFallback,scanSidecars,search,+2)
- ChatSelector.py | 15.5K 392L 12-26 | ✓test; cls:ChatSelector(9m:discoverAccounts,normSelector,extractScopeId,parseSelectors,headerRankKey,groupHeaders,loadSprintMap,resolveChat,+1)
- HeaderCache.py | 23.8K 611L 12-26 | ✓test; cls:HeaderCache(11m:cachePath,sourceFlag,assignAccountCodes,scanArtifactMaps,buildHeaderFromRaw,buildHeaderChat,hydrateChat,loadHeadersStats,+3)
- IndexCompiler.py | 24.3K 558L 12-26 | ✓test; cls:IndexCompiler(9m:cleanPlainLine,extractFirstSent,parseSummaryMd,readChatSynthesis,buildFallbackRows,resolveMonthSlug,renderRootMd,renderShardMd,+1)
- ProvenanceReporter.py | 24.5K 558L 12-26 | ✓test; cls:ProvenanceReporter(8m:normSource,comboLabel,inspectGroup,summarizeRows,analyzeCatalog,analyzeWindow,formatReport,runQuotaCli)
- RawHeaderExtractor.py | 23.0K 480L 12-26 | ✓test; cls:RawHeaderExtractor(11m:matchSprintBlobs,inferSprintId,resolveArtifacts,readJsonMapping,extractRawProvider,loadRawPayload,inferRawTitle,classifyRawArch,+3)
- TitleAuditor.py | 30.1K 653L 12-26 | ✓test; cls:TitleAuditor(9m:loadSprintLedgers,readSummarySignals,inferScopeSprint,buildCompactTitle,auditChat,auditCatalog,formatReport,configureParser,+1)
- TitleNormalizer.py | 9.0K 224L 12-16 | ✓test; cls:TitleNormalizer(7m:isCanonicalScope,normScope,mapSprintPrefix,extractSprint,splitSeries,formatDateLabel,fitTitle)

## qs/lib/python/mxy/qs/takeout/gemini/corpus (8 files, 176.3K)
- __init__.py | 310B 11L 12-26
- EpochArchiver.py | 23.5K 559L 12-26 | ✓test; cls:EpochArchiver(16m:normEpoch,normReanalyzeMin,promptSha12,promptSha12File,parseSummaryEpoch,parseDetailsEpoch,formatEpochLines,formatEpochPrompt,+8)
- LegacyMigrator.py | 15.8K 416L 12-09 | ✓test; cls:LegacyMigrator(12m:parseLayerA,parseLayerB,isLegacyText,isLegacySummary,nextFreeDest,formatRelPair,promoteSummary,promoteTree,+4)
- ManifestBuilder.py | 33.1K 626L 12-27 | ✓test; cls:ManifestBuilder(8m:normWaveMode,loadTemplate,renderTemplate,resolveHcipFiles,classifySizing,buildChatManifest,buildAudioxQueue,renderFamilyDigest)
- MegaChatSplitter.py | 19.5K 426L 12-26 | ✓test; cls:MegaChatSplitter(6m:splitParts,hasPartSummaries,expandSession,expandAudioxItem,buildPartBatch,buildAudioxBatch)
- SprintPacker.py | 26.5K 591L 12-26 | ✓test; cls:SprintPacker(6m:validateSchema,resolveWaveCtx,renderCaptureText,archivePreV29,buildChatWaves,buildAudioxWaves)
- StrategyChatExporter.py | 26.9K 632L 12-27 | ✓test; cls:StrategyChatExporter(9m:defaultOutDir,manifestPath,stripBoilerplate,buildFolderSlug,classifyChat,exportChatFolder,exportChats,configureParser,+1)
- WavePreflight.py | 30.8K 643L 12-26 | ✓test; cls:WavePreflight(11m:formatKb,isSafeRelPath,validateSchema,formatWaveNaming,expandDetails,expandDrySession,measureStaticCtx,summarizeWaves,+3)

## qs/lib/python/mxy/qs/takeout/gemini/digest (12 files, 330.1K)
- __init__.py | 828B 26L 12-26
- ChatHtmlRenderer.py | 31.3K 652L 12-26 | ✓test; cls:ChatHtmlRenderer(9m:renderMarkdown,renderJsonNode,loadChatDict,resolveSource,renderHtml,openBrowser,renderToFile,configureParser,+1)
- DigestBundler.py | 25.7K 535L 12-26 | ✓test; cls:DigestBundler(15m:validateMode,normYmdBound,parseTurnsFilter,estimateTokens,formatBytes,formatTurnFiles,collapseProbeMd,collapseReadMd,+7)
- FailureDigestor.py | 49.7K 739L 12-26 | ✓test; cls:FailureDigestor(12m:extractManifest,summarizeModeB,cleanDiagPrompt,stripGhostTurns,splitPostSprintTurns,computeActiveExec,partitionEpisodes,formatOneShot,+4)
- ForensicPacker.py | 40.7K 743L 12-26 | ✓test; cls:ForensicPacker(11m:parseSelectors,loadAuditState,saveAuditState,selectTargetIds,computeMetrics,renderScorecard,renderMultiPack,resolveMcScope,+3)
- ProseStubber.py | 17.8K 483L 12-26 | ✓test; cls:ProseStubber(6m:formatBytes,collapseProbeMd,collapseReadMd,compressRespMd,stubMd,stubResponse)
- SprintAuditWaveExporter.py | 28.7K 615L 12-26 | ✓test; cls:SprintAuditWaveExporter(9m:deltaPackPath,engineAuditPath,ensureEngineAuditDoc,loadReducerTemplate,renderReducerPrompt,exportAuditWaves,buildDeltaPack,configureParser,+1)
- SprintEpisodeLedger.py | 31.4K 692L 12-26 | ✓test; cls:SprintEpisodeLedger(10m:ledgerPath,paretoPath,inferEngineVersion,extractFailureSignals,buildChatEpisodes,loadEpisodes,syncLedger,summarizeEras,+2)
- ThrashDetector.py | 26.6K 605L 12-26 | ✓test; cls:ThrashDetector(11m:ledgerPath,paretoPath,detectDupChips,detectCannedError,detectGhostRepair,analyzeChat,loadLedger,syncLedger,+3)
- ThrashEraScorer.py | 18.9K 403L 12-26 | ✓test; cls:ThrashEraScorer(12m:fmtTok,parseSemver,classifyEra,resolveVersion,enrichTargets,scoreCohort,compareEras,buildCauseRows,+4)
- TierAuditAnalyzer.py | 31.8K 681L 12-26 | ✓test; cls:TierAuditAnalyzer(9m:fileCountBucket,classifyPatchVsFile,inferTurnModel,enrichEpisode,loadTierConfig,recommendTiers,auditEpisodes,renderWorkerCard,+1)
- TranscriptExporter.py | 26.7K 584L 12-26 | ✓test; cls:TranscriptExporter(10m:normSha256,resolveSafePath,verifyFileBlock,verifyPatchBlock,formatReceiptLine,debloatPromptMd,debloatResponseMd,renderTranscript,+2)

## qs/lib/python/mxy/qs/takeout/gemini/model (8 files, 116.5K)
- __init__.py | 309B 11L 12-26
- Chat.py | 20.3K 542L 12-26 | ✓test; cls:Chat(15m:upsertTurn,backfillMeta,dedupTurns,mergeChat,alignTurns,auditConflicts,inferTitle,title,+7)
- ChatMerger.py | 14.8K 384L 12-26 | ✓test; cls:ChatMerger(6m:dedupTurns,dpAlignAnchors,alignTurns,auditConflicts,inferTitle,summaryStats)
- Prompt.py | 6.0K 169L 12-26 | ✓test; cls:Prompt(5m:normGear,leadingGear,attachmentNames,toDict,fromDict)
- Response.py | 10.3K 287L 12-26 | ✓test; cls:Response(5m:countCodeBlocks,parseTelemetry,extractMeta,toDict,fromDict)
- ThinkingTokenCalibrator.py | 13.2K 303L 12-26 | ✓test; cls:ThinkingTokenCalibrator(9m:resolveFamily,normGear,extractThoughtSec,summaryFloorTokens,calibrateTurn,splitTierCosts,attachmentExt,parseAudioSpanSec,+1)
- Turn.py | 25.9K 594L 12-26 | ✓test; cls:Turn(16m:normProvider,normSource,computeId,normPrompt,matchPrompts,detectDivergence,allAttachments,upgradePrompt,+8)
- TurnMergePolicy.py | 25.9K 730L 12-11 | ✓test; cls:TurnMergePolicy(13m:hasSubsecPrecision,tsMatchCrossFmt,upgradeTsPrecision,stripFencedCode,hasCitationRedact,isRedactedPair,shouldUpgradeResp,normPromptMatch,+5)

## qs/lib/python/mxy/qs/takeout/gemini/quota (12 files, 291.5K)
- __init__.py | 1013B 29L 12-26
- ChatInspector.py | 27.8K 574L 12-26 | ✓test; cls:ChatInspector(7m:resolveChat,loadCanonical,sourceMatrix,inspectChat,formatReport,configureParser,runCli)
- CostCalibrator.py | 27.7K 587L 12-26 | ✓test; cls:CostCalibrator(12m:rateCardFor,calibrateRate,estimateThinking,priceTurn,enrichTurns,emptySummary,addCostRow,summarizeRows,+4)
- ImpactParser.py | 18.3K 429L 12-15 | ✓test; cls:ImpactParser(9m:normRelPath,isClassSymbol,extractBlocks,parseSymbols,parsePatchUnits,extractLedgerSets,applyFileBlock,applyPatchBlock,+1)
- QuotaFormatter.py | 27.2K 539L 12-26 | ✓test; cls:QuotaFormatter(9m:fmtTok,renderProviders,renderByModel,renderWindows,renderCostRoi,renderByChat,renderChatTurns,renderGlidepath,+1)
- QuotaGraphRenderer.py | 34.6K 624L 12-26 | ✓test; cls:QuotaGraphRenderer(9m:ultraBreakEvenUsd,defaultOutPath,buildChatSeries,buildDailySeries,renderChatSvg,renderDailySvg,renderRoiBanner,renderHtml,+1)
- QuotaReporter.py | 41.6K 683L 12-26 | ✓test; cls:QuotaReporter(12m:timeBounds,turnGear,attTokens,turnTelemetry,peakWindows,dailyRollups,subRoi,chatCosts,+4)
- QuotaSeriesBuilder.py | 13.3K 289L 12-15 | ✓test; cls:QuotaSeriesBuilder(5m:ultraBreakEvenUsd,niceCeil,chooseOutScale,buildChatSeries,buildDailySeries)
- SprintQuotaCalibrator.py | 37.8K 684L 12-26 | ✓test; cls:SprintQuotaCalibrator(10m:calibrationPath,loadTierConfig,normModelGear,extractUsageObs,correlateDeltas,calibrate,estimateDrain,formatTable,+2)
- TurnExtractor.py | 11.4K 287L 12-26 | ✓test; cls:TurnExtractor(9m:splitAnchor,parseTurnSpec,chooseFence,wrapFence,resolveChat,extractTurn,formatOutput,configureParser,+1)
- WeeklyGlidepathCalculator.py | 18.6K 480L 12-26 | ✓test; cls:WeeklyGlidepathCalculator(7m:parseAnchor,cycleWindow,loadSnapshot,loadBurnRates,buildSchedule,batchCapacity,calculate)
- WorkImpactScorer.py | 32.4K 666L 12-26 | ✓test; cls:WorkImpactScorer(12m:ledgerPath,reportPath,extractBlocks,parseSymbols,parsePatchUnits,scoreChat,scoreEpisode,loadLedger,+4)

## qs/lib/python/mxy/qs/takeout/gemini/store (10 files, 249.1K)
- __init__.py | 766B 25L 12-26
- ActivityParser.py | 23.5K 589L 12-26 | ✓test; cls:ActivityParser(8m:resolveTzinfo,parseTimestamp,extractChatId,splitPromptedHtml,parseEventCell,parseCell,parseCellsToChats,parseSnapshotDir)
- ChatMirrorStore.py | 39.8K 656L 12-26 | ✓test; cls:ChatMirrorStore(16m:resolveAccountSlug,ensureGitignored,sanitizeChatUid,chatMirrorDir,turnMirrorDir,abortedAttemptDir,directMirrorPath,syncDirectLink,+8)
- ChatSyncAuditor.py | 32.9K 638L 12-26 | ✓test; cls:ChatSyncAuditor(12m:hydrateMirrorTurns,findOrphanTurnDirs,pruneOrphanDirs,syncMirrorDir,inspectSingleChat,compareChatPair,reconcileChatPair,findStaleDayRows,+4)
- DateShadowHealer.py | 30.6K 659L 12-26 | ✓test; cls:DateShadowHealer(12m:loadSlotRecords,assembleChat,findShadows,healTurns,healChatPair,syncInterChat,buildSimState,normTurnHashes,+4)
- GeminiStream.py | 20.3K 515L 12-26 | ✓test; cls:GeminiStream(8m:listSnapshotFiles,archiveAttachments,intermediaryStore,resolveSnapshots,getRaw,splitRaw,ingest,cleanRaw)
- IntermediaryStore.py | 27.5K 700L 12-26 | ✓test; cls:IntermediaryStore(15m:isValidYmd,chatsDir,daysDir,indexPath,clearStore,loadChat,iterChats,loadEvents,+7)
- JsonTurnBuilder.py | 16.8K 444L 12-26 | ✓test; cls:JsonTurnBuilder(7m:isIsoTs,parseIsoUtcTs,extractChatUrl,extractPromptSubs,convertSafeHtml,parseEventJsonCell,parseJsonCell)
- MirrorHygieneRepairer.py | 30.8K 647L 12-26 | ✓test; cls:MirrorHygieneRepairer(11m:clearTurnCache,captureSlotMap,dedupKeepSlots,archivedTurnNums,hudTurnStatus,stripChipLines,restoreDunders,detectSlotShifts,+3)
- ProvenanceStore.py | 26.2K 703L 12-26 | ✓test; cls:ProvenanceStore(10m:cleanChatId,provPath,intrinsicFlags,buildSnapshot,recomputeSlot,loadProv,recordTurns,recordChat,+2)

## qs/lib/python/mxy/qs/takeout/gmail (9 files, 121.7K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- EmailClassifier.py | 15.4K 414L 12-27 | ✓test; cls:EmailClassifier(8m:extractAddrs,normOwnerEmails,isBulk,isTransactional,classify,buildExchanges,enrichThread,summarizeTiers)
- GmailCli.py | 13.9K 345L 12-26 | ✓test; cls:GmailCli(6m:resolveAccount,formatIngest,formatStatus,formatThread,configureParser,runCli)
- GmailStream.py | 16.1K 427L 12-26 | ✓test; cls:GmailStream(8m:tier1Store,threadStore,mailDir,discoverTargets,getRaw,splitRaw,cleanRaw,ingest)
- MboxStreamer.py | 12.2K 340L 12-26 | ✓test; cls:MboxStreamer(11m:isFromSep,unescapeMboxrd,escapeMboxrd,decodeHeader,parseLabels,parseDate,shouldSkip,parseHeaders,+3)
- MimeExtractor.py | 16.2K 417L 12-26 | ✓test; cls:MimeExtractor(6m:hasCasStub,isExtractable,collectParts,extractText,extractMessage,restoreMessage)
- QuoteStripper.py | 11.0K 321L 12-18 | ✓test; cls:QuoteStripper(6m:isQuoteLine,isMobileSig,isAttribution,isFooterMarker,stripFooter,splitDiscourse)
- ThreadStore.py | 19.2K 507L 12-26 | ✓test; cls:ThreadStore(11m:threadsDir,daysDir,indexPath,threadPath,resolveThreadId,messageToEvent,loadThread,iterThreads,+3)
- Tier1Store.py | 15.1K 394L 12-26 | ✓test; cls:Tier1Store(8m:manifestPathFor,unitSha256,buildUnit,compactMbox,verifyParity,iterManifest,reconstructMbox,stats)

## qs/lib/python/mxy/qs/takeout/myactivity (8 files, 93.3K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- ActivityNormalizer.py | 17.3K 389L 12-23 | ✓test; cls:ActivityNormalizer(9m:parseTimestamp,splitAction,extractDomain,extractHtmlFields,twinKey,normalizeCell,areTwins,mergeTwin,+1)
- MyActivityCli.py | 11.5K 216L 12-26 | ✓test; cls:MyActivityCli(7m:formatIngest,formatStats,formatProducts,formatSearch,formatReconstruct,configureParser,runCli)
- MyActivityStream.py | 13.0K 365L 12-26 | ✓test; cls:MyActivityStream(9m:tier1Store,timelineStore,discoverTargets,getRaw,splitRaw,cleanRaw,ingest,search,+1)
- ProductSubdirScanner.py | 7.7K 226L 12-23 | ✓test; cls:ProductSubdirScanner(7m:isExcluded,slugFor,isSidecar,scanProductDir,scanMyActivity,scanSnapshot,scanAccount)
- SidecarArchiver.py | 8.4K 240L 12-23 | ✓test; cls:SidecarArchiver(5m:listSidecars,ensureGateway,archiveFile,archiveProductDir,resolveBlob)
- Tier1Store.py | 16.5K 405L 12-26 | ✓test; cls:Tier1Store(11m:productCasDir,productStore,productDetector,manifestPathFor,compactProduct,verifyParity,iterManifest,iterProductUnits,+3)
- TimelineStore.py | 16.3K 380L 12-26 | ✓test; cls:TimelineStore(7m:recordToEvent,eventToRecord,upsertRecords,rebuildIndex,stats,listProducts,search)

## qs/lib/python/mxy/qs/takeout/tier1 (7 files, 98.4K)
- __init__.py | 2.7K 77L 12-26 | cls:_ExportModule(0m)
- AtomicUnitStore.py | 10.5K 282L 12-18 | ✓test; cls:AtomicUnitStore(10m:unitsDir,legacyPath,unitPath,loadLegacyMap,hasUnit,putUnit,putBatch,getUnit,+2)
- MutationDetector.py | 25.0K 644L 12-26 | ✓test; cls:MutationDetector(9m:indexPath,mutationsPath,extractIdentity,observe,observeBatch,saveIndex,loadMutations,lookupLogical,+1)
- SeekablePackShard.py | 15.4K 385L 12-18 | ✓test; cls:SeekablePackShard(10m:indexPath,packsDir,hasSha,lookupSha,putRecord,putBatch,readFrame,readBySha,+2)
- SnapshotManifestStore.py | 9.4K 261L 12-26 | ✓test; cls:SnapshotManifestStore(7m:buildPayload,writeManifest,readManifest,verifyParity,markRawDeleted,computeDelta,iterCells)
- TakeoutReconstructor.py | 14.9K 408L 12-26 | ✓test; cls:TakeoutReconstructor(7m:cellToJsonItem,cellToHtmlCard,streamToWriter,reconstruct,resolveManifest,configureParser,runCli)
- Tier1Migrator.py | 20.5K 541L 12-26 | ✓test; cls:Tier1Migrator(6m:discoverTargets,migrateLegacy,migrateSnapshot,migrateAll,configureParser,runCli)

## qs/lib/python/mxy/qs/web (6 files, 94.2K)
- __init__.py | 307B 11L 12-26
- ActionRunner.py | 9.8K 257L 12-26 | ✓test; cls:ActionRunner(6m:defaultSpecs,registerDefaults,normPrincipal,listActions,runInProcess,execute)
- DataService.py | 26.2K 688L 12-26 | ✓test; cls:DataService(15m:isAuthRoot,requireRoot,allowedTiers,stageArtifacts,queryMemories,upsertMemory,archiveMemory,twinView,+7)
- OverviewBuilder.py | 19.1K 532L 12-26 | ✓test; cls:OverviewBuilder(5m:resolveSources,loadProvMap,loadThinkingMap,collectDailyVol,buildOverview)
- WebCli.py | 9.6K 284L 12-27 | ✓test; cls:WebCli(4m:defaultPort,buildParser,createHttpServer,runCli)
- WebServer.py | 29.1K 690L 12-27 | ✓test; cls:WebServer(10m:defaultPolicy,validateLocalBind,issueToken,authRequest,execAction,dispatch,defaultPort,createHttpServer,+2)

## qs/tests/fixtures/takeout/contacts (4 files, 2.0K)
- all_contacts.vcf | 535B bin 12-23
- empty.vcf | 74B bin 12-23
- family.vcf | 125B bin 12-23
- tree_manifest.json | 1.3K 52L 12-27 | json:dict(schema_version,snapshot_id,account,+2)

## qs/tests/python/mxy/qs (8 files, 66.6K)
- __init__.py | 498B 15L 12-26
- TestPathMigrator.py | 8.3K 198L 12-26 | cli; cls:_V1Paths(0m),_V2Paths(0m),+1
- TestPaths.py | 11.1K 255L 12-27 | cli; cls:TestPaths(12m)
- TestProviderSpec.py | 6.6K 164L 12-26 | cli; cls:TestProviderSpec(6m)
- TestQsStyleAudit.py | 18.7K 431L 12-26 | cli; cls:TestQsStyleAudit(8m)
- TestShimCleaner.py | 7.2K 145L 12-26 | cli; cls:TestShimCleaner(6m)
- TestStream.py | 8.4K 203L 12-27 | cli; cls:_CamelStream(3m),_LegacySnakeStream(3m),+3
- TestWorkspacePaths.py | 5.7K 148L 12-26 | cli; cls:TestWorkspacePaths(4m)

## qs/tests/python/mxy/qs/cli (6 files, 58.0K)
- TestChatCmd.py | 14.1K 321L 12-27 | cli; cls:TestChatCmd(12m)
- TestMaintCmd.py | 10.1K 245L 12-27 | cli; cls:TestMaintCmd(9m)
- TestMemoryQuotaCmd.py | 5.5K 137L 12-26 | cli; cls:TestMemoryQuotaCmd(6m)
- TestQsCli.py | 6.9K 174L 12-27 | cli; cls:TestQsCli(7m)
- TestStreamCmd.py | 11.8K 288L 12-27 | cli; cls:TestStreamCmd(11m)
- TestStreamRegistry.py | 9.5K 218L 12-26 | cli; cls:TestStreamRegistry(10m)

## qs/tests/python/mxy/qs/daily (3 files, 21.3K)
- TestDailyHtmlRenderer.py | 6.0K 145L 12-26 | cli; cls:TestDailyHtmlRenderer(7m)
- TestDailyTimelineCli.py | 7.6K 186L 12-26 | cli; cls:TestDailyTimelineCli(7m)
- TestDayTimelineLoader.py | 7.7K 199L 12-26 | cli; cls:TestDayTimelineLoader(6m)

## qs/tests/python/mxy/qs/memory (4 files, 49.7K)
- TestMemoryHarvester.py | 13.5K 306L 12-26 | cli; cls:TestMemoryHarvester(7m)
- TestMemoryRenderer.py | 9.4K 228L 12-26 | cli; cls:TestMemoryRenderer(5m)
- TestMemoryStore.py | 17.5K 436L 12-26 | cli; cls:TestMemoryStore(8m)
- TestTwinCompiler.py | 9.3K 243L 12-26 | cli; cls:TestTwinCompiler(4m)

## qs/tests/python/mxy/qs/privacy (2 files, 16.1K)
- TestPrivacyAuditor.py | 6.3K 160L 12-26 | cli; cls:TestPrivacyAuditor(4m)
- TestSensitivityClassifier.py | 9.8K 212L 12-27 | cli; cls:TestSensitivityClassifier(14m)

## qs/tests/python/mxy/qs/proto (7 files, 55.4K)
- TestDayLedgerAdapter.py | 6.1K 148L 12-26 | cli; cls:TestDayLedgerAdapter(8m)
- TestEntryCodec.py | 9.5K 246L 12-26 | cli; cls:TestEntryCodec(13m)
- TestEventFrameStore.py | 5.8K 150L 12-26 | cli; cls:TestEventFrameStore(5m)
- TestEventSchema.py | 11.4K 270L 12-27 | cli; cls:TestEventSchema(15m)
- TestEventWireCodec.py | 7.1K 181L 12-26 | cli; cls:TestEventWireCodec(12m)
- TestFrameCodec.py | 5.3K 129L 12-26 | cli; cls:TestFrameCodec(8m)
- TestProtoCli.py | 10.0K 245L 12-26 | cli; cls:TestProtoCli(9m)

## qs/tests/python/mxy/qs/streams (5 files, 46.6K)
- TestBaseStreamCli.py | 6.2K 153L 12-27 | cli; cls:_HostOnlyCli(0m),TestBaseStreamCli(8m)
- TestBaseTier1Store.py | 9.2K 227L 12-26 | cli; cls:_SampleTier1(0m),TestBaseTier1Store(7m)
- TestBaseTimelineStore.py | 4.6K 117L 12-26 | cli; cls:_SampleTimeline(0m),TestBaseTimelineStore(4m)
- TestHostLayout.py | 14.5K 334L 12-26 | cli; cls:TestHostLayout(17m)
- TestHostStream.py | 12.2K 311L 12-27 | cli; cls:_DemoTier1(0m),_DemoTimeline(2m),+2

## qs/tests/python/mxy/qs/streams/bash (7 files, 69.7K)
- TestBashCli.py | 9.1K 231L 12-27 | cli; cls:TestBashCli(5m)
- TestBashStream.py | 10.2K 221L 12-27 | cli; cls:TestBashStream(7m)
- TestCommandClassifier.py | 3.5K 86L 12-26 | cli; cls:TestCommandClassifier(7m)
- TestHistoryParser.py | 14.8K 325L 12-27 | cli; cls:TestHistoryParser(14m)
- TestSecretRedactor.py | 4.7K 109L 12-26 | cli; cls:TestSecretRedactor(7m)
- TestTier1Store.py | 14.6K 315L 12-27 | cli; cls:TestTier1Store(10m)
- TestTimelineStore.py | 12.8K 265L 12-27 | cli; cls:TestTimelineStore(10m)

## qs/tests/python/mxy/qs/streams/chrome (7 files, 75.2K)
- TestChromeCli.py | 8.0K 211L 12-26 | cli; cls:TestChromeCli(5m)
- TestChromeStream.py | 9.3K 215L 12-26 | cli; cls:TestChromeStream(8m)
- TestDwellStitcher.py | 12.5K 266L 12-26 | cli; cls:TestDwellStitcher(12m)
- TestHistoryReader.py | 10.5K 235L 12-26 | cli; cls:TestHistoryReader(11m)
- TestTier1Store.py | 14.6K 336L 12-26 | cli; cls:TestTier1Store(10m)
- TestTimelineStore.py | 11.1K 258L 12-26 | cli; cls:TestTimelineStore(9m)
- TestUrlScrubber.py | 9.2K 227L 12-26 | cli; cls:TestUrlScrubber(11m)

## qs/tests/python/mxy/qs/streams/emacs (7 files, 83.7K)
- TestBufferScrubber.py | 9.7K 233L 12-27 | cli; cls:TestBufferScrubber(14m)
- TestDwellSynthesizer.py | 13.8K 270L 12-27 | cli; cls:TestDwellSynthesizer(12m)
- TestEmacsCli.py | 9.6K 244L 12-27 | cli; cls:TestEmacsCli(5m)
- TestEmacsLogReader.py | 13.7K 305L 12-27 | cli; cls:TestEmacsLogReader(14m)
- TestEmacsStream.py | 12.0K 252L 12-27 | cli; cls:TestEmacsStream(8m)
- TestTier1Store.py | 14.2K 304L 12-27 | cli; cls:TestTier1Store(10m)
- TestTimelineStore.py | 10.7K 212L 12-27 | cli; cls:TestTimelineStore(9m)

## qs/tests/python/mxy/qs/streams/food (5 files, 33.7K)
- TestFoodCli.py | 7.9K 208L 12-26 | cli; cls:TestFoodCli(7m)
- TestFoodExportReader.py | 6.5K 158L 12-27 | cli; cls:TestFoodExportReader(8m)
- TestFoodStream.py | 6.1K 150L 12-26 | cli; cls:TestFoodStream(5m)
- TestTier1Store.py | 7.9K 191L 12-26 | cli; cls:TestTier1Store(7m)
- TestTimelineStore.py | 5.4K 134L 12-26 | cli; cls:TestTimelineStore(5m)

## qs/tests/python/mxy/qs/streams/hostmon (5 files, 53.2K)
- TestEpisodeReader.py | 8.2K 197L 12-26 | cli; cls:TestEpisodeReader(8m)
- TestHostmonCli.py | 13.4K 328L 12-27 | cli; cls:TestHostmonCli(10m)
- TestHostmonStream.py | 11.6K 292L 12-27 | cli; cls:TestHostmonStream(8m)
- TestTier1Store.py | 9.7K 242L 12-26 | cli; cls:TestTier1Store(7m)
- TestTimelineStore.py | 10.2K 251L 12-26 | cli; cls:TestTimelineStore(6m)

## qs/tests/python/mxy/qs/streams/journal (5 files, 30.0K)
- TestJournalCli.py | 6.9K 181L 12-26 | cli; cls:TestJournalCli(7m)
- TestJournalStream.py | 5.3K 128L 12-26 | cli; cls:TestJournalStream(5m)
- TestOrgDayParser.py | 6.7K 169L 12-26 | cli; cls:TestOrgDayParser(9m)
- TestTier1Store.py | 5.5K 134L 12-26 | cli; cls:TestTier1Store(6m)
- TestTimelineStore.py | 5.7K 139L 12-26 | cli; cls:TestTimelineStore(5m)

## qs/tests/python/mxy/qs/streams/vlc (6 files, 61.7K)
- TestPlaybackSynthesizer.py | 8.6K 185L 12-26 | cli; cls:TestPlaybackSynthesizer(9m)
- TestTier1Store.py | 11.1K 260L 12-26 | cli; cls:TestTier1Store(10m)
- TestTimelineStore.py | 8.8K 198L 12-26 | cli; cls:TestTimelineStore(7m)
- TestVlcCli.py | 10.1K 262L 12-26 | cli; cls:TestVlcCli(7m)
- TestVlcLogReader.py | 12.3K 301L 12-27 | cli; cls:TestVlcLogReader(17m)
- TestVlcStream.py | 10.8K 256L 12-26 | cli; cls:TestVlcStream(8m)

## qs/tests/python/mxy/qs/takeout (12 files, 93.9K)
- __init__.py | 593B 16L 12-26
- TestAcquisitionGuide.py | 3.4K 90L 12-27 | cli; cls:TestAcquisitionGuide(4m)
- TestActivityCell.py | 5.5K 168L 12-26 | cli; cls:TestActivityCell(5m)
- TestArchiveImporter.py | 16.7K 411L 12-27 | cli; cls:TestArchiveImporter(10m)
- TestAttachment.py | 4.7K 127L 12-26 | cli; cls:TestAttachment(5m)
- TestHtmlConverter.py | 3.9K 107L 12-26 | cli; cls:TestHtmlConverter(5m)
- TestHtmlReader.py | 9.5K 267L 12-26 | cli; cls:TestHtmlReader(6m)
- TestJsonReader.py | 3.6K 103L 12-26 | cli; cls:TestJsonReader(4m)
- TestProgressReporter.py | 14.6K 365L 12-26 | cli; cls:_FlushTrackingBuffer(1m),TestProgressReporter(13m)
- TestStreamRouter.py | 14.7K 352L 12-27 | cli; cls:TestStreamRouter(11m)
- TestTakeoutCatalog.py | 5.4K 123L 12-26 | cli; cls:TestTakeoutCatalog(8m)
- TestTakeoutExtractor.py | 11.3K 248L 12-27 | cli; cls:TestTakeoutExtractor(7m)

## qs/tests/python/mxy/qs/takeout/chrome (8 files, 73.0K)
- TestBookmarksHtmlParser.py | 7.4K 184L 12-26 | cli; cls:TestBookmarksHtmlParser(7m)
- TestChromeHistoryStreamer.py | 8.8K 222L 12-26 | cli; cls:TestChromeHistoryStreamer(8m)
- TestChromeMetaParser.py | 8.7K 214L 12-26 | cli; cls:TestChromeMetaParser(10m)
- TestChromeTakeoutCli.py | 6.1K 157L 12-26 | cli; cls:TestChromeTakeoutCli(6m)
- TestChromeTakeoutStream.py | 9.4K 221L 12-26 | cli; cls:TestChromeTakeoutStream(8m)
- TestTier1Store.py | 14.0K 343L 12-26 | cli; cls:TestTier1Store(12m)
- TestTimelineStore.py | 10.9K 256L 12-26 | cli; cls:TestTimelineStore(10m)
- TestVisitUnifier.py | 7.8K 192L 12-26 | cli; cls:TestVisitUnifier(6m)

## qs/tests/python/mxy/qs/takeout/contacts (8 files, 108.8K)
- TestContactMerger.py | 13.2K 327L 12-26 | cls:TestContactMerger(15m)
- TestContactsCli.py | 13.7K 329L 12-27 | cls:TestContactsCli(13m)
- TestContactsStream.py | 15.6K 330L 12-27 | cls:TestContactsStream(11m)
- TestPersonDirectory.py | 12.9K 289L 12-27 | cls:TestPersonDirectory(12m)
- TestSidecarArchiver.py | 12.4K 294L 12-27 | cls:TestSidecarArchiver(11m)
- TestTier1Store.py | 19.2K 438L 12-27 | cls:_FakeCasStore(1m),TestTier1Store(21m)
- TestTreeStore.py | 6.4K 147L 12-27 | cls:TestTreeStore(6m)
- TestVcardParser.py | 15.4K 364L 12-26 | cls:TestVcardParser(24m)

## qs/tests/python/mxy/qs/takeout/gchat (7 files, 62.4K)
- TestAttachmentArchiver.py | 8.2K 198L 12-27 | cli; cls:TestAttachmentArchiver(8m)
- TestChatStreamer.py | 8.5K 214L 12-27 | cli; cls:TestChatStreamer(9m)
- TestGchatCli.py | 9.5K 263L 12-27 | cli; cls:TestGchatCli(7m)
- TestGchatStream.py | 8.9K 209L 12-27 | cli; cls:TestGchatStream(8m)
- TestThreadStitcher.py | 6.6K 165L 12-27 | cli; cls:TestThreadStitcher(8m)
- TestThreadStore.py | 9.0K 216L 12-27 | cli; cls:TestThreadStore(7m)
- TestTier1Store.py | 11.8K 275L 12-27 | cli; cls:TestTier1Store(9m)

## qs/tests/python/mxy/qs/takeout/gemini (9 files, 154.8K)
- __init__.py | 616B 16L 12-26
- TestChat.py | 14.9K 389L 12-27 | cli; cls:TestChat(10m)
- TestChatCatalogHeaderCache.py | 16.7K 382L 12-26 | cli; cls:TestChatCatalogHeaderCache(11m)
- TestChatDigestBundler.py | 16.7K 436L 12-26 | cli; cls:TestChatDigestBundler(7m)
- TestCorpusBatchManifestBuilder.py | 30.4K 647L 12-26 | cli; cls:TestCorpusBatchManifestBuilder(14m)
- TestCorpusSprintPacker.py | 25.3K 585L 12-26 | cli; cls:TestCorpusSprintPacker(10m)
- TestCorpusWavePreflight.py | 21.4K 540L 12-26 | cli; cls:TestCorpusWavePreflight(9m)
- TestGeminiChatMirrorStore.py | 24.4K 544L 12-27 | cli; cls:TestGeminiChatMirrorStore(13m)
- TestPrompt.py | 4.5K 119L 12-26 | cli; cls:TestPrompt(5m)

## qs/tests/python/mxy/qs/takeout/gemini/catalog (10 files, 107.7K)
- TestArchetypeClassifier.py | 6.3K 159L 12-27 | cli; cls:TestArchetypeClassifier(2m)
- TestChatCatalog.py | 12.7K 291L 12-26 | cli; cls:TestChatCatalog(7m)
- TestChatSearcher.py | 11.1K 255L 12-26 | cli; cls:TestChatSearcher(4m)
- TestChatSelector.py | 8.9K 214L 12-26 | cli; cls:TestChatSelector(4m)
- TestHeaderCache.py | 13.7K 327L 12-26 | cli; cls:TestHeaderCache(6m)
- TestIndexCompiler.py | 12.3K 279L 12-26 | cli; cls:TestIndexCompiler(4m)
- TestProvenanceReporter.py | 12.8K 307L 12-26 | cli; cls:TestProvenanceReporter(4m)
- TestRawHeaderExtractor.py | 7.9K 197L 12-26 | cli; cls:TestRawHeaderExtractor(4m)
- TestTitleAuditor.py | 15.3K 344L 12-26 | cli; cls:TestTitleAuditor(6m)
- TestTitleNormalizer.py | 6.7K 181L 12-26 | cli; cls:TestTitleNormalizer(5m)

## qs/tests/python/mxy/qs/takeout/gemini/corpus (7 files, 100.0K)
- TestEpochArchiver.py | 11.6K 247L 12-26 | cli; cls:TestEpochArchiver(8m)
- TestLegacyMigrator.py | 8.5K 183L 12-26 | cli; cls:TestLegacyMigrator(6m)
- TestManifestBuilder.py | 14.0K 355L 12-26 | cli; cls:TestManifestBuilder(9m)
- TestMegaChatSplitter.py | 7.6K 186L 12-26 | cli; cls:TestMegaChatSplitter(4m)
- TestSprintPacker.py | 20.9K 503L 12-26 | cli; cls:TestSprintPacker(10m)
- TestStrategyChatExporter.py | 14.1K 340L 12-27 | cli; cls:TestStrategyChatExporter(6m)
- TestWavePreflight.py | 23.3K 581L 12-26 | cli; cls:TestWavePreflight(16m)

## qs/tests/python/mxy/qs/takeout/gemini/digest (12 files, 194.2K)
- TestChatHtmlRenderer.py | 8.8K 219L 12-26 | cli; cls:TestChatHtmlRenderer(7m)
- TestDigestBundler.py | 9.5K 252L 12-26 | cli; cls:TestDigestBundler(5m)
- TestFailureDigestor.py | 19.7K 393L 12-26 | cli; cls:TestFailureDigestor(10m)
- TestFailureDigestorSlim.py | 8.9K 220L 12-27 | cls:TestFailureDigestorSlim(6m)
- TestForensicPacker.py | 34.0K 690L 12-26 | cli; cls:TestForensicPacker(17m)
- TestProseStubber.py | 8.0K 205L 12-26 | cli; cls:TestProseStubber(5m)
- TestSprintAuditWaveExporter.py | 26.0K 573L 12-26 | cli; cls:TestSprintAuditWaveExporter(12m)
- TestSprintEpisodeLedger.py | 24.7K 516L 12-26 | cli; cls:TestSprintEpisodeLedger(10m)
- TestThrashDetector.py | 18.0K 418L 12-26 | cli; cls:TestThrashDetector(8m)
- TestThrashEraScorer.py | 9.3K 216L 12-26 | cli; cls:TestThrashEraScorer(5m)
- TestTierAuditAnalyzer.py | 16.1K 346L 12-26 | cli; cls:TestTierAuditAnalyzer(9m)
- TestTranscriptExporter.py | 11.3K 269L 12-26 | cli; cls:TestTranscriptExporter(6m)

## qs/tests/python/mxy/qs/takeout/gemini/model (7 files, 77.7K)
- TestChat.py | 15.2K 410L 12-27 | cli; cls:TestChat(8m)
- TestChatMerger.py | 5.4K 139L 12-26 | cli; cls:TestChatMerger(3m)
- TestPrompt.py | 4.3K 111L 12-26 | cli; cls:TestPrompt(3m)
- TestResponse.py | 7.7K 189L 12-26 | cli; cls:TestResponse(4m)
- TestThinkingTokenCalibrator.py | 9.8K 230L 12-26 | cli; cls:TestThinkingTokenCalibrator(7m)
- TestTurn.py | 24.8K 638L 12-27 | cli; cls:TestTurn(20m)
- TestTurnMergePolicy.py | 10.6K 273L 12-26 | cli; cls:TestTurnMergePolicy(8m)

## qs/tests/python/mxy/qs/takeout/gemini/quota (11 files, 150.5K)
- TestChatInspector.py | 17.2K 420L 12-26 | cli; cls:TestChatInspector(10m)
- TestCostCalibrator.py | 13.5K 338L 12-27 | cli; cls:TestCostCalibrator(12m)
- TestImpactParser.py | 6.4K 171L 12-26 | cli; cls:TestImpactParser(8m)
- TestQuotaFormatter.py | 11.1K 287L 12-26 | cli; cls:TestQuotaFormatter(7m)
- TestQuotaGraphRenderer.py | 15.3K 390L 12-26 | cli; cls:TestQuotaGraphRenderer(9m)
- TestQuotaReporter.py | 22.1K 566L 12-26 | cli; cls:TestQuotaReporter(10m)
- TestQuotaSeriesBuilder.py | 6.4K 165L 12-26 | cli; cls:TestQuotaSeriesBuilder(6m)
- TestSprintQuotaCalibrator.py | 16.7K 392L 12-26 | cli; cls:TestSprintQuotaCalibrator(9m)
- TestTurnExtractor.py | 12.8K 326L 12-26 | cli; cls:TestTurnExtractor(10m)
- TestWeeklyGlidepathCalculator.py | 11.2K 273L 12-26 | cli; cls:TestWeeklyGlidepathCalculator(10m)
- TestWorkImpactScorer.py | 17.8K 434L 12-26 | cli; cls:TestWorkImpactScorer(9m)

## qs/tests/python/mxy/qs/takeout/gemini/store (9 files, 145.2K)
- TestActivityParser.py | 9.7K 240L 12-26 | cli; cls:TestActivityParser(6m)
- TestChatMirrorStore.py | 19.6K 390L 12-27 | cli; cls:TestChatMirrorStore(13m)
- TestChatSyncAuditor.py | 33.0K 619L 12-26 | cli; cls:TestChatSyncAuditor(17m)
- TestDateShadowHealer.py | 16.3K 375L 12-26 | cli; cls:TestDateShadowHealer(13m)
- TestGeminiStream.py | 8.3K 209L 12-26 | cli; cls:TestGeminiStream(4m)
- TestIntermediaryStore.py | 9.3K 228L 12-26 | cli; cls:TestIntermediaryStore(6m)
- TestJsonTurnBuilder.py | 5.3K 142L 12-26 | cli; cls:TestJsonTurnBuilder(3m)
- TestMirrorHygieneRepairer.py | 34.1K 669L 12-26 | cli; cls:TestMirrorHygieneRepairer(16m)
- TestProvenanceStore.py | 9.6K 255L 12-26 | cli; cls:TestProvenanceStore(5m)

## qs/tests/python/mxy/qs/takeout/gmail (8 files, 71.8K)
- TestEmailClassifier.py | 10.5K 269L 12-27 | cli; cls:TestEmailClassifier(11m)
- TestGmailCli.py | 8.2K 228L 12-27 | cli; cls:TestGmailCli(6m)
- TestGmailStream.py | 10.1K 237L 12-27 | cli; cls:TestGmailStream(9m)
- TestMboxStreamer.py | 8.5K 209L 12-26 | cli; cls:TestMboxStreamer(12m)
- TestMimeExtractor.py | 9.1K 226L 12-27 | cli; cls:TestMimeExtractor(9m)
- TestQuoteStripper.py | 6.6K 161L 12-26 | cli; cls:TestQuoteStripper(9m)
- TestThreadStore.py | 7.9K 189L 12-27 | cli; cls:TestThreadStore(7m)
- TestTier1Store.py | 10.8K 264L 12-27 | cli; cls:TestTier1Store(9m)

## qs/tests/python/mxy/qs/takeout/myactivity (7 files, 59.8K)
- TestActivityNormalizer.py | 10.2K 199L 12-26 | cli; cls:TestActivityNormalizer(11m)
- TestMyActivityCli.py | 4.5K 111L 12-26 | cli; cls:TestMyActivityCli(4m)
- TestMyActivityStream.py | 6.6K 151L 12-26 | cli; cls:TestMyActivityStream(6m)
- TestProductSubdirScanner.py | 7.9K 156L 12-26 | cli; cls:TestProductSubdirScanner(10m)
- TestSidecarArchiver.py | 7.3K 169L 12-26 | cli; cls:TestSidecarArchiver(7m)
- TestTier1Store.py | 12.5K 241L 12-26 | cli; cls:TestTier1Store(11m)
- TestTimelineStore.py | 10.9K 232L 12-26 | cli; cls:TestTimelineStore(9m)

## qs/tests/python/mxy/qs/takeout/tier1 (6 files, 56.8K)
- TestAtomicUnitStore.py | 7.0K 181L 12-26 | cli; cls:TestAtomicUnitStore(7m)
- TestMutationDetector.py | 9.1K 229L 12-26 | cli; cls:TestMutationDetector(7m)
- TestSeekablePackShard.py | 10.6K 273L 12-26 | cli; cls:TestSeekablePackShard(8m)
- TestSnapshotManifestStore.py | 9.7K 226L 12-26 | cli; cls:TestSnapshotManifestStore(8m)
- TestTakeoutReconstructor.py | 10.3K 249L 12-26 | cli; cls:TestTakeoutReconstructor(7m)
- TestTier1Migrator.py | 10.1K 247L 12-26 | cli; cls:TestTier1Migrator(7m)

## qs/tests/python/mxy/qs/web (5 files, 48.4K)
- TestActionRunner.py | 6.8K 192L 12-27 | cli; cls:TestActionRunner(4m)
- TestDataService.py | 12.5K 327L 12-27 | cli; cls:TestDataService(7m)
- TestOverviewBuilder.py | 8.1K 199L 12-26 | cli; cls:TestOverviewBuilder(4m)
- TestWebCli.py | 5.4K 143L 12-26 | cli; cls:TestWebCli(5m)
- TestWebServer.py | 15.7K 414L 12-27 | cli; cls:TestWebServer(6m)

## qs/web (4 files, 49.5K)
- app.js | 18.7K 479L 12-07
- chat_inspector.js | 18.2K 415L 12-07 | fn:mountChatInspector,loadChatOverview,inspectChatInPortal
- index.html | 6.8K 163L 12-05
- styles.css | 5.8K 380L 12-07

---

## Project: tasks

Source: tasks/docs/INVENTORY.md

## tasks (5 files, 16.4K)
- .gitignore | 1.3K 73L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 3.6K 71L 12-26
- project.json | 446B 23L 12-26 | json:dict(schema_version,name,version,+5)
- README.md | 528B 21L 12-27

## tasks/bin (20 files, 222.5K)
- bump_version.py | 8.2K 238L 12-26 | cli; fn:build_parser,select_highest_semver,read_versions,+2
- bundle_project.py | 10.2K 306L 12-27 | cli; fn:build_parser,main
- chatx_bridge.py | 17.5K 484L 12-26 | cli; fn:raise_nofile_limit,run_self_check,build_parser,+1
- chatx_exec.py | 10.8K 273L 12-26 | cli; fn:build_parser,main
- chatx_git.py | 1.4K 46L 12-26 | cli; fn:build_parser,main
- chatx_prompt.py | 13.8K 329L 12-26 | cli; fn:build_parser,find_latest_quarantine_errors,main
- chatx_server.py | 2.2K 61L 12-26 | cli; fn:build_parser,main
- chatx_sprint.py | 35.3K 721L 12-26 | cli; fn:resolve_store,iter_all_ledgers,sync_active_scopes,+13
- chatx_tabs.py | 1.0K 38L 12-26 | cli; fn:build_parser,main
- launch_chrome.py | 5.4K 138L 12-26 | cli; fn:build_parser,main
- mxy_git.py | 10.2K 293L 12-27 | cli; fn:build_parser,main
- mxy_health.py | 6.9K 175L 12-26 | cli; fn:buildParser,main
- mxy_node_test_reporter.mjs | 22.7K 620L 12-26 | fn:middleElideLabel,splitNodeTestLabel,formatNodeTestLabel,+5
- mxy_release.py | 6.7K 202L 12-26 | cli; fn:build_parser,main
- mxy_services.py | 14.4K 400L 12-26 | cli; fn:buildParser,main
- net_doctor.py | 4.4K 109L 12-26 | cli; fn:build_parser,main
- run_tests.py | 13.2K 386L 12-26 | cli; fn:run_python_suite,run_js_suite,persist_test_run_artifacts,+3
- scan_workspace.py | 9.9K 288L 12-26 | cli; fn:build_parser,copy_to_clipboard,main
- setup_gcloud_probe_ro.py | 3.4K 95L 12-27 | cli; fn:build_parser,main
- sync_todos.py | 24.7K 592L 12-26 | cli; fn:build_parser,read_clipboard_capture,main

## tasks/data (7 files, 13.48M)
- .gitignore | 152B 11L 12-26
- file_attributions.json | 1.18M 28287L 12-29
- index_mtime_cache.json | 1.77M 227L 12-29
- operator_runbook.json | 274.8K 6479L 12-26 | json:dict(schema_version,updated_at,sprints)
- OPERATOR_RUNBOOK.md | 186.0K 3252L 12-26
- RECENT_FEATURES.md | 120.7K 2298L 12-24
- symbol_index.json | 9.96M large 12-29
- [cache/archive] handoffs/ | 4 files, 44.2K (collapsed)
- [cache/archive] logs/ | 9 files, 18.38M (collapsed)
- [cache/archive] sprints/ | 345 files, 10.18M (collapsed)
- [cache/archive] ui_snapshots/ | 3 files, 44.0K (collapsed)

## tasks/data/health (1 files, 3.9K)
- test_history.jsonl | 3.9K 2L 12-17

## tasks/data/network (1 files, 505B)
- metaclaw_network.pac | 505B bin 12-17

## tasks/docs (8 files, 440.5K)
- AGENTS.md | 2.4K 37L 12-26
- CHANGELOG.md | 38.4K 658L 12-24
- CLI.md | 25.6K 442L 12-27
- DECISIONS.md | 10.5K 167L 12-25
- DESIGN.md | 7.8K 129L 12-26
- IMPLEMENTATION.md | 1.8K 34L 12-26
- INTERFACE.md | 352.7K 2328L 12-29
- ROADMAP.md | 1.2K 23L 12-26

## tasks/lib/python/mxy/tasks (151 files, 3.07M)
- __init__.py | 2.9K 92L 12-26 | cls:_TodoPackageModule(0m)
- AddendumNumberer.py | 4.4K 106L 11-17 | ✓test; cls:AddendumNumberer(3m:get_counters,assign_ids,normalize_file_in_place)
- AppendDirectiveApplier.py | 20.8K 465L 12-26 | ✓test; cls:AppendDirectiveApplier(8m:supports_path,parse_append_tag_arg,validate_append_directive,normalize_for_dedup,compute_append_hash,is_already_in_tail,apply_append_entries,reconcile_parse_result)
- ArchiveRefreshQueue.py | 7.6K 194L 12-22 | ✓test; cls:ArchiveRefreshQueue(6m:setRefreshFn,resetState,hasPending,pendingCount,enqueue,flush)
- ArchiveTurnStatusLookup.py | 7.5K 178L 12-19 | ✓test; cls:ArchiveTurnStatusLookup(4m:extractChatId,pendingSavingTurns,lookupStatus,enrichResponse)
- AtomicFileStager.py | 31.1K 693L 12-26 | ✓test; cls:AtomicFileStager(8m:format_shard_name,for_ingest_context,prune_stale_partials,load_assembled_receipts,write_files,stage_or_assemble_parts,inspect_pending_parts,write_draft_json)
- AttachmentMime.py | 7.3K 206L 12-19 | ✓test; cls:AttachmentMime(7m:binaryMimeForPath,isBinaryPath,isTextPath,isUtf8TextSample,isUtf8TextFile,allowsLocalPathUpload,normalizeMimeType)
- BatchEntropyCalibrator.py | 32.0K 739L 12-26 | ✓test; cls:BatchEntropyCalibrator(12m:compute_validator_file_cap,pair_expected_file_paths,partition_auto_split_files,auto_split_batches,auto_split_split_current,pair_lib_and_test_units,estimate_entry_output_bytes,calibrate_batch,+4)
- BatchPromptSlicePlanner.py | 11.4K 272L 12-17 | ✓test; cls:BatchPromptSlicePlanner(4m:extract_prompt_tokens,select_monolith_slices,extract_readonly_paths,plan_batch_hydration)
- BatchTailCoalescer.py | 8.7K 225L 12-17 | ✓test; cls:BatchTailCoalescer(8m:isTrivialMetadataFile,isSubstantiveBatch,computeFileCap,estimateFileOutputBytes,estimateBatchOutputBytes,canCoalesceTail,mergeBatches,coalesceTailBatches)
- BridgeBatchPreflightInspector.py | 37.2K 630L 12-26 | ✓test; cls:BridgeBatchPreflightInspector(5m:infer_target_projects,inspect_file,format_contract_markdown,inspect_batch,execute_request)
- BridgeComposerQueueService.py | 36.3K 683L 12-26 | ✓test; cls:BridgeComposerQueueService(16m:utc_now_iso,queue_path,aliases_path,manage_aliases,format_banner_line,enqueue_item,record_open_tabs,list_tabs,+8)
- BridgeConcurrencyCoordinator.py | 27.1K 689L 12-26 | ✓test; cls:BridgeConcurrencyCoordinator(14m:reset_state,index_lock,expand_write_scopes,infer_quarantine_write_scopes,infer_ingest_write_scopes,acquire_locks,release_locks,set_operation,+6)
- BridgeDiagnosticsAndProbeRoutes.py | 30.5K 566L 12-26 | ✓test; cls:BridgeDiagnosticsAndProbeRoutes(10m:normalize_file_pad_id,read_last_test_status,run_tests_for_projects,execute_run_tests_request,execute_ack_test_run,execute_ui_snapshot_request,execute_report_issue_request,execute_probe_request,+2)
- BridgeEmailService.py | 21.8K 558L 12-26 | ✓test; cls:BridgeEmailService(7m:email_drafts_dir,check_ingest_noop,execute_email_accounts,execute_email_read,execute_email_draft,handle_get_route,handle_post_route)
- BridgeIngestAndQuarantineRoutes.py | 51.4K 741L 12-29 | ✓test; cls:BridgeIngestAndQuarantineRoutes(5m:evaluate_ingest_write_gates,execute_ingest,execute_apply_quarantine,execute_open_in_emacs,handle_post_route)
- BridgeInteractiveRepl.py | 12.7K 304L 12-26 | ✓test; cls:BridgeInteractiveRepl(4m:format_help_lines,handle_line,start,stop)
- BridgePackAndWorkspaceRoutes.py | 22.9K 514L 12-26 | ✓test; cls:BridgePackAndWorkspaceRoutes(8m:to_safe_upload_name,is_packable_text_file,disambiguate_upload_name,execute_pack_request,execute_read_files_request,execute_count_tokens_request,handle_get_route,handle_post_route)
- BridgePackSpecBuilder.py | 11.6K 243L 12-19 | ✓test; cls:BridgePackSpecBuilder(7m:toSafeUploadName,isPackableTextFile,disambiguateUploadName,validatePackInputs,buildSingleBinarySpec,buildIndividualSpecs,assemblePackSpecs)
- BridgePostApplyFinalizer.py | 22.2K 480L 12-26 | ✓test; cls:BridgePostApplyFinalizer(7m:auto_sync_common_vendors,auto_sync_prompt_catalogs,should_defer_workspace_interface,refresh_indexes_after_write,fast_forward_sprint_baselines,record_ingest_attributions_and_baselines,finalize_post_apply)
- BridgePromptsCatalogRoute.py | 5.5K 156L 12-17 | ✓test; cls:BridgePromptsCatalogRoute(3m:extractTemplateMeta,buildCatalogPayload,handleGetRoute)
- BridgeRawFileService.py | 21.4K 508L 12-19 | ✓test; cls:BridgeRawFileService(12m:mime_type_for_path,is_binary_media_path,extract_audio_duration_sec,compute_file_sha12,build_raw_file_url,build_binary_file_spec,collect_sensitive_fragments,resolve_raw_target,+4)
- BridgeReadFilesService.py | 24.5K 473L 12-23 | ✓test; cls:BridgeReadFilesService(9m:normalize_file_pad_id,parse_line_range_spec,split_read_spec,supports_read_slice,collect_read_specs,format_scoped_pack_filename,extract_probe_and_read_blocks,coalesce_discovery_probe_response,+1)
- BridgeRequestLogFormatter.py | 11.8K 334L 12-06 | ✓test; cls:BridgeRequestLogFormatter(12m:slot_for_seq,allocate_slot,reset_state,get_active_context,format_banner,install_stdout,begin_scope,end_scope,+4)
- BridgeRequestRouter.py | 4.1K 99L 12-13 | ✓test; cls:BridgeRequestRouter(4m:record_model_catalog,get_model_catalog_payload,handle_post_route,handle_get_route)
- BridgeRuntimeCoordinator.py | 20.2K 506L 12-26 | ✓test; cls:BridgeRuntimeCoordinator(15m:update_quota_status,get_quota_status,get_session_broker,get_lease_registry,get_tab_registry,get_probe_runner,resolve_session_and_scope,extract_traceback_slices,+7)
- BridgeSecurityGateInspector.py | 30.4K 714L 12-26 | ✓test; cls:BridgeSecurityGateInspector(15m:strip_mixed_generated_doc_blocks,guard_generated_doc_writes,format_high_risk_hint,is_protected_control_plane_path,is_exec_auth_token_path,extract_client_header,validate_client_header,evaluate_exec_queue_http_gate,+7)
- BridgeSessionAndLeaseRoutes.py | 8.0K 177L 12-26 | ✓test; cls:BridgeSessionAndLeaseRoutes(5m:get_session_broker,get_lease_registry,execute_session_sync_request,execute_release_leases_request,handle_post_route)
- BridgeSprintAndSessionRoutes.py | 34.9K 681L 12-26 | ✓test; cls:BridgeSprintAndSessionRoutes(11m:register_corpus_hook,clear_corpus_hooks,execute_corpus_hook,peek_pending_sprint_launch,execute_claim_sprint_launch,execute_complete_sprint,execute_sprint_ledger_request,execute_reconcile_sprint,+3)
- BridgeStatusSnapshotBuilder.py | 20.9K 507L 12-29 | ✓test; cls:BridgeStatusSnapshotBuilder(13m:normalizeAccountSlot,coerceOptionalPct,coerceOptionalEpochMs,updateQuotaStatus,getQuotaStatus,collectDaemonTelemetry,collectSprintSteerStatus,buildUncached,+5)
- BridgeTabRegistry.py | 31.6K 750L 12-24 | ✓test; cls:BridgeTabRegistry(10m:classify_request,extract_heartbeat_from_query,begin_timing,record_request,update_heartbeat,sync_open_tabs,build_tabs_payload,build_status_telemetry,+2)
- BridgeTabsReporter.py | 15.8K 410L 12-26 | ✓test; cls:BridgeTabsReporter(6m:buildUrl,fetchTabs,sortTabs,formatTable,buildParser,runCli)
- BridgeTestStatusStore.py | 13.7K 293L 12-26 | ✓test; cls:BridgeTestStatusStore(6m:ensureTestSeqStamps,extractTracebackSlices,findMatchingTestShard,resolveIsolatedTestPaths,readLastTestStatus,executeAckTestRun)
- BridgeVendorAndIndexSyncer.py | 16.5K 408L 12-27 | ✓test; cls:BridgeVendorAndIndexSyncer(6m:resolveVendorEngineCls,collectProjectsToSync,autoSyncCommonVendors,autoSyncPromptCatalogs,shouldDeferWorkspaceInterface,refreshIndexesAfterWrite)
- BridgeWorkspaceCatalog.py | 29.8K 727L 12-27 | ✓test; cls:BridgeWorkspaceCatalog(11m:compute_sha12_text,cached_file_sha12,parse_bundle_manifest_entries,load_canonical_prompts,load_prompt_registry_response,ensure_fresh_project_bundles,stitch_workspace_interface,stitch_workspace_inventory,+3)
- CapabilityDiscoveryService.py | 7.0K 174L 12-26 | ✓test; cls:CapabilityDiscoveryService(4m:probe_sibling,is_sibling_available,discover,execute_request)
- CaptureDirectiveValidator.py | 40.0K 748L 12-26 | ✓test; cls:CaptureDirectiveValidator(16m:validate_attach_directive,validate_append_directive,validate_mem_directive,validate_fence_categories,normalize_manual_action,validate_manual_actions,derive_test_mirror_path,is_valid_sprint_id,+8)
- CaptureFenceCategoryValidator.py | 13.3K 326L 12-23 | ✓test; cls:CaptureFenceCategoryValidator(7m:classifyChannel,collectCategories,scanRawFenceChannels,validateCategories,validateParseResult,validateRawFence,reconcileParseResult)
- CaptureFilenameGate.py | 5.5K 135L 12-18 | ✓test; cls:CaptureFilenameGate(6m:hasConjunctionStem,formatViolationMessage,validateNewFilePath,collectViolations,validateParseResult,reconcileParseResult)
- CaptureLaunchAndDownloadHelper.py | 16.0K 363L 12-26 | ✓test; cls:CaptureLaunchAndDownloadHelper(8m:format_short_pack_name,is_data_only_artifact_path,is_data_only_launch_payload,is_batchless_sprint_object,parse_sprint_launch_text,write_pending_sprint_launch,is_candidate_download,find_newest_download)
- CaptureParser.py | 56.2K 1203L 12-26 | ✓test; cls:CaptureParser(20m:extract_error_line,parse_file_tag_arg,parse_patch_tag_arg,match_tag_line,split_read_spec,validate_patch_payload,validate_append_directive,validate_read_directive,+12)
- ChatAliasStore.py | 11.8K 314L 12-26 | ✓test; cls:ChatAliasStore(7m:utcNowIso,aliasesPath,loadAliases,saveAliases,manageAliases,resolveTargetAlias,matchSwitchSelector)
- ChatPresetCatalog.py | 35.9K 744L 12-26 | ✓test; cls:ChatPresetCatalog(9m:load_config,cap_recon_seed_files,resolve_preset_files,compose_preset_prompt,get_preset,list_presets,seed_preset,handle_get_presets,+1)
- ClassConstantAndImportIndexer.py | 25.9K 607L 12-17 | ✓test; cls:ClassConstantAndImportIndexer(12m:scan_python_import_header,collect_import_bound_names,validate_split_imports_replace,canonicalize_split_imports_replace,index_python_class_attributes,index_python_top_class_assign,scan_js_expr_end,hunk_join_sep,+4)
- CliReferenceGenerator.py | 32.4K 745L 12-26 | ✓test; cls:CliReferenceGenerator(10m:discoverFormalProjects,sanitizeText,introspectPythonCli,introspectJsCli,parseMakefileTargets,renderProjectCli,generateProjectCli,renderWrapperSummary,+2)
- CliTestPlanner.py | 7.8K 197L 12-26 | ✓test; cls:CliTestPlanner(6m:parseAffectedPaths,validateSlowestLimit,discoverFormalProjects,inferAffectedProjects,planAffectedSpecs,formatSlowestReport)
- CodeValidator.py | 32.3K 744L 12-26 | ✓test; cls:CodeValidator(16m:clear_js_syntax_cache,clean_zero_width,unescape_brackets,normalize_pipe_escapes,unwrap_stream_links,unwrap_inline_code_stream_links,count_leading_backticks,strip_outer_fence,+8)
- CollaboratorAstCardBuilder.py | 18.6K 440L 12-26 | ✓test; cls:CollaboratorAstCardBuilder(7m:clear_cache,summarize_file_card,discover_unhydrated_collaborators,collect_cards,detect_import_cycles,format_markdown,inspect_collaborators)
- ComposerSprintSeedNormalizer.py | 21.3K 541L 12-15 | ✓test; cls:ComposerSprintSeedNormalizer(5m:extract_standalone_sprint_json,resolve_file_specs,normalize_enqueue_fields,build_runtime_plan_and_seed_state,normalize_enqueue_request)
- ContinuousTestScheduler.py | 11.5K 319L 12-26 | ✓test; cls:ContinuousTestScheduler(5m:discoverProjects,runProjectTests,runCanaries,runOnce,runLoop)
- CorpusPostBatchHookDispatcher.py | 26.4K 593L 12-26 | ✓test; cls:CorpusPostBatchHookDispatcher(9m:register_hook,clear_hooks,is_builtin_hook,load_audiox_module,verify_summary_zero_jsonl,run_transcribe_chunk,run_corpus_layer_a,run_corpus_layer_b,+1)
- DaemonCodeWatchdog.py | 23.3K 577L 12-18 | ✓test; cls:DaemonCodeWatchdog(16m:buildSelfCheckArgv,runSelfCheck,snapshot,latestMtimeNs,diffSnapshot,noteIngestActivity,beginInFlight,endInFlight,+8)
- DaemonLogRotator.py | 8.8K 229L 12-26 | ✓test; cls:DaemonLogRotator(10m:logPath,backupPaths,rotateIfNeeded,appendText,readTail,defaultLogsDir,isLaunchdEnv,resolveDynamicWatchRoots,+2)
- EmacsClientLauncher.py | 11.7K 290L 12-26 | ✓test; cls:EmacsClientLauncher(4m:build_command,resolve_target_path,open_target,execute_request)
- EmacsPromptExtractor.py | 31.4K 746L 12-26 | ✓test; cls:EmacsPromptExtractor(11m:resolve_home_row_model,parse_home_row_header,parse_span_header_attrs,extract_spans,extract_span_at_line,parse_exec_payload,extract_exec_envelopes,wrap_prose_76,+3)
- EmailDirectiveParser.py | 17.5K 485L 12-23 | ✓test; cls:EmailDirectiveParser(4m:scanRawBlocks,parseReadJson,parseDraftJson,reconcileParseResult)
- ExecQueueStore.py | 18.5K 459L 12-26 | ✓test; cls:ExecQueueStore(14m:auth_token_path,ensure_auth_token,verify_auth_token,utc_now_iso,queue_path,normalize_selector,enqueue_block,enqueue_many,+6)
- ExecRunner.py | 25.7K 655L 12-26 | ✓test; cls:ExecRunner(8m:logs_dir,build_exec_env,refresh_workspace_state,format_exec_reply,run_item,run_ad_hoc,kill_running,execute_http_action)
- FileAttributionLedger.py | 17.9K 449L 12-26 | ✓test; cls:FileAttributionLedger(14m:compute_sha256,compute_file_sha256,is_generated_doc_path,filter_generated_doc_blocks,load,get_attribution,list_sprint_paths,record_writes,+6)
- FormDirectiveParser.py | 9.9K 246L 12-22 | ✓test; cls:FormDirectiveParser(5m:isSensitiveFieldKey,scanRawFormBlocks,validateFieldEntry,parseFormJson,reconcileParseResult)
- GcalSyncer.py | 5.6K 140L 12-26 | ✓test; cls:GcalSyncer(1m:sync_tasks)
- GcloudProbeConfigurator.py | 12.3K 347L 12-27 | ✓test; cls:GcloudProbeConfigurator(8m:probe_ro_dir,key_file_path,meta_file_path,resolve_gcloud_binary,format_sa_email,build_provisioning_plan,provision,verify_probe_smoke)
- GeminiChatArchiveService.py | 36.8K 749L 12-26 | ✓test; cls:GeminiChatArchiveService(14m:get_chat_lock,is_chat_shorthand,parse_chat_shorthand,discover_accounts,flush_pending_turns,enqueue_archive_turn,handle_archive_chat,handle_archive_turn,+6)
- GitignoreHygieneVerifier.py | 26.0K 696L 12-27 | ✓test; cli; cls:GitignoreHygieneVerifier(4m:collect_unmasked_probes,check_ignored_paths,verify_workspace,format_report); fn:build_parser,main
- GitThreeWayMerger.py | 20.1K 413L 12-26 | ✓test; cls:GitThreeWayMerger(10m:compute_sha256,has_cached_sha,cache_base_text,cache_files,lookup_base_text,merge_texts,consume_staged_merge,merge_file_write,+2)
- HodoBridgeHandler.py | 38.9K 632L 12-26 | ✓test; cls:HodoBridgeHandler(35m:execute_count_tokens_request,execute_batch_preflight_request,compute_sha12_text,parse_bundle_manifest_entries,inspect_high_risk_operations,load_canonical_prompts,load_prompt_registry_response,ensure_fresh_project_bundles,+27)
- IncrementalIndexCache.py | 24.3K 555L 12-27 | ✓test; cls:IncrementalIndexCache(10m:load,save,computeProjectSignature,computeRootSignature,isProjectFresh,syncProject,stitchWorkspaceInterface,stitchWorkspaceCli,+2)
- IncrementalTestImpactResolver.py | 20.5K 426L 12-26 | ✓test; cls:IncrementalTestImpactResolver(5m:is_foundation_file,resolve_mirror_test,resolve,stage_env_filter,get_project_tests)
- IngestReceiptAuditor.py | 24.9K 640L 12-29 | ✓test; cls:IngestReceiptAuditor(10m:parseMergeOptions,snapshotPreState,buildPendingStatus,evaluatePendingGuard,buildReceipts,emitStartLog,emitCommitLogs,emitQuarantineLog,+2)
- IngestRepairMerger.py | 37.4K 744L 12-17 | ✓test; cls:IngestRepairMerger(11m:snapshotMissingTargets,isIntraBatchCreated,trySynthesizePatch,commuteBatchBaseHashes,prepareIngest,prepareOverlay,syncDoneClaims,finalizeCommit,+3)
- InterfaceGenerator.py | 38.6K 749L 12-26 | ✓test; cls:InterfaceGenerator(13m:discover_formal_projects,generate_project_interface,render_workspace_interface,generate_workspace_interface,generateProjectCli,generate_project_cli,generateWorkspaceCli,generate_workspace_cli,+5)
- InterfaceParseCache.py | 10.6K 252L 12-26 | ✓test; cls:InterfaceParseCache(10m:clear,get_file_summary,put_file_summary,get_py_ast,get_js_spans,render_js_regex_fallback,format_js_contract_lines,compute_project_fingerprint,+2)
- IssueBundleRecorder.py | 13.8K 342L 12-26 | ✓test; cls:IssueBundleRecorder(6m:utc_now,sanitize_slug,redact_sensitive_text,latest_ui_snapshot_path,save_ui_snapshot,record_issue_bundle)
- JsCallSpanIndexer.py | 29.7K 654L 12-26 | ✓test; cls:JsCallSpanIndexer(13m:canonicalize_call_spec,is_valid_call_spec,canonicalize_section_spec,is_valid_section_spec,is_valid_symbol_extension,canonicalize_symbol_spec,match_hunk_header,index_call_spans,+5)
- JsonPatchApplier.py | 16.3K 437L 12-26 | ✓test; cls:_PathStep(0m),JsonPatchOp(0m),+1
- KvPadBuilder.py | 5.2K 135L 11-30 | ✓test; cls:KvPadBuilder(6m:sanitize_identifier,normalize_file_id,generate_hex_secret,build_file_eof_pad,append_eof_pad_to_text,parse_file_eof_pads)
- LaunchdServiceManager.py | 28.1K 703L 12-26 | ✓test; cls:LaunchdServiceManager(10m:resolvePythonExe,serviceSpecs,buildPlist,install,uninstall,start,stop,restart,+2)
- LeaseRegistry.py | 14.5K 356L 12-26 | ✓test; cls:LeaseRegistry(8m:normalize_session_id,reap_expired,acquire_or_renew,release_files,set_session_status,release_session,check_write_collisions,get_status_summary)
- LedgerApplier.py | 34.6K 730L 12-26 | ✓test; cls:LedgerApplier(9m:resolve_patches,forward_rfq_contact_updates,load_state,save_state,sha256_raw,apply_blocks,infer_rfq_project_for_target,build_rfq_draft_argv,+1)
- LocalIpv4Forwarder.py | 11.7K 287L 12-26 | ✓test; cls:_Ipv4TcpServer(0m),LocalIpv4Forwarder(9m:loadConfig,resolveIpv4,openIpv4Upstream,isListening,parseConnectTarget,handleClient,createServer,resolveChromeBinary,+1)
- MarkdownSectionPatchApplier.py | 33.3K 724L 12-26 | ✓test; cls:MarkdownSectionPatchApplier(10m:supports_path,normalize_heading_title,canonicalize_section_spec,is_valid_section_spec,parse_hunks,index_sections,resolve_section_target,extract_section_slice,+2)
- MemDirectiveApplier.py | 29.7K 731L 12-26 | ✓test; cls:MemDirectiveApplier(8m:normalize_clean_text,validate_record,validate_mem_directive,reconcile_parse_result,render_memory_markdown,render_stories_markdown,upsert_and_compile,apply_mem_channel)
- ModelCatalogDriftVerifier.py | 11.5K 286L 12-26 | ✓test; cls:ModelCatalogDriftVerifier(5m:normalize_slot_key,load_discovered_cache,record_slot_snapshot,verify_snapshot,verify_all_cached_slots)
- ModelTierResolver.py | 17.7K 423L 12-24 | ✓test; cls:ModelTierResolver(11m:loadConfig,slugifyModel,supportsThinkingLevels,formatEffortHeader,isApiProfile,normalizeTier,tierForGear,resolveRoutineTier,+3)
- NetworkEgressDoctor.py | 15.2K 376L 12-17 | ✓test; cls:NetworkEgressDoctor(7m:loadConfig,checkEgressParity,checkIpv6LinkLocal,checkLoopback,checkTailscaleNodes,runDiagnostics,formatReport)
- OoGranularityVerifier.py | 42.2K 728L 12-27 | ✓test; cli; cls:OoGranularityVerifier(7m:is_synced_common_copy,inspect_python_file,inspect_js_file,verify_file,inspect_candidate_deltas,verify_projects,format_report); fn:build_parser,main
- OoHeadroomTrailerFormatter.py | 11.5K 271L 12-26 | ✓test; cls:OoHeadroomTrailerFormatter(6m:supportsCodePath,resolvePathsFromTarget,inspectMetrics,formatReadTrailer,augmentReadEntry,formatInterfaceMonolithSuffix)
- OperatorRunbookStore.py | 20.7K 512L 12-26 | ✓test; cls:OperatorRunbookStore(8m:load,upsert_sprint_actions,mark_done,mark_all_done,list_sprints,render_last_sprint_markdown,render_runbook_markdown,execute_cli_actions)
- OrwStyleVerifier.py | 29.2K 749L 12-28 | ✓test; cli; cls:OrwStyleVerifier(11m:is_class_identifier,is_pascal_case,is_camel_case,has_title_case_acronyms,load_opted_in_projects,is_option_1b_enabled,inspect_python_source,verify_file,+3); fn:build_parser,main
- OsPlatformAdapter.py | 23.9K 611L 12-06 | ✓test; cls:OsPlatformAdapter(15m:normalize_os_family,supports_pipe_select,augment_sanitized_env,build_shell_argv,validate_python_ast_readonly,extract_python_inline_code,build_bwrap_argv,resolve_sandbox_backend,+7)
- PackCodec.py | 19.9K 486L 12-26 | ✓test; cls:PackCodec(8m:validateSafeRelPath,resolveSafeDestPath,buildPackHeader,parseManifest,unwrapBundle,packFiles,verifyPack,unpackPack)
- PackHeadroomGuard.py | 22.0K 560L 12-26 | ✓test; cls:PackHeadroomGuard(12m:supports_headroom_header,count_text_lines,format_headroom_tag,format_path_headroom_tag,extract_method_line_counts,format_danger_zone_banner,append_danger_zone_section,stamp_pack_headers,+4)
- PatchFormatRegistry.py | 11.1K 235L 12-26 | ✓test; cls:PatchFormatRegistry(11m:register_format,supported_extensions,get_format_for_path,supports_path,supports_slice,is_valid_slice_spec,validate_patch,apply_patch,+3)
- PreflightContractFormatter.py | 14.4K 263L 12-26 | ✓test; cls:PreflightContractFormatter(6m:formatFileRow,buildStreamDropAdvisory,loadTemplate,collectGlobalVerifiers,buildBatchAdvisories,formatContract)
- PreflightReleaseAndSymbolGuard.py | 17.8K 442L 12-26 | ✓test; cls:PreflightReleaseAndSymbolGuard(6m:clear_cache,find_lockstep_trigger_files,inspect_lockstep_semver,inspect_symbol_retention,format_markdown,inspect_batch_guards)
- ProbeBlockLexer.py | 17.1K 435L 12-06 | ✓test; cls:ProbeBlockLexer(5m:has_unescaped_trailing_backslash,collapse_command_continuations,extract_envelope_lines,lex_block,join_probe_block_lines)
- ProbeRunner.py | 55.5K 1397L 12-26 | ✓test; cls:ProbeRunner(16m:gcloud_probe_ro_dir,has_gcloud_probe_credentials,load_allowlist,collapse_command_continuations,extract_probe_envelope_lines,join_probe_block_lines,resolve_allowlisted_binary_dirs,has_unquoted_shell_syntax,+8)
- ProbeSeatbeltExecutor.py | 31.0K 737L 12-26 | ✓test; cls:ProbeSeatbeltExecutor(12m:collect_allowlisted_binary_names,resolve_allowlisted_binary_dirs,can_apply_seatbelt,is_inherited_seatbelt_jail,supports_seatbelt_net_clause,supports_seatbelt_signal_clause,build_seatbelt_profile,build_sanitized_env,+4)
- ProcessWatchSupervisor.py | 14.4K 388L 12-26 | ✓test; cls:ProcessWatchSupervisor(10m:forAudioxBridge,isChildIdle,terminateChild,triggerReload,stop,reloadCount,statePath,persistChildState,+2)
- ProjectBundler.py | 18.7K 523L 12-26 | ✓test; cls:ProjectBundler(6m:collect_project_data_files,redact_bundle_secrets,collect_project_files,bundle_project,bundle_project_data,bundle_project_pair)
- ProjectLocalCapResolver.py | 26.4K 621L 12-26 | ✓test; cls:ProjectLocalCapResolver(13m:clearCache,resolveProjectCaps,resolveFileBounds,inspectSubpackageCounts,formatHeadroomTag,findShadowingImports,extractCallerPreviews,formatCallerAdvisory,+5)
- ProjectSemverBumper.py | 20.0K 476L 12-26 | ✓test; cls:ProjectSemverBumper(11m:incrementSemver,resolveProjectTargets,selectHighestSemver,readProjectVersions,checkProjectParity,checkWorkspaceParity,bumpProject,isSubstantivePath,+3)
- ProjectSubpackageCapScanner.py | 14.0K 329L 12-26 | ✓test; cls:ProjectSubpackageCapScanner(3m:clearCache,resolveProjectCaps,inspectSubpackageCounts)
- ProjectTestShardRunner.py | 28.3K 590L 12-26 | ✓test; cli; cls:ProjectTestShardRunner(12m:compute_worker_budget,configure_suite_env,discover_python_test_files,expand_python_test_targets,partition_python_shards,build_pythonpath_env,multiplex_commands,stream_and_capture,+4)
- QuarantineBatchLedger.py | 19.7K 493L 12-29 | ✓test; cls:QuarantineBatchLedger(12m:utcNowIso,computeCaptureHash,extractChatId,normalizeTurnIndex,mintBatchId,buildManifestMeta,recordBatchHistory,supersedeActiveManifest,+4)
- QuarantineManager.py | 48.4K 1091L 12-29 | ✓test; cls:QuarantineManager(6m:paths,is_editor_temp_file,save_quarantine,overlay_quarantine_files,inspect_and_validate_quarantine,apply_quarantine)
- QuarantineShardInspector.py | 33.8K 744L 12-29 | ✓test; cls:QuarantineShardInspector(6m:resolve_jump_path,render_errors_report,write_manifest_file,should_reparse_raw_capture,sync_unpacked_from_raw_capture,inspect_and_validate)
- ReadCollaboratorTrailer.py | 15.8K 394L 12-26 | ✓test; cls:ReadCollaboratorTrailer(8m:clear_cache,count_file_lines,derive_test_mirror_rel,extract_local_imports,extract_top_level_py_imports,resolve_auto_test_includes,render_trailer,augment_read_results)
- ReadShorthandResolver.py | 14.7K 366L 12-26 | ✓test; cls:ReadShorthandResolver(7m:is_shorthand,parse_shorthand,resolve_alias,resolve_transcript,resolve_sprint,expand_shorthand,expand_raw_text)
- ReadSliceExtractor.py | 18.5K 332L 12-18 | ✓test; cls:ReadSliceExtractor(10m:parseLineRangeSpec,splitReadSpec,supportsReadSlice,fenceForContent,buildMissingFileEntry,buildFullFileEntry,extractSymbolEntry,extractRegistrySliceEntry,+2)
- ReloadTestGate.py | 6.9K 191L 12-26 | ✓test; cls:ReloadTestGate(4m:discoverRunFiles,stateSignature,evaluate,check)
- RfqCaptureNormalizer.py | 10.8K 261L 11-25 | ✓test; cls:RfqCaptureNormalizer(5m:is_valid_project_slug,strip_tag_decorations,match_rfq_or_json_tag,scan_top_level_envelopes,reconcile_parse_result)
- RuntimeVersionInspector.py | 5.2K 125L 12-26 | ✓test; cls:RuntimeVersionInspector(5m:extract_bridge_version_from_source,read_disk_bridge_version,read_disk_project_version,read_disk_gemx_version,inspect_versions)
- SeatbeltTestRunner.py | 30.4K 537L 12-26 | ✓test; cls:SeatbeltTestRunner(5m:resolve_target_projects,build_test_env,build_static_check_specs,persist_test_artifacts,run_suite)
- ServerLogParser.py | 10.7K 297L 12-18 | ✓test; cls:ServerLogParser(6m:parseBlocks,searchBlocks,clampLine,condenseBlock,formatMatches,searchFile)
- ServiceDiagnosticReporter.py | 19.5K 491L 12-26 | ✓test; cls:ServiceDiagnosticReporter(10m:defaultStatePath,readChildState,parsePsLstartNs,probePidStartNs,evaluateCodeFreshness,probeBridgeStatus,runReadOnlyChecks,extractRecentLogErrors,+2)
- ServiceSupervisor.py | 24.3K 564L 12-26 | ✓test; cls:ServiceSupervisor(11m:osFamily,resolvePythonExe,serviceSpecs,renderUnit,install,uninstall,start,stop,+3)
- ServiceUnitRenderer.py | 13.0K 325L 12-26 | ✓test; cls:ServiceUnitRenderer(9m:normalizePlatform,defaultUnitsDir,resolvePythonExe,buildServiceCatalog,resolveServiceSpecs,renderLaunchdPlist,renderLaunchdXml,renderSystemdUnit,+1)
- SessionClaimLedger.py | 11.2K 263L 12-13 | ✓test; cls:SessionClaimLedger(7m:matchesScope,hasClaims,clearClaims,syncClaims,commuteDoneScope,checkLineConflicts,checkPatchConflicts)
- SingleTestTargetResolver.py | 14.6K 380L 12-26 | ✓test; cls:SingleTestTargetResolver(6m:discoverProjects,validateKeywordRegex,filterTestCaseNames,buildSiblingPythonpaths,buildPythonpathEnv,resolveTargets)
- SprintArchetypeValidator.py | 18.5K 434L 12-15 | ✓test; cls:SprintArchetypeValidator(13m:normalize_kind,normalize_post_batch_hook,normalize_gear,normalize_tier,normalize_model,enrich_model_routing,normalize_autonomy_mode,normalize_max_discovery_turns,+5)
- SprintAuditSeedBuilder.py | 11.4K 260L 12-26 | ✓test; cls:SprintAuditSeedBuilder(6m:build_audit_preset_def,version_tier_template,default_fallback_config,ensure_workflow_list,peek_delta_bundle,stage_delta_bundle)
- SprintFeatureDigestCompiler.py | 24.1K 651L 12-26 | ✓test; cls:SprintFeatureDigestCompiler(7m:sanitizeText,parseChangelog,compileDigest,renderMarkdown,writeDigest,registerSubcommand,runCliCommand)
- SprintGitSealer.py | 31.1K 708L 12-27 | ✓test; cls:SprintGitSealer(5m:collectSprintPaths,sealSprint,getStatus,listSeals,pushSprint)
- SprintLedgerSuperseder.py | 15.0K 370L 12-06 | ✓test; cls:SprintLedgerSuperseder(4m:sync_index_statuses,resolve_parent_sprint_ids,supersede_for_registration,supersede_sprint)
- SprintQueueScheduler.py | 35.8K 748L 12-26 | ✓test; cls:SprintQueueScheduler(13m:calibrationPath,loadCalibration,queuePath,expandLockScopes,estimatePayloadCost,enqueue,remove,clear,+5)
- SprintStateLedger.py | 45.8K 878L 12-26 | ✓test; cls:SprintStateLedger(19m:utc_now_iso,sanitize_sprint_id,normalize_session_id,ledger_path,compute_file_sha256,load_active_index,save_active_index,load_ledger,+11)
- SprintSteerQueue.py | 19.9K 468L 12-26 | ✓test; cls:SprintSteerQueue(12m:steerPath,dynamicPath,loadEntries,enqueue,drainDynamicFile,reconcileLedger,stageForBatch,clear,+4)
- SprintUpdateMerger.py | 11.2K 246L 12-09 | ✓test; cls:SprintUpdateMerger(5m:dedupe_ledger_batches,compute_split_sizing_meta,apply_split_current,apply_queue_op,apply_to_ledger)
- StaticCheckSpecBuilder.py | 15.8K 270L 12-26 | ✓test; cls:StaticCheckSpecBuilder(7m:supportsPresetsOnlyFlag,buildSpecs,foldOutcome,normalizeOriginProvenance,matchSprintScopePriority,resolveSprintTargetProjects,buildTestRunMeta)
- StatusSnapshotCache.py | 7.3K 209L 12-17 | ✓test; cls:StatusSnapshotCache(10m:beginActivity,endActivity,hasActiveWork,activeSummary,getCached,store,invalidate,getOrRefresh,+2)
- StreamTestResult.py | 12.6K 322L 12-26 | ✓test; cls:StreamTestResult(14m:startTestRun,stopTestRun,flush,startTest,addSuccess,addSkip,addExpectedFailure,addUnexpectedSuccess,+6)
- SymbolPatchApplier.py | 52.8K 1077L 12-26 | ✓test; cls:SymbolSpan(0m),PatchHunk(0m),+2
- TailscaleCoexistenceManager.py | 6.8K 182L 12-26 | ✓test; cls:TailscaleCoexistenceManager(5m:loadConfig,pacOutputPath,renderPacScript,writePacFile,renderSshTrampConfig)
- TaskItem.py | 926B 30L 11-13 | ✓test; cls:TaskItem(0m)
- TestClassScheduler.py | 19.4K 507L 12-26 | ✓test; cls:TestClassScheduler(11m:isConciseMode,computeWorkerBudget,discoverPythonClasses,cacheKeyForTarget,loadTimings,saveTimings,scheduleLptShards,scheduleJsShards,+3)
- TestHealthLedger.py | 17.2K 419L 12-26 | ✓test; cls:TestHealthLedger(9m:historyPath,resolveGitSha,statusTone,recordRun,loadRecords,computeOnset,buildSparklineSeries,buildRepairPrompt,+1)
- TestLineFormatter.py | 23.7K 618L 12-26 | ✓test; cls:TestLineFormatter(16m:is_verbose_enabled,middle_elide,normalize_class_name,normalize_method_name,split_test_id,format_test_id,format_test_row,format_captured_output,+8)
- TestMethodAnchorVerifier.py | 20.6K 528L 12-26 | ✓test; cls:TestMethodAnchorVerifier(9m:is_test_file_path,is_single_sut_enabled,resolve_sut_mirror_path,extract_sut_method_names,has_meaningful_assertion,inspect_python_source,inspect_js_source,inspect_candidate_deltas,+1)
- TestOutputStreamMux.py | 14.5K 351L 12-26 | ✓test; cls:TestOutputStreamMux(5m:emitChunk,renderSortedGroup,emitLine,drainSelector,multiplexSpecs)
- TodoDagScheduler.py | 12.7K 303L 12-26 | ✓test; cls:TodoDagScheduler(6m:is_valid_id_token,parse_task_bullet,extract_explicit_task_id,get_existing_task_ids,parse_todos_file,compute_schedule)
- TodoDashboardRenderer.py | 28.5K 631L 12-26 | ✓test; cls:TodoDashboardRenderer(5m:task_palette,build_svg_dag,build_svg_gantt,render_html_dashboard,write_html_dashboard)
- TodoIcsWriter.py | 3.2K 84L 12-27 | ✓test; cls:TodoIcsWriter(3m:ics_escape,render_ics_calendar,write_ics_calendar)
- TracebackSliceExtractor.py | 18.2K 437L 12-26 | ✓test; cls:TracebackSliceExtractor(5m:compute_log_memo_key,clear_memo_cache,parse_workspace_frames,extract_from_text,format_slices_markdown)
- VcsConfigStore.py | 13.7K 336L 12-18 | ✓test; cls:VcsConfigStore(8m:loadConfig,resolveProvider,isAutoSealEnabled,isAutoFfMainEnabled,formatBranchName,scanContentOpsec,verifyStagedPaths,buildCommitMessage)
- WorkspaceCliIndex.py | 16.1K 409L 12-26 | ✓test; cls:WorkspaceCliIndex(7m:fromText,fromRoot,cleanCommand,preferredInvocation,projectTargets,scriptEntry,matchCommands)
- WorkspaceDocStitcher.py | 14.1K 368L 12-27 | ✓test; cls:WorkspaceDocStitcher(10m:discoverFormalProjects,sanitizeMarkdown,formatCompactBytes,writeIfChanged,readProjectDoc,renderWorkspaceInterface,stitchWorkspaceInterface,renderWorkspaceInventory,+2)
- WorkspaceInterfaceCompactor.py | 28.0K 615L 12-26 | ✓test; cls:WorkspaceInterfaceCompactor(10m:sanitize_text,build_legend_lines,tighten_signature_defaults,extract_cli_version_and_summary,format_relative_lib_header_path,render_synced_copies_block,summarize_py_compact,summarize_js_compact,+2)
- WorkspacePaths.py | 32.6K 723L 12-26 | ✓test; cls:WorkspacePaths(54m:sanitize_scope_id,resolve_test_scope_id,with_scope,discover_formal_projects,ensure_dirs,workspace_inventory_path,probe_allowlist_path,prompts_dir,+46)
- WorkspaceSessionBroker.py | 35.6K 733L 12-26 | ✓test; cls:WorkspaceSessionBroker(16m:normalize_session_id,compute_sha256_text,expand_write_targets,refresh_file_symbols,sync_session,record_reads,cache_served_files,record_batch_checkpoint,+8)
- WorkspaceTreeScanner.py | 24.5K 612L 12-27 | ✓test; cls:WorkspaceTreeScanner(17m:format_compact_bytes,format_compact_mtime,is_always_skipped_dir_name,should_skip_file,should_auto_collapse_data_subdir,detect_superseded_hints,check_wmc_test_parity,summarize_python_ast,+9)

## tasks/lib/python/mxy/tasks/web (4 files, 38.2K)
- __init__.py | 428B 15L 12-26
- HealthDashboardRenderer.py | 10.7K 273L 12-17 | ✓test; cls:HealthDashboardRenderer(5m:renderKpiBar,renderProjectGrid,renderCanaryMatrix,renderHtml,buildHtmlResponse)
- HealthMatrixAssets.py | 12.0K 259L 12-17 | ✓test; cls:HealthMatrixAssets(8m:escape,openTag,closeTag,wrapTag,renderSparklineSvg,renderCss,renderJs,renderDocument)
- HealthPortalServer.py | 15.0K 372L 12-26 | ✓test; cls:HealthPortalServer(7m:resolvePort,discoverCanaryDomains,buildSummary,listActions,executeAction,dispatchRequest,createHttpServer)

## tasks/tests/python/mxy/tasks (156 files, 2.25M)
- __init__.py | 1.0K 29L 12-26
- TestAddendumNumberer.py | 1.6K 46L 12-26 | cli; cls:TestAddendumNumberer(2m)
- TestAppendDirectiveApplier.py | 7.1K 167L 12-26 | cli; cls:TestAppendDirectiveApplier(8m)
- TestArchiveRefreshQueue.py | 6.5K 160L 12-26 | cli; cls:TestArchiveRefreshQueue(7m)
- TestArchiveTurnStatusLookup.py | 7.0K 181L 12-26 | cli; cls:_FakeMirrorStore(2m),_FakeQsPaths(0m),+2
- TestAtomicFileStager.py | 14.8K 309L 12-26 | cli; cls:TestAtomicFileStager(6m)
- TestAttachmentMime.py | 5.7K 122L 12-26 | cli; cls:TestAttachmentMime(9m)
- TestBatchEntropyCalibrator.py | 21.3K 516L 12-26 | cli; cls:TestBatchEntropyCalibrator(14m)
- TestBatchPromptSlicePlanner.py | 9.0K 204L 12-26 | cli; cls:TestBatchPromptSlicePlanner(9m)
- TestBatchTailCoalescer.py | 6.8K 177L 12-26 | cli; cls:TestBatchTailCoalescer(6m)
- TestBridgeBatchPreflightInspector.py | 51.5K 943L 12-26 | cli; cls:TestBridgeBatchPreflightInspector(27m)
- TestBridgeComposerQueueService.py | 26.1K 654L 12-27 | cli; cls:TestBridgeComposerQueueService(15m)
- TestBridgeConcurrencyCoordinator.py | 18.6K 447L 12-26 | cli; cls:TestBridgeConcurrencyCoordinator(10m)
- TestBridgeDiagnosticsAndProbeRoutes.py | 32.8K 740L 12-26 | cli; cls:_FakeSeatbeltRunner(0m),_FailingSeatbeltRunner(0m),+6
- TestBridgeEmailService.py | 11.8K 309L 12-26 | cli; cls:_FakeImap(4m),_FakeHandler(0m),+1
- TestBridgeIngestAndQuarantineRoutes.py | 38.1K 697L 12-29 | cli; cls:_FakeIngestHandler(0m),TestBridgeIngestAndQuarantineRoutes(15m)
- TestBridgeInteractiveRepl.py | 6.8K 178L 12-26 | cli; cls:TestBridgeInteractiveRepl(6m)
- TestBridgePackAndWorkspaceRoutes.py | 21.2K 494L 12-26 | cli; cls:_FakeBridgeHandler(0m),TestBridgePackAndWorkspaceRoutes(10m)
- TestBridgePackSpecBuilder.py | 7.5K 163L 12-26 | cli; cls:TestBridgePackSpecBuilder(11m)
- TestBridgePostApplyFinalizer.py | 28.9K 665L 12-26 | cli; cls:_RecordingBridgeStub(1m),_LegacyNarrowBridgeStub(1m),+1
- TestBridgePromptsCatalogRoute.py | 5.6K 134L 12-26 | cli; cls:_FakeBridgeHandler(0m),TestBridgePromptsCatalogRoute(8m)
- TestBridgeRawFileService.py | 15.8K 358L 12-26 | cli; cls:_MockRawHttpHandler(4m),TestBridgeRawFileService(12m)
- TestBridgeReadFilesService.py | 29.2K 656L 12-26 | cli; cls:_TinyCapBridge(0m),TestBridgeReadFilesService(16m)
- TestBridgeRequestLogFormatter.py | 9.6K 237L 12-26 | cli; cls:TestBridgeRequestLogFormatter(11m)
- TestBridgeRequestRouter.py | 7.0K 175L 12-26 | cli; cls:_FakeRouterHandler(0m),TestBridgeRequestRouter(6m)
- TestBridgeRuntimeCoordinator.py | 26.1K 623L 12-26 | cli; cls:_FakeStatusHandler(2m),TestBridgeRuntimeCoordinator(16m)
- TestBridgeSecurityGateInspector.py | 16.7K 404L 12-26 | cli; cls:TestBridgeSecurityGateInspector(13m)
- TestBridgeSessionAndLeaseRoutes.py | 5.9K 147L 12-26 | cli; cls:_FakeLeaseHandler(0m),TestBridgeSessionAndLeaseRoutes(5m)
- TestBridgeSprintAndSessionRoutes.py | 32.6K 746L 12-26 | cli; cls:_FakeSprintHandler(0m),TestBridgeSprintAndSessionRoutes(14m)
- TestBridgeStatusSnapshotBuilder.py | 15.0K 346L 12-26 | cli; cls:_FakeSnapHandler(2m),TestBridgeStatusSnapshotBuilder(16m)
- TestBridgeTabRegistry.py | 13.4K 312L 12-26 | cls:_FakeClock(1m),_FakeHandler(0m),+1
- TestBridgeTabsReporter.py | 9.3K 218L 12-26 | cls:TestBridgeTabsReporter(6m)
- TestBridgeTestStatusStore.py | 6.7K 160L 12-26 | cli; cls:TestBridgeTestStatusStore(10m)
- TestBridgeVendorAndIndexSyncer.py | 13.9K 263L 12-27 | cli; cls:TestBridgeVendorAndIndexSyncer(11m)
- TestBridgeWorkspaceCatalog.py | 9.9K 209L 12-27 | cli; cls:TestBridgeWorkspaceCatalog(6m)
- TestCapabilityDiscoveryService.py | 4.8K 113L 12-26 | cli; cls:TestCapabilityDiscoveryService(4m)
- TestCaptureDirectiveValidator.py | 35.8K 747L 12-26 | cli; cls:TestCaptureDirectiveValidator(17m)
- TestCaptureFenceCategoryValidator.py | 9.2K 194L 12-26 | cli; cls:TestCaptureFenceCategoryValidator(5m)
- TestCaptureFilenameGate.py | 4.8K 113L 12-26 | cli; cls:TestCaptureFilenameGate(6m)
- TestCaptureLaunchAndDownloadHelper.py | 11.0K 280L 12-26 | cli; cls:TestCaptureLaunchAndDownloadHelper(8m)
- TestCaptureParser.py | 39.8K 841L 12-26 | cli; cls:TestCaptureParser(18m),TestCaptureParserRfqDirective(1m)
- TestChatAliasStore.py | 2.9K 74L 12-26 | cli; cls:TestChatAliasStore(4m)
- TestChatPresetCatalog.py | 37.4K 727L 12-26 | cli; cls:TestChatPresetCatalog(16m)
- TestChatxSprintCli.py | 30.0K 734L 12-26 | cls:TestChatxSprintCli(17m)
- TestClassConstantAndImportIndexer.py | 10.5K 241L 12-26 | cli; cls:TestClassConstantAndImportIndexer(8m)
- TestCliEntrypointsSmoke.py | 20.6K 464L 12-26 | cli; cls:TestCliEntrypointsSmoke(10m)
- TestCliReferenceGenerator.py | 14.7K 307L 12-26 | cli; cls:TestCliReferenceGenerator(6m)
- TestCliTestPlanner.py | 8.3K 180L 12-26 | cli; cls:TestCliTestPlanner(7m)
- TestCodeValidator.py | 24.0K 544L 12-26 | cli; cls:TestCodeValidator(17m)
- TestCollaboratorAstCardBuilder.py | 8.1K 168L 12-26 | cli; cls:TestCollaboratorAstCardBuilder(8m)
- TestComposerSprintSeedNormalizer.py | 9.9K 249L 12-26 | cli; cls:TestComposerSprintSeedNormalizer(7m)
- TestContinuousTestScheduler.py | 8.0K 198L 12-27 | cli; cls:TestContinuousTestScheduler(6m)
- TestCorpusPostBatchHookDispatcher.py | 25.6K 577L 12-26 | cli; cls:TestCorpusPostBatchHookDispatcher(13m)
- TestDaemonCodeWatchdog.py | 25.8K 666L 12-26 | cli; cls:TestDaemonCodeWatchdog(18m)
- TestDaemonLogRotator.py | 13.6K 337L 12-26 | cli; cls:_FakeBridge(0m),TestDaemonLogRotator(12m)
- TestEmacsClientLauncher.py | 8.8K 231L 12-26 | cli; cls:_FakeProc(0m),TestEmacsClientLauncher(8m)
- TestEmacsPromptExtractor.py | 26.1K 536L 12-27 | cli; cls:TestEmacsPromptExtractor(13m)
- TestEmailDirectiveParser.py | 6.2K 165L 12-26 | cli; cls:TestEmailDirectiveParser(7m)
- TestExecQueueStore.py | 5.7K 138L 12-26 | cli; cls:TestExecQueueStore(8m)
- TestExecRunner.py | 18.3K 501L 12-26 | cli; cls:TestExecRunner(10m)
- TestFileAttributionLedger.py | 13.5K 319L 12-26 | cli; cls:TestFileAttributionLedger(7m)
- TestFormDirectiveParser.py | 6.3K 163L 12-27 | cli; cls:TestFormDirectiveParser(6m)
- TestGcalSyncer.py | 844B 28L 12-26 | cli; cls:TestGcalSyncer(1m)
- TestGcloudProbeConfigurator.py | 4.6K 120L 12-27 | cli; cls:_FakeSmokeRunner(1m),TestGcloudProbeConfigurator(1m)
- TestGeminiChatArchiveService.py | 32.4K 747L 12-27 | cli; cls:TestGeminiChatArchiveService(15m)
- TestGitignoreHygieneVerifier.py | 19.7K 438L 12-27 | cli; cls:TestGitignoreHygieneVerifier(12m)
- TestGitThreeWayMerger.py | 8.2K 196L 12-27 | cli; cls:TestGitThreeWayMerger(9m)
- TestHodoBridgeHandler.py | 140.2K 3161L 12-27 | cli; cls:TestHodoBridgeHandler(33m),TestHodoBridgeHandlerLazyBundleIngest(2m),+3
- TestIncrementalIndexCache.py | 9.6K 200L 12-27 | cli; cls:TestIncrementalIndexCache(7m)
- TestIncrementalTestImpactResolver.py | 21.7K 419L 12-26 | cli; cls:TestIncrementalTestImpactResolver(6m)
- TestIngestReceiptAuditor.py | 10.1K 240L 12-29 | cls:TestIngestReceiptAuditor(9m)
- TestIngestRepairMerger.py | 17.6K 411L 12-26 | cli; cls:TestIngestRepairMerger(9m)
- TestInterfaceGenerator.py | 35.6K 728L 12-26 | cli; cls:TestInterfaceGeneratorWarmCache(8m),TestInterfaceGenerator(9m)
- TestInterfaceParseCache.py | 7.4K 170L 12-26 | cli; cls:TestInterfaceParseCache(8m)
- TestIssueBundleRecorder.py | 4.9K 127L 12-27 | cli; cls:TestIssueBundleRecorder(4m)
- TestJsCallSpanIndexer.py | 17.3K 404L 12-26 | cli; cls:TestJsCallSpanIndexer(11m)
- TestJsonPatchApplier.py | 8.9K 207L 12-26 | cli; cls:TestJsonPatchApplier(5m)
- TestKvPadBuilder.py | 3.4K 80L 12-26 | cli; cls:TestKvPadBuilder(3m)
- TestLaunchdServiceManager.py | 29.0K 719L 12-26 | cli; cls:TestLaunchdServiceManager(15m)
- TestLeaseRegistry.py | 6.3K 164L 12-26 | cli; cls:TestLeaseRegistry(4m)
- TestLedgerApplier.py | 29.7K 712L 12-27 | cli; cls:TestLedgerApplier(10m),TestLedgerApplierRfqRouting(1m)
- TestLocalIpv4Forwarder.py | 7.0K 176L 12-26 | cli; cls:_FakeSocket(3m),TestLocalIpv4Forwarder(11m)
- TestMarkdownSectionPatchApplier.py | 21.6K 538L 12-26 | cli; cls:TestMarkdownSectionPatchApplier(17m)
- TestMemDirectiveApplier.py | 8.2K 190L 12-26 | cli; cls:TestMemDirectiveApplier(4m)
- TestModelCatalogDriftVerifier.py | 4.8K 106L 12-26 | cli; cls:TestModelCatalogDriftVerifier(6m)
- TestModelTierResolver.py | 12.1K 219L 12-26 | cli; cls:TestModelTierResolver(15m)
- TestMxyGitCli.py | 8.3K 199L 12-27 | cli; cls:TestMxyGitCli(7m)
- TestMxyReleaseCli.py | 9.4K 241L 12-26 | cli; cls:TestMxyReleaseCli(5m)
- TestNetworkEgressDoctor.py | 8.3K 199L 12-26 | cli; cls:TestNetworkEgressDoctor(12m)
- TestOoGranularityVerifier.py | 23.9K 574L 12-26 | cli; cls:TestOoGranularityVerifier(10m)
- TestOoHeadroomTrailerFormatter.py | 7.6K 177L 12-26 | cli; cls:TestOoHeadroomTrailerFormatter(6m)
- TestOperatorRunbookStore.py | 10.4K 271L 12-26 | cli; cls:TestOperatorRunbookStore(4m)
- TestOrwStyleVerifier.py | 18.1K 442L 12-28 | cli; cls:TestOrwStyleVerifier(8m)
- TestOsPlatformAdapter.py | 10.1K 258L 12-26 | cli; cls:_DummyProc(3m),TestOsPlatformAdapter(9m)
- TestPackCodec.py | 8.5K 199L 12-26 | cli; cls:TestPackCodec(7m)
- TestPackHeadroomGuard.py | 16.3K 387L 12-26 | cli; cls:TestPackHeadroomGuard(14m)
- TestPatchFormatRegistry.py | 5.3K 114L 12-26 | cli; cls:TestPatchFormatRegistry(5m)
- TestPreflightContractFormatter.py | 6.6K 154L 12-26 | cli; cls:TestPreflightContractFormatter(6m)
- TestPreflightReleaseAndSymbolGuard.py | 11.2K 243L 12-26 | cli; cls:TestPreflightReleaseAndSymbolGuard(10m)
- TestProbeBlockLexer.py | 9.8K 240L 12-26 | cli; cls:TestProbeBlockLexer(5m)
- TestProbeRunner.py | 27.8K 635L 12-27 | cli; cls:TestProbeRunner(15m)
- TestProbeSeatbeltExecutor.py | 12.1K 265L 12-26 | cli; cls:TestProbeSeatbeltExecutor(6m)
- TestProcessWatchSupervisor.py | 19.7K 500L 12-26 | cli; cls:_FakeChildProc(5m),TestProcessWatchSupervisor(10m)
- TestProjectBundler.py | 11.6K 235L 12-26 | cli; cls:TestProjectBundler(4m),TestProjectBundlerSkipsRetiredMom(1m)
- TestProjectLocalCapResolver.py | 14.8K 324L 12-26 | cli; cls:TestProjectLocalCapResolver(11m)
- TestProjectSemverBumper.py | 12.2K 251L 12-26 | cli; cls:TestProjectSemverBumper(8m)
- TestProjectSubpackageCapScanner.py | 6.8K 151L 12-26 | cli; cls:TestProjectSubpackageCapScanner(9m)
- TestProjectTestShardRunner.py | 39.6K 750L 12-26 | cli; cls:TestProjectTestShardRunner(18m)
- TestQuarantineBatchLedger.py | 10.3K 262L 12-29 | cls:TestQuarantineBatchLedger(14m)
- TestQuarantineManager.py | 39.2K 956L 12-29 | cli; cls:TestQuarantineManager(12m),TestQuarantineManagerRfqPromotion(1m)
- TestQuarantineShardInspector.py | 6.7K 155L 12-26 | cli; cls:TestQuarantineShardInspector(6m)
- TestReadCollaboratorTrailer.py | 11.9K 267L 12-26 | cli; cls:TestReadCollaboratorTrailer(7m)
- TestReadShorthandResolver.py | 9.0K 213L 12-26 | cli; cls:_FakeArchiveSvc(1m),TestReadShorthandResolver(9m)
- TestReadSliceExtractor.py | 6.6K 142L 12-26 | cli; cls:TestReadSliceExtractor(10m)
- TestReloadTestGate.py | 7.4K 183L 12-26 | cli; cls:TestReloadTestGate(8m)
- TestRfqCaptureNormalizer.py | 3.1K 80L 12-26 | cli; cls:TestRfqCaptureNormalizer(4m)
- TestRuntimeVersionInspector.py | 15.0K 331L 12-26 | cli; cls:TestRuntimeVersionInspector(6m)
- TestScanWorkspaceCli.py | 6.7K 169L 12-26 | cli; cls:TestScanWorkspaceCli(7m)
- TestSeatbeltTestRunner.py | 36.6K 632L 12-26 | cli; cls:TestSeatbeltTestRunner(16m)
- TestServerLogParser.py | 6.9K 150L 12-26 | cli; cls:TestServerLogParser(6m)
- TestServiceDiagnosticReporter.py | 16.0K 401L 12-26 | cli; cls:_FakeServiceManager(2m),TestServiceDiagnosticReporter(13m)
- TestServiceSupervisor.py | 9.8K 240L 12-26 | cli; cls:TestServiceSupervisor(7m)
- TestServiceUnitRenderer.py | 5.9K 138L 12-26 | cli; cls:TestServiceUnitRenderer(7m)
- TestSessionClaimLedger.py | 4.4K 126L 12-26 | cli; cls:TestSessionClaimLedger(4m)
- TestSingleTestTargetResolver.py | 8.8K 224L 12-26 | cli; cls:TestSingleTestTargetResolver(8m)
- TestSprintArchetypeValidator.py | 10.9K 256L 12-26 | cli; cls:TestSprintArchetypeValidator(11m)
- TestSprintAuditSeedBuilder.py | 9.8K 204L 12-26 | cli; cls:TestSprintAuditSeedBuilder(4m)
- TestSprintFeatureDigestCompiler.py | 11.5K 273L 12-26 | cli; cls:TestSprintFeatureDigestCompiler(8m)
- TestSprintGitSealer.py | 16.0K 375L 12-27 | cli; cls:TestSprintGitSealer(10m)
- TestSprintLedgerSuperseder.py | 9.4K 229L 12-26 | cli; cls:TestSprintLedgerSuperseder(5m)
- TestSprintQueueScheduler.py | 13.1K 329L 12-26 | cli; cls:TestSprintQueueScheduler(8m)
- TestSprintStateLedger.py | 35.0K 763L 12-26 | cli; cls:TestSprintStateLedger(15m)
- TestSprintSteerQueue.py | 10.6K 217L 12-26 | cli; cls:TestSprintSteerQueue(15m)
- TestSprintUpdateMerger.py | 5.2K 115L 12-26 | cli; cls:TestSprintUpdateMerger(3m)
- TestStaticCheckSpecBuilder.py | 7.8K 147L 12-26 | cli; cls:TestStaticCheckSpecBuilder(10m)
- TestStatusSnapshotCache.py | 6.6K 169L 12-26 | cli; cls:TestStatusSnapshotCache(6m)
- TestStreamTestResult.py | 7.5K 197L 12-26 | cli; cls:TestStreamTestResult(4m)
- TestSymbolPatchApplier.py | 39.5K 960L 12-26 | cli; cls:TestSymbolPatchApplier(18m)
- TestTailscaleCoexistenceManager.py | 3.6K 83L 12-26 | cli; cls:TestTailscaleCoexistenceManager(8m)
- TestTaskItem.py | 832B 33L 12-26 | cli; cls:TestTaskItem(1m)
- TestTestClassScheduler.py | 12.4K 278L 12-26 | cli; cls:TestTestClassScheduler(10m)
- TestTestHealthLedger.py | 9.0K 198L 12-27 | cli; cls:TestTestHealthLedger(8m)
- TestTestLineFormatter.py | 20.7K 480L 12-26 | cli; cls:TestTestLineFormatter(13m)
- TestTestMethodAnchorVerifier.py | 12.4K 294L 12-26 | cli; cls:TestTestMethodAnchorVerifier(10m)
- TestTestOutputStreamMux.py | 8.9K 209L 12-26 | cli; cls:TestTestOutputStreamMux(8m)
- TestTodoDagScheduler.py | 1.7K 43L 12-26 | cli; cls:TestTodoDagScheduler(1m)
- TestTodoDashboardRenderer.py | 2.0K 63L 12-26 | cli; cls:TestTodoDashboardRenderer(1m)
- TestTodoIcsWriter.py | 1.6K 52L 12-27 | cli; cls:TestTodoIcsWriter(1m)
- TestTracebackSliceExtractor.py | 17.9K 407L 12-26 | cli; cls:TestTracebackSliceExtractor(10m)
- TestVcsConfigStore.py | 6.0K 135L 12-26 | cli; cls:TestVcsConfigStore(6m)
- TestWorkspaceCliIndex.py | 6.6K 163L 12-26 | cli; cls:TestWorkspaceCliIndex(9m)
- TestWorkspaceDocStitcher.py | 10.0K 217L 12-27 | cli; cls:TestWorkspaceDocStitcher(8m)
- TestWorkspaceInterfaceCompactor.py | 10.4K 223L 12-26 | cli; cls:TestWorkspaceInterfaceCompactor(5m)
- TestWorkspacePaths.py | 19.0K 417L 12-26 | cli; cls:TestWorkspacePaths(13m),TestWorkspacePathsLegacyMomRemap(1m)
- TestWorkspaceSessionBroker.py | 25.4K 587L 12-26 | cli; cls:TestWorkspaceSessionBroker(10m)
- TestWorkspaceTreeScanner.py | 22.3K 480L 12-27 | cli; cls:TestWorkspaceTreeScanner(10m)

## tasks/tests/python/mxy/tasks/web (3 files, 17.1K)
- TestHealthDashboardRenderer.py | 6.6K 169L 12-27 | cli; cls:TestHealthDashboardRenderer(3m)
- TestHealthMatrixAssets.py | 3.3K 87L 12-26 | cli; cls:TestHealthMatrixAssets(4m)
- TestHealthPortalServer.py | 7.2K 163L 12-27 | cli; cls:TestHealthPortalServer(5m)

---

## Project: trawler

Source: trawler/docs/INVENTORY.md

## trawler (5 files, 12.9K)
- .gitignore | 727B 48L 12-27
- LICENSE | 10.5K 190L 12-27
- Makefile | 969B 22L 12-16
- project.json | 219B 12L 12-17 | json:dict(schema_version,name,version,+4)
- README.md | 544B 21L 12-27

## trawler/bin (1 files, 19.6K)
- trawler_cli.py | 19.6K 592L 12-26 | cli; fn:buildParser,runCli,main

## trawler/docs (6 files, 39.1K)
- AGENTS.md | 4.5K 78L 12-26
- CHANGELOG.md | 3.2K 55L 12-18
- CLI.md | 3.2K 62L 12-16
- DECISIONS.md | 4.0K 71L 12-16
- DESIGN.md | 4.5K 79L 12-26
- INTERFACE.md | 19.9K 167L 12-27

## trawler/lib/python/mxy/trawler/core (4 files, 21.8K)
- __init__.py | 360B 13L 12-26
- Paths.py | 3.4K 93L 12-26 | ✓test; cls:Paths(11m:dataDir,stateDir,casDir,secretsDir,stagingDir,registryPath,poolsPath,stagingReceiptPath,+3)
- UrlRegistry.py | 6.0K 175L 12-26 | ✓test; cls:UrlRegistry(8m:load,save,registerUrl,getUrl,listUrls,removeUrl,dueUrls,recordOutcome)
- UrlSpec.py | 12.0K 293L 12-16 | ✓test; cls:UrlSpec(9m:extractDomain,normalizeCallback,normalizeWatermark,isActiveAt,isDueAt,isDueInWindow,withOutcome,toDict,+1)

## trawler/lib/python/mxy/trawler/exec (6 files, 40.0K)
- __init__.py | 360B 13L 12-26
- CallbackDispatcher.py | 9.9K 264L 12-26 | ✓test; cls:CallbackDispatcher(4m:deriveHttpVerdict,parseVerdictJson,buildCallbackPayload,dispatch)
- CasFetchStager.py | 6.4K 171L 12-26 | ✓test; cls:CasFetchStager(4m:normalizeHeaders,stageFetch,readReceipt,listReceipts)
- ChangeDetector.py | 3.6K 106L 12-26 | ✓test; cls:ChangeDetector(4m:buildConditionalHeaders,extractCacheValidators,computeSha256,evaluateResponse)
- HttpFetchAdapter.py | 4.2K 115L 12-16 | ✓test; cls:HttpFetchAdapter(3m:normalizeHeaders,buildRequestHeaders,fetch)
- TrawlerEngine.py | 15.5K 428L 12-26 | ✓test; cls:TrawlerEngine(6m:defaultHttpFetcher,planWindow,planHour,executeUrl,executeSpec,runOnce)

## trawler/lib/python/mxy/trawler/sched (4 files, 32.2K)
- __init__.py | 361B 13L 12-26
- BucketPlanner.py | 8.7K 240L 12-26 | ✓test; cls:BucketPlanner(8m:alignWindowStart,alignHourStart,computeJitterOffset,interleaveByDomain,resolveAdaptiveWindow,selectDueSpecs,planWindow,planHour)
- CredentialPool.py | 13.5K 347L 12-26 | ✓test; cls:CredentialPool(8m:load,save,upsertAccount,leaseAccount,recordSignal,clearQuarantine,listPools,getPoolSnapshot)
- RateGovernor.py | 9.6K 250L 12-16 | ✓test; cls:RateGovernor(6m:configureDomain,nextAvailableAt,allowFetch,consumeRequest,recordResponseBytes,snapshot)

## trawler/lib/python/mxy/trawler/web (2 files, 14.9K)
- __init__.py | 359B 13L 12-26
- TrawlerWebServer.py | 14.5K 360L 12-26 | ✓test; cls:TrawlerWebServer(5m:buildDashboardState,renderDashboardHtml,dispatchRequest,createHttpServer,serveForever)

## trawler/tests/python/mxy/trawler (1 files, 11.8K)
- TestTrawlerCli.py | 11.8K 340L 12-26 | cli; cls:TestTrawlerCli(7m)

## trawler/tests/python/mxy/trawler/core (3 files, 19.6K)
- TestPaths.py | 5.2K 136L 12-26 | cli; cls:TestPaths(8m)
- TestUrlRegistry.py | 7.1K 186L 12-26 | cli; cls:TestUrlRegistry(7m)
- TestUrlSpec.py | 7.3K 191L 12-26 | cli; cls:TestUrlSpec(11m)

## trawler/tests/python/mxy/trawler/exec (5 files, 36.7K)
- TestCallbackDispatcher.py | 7.2K 192L 12-26 | cli; cls:TestCallbackDispatcher(3m)
- TestCasFetchStager.py | 5.2K 136L 12-26 | cli; cls:TestCasFetchStager(5m)
- TestChangeDetector.py | 5.2K 139L 12-26 | cli; cls:TestChangeDetector(7m)
- TestHttpFetchAdapter.py | 4.9K 141L 12-26 | cli; cls:_FakeResponse(1m),TestHttpFetchAdapter(5m)
- TestTrawlerEngine.py | 14.2K 365L 12-26 | cli; cls:TestTrawlerEngine(8m)

## trawler/tests/python/mxy/trawler/sched (3 files, 16.7K)
- TestBucketPlanner.py | 6.8K 176L 12-26 | cli; cls:TestBucketPlanner(9m)
- TestCredentialPool.py | 5.9K 155L 12-26 | cli; cls:TestCredentialPool(5m)
- TestRateGovernor.py | 3.9K 109L 12-26 | cli; cls:TestRateGovernor(4m)

## trawler/tests/python/mxy/trawler/web (1 files, 7.0K)
- TestTrawlerWebServer.py | 7.0K 170L 12-26 | cli; cls:TestTrawlerWebServer(7m)
