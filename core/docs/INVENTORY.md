# WORKSPACE INVENTORY: projects
Scope: core | Listed Files: 251 (3.36M) | Collapsed Cache Dirs: 2 (8 files)

## core (4 files, 2.0K)
- .gitignore | 904B 65L 12-26
- Makefile | 712B 15L 12-26
- package.json | 173B 7L 12-29 | json:dict(name,version,private,+2)
- project.json | 265B 13L 12-29 | json:dict(schema_version,name,version,+5)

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

## core/docs (8 files, 242.3K)
- AGENTS.md | 3.2K 50L 12-26
- CHANGELOG.md | 27.0K 493L 12-24
- CLI.md | 8.4K 160L 12-27
- DECISIONS.md | 5.9K 107L 12-07
- DESIGN.md | 6.6K 106L 12-26
- IMPLEMENTATION.md | 2.6K 40L 12-26
- INTERFACE.md | 187.7K 1546L 12-30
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

## core/lib/python/mxy/core/harness (7 files, 59.9K)
- __init__.py | 382B 13L 12-29
- AcpDriver.py | 10.2K 277L 12-29 | ✓test; cls:AcpDriver(4m:buildCommand,encodeRpc,parseRpcLine,run)
- HarnessRunner.py | 3.5K 85L 12-29 | ✓test; cls:HarnessRunner(3m:listProviders,doctor,runTask)
- HarnessSpec.py | 9.9K 263L 12-30 | ✓test; cls:HarnessSpec(6m:listProviders,getProvider,resolveBinary,detectProviders,normalizeRequest,buildResult)
- LocalFarmDriver.py | 9.2K 233L 12-29 | ✓test; cls:LocalFarmDriver(5m:isSdkAvailable,describe,buildChatUrl,buildChatPayload,run)
- PostRunVerifier.py | 9.8K 249L 12-29 | ✓test; cls:PostRunVerifier(5m:checkPythonSyntax,checkJsSyntax,checkWorkspaceVerifiers,runAffectedTests,verifyAll)
- PrintDriver.py | 16.9K 409L 12-30 | ✓test; cls:PrintDriver(4m:buildCommand,formatStreamEvent,parseJsonOutput,run)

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

## core/tests/python/mxy/core/harness (6 files, 40.7K)
- TestAcpDriver.py | 6.5K 177L 12-29 | cli; cls:_FakeAcpProc(4m),TestAcpDriver(6m)
- TestHarnessRunner.py | 5.1K 137L 12-29 | cli; cls:_StubDriver(1m),_StubVerifier(1m),+1
- TestHarnessSpec.py | 5.7K 136L 12-29 | cli; cls:TestHarnessSpec(8m)
- TestLocalFarmDriver.py | 5.7K 157L 12-29 | cli; cls:_FakeHttpResponse(1m),TestLocalFarmDriver(5m)
- TestPostRunVerifier.py | 7.3K 163L 12-29 | cli; cls:TestPostRunVerifier(8m)
- TestPrintDriver.py | 10.4K 273L 12-30 | cli; cls:TestPrintDriver(11m)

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
