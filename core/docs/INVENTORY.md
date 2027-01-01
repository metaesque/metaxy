# WORKSPACE INVENTORY: projects
Scope: core | Listed Files: 262 (3.51M) | Collapsed Cache Dirs: 2 (8 files)

## core (5 files, 2.1K)
- .gitignore | 904B 65L
- Makefile | 712B 15L
- package.json | 173B 7L | json:dict(name,version,private,+2)
- project.json | 265B 13L | json:dict(schema_version,name,version,+5)
- requirements.txt | 98B 3L

## core/bin (8 files, 78.2K)
- codemod_style.py | 24.4K 716L | cli; fn:isClassToken,rewriteDirectImports,loadRenameMap,+6
- count_tokens.py | 8.3K 254L | cli; fn:configureUtf8Streams,buildParser,resolveInputs,+2
- fill_pdf.py | 3.2K 104L | cli; fn:buildParser,main
- init_mail_credentials.py | 8.3K 248L | cli; fn:buildParser,runCli,main
- install_workspace_env.py | 7.8K 207L | cli; fn:buildParser,formatReport,main
- mxy_repos.py | 13.3K 324L | cli; fn:buildParser,runCli,main
- sync_prompts.py | 3.7K 128L | cli; fn:buildParser,runCli,main
- sync_vendor.py | 9.4K 277L | cli; fn:configureUtf8Streams,computeLfSha256,snapshotPreSyncShas,+3

## core/data (2 files, 5.4K)
- vendor_targets.json | 3.5K 99L | json:dict(schemaVersion,sourceDir,targets)
- workspace_root_policy.json | 1.9K 83L | json:dict(schemaVersion,files)

## core/docs (8 files, 249.9K)
- AGENTS.md | 3.2K 50L
- CHANGELOG.md | 27.0K 493L
- CLI.md | 8.5K 162L
- DECISIONS.md | 5.9K 107L
- DESIGN.md | 6.6K 106L
- IMPLEMENTATION.md | 2.6K 40L
- INTERFACE.md | 195.2K 1607L
- ROADMAP.md | 1007B 21L

## core/lib/javascript/mxy/core/chromex (33 files, 787.5K)
- AlternatePickerAdapter.js | 71.5K 744L | ✓test; cls:AlternatePickerAdapter(6m:name,ensureThinkingLevel,ensureModelAndThinking,getMainWorldBootstraps,getMainWorldBootstrap,installInCurrentContext)
- CdpTabKeepAwake.js | 56.8K 746L | ✓test; cls:CdpTabKeepAwake(14m:bindChromeApi,isHeld,isSuppressedByUser,clearUserSuppression,getTabStatus,createIpcBreaker,acquire,syncActive,+6); fn:installCdpTabKeepAwakeRouter
- DomFileChipHelper.js | 25.9K 309L | ✓test; cls:DomFileChipHelper(11m:toSafeUploadName,extractUploadStem,doesChipEntryMatchSpec,hasNewChipForSpec,findMissingSpecsAgainstChips,hasUploadAffordanceInDoc,collectAttachmentChips,collectPriorityDropTargets,+3)
- FlightEventRingBuffer.js | 5.9K 158L | ✓test; cls:FlightEventRingBuffer(8m:capacity,size,record,recordStateTransition,snapshot,clear,getMainWorldBootstrap,installInCurrentContext)
- FsHandleStore.js | 5.4K 167L | ✓test; cls:FsHandleStore(10m:open,saveHandle,loadHandle,verifyPermission,splitRelPath,resolveDirChain,readTextFile,readBinaryBase64,+2)
- GeminiAccountIdentity.js | 10.8K 228L | ✓test; cls:GeminiAccountIdentity(4m:extractVerifiedAccountIdentity,buildAccountScopedGeminiUrl,getMainWorldBootstrap,installInCurrentContext); fn:extractVerifiedAccountIdentity,buildAccountScopedGeminiUrl
- GeminiComposerUploader.js | 79.9K 487L | ✓test; cls:GeminiComposerUploader(12m:toSafeUploadName,inferUploadMime,extractUploadStem,doesChipEntryMatchSpec,hasNewChipForSpec,findMissingSpecsAgainstChips,hasUploadAffordanceInDoc,clearComposerAttachmentChips,+4)
- GeminiMainWorldKernel.js | 25.1K 403L | ✓test; cls:GeminiMainWorldKernel(4m:getMainWorldBootstrap,getMainWorldBootstraps,getMainWorldSleepBootstrap,installInCurrentContext)
- GeminiModalAndPickerRuntime.js | 62.0K 706L | ✓test; cls:GeminiModalAndPickerRuntime(6m:dismissWellnessBreakModal,scrapeCatalogFromDoc,resolveClosestLiveOption,getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- GeminiModelCatalogScraper.js | 17.9K 332L | ✓test; cls:GeminiModelCatalogScraper(11m:VERSION,normalizeSlotKey,slugifyModelLabel,normalizeThinkingLevel,scrapeCatalogFromDoc,buildSlotCatalogSnapshot,diffCatalogAgainstExpected,resolveClosestLiveOption,+3)
- GeminiPageRuntime.js | 17.4K 300L | ✓test; cls:GeminiPageRuntime(16m:getMainWorldBootstrap,getMainWorldPickerBootstrap,getMainWorldWellnessBootstrap,getMainWorldSleepBootstrap,dismissWellnessBreakModal,serializeUiAnomalySnapshot,extractVerifiedAccountIdentity,buildAccountScopedGeminiUrl,+8)
- GeminiPageStateMonitor.js | 32.2K 669L | ✓test; cls:GeminiPageStateMonitor(15m:DEFAULT_CHAR_VELOCITY_WINDOW_MS,DEFAULT_STALE_STREAM_AUTO_HEAL_MS,ensureNodeTurnUid,extractNodeMessageId,buildTurnFingerprint,evaluateBaselineAdvancement,hasCompletedThoughtDurationLabel,evaluateThinkingActivity,+7)
- GeminiPickerAndIdentity.js | 15.0K 230L | ✓test; cls:GeminiPickerAndIdentity(3m:getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- GeminiResponseActionBar.js | 7.7K 173L | ✓test; cls:GeminiResponseActionBar(6m:findMaxBacktickRun,wrapMarkdownFence,extractRawMarkdown,buildCopyPayload,copyTextToClipboard,buildActionDescriptors)
- GeminiSidebarController.js | 13.6K 224L | ✓test; cls:GeminiSidebarController(8m:formatCanonicalSprintTitle,extractChatIdFromUrl,isSidebarMounted,findChatRowInSidebar,renameChatInSidebar,getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- GeminiStreamAndStopRuntime.js | 55.2K 469L | ✓test; cls:GeminiStreamAndStopRuntime(4m:detectZombieReconnectBanner,getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- GeminiUiAnomalySerializer.js | 17.0K 271L | ✓test; cls:GeminiUiAnomalySerializer(6m:classifyNodePriority,serializeUiAnomalySnapshot,sanitizeShortText,utf8ByteLength,getMainWorldBootstrap,installInCurrentContext); fn:serializeUiAnomalySnapshot
- GeminiUsageScraper.js | 19.4K 464L | ✓test; cls:GeminiUsageScraper(8m:extractAccountSlot,buildUsageUrl,parsePercentage,parseResetTimestamp,isSignInOrWafHtml,parseUsageHtml,parseUsageDom,parseUsageSnapshot)
- GemMenuPopoverAdapter.js | 14.2K 226L | ✓test; cls:GemMenuPopoverAdapter(5m:name,ensureThinkingLevel,getMainWorldBootstraps,getMainWorldBootstrap,installInCurrentContext)
- HumanPaceClock.js | 7.7K 169L | ✓test; cls:HumanPaceClock(6m:resolveRange,sampleDelayMs,dwell,getMainWorldBootstrap,getMainWorldBootstraps,installInCurrentContext)
- KvPossessionLedger.js | 34.2K 749L | ✓test; cls:KvPossessionLedger(15m:classifyTurnBand,generateHexSecret,stripFencedCodeBlocks,allocateFilePadId,nextFilePadId,generateTurn1Pad,generateFileEofPad,registerFilePad,+7)
- PeriodicTablePickerGuard.js | 13.4K 245L | ✓test; cls:PeriodicTablePickerGuard(5m:getPreSyncBootstraps,getPostSyncBootstraps,getMainWorldBootstraps,getMainWorldBootstrap,installInCurrentContext)
- PickerClosedPillResolver.js | 35.5K 605L | ✓test; cls:PickerClosedPillResolver(14m:isExplicitModeSwitcher,unoccludeMobileSidenav,normalizeSlotKey,normalizeModelAndGear,parseCurrentlyAriaLabel,readPickerSpans,recordVerifiedPickerState,invalidateVerifiedPickerCache,+6)
- PickerSubmenuHelper.js | 17.3K 309L | ✓test; cls:PickerSubmenuHelper(12m:FAMILY_TOKENS,normalizeModelText,extractFamily,normalizeGear,parseCurrentlyAriaLabel,isThinkingSubmenuRow,findThinkingSubmenuRow,expandThinkingSubmenu,+4)
- PromptAttachmentGuard.js | 30.0K 740L | ✓test; cls:PromptAttachmentGuard(12m:stripIgnoredRegions,normalizeAttachmentToken,editDistance,doesCandidateMatchClaim,extractAttachmentClaims,evaluatePrompt,collectAvailableAttachments,inspectCurrentComposer,+4)
- SafeTabSpawner.js | 19.8K 467L | ✓test; cls:SafeTabSpawner(12m:isSorryOrWafUrl,isUnusualTrafficError,formatWafBlockMessage,formatRetryWait,sanitizeWindowBounds,recordWafBlock,clearWafBlock,getWafStatus,+4)
- TabIpcBreaker.js | 9.8K 218L | ✓test; cls:TabIpcBreaker(10m:isInFlight,isTabHung,shouldSkipTick,getTabState,resetTab,clearTab,runWithGuard,sendMessage,+2)
- TabOwnerMutex.js | 10.2K 235L | ✓test; cls:TabOwnerMutex(10m:normalizeOwner,generateToken,isLeaseStale,readLease,acquire,heartbeat,release,forceTakeover,+2)
- TabSidePanelRouter.js | 12.9K 398L | ✓test; cls:TabSidePanelRouter(11m:install,parseTabIdFromSearch,deriveAccountScopedUrl,isTabOpen,resolveInitialTabId,resolveLockedTab,formatTabStateKey,loadIsolatedTabState,+3)
- ThinkingIdleGuard.js | 8.7K 230L | ✓test; cls:ThinkingIdleGuard(11m:bindMonitor,bindHostCallable,hasCompletedDuration,evaluateThinking,hasTelemetryFooter,isSettledErrorStubText,canClearPhantomStop,canAutoHealStream,+3)
- UploadSpinnerTimeoutHelper.js | 11.1K 175L | ✓test; cls:UploadSpinnerTimeoutHelper(11m:resolveTimeoutMs,isWedgedSpinnerActive,clearWedgedUploadChips,waitForSpinnerOrTimeout,runWithSpinnerTimeoutRetry,waitColdTabPostUploadSettle,dwellHumanPace,getMainWorldBootstrap,+3)
- WebTurnReadinessMonitor.js | 17.4K 489L | ✓test; cls:WebTurnReadinessMonitor(9m:bindHostCallable,normalizeProvider,getAdapterSpec,normalizeSignals,extractDomSignals,evaluateReadiness,isBusySnapshot,observe,+1)
- WorkerTimer.js | 6.6K 216L | ✓test; cls:WorkerTimer(8m:bindHostFn,canUseBlobWorker,sleep,dispose,resetSharedInstance,formatTabLockName,runWithWakeLock,runWithTabWakeLock)

## core/lib/javascript/mxy/core/markdown (1 files, 10.5K)
- MarkdownFenceCodec.js | 10.5K 290L | ✓test; cls:MarkdownFenceCodec(6m:hasSanitizerCorruption,normalizePipeEscapes,stripBracketTrailers,unwrapOuterFence,stripDuplicatedLineOverlap,smartJoinChunks)

## core/lib/javascript/mxy/core/prompts (1 files, 12.7K)
- PromptCatalog.js | 12.7K 370L | ✓test; cls:PromptCatalog(12m:normalizeStem,resetCache,setCatalog,loadFromFile,preload,getCatalog,extractSection,hydrateVars,+4)

## core/lib/javascript/mxy/core/sprint (4 files, 92.2K)
- SprintManifestValidator.js | 43.6K 722L | ✓test; cls:SprintManifestValidator(16m:isValidSprintId,checkExpectedFilesCap,normalizeRelPath,isAlwaysGatedPath,isSafeRelPath,deriveTestMirrorPath,normalizeGear,normalizeAutonomyMode,+8)
- SprintPlanReducer.js | 22.7K 474L | ✓test; cls:SprintPlanReducer(26m:normalizeRelPath,isAlwaysGatedPath,isSafeRelPath,deriveTestMirrorPath,isDataOnlyArtifactPath,isDataOnlyManifestOrSeed,formatSprintPackName,normalizeGear,+18)
- SprintUpdateNormalizer.js | 22.9K 541L | ✓test; cls:SprintUpdateNormalizer(9m:deriveTestMirrorPath,pairFilesWithTestMirrors,partitionBatchFiles,autoSplitBatches,autoSplitSplitCurrent,dedupeBatchesById,normalizeSplitCurrent,dedupeUpdateBatches,+1)
- WorkspaceRootPolicy.js | 3.0K 121L | ✓test; cls:WorkspaceRootPolicy(3m:rootModeBFiles,rootGovernanceFiles,isRootAllowedFile)

## core/lib/python/mxy/core (1 files, 4.7K)
- __init__.py | 4.7K 141L | cls:_CommonPackageModule(0m)
- [cache/archive] archive/ | 4 files, 39.0K (collapsed)

## core/lib/python/mxy/core/harness (7 files, 84.0K)
- __init__.py | 382B 13L
- AcpDriver.py | 10.2K 277L | ✓test; cls:AcpDriver(4m:buildCommand,encodeRpc,parseRpcLine,run)
- HarnessRunner.py | 3.5K 85L | ✓test; cls:HarnessRunner(3m:listProviders,doctor,runTask)
- HarnessSpec.py | 9.9K 263L | ✓test; cls:HarnessSpec(6m:listProviders,getProvider,resolveBinary,detectProviders,normalizeRequest,buildResult)
- LocalFarmDriver.py | 28.5K 694L | ✓test; cls:LocalFarmDriver(5m:isSdkAvailable,describe,buildChatUrl,buildChatPayload,run)
- PostRunVerifier.py | 9.8K 249L | ✓test; cls:PostRunVerifier(5m:checkPythonSyntax,checkJsSyntax,checkWorkspaceVerifiers,runAffectedTests,verifyAll)
- PrintDriver.py | 21.7K 570L | ✓test; cls:PrintDriver(4m:buildCommand,formatStreamEvent,parseJsonOutput,run)

## core/lib/python/mxy/core/ledger (6 files, 55.1K)
- __init__.py | 359B 13L
- ByteWatermark.py | 8.1K 222L | ✓test; cls:ByteWatermark(7m:loadAll,getEntry,fingerprintFile,isRotated,commitOffset,reset,readNewLines)
- CasBlobStore.py | 6.2K 177L | ✓test; cls:CasBlobStore(11m:computeSha256,computeFileSha256,normalizeExt,blobPath,exists,putBytes,putText,putFile,+3)
- DwellSynthesizer.py | 25.5K 727L | ✓test; cls:DwellSynthesizer(6m:normEventType,dedupRecords,clampIntervals,synthesize,summarizeDwell,toLedgerRecords)
- EventLedger.py | 8.3K 230L | ✓test; cls:EventLedger(8m:dayPath,listDays,append,appendBatch,iterRecords,readDay,compressDay,countRecords)
- LedgerRecord.py | 6.6K 180L | ✓test; cls:LedgerRecord(7m:msToDateYmd,computeEventId,validate,toDict,toJsonLine,fromDict,fromJsonLine)

## core/lib/python/mxy/core/log (5 files, 30.2K)
- __init__.py | 349B 13L
- Logger.py | 5.1K 150L | ✓test; cls:_FlushingStreamHandler(1m),Logger(5m:resolveLevel,buildFormatter,configureHandler,getLogger,detachHandlers)
- ProgressColumn.py | 7.4K 204L | ✓test; cls:ProgressColumn(11m:sanitizeText,withWidth,formatHeader,formatDivider,formatValue,formatCell,indexColumn,uidColumn,+3)
- ProgressTable.py | 8.5K 227L | ✓test; cls:ProgressTable(8m:autoStepEvery,start,elapsedSec,formatTitle,formatHeaderLines,formatRow,step,note)
- TextTable.py | 8.9K 233L | ✓test; cls:TextTable(8m:totalWidth,formatHeaderLines,formatRow,renderLines,render,writeHeader,writeRow,writeRows)

## core/lib/python/mxy/core/mail (8 files, 112.3K)
- __init__.py | 349B 13L
- AccountConfig.py | 13.9K 360L | ✓test; cls:AccountConfig(10m:senderHeader,toRedactedDict,resolvePassword,defaultCredentialsPath,checkPermissions,fromDict,listAccounts,fromEnv,+2)
- AttachmentReader.py | 15.2K 395L | ✓test; cls:AttachmentReader(10m:extractDocx,extractPptx,ocrPdf,extractText,textDigest,sanitizeStem,shouldInline,buildPreview,+2)
- CredentialsStore.py | 12.0K 316L | ✓test; cls:CredentialsStore(7m:credentialsPath,loadRaw,saveRaw,initAccount,removeAccount,listAccounts,verifyFile)
- ImapClient.py | 17.9K 511L | ✓test; cls:ImapClient(15m:connect,safeLogout,quoteRaw,selectMailbox,searchRaw,fetchHeaders,indexHeaders,threadIdsForUids,+7)
- MimeCodec.py | 26.9K 719L | ✓test; cls:MimeCodec(15m:escapeMdCell,sanitizeProse,stripMd,formatInlineMd,classifyListLine,markdownToHtml,parseEmails,parseDomains,+7)
- OpsecGuard.py | 5.8K 169L | ✓test; cls:OpsecGuard(5m:unionForbidden,findViolations,checkOutbound,redactTokens,redactMessage)
- ThreadCleaner.py | 20.2K 544L | ✓test; cls:ThreadCleaner(6m:hasInlineCue,stripQuoted,extractBody,detectBounceDsn,isVacationOoo,parseMessage)

## core/lib/python/mxy/core/pdf (7 files, 67.5K)
- __init__.py | 349B 13L
- PdfDocumentReader.py | 11.8K 332L | ✓test; cls:PdfDocumentReader(4m:pageCount,getAcroformFields,getPages,extractPageLayout)
- PdfFontMetrics.py | 8.8K 252L | ✓test; cls:PdfFontMetrics(6m:toWinansiBytes,escapePdfLiteral,charWidthEm,measureTextPt,wrapText,fitIntoSlots)
- PdfFormFiller.py | 20.7K 553L | ✓test; cls:PdfFormFiller(5m:fromFile,loadSpecJson,inspectDocument,generateGridBytes,fillFromSpec)
- PdfPageBuilder.py | 4.2K 116L | ✓test; cls:PdfPageBuilder(1m:buildStreamPage)
- PdfPngSignatureCodec.py | 11.4K 312L | ✓test; cls:PdfPngSignatureCodec(3m:loadSignatureXobject,decodeSignatureBytes,fitBoxPreservingAspect)
- PdfStreamPainter.py | 10.3K 324L | ✓test; cls:PdfStreamPainter(10m:drawText,drawSlottedText,drawWrappedText,drawImage,drawCheckmark,drawFilledRect,drawRule,drawCalibrationGrid,+2)

## core/lib/python/mxy/core/platform (6 files, 50.0K)
- __init__.py | 361B 13L
- AtomicUtf8Io.py | 6.6K 205L | ✓test; cls:AtomicUtf8Io(7m:normalizeLf,readText,writeBytesAtomic,writeTextAtomic,readJson,writeJsonAtomic,appendLine)
- DesktopLauncher.py | 11.3K 323L | ✓test; cls:DesktopLauncher(5m:copyToClipboard,readClipboard,openUrl,openPath,launchEditor)
- OsAdapter.py | 8.4K 223L | ✓test; cls:OsAdapter(12m:detectOsFamily,osFamily,isMacOs,isLinux,isWindows,homeDir,userConfigDir,userCacheDir,+4)
- PathNormalizer.py | 6.7K 199L | ✓test; cls:PathNormalizer(9m:isWindowsDrive,isUncPath,isAbsoluteCrossOs,toPosix,expandHome,normalizeForOs,toRelativePosix,isWithinRoot,+1)
- ServiceUnitRenderer.py | 16.7K 437L | ✓test; cls:ServiceUnitRenderer(6m:defaultInstallPath,renderLaunchdPlist,renderSystemdUnit,renderWindowsStartupBat,renderWindowsTaskXml,renderForOs)

## core/lib/python/mxy/core/sandbox (7 files, 38.1K)
- __init__.py | 360B 13L
- Interface.py | 3.8K 106L | ✓test; cls:Interface(4m:execute,killTree,isSupported,forCurrentOs)
- Linux.py | 7.8K 225L | ✓test; cls:Linux(7m:hasBwrap,activeBackendName,isSupported,buildBwrapCommand,buildCommand,killTree,execute)
- MacOs.py | 7.6K 211L | ✓test; cls:MacOs(6m:isSupported,escapeSbpl,buildProfile,buildCommand,killTree,execute)
- Policy.py | 5.9K 152L | ✓test; cls:Policy(5m:validate,effectiveReadRoots,buildEnv,toDict,fromDict)
- Result.py | 2.6K 71L | ✓test; cls:Result(4m:ok,combinedOutput,toDict,fromDict)
- Windows.py | 10.0K 276L | ✓test; cls:Windows(4m:isSupported,resolveCwd,killTree,execute)

## core/lib/python/mxy/core/token (6 files, 72.2K)
- __init__.py | 350B 13L
- GenAiTokenAdapter.py | 4.6K 124L | ✓test; cls:GenAiTokenAdapter(4m:resolveApiKey,isConfigured,extractTokenCount,countText)
- LocalTokenizerAdapter.py | 18.9K 492L | ✓test; cls:LocalTokenizerAdapter(3m:availableBackends,countHeuristic,countText)
- ModelRegistry.py | 14.5K 406L | ✓test; cls:ModelRegistry(8m:normalizeModelKey,parseModelList,registerModel,listModels,searchDirs,findTokenizerAsset,resolve,resolveMany)
- MultiModelTokenCounter.py | 24.4K 631L | ✓test; cls:MultiModelTokenCounter(10m:isBinaryFile,discoverFiles,countText,countFile,compareText,countTargets,renderTable,toJsonPayload,+2)
- TokenResult.py | 9.5K 244L | ✓test; cls:TokenResult(10m:textMetrics,escapeDisplay,normalizeSpan,charsPerToken,bytesPerToken,toDict,fromDict,formatSpans,+2)

## core/lib/python/mxy/core/web (7 files, 125.0K)
- __init__.py | 349B 13L
- BlobStoreAdapter.py | 23.3K 611L | ✓test; cls:BlobStoreAdapter(9m:parseByteRange,headBlob,getBytes,streamBytes,putBytes,deleteKey,listKeys,getJson,+1)
- BorgWebServer.py | 32.6K 850L | ✓test; cls:BorgWebServer(11m:discoverWebProjects,registerAction,buildHealthz,buildStatusz,listArtifacts,streamArtifact,listActions,executeAction,+3)
- CloudRunPortalDeployer.py | 17.8K 553L | ✓test; cls:CloudRunPortalDeployer(10m:extractBucketName,defaultServiceAccountEmail,buildArtifactCleanupPolicy,writeCleanupPolicyFile,formatGcloudEnvArg,redactCommandForDisplay,buildInfraProvisioningCommands,stageBuildContext,+2)
- OidcAndMagicLinkAuth.py | 25.6K 670L | ✓test; cls:OidcAndMagicLinkAuth(14m:sanitizeRedirectPath,hashPassword,verifyPassword,upsertUser,authenticatePassword,verifyGoogleIdToken,issueMagicLinkToken,buildMagicLinkUrl,+6)
- PortalBundlePublisher.py | 11.8K 346L | ✓test; cls:PortalBundlePublisher(5m:computeFileSha256,stageRoleBundles,buildRsyncCommand,publishStagedDir,publishArtifacts)
- RolePolicyEngine.py | 13.7K 362L | ✓test; cls:RolePolicyEngine(13m:fromDict,toDict,defineRole,bindUser,isUserAuthorized,resolveUserRoles,expandRoles,effectiveScopes,+5)

## core/lib/python/mxy/core/workspace (23 files, 386.6K)
- __init__.py | 385B 13L
- AtomicFileWriter.py | 3.2K 105L | ✓test; cls:AtomicFileWriter(2m:writeTextAtomic,writeJsonAtomic)
- BacktickPolicy.py | 5.0K 133L | ✓test; cls:BacktickPolicy(4m:isAllowedSpan,inspectLine,inspectMarkdown,formatErrors)
- BaseWorkspacePaths.py | 17.7K 458L | ✓test; cls:BaseWorkspacePaths(14m:inferProjectsRoot,resolveWorkspaceRoot,discoverFormalProjects,clearRootPolicyCache,loadRootPolicy,rootModeBFiles,rootGovernanceFiles,rootCatalogFiles,+6)
- CliWrapperCatalog.py | 11.0K 295L | ✓test; cls:CliWrapperCatalog(6m:primaryTarget,subcommandTargets,prependArgs,projectDirForSuite,allPrunableNames,isGeneratedWrapper)
- DependencyHygieneVerifier.py | 18.2K 455L | ✓test; cli; cls:DependencyHygieneVerifier(10m:normalizeDistName,parseRequirements,inspectPythonFile,verifyProject,checkNodeVersion,findStrayNodeModules,verifyWorkspace,formatReport,+2)
- GeminiTokenCounter.py | 16.4K 458L | ✓test; cls:GeminiTokenCounter(10m:getDefault,resetSingleton,discoverHfTokenizerJson,resolveTokenizerPath,ensureWorkspaceCache,estimateTokensFromBytes,countText,countTokens,+2)
- LocalOverlayLinker.py | 5.7K 157L | ✓test; cls:LocalOverlayLinker(3m:discoverLinkSpecs,installLinks,checkLinks)
- LocalOverlayResolver.py | 5.8K 150L | ✓test; cls:LocalOverlayResolver(5m:resolveOverlayRoot,normalizeRelPath,isOverlayRelPath,resolveAllowedTarget,formatRel)
- NamespaceCodemod.py | 20.8K 504L | ✓test; cls:NamespaceCodemod(8m:discoverNamespaceMoves,mapPostMovePath,shouldTransformFile,transformText,planWorkspace,validatePlan,applyPlan,rollbackReceipt)
- PackageExports.py | 9.2K 240L | ✓test; cls:_PackageExportModule(0m),PackageExports(8m:isExportableModule,discoverClassNames,unwrapSubmoduleAttr,installModuleClass,loadSymbol,makeGetattr,makeDir,bindPackage)
- ProjectPromptRegistry.py | 29.7K 735L | ✓test; cls:ProjectPromptRegistry(9m:discoverProjects,getRuntimeProfile,getProjectAgentsBriefing,renderCompileProjectAgentsPrompt,composeAgentBriefing,validateSprintLifecycleSync,validateSprintPromptTemplates,validateAgentsHygiene,+1)
- ProjectVersionManager.py | 26.2K 649L | ✓test; cls:ProjectVersionManager(12m:parseSemver,manifestPath,loadManifest,initManifest,readTargetVersions,checkProjectVersion,bumpVersion,latestGitTag,+4)
- PromptDryVerifier.py | 31.0K 741L | ✓test; cli; cls:PromptDryVerifier(12m:discoverProjects,scanCodePrompts,checkSnippetBounds,checkPromptTypography,checkShingleDedup,checkTier1Restatements,checkCoattachmentConflicts,verifyWorkspace,+4); fn:buildParser,main
- PromptLoader.py | 10.9K 301L | ✓test; cls:PromptLoader(9m:computeSha12Text,isIgnoredPromptFile,normalizeStem,loadSnippets,expandSnippets,hydrateTemplate,readPromptTemplate,renderPrompt,+1)
- PromptSyncEngine.py | 18.9K 491L | ✓test; cls:PromptSyncEngine(11m:normalizeLf,computeSha12,computeSha256,extractSection,compileCatalog,serializeCatalog,resolveTargetPaths,pruneStaleFiles,+3)
- PublicLeakAuditor.py | 25.1K 576L | ✓test; cls:PublicLeakAuditor(3m:auditRepo,auditRepos,formatReport)
- RepoManifest.py | 19.2K 474L | ✓test; cls:RepoManifest(10m:loadPublic,loadLocal,loadLeakPolicy,resolveRepoDir,isRepoPresent,listRepos,getRepo,registerRepo,+2)
- Stage6Cutover.py | 31.9K 712L | ✓test; cls:Stage6Cutover(6m:mapPostMovePath,planMoves,shouldTransformFile,transformText,planWorkspace,validatePlan)
- VendorSyncEngine.py | 24.4K 634L | ✓test; cls:VendorSyncEngine(7m:computeSha12,renderVendoredModule,parseVendoredModule,loadConfig,renderRootPolicyModule,syncTargets,checkTargets)
- VenvSyncEngine.py | 13.4K 363L | ✓test; cls:VenvSyncEngine(9m:venvPythonPath,lockPath,stampPath,discoverRequirements,computeRequirementsSha256,ensureVenv,checkStamp,syncRequirements,+1)
- WorkspaceEnvInstaller.py | 33.0K 746L | ✓test; cls:WorkspaceEnvInstaller(10m:discoverPythonLibDirs,resolveVenvRoot,resolveSitePackagesDir,resolvePythonExecutable,renderPthContent,renderWrapperScript,installEnv,checkEnv,+2)
- WorkspaceStagingCleaner.py | 9.4K 233L | ✓test; cls:WorkspaceStagingCleaner(5m:validateTarget,trashDirFor,rotateToTrash,prepareCleanDir,replaceFromStaging)

## core/tests/javascript/mxy/core/chromex (34 files, 574.8K)
- TestAlternatePickerAdapter.js | 51.9K 795L | cls:SyntheticPickerEl,FakeCustomEvent,+1
- TestCdpTabKeepAwake.js | 37.8K 799L | cls:FakeFile,FakeDataTransfer
- TestColdTabUploadSettle.js | 8.5K 251L
- TestDomFileChipHelper.js | 8.6K 196L
- TestFlightEventRingBuffer.js | 3.1K 88L
- TestFsHandleStore.js | 4.5K 148L | cls:MockIdbFactory,MemDirHandle
- TestGeminiAccountIdentity.js | 6.0K 151L
- TestGeminiComposerUploader.js | 72.9K 1411L | cls:FakeEvent,FakeDragEvent,+7
- TestGeminiMainWorldKernel.js | 21.0K 595L | cls:FakeCustomEvent,FakeCustomEvent,+1
- TestGeminiModalAndPickerRuntime.js | 48.8K 793L
- TestGeminiModelCatalogScraper.js | 7.7K 205L
- TestGeminiPageRuntime.js | 15.5K 411L
- TestGeminiPageStateMonitor.js | 25.6K 744L
- TestGeminiPickerAndIdentity.js | 13.2K 365L | cls:FakeCustomEvent
- TestGeminiResponseActionBar.js | 6.4K 163L
- TestGeminiSidebarController.js | 8.9K 220L
- TestGeminiStreamAndStopRuntime.js | 39.1K 807L
- TestGeminiUiAnomalySerializer.js | 12.5K 275L | cls:MockSnapshotEl
- TestGeminiUsageScraper.js | 8.0K 204L
- TestGemMenuPopoverAdapter.js | 6.6K 190L | cls:MockGemEl,FakeCustomEvent
- TestHumanPaceClock.js | 4.5K 104L
- TestKvPossessionLedger.js | 23.3K 490L
- TestPeriodicTablePickerGuard.js | 4.4K 98L
- TestPickerClosedPillResolver.js | 27.4K 552L | cls:MockPillEl,FakeKeyboardEvent
- TestPickerSubmenuHelper.js | 11.3K 281L
- TestPromptAttachmentGuard.js | 17.0K 531L
- TestSafeTabSpawner.js | 20.8K 637L
- TestTabIpcBreaker.js | 8.2K 217L
- TestTabOwnerMutex.js | 9.7K 273L
- TestTabSidePanelRouter.js | 4.3K 138L
- TestThinkingIdleGuard.js | 11.4K 349L
- TestUploadSpinnerTimeoutHelper.js | 11.1K 291L
- TestWebTurnReadinessMonitor.js | 8.2K 260L
- TestWorkerTimer.js | 6.5K 215L | cls:FakeBlob,FakeWorker

## core/tests/javascript/mxy/core/markdown (1 files, 5.9K)
- TestMarkdownFenceCodec.js | 5.9K 172L

## core/tests/javascript/mxy/core/prompts (1 files, 4.6K)
- TestPromptCatalog.js | 4.6K 158L

## core/tests/javascript/mxy/core/sprint (4 files, 68.2K)
- TestSprintManifestValidator.js | 27.4K 746L
- TestSprintPlanReducer.js | 33.7K 892L | cls:Sprint2cR4PlanReducerIdempotencySuite
- TestSprintUpdateNormalizer.js | 5.0K 141L
- TestWorkspaceRootPolicy.js | 2.2K 53L

## core/tests/python/mxy/core (1 files, 510B)
- __init__.py | 510B 15L
- [cache/archive] archive/ | 4 files, 20.2K (collapsed)

## core/tests/python/mxy/core/harness (6 files, 51.9K)
- TestAcpDriver.py | 6.5K 177L | cli; cls:_FakeAcpProc(4m),TestAcpDriver(6m)
- TestHarnessRunner.py | 5.1K 137L | cli; cls:_StubDriver(1m),_StubVerifier(1m),+1
- TestHarnessSpec.py | 5.7K 136L | cli; cls:TestHarnessSpec(8m)
- TestLocalFarmDriver.py | 12.8K 359L | cli; cls:_FakeHttpResponse(1m),TestLocalFarmDriver(8m)
- TestPostRunVerifier.py | 7.3K 163L | cli; cls:TestPostRunVerifier(8m)
- TestPrintDriver.py | 14.5K 389L | cli; cls:TestPrintDriver(14m)

## core/tests/python/mxy/core/ledger (5 files, 26.1K)
- TestByteWatermark.py | 4.6K 118L | cli; cls:TestByteWatermark(5m)
- TestCasBlobStore.py | 4.1K 104L | cli; cls:TestCasBlobStore(5m)
- TestDwellSynthesizer.py | 9.1K 206L | cli; cls:TestDwellSynthesizer(11m)
- TestEventLedger.py | 5.0K 126L | cli; cls:TestEventLedger(5m)
- TestLedgerRecord.py | 3.3K 96L | cli; cls:TestLedgerRecord(5m)

## core/tests/python/mxy/core/log (4 files, 29.8K)
- TestLogger.py | 4.8K 132L | cli; cls:_FlushCountingIO(1m),TestLogger(7m)
- TestProgressColumn.py | 7.2K 163L | cli; cls:TestProgressColumn(15m)
- TestProgressTable.py | 10.9K 282L | cli; cls:_FlushTrackingStream(1m),TestProgressTable(16m)
- TestTextTable.py | 6.9K 171L | cli; cls:_FlushTrackingStream(1m),TestTextTable(10m)

## core/tests/python/mxy/core/mail (7 files, 53.9K)
- TestAccountConfig.py | 8.2K 223L | cli; cls:TestAccountConfig(7m)
- TestAttachmentReader.py | 7.1K 166L | cli; cls:TestAttachmentReader(6m)
- TestCredentialsStore.py | 10.7K 275L | cli; cls:_FakeImap(3m),TestCredentialsStore(8m)
- TestImapClient.py | 9.8K 262L | cli; cls:_FakeImap(7m),TestImapClient(11m)
- TestMimeCodec.py | 7.4K 191L | cli; cls:TestMimeCodec(10m)
- TestOpsecGuard.py | 4.2K 112L | cli; cls:TestOpsecGuard(5m)
- TestThreadCleaner.py | 6.4K 175L | cli; cls:_StubReader(1m),TestThreadCleaner(7m)

## core/tests/python/mxy/core/pdf (7 files, 27.9K)
- __init__.py | 154B 5L
- TestPdfDocumentReader.py | 4.2K 115L | cli; cls:TestPdfDocumentReader(3m)
- TestPdfFontMetrics.py | 2.8K 79L | cli; cls:TestPdfFontMetrics(3m)
- TestPdfFormFiller.py | 12.0K 323L | cli; cls:TestPdfFormFiller(5m)
- TestPdfPageBuilder.py | 1.9K 59L | cli; cls:TestPdfPageBuilder(1m)
- TestPdfPngSignatureCodec.py | 3.5K 105L | cli; cls:TestPdfPngSignatureCodec(2m)
- TestPdfStreamPainter.py | 3.4K 92L | cli; cls:TestPdfStreamPainter(3m)

## core/tests/python/mxy/core/platform (5 files, 32.0K)
- TestAtomicUtf8Io.py | 5.1K 132L | cli; cls:TestAtomicUtf8Io(7m)
- TestDesktopLauncher.py | 7.1K 184L | cli; cls:TestDesktopLauncher(9m)
- TestOsAdapter.py | 5.7K 154L | cli; cls:TestOsAdapter(7m)
- TestPathNormalizer.py | 4.3K 114L | cli; cls:TestPathNormalizer(6m)
- TestServiceUnitRenderer.py | 9.8K 239L | cli; cls:TestServiceUnitRenderer(9m)

## core/tests/python/mxy/core/sandbox (6 files, 35.5K)
- TestInterface.py | 3.8K 102L | cli; cls:TestInterface(5m)
- TestLinux.py | 7.8K 208L | cli; cls:_FakeProc(2m),TestLinux(8m)
- TestMacOs.py | 8.1K 226L | cli; cls:_FakeProc(2m),TestMacOs(8m)
- TestPolicy.py | 4.5K 119L | cli; cls:TestPolicy(6m)
- TestResult.py | 2.6K 82L | cli; cls:TestResult(4m)
- TestWindows.py | 8.6K 235L | cli; cls:_FakeProc(2m),_FakeKernel32(6m),+1

## core/tests/python/mxy/core/token (6 files, 45.7K)
- TestCountTokensCli.py | 10.7K 296L | cli; cls:_FakePipeStream(1m),_FakeTtyStream(1m),+5
- TestGenAiTokenAdapter.py | 4.5K 127L | cli; cls:_FakeCountResponse(0m),_FakeModelsApi(1m),+2
- TestLocalTokenizerAdapter.py | 8.0K 221L | cli; cls:_FakeSpm(2m),_FakeHfEncoding(0m),+5
- TestModelRegistry.py | 6.1K 139L | cli; cls:TestModelRegistry(9m)
- TestMultiModelTokenCounter.py | 10.1K 263L | cli; cls:_StubHfEncoding(0m),_StubHfTokenizer(1m),+5
- TestTokenResult.py | 6.2K 155L | cli; cls:TestTokenResult(10m)

## core/tests/python/mxy/core/web (6 files, 63.9K)
- TestBlobStoreAdapter.py | 8.9K 219L | cli; cls:TestBlobStoreAdapter(7m)
- TestBorgWebServer.py | 17.8K 460L | cli; cls:TestBorgWebServer(8m)
- TestCloudRunPortalDeployer.py | 7.8K 198L | cli; cls:TestCloudRunPortalDeployer(6m)
- TestOidcAndMagicLinkAuth.py | 13.8K 334L | cli; cls:TestOidcAndMagicLinkAuth(10m)
- TestPortalBundlePublisher.py | 8.6K 216L | cli; cls:TestPortalBundlePublisher(6m)
- TestRolePolicyEngine.py | 7.0K 176L | cli; cls:TestRolePolicyEngine(7m)

## core/tests/python/mxy/core/workspace (24 files, 309.6K)
- __init__.py | 1003B 27L
- TestAtomicFileWriter.py | 4.1K 115L | cli; cls:TestAtomicFileWriter(3m)
- TestBacktickPolicy.py | 5.9K 152L | cli; cls:TestBacktickPolicy(7m)
- TestBaseWorkspacePaths.py | 22.9K 543L | cli; cls:TestBaseWorkspacePaths(17m)
- TestCliWrapperCatalog.py | 6.9K 148L | cli; cls:TestCliWrapperCatalog(7m)
- TestCodemodStyle.py | 11.2K 277L | cli; cls:TestCodemodStyle(7m)
- TestDependencyHygieneVerifier.py | 7.2K 174L | cli; cls:TestDependencyHygieneVerifier(10m)
- TestGeminiTokenCounter.py | 13.3K 339L | cli; cls:_FakeEncoded(0m),_FakeRustTokenizer(3m),+1
- TestLocalOverlayLinker.py | 9.7K 237L | cli; cls:TestLocalOverlayLinker(6m)
- TestLocalOverlayResolver.py | 6.4K 160L | cli; cls:TestLocalOverlayResolver(4m)
- TestNamespaceCodemod.py | 12.5K 277L | cli; cls:TestNamespaceCodemod(7m)
- TestPackageExports.py | 15.5K 372L | cli; cls:TestPackageExports(9m)
- TestProjectPromptRegistry.py | 26.4K 624L | cli; cls:TestProjectPromptRegistry(13m)
- TestProjectVersionManager.py | 11.0K 248L | cli; cls:TestProjectVersionManager(6m)
- TestPromptDryVerifier.py | 12.4K 275L | cli; cls:TestPromptDryVerifier(7m)
- TestPromptLoader.py | 8.6K 209L | cli; cls:TestPromptLoader(5m)
- TestPromptSyncEngine.py | 11.4K 290L | cli; cls:TestPromptSyncEngine(7m)
- TestPublicLeakAuditor.py | 10.1K 226L | cli; cls:TestPublicLeakAuditor(5m)
- TestRepoManifest.py | 27.0K 638L | cli; cls:TestRepoManifest(14m)
- TestStage6Cutover.py | 18.0K 416L | cli; cls:TestStage6Cutover(10m)
- TestVendorSyncEngine.py | 19.1K 469L | cli; cls:TestVendorSyncEngine(9m)
- TestVenvSyncEngine.py | 10.5K 284L | cli; cls:TestVenvSyncEngine(11m)
- TestWorkspaceEnvInstaller.py | 32.6K 737L | cli; cls:TestWorkspaceEnvInstaller(14m)
- TestWorkspaceStagingCleaner.py | 6.2K 150L | cli; cls:TestWorkspaceStagingCleaner(6m)
