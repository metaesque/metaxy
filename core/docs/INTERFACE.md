# core Project Interface Index

Auto-generated interface index. Attach alongside CLI scripts or WORKSPACE_INTERFACE.md
so AI collaborators can pinpoint exact class files before requesting source.

## 1. CLI Entrypoints (bin/)

- See core/docs/CLI.md and WORKSPACE_CLI.md for CLI flags, subcommands, and Make targets.
- Entrypoints (8): codemod_style.py, count_tokens.py, fill_pdf.py, init_mail_credentials.py, install_workspace_env.py, mxy_repos.py, sync_prompts.py, sync_vendor.py

## 2. Python Library Classes (lib/python/mxy/)

### core/lib/python/mxy/core/archive/CasArchiveStore.py (580 lines, 23,215 bytes | Test: OK (core/tests/python/mxy/core/archive/TestCasArchiveStore.py))

- Summary: SHA-256 content-addressable archive store with .jsonl provenance and relative symlinks.
- WMC Imports: mxy.core (workspace)
- Class CasArchiveStore - Manages read-only SHA-256 CAS blobs, .jsonl provenance sidecars, and relative symlinks.
  - __init__(self, archive_root: Optional[str | Path] = None, link_gateway: Optional[str | Path] = None, projects_root: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None) -> None - Resolve CAS archive_root and optional single-indirection link_gateway.
  - formatLexicalRel(self, target_path: str | Path) -> str - Format target_path relative to projects_root without dereferencing leaf.
  - computeBytesDigests(data: bytes) -> Tuple[str, str, int] - Compute (sha256_hex, md5_hex, size_bytes) for an in-memory buffer.
  - computeFileDigests(cls, file_path: Path, chunk_size: int = STREAM_CHUNK_BYTES) -> Tuple[str, str, int] - Stream file_path in O(1) RAM and return (sha256, md5, size_bytes).
  - extractCleanFilenameExt(cls, filename: str) -> str - Extract lowercase extension while ignoring Takeout -<16hex> tokens.
  - stripTakeoutToken(cls, filename: str) -> Tuple[str, str] - Strip Takeout '-<16hex>[_<dup>]'; return (logical_name, token_16hex).
  - sniffCanonicalExtension(cls, head_bytes: bytes, preferred_name: str = '', fallback_name: str = '') -> str - Determine canonical '.ext' from magic bytes, preferred name, and UTF-8.
  - shardDir(self, sha256: str) -> Path - Return 3-hex-character shard directory under archive_root.
  - blobPath(self, sha256: str, canonical_ext: str = '') -> Path - Return canonical blob path <archive_root>/<sha[:3]>/<sha><ext>.
  - sidecarPathForBlob(blob_path: Path) -> Path - Return hidden append-only provenance JSONL sidecar path for blob_path.
  - findExistingBlob(self, sha256: str) -> Optional[Path] - Locate an already-archived blob for sha256 in its shard directory.
  - ensureLinkGateway(self, gateway_path: Optional[str | Path] = None, prefer_relative: bool = False) -> Path - Ensure gateway_path is a symlink pointing to self.archive_root.
  - readProvenance(self, blob_path: Path) -> List[CasProvenanceEntry] - Read all CasProvenanceEntry records from blob_path's .jsonl sidecar.
  - recordProvenance(self, blob_path: Path, entry: CasProvenanceEntry) -> bool - Append entry to blob_path's .jsonl sidecar if its dedupKey is absent.
  - storeBytes(self, data: bytes, preferred_name: str = '', provenance_meta: Optional[Mapping[str, Any]] = None) -> Dict[str, Any] - Store an in-memory byte payload in CAS with mode 0444 and provenance.
  - computeSymlinkTarget(self, source_lexical: Path, dest_blob: Path, link_gateway: Optional[str | Path] = None) -> str - Compute relative POSIX symlink target from source_lexical.parent.
  - archiveAndLinkFile(self, source_path: str | Path, preferred_name: str = '', source_kind: str = 'google_takeout', account: str = '', snapshot_id: str = '', rel_path: str = '', logical_name: str = '', turn_token: str = '', extra: Optional[Mapping[str, Any]] = None, link_gateway: Optional[str | Path] = None, dry_run: bool = False) -> Dict[str, Any] - Archive source_path into CAS, log provenance, and swap with a symlink.

### core/lib/python/mxy/core/archive/CasContentSniffer.py (337 lines, 10,520 bytes | Test: OK (core/tests/python/mxy/core/archive/TestCasContentSniffer.py))

- Summary: Digest, Takeout token, and magic-byte/UTF-8 extension sniffer for CAS.
- Class CasContentSniffer - Computes streaming digests, strips Takeout tokens, and sniffs file exts.
  - computeBytesDigests(data: bytes) -> Tuple[str, str, int] - Compute (sha256_hex, md5_hex, size_bytes) for an in-memory buffer.
  - computeFileDigests(cls, file_path: Path, chunk_size: int = STREAM_CHUNK_BYTES) -> Tuple[str, str, int] - Stream file_path in O(1) RAM and return (sha256, md5, size_bytes).
  - extractCleanFilenameExt(cls, filename: str) -> str - Extract lowercase extension while ignoring Takeout -<16hex> tokens.
  - stripTakeoutToken(cls, filename: str) -> Tuple[str, str] - Strip Takeout '-<16hex>[_<dup>]'; return (logical_name, token).
  - sniffCanonicalExtension(cls, head_bytes: bytes, preferred_name: str = '', fallback_name: str = '') -> str - Determine canonical '.ext' from magic bytes, names, and UTF-8.

### core/lib/python/mxy/core/archive/CasProvenanceEntry.py (147 lines, 5,898 bytes | Test: OK (core/tests/python/mxy/core/archive/TestCasProvenanceEntry.py))

- Summary: Immutable provenance sidecar record for mxy.core.archive CAS blobs.
- Class CasProvenanceEntry - Represents one append-only provenance event in a .jsonl sidecar.
  - __init__(self, sha256: str, md5: str, size_bytes: int, canonical_ext: str = '', source_kind: str = 'google_takeout', account: str = '', snapshot_id: str = '', rel_path: str = '', original_name: str = '', logical_name: str = '', turn_token: str = '', ingested_at: Optional[str] = None, extra: Optional[Mapping[str, Any]] = None) -> None - Validate digests and initialize provenance metadata.
  - utcNowIso() -> str - Return current UTC timestamp formatted as YYYY-MM-DDTHH:MM:SSZ.
  - normalizeExt(cls, raw_ext: str) -> str - Normalize a file suffix to lowercase '.ext' or empty string.
  - dedupKey(self) -> Tuple[str, str, str, str] - Return idempotency tuple preventing duplicate sidecar entries.
  - toDict(self) -> Dict[str, Any] - Serialize provenance entry to an ordered JSON-compatible dict.
  - toJsonlLine(self) -> str - Serialize entry as a compact single-line JSON string.
  - fromDict(cls, raw: Mapping[str, Any]) -> 'CasProvenanceEntry' - Hydrate CasProvenanceEntry from a parsed JSON dictionary.
  - fromJsonlLine(cls, line: str) -> 'CasProvenanceEntry' - Parse a single JSONL line into a CasProvenanceEntry.

### core/lib/python/mxy/core/harness/AcpDriver.py (277 lines, 10,424 bytes | Test: OK (core/tests/python/mxy/core/harness/TestAcpDriver.py))

- Summary: ACP v1 stdio JSON-RPC 2.0 execution driver for unmodified CLI agents.
- Class AcpDriver - Drives ACP v1 JSON-RPC 2.0 stdio sessions with bounded timeouts.
  - __init__(self, popen_fn: Optional[PopenFn] = None, which_fn: Optional[WhichFn] = None, clock_fn: Optional[ClockFn] = None) -> None - Bind injectable subprocess, binary lookup, and monotonic clock seams.
  - buildCommand(self, request: Mapping[str, Any], binary_path: Optional[str] = None) -> List[str] - Build unmodified ACP v1 stdio command argv for the target provider.
  - encodeRpc(cls, method: str, params: Optional[Mapping[str, Any]] = None, req_id: Optional[int] = None) -> str - Serialize one newline-delimited JSON-RPC 2.0 message.
  - parseRpcLine(cls, raw_line: str) -> Optional[Dict[str, Any]] - Parse one stdout line as a JSON-RPC object, returning None if noise.
  - run(self, request: Mapping[str, Any]) -> Dict[str, Any] - Run one bounded ACP v1 stdio task and return a canonical result.

### core/lib/python/mxy/core/harness/HarnessRunner.py (85 lines, 3,593 bytes | Test: OK (core/tests/python/mxy/core/harness/TestHarnessRunner.py))

- Summary: Vendor-neutral execution harness orchestrating drivers and verifiers.
- Class HarnessRunner - Coordinates provider readiness, transport dispatch, and post-run checks.
  - __init__(self, projects_root: Optional[str | Path] = None, which_fn: Optional[WhichFn] = None, acp_driver: Optional[AcpDriver] = None, print_driver: Optional[PrintDriver] = None, farm_driver: Optional[LocalFarmDriver] = None, verifier: Optional[PostRunVerifier] = None) -> None - Bind workspace root, transport drivers, and post-run verifier seams.
  - listProviders(self) -> List[Dict[str, Any]] - Return readiness rows for all CLI and local-farm providers.
  - doctor(self) -> Dict[str, Any] - Return aggregate provider readiness and local-farm diagnostic report.
  - runTask(self, request: Mapping[str, Any]) -> Dict[str, Any] - Normalize request, execute driver, and optionally run PostRunVerifier.

### core/lib/python/mxy/core/harness/HarnessSpec.py (263 lines, 10,169 bytes | Test: OK (core/tests/python/mxy/core/harness/TestHarnessSpec.py))

- Summary: Vendor-neutral provider catalog, request normalization, and result schema.
- Class HarnessSpec - Defines provider specs, transport rules, and normalized harness I/O.
  - listProviders(cls) -> List[Dict[str, Any]] - Return sorted deep copies of all registered provider specs.
  - getProvider(cls, provider_id: str) -> Dict[str, Any] - Return a deep copy of the named provider spec or raise ValueError.
  - resolveBinary(cls, provider_id: str, transport: Optional[str] = None, which_fn: Optional[WhichFn] = None) -> Optional[str] - Resolve executable path for provider and transport via which_fn.
  - detectProviders(cls, which_fn: Optional[WhichFn] = None, farm_config: Optional[Mapping[str, Any]] = None) -> List[Dict[str, Any]] - Probe host binaries and farm config offline and return readiness rows.
  - normalizeRequest(cls, payload: Mapping[str, Any]) -> Dict[str, Any] - Validate and normalize a vendor-neutral harness task request dict.
  - buildResult(cls, provider: str, transport: str, ok: bool, output: str = '', exit_code: int = 0, duration_ms: int = 0, parsed_json: Optional[Any] = None, stderr: str = '', error: str = '', verification: Optional[Dict[str, Any]] = None, meta: Optional[Mapping[str, Any]] = None) -> Dict[str, Any] - Construct canonical JSON-serializable execution result payload.

### core/lib/python/mxy/core/harness/LocalFarmDriver.py (694 lines, 29,160 bytes | Test: OK (core/tests/python/mxy/core/harness/TestLocalFarmDriver.py))

- Summary: Local-farm LiteLLM driver with agentic SDK and stdlib urllib fallback.
- Class LocalFarmDriver - Executes tasks against local litellm-proxy via Agent SDK or OpenAI HTTP.
  - __init__(self, endpoint: Optional[str] = None, api_key: Optional[str] = None, default_model: str = DEFAULT_MODEL, sdk_loader: Optional[SdkLoader] = None, http_opener: Optional[HttpOpener] = None, clock_fn: Optional[ClockFn] = None, progress_fn: Optional[Callable[[str], None]] = None, relay_factory: Optional[RelayFactory] = None, heartbeat_sec: float = 15.0) -> None - Bind endpoint, secret key, and injectable SDK, HTTP, and relay seams.
  - isSdkAvailable(self) -> bool - Return True when google.antigravity LocalOpenAIAgentConfig loads.
  - describe(self) -> Dict[str, Any] - Return secret-free readiness metadata for HarnessSpec detection.
  - buildChatUrl(self) -> str - Return full OpenAI-compatible /chat/completions endpoint URL.
  - buildChatPayload(self, request: Mapping[str, Any]) -> Dict[str, Any] - Build OpenAI /v1/chat/completions JSON body from normalized request.
  - run(self, request: Mapping[str, Any]) -> Dict[str, Any] - Run one local_farm task via Agent SDK when available, else urllib HTTP.

### core/lib/python/mxy/core/harness/PostRunVerifier.py (249 lines, 10,024 bytes | Test: OK (core/tests/python/mxy/core/harness/TestPostRunVerifier.py))

- Summary: Post-run syntax, style/OO verifier hooks, and scoped test execution.
- Class PostRunVerifier - Runs syntax checks, optional workspace verifiers, and scoped tests.
  - __init__(self, projects_root: Optional[str | Path] = None, cmd_runner: Optional[CmdRunner] = None, which_fn: Optional[WhichFn] = None, python_exe: Optional[str] = None, timeout_sec: float = DEFAULT_TIMEOUT_SEC) -> None - Bind workspace root and injectable subprocess and binary seams.
  - checkPythonSyntax(self, rel_paths: Sequence[str]) -> Dict[str, Any] - Parse modified Python files via ast.parse and collect syntax errors.
  - checkJsSyntax(self, rel_paths: Sequence[str]) -> Dict[str, Any] - Validate modified JS files via node --check when node is on PATH.
  - checkWorkspaceVerifiers(self, rel_paths: Sequence[str]) -> Dict[str, Any] - Run discovered OrwStyle and OoGranularity verifiers on changed files.
  - runAffectedTests(self, rel_paths: Sequence[str], projects: Optional[Sequence[str]] = None) -> Dict[str, Any] - Run scoped tasks/bin/run_tests.py --affected --no-log via cmd_runner.
  - verifyAll(self, rel_paths: Sequence[str], run_tests: bool = True, projects: Optional[Sequence[str]] = None) -> Dict[str, Any] - Run syntax, optional workspace verifiers, and optional scoped tests.

### core/lib/python/mxy/core/harness/PrintDriver.py (570 lines, 22,232 bytes | Test: OK (core/tests/python/mxy/core/harness/TestPrintDriver.py))

- Summary: Headless single-turn JSON print driver for unmodified CLI coding agents.
- Class PrintDriver - Invokes agy, gemini, claude, and codex exec --json in single-turn mode.
  - __init__(self, cmd_runner: Optional[CmdRunner] = None, which_fn: Optional[WhichFn] = None, clock_fn: Optional[ClockFn] = None, popen_fn: Optional[Callable[..., Any]] = None, progress_fn: Optional[Callable[[str], None]] = None, heartbeat_sec: float = 15.0) -> None - Bind injectable subprocess, streaming, lookup, and clock seams.
  - buildCommand(self, request: Mapping[str, Any], binary_path: Optional[str] = None) -> List[str] - Construct provider-accurate headless print argv without vendor drift.
  - formatStreamEvent(cls, event: Mapping[str, Any], cwd: Optional[Path] = None) -> Optional[str] - Summarize one stream-json NDJSON event into a concise progress line.
  - parseJsonOutput(cls, stdout_text: str) -> Tuple[Optional[Any], str] - Parse single JSON or NDJSON stdout into (parsed_obj, extracted_text).
  - run(self, request: Mapping[str, Any]) -> Dict[str, Any] - Execute one headless JSON or stream-json print task and return result.

### core/lib/python/mxy/core/ledger/ByteWatermark.py (222 lines, 8,267 bytes | Test: OK (core/tests/python/mxy/core/ledger/TestByteWatermark.py))

- Summary: Atomic byte-offset watermark tracker with rotation and UTF-8 tailing.
- WMC Imports: mxy.core (platform)
- Class ByteWatermark - Tracks per-file byte offsets atomically with rotation detection.
  - __init__(self, state_path: str | Path, head_bytes: int = DEFAULT_HEAD_BYTES) -> None - Bind watermark JSON state file and head-hash prefix window.
  - loadAll(self) -> Dict[str, Dict[str, Any]] - Return a shallow copy of all persisted watermark entries.
  - getEntry(self, key: str) -> Optional[Dict[str, Any]] - Return persisted watermark entry dict for key, or None.
  - fingerprintFile(self, file_path: str | Path) -> Dict[str, Any] - Compute size, inode, device, mtime_ns, and head SHA-256 of file.
  - isRotated(self, entry: Optional[Mapping[str, Any]], fp: Mapping[str, Any], file_path: Optional[str | Path] = None) -> bool - Return True when file size, inode, device, or head prefix changed.
  - commitOffset(self, key: str, offset: int, file_path: Optional[str | Path] = None, fp: Optional[Mapping[str, Any]] = None) -> Dict[str, Any] - Atomically persist byte offset and file fingerprint for key.
  - reset(self, key: str) -> bool - Delete persisted watermark for key; return True if it existed.
  - readNewLines(self, file_path: str | Path, key: Optional[str] = None, commit: bool = True, max_lines: Optional[int] = None, include_partial: bool = False) -> Dict[str, Any] - Read incremental UTF-8 lines from saved offset with rotation check.

### core/lib/python/mxy/core/ledger/CasBlobStore.py (177 lines, 6,364 bytes | Test: OK (core/tests/python/mxy/core/ledger/TestCasBlobStore.py))

- Summary: Symlink-free cross-OS SHA-256 content-addressed blob store.
- WMC Imports: mxy.core (platform)
- Class CasBlobStore - Stores and verifies immutable SHA-256 blobs in sharded directories.
  - __init__(self, root_dir: str | Path, read_only: bool = True) -> None - Initialize CAS store anchored at root_dir with optional 0444 mode.
  - computeSha256(data: bytes) -> str - Return 64-char lowercase hex SHA-256 digest of bytes data.
  - computeFileSha256(cls, file_path: str | Path, chunk_size: int = STREAM_CHUNK_BYTES) -> Tuple[str, int] - Stream file_path in O(1) RAM and return (sha256_hex, size_bytes).
  - normalizeExt(cls, ext: str = '') -> str - Normalize an optional file extension to lowercase '.ext' or ''.
  - blobPath(self, sha256: str, ext: str = '') -> Path - Return canonical sharded path <root>/<sha[:2]>/<sha><ext>.
  - exists(self, sha256: str, ext: str = '') -> bool - Return True when the sharded blob file exists on disk.
  - putBytes(self, data: bytes, ext: str = '') -> Dict[str, Any] - Store raw bytes idempotently and return blob metadata dict.
  - putText(self, text: str, ext: str = '.txt', normalize_newlines: bool = True) -> Dict[str, Any] - Encode UTF-8 text (optionally LF-normalized) and store in CAS.
  - putFile(self, source_path: str | Path, ext: Optional[str] = None) -> Dict[str, Any] - Hash and copy source_path into CAS without creating symlinks.
  - getBytes(self, sha256: str, ext: str = '', verify_digest: bool = False) -> bytes - Read raw bytes for sha256; optionally verify stored digest.
  - getText(self, sha256: str, ext: str = '.txt', errors: str = 'replace', verify_digest: bool = False) -> str - Read and decode a UTF-8 text blob from CAS.
  - verify(self, sha256: str, ext: str = '') -> bool - Return True when blob exists on disk and matches sha256 digest.

### core/lib/python/mxy/core/ledger/DwellSynthesizer.py (727 lines, 26,082 bytes | Test: OK (core/tests/python/mxy/core/ledger/TestDwellSynthesizer.py))

- Summary: Domain-agnostic bounded idle-clamped dwell interval synthesizer.
- Class DwellSynthesizer - Synthesizes bounded, non-overlapping dwell intervals and points.
  - normEventType(cls, raw_event: Any) -> str - Normalize raw domain event type strings into canonical transitions.
  - dedupRecords(cls, records: Iterable[Mapping[str, Any]]) -> List[Dict[str, Any]] - Deduplicate and chronologically sort raw transition records.
  - clampIntervals(cls, events: Sequence[Mapping[str, Any]], event_kind: Optional[str] = None) -> List[Dict[str, Any]] - Clamp overlapping same-host intervals monotonically per host.
  - synthesize(cls, records: Iterable[Mapping[str, Any]], idle_cap_sec: float = DEFAULT_IDLE_CAP_SEC, event_kind: str = DEFAULT_KIND) -> List[Dict[str, Any]] - Synthesize bounded, non-overlapping dwell intervals and points.
  - summarizeDwell(cls, events: Sequence[Mapping[str, Any]], top_n: int = 10, group_keys: Sequence[str] = DEFAULT_GROUP_KEYS) -> Dict[str, Any] - Aggregate dwell seconds, ticks, host totals, and bucket rollups.
  - toLedgerRecords(cls, events: Iterable[Mapping[str, Any]], source: str = 'dwell') -> List[LedgerRecord] - Convert synthesized dwell dictionaries into LedgerRecord objects.

### core/lib/python/mxy/core/ledger/EventLedger.py (230 lines, 8,547 bytes | Test: OK (core/tests/python/mxy/core/ledger/TestEventLedger.py))

- Summary: Daily YYYY-MM-DD .jsonl and .jsonl.gz partitioned event ledger.
- WMC Imports: mxy.core (platform)
- Class EventLedger - Persists, deduplicates, streams, and compresses daily event ledgers.
  - __init__(self, root_dir: str | Path) -> None - Bind daily ledger directory rooted at root_dir.
  - dayPath(self, date_ymd: str, compressed: bool = False) -> Path - Return path for YYYY-MM-DD.jsonl or YYYY-MM-DD.jsonl.gz.
  - listDays(self) -> List[str] - Return sorted unique YYYY-MM-DD partition keys present on disk.
  - append(self, record: LedgerRecord | Mapping[str, Any], dedup: bool = True) -> bool - Atomically append one record; return False if deduplicated.
  - appendBatch(self, records: Iterable[LedgerRecord | Mapping[str, Any]], dedup: bool = True) -> Dict[str, Any] - Atomically append records partitioned by UTC date_ymd.
  - iterRecords(self, start_date: Optional[str] = None, end_date: Optional[str] = None, kinds: Optional[Iterable[str]] = None, sources: Optional[Iterable[str]] = None, dedup: bool = True) -> Iterator[LedgerRecord] - Stream records across .jsonl and .jsonl.gz partitions by filter.
  - readDay(self, date_ymd: str, kinds: Optional[Iterable[str]] = None) -> List[LedgerRecord] - Return deduplicated list of LedgerRecord entries for one day.
  - compressDay(self, date_ymd: str, remove_plain: bool = True) -> Optional[Path] - Merge plain and gzipped day files atomically into YYYY-MM-DD.jsonl.gz.
  - countRecords(self, start_date: Optional[str] = None, end_date: Optional[str] = None, kinds: Optional[Iterable[str]] = None) -> int - Return count of matching deduplicated records in date range.

### core/lib/python/mxy/core/ledger/LedgerRecord.py (180 lines, 6,792 bytes | Test: OK (core/tests/python/mxy/core/ledger/TestLedgerRecord.py))

- Summary: Canonical domain-agnostic event ledger record and JSONL codec.
- Class LedgerRecord - Represents one immutable, content-identified event ledger entry.
  - __init__(self, ts_ms: int, kind: str, source: str = '', host: str = 'local', session_id: str = 'default', payload: Optional[Mapping[str, Any]] = None, date_ymd: Optional[str] = None, event_id: Optional[str] = None, schema_version: int = SCHEMA_VERSION) -> None - Initialize and validate a normalized ledger event record.
  - msToDateYmd(ts_ms: int) -> str - Convert non-negative UTC epoch milliseconds to YYYY-MM-DD.
  - computeEventId(ts_ms: int, kind: str, source: str = '', host: str = 'local', session_id: str = 'default', payload: Optional[Mapping[str, Any]] = None) -> str - Compute deterministic 24-hex SHA-256 event_id from core fields.
  - validate(self) -> None - Validate schema version, timestamp, date, kind, and payload.
  - toDict(self) -> Dict[str, Any] - Serialize record fields into a canonical JSON-safe dictionary.
  - toJsonLine(self) -> str - Serialize record into a single compact UTF-8 JSONL line.
  - fromDict(cls, data: Mapping[str, Any]) -> 'LedgerRecord' - Construct and validate a LedgerRecord from a mapping.
  - fromJsonLine(cls, line: str) -> 'LedgerRecord' - Parse a single JSONL line into a validated LedgerRecord.

### core/lib/python/mxy/core/log/Logger.py (150 lines, 5,239 bytes | Test: OK (core/tests/python/mxy/core/log/TestLogger.py))

- Summary: Idempotent stdlib logging wrapper for MetaClaw Python scripts and modules.
- Class _FlushingStreamHandler(logging.StreamHandler) - StreamHandler flushing every emitted record and resolving stderr lazily.
  - __init__(self, stream: Optional[TextIO] = None, json_mode: bool = False) -> None - Bind an explicit TextIO stream or lazy sys.stderr fallback.
  - emit(self, record: logging.LogRecord) -> None - Write and flush record to explicit stream or current sys.stderr.
- Class Logger - Configures flushed, duplicate-free stdlib logging.Logger instances.
  - resolveLevel(cls, level: LevelArg = logging.INFO) -> int - Resolve an integer or named stdlib logging level into an int.
  - buildFormatter(cls, fmt: Optional[str] = None, datefmt: Optional[str] = None) -> logging.Formatter - Construct a stdlib Formatter with concise default timestamp layout.
  - configureHandler(cls, logger: logging.Logger, stream: Optional[TextIO] = None, level: LevelArg = logging.INFO, fmt: Optional[str] = None, datefmt: Optional[str] = None, json_mode: bool = False) -> logging.StreamHandler - Idempotently attach or update the WMC flushing handler on logger.
  - getLogger(cls, name: str, level: LevelArg = logging.INFO, stream: Optional[TextIO] = None, fmt: Optional[str] = None, datefmt: Optional[str] = None, propagate: bool = False, json_mode: bool = False) -> logging.Logger - Return a configured stdlib logger without duplicate WMC handlers.
  - detachHandlers(cls, logger: logging.Logger) -> int - Remove and close all WMC-managed handlers attached to logger.

### core/lib/python/mxy/core/log/ProgressColumn.py (204 lines, 7,588 bytes | Test: OK (core/tests/python/mxy/core/log/TestProgressColumn.py))

- Summary: Declarative single-line column definition for columnar CLI and progress tables.
- Class ProgressColumn - Formats header, divider, and aligned cells for one columnar table column.
  - __init__(self, key: str, label: Optional[str] = None, width: int = DEFAULT_WIDTH, align: str = 'right', fmt: ColumnFormat = None, truncate_marker: str = DEFAULT_TRUNCATE_MARKER) -> None - Validate column key, label, width, align, formatter, and truncate marker.
  - sanitizeText(raw_text: Any) -> str - Strip backticks, em-dashes, and newlines into single-line safe text.
  - withWidth(self, width: int) -> 'ProgressColumn' - Return a copy of this column resized to width without mutating self.
  - formatHeader(self) -> str - Render the aligned single-line column header label.
  - formatDivider(self) -> str - Render the single-line hyphen underline matching column width.
  - formatValue(self, value: Any) -> str - Format a raw cell value via callable or format spec before alignment.
  - formatCell(self, value: Any) -> str - Format, sanitize, clamp, and align one data cell for this column.
  - indexColumn(cls, total: int = 0, zero_pad: bool = False, key: str = '#', label: str = '#') -> 'ProgressColumn' - Build the leading item-index column sized to max(3, len(str(total))).
  - uidColumn(cls, width: int = DEFAULT_UID_WIDTH, key: str = 'uid', label: str = 'uid') -> 'ProgressColumn' - Build a left-aligned identifier column defaulting to width 8.
  - counterColumn(cls, key: str, label: Optional[str] = None, width: int = DEFAULT_WIDTH, fmt: str = ',d') -> 'ProgressColumn' - Build a right-aligned numeric counter column.
  - elapsedColumn(cls, width: int = DEFAULT_SEC_WIDTH, key: str = 'sec', label: str = 'sec') -> 'ProgressColumn' - Build the trailing section-local integer elapsed seconds column.
  - coerce(cls, spec: Union['ProgressColumn', Mapping[str, Any], str], default_truncate_marker: str = DEFAULT_TRUNCATE_MARKER) -> 'ProgressColumn' - Coerce a ProgressColumn, mapping descriptor, or key string.

### core/lib/python/mxy/core/log/ProgressTable.py (227 lines, 8,658 bytes | Test: OK (core/tests/python/mxy/core/log/TestProgressTable.py))

- Summary: Customizable columnar loop progress table with section-local monotonic clock.
- Class ProgressTable - Emits aligned columnar loop progress tables with eager headers and heartbeats.
  - __init__(self, title: str, total: int, columns: Optional[Sequence[ColumnSpec]] = None, every: Optional[int] = None, heartbeat_sec: float = DEFAULT_HEARTBEAT_SEC, repeat_header_every: int = DEFAULT_REPEAT_HEADER_EVERY, stream: Optional[TextIO] = None, json_mode: bool = False, quiet: bool = False, clock: Optional[Callable[[], float]] = None, eager_header: bool = True) -> None - Bind section title, total count, columns, cadence, stream, and clock.
  - autoStepEvery(cls, total: int) -> int - Compute a clean 1-2-5 step cadence targeting ~20 emitted rows.
  - start(self) -> bool - Idempotently flush blank line, section title, headers, and divider.
  - elapsedSec(self) -> int - Return non-negative section-local integer elapsed seconds.
  - formatTitle(self) -> str - Format the section title line appending '(N total)' when absent.
  - formatHeaderLines(self) -> List[str] - Render the 1-line aligned column header and matching hyphen divider.
  - formatRow(self, values: Mapping[str, Any]) -> str - Render one aligned data row across all configured columns.
  - step(self, **values: Any) -> bool - Advance item counter by 1 and emit an aligned row when cadence hits.
  - note(self, msg: str) -> bool - Emit an interleaved sanitized warning or note and flag header reprint.

### core/lib/python/mxy/core/log/TextTable.py (233 lines, 9,140 bytes | Test: OK (core/tests/python/mxy/core/log/TestTextTable.py))

- Summary: General-purpose static and streaming ASCII/UTF-8 columnar CLI table renderer.
- Class TextTable - Renders aligned static or streaming CLI tables with '$' cell truncation.
  - __init__(self, columns: Sequence[ColumnSpec], title: Optional[str] = None, sep: str = DEFAULT_SEP, max_width: Optional[int] = None, show_header: bool = True, show_divider: bool = True, truncate_marker: str = DEFAULT_TRUNCATE_MARKER, stream: Optional[TextIO] = None, json_mode: bool = False, groups: Optional[Sequence[tuple[str, str, str]]] = None) -> None - Bind columns, separator, optional spanning groups, and output stream.
  - totalWidth(self) -> int - Return rendered single-line character width across columns and separators.
  - formatHeaderLines(self) -> List[str] - Render optional title, spanning group line, header, and divider.
  - formatRow(self, values: RowInput) -> str - Render one aligned data row from a key mapping or positional sequence.
  - renderLines(self, rows: Iterable[RowInput]) -> List[str] - Render header lines followed by all formatted data rows as a line list.
  - render(self, rows: Iterable[RowInput]) -> str - Render the complete table into a single newline-joined string.
  - writeHeader(self, stream: Optional[TextIO] = None) -> bool - Write and immediately flush title, header, and divider lines.
  - writeRow(self, values: RowInput, stream: Optional[TextIO] = None) -> str - Format, write, and immediately flush one streaming data row.
  - writeRows(self, rows: Iterable[RowInput], stream: Optional[TextIO] = None, include_header: bool = True) -> int - Stream header and rows with immediate flush per write; return row count.

### core/lib/python/mxy/core/mail/AccountConfig.py (360 lines, 14,249 bytes | Test: OK (core/tests/python/mxy/core/mail/TestAccountConfig.py))

- Summary: Multi-account IMAP configuration with 0600 credentials and env fallback.
- Class AccountConfig - Immutable multi-account IMAP settings with zero SMTP credentials.
  - __init__(self, account_id: str, email: str, display_name: str = '', imap_host: str = DEFAULT_IMAP_HOST, imap_port: int = DEFAULT_IMAP_PORT, drafts_mailbox: str = DEFAULT_DRAFTS_MAILBOX, all_mail_mailbox: str = DEFAULT_ALL_MAIL_MAILBOX, password_env: str = '', password: str = '') -> None - Initialize validated IMAP account settings with zero SMTP fields.
  - senderHeader(self) -> str - Format RFC 5322 From header using display_name when configured.
  - toRedactedDict(self) -> Dict[str, Any] - Serialize account metadata with password values strictly redacted.
  - resolvePassword(self, environ: Optional[Mapping[str, str]] = None, required: bool = True) -> str - Resolve IMAP app password: explicit env, 0600 file, then fallback.
  - defaultCredentialsPath(cls, home_dir: Optional[Path | str] = None, environ: Optional[Mapping[str, str]] = None) -> Path - Return configured or default ~/.config/mxy/mail_credentials.json.
  - checkPermissions(cred_path: Path, stat_fn: Optional[Callable[[Path], Any]] = None) -> int - Verify cred_path has owner-only 0600/0400 POSIX permissions.
  - fromDict(cls, account_id: str, raw: Mapping[str, Any]) -> 'AccountConfig' - Hydrate AccountConfig from a single account mapping.
  - listAccounts(cls, cred_path: Optional[Path | str] = None, home_dir: Optional[Path | str] = None, environ: Optional[Mapping[str, str]] = None, stat_fn: Optional[Callable[[Path], Any]] = None) -> List[str] - Return sorted account slugs declared in mail_credentials.json.
  - fromEnv(cls, account_id: str = 'env', environ: Optional[Mapping[str, str]] = None, user_envs: Sequence[str] = DEFAULT_USER_ENVS, password_envs: Sequence[str] = DEFAULT_PASSWORD_ENVS) -> 'AccountConfig' - Build AccountConfig from environment variables with zero defaults.
  - loadAccount(cls, account_id: Optional[str] = None, cred_path: Optional[Path | str] = None, home_dir: Optional[Path | str] = None, environ: Optional[Mapping[str, str]] = None, stat_fn: Optional[Callable[[Path], Any]] = None, fallback_env: bool = True) -> 'AccountConfig' - Load account_id from 0600 credentials file or fallback to env.
  - resolveForEmail(cls, email: str, cred_path: Optional[Path | str] = None, home_dir: Optional[Path | str] = None, environ: Optional[Mapping[str, str]] = None, stat_fn: Optional[Callable[[Path], Any]] = None, fallback_envs: Sequence[str] = DEFAULT_PASSWORD_ENVS) -> Tuple[Optional['AccountConfig'], str] - Resolve matching 0600 account by email, falling back to env vars.

### core/lib/python/mxy/core/mail/AttachmentReader.py (395 lines, 15,611 bytes | Test: OK (core/tests/python/mxy/core/mail/TestAttachmentReader.py))

- Summary: Attachment text/table extractor (PDF/DOCX/PPTX) and 16 KB sidecar writer.
- Class AttachmentReader - Extracts PDF, DOCX, PPTX, and text attachments with 16 KB sidecar gate.
  - __init__(self, cmd_runner: Optional[Callable[..., Any]] = None, which_fn: Optional[Callable[[str], Optional[str]]] = None, pdf_text_fn: Optional[Callable[[Path], str]] = None, inline_max_bytes: int = INLINE_MAX_BYTES) -> None - Bind optional subprocess, binary-lookup, PDF-text, and size seams.
  - extractDocx(cls, file_path: Path | str) -> str - Extract paragraphs, tables, headers, and footers from a DOCX file.
  - extractPptx(cls, file_path: Path | str) -> str - Extract ordered slide text, tables, and speaker notes from PPTX.
  - ocrPdf(self, file_path: Path | str) -> Tuple[str, Optional[str]] - Attempt local PDF OCR via ocrmypdf or pdftoppm+tesseract.
  - extractText(self, file_path: Path | str) -> Tuple[str, Dict[str, Any]] - Extract text or Markdown tables from file_path with metadata.
  - textDigest(raw_text: Any) -> str - Compute lowercase hex SHA-256 of line-normalized UTF-8 text.
  - sanitizeStem(raw_filename: str) -> str - Sanitize attachment filename into a safe sidecar stem.
  - shouldInline(cls, raw_text: Any, max_bytes: int = INLINE_MAX_BYTES) -> bool - Return True when UTF-8 byte length fits within inline threshold.
  - buildPreview(raw_text: str, max_lines: int = 12, max_chars: int = 900) -> str - Extract a deterministic head preview for oversized attachments.
  - formatExtraction(self, filename: str, raw_text: str, max_bytes: Optional[int] = None, sidecar_rel: str = '') -> Dict[str, Any] - Classify extracted text as inline or sidecar with head preview.
  - writeSidecar(self, out_dir: Path | str, filename: str, raw_text: str, meta: Optional[Mapping[str, Any]] = None, message_id: str = '') -> Dict[str, Any] - Atomically persist untruncated attachment text with SHA-256 check.

### core/lib/python/mxy/core/mail/CredentialsStore.py (316 lines, 12,272 bytes | Test: OK (core/tests/python/mxy/core/mail/TestCredentialsStore.py))

- Summary: 0600 multi-account IMAP credentials store with zero-SMTP enforcement.
- WMC Imports: mxy.core (platform)
- Class CredentialsStore - Manages 0600 ~/.config/mxy/mail_credentials.json with zero SMTP keys.
  - __init__(self, cred_path: Optional[Path | str] = None, home_dir: Optional[Path | str] = None, environ: Optional[Mapping[str, str]] = None, stat_fn: Optional[Callable[[Path], Any]] = None, chmod_fn: Optional[Callable[[Path, int], Any]] = None, imap_factory: Optional[Callable[[], Any]] = None) -> None - Bind credentials path, environment, filesystem, and IMAP seams.
  - credentialsPath(self) -> Path - Return resolved path to mail_credentials.json.
  - loadRaw(self, missing_ok: bool = True) -> Dict[str, Any] - Load and validate 0600 mail_credentials.json without SMTP keys.
  - saveRaw(self, payload: Mapping[str, Any]) -> Path - Persist validated credentials atomically with 0700 dir and 0600.
  - initAccount(self, account_id: str, email: str, display_name: str = '', imap_host: str = AccountConfig.DEFAULT_IMAP_HOST, imap_port: int = AccountConfig.DEFAULT_IMAP_PORT, drafts_mailbox: str = AccountConfig.DEFAULT_DRAFTS_MAILBOX, all_mail_mailbox: str = AccountConfig.DEFAULT_ALL_MAIL_MAILBOX, password_env: str = '', password: str = '', set_default: bool = False) -> Dict[str, Any] - Upsert one validated IMAP account and return redacted metadata.
  - removeAccount(self, account_id: str) -> Dict[str, Any] - Remove account_id from mail_credentials.json and update default.
  - listAccounts(self) -> List[Dict[str, Any]] - Return redacted metadata dicts for all configured accounts.
  - verifyFile(self, account_id: Optional[str] = None, check_imap: bool = False, sample_limit: int = 5) -> Dict[str, Any] - Verify 0600 permissions, zero SMTP keys, and optional IMAP login.

### core/lib/python/mxy/core/mail/ImapClient.py (511 lines, 18,380 bytes | Test: OK (core/tests/python/mxy/core/mail/TestImapClient.py))

- Summary: Read-only Gmail IMAP fetcher and append-only Drafts stager.
- Class ImapClient - Read-only IMAP search/fetch and append-only Drafts client.
  - __init__(self, account: Optional[AccountConfig] = None, imap_factory: Optional[Callable[[], Any]] = None, mailbox: Optional[str] = None, fallback_dir: Optional[Path | str] = None, clock_fn: Callable[[], float] = time.time, quote_mailbox: bool = True, imap_cls: Any = imaplib.IMAP4_SSL, ssl_context_factory: Callable[[], ssl.SSLContext] = ssl.create_default_context, environ: Optional[Mapping[str, str]] = None) -> None - Bind optional AccountConfig, IMAP factory, Drafts box, and seams.
  - connect(self) -> Any - Open an authenticated IMAP4_SSL session via factory or AccountConfig.
  - safeLogout(imap: Any) -> None - Close an IMAP session cleanly without raising teardown errors.
  - quoteRaw(gm_query: str) -> str - Escape backslashes and double quotes for IMAP X-GM-RAW queries.
  - selectMailbox(cls, imap: Any, mailbox: str, readonly: bool = True) -> Tuple[bool, Optional[str]] - Select an IMAP mailbox and return (ok, uidvalidity_str).
  - searchRaw(cls, imap: Any, gm_query: str, mailbox: Optional[str] = None) -> List[bytes] - Search selected or specified mailbox via Gmail X-GM-RAW query.
  - fetchHeaders(cls, imap: Any, uids: Sequence[Union[bytes, str]], extra_headers: Optional[Sequence[str]] = None, chunk_size: int = DEFAULT_CHUNK_SIZE) -> List[Dict[str, Any]] - Bulk-fetch X-GM-THRID and routing headers for UID sequences.
  - indexHeaders(cls, imap: Any, mailbox: str, gm_query: str, extra_headers: Optional[Sequence[str]] = None, chunk_size: int = DEFAULT_CHUNK_SIZE) -> List[Dict[str, Any]] - Select mailbox readonly, run X-GM-RAW search, and fetch headers.
  - threadIdsForUids(cls, imap: Any, uids: Sequence[Union[bytes, str]], mailbox: Optional[str] = None, chunk_size: int = DEFAULT_CHUNK_SIZE) -> List[str] - Fetch deduplicated X-GM-THRID strings for UIDs in bounded chunks.
  - fetchRawMessages(cls, imap: Any, uids: Sequence[Union[bytes, str]], chunk_size: int = 25) -> Dict[str, bytes] - Fetch raw RFC 822 message bytes keyed by UID string using PEEK.
  - ensureLabel(cls, imap: Any, label_name: str) -> None - Create a Gmail label via IMAP if it does not already exist.
  - applyLabel(cls, imap: Any, mailbox: str, uids: Sequence[Union[bytes, str]], label_name: str, chunk_size: int = DEFAULT_CHUNK_SIZE) -> int - Apply +X-GM-LABELS to UIDs in chunks and restore readonly mode.
  - serializeMessage(cls, msg: Union[EmailMessage, bytes]) -> bytes - Serialize EmailMessage with unfolded policy or pass through bytes.
  - stageEml(self, msg: Union[EmailMessage, bytes], slug: str = 'draft', out_dir: Optional[Path | str] = None) -> Dict[str, Any] - Atomically persist raw RFC 5322 MIME bytes to a local .eml file.
  - appendImap(self, msg: Union[EmailMessage, bytes], imap: Optional[Any] = None, mailbox: Optional[str] = None) -> Dict[str, Any] - Append MIME draft into IMAP Drafts without sending or expunging.
  - stageDraft(self, msg: Union[EmailMessage, bytes], imap: Optional[Any] = None, slug: str = 'draft', fallback_dir: Optional[Path | str] = None, allow_fallback: bool = True, mailbox: Optional[str] = None) -> Dict[str, Any] - Append to IMAP Drafts, falling back to local .eml when offline.

### core/lib/python/mxy/core/mail/MimeCodec.py (719 lines, 27,572 bytes | Test: OK (core/tests/python/mxy/core/mail/TestMimeCodec.py))

- Summary: Multipart plain-text/HTML email compiler, MIME DTO, and threading helper.
- Class MimeCodec - Compiles Gmail-safe HTML, unfolded RFC 5322 MIME, and reply headers.
  - __init__(self, sender_email: str = '', signature_exact_matches: Optional[Sequence[str]] = None, signature_prefix_matches: Optional[Sequence[str]] = None, ref_labels: Optional[Sequence[str]] = None) -> None - Configure optional sender email, signature markers, and ref labels.
  - escapeMdCell(val: Any) -> str - Escape pipe and newline characters for Markdown table cells.
  - sanitizeProse(md_body: str) -> str - Strip inline backticks and normalize em/en-dashes to hyphens.
  - stripMd(cls, md_body: str) -> str - Sanitize outbound prose and strip Markdown headings and bolding.
  - formatInlineMd(escaped_text: str) -> str - Convert **bold** spans to strong tags on HTML-escaped text.
  - classifyListLine(raw_line: str) -> Optional[Tuple[int, str, str]] - Return (level, 'ul'|'ol', item_text) for list lines, or None.
  - markdownToHtml(self, md_body: str) -> str - Convert Markdown prose into Gmail-safe HTML with lists and tables.
  - parseEmails(cls, raw_val: Any) -> List[str] - Extract deduplicated lowercase email addresses from raw input.
  - parseDomains(cls, raw_domains: Any, excluded_domains: Optional[Sequence[str]] = None) -> List[str] - Extract non-consumer corporate domains from a string or iterable.
  - mergeCc(cls, base_cc: Any, extra_cc_list: Any, exclude_addrs: Sequence[str], sender_email: str = '') -> str - Combine base CC and extra CC excluding To, bad, and self.
  - serializeMime(cls, msg: EmailMessage) -> bytes - Serialize EmailMessage with max_line_length 998 for clean headers.
  - buildMessage(cls, spec: Mapping[str, Any], clock_fn: Callable[[], float] = time.time) -> EmailMessage - Build unfolded RFC 5322 multipart EmailMessage from a plain DTO.
  - ensureRePrefix(subject_str: str) -> str - Ensure subject_str begins with Re: without duplicating prefixes.
  - normalizeReplySpec(cls, msgs: Sequence[Mapping[str, Any]], fallback_subject: str = '', subject_override: Optional[object] = None, fork_label: str = '', noise_directions: Sequence[str] = ('BOUNCE_DSN', 'VENDOR_OOO')) -> Dict[str, Optional[str]] - Normalize campaign-agnostic subject, In-Reply-To, and References.
  - isForeignTo(outbound_to: Sequence[str], sender_email: str, allowed_addrs: Sequence[str] = (), allowed_domains: Sequence[str] = (), primary_set: Optional[Sequence[str]] = None) -> bool - Return True when outbound To spans foreign or multiple domains.
  - normalizeReplyTargets(cls, last_msg: Optional[Mapping[str, Any]], sender_email: str, fallback_to: Any, base_cc: Any = (), extra_cc: Any = (), excluded_addrs: Sequence[str] = (), allowed_addrs: Sequence[str] = (), allowed_domains: Sequence[str] = (), to_override: Optional[object] = None, burst_msgs: Optional[Sequence[Mapping[str, Any]]] = None) -> Tuple[str, str] - Compute campaign-agnostic leak-safe (To, Cc) headers from DTOs.

### core/lib/python/mxy/core/mail/OpsecGuard.py (169 lines, 5,933 bytes | Test: OK (core/tests/python/mxy/core/mail/TestOpsecGuard.py))

- Summary: Outbound forbidden-substring guard and inbound OTP/token redactor.
- Class OpsecGuard - Enforces strictest-union outbound OPSEC and redacts inbound tokens.
  - unionForbidden(cls, *term_groups: Optional[Sequence[str]]) -> Tuple[str, ...] - Compute deduplicated strictest-union tuple of forbidden substrings.
  - findViolations(cls, forbidden: Sequence[str], subject: str = '', plain_body: str = '', html_body: str = '', extra_fields: Optional[Mapping[str, str]] = None) -> List[Tuple[str, str]] - Return (field_name, term) pairs for forbidden outbound matches.
  - checkOutbound(cls, forbidden: Sequence[str], subject: str = '', plain_body: str = '', html_body: str = '', context_label: str = '', scope_label: str = '', extra_fields: Optional[Mapping[str, str]] = None) -> None - Raise ValueError when outbound text matches any forbidden term.
  - redactTokens(cls, text: str) -> Tuple[str, List[Dict[str, Any]]] - Redact inbound OTPs, JWTs, Bearer tokens, and magic-link params.
  - redactMessage(cls, parsed_msg: Mapping[str, Any], fields: Sequence[str] = ('subject', 'plain_body', 'full_body', 'delta_body', 'html_body')) -> Dict[str, Any] - Return shallow copy of parsed_msg with inbound tokens redacted.

### core/lib/python/mxy/core/mail/ThreadCleaner.py (544 lines, 20,656 bytes | Test: OK (core/tests/python/mxy/core/mail/TestThreadCleaner.py))

- Summary: RFC 822 parser, DSN bounce and OOO detector, and inline-safe quote stripper.
- Class ThreadCleaner - Parses RFC 822 emails, detects DSN/OOO noise, and strips quote footers.
  - __init__(self, self_addrs: Optional[Sequence[str]] = None, attachment_reader: Optional[Any] = None, redact_tokens: bool = False) -> None - Bind optional self addresses, attachment reader, and redaction.
  - hasInlineCue(cls, top_text: str) -> bool - Return True when top_text announces inline answers in quoted text.
  - stripQuoted(cls, text: str) -> str - Strip terminal quoted footers while preserving inline replies.
  - extractBody(cls, msg: email.message.EmailMessage) -> Tuple[str, str] - Extract (plain_body, html_body) from an RFC 822 EmailMessage.
  - detectBounceDsn(cls, msg: email.message.EmailMessage, from_hdr: str, subj_hdr: str, full_body: str, self_addrs: Optional[Sequence[str]] = None, header_keys: Sequence[str] = ('X-WMC-Project', 'X-WMC-RFQ-Key', 'X-HCIP-RFQ-Key')) -> Dict[str, Any] - Inspect MIME message for DSN bounce status, recipients, and headers.
  - isVacationOoo(cls, msg: email.message.EmailMessage, from_hdr: str, subj_hdr: str, delta_body: str, has_atts: bool = False, self_addrs: Optional[Sequence[str]] = None) -> bool - Return True when message is a pure vacation OOO without referrals.
  - parseMessage(self, raw_bytes: bytes, att_cache_dir: Optional[Path | str] = None, redact_tokens: Optional[bool] = None) -> Dict[str, Any] - Parse raw RFC 822 bytes into a normalized, cleaned message dict.

### core/lib/python/mxy/core/pdf/PdfDocumentReader.py (332 lines, 12,070 bytes | Test: OK (core/tests/python/mxy/core/pdf/TestPdfDocumentReader.py))

- Summary: pypdf-powered PDF layout inspector for text, underlines, and checkboxes.
- Class PdfDocumentReader - Extracts page boxes, AcroForm fields, text lines, rules, and boxes.
  - __init__(self, pdf_bytes: bytes) -> None - Validate %PDF- header and initialize an in-memory pypdf PdfReader.
  - pageCount(self) -> int - Return total number of pages in the PDF.
  - getAcroformFields(self) -> dict[str, Any] - Return simplified AcroForm field name to value and type mapping.
  - getPages(self) -> list[dict[str, Any]] - Return ordered page descriptors with 1-based numbers and MediaBoxes.
  - extractPageLayout(self, page_number: int) -> dict[str, Any] - Extract merged text lines, underlines, and checkboxes for a page.

### core/lib/python/mxy/core/pdf/PdfFontMetrics.py (252 lines, 8,970 bytes | Test: OK (core/tests/python/mxy/core/pdf/TestPdfFontMetrics.py))

- Summary: Exact Helvetica AFM width metrics, WinAnsi encoding, and slot wrapping.
- Class PdfFontMetrics - Provides Type1 Helvetica AFM character metrics and slot wrapping.
  - toWinansiBytes(cls, text: str) -> bytes - Encode Unicode text into single-byte WinAnsi bytes with fallbacks.
  - escapePdfLiteral(cls, text: str) -> str - Format Unicode text as an escaped PDF literal string '(...)'.
  - charWidthEm(cls, ch: str, bold: bool = False) -> float - Return exact AFM advance width in em units for Helvetica.
  - measureTextPt(cls, text: str, font_size: float, bold: bool = False) -> float - Measure rendered Helvetica string width in PDF points.
  - wrapText(cls, text: str, max_width_pt: float, font_size: float, bold: bool = False) -> list[str] - Word-wrap text across uniform-width lines of max_width_pt points.
  - fitIntoSlots(cls, text: str, slots: list[dict[str, float]], font_size: float, min_font_size: float = 7.6, bold: bool = False, overflow_suffix: str = ' (see Schedule)') -> tuple[float, list[tuple[float, float, str]]] - Pack text across stepped variable-width line slots.

### core/lib/python/mxy/core/pdf/PdfFormFiller.py (553 lines, 21,201 bytes | Test: OK (core/tests/python/mxy/core/pdf/TestPdfFormFiller.py))

- Summary: High-level pypdf form filler with values separation, signature matting, and schedules.
- Class PdfFormFiller - Applies JSON values, stepped underline overlays, checkmarks, signatures, and schedules.
  - __init__(self, pdf_bytes: bytes) -> None - Bind an in-memory PDF template via PdfDocumentReader.
  - fromFile(cls, pdf_path: Path | str) -> PdfFormFiller - Load a PDF template from disk.
  - loadSpecJson(spec_path: Path | str) -> dict[str, Any] - Parse a UTF-8 JSON form specification and attach _spec_dir.
  - inspectDocument(self) -> dict[str, Any] - Return page count, AcroForm map, text lines, rules, and boxes.
  - generateGridBytes(self, step: float = 25.0) -> bytes - Return PDF bytes with a coordinate ruler grid on every page.
  - fillFromSpec(self, spec: dict[str, Any]) -> bytes - Interpolate values and apply text, checkboxes, signatures, & pages.

### core/lib/python/mxy/core/pdf/PdfPageBuilder.py (116 lines, 4,332 bytes | Test: OK (core/tests/python/mxy/core/pdf/TestPdfPageBuilder.py))

- Summary: Constructs single-page pypdf PageObjects with Type1 fonts and SMask images.
- Class PdfPageBuilder - Wraps a PdfStreamPainter operator stream and RGBA images into a page.
  - buildStreamPage(cls, stream_bytes: bytes, width: float = 612.0, height: float = 792.0, images: list[dict[str, Any]] | None = None) -> PageObject - Create an in-memory pypdf PageObject with Helvetica and SMask XObjects.

### core/lib/python/mxy/core/pdf/PdfPngSignatureCodec.py (312 lines, 11,690 bytes | Test: OK (core/tests/python/mxy/core/pdf/TestPdfPngSignatureCodec.py))

- Summary: Pure-Python PNG decoder, paper alpha matter, trimmer, and SMask splitter.
- Class PdfPngSignatureCodec - Decodes PNG signatures, strips paper backgrounds, and splits SMask.
  - loadSignatureXobject(cls, png_path: Path | str, auto_transparent_bg: bool = True, auto_trim: bool = True) -> dict[str, object] - Load a PNG file and return width, height, RGB, and SMask bytes.
  - decodeSignatureBytes(cls, png_bytes: bytes, auto_transparent_bg: bool = True, auto_trim: bool = True) -> dict[str, object] - Decode PNG bytes into {width, height, rgb_bytes, alpha_bytes}.
  - fitBoxPreservingAspect(cls, img_w: int, img_h: int, max_width: float, max_height: float) -> tuple[float, float] - Scale (img_w, img_h) proportionally to fit inside max box points.

### core/lib/python/mxy/core/pdf/PdfStreamPainter.py (324 lines, 10,506 bytes | Test: OK (core/tests/python/mxy/core/pdf/TestPdfStreamPainter.py))

- Summary: Builds PDF page content streams for slotted text, checkmarks, and grids.
- Class PdfStreamPainter - Generates PDF graphics, image XObject placements, and text streams.
  - __init__(self) -> None - Initialize an isolated PDF graphics-state operator buffer.
  - drawText(self, text: str, x: float, y: float, font_size: float = 9.5, bold: bool = False, rgb: tuple[float, float, float] = (0.05, 0.16, 0.36)) -> None - Draw a single line of WinAnsi text at user-space coordinates.
  - drawSlottedText(self, text: str, slots: list[dict[str, float]], font_size: float = 9.0, min_font_size: float = 7.6, bold: bool = False, rgb: tuple[float, float, float] = (0.05, 0.16, 0.36)) -> float - Fit and draw text across variable-width line slots; return final y.
  - drawWrappedText(self, text: str, x: float, y_top: float, max_width: float, font_size: float = 9.0, line_height: float | None = None, bold: bool = False, max_lines: int | None = None, rgb: tuple[float, float, float] = (0.05, 0.16, 0.36)) -> float - Draw uniform-width wrapped text starting at y_top; return final y.
  - drawImage(self, xobject_name: str, x: float, y: float, w: float, h: float) -> None - Place an embedded PDF image XObject at (x, y) scaled to (w, h).
  - drawCheckmark(self, x: float, y: float, w: float = 9.0, h: float = 9.0, draw_frame: bool = False, rgb: tuple[float, float, float] = (0.03, 0.18, 0.44)) -> None - Draw a bold, high-contrast vector checkmark inside box (x, y, w, h).
  - drawFilledRect(self, x: float, y: float, w: float, h: float, rgb: tuple[float, float, float]) -> None - Draw a solid filled rectangle at (x, y, w, h).
  - drawRule(self, x0: float, y0: float, x1: float, y1: float, width: float = 0.6, rgb: tuple[float, float, float] = (0.72, 0.76, 0.82)) -> None - Draw a stroked line segment from (x0, y0) to (x1, y1).
  - drawCalibrationGrid(self, width: float = 612.0, height: float = 792.0, step: float = 25.0) -> None - Overlay a coordinate ruler grid for visual layout verification.
  - renderSchedulePage(cls, page_spec: dict[str, Any], width: float = 612.0, height: float = 792.0) -> bytes - Render a standalone corporate schedule page to PDF stream bytes.
  - toBytes(self) -> bytes - Serialize accumulated graphics and text operators to Latin-1 bytes.

### core/lib/python/mxy/core/platform/AtomicUtf8Io.py (205 lines, 6,729 bytes | Test: OK (core/tests/python/mxy/core/platform/TestAtomicUtf8Io.py))

- Summary: Explicit UTF-8 and LF atomic file I/O helpers safe across OSes.
- Class AtomicUtf8Io - Provides UTF-8 LF text, bytes, JSON, and line-append atomic I/O.
  - normalizeLf(text: str) -> str - Convert CRLF and lone CR line endings to canonical LF.
  - readText(cls, file_path: str | Path, errors: str = 'replace', normalize_newlines: bool = True) -> str - Read UTF-8 text from file_path with optional LF normalization.
  - writeBytesAtomic(cls, target_path: str | Path, data: bytes, create_backup: bool = False, backup_suffix: str = '.bak', posix_mode: Optional[int] = None) -> bool - Atomically write raw bytes; return False when identical on disk.
  - writeTextAtomic(cls, target_path: str | Path, content: str, create_backup: bool = False, backup_suffix: str = '.bak', normalize_newlines: bool = True, posix_mode: Optional[int] = None) -> bool - Atomically write UTF-8 text using explicit LF newlines.
  - readJson(cls, file_path: str | Path, default: Any = None, missing_ok: bool = False) -> Any - Read and parse a UTF-8 JSON file with optional missing fallback.
  - writeJsonAtomic(cls, target_path: str | Path, payload: Any, indent: int = 2, sort_keys: bool = False, create_backup: bool = False) -> bool - Serialize canonical UTF-8 JSON with trailing LF and write safely.
  - appendLine(cls, target_path: str | Path, line: str) -> None - Append one UTF-8 LF-terminated line to target_path.

### core/lib/python/mxy/core/platform/DesktopLauncher.py (323 lines, 11,549 bytes | Test: OK (core/tests/python/mxy/core/platform/TestDesktopLauncher.py))

- Summary: Cross-OS clipboard, URL/file opener, and optional editor launcher.
- Class DesktopLauncher - Runs OS clipboard, opener, and editor helpers without hard crashes.
  - __init__(self, os_adapter: Optional[OsAdapter] = None, run_fn: Optional[Callable[..., Any]] = None, popen_fn: Optional[Callable[..., Any]] = None, startfile_fn: Optional[Callable[[str], Any]] = None, environ: Optional[Mapping[str, str]] = None) -> None - Initialize desktop launcher with optional injected OS seams.
  - copyToClipboard(self, text: str, timeout_sec: float = 5.0) -> Dict[str, Any] - Copy text to the OS clipboard without crashing if tools lack.
  - readClipboard(self, timeout_sec: float = 5.0) -> Dict[str, Any] - Read text from the OS clipboard, failing gracefully if absent.
  - openUrl(self, url: str) -> Dict[str, Any] - Open an HTTP(S), mailto, or file URL in the user default handler.
  - openPath(self, target_path: str | Path) -> Dict[str, Any] - Open a local file or directory in the OS file handler.
  - launchEditor(self, target_path: str | Path, editor: Optional[str] = None, wait: bool = False) -> Dict[str, Any] - Launch an optional text editor for target_path without crashing.

### core/lib/python/mxy/core/platform/OsAdapter.py (223 lines, 8,608 bytes | Test: OK (core/tests/python/mxy/core/platform/TestOsAdapter.py))

- Summary: Cross-OS environment, user directory, and Python executable adapter.
- Class OsAdapter - Normalizes OS family detection, user dirs, and executable lookup.
  - __init__(self, platform_name: Optional[str] = None, environ: Optional[Mapping[str, str]] = None, home_dir: Optional[str | Path] = None, which_fn: Optional[Callable[[str], Optional[str]]] = None, executable: Optional[str] = None, path_exists_fn: Optional[Callable[[str], bool]] = None) -> None - Initialize OS adapter with optional injected host seams.
  - detectOsFamily(cls, platform_name: Optional[str] = None) -> str - Map sys.platform string to macos, linux, windows, or unknown.
  - osFamily(self) -> str - Return canonical OS family name for this adapter instance.
  - isMacOs(self) -> bool - Return True when this adapter targets macOS.
  - isLinux(self) -> bool - Return True when this adapter targets Linux.
  - isWindows(self) -> bool - Return True when this adapter targets Windows.
  - homeDir(self) -> Path - Resolve the user home directory from seam, env, or Path.home().
  - userConfigDir(self, app_name: str = 'wmc') -> Path - Return OS-idiomatic per-user configuration directory for app_name.
  - userCacheDir(self, app_name: str = 'wmc') -> Path - Return OS-idiomatic per-user cache directory for app_name.
  - userStateDir(self, app_name: str = 'wmc') -> Path - Return OS-idiomatic per-user persistent state directory.
  - findExecutable(self, names: str | Sequence[str]) -> Optional[str] - Return first executable found on PATH from candidate names.
  - pythonExecutable(self) -> str - Return active or discovered Python interpreter executable path.
  - pythonwExecutable(self, fallback_python: bool = False) -> Optional[str] - Return headless pythonw.exe on Windows or active Python on POSIX.

### core/lib/python/mxy/core/platform/PathNormalizer.py (199 lines, 6,821 bytes | Test: OK (core/tests/python/mxy/core/platform/TestPathNormalizer.py))

- Summary: Cross-OS POSIX, Windows drive, UNC, and root-containment path utilities.
- Class PathNormalizer - Normalizes paths across macOS, Linux, and Windows with safe checks.
  - isWindowsDrive(cls, raw_path: str | Path) -> bool - Return True when raw_path starts with a Windows drive prefix.
  - isUncPath(cls, raw_path: str | Path) -> bool - Return True when raw_path is a Windows UNC network share path.
  - isAbsoluteCrossOs(cls, raw_path: str | Path) -> bool - Return True when raw_path is absolute on POSIX or Windows.
  - toPosix(cls, raw_path: str | Path) -> str - Convert raw_path to canonical POSIX slashes preserving drive/UNC.
  - expandHome(cls, raw_path: str | Path, home_dir: Optional[str | Path] = None) -> str - Expand leading tilde against home_dir and return POSIX path.
  - normalizeForOs(cls, raw_path: str | Path, os_family: Optional[str] = None, home_dir: Optional[str | Path] = None) -> str - Expand tilde and format separators for target os_family.
  - toRelativePosix(cls, target_path: str | Path, root_path: str | Path, case_insensitive: Optional[bool] = None) -> Optional[str] - Return target_path relative to root_path in POSIX form, or None.
  - isWithinRoot(cls, target_path: str | Path, root_path: str | Path, case_insensitive: Optional[bool] = None) -> bool - Return True when target_path is equal to or nested inside root.
  - resolveContained(cls, root_path: str | Path, rel_path: str | Path) -> Optional[Path] - Resolve rel_path strictly inside root_path; return None on escape.

### core/lib/python/mxy/core/platform/ServiceUnitRenderer.py (437 lines, 17,136 bytes | Test: OK (core/tests/python/mxy/core/platform/TestServiceUnitRenderer.py))

- Summary: Cross-OS user-level background service unit and manifest renderer.
- Class ServiceUnitRenderer - Renders launchd, systemd --user, and Windows headless service units.
  - __init__(self, os_adapter: Optional[OsAdapter] = None) -> None - Initialize service renderer with an optional injected OsAdapter.
  - defaultInstallPath(self, service_name: str, os_family: Optional[str] = None, windows_kind: str = 'bat') -> Path - Return OS-idiomatic per-user install path for a rendered unit.
  - renderLaunchdPlist(self, label: str, argv: Sequence[str], working_dir: Optional[str | Path] = None, env: Optional[Mapping[str, str]] = None, run_at_load: bool = True, keep_alive: bool = True, stdout_path: Optional[str | Path] = None, stderr_path: Optional[str | Path] = None) -> str - Render a macOS LaunchAgents XML .plist manifest.
  - renderSystemdUnit(self, service_name: str, argv: Sequence[str], description: str = '', working_dir: Optional[str | Path] = None, env: Optional[Mapping[str, str]] = None, restart: str = 'on-failure', restart_sec: int = 5, stdout_path: Optional[str | Path] = None, stderr_path: Optional[str | Path] = None) -> str - Render a Linux systemd --user .service INI unit file.
  - renderWindowsStartupBat(self, service_name: str, argv: Sequence[str], working_dir: Optional[str | Path] = None, env: Optional[Mapping[str, str]] = None, prefer_pythonw: bool = True) -> str - Render a Windows Startup folder headless pythonw.exe .bat wrapper.
  - renderWindowsTaskXml(self, task_name: str, argv: Sequence[str], description: str = '', working_dir: Optional[str | Path] = None, prefer_pythonw: bool = True, restart_minutes: int = 1, restart_count: int = 3) -> str - Render a Windows Task Scheduler 1.2 XML manifest using pythonw.exe.
  - renderForOs(self, service_name: str, argv: Sequence[str], os_family: Optional[str] = None, description: str = '', working_dir: Optional[str | Path] = None, env: Optional[Mapping[str, str]] = None, stdout_path: Optional[str | Path] = None, stderr_path: Optional[str | Path] = None, windows_kind: str = 'bat', prefer_pythonw: bool = True) -> Dict[str, Any] - Render the appropriate service unit and metadata for target OS.

### core/lib/python/mxy/core/sandbox/Interface.py (106 lines, 3,856 bytes | Test: OK (core/tests/python/mxy/core/sandbox/TestInterface.py))

- Summary: Abstract platform-agnostic sandbox runner interface and OS factory.
- Class Interface(ABC) - Abstract base contract for OS-specific bounded subprocess sandboxes.
  - execute(self, argv: Sequence[str], policy: Optional[Policy] = None) -> Result - Execute argv inside the sandbox under policy and return Result.
  - killTree(self, proc: Any) -> bool - Terminate proc and descendant processes; return True if killed.
  - isSupported(self) -> bool - Return True when this sandbox backend can run on the active host.
  - forCurrentOs(platform_name: Optional[str] = None, **kwargs: Any) -> 'Interface' - Instantiate the matching OS sandbox backend for platform_name.

### core/lib/python/mxy/core/sandbox/Linux.py (225 lines, 7,984 bytes | Test: OK (core/tests/python/mxy/core/sandbox/TestLinux.py))

- Summary: Linux bubblewrap (bwrap) and bounded subprocess sandbox implementation.
- Class Linux(Interface) - Runs commands under bwrap isolation or env-scrubbed killpg fallback.
  - __init__(self, popen_fn: Optional[Callable[..., Any]] = None, which_fn: Optional[Callable[[str], Optional[str]]] = None, killpg_fn: Optional[Callable[[int, int], Any]] = None, getpgid_fn: Optional[Callable[[int], int]] = None, clock_fn: Optional[Callable[[], float]] = None, platform_name: Optional[str] = None, bwrap_path: Optional[str] = None, path_exists_fn: Optional[Callable[[str], bool]] = None) -> None - Initialize Linux sandbox runner with optional injected OS seams.
  - hasBwrap(self) -> bool - Return True when bubblewrap (bwrap) is available on this host.
  - activeBackendName(self) -> str - Return explicit backend_name reflecting bwrap vs fallback mode.
  - isSupported(self) -> bool - Return True on Linux hosts (bwrap or bounded subprocess mode).
  - buildBwrapCommand(self, argv: Sequence[str], policy: Policy, bwrap_bin: Optional[str] = None) -> List[str] - Build bubblewrap command enforcing read/write binds and net policy.
  - buildCommand(self, argv: Sequence[str], policy: Policy) -> Tuple[List[str], str] - Return (command_argv, backend_name) choosing bwrap or fallback.
  - killTree(self, proc: Any) -> bool - Terminate proc process group via os.killpg or fallback proc.kill.
  - execute(self, argv: Sequence[str], policy: Optional[Policy] = None) -> Result - Run argv under bwrap or env-scrubbed POSIX session with timeout.

### core/lib/python/mxy/core/sandbox/MacOs.py (211 lines, 7,807 bytes | Test: OK (core/tests/python/mxy/core/sandbox/TestMacOs.py))

- Summary: macOS Apple Seatbelt (sandbox-exec) sandbox runner implementation.
- Class MacOs(Interface) - Runs commands under dynamic Seatbelt SBPL profiles with killpg.
  - __init__(self, popen_fn: Optional[Callable[..., Any]] = None, which_fn: Optional[Callable[[str], Optional[str]]] = None, killpg_fn: Optional[Callable[[int, int], Any]] = None, getpgid_fn: Optional[Callable[[int], int]] = None, clock_fn: Optional[Callable[[], float]] = None, platform_name: Optional[str] = None, sandbox_exec_path: Optional[str] = None) -> None - Initialize macOS Seatbelt runner with optional injected seams.
  - isSupported(self) -> bool - Return True on darwin hosts where sandbox-exec is available.
  - escapeSbpl(value: str) -> str - Escape a path string for safe SBPL double-quoted literals.
  - buildProfile(self, policy: Policy) -> str - Generate a dynamic Seatbelt SBPL profile enforcing policy bounds.
  - buildCommand(self, argv: Sequence[str], policy: Policy) -> List[str] - Construct the sandbox-exec command vector wrapping argv.
  - killTree(self, proc: Any) -> bool - Terminate proc process group via os.killpg or fallback kill.
  - execute(self, argv: Sequence[str], policy: Optional[Policy] = None) -> Result - Run argv in sandbox-exec with setsid session and timeout guard.

### core/lib/python/mxy/core/sandbox/Policy.py (152 lines, 6,036 bytes | Test: OK (core/tests/python/mxy/core/sandbox/TestPolicy.py))

- Summary: Immutable execution policy for platform-agnostic sandbox runners.
- Class Policy - Defines filesystem, network, timeout, env, and cwd sandbox bounds.
  - __init__(self, read_roots: Iterable[str | Path] = (), write_roots: Iterable[str | Path] = (), allow_network: bool = False, timeout_sec: float = DEFAULT_TIMEOUT_SEC, env_allowlist: Optional[Iterable[str]] = None, cwd: Optional[str | Path] = None) -> None - Initialize and validate normalized sandbox policy constraints.
  - validate(self) -> None - Validate timeout, roots, cwd, and environment allowlist bounds.
  - effectiveReadRoots(self) -> Tuple[Path, ...] - Return deduplicated read roots including write_roots and cwd.
  - buildEnv(self, base_env: Optional[Mapping[str, str]] = None, extra_env: Optional[Mapping[str, str]] = None) -> Dict[str, str] - Build a scrubbed environment dictionary restricted to env_allowlist.
  - toDict(self) -> Dict[str, Any] - Serialize policy fields into a JSON-compatible dictionary.
  - fromDict(cls, data: Mapping[str, Any]) -> 'Policy' - Reconstruct a validated Policy from a serialized dictionary.

### core/lib/python/mxy/core/sandbox/Result.py (71 lines, 2,684 bytes | Test: OK (core/tests/python/mxy/core/sandbox/TestResult.py))

- Summary: Immutable execution result value class for sandbox subprocess runs.
- Class Result - Stores exit status, captured streams, timing, and backend metadata.
  - __init__(self, exit_code: int, stdout: str = '', stderr: str = '', elapsed_ms: int | float = 0, timed_out: bool = False, backend_name: str = '') -> None - Initialize normalized sandbox execution outcome fields.
  - ok(self) -> bool - Return True when the command exited 0 without timing out.
  - combinedOutput(self) -> str - Return stdout and stderr concatenated cleanly without extra blanks.
  - toDict(self) -> Dict[str, Any] - Serialize result fields into a JSON-compatible dictionary.
  - fromDict(cls, data: Mapping[str, Any]) -> 'Result' - Reconstruct a Result instance from a serialized dictionary.

### core/lib/python/mxy/core/sandbox/Windows.py (276 lines, 10,277 bytes | Test: OK (core/tests/python/mxy/core/sandbox/TestWindows.py))

- Summary: Windows Win32 Job Object and taskkill bounded sandbox implementation.
- Class Windows(Interface) - Runs Windows commands with process-group, UTF-8, and Job cleanup.
  - __init__(self, popen_fn: Optional[Callable[..., Any]] = None, run_fn: Optional[Callable[..., Any]] = None, which_fn: Optional[Callable[[str], Optional[str]]] = None, clock_fn: Optional[Callable[[], float]] = None, platform_name: Optional[str] = None, use_job_object: bool = True, kernel32: Any = None) -> None - Initialize Windows sandbox runner with optional injected seams.
  - isSupported(self) -> bool - Return True on Windows-family platforms.
  - resolveCwd(self, policy: Policy) -> Optional[str] - Return confined working directory from cwd, write, or read roots.
  - killTree(self, proc: Any, job_handle: Any = None) -> bool - Terminate child tree via Win32 Job Object or taskkill /T /F.
  - execute(self, argv: Sequence[str], policy: Optional[Policy] = None) -> Result - Run argv with CREATE_NEW_PROCESS_GROUP, UTF-8 pipes, and cleanup.

### core/lib/python/mxy/core/token/GenAiTokenAdapter.py (124 lines, 4,746 bytes | Test: OK (core/tests/python/mxy/core/token/TestGenAiTokenAdapter.py))

- Summary: Opt-in online google.genai count_tokens adapter with offline default.
- Class GenAiTokenAdapter - Wraps optional google.genai count_tokens strictly behind allow_network.
  - __init__(self, allow_network: bool = False, environ: Optional[Mapping[str, str]] = None, importer: Optional[Callable[[str], Any]] = None, client_factory: Optional[Callable[[str], Any]] = None) -> None - Bind offline-by-default network gate, env seam, and client factory.
  - resolveApiKey(self) -> str - Return first non-empty Gemini API key from injected environment.
  - isConfigured(self) -> bool - Return True only when network is enabled and a client can be built.
  - extractTokenCount(response: Any) -> int - Extract non-negative total_tokens integer from a count_tokens response.
  - countText(self, text: str, spec: Mapping[str, Any], source: str = '<text>', include_spans: bool = False) -> TokenResult - Call google.genai count_tokens when explicitly opted in online.

### core/lib/python/mxy/core/token/LocalTokenizerAdapter.py (492 lines, 19,310 bytes | Test: OK (core/tests/python/mxy/core/token/TestLocalTokenizerAdapter.py))

- Summary: Offline multi-backend tokenizer adapter with lazy optional dependencies.
- WMC Imports: mxy.core (workspace)
- Class LocalTokenizerAdapter - Counts tokens offline via Gemini, SentencePiece, HF, tiktoken, or fallback.
  - __init__(self, importer: Optional[Callable[[str], Any]] = None, gemini_factory: Optional[Callable[[], Any]] = None, spm_factory: Optional[Callable[[str], Any]] = None, hf_factory: Optional[Callable[[str], Any]] = None, tiktoken_factory: Optional[Callable[[], Any]] = None) -> None - Bind lazy module importer and optional injectable backend factories.
  - availableBackends(self) -> Dict[str, bool] - Report availability of local backends without heavy ML imports.
  - countHeuristic(self, text: str, spec: Mapping[str, Any], source: str = '<text>', include_spans: bool = False, notes: Sequence[str] = ()) -> TokenResult - Estimate token count via model chars-per-token ratio with exact=False.
  - countText(self, text: str, spec: Mapping[str, Any], source: str = '<text>', include_spans: bool = False, strict: bool = False) -> TokenResult - Count text across ordered local backends with optional strict mode.

### core/lib/python/mxy/core/token/ModelRegistry.py (406 lines, 14,877 bytes | Test: OK (core/tests/python/mxy/core/token/TestModelRegistry.py))

- Summary: Model alias catalog, backend resolution, and local tokenizer asset lookup.
- WMC Imports: mxy.core (workspace)
- Class ModelRegistry - Resolves model aliases, backend orders, and zero-CWD tokenizer assets.
  - __init__(self, projects_root: Optional[Path | str] = None, extra_search_dirs: Optional[Sequence[Path | str]] = None, environ: Optional[Mapping[str, str]] = None) -> None - Bind zero-CWD workspace root, extra tokenizer dirs, and env seam.
  - normalizeModelKey(raw_model: str) -> str - Normalize model alias text into a lowercase hyphenated lookup key.
  - parseModelList(cls, raw_models: Sequence[str] | str) -> List[str] - Split comma-delimited model specifications and deduplicate in order.
  - registerModel(self, alias: str, spec: Mapping[str, Any]) -> Dict[str, Any] - Register or override a model alias specification in this registry.
  - listModels(self) -> List[str] - Return sorted unique canonical model identifiers known to registry.
  - searchDirs(self) -> List[Path] - Return ordered zero-CWD directories searched for tokenizer assets.
  - findTokenizerAsset(self, candidates: Sequence[str], explicit_path: Optional[Path | str] = None) -> Optional[Path] - Locate an explicit tokenizer file or first matching workspace asset.
  - resolve(self, model: str, backend_override: Optional[str] = None, tokenizer_path: Optional[Path | str] = None, allow_network: bool = False) -> Dict[str, Any] - Resolve a model alias or tokenizer file into a canonical count spec.
  - resolveMany(self, models: Sequence[str] | str, backend_override: Optional[str] = None, tokenizer_path: Optional[Path | str] = None, allow_network: bool = False) -> List[Dict[str, Any]] - Resolve an ordered deduplicated sequence of models into specs.

### core/lib/python/mxy/core/token/MultiModelTokenCounter.py (631 lines, 24,994 bytes | Test: OK (core/tests/python/mxy/core/token/TestMultiModelTokenCounter.py))

- Summary: Multi-model token counting orchestrator across text, stdin, files, and dirs.
- WMC Imports: mxy.core (log), mxy.core (workspace)
- Class MultiModelTokenCounter - Orchestrates offline and opt-in online token counting and reporting.
  - __init__(self, registry: Optional[ModelRegistry] = None, local_adapter: Optional[LocalTokenizerAdapter] = None, genai_adapter: Optional[GenAiTokenAdapter] = None, projects_root: Optional[Path | str] = None, extra_search_dirs: Optional[Sequence[Path | str]] = None, environ: Optional[Mapping[str, str]] = None, allow_network: bool = False) -> None - Bind registry, local adapter, and opt-in online GenAI adapter.
  - isBinaryFile(file_path: Path | str, probe_bytes: int = BINARY_PROBE_BYTES) -> bool - Return True when file head contains NUL bytes or invalid UTF-8.
  - discoverFiles(self, targets: Sequence[Path | str], recursive: bool = True, include_globs: Optional[Sequence[str]] = None, exclude_globs: Optional[Sequence[str]] = None, skip_binary: bool = True) -> Tuple[List[Path], List[Dict[str, str]]] - Expand target files and dirs into deduplicated sorted POSIX paths.
  - countText(self, text: str, model: str = DEFAULT_MODEL, source: str = '<text>', backend: Optional[str] = None, tokenizer_path: Optional[Path | str] = None, allow_network: Optional[bool] = None, include_spans: bool = False, strict: bool = False) -> TokenResult - Count tokens in raw text using resolved offline or online adapters.
  - countFile(self, file_path: Path | str, model: str = DEFAULT_MODEL, backend: Optional[str] = None, tokenizer_path: Optional[Path | str] = None, allow_network: Optional[bool] = None, include_spans: bool = False, strict: bool = False, display_source: Optional[str] = None) -> TokenResult - Read UTF-8 text from file_path and return its TokenResult.
  - compareText(self, text: str, models: Sequence[str] | str, source: str = '<text>', backend: Optional[str] = None, tokenizer_path: Optional[Path | str] = None, allow_network: Optional[bool] = None, include_spans: bool = False, strict: bool = False) -> Dict[str, Any] - Count and compare raw text across one or more deduplicated models.
  - countTargets(self, targets: Sequence[Path | str] = (), models: Sequence[str] | str = DEFAULT_MODEL, stdin_text: Optional[str] = None, stdin_label: str = '<stdin>', backend: Optional[str] = None, tokenizer_path: Optional[Path | str] = None, allow_network: Optional[bool] = None, include_spans: bool = False, strict: bool = False, recursive: bool = True, include_globs: Optional[Sequence[str]] = None, exclude_globs: Optional[Sequence[str]] = None, skip_binary: bool = True) -> Dict[str, Any] - Count tokens across files, directories, and optional stdin stream.
  - renderTable(self, report: Mapping[str, Any], show_tokens: bool = False, max_tokens_shown: int = TokenResult.DEFAULT_MAX_SPANS) -> str - Render full CLI table, optional subword spans, and skipped footer.
  - toJsonPayload(self, report: Mapping[str, Any], include_spans: bool = False, max_tokens_shown: Optional[int] = None) -> Dict[str, Any] - Convert report dict into deterministic JSON-serializable structure.
  - writeReport(self, output_path: Path | str, report: Mapping[str, Any], as_json: bool = False, show_tokens: bool = False, max_tokens_shown: int = TokenResult.DEFAULT_MAX_SPANS) -> Dict[str, Any] - Write rendered text or JSON report atomically and return SHA receipt.
  - formatReceipt(receipt: Mapping[str, Any]) -> str - Render a concise single-line write receipt with path and SHA prefix.

### core/lib/python/mxy/core/token/TokenResult.py (244 lines, 9,677 bytes | Test: OK (core/tests/python/mxy/core/token/TestTokenResult.py))

- Summary: Canonical token count result and subword span formatting DTO.
- Class TokenResult - Immutable token count metrics, provenance, and optional subword spans.
  - __init__(self, model: str, canonical_model: str, backend: str, token_count: int, exact: bool = True, char_count: int = 0, utf8_bytes: int = 0, line_count: int = 0, source: str = '<text>', spans: Optional[Sequence[Mapping[str, Any]]] = None, tokenizer_path: str = '', notes: Optional[Sequence[str]] = None) -> None - Initialize validated token metrics, provenance, and subword spans.
  - textMetrics(text: str) -> Tuple[int, int, int] - Compute (char_count, utf8_bytes, line_count) for a text string.
  - escapeDisplay(piece: str) -> str - Format subword piece with visible escapes for whitespace and controls.
  - normalizeSpan(cls, raw: Mapping[str, Any], default_index: int = 0) -> Dict[str, Any] - Normalize a raw subword span mapping to canonical JSON-safe fields.
  - charsPerToken(self) -> float - Return rounded characters per token, or 0.0 when token_count is 0.
  - bytesPerToken(self) -> float - Return rounded UTF-8 bytes per token, or 0.0 when token_count is 0.
  - toDict(self, include_spans: bool = True, max_spans: Optional[int] = None) -> Dict[str, Any] - Serialize token result and optional bounded spans to a JSON dict.
  - fromDict(cls, raw: Mapping[str, Any]) -> 'TokenResult' - Hydrate a TokenResult instance from a serialized JSON dictionary.
  - formatSpans(self, max_tokens: int = DEFAULT_MAX_SPANS) -> str - Render bounded subword spans as readable single-line entries.
  - formatSummary(self) -> str - Render a concise single-line human summary for CLI reporting.
  - aggregate(cls, results: Sequence['TokenResult'], source: str = '<total>') -> 'TokenResult' - Aggregate numeric totals across a non-empty sequence of results.

### core/lib/python/mxy/core/web/BlobStoreAdapter.py (611 lines, 23,856 bytes | Test: OK (core/tests/python/mxy/core/web/TestBlobStoreAdapter.py))

- Summary: Streaming local-filesystem and Google Cloud Storage ('gs://') blob adapter.
- WMC Imports: mxy.core (workspace)
- Class BlobStoreAdapter - Provides local-directory and GCS ('gs://') CRUD, metadata head, and Range streaming.
  - __init__(self, base_uri: str | Path, token_provider: Optional[Callable[[], str]] = None, http_transport: Optional[Callable[[str, str, Dict[str, str], Optional[bytes]], Tuple[int, bytes]]] = None, metadata_opener: Optional[Callable[[urllib.request.Request, float], Any]] = None, sleep_fn: Callable[[float], None] = time.sleep, token_env_vars: Sequence[str] = DEFAULT_TOKEN_ENV_VARS) -> None - Bind local root directory or gs://bucket[/prefix] URI and injectable IO seams.
  - parseByteRange(cls, range_header: Optional[str], total_size: Optional[int] = None) -> Optional[Tuple[int, int]] - Parse HTTP 'bytes=start-end' header into inclusive (start, end).
  - headBlob(self, key: str) -> Optional[Dict[str, Any]] - Return size and content_type metadata for key without full bytes.
  - getBytes(self, key: str) -> Optional[bytes] - Read complete raw bytes for key, returning None when absent.
  - streamBytes(self, key: str, byte_range: Optional[Tuple[int, int] | str] = None, chunk_size: int = DEFAULT_CHUNK_BYTES) -> Optional[Iterator[bytes]] - Stream full or Range-sliced bytes for key in bounded chunks.
  - putBytes(self, key: str, data: bytes, content_type: str = 'application/octet-stream') -> None - Atomically persist raw bytes to local storage or GCS media upload.
  - deleteKey(self, key: str) -> bool - Delete key if present; return True when removed, False if absent.
  - listKeys(self, prefix: str = '') -> List[str] - List relative blob keys matching prefix in sorted order.
  - getJson(self, key: str) -> Optional[Any] - Load and parse UTF-8 JSON value for key, returning None if absent.
  - putJson(self, key: str, payload: Any) -> None - Serialize payload as canonical UTF-8 JSON and write atomically.

### core/lib/python/mxy/core/web/BorgWebServer.py (850 lines, 33,340 bytes | Test: OK (core/tests/python/mxy/core/web/TestBorgWebServer.py) | Frozen Monolith: 0 net growth (ratchet <= 875L))

- Summary: Reusable multi-project Borg HTTP server with RBAC artifacts and declarative actions.
- WMC Imports: mxy.core (workspace)
- Class BorgWebServer - Serves optional web assets plus /healthz, /statusz, /artifactz, & /actionz.
  - __init__(self, project_name: str = 'common', projects_root: Optional[str | Path] = None, web_root: Optional[str | Path] = None, blob_store: Optional[BlobStoreAdapter] = None, auth: Optional[OidcAndMagicLinkAuth] = None, policy: Optional[RolePolicyEngine] = None, version: str = '1.0.0', build_timestamp: str = '', catalog_key: str = 'catalog/artifacts.json', catalog_items: Optional[Sequence[Mapping[str, Any]]] = None, actions: Optional[Sequence[Mapping[str, Any]]] = None, freshness_paths: Optional[Sequence[str | Path]] = None, gemx_bridge_url: str = 'http://127.0.0.1:8766', enable_gemx_bridge: bool = False, cli_runner: Optional[Callable[[List[str], float], Tuple[int, str, str]]] = None, bridge_caller: Optional[Callable[[str, Dict[str, Any], float], Tuple[int, Dict[str, Any]]]] = None, clock_fn: Callable[[], float] = time.time, cors_origin: str = '*') -> None - Bind project roots, RBAC auth, BlobStoreAdapter, and action seams.
  - discoverWebProjects(cls, projects_root: str | Path) -> List[str] - Return sorted formal sibling project names that contain web/.
  - registerAction(self, spec: Mapping[str, Any]) -> Dict[str, Any] - Validate and register a declarative CLI or gemx-bridge action.
  - buildHealthz(self) -> Dict[str, Any] - Build lightweight unauthenticated /healthz liveness payload.
  - buildStatusz(self, principal: Mapping[str, Any]) -> Dict[str, Any] - Build role-aware /statusz metadata with version and freshness.
  - listArtifacts(self, principal: Mapping[str, Any]) -> Dict[str, Any] - Return role-filtered /artifactz catalog with zero leakage.
  - streamArtifact(self, principal: Mapping[str, Any], rel_path: str, range_header: Optional[str] = None) -> Tuple[int, Dict[str, str], Iterator[bytes]] - Authorize rel_path and stream bytes with uniform 404 masking.
  - listActions(self, principal: Mapping[str, Any]) -> Dict[str, Any] - Return declarative /actionz descriptors permitted for principal.
  - executeAction(self, principal: Mapping[str, Any], action_id: str, payload: Optional[Mapping[str, Any]] = None) -> Tuple[int, Dict[str, Any]] - Authorize and execute a registered CLI or loopback bridge action.
  - resolveStaticAsset(self, url_path: str) -> Optional[Tuple[Path, str]] - Resolve a contained static asset or SPA index.html under web/.
  - dispatchRequest(self, method: str, raw_target: str, headers: Optional[Mapping[str, str]] = None, body: bytes = b'') -> Tuple[int, Dict[str, str], Iterator[bytes]] - Dispatch HTTP method and path across Borg endpoints and web_root.
  - createHttpServer(self, host: str = '127.0.0.1', port: int = 8080, bind_and_activate: bool = True) -> ThreadingHTTPServer - Create a ThreadingHTTPServer bound to this BorgWebServer instance.

### core/lib/python/mxy/core/web/CloudRunPortalDeployer.py (553 lines, 18,184 bytes | Test: OK (core/tests/python/mxy/core/web/TestCloudRunPortalDeployer.py))

- Summary: Cross-account Cloud Run build stager, infra provisioner, deployer, and domain mapper.
- WMC Imports: mxy.core (workspace)
- Class CloudRunPortalDeployer - Stages multi-project Cloud Build trees and cross-account gcloud commands.
  - __init__(self, project_name: str = 'common', projects_root: Optional[str | Path] = None) -> None - Bind target project and workspace root without Path.cwd().
  - extractBucketName(uri: str) -> Optional[str] - Extract GCS bucket name from gs://bucket[/prefix], else None.
  - defaultServiceAccountEmail(cls, gcp_project: str, sa_name: str = DEFAULT_RUNNER_SA) -> str - Format '<sa_name>@<gcp_project>.iam.gserviceaccount.com' email.
  - buildArtifactCleanupPolicy(keep_count: int = 2) -> List[Dict[str, Any]] - Build Artifact Registry cleanup policy keeping keep_count images.
  - writeCleanupPolicyFile(cls, target_path: Path, keep_count: int = 2) -> Path - Write Artifact Registry JSON cleanup policy file to target_path.
  - formatGcloudEnvArg(cls, env_map: Mapping[str, str]) -> str - Format gcloud --set-env-vars using '^|^' delimiter for comma values.
  - redactCommandForDisplay(cls, cmd: Sequence[str], secret_markers: Sequence[str] = DEFAULT_SECRET_MARKERS) -> List[str] - Redact sensitive env-var values before printing gcloud commands.
  - buildInfraProvisioningCommands(cls, gcp_project: str, bucket_uri: str = '', region: str = 'us-west1', service_account_email: Optional[str] = None, sa_display_name: str = 'MetaClaw Cloud Run Runtime', policy_file_path: Optional[Path] = None, gcloud_account: str = '') -> List[Dict[str, Any]] - Build idempotent gcloud steps for APIs, bucket, SA, and AR policy.
  - stageBuildContext(self, dest_dir: Path, include_subdirs: Sequence[str] = ('bin', 'lib/python', 'web', 'data'), extra_projects: Sequence[str] = ()) -> Path - Stage self-contained Cloud Build tree bundling common and project.
  - buildDeployCommand(cls, service_name: str, gcp_project: str, source_dir: Path, env_map: Mapping[str, str], region: str = 'us-west1', service_account: Optional[str] = None, memory: str = DEFAULT_MEMORY, cpu: str = '1', max_instances: int = 2, min_instances: int = 0, port: int = 8080, gcloud_account: str = '') -> List[str] - Build least-privilege cross-account 'gcloud run deploy' argv list.
  - buildDomainMappingCommands(cls, service_name: str, custom_domain: str, gcp_project: str, region: str = 'us-west1', gcloud_account: str = '') -> List[Dict[str, Any]] - Build Cloud Run custom domain mapping create and DNS inspect steps.

### core/lib/python/mxy/core/web/OidcAndMagicLinkAuth.py (670 lines, 26,205 bytes | Test: OK (core/tests/python/mxy/core/web/TestOidcAndMagicLinkAuth.py))

- Summary: Hybrid Google OIDC, Email Magic-Link, Preview-Token, and Session JWT authenticator.
- WMC Imports: mxy.core (workspace)
- Class OidcAndMagicLinkAuth - Verifies Google OIDC, magic links, preview tokens, and session JWTs.
  - __init__(self, secret_key: str, policy: Optional[RolePolicyEngine] = None, profile_id: str = 'default', google_client_ids: Optional[Sequence[str] | str] = None, store: Optional[Any] = None, oidc_verifier: Optional[Callable[[str], Dict[str, Any]]] = None, clock_fn: Callable[[], float] = time.time, cookie_name: str = 'wmc_session', allow_anonymous_public: bool = True, single_use_magic_links: bool = False) -> None - Bind HMAC secret, RolePolicyEngine, optional store, and OIDC seams.
  - sanitizeRedirectPath(raw_path: str) -> str - Normalize relative redirect paths and reject external URLs.
  - hashPassword(cls, password: str, prefer_argon2: bool = True) -> str - Hash password with Argon2id when installed, else stdlib scrypt.
  - verifyPassword(cls, password: str, encoded_hash: str) -> bool - Verify plaintext password against an Argon2id or scrypt hash.
  - upsertUser(self, email: str, password: Optional[str] = None, display_name: str = '', roles: Sequence[str] = ()) -> Dict[str, Any] - Create or update a user record in store and bind policy roles.
  - authenticatePassword(self, email: str, password: str) -> Dict[str, Any] - Authenticate local email/password and return union RBAC claims.
  - verifyGoogleIdToken(self, id_token: str) -> Dict[str, Any] - Verify Google OIDC id_token, audience, email, and role grants.
  - issueMagicLinkToken(self, email: str, roles: Optional[Sequence[str]] = None, redirect_path: str = '/', ttl_sec: int = DEFAULT_MAGIC_TTL_SEC, now: Optional[int] = None) -> str - Mint an expiring HMAC Email Magic-Link token with safe redirect.
  - buildMagicLinkUrl(self, base_url: str, email: str, roles: Optional[Sequence[str]] = None, redirect_path: str = '/', ttl_sec: int = DEFAULT_MAGIC_TTL_SEC, param_name: str = 'magic_token', now: Optional[int] = None) -> str - Construct a callback URL carrying an HMAC-signed magic-link token.
  - verifyMagicLinkToken(self, token: str, consume: Optional[bool] = None, now: Optional[int] = None) -> Dict[str, Any] - Verify an Email Magic-Link token and optionally consume its nonce.
  - issuePreviewToken(self, subject: str = 'preview', roles: Sequence[str] = ('public',), scopes: Sequence[str] = (), artifact_prefix: str = '', ttl_sec: int = DEFAULT_PREVIEW_TTL_SEC, now: Optional[int] = None) -> str - Mint a read-only preview token confined to artifact_prefix.
  - verifyPreviewToken(self, token: str, now: Optional[int] = None) -> Dict[str, Any] - Verify an expiring preview token with strictly empty write_scopes.
  - issueSessionToken(self, claims: Mapping[str, Any], ttl_sec: int = DEFAULT_SESSION_TTL_SEC, now: Optional[int] = None) -> str - Mint a stateless HS256 session JWT carrying principal claims.
  - verifySessionToken(self, token: str, now: Optional[int] = None) -> Dict[str, Any] - Verify a stateless HS256 session JWT and recompute RBAC scopes.
  - authenticateRequest(self, headers: Optional[Mapping[str, str]] = None, query_params: Optional[Mapping[str, Any]] = None, now: Optional[int] = None) -> Dict[str, Any] - Authenticate HTTP headers or query tokens, else anonymous public.

### core/lib/python/mxy/core/web/PortalBundlePublisher.py (346 lines, 12,076 bytes | Test: OK (core/tests/python/mxy/core/web/TestPortalBundlePublisher.py))

- Summary: Role-partitioned portal bundle stager and zero-rebuild GCS rsync publisher.
- WMC Imports: mxy.core (workspace)
- Class PortalBundlePublisher - Stages role-scoped portal artifacts and syncs updates without rebuilds.
  - __init__(self, target_uri: str | Path, gcp_project: str = '', gcloud_account: str = '', command_runner: Optional[Callable[[List[str]], Tuple[int, str, str]]] = None, clock_fn: Callable[[], float] = time.time) -> None - Bind destination gs:// URI or local dir and cross-account flags.
  - computeFileSha256(cls, file_path: Path) -> Tuple[str, int] - Stream file_path in fixed chunks and return (sha256_hex, size).
  - stageRoleBundles(self, staging_dir: Path, artifacts: Sequence[Mapping[str, Any]], bundle_version: str = '1.0.0') -> Dict[str, Any] - Copy role-tagged files into staging_dir and write artifacts.json.
  - buildRsyncCommand(self, source_dir: Path, dest_uri: Optional[str] = None, delete_unmatched: bool = True, checksums_only: bool = True) -> List[str] - Build cross-account 'gcloud storage rsync --recursive' argv list.
  - publishStagedDir(self, staged_dir: Path, delete_unmatched: bool = True, dry_run: bool = False) -> Dict[str, Any] - Sync a staged bundle directory to GCS via rsync or to local disk.
  - publishArtifacts(self, artifacts: Sequence[Mapping[str, Any]], staging_dir: Optional[Path] = None, bundle_version: str = '1.0.0', delete_unmatched: bool = True, dry_run: bool = False) -> Dict[str, Any] - Stage role bundles and publish them without rebuilding Docker.

### core/lib/python/mxy/core/web/RolePolicyEngine.py (362 lines, 13,983 bytes | Test: OK (core/tests/python/mxy/core/web/TestRolePolicyEngine.py))

- Summary: Composable multi-role union RBAC policy engine with zero-leakage catalog filtering.
- Class RolePolicyEngine - Evaluates composable multi-role read/write scope unions and zero-leakage catalogs.
  - __init__(self, roles: Optional[Mapping[str, Mapping[str, Any]]] = None, user_roles: Optional[Mapping[str, Sequence[str]]] = None, domain_roles: Optional[Mapping[str, Sequence[str]]] = None, default_roles: Sequence[str] = ('public',), implicit_public_read: bool = True, require_allowlist: bool = False) -> None - Initialize role definitions, identity bindings, and union flags.
  - fromDict(cls, config: Mapping[str, Any]) -> 'RolePolicyEngine' - Hydrate a RolePolicyEngine instance from a declarative dictionary.
  - toDict(self) -> Dict[str, Any] - Serialize role definitions and user/domain bindings to a dict.
  - defineRole(self, role: str, read_scopes: Iterable[str] = (), write_scopes: Iterable[str] = (), inherits: Iterable[str] = ()) -> None - Register or replace a named role with read, write, and parent grants.
  - bindUser(self, email: str, roles: Sequence[str]) -> List[str] - Bind a normalized email or user identifier to explicit roles.
  - isUserAuthorized(self, email: Optional[str]) -> bool - Return True when email is permitted under allowlist or domain rules.
  - resolveUserRoles(self, email: Optional[str], extra_roles: Optional[Iterable[str]] = None) -> Set[str] - Compute union of user-bound, domain-bound, extra, and default roles.
  - expandRoles(self, roles: Iterable[str]) -> Set[str] - Expand role names transitively across parents with cycle protection.
  - effectiveScopes(self, roles: Iterable[str]) -> Tuple[Set[str], Set[str]] - Return (read_scopes, write_scopes) union across all expanded roles.
  - scopeMatches(cls, granted_scopes: Iterable[str], required_scope: str) -> bool - Return True when required_scope matches an exact or wildcard grant.
  - canRead(self, roles: Iterable[str], required_scope: str) -> bool - Return True if the union of roles grants read access to scope.
  - canWrite(self, roles: Iterable[str], required_scope: str) -> bool - Return True if the union of roles grants write access to scope.
  - canAccessItem(self, roles: Iterable[str], item: Mapping[str, Any], write: bool = False) -> bool - Evaluate role-list and scope-grant rules on a catalog descriptor.
  - filterCatalog(self, roles: Iterable[str], items: Sequence[Mapping[str, Any]], strip_policy_fields: bool = True, preview_prefix: str = '') -> List[Dict[str, Any]] - Filter catalog items with zero leakage and annotate writable flag.

### core/lib/python/mxy/core/workspace/AtomicFileWriter.py (105 lines, 3,228 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestAtomicFileWriter.py))

- Summary: Zero-dependency atomic UTF-8/LF text and JSON file writer with backups.
- Class AtomicFileWriter - Writes UTF-8 LF text and JSON payloads atomically via sibling .tmp.
  - writeTextAtomic(cls, target_path: Path, content: str, create_backup: bool = False, backup_suffix: str = '.bak', normalize_newlines: bool = False) -> bool - Write UTF-8 LF text atomically; return False when bytes match.
  - writeJsonAtomic(cls, target_path: Path, payload: Any, indent: int = 2, sort_keys: bool = False, create_backup: bool = False) -> bool - Serialize canonical UTF-8 JSON with LF newline and write safely.

### core/lib/python/mxy/core/workspace/BacktickPolicy.py (133 lines, 5,081 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestBacktickPolicy.py))

- Summary: Option B boundary-ambiguous inline backtick validator for Markdown docs.
- Class BacktickPolicy - Permits space-bearing multi-token literals; blocks single-token clutter.
  - isAllowedSpan(cls, inner: str) -> bool - Return True when an inline backtick span is a multi-token literal.
  - inspectLine(cls, rel_path: str, line_no: int, line: str) -> List[Dict[str, Any]] - Validate inline backtick spans on a single non-fence Markdown line.
  - inspectMarkdown(cls, rel_path: str, content: str) -> List[Dict[str, Any]] - Validate Option B inline backtick rules and <=3% density on Markdown.
  - formatErrors(cls, rel_path: str, content: str) -> List[str] - Format Mode B ingest error strings for disallowed inline backticks.

### core/lib/python/mxy/core/workspace/BaseWorkspacePaths.py (458 lines, 18,095 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestBaseWorkspacePaths.py))

- Summary: Zero-CWD workspace root anchor, project discovery, and root policy helpers.
- Class BaseWorkspacePaths - Shared zero-CWD workspace path utilities across MetaClaw projects.
  - __init__(self, anchor_file: Optional[str | Path] = None, projects_root: Optional[str | Path] = None, project_name: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None) -> None - Resolve PROJECTS_ROOT and project_root via anchor, env, or explicit root.
  - inferProjectsRoot(cls, anchor_file: Path) -> Path - Walk upward from anchor_file inside <proj>/{bin,lib,tests} to root.
  - resolveWorkspaceRoot(cls, anchor_file: Optional[str | Path] = None, projects_root: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None) -> Path - Resolve PROJECTS_ROOT honoring explicit root, in-tree anchor, and env.
  - discoverFormalProjects(cls, projects_root: Path) -> List[str] - Return sorted non-symlink child projects with formal subdirs.
  - clearRootPolicyCache(cls) -> None - Clear the in-memory workspace_root_policy.json mtime cache.
  - loadRootPolicy(cls, projects_root: Optional[Path] = None, policy_path: Optional[Path] = None) -> Tuple[Dict[str, Any], ...] - Load, validate, and mtime-cache workspace_root_policy.json entries.
  - rootModeBFiles(cls, projects_root: Optional[Path] = None) -> Tuple[str, ...] - Return ordered root filenames permitted in Mode B reads and writes.
  - rootGovernanceFiles(cls, projects_root: Optional[Path] = None) -> Tuple[str, ...] - Return ordered root governance and build filenames for inventories.
  - rootCatalogFiles(cls, category: Optional[str] = None, projects_root: Optional[Path] = None) -> Tuple[Tuple[str, str], ...] - Return ordered (filename, category) pairs for root catalog entries.
  - engineDataDir(self) -> Path - Return <project>/data engine directory.
  - localConfigDir(self, rel: str = '', require_overlay: bool = False) -> Path - Return workspace config/local directory or contained child path.
  - localDataDir(self, rel: str = '', project_name: Optional[str] = None, require_overlay: bool = False) -> Path - Return project data/local directory or contained child path.
  - resolveOverlayRoot(self) -> Path - Resolve the private local overlay root for this workspace.
  - formatRel(self, path: Path) -> str - Format path relative to projects_root or active local overlay.
  - resolveContainedPath(base_root: Path, rel_str: str) -> Optional[Path] - Resolve rel_str inside base_root; return None on empty or escape.

### core/lib/python/mxy/core/workspace/CliWrapperCatalog.py (297 lines, 11,327 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestCliWrapperCatalog.py))

- Summary: Declarative Stage-6 Metaxy PATH CLI wrapper roster and route catalog.
- Class CliWrapperCatalog - Defines metaxy_workspace.pth constants, 20 CLI wrappers, and targets.
  - primaryTarget(cls, binary_name: str) -> Optional[str] - Return primary relative entrypoint for binary_name, or None.
  - subcommandTargets(cls, binary_name: str) -> Dict[str, str] - Return subcommand-to-script mapping for binary_name.
  - prependArgs(cls, binary_name: str, subcommand: str) -> Tuple[str, ...] - Return prepended CLI arguments for (binary_name, subcommand).
  - projectDirForSuite(cls, binary_name: str) -> str - Resolve underlying project directory slug for a suite CLI.
  - allPrunableNames(cls) -> Tuple[str, ...] - Return union of active and retired CLI wrapper names for pruning.
  - isGeneratedWrapper(cls, candidate: Path) -> bool - Return True only when candidate carries a generated wrapper marker.

### core/lib/python/mxy/core/workspace/DependencyHygieneVerifier.py (455 lines, 18,681 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestDependencyHygieneVerifier.py))

- Summary: AST import hygiene, Node >= 22, and stray node_modules verifier.
- WMC Imports: mxy.core (workspace)
- Class DependencyHygieneVerifier - Verifies AST imports against requirements.txt, Node >= 22, and node_modules.
  - __init__(self, projects_root: Optional[str | Path] = None, dist_map_fn: Optional[DistMapFn] = None, which_fn: Optional[WhichFn] = None, run_cmd: Optional[CmdRunner] = None, min_node_major: int = MIN_NODE_MAJOR, allowed_cross_imports: Optional[Mapping[str, Sequence[str]]] = None) -> None - Bind workspace root and injectable metadata, lookup, and runner seams.
  - normalizeDistName(raw_name: str) -> str - Normalize a Python distribution or package name per PEP 503.
  - parseRequirements(cls, req_path: Path) -> Set[str] - Parse normalized distribution names from a requirements.txt file.
  - inspectPythonFile(self, project_name: str, file_path: Path, declared_dists: Set[str], pkg_dists: Mapping[str, Sequence[str]]) -> List[Dict[str, Any]] - Inspect one Python file in <project>/{lib,bin} for undeclared imports.
  - verifyProject(self, project_name: str, only_files: Optional[Sequence[str]] = None) -> List[Dict[str, Any]] - Verify AST imports across <project>/{lib,bin} Python modules.
  - checkNodeVersion(self) -> Dict[str, Any] - Verify .node-version and active node --version are >= min_node_major.
  - findStrayNodeModules(self) -> List[str] - Return sorted relative paths of any stray node_modules directories.
  - verifyWorkspace(self, project_names: Optional[Sequence[str]] = None, only_files: Optional[Sequence[str]] = None, check_node: bool = False) -> Dict[str, Any] - Run AST import hygiene and optional Node/node_modules checks.
  - formatReport(cls, result: Mapping[str, Any]) -> str - Render a concise zero-backtick CLI report for dependency hygiene.
  - buildParser() -> argparse.ArgumentParser - Build zero-CWD CLI argument parser for DependencyHygieneVerifier.
  - runCli(cls, argv: Optional[Sequence[str]] = None) -> int - Execute DependencyHygieneVerifier CLI and return POSIX exit code.

### core/lib/python/mxy/core/workspace/GeminiTokenCounter.py (458 lines, 16,812 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestGeminiTokenCounter.py))

- Summary: Pure-Rust offline Gemini/Gemma-4 tokenizer singleton with zero PyTorch overhead.
- Class GeminiTokenCounter - Counts Gemini tokens via standalone Rust tokenizers.Tokenizer or byte estimates.
  - __init__(self, projects_root: Optional[str | Path] = None, tokenizer_path: Optional[str | Path] = None, home_dir: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None, tokenizer_loader: Optional[Callable[[str], Any]] = None, http_post_fn: Optional[Callable[[str, bytes, Dict[str, str], float], bytes]] = None) -> None - Bind candidate paths, lazy Rust tokenizer loader, and injectable REST seam.
  - getDefault(cls, projects_root: Optional[str | Path] = None, tokenizer_path: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None) -> 'GeminiTokenCounter' - Return thread-safe singleton counter (or custom override instance).
  - resetSingleton(cls) -> None - Clear the process-wide singleton counter for deterministic tests.
  - discoverHfTokenizerJson(cls, home_dir: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None) -> Optional[Path] - Locate cached Gemma-4/Gemini tokenizer.json in HuggingFace dirs.
  - resolveTokenizerPath(cls, projects_root: Optional[str | Path] = None, explicit_path: Optional[str | Path] = None, home_dir: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None) -> Optional[Path] - Resolve tokenizer.json from arg, env, workspace cache, or HF hub.
  - ensureWorkspaceCache(cls, projects_root: Optional[str | Path] = None, home_dir: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None) -> Optional[Path] - Stage HuggingFace tokenizer.json into tasks/data/.tokenizers/.
  - estimateTokensFromBytes(cls, text: str, is_code: bool = False) -> int - Compute deterministic UTF-8 byte-divisor offline token estimate.
  - countText(self, text: str, is_code: bool = False, prefer_online: bool = False, api_key: Optional[str] = None, model: str = DEFAULT_REST_MODEL) -> Tuple[int, str] - Return (token_count, source) for text with zero PyTorch imports.
  - countTokens(self, text: str, is_code: bool = False) -> int - Return integer Gemini token count for text.
  - countTurnParts(self, prompt_text: str = '', thinking_text: Optional[str] = None, response_text: str = '', prefer_online: bool = False, api_key: Optional[str] = None, model: str = DEFAULT_REST_MODEL) -> Dict[str, Any] - Count prompt, thinking, response, and total tokens with provenance.
  - countBatch(self, texts: Sequence[str], is_code: bool = False, prefer_online: bool = False, api_key: Optional[str] = None, model: str = DEFAULT_REST_MODEL) -> Dict[str, Any] - Count a sequence of texts and return per-item counts and total.

### core/lib/python/mxy/core/workspace/LocalOverlayLinker.py (157 lines, 5,860 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestLocalOverlayLinker.py))

- Summary: Idempotent symlink manager for private local overlay directories.
- Class LocalOverlayLinker - Wires config/local and <project>/data/local symlinks to overlay root.
  - __init__(self, projects_root: Path | str, overlay_root: Optional[Path | str] = None, environ: Optional[Mapping[str, str]] = None) -> None - Bind workspace root, resolved overlay root, and optional env.
  - discoverLinkSpecs(self) -> List[Tuple[str, Path, Path]] - Return (rel_link, link_path, target_dir) pairs matching overlay.
  - installLinks(self) -> Dict[str, Any] - Idempotently wire overlay symlinks without overwriting real dirs.
  - checkLinks(self) -> Dict[str, Any] - Verify overlay symlinks without mutating disk or real directories.

### core/lib/python/mxy/core/workspace/LocalOverlayResolver.py (150 lines, 5,941 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestLocalOverlayResolver.py))

- Summary: Private local overlay root resolver and symlink containment helper.
- Class LocalOverlayResolver - Resolves private local overlay roots and validates overlay symlinks.
  - resolveOverlayRoot(cls, projects_root: Path | str, environ: Optional[Mapping[str, str]] = None) -> Path - Resolve overlay root via METAXY_ROOT, METACLAW_PARENT, or fallback.
  - normalizeRelPath(cls, raw_rel_path: str) -> Optional[str] - Normalize a workspace-relative POSIX path or return None if unsafe.
  - isOverlayRelPath(cls, raw_rel_path: str, allow_dir_root: bool = False) -> bool - Return True for config/local/** or <project>/data/local/** paths.
  - resolveAllowedTarget(cls, projects_root: Path | str, raw_rel_path: str, environ: Optional[Mapping[str, str]] = None, overlay_root: Optional[Path | str] = None, allow_dir_root: bool = False) -> Tuple[Optional[Path], Optional[Path], Optional[str]] - Validate target inside projects_root or allowed overlay root.
  - formatRel(cls, projects_root: Path | str, path: Path | str, environ: Optional[Mapping[str, str]] = None, overlay_root: Optional[Path | str] = None) -> Optional[str] - Map a projects_root or active overlay path to relative POSIX form.

### core/lib/python/mxy/core/workspace/NamespaceCodemod.py (504 lines, 21,265 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestNamespaceCodemod.py))

- Summary: Deterministic in-place package namespace codemod from wmc to mxy.
- Class NamespaceCodemod - Plans, validates, applies, and rolls back wmc-to-mxy package renames.
  - __init__(self, projects_root: Optional[str | Path] = None, old_ns: str = DEFAULT_OLD_NS, new_ns: str = DEFAULT_NEW_NS, extra_projects: Sequence[str] = ()) -> None - Bind workspace root, source/target namespaces, and compiled regexes.
  - discoverNamespaceMoves(self) -> List[Tuple[str, str]] - Discover sorted (old_rel, new_rel) package directory rename pairs.
  - mapPostMovePath(self, rel_path: str) -> str - Rewrite workspace-relative path segment from old_ns to new_ns.
  - shouldTransformFile(self, rel_path: str) -> bool - Return True when rel_path is eligible for Stage-5 text codemod.
  - transformText(self, rel_path: str, text: str) -> str - Apply deterministic wmc-to-mxy text rewrites to one eligible file.
  - planWorkspace(self) -> Dict[str, Any] - Compute full in-memory directory move and text rewrite plan.
  - validatePlan(self, plan: Mapping[str, Any], check_node: bool = True) -> Dict[str, Any] - Validate target collisions, Python AST, JSON, and optional Node JS.
  - applyPlan(self, plan: Mapping[str, Any]) -> Dict[str, Any] - Verify TOCTOU digests, move namespace dirs, and write rewritten files.
  - rollbackReceipt(self, receipt: Mapping[str, Any]) -> Dict[str, Any] - Restore pre-edit contents and reverse moved namespace directories.

### core/lib/python/mxy/core/workspace/PackageExports.py (240 lines, 9,472 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestPackageExports.py))

- Summary: PEP 549 and PEP 562 one-class-per-file lazy package export binder.
- Class _PackageExportModule(types.ModuleType) - PEP 549 ModuleType subclass intercepting leaf submodule bindings.
- Class PackageExports - Binds one-class-per-file leaf packages lazily via PEP 549 and PEP 562.
  - isExportableModule(cls, mod_name: str, is_pkg: bool = False) -> bool - Return True when mod_name is a public non-test leaf class module.
  - discoverClassNames(cls, pkg_path: Iterable[str]) -> List[str] - Return sorted exportable class module names found in pkg_path.
  - unwrapSubmoduleAttr(cls, pkg_name: str, symbol_name: str, value: Any) -> Any - Extract class attribute when value is a matching leaf submodule.
  - installModuleClass(cls, pkg_name: str) -> Optional[types.ModuleType] - Upgrade sys.modules[pkg_name] in place to PEP 549 export module.
  - loadSymbol(cls, pkg_name: str, pkg_globals: MutableMapping[str, Any], symbol_name: str) -> Any - Import pkg_name.symbol_name, cache class in globals, and return it.
  - makeGetattr(cls, pkg_name: str, pkg_globals: MutableMapping[str, Any]) -> Callable[[str], Any] - Build a PEP 562 module __getattr__ hook backed by loadSymbol.
  - makeDir(cls, pkg_globals: MutableMapping[str, Any]) -> Callable[[], List[str]] - Build a PEP 562 module __dir__ hook merging globals and __all__.
  - bindPackage(cls, pkg_name: str, pkg_path: Iterable[str], pkg_globals: MutableMapping[str, Any], eager: bool = False) -> Tuple[List[str], Callable[[str], Any], Callable[[], List[str]]] - Install PEP 549 module class, populate __all__, and bind hooks.

### core/lib/python/mxy/core/workspace/ProjectPromptRegistry.py (735 lines, 30,419 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestProjectPromptRegistry.py))

- Summary: Zero-CWD registry and hygiene verifier for root/project AGENTS.md and runtime profiles.
- Class ProjectPromptRegistry - Loads model-agnostic AGENTS.md briefings, runtime profiles, and hygiene checks.
  - __init__(self, projects_root: Optional[str | Path] = None) -> None - Anchor registry to PROJECTS_ROOT via BaseWorkspacePaths without Path.cwd().
  - discoverProjects(self) -> List[str] - Return sorted formal MetaClaw project names under projects_root.
  - getRuntimeProfile(self, profile_id: str, strict: bool = False) -> Optional[Dict[str, Any]] - Load config/prompts/profiles/<profile_id>.md with snippet expansion.
  - getProjectAgentsBriefing(self, project_name: str, strict: bool = False) -> Optional[Dict[str, Any]] - Load <project_name>/docs/AGENTS.md metadata and content.
  - renderCompileProjectAgentsPrompt(self, project_name: str) -> str - Hydrate config/prompts/compile_project_agents_md.md for project.
  - composeAgentBriefing(self, project_names: Optional[Sequence[str]] = None, profile_id: Optional[str] = None, include_root: bool = True) -> Dict[str, Any] - Compose root AGENTS.md, project AGENTS.md sheets, and profile.
  - validateSprintLifecycleSync(self) -> Dict[str, Any] - Validate <= 80-col hygiene and Section 6 sync on runtime profiles.
  - validateSprintPromptTemplates(self) -> Dict[str, Any] - Validate zero backticks, Sprint P2.5 invariants, and Recon/tier ratchets.
  - validateAgentsHygiene(self, project_names: Optional[Sequence[str]] = None, check_root: bool = True, check_profiles: bool = True, check_snippets: bool = True) -> Dict[str, Any] - Validate existence, 25 KB / 8 KB caps, <= 80-col, and 0 backticks.
  - loadRegistry(self, profile_id: Optional[str] = None, project_names: Optional[Sequence[str]] = None) -> Dict[str, Any] - Build JSON-serializable prompt registry snapshot for HTTP bridge.

### core/lib/python/mxy/core/workspace/ProjectVersionManager.py (649 lines, 26,825 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestProjectVersionManager.py))

- Summary: Declarative project.json version manager, git tag delta, and release engine.
- Class ProjectVersionManager - Manages project.json manifests, lockstep versions, git deltas, and tags.
  - __init__(self, projects_root: Optional[str | Path] = None, git_runner: Optional[GitRunnerFn] = None, git_bin: str = 'git') -> None - Anchor manager to PROJECTS_ROOT with an injectable git runner seam.
  - parseSemver(cls, raw_version: str) -> Optional[Tuple[int, int, int]] - Parse 'X.Y.Z' or 'vX.Y.Z' into an integer (major, minor, patch).
  - manifestPath(self, project: str) -> Path - Return validated <project>/project.json path inside projects_root.
  - loadManifest(self, project: str) -> Dict[str, Any] - Load <project>/project.json or synthesize non-failing defaults.
  - initManifest(self, project: str, version: Optional[str] = None, overwrite: bool = False) -> Dict[str, Any] - Create <project>/project.json atomically and return descriptor.
  - readTargetVersions(self, project: str) -> Dict[str, Optional[str]] - Read current version values from project.json and version_targets.
  - checkProjectVersion(self, project: str, expected_version: Optional[str] = None) -> Dict[str, Any] - Verify manifest and target version parity for project.
  - bumpVersion(self, project: str, new_version: str, create_manifest: bool = False) -> Dict[str, Any] - Atomically bump project.json, version_targets, and lockstep peers.
  - latestGitTag(self, project: str, tag_prefix: Optional[str] = None) -> Optional[str] - Return highest SemVer git tag matching '{project}-v*', or None.
  - computeGitDelta(self, project: str, since_tag: Optional[str] = None) -> Dict[str, Any] - Compute git commits, changed files, shortstat, and dirty paths.
  - buildPreflightReport(self, project: str) -> Dict[str, Any] - Assemble structured release preflight and zero-backtick Markdown.
  - stagePreflightReport(self, project: str, out_dir: Optional[Path] = None) -> Dict[str, Any] - Write zero-backtick preflight Markdown into tasks/data/.packs/.
  - createReleaseTag(self, project: str, version: Optional[str] = None, message: str = '', confirm: bool = False, allow_dirty: bool = False) -> Dict[str, Any] - Cut a human-gated annotated '{project}-v{version}' git tag.

### core/lib/python/mxy/core/workspace/PromptDryVerifier.py (741 lines, 31,795 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestPromptDryVerifier.py))

- Summary: Zero-CWD static verifier for prompt DRY hygiene, shingles, and conflicts.
- WMC Imports: mxy.core (workspace)
- Class PromptDryVerifier - Audits hardcoded prompts, snippet bounds, shingles, and cap conflicts.
  - __init__(self, projects_root: Optional[str | Path] = None) -> None - Anchor verifier to PROJECTS_ROOT without Path.cwd().
  - discoverProjects(self) -> List[str] - Return sorted formal sibling project names under projects_root.
  - scanCodePrompts(self, project_names: Optional[Sequence[str]] = None) -> List[Dict[str, Any]] - Scan Python and JS source files across formal projects for prompts.
  - checkSnippetBounds(self) -> List[Dict[str, Any]] - Enforce 150-600 B snippet bounds (<=100 B root/macro wrapper exempt).
  - checkPromptTypography(self) -> List[Dict[str, Any]] - Enforce Option B inline backticks, 0 em-dashes, and 0 MOM refs.
  - checkShingleDedup(self) -> List[Dict[str, Any]] - Detect >=3-line duplicated prose shingles across config/prompts.
  - checkTier1Restatements(self) -> List[Dict[str, Any]] - Flag Tier-1 root AGENTS.md restatements inside config/prompts.
  - checkCoattachmentConflicts(self) -> List[Dict[str, Any]] - Detect numeric cap and Layer-A/B epoch conflicts across co-attachments.
  - verifyWorkspace(self, project_names: Optional[Sequence[str]] = None) -> Dict[str, Any] - Run all 6 prompt DRY, shingle, Tier-1, and conflict checks.
  - formatReport(cls, result: Mapping[str, Any]) -> str - Render an <=80-col CI/human report without inline backticks.
  - buildParser() -> argparse.ArgumentParser - Build zero-CWD CLI parser for PromptDryVerifier.
  - runCli(cls, argv: Optional[Sequence[str]] = None) -> int - Execute PromptDryVerifier CLI and return POSIX exit code.
  - main(cls, argv: Optional[Sequence[str]] = None) -> int - Backward-compatible CLI entrypoint alias on PromptDryVerifier.

### core/lib/python/mxy/core/workspace/PromptLoader.py (301 lines, 11,183 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestPromptLoader.py))

- Summary: Zero-CWD config/prompts/*.md loader with recursive snippet hydration.
- Class PromptLoader - Loads shared Markdown prompts and snippets with cycle-safe hydration.
  - __init__(self, projects_root: Optional[str | Path] = None, prompts_dir: Optional[str | Path] = None) -> None - Bind workspace root and config/prompts directory without Path.cwd.
  - computeSha12Text(text: str) -> str - Compute 12-character lowercase hex SHA-256 digest of UTF-8 text.
  - isIgnoredPromptFile(filename: str) -> bool - Return True if filename is an OS/editor backup, swap, or lock.
  - normalizeStem(name_or_stem: str) -> str - Strip optional trailing .md extension and whitespace from a key.
  - loadSnippets(self) -> Dict[str, str] - Load raw Markdown snippets with config/prompts/snippets precedence.
  - expandSnippets(self, raw_text: str, snippets: Optional[Mapping[str, str]] = None, max_depth: int = DEFAULT_MAX_SNIPPET_DEPTH, strict: bool = False) -> str - Recursively expand {{SNIPPET:name}} macros with cycle/depth guards.
  - hydrateTemplate(cls, expanded_text: str, variables: Optional[Mapping[str, Any]] = None, strict: bool = False) -> str - Substitute {{UPPER_SNAKE}} placeholders in one single pass.
  - readPromptTemplate(self, prompt_id: str, strict: bool = False, default_template: Optional[str] = None) -> str - Read config/prompts/<prompt_id>.md or project fallback and expand.
  - renderPrompt(self, prompt_id: str, variables: Optional[Mapping[str, Any]] = None, strict: bool = False, default_template: Optional[str] = None) -> str - Load prompt_id, expand snippets, and hydrate {{VAR}} placeholders.
  - loadAllPrompts(self) -> Dict[str, Any] - Load config/prompts/*.md and project fallbacks with snippets.

### core/lib/python/mxy/core/workspace/PromptSyncEngine.py (491 lines, 19,373 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestPromptSyncEngine.py))

- Summary: Compiles config/prompts Markdown templates into offline MV3 JSON catalogs.
- Class PromptSyncEngine - Compiles, syncs, prunes, and verifies offline MV3 prompt catalogs.
  - __init__(self, projects_root: Optional[Path] = None, prompts_dir: Optional[Path] = None, targets: Optional[Sequence[str]] = None) -> None - Bind workspace root, config/prompts directory, and sync targets.
  - normalizeLf(text: str) -> str - Normalize CRLF and CR line endings to LF.
  - computeSha12(cls, text: str) -> str - Compute 12-char lowercase hex SHA-256 over LF-normalized text.
  - computeSha256(cls, text: str) -> str - Compute 64-char lowercase hex SHA-256 over LF-normalized text.
  - extractSection(cls, markdown_text: str, section_title: str, strict: bool = True) -> str - Extract trimmed Markdown body beneath an ATX heading outside fences.
  - compileCatalog(self, strict: bool = True) -> Dict[str, Any] - Compile expanded prompts, profiles, and snippets into a dict.
  - serializeCatalog(cls, catalog: Mapping[str, Any]) -> str - Serialize a compiled prompt catalog as canonical 2-space UTF-8 JSON.
  - resolveTargetPaths(self, only_projects: Optional[Sequence[str]] = None) -> Tuple[List[Tuple[str, Path, str]], List[str]] - Resolve (project, abs_path, rel_path) catalog targets and errors.
  - pruneStaleFiles(self, dry_run: bool = False) -> List[str] - Remove backup clutter and unreferenced retired snippets.
  - stampAttributions(self, written_rels: Sequence[str], pre_shas: Optional[Mapping[str, Optional[str]]] = None) -> int - Record writer_kind='sync_prompts' in tasks/data/file_attributions.json.
  - syncTargets(self, only_projects: Optional[Sequence[str]] = None, dry_run: bool = False, prune_stale: bool = False) -> Dict[str, Any] - Compile config/prompts and write target prompts_catalog.json files.
  - checkTargets(self, only_projects: Optional[Sequence[str]] = None, disallow_backups: bool = False) -> Dict[str, Any] - Verify target prompts_catalog.json files match config/prompts.

### core/lib/python/mxy/core/workspace/PublicLeakAuditor.py (576 lines, 25,741 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestPublicLeakAuditor.py))

- Summary: Two-tier OPSEC and public-release leak auditor for public repositories.
- Class PublicLeakAuditor - Enforces Tier A immediate OPSEC blocks and Tier B pre-release scrub gates.
  - __init__(self, projects_root: Optional[str | Path] = None, manifest: Optional[RepoManifest] = None, max_file_bytes: int = DEFAULT_MAX_FILE_BYTES, git_bin: Optional[str] = None, run_cmd: Optional[Callable[..., subprocess.CompletedProcess[str]]] = None) -> None - Bind workspace root, RepoManifest, byte cap, and injectable git runner.
  - auditRepo(self, identifier_or_entry: str | Mapping[str, Any], strict: bool = False) -> Dict[str, Any] - Audit one public repository entry and return Tier A and Tier B findings.
  - auditRepos(self, repo_ids: Optional[Sequence[str]] = None, strict: bool = False, present_only: bool = True) -> Dict[str, Any] - Audit all or selected public repositories across the workspace.
  - formatReport(cls, result: Mapping[str, Any]) -> str - Render a concise zero-backtick OPSEC audit summary.

### core/lib/python/mxy/core/workspace/RepoManifest.py (474 lines, 19,623 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestRepoManifest.py))

- Summary: Split public and private repository manifest loader and registry.
- Class RepoManifest - Loads, merges, validates, and updates split public and local repo manifests.
  - __init__(self, projects_root: Optional[str | Path] = None, public_path: Optional[str | Path] = None, local_path: Optional[str | Path] = None) -> None - Bind workspace root and public/local manifest file paths.
  - loadPublic(self) -> Dict[str, Any] - Load tracked public config/repos.json manifest.
  - loadLocal(self) -> Dict[str, Any] - Load gitignored private config/local/repos.json manifest if present.
  - loadLeakPolicy(self) -> Dict[str, Any] - Return merged local leak_policy rules and private repository slugs.
  - resolveRepoDir(self, entry: Mapping[str, Any]) -> Optional[Path] - Resolve existing workspace, symlinked, or overlay repo directory.
  - isRepoPresent(self, entry: Mapping[str, Any]) -> bool - Return True when the repo directory or bundled core exists on disk.
  - listRepos(self, visibility: Optional[str] = None, present_only: bool = False) -> List[Dict[str, Any]] - Return public and local repo entries merged by repo id.
  - getRepo(self, identifier: str) -> Optional[Dict[str, Any]] - Resolve one repo by id, dir, target_dir, or root bundled dir.
  - registerRepo(self, entry: Mapping[str, Any], local: Optional[bool] = None) -> Dict[str, Any] - Register or update a repo entry in public or local repos.json.
  - unregisterRepo(self, identifier: str, local: Optional[bool] = None) -> Dict[str, Any] - Remove a repository entry matching identifier from public or local.
  - verifyScale(self, strict_registered: bool = False) -> Dict[str, Any] - Verify OPSEC split and arbitrary 1..N project subset readiness.

### core/lib/python/mxy/core/workspace/Stage6Cutover.py (712 lines, 32,678 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestStage6Cutover.py))

- Summary: Declarative Stage-6 directory, subpackage, and text cutover planner.
- Class Stage6Cutover - Plans, transforms, and validates Stage-6 folder and package cutovers.
  - __init__(self, projects_root: Optional[str | Path] = None, rules: Optional[Mapping[str, Any]] = None) -> None - Bind workspace root, cutover ruleset, and compiled regex patterns.
  - mapPostMovePath(self, rel_path: str) -> str - Map pre-cutover workspace-relative path to its post-cutover path.
  - planMoves(self) -> List[Tuple[str, str]] - Plan ordered outer-to-inner (src_rel, dst_rel) moves on disk.
  - shouldTransformFile(self, pre_rel: str) -> bool - Return True when pre_rel is eligible for Stage-6 text codemods.
  - transformText(self, pre_rel: str, post_rel: str, text: str) -> str - Transform one file's source text from Stage-5 to Stage-6.
  - planWorkspace(self) -> Dict[str, Any] - Build complete in-memory Stage-6 move, delete, and rewrite plan.
  - validatePlan(self, plan: Mapping[str, Any], check_node: bool = True) -> Dict[str, Any] - Validate virtual post-move collisions, Python AST, JSON, and JS.

### core/lib/python/mxy/core/workspace/VendorSyncEngine.py (634 lines, 25,033 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestVendorSyncEngine.py))

- Summary: Deterministic SHA-256 vendor-sync engine for Chrome MV3 shared ES6 subpackages.
- Class VendorSyncEngine - Syncs, prunes, and verifies pinned copies of mxy/common JS modules inside MV3 extensions.
  - __init__(self, projects_root: Optional[Path] = None, config_path: Optional[Path] = None, root_policy_path: Optional[Path] = None) -> None - Bind workspace root, vendor_targets.json, and root policy paths.
  - computeSha12(body: str) -> str - Compute 12-char lowercase hex SHA-256 of LF-normalized body text.
  - renderVendoredModule(cls, src_rel: str, raw_source: str) -> str - Wrap raw_source with a deterministic 2-line SHA-256 LF header.
  - parseVendoredModule(cls, vendored_text: str) -> Optional[Dict[str, str]] - Parse provenance header and extract body from a synced target file.
  - loadConfig(self) -> Dict[str, Any] - Load and validate vendor_targets.json.
  - renderRootPolicyModule(self) -> str - Render deterministic WorkspaceRootPolicy.js with SHA-256 header.
  - syncTargets(self, only_projects: Optional[List[str]] = None, dry_run: bool = False, prune_stale: bool = False) -> Dict[str, Any] - Generate policy JS and sync upstream common JS modules into targets.
  - checkTargets(self, only_projects: Optional[List[str]] = None, allow_pinned: bool = True) -> Dict[str, Any] - Verify generated and vendored copies match headers and upstream.

### core/lib/python/mxy/core/workspace/VenvSyncEngine.py (363 lines, 13,739 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestVenvSyncEngine.py))

- Summary: Unified .venv bootstrapper, uv compile/sync engine, and stamp gate.
- Class VenvSyncEngine - Manages PROJECTS_ROOT/.venv creation, uv/pip sync, and SHA-256 stamps.
  - __init__(self, projects_root: Optional[str | Path] = None, venv_root: Optional[str | Path] = None, prompt: str = DEFAULT_PROMPT, which_fn: Optional[WhichFn] = None, run_cmd: Optional[CmdRunner] = None, python_executable: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None) -> None - Bind workspace root, target .venv, prompt, and injectable seams.
  - venvPythonPath(self) -> Path - Return target Python executable path inside self.venv_root.
  - lockPath(self) -> Path - Return path to compiled .venv/requirements.lock.txt.
  - stampPath(self) -> Path - Return path to .venv/requirements.stamp SHA-256 digest file.
  - discoverRequirements(self) -> List[Path] - Discover sorted <project>/requirements.txt files across siblings.
  - computeRequirementsSha256(self, req_files: Optional[Sequence[Path]] = None) -> str - Compute deterministic SHA-256 over discovered requirements.txt.
  - ensureVenv(self) -> Dict[str, Any] - Create PROJECTS_ROOT/.venv with '--prompt mxy' if absent.
  - checkStamp(self) -> Dict[str, Any] - Compare live requirements SHA-256 against .venv/requirements.stamp.
  - syncRequirements(self, force: bool = False) -> Dict[str, Any] - Ensure .venv, compile/sync sibling requirements, and write stamp.
  - ensureSynced(self, create_if_missing: bool = False) -> Dict[str, Any] - Re-sync requirements automatically when requirements.stamp drifts.

### core/lib/python/mxy/core/workspace/WorkspaceEnvInstaller.py (731 lines, 32,937 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestWorkspaceEnvInstaller.py))

- Class WorkspaceEnvInstaller - Installs metaclaw_workspace.pth and zero-CWD named CLI wrappers.
  - __init__(self, projects_root: Optional[str | Path] = None, venv_root: Optional[str | Path] = None, default_venv: Optional[str | Path] = None, site_packages_dir: Optional[str | Path] = None, python_executable: Optional[str | Path] = None, environ: Optional[Mapping[str, str]] = None, sys_prefix: Optional[str | Path] = None, sys_base_prefix: Optional[str | Path] = None, runner: Optional[Callable[[List[str], Dict[str, str]], int]] = None, venv_sync: Optional[VenvSyncEngine] = None, dep_verifier: Optional[DependencyHygieneVerifier] = None) -> None - Configure workspace root, virtualenv seams, and subprocess runner.
  - discoverPythonLibDirs(self) -> List[Path] - Return ordered <project>/lib/python paths with core/common first.
  - resolveVenvRoot(self) -> Optional[Path] - Resolve virtualenv root preferring explicit arg or unified .venv.
  - resolveSitePackagesDir(self, venv_root: Optional[Path] = None) -> Optional[Path] - Locate site-packages inside the resolved virtualenv root.
  - resolvePythonExecutable(self, venv_root: Optional[Path] = None) -> Path - Return target Python executable preferring the active virtualenv.
  - renderPthContent(self) -> str - Render PEP 420 .pth content ordering core/common lib/python first.
  - renderWrapperScript(self, binary_name: str, python_exe: Optional[Path] = None, venv_root: Optional[Path] = None) -> str - Render zero-CWD executable Python CLI wrapper for binary_name.
  - installEnv(self, require_venv: bool = False, include_root_bin: bool = True, sync_deps: bool = False) -> Dict[str, Any] - Write .pth, sync .venv deps, install CLI wrappers, and wire overlays.
  - checkEnv(self, require_venv: bool = False, include_root_bin: bool = True, check_deps: bool = False, check_node: bool = False) -> Dict[str, Any] - Verify .pth, CLI wrappers, stamps, Node >= 22, and overlay symlinks.
  - resolveDispatchTarget(self, binary_name: str, argv: Sequence[str] = ()) -> Tuple[Optional[Path], List[str], Optional[str]] - Resolve (script_path, forwarded_args, message) for binary_name.
  - dispatchCli(self, binary_name: str, argv: Sequence[str] = ()) -> int - Dispatch binary_name with argv to its Zero-CWD target script.

### core/lib/python/mxy/core/workspace/WorkspaceStagingCleaner.py (233 lines, 9,580 bytes | Test: OK (core/tests/python/mxy/core/workspace/TestWorkspaceStagingCleaner.py))

- Summary: Symlink-free staging cleaner rotating replaced project/data trees to .trash.
- Class WorkspaceStagingCleaner - Validates project/data depth >= 3 paths and rotates into data/.trash.
  - __init__(self, projects_root: Optional[str | Path] = None, clock_fn: Callable[[], float] = time.time) -> None - Bind resolved workspace root and clock seam without Path.cwd().
  - validateTarget(self, target_path: str | Path) -> Path - Validate lexical depth >= 3 inside project/data with zero symlinks.
  - trashDirFor(self, target_path: str | Path) -> Path - Return validated project/data/.trash path for target_path.
  - rotateToTrash(self, target_path: str | Path) -> Optional[Path] - Atomically move an existing project/data target into data/.trash.
  - prepareCleanDir(self, target_path: str | Path) -> Dict[str, Any] - Rotate any existing target into data/.trash and mkdir a clean dir.
  - replaceFromStaging(self, staging_path: str | Path, target_path: str | Path) -> Dict[str, Any] - Rotate existing target_path into .trash and move staging_path in.

## 3. JavaScript Extension & Library Modules

### core/lib/javascript/mxy/core/chromex/AlternatePickerAdapter.js (744 lines, 73,249 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestAlternatePickerAdapter.js))

- Class AlternatePickerAdapter - Adapter handling dialog, bottom-sheet, segmented pill, Periodic-Table, and two-step thinking menus.
  - constructor(runtime = null) - Initializes AlternatePickerAdapter with optional runtime reference.
  - get name() - Returns the canonical adapter identifier.
  - async ensureThinkingLevel(targetLevel, opts = {}, doc = globalThis.document) - Synchronizes thinking level across segmented pills, dialogs, bottom-sheets, and two-step menus.
  - async ensureModelAndThinking(targetModel, targetLevel = null, opts = {}, doc = globalThis.document) - Synchronizes both target model and thinking level with closest-live catalog fallback.
  - static getMainWorldBootstraps() - Returns ordered self-contained MAIN-world bootstrap functions with zero ES6 closures.
  - static getMainWorldBootstrap() - Returns the primary MAIN-world alternate-picker runner stage function.
  - static installInCurrentContext(targetKernel = null) - Installs all alternate-picker stages in deterministic order and returns the kernel.

### core/lib/javascript/mxy/core/chromex/CdpTabKeepAwake.js (746 lines, 58,204 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestCdpTabKeepAwake.js))

- Class CdpTabKeepAwake - Manages per-tab chrome.debugger focus/screencast keep-awake and CDP file-input upload escalation.
  - constructor(opts = {}) - Initializes per-tab debugger state, counters, and event listeners.
  - bindChromeApi(chromeApi = globalThis.chrome) - Binds chrome.debugger and chrome.tabs listeners idempotently.
  - isHeld(tabId) - Returns true when tabId holds an active keep-awake record.
  - isSuppressedByUser(tabId) - Returns true when user dismissed the debugger banner for tabId.
  - clearUserSuppression(tabId) - Clears canceled_by_user suppression on tabId upon explicit start.
  - getTabStatus(tabId) - Returns a shallow status snapshot for tabId and screencast counters.
  - static createIpcBreaker(opts = {}) - Creates a TabIpcBreaker wired to detach chrome.debugger when a tab hangs.
  - async acquire(tabId, opts = {}) - Attaches chrome.debugger to tabId and enables CDP focus (screencast opt-in).
  - async syncActive(tabId, active = true, opts = {}) - Acquires keep-awake when active is true and releases when false.
  - async uploadFilesViaDebugger(tabId, fileSpecs = [], opts = {}) - Escalates attachment staging sequentially with live tray diff.
  - async release(tabId, reason = "released", opts = {}) - Stops active screencast and detaches debugger without touching DevTools.
  - async releaseAll(reason = "dispose", opts = {}) - Releases all currently tracked keep-awake tabs cleanly.
  - static async stageWithColdEscalation(tabId, { runStageFn, runReadyFn = null, fileSpecs = [], prompt = "", isColdTab = false, editorWaitMs = 15000, keepAwake = null, chromeApi = globalThis.chrome, sleepFn = null, opts = {} } = {}) - Stages files and prompt with CDP escalation and chip settling.
  - static async notifyStageErrorInTab(tabId, errText, { fileSpecs = [], msg = {}, kind = "stage", brandLabel = "MetaClaw", noticeType = "WMC_SHOW_NOTICE", bannerId = "wmc-gemx-stage-error-banner", injectedAttr = "data-gemx-injected", chromeApi = globalThis.chrome, sleepFn = null, keepAwake = null, opts = {} } = {}) - Surfaces a stage error or warning via HUD notice or MAIN-world banner.
  - static async clearStageErrorBannerInTab(tabId, { keepAwake = null, chromeApi = globalThis.chrome, ipcBreaker = null } = {}) - Clears any injected stage-error banner in tabId once chips mount.
- Public Functions:
  - installCdpTabKeepAwakeRouter(keepAwake, chromeApi = globalThis.chrome) - Installs MV3 runtime.onMessage handlers for CdpTabKeepAwake messages.

### core/lib/javascript/mxy/core/chromex/DomFileChipHelper.js (309 lines, 26,483 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestDomFileChipHelper.js))

- Summary: Generic zero-closure MAIN-world DOM file-chip matcher, tray inspector, and drop-target helper.
- Class DomFileChipHelper - Encapsulates generic DOM file-chip matching, tray inspection, and drop-target discovery.
  - static toSafeUploadName(rawName) - Normalizes a filename for attachment trays, wrapping .json and .dot with .txt.
  - static extractUploadStem(safeName) - Extracts the lowercase stem of a safe upload filename for chip comparisons.
  - static doesChipEntryMatchSpec(chipLabel, spec, opts = null) - Returns true when a rendered attachment chip label matches a normalized spec.
  - static hasNewChipForSpec(preLabels, curLabels, spec) - Returns true when curLabels contains a newly appeared chip matching spec.
  - static findMissingSpecsAgainstChips(fileNames, chipLabels, stepVerified = null) - Returns normalized specs from fileNames without a matching chip in chipLabels.
  - static hasUploadAffordanceInDoc(doc = globalThis.document, visFn = null) - Returns true when doc exposes an enabled upload button, file input, or dropzone.
  - static collectAttachmentChips(doc = globalThis.document, visFn = null, cleanFn = null) - Collects visible attachment chip entries and metadata from doc's composer zone.
  - static collectPriorityDropTargets(doc = globalThis.document, editorEl = null) - Collects prioritized dropzone and composer targets from doc for file dispatch.
  - static getMainWorldBootstrap() - Returns the self-contained MAIN-world chip-helper bootstrap function.
  - static getMainWorldBootstraps() - Returns the ordered array of native zero-closure MAIN-world stage functions.
  - static installInCurrentContext(targetRt = null) - Installs all chip-matching and tray-DOM runtime helpers onto targetRt or window.

### core/lib/javascript/mxy/core/chromex/FlightEventRingBuffer.js (158 lines, 6,075 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestFlightEventRingBuffer.js))

- Class FlightEventRingBuffer - Bounded FIFO ring buffer storing up to 50 state-transition and picker flight events.
  - constructor(capacity = FlightEventRingBuffer.DEFAULT_CAPACITY) - Creates a bounded flight event ring buffer with default capacity of 50 events.
  - get capacity() - Returns maximum ring buffer event capacity.
  - get size() - Returns current number of buffered flight events.
  - record(eventInput = {}) - Appends a structured flight event and evicts oldest entry when exceeding capacity.
  - recordStateTransition(fromState, toState, detail = "") - Records a state transition when fromState and toState differ; returns entry or null.
  - snapshot() - Returns a shallow-cloned chronological array of buffered flight events.
  - clear() - Clears all buffered flight events in place.
  - static getMainWorldBootstrap() - Returns the self-contained MAIN-world bootstrap function with zero ES6 module closures.
  - static installInCurrentContext() - Installs the flight ring buffer helpers and runtime hooks in the current context.

### core/lib/javascript/mxy/core/chromex/FsHandleStore.js (167 lines, 5,559 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestFsHandleStore.js))

- Class FsHandleStore - IndexedDB FileSystemDirectoryHandle store, permission verifier, relative
  - constructor(opts = {})
  - open(idbFactory = globalThis.indexedDB)
  - async saveHandle(handle, key = this.defaultKey, idbFactory = globalThis.indexedDB)
  - async loadHandle(key = this.defaultKey, idbFactory = globalThis.indexedDB)
  - static async verifyPermission(handle, readWrite = true, allowPrompt = true)
  - static splitRelPath(relPath)
  - static async resolveDirChain(rootDirHandle, dirs, createDirs = false)
  - static async readTextFile(rootDirHandle, relPath)
  - static async readBinaryBase64(rootDirHandle, relPath, sliceBytes = FsHandleStore.DEFAULT_BASE64_SLICE_BYTES)
  - static async writeTextFile(rootDirHandle, relPath, content)
  - static async removeEntryIfExists(rootDirHandle, relPath)

### core/lib/javascript/mxy/core/chromex/GemMenuPopoverAdapter.js (226 lines, 14,543 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGemMenuPopoverAdapter.js))

- Summary: Primary gem-menu and CDK overlay popover thinking-level adapter with hidden-tab sleep routing.
- Class GemMenuPopoverAdapter - Adapter driving Gemini primary gem-menu and CDK overlay popover picker surface.
  - constructor(runtime = null) - Initializes GemMenuPopoverAdapter with optional runtime reference.
  - get name() - Returns the canonical adapter identifier.
  - async ensureThinkingLevel(targetLevel, opts = {}, doc = globalThis.document) - Synchronizes thinking level via runtime ensureThinkingLevelOnly or standalone gem-menu scan.
  - static getMainWorldBootstraps() - Returns ordered self-contained MAIN-world bootstrap functions with zero ES6 closures.
  - static getMainWorldBootstrap() - Returns the primary MAIN-world runner stage function for single-step inspection.
  - static installInCurrentContext(targetKernel = null) - Installs standalone gem-menu helpers in the current context and returns the kernel.

### core/lib/javascript/mxy/core/chromex/GeminiAccountIdentity.js (228 lines, 11,052 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiAccountIdentity.js))

- Summary: Verified Google account identity extractor and account-scoped Gemini URL builder.
- Class GeminiAccountIdentity - Extracts verified Google account identity and constructs account-scoped Gemini URLs.
  - static extractVerifiedAccountIdentity(doc = globalThis.document, win = globalThis.window, urlStr = "") - Extracts verified Google account email, Gaia ID, and /u/N index from OneGoogleBar and WIZ_global_data.
  - static buildAccountScopedGeminiUrl(targetUrlOrPath = "/app", identityOrEmail = null, fallbackUrlStr = "") - Builds an account-scoped Gemini URL preferring same-origin /u/N paths with ?authuser=email fallback.
  - static getMainWorldBootstrap() - Returns the self-contained MAIN-world bootstrap function with zero ES6 module closures.
  - static installInCurrentContext() - Installs verified account identity helpers onto window and runtime in the current context.
- Public Functions:
  - extractVerifiedAccountIdentity(doc = globalThis.document, win = globalThis.window, urlStr = "") - Extracts verified Google account email, Gaia ID, and /u/N index from OneGoogleBar and WIZ_global_data.
  - buildAccountScopedGeminiUrl(targetUrlOrPath = "/app", identityOrEmail = null, fallbackUrlStr = "") - Builds an account-scoped Gemini URL preferring same-origin /u/N paths with ?authuser=email fallback.

### core/lib/javascript/mxy/core/chromex/GeminiComposerUploader.js (487 lines, 81,802 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiComposerUploader.js))

- Class GeminiComposerUploader - Encapsulates Stage-3 MAIN-world Quill composer, user-draft guard, and binary/audio attachment uploader.
  - static toSafeUploadName(rawName) - Normalizes a filename for Gemini's attachment tray, wrapping .json and .dot files with .txt.
  - static inferUploadMime(rawName, explicitMime = "", isBinary = false) - Normalizes upload MIME type to text/plain for UTF-8 text/code and canonical binary MIMEs.
  - static extractUploadStem(safeName) - Extracts the lowercase stem of a safe upload filename for chip-matching comparisons.
  - static doesChipEntryMatchSpec(chipLabel, spec, opts = null) - Returns true when a rendered Gemini attachment chip label matches a normalized upload spec.
  - static hasNewChipForSpec(preLabels, curLabels, spec) - Returns true when curLabels contains a newly appeared chip matching spec's stem prefix over preLabels.
  - static findMissingSpecsAgainstChips(fileNames, chipLabels, stepVerified = null) - Returns normalized specs from fileNames that do not yet have a matching chip in chipLabels.
  - static hasUploadAffordanceInDoc(doc = globalThis.document, visFn = null) - Returns true when doc exposes an enabled upload button, file input, or dropzone affordance.
  - static clearComposerAttachmentChips(doc = globalThis.document) - Click-removes all composer attachment chips and resets file inputs.
  - static pruneDuplicateAttachmentChips(doc = globalThis.document, expectedSpecs = []) - Click-removes numbered duplicate (1)/(2) chips when base chip exists.
  - static getMainWorldBootstrap() - Returns the self-contained Stage-3 MAIN-world bootstrap function with zero ES6 closures.
  - static getMainWorldBootstraps() - Returns the ordered array of native Stage-3 MAIN-world bootstrap functions.
  - static installInCurrentContext(targetRt = null) - Installs Stage-3 composer and uploader runtime helpers onto targetRt or window.

### core/lib/javascript/mxy/core/chromex/GeminiMainWorldKernel.js (403 lines, 25,732 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiMainWorldKernel.js))

- Summary: Self-contained Chrome MV3 MAIN-world Stage-1 state, sleep/rAF, and DOM geometry kernel.
- Class GeminiMainWorldKernel - Encapsulates Stage-1 MAIN-world state, velocity/auto-heal, CustomEvent sleep/rAF, and DOM helpers.
  - static getMainWorldBootstrap() - Returns the self-contained Stage-1 MAIN-world bootstrap function with zero ES6 closures.
  - static getMainWorldBootstraps() - Returns the ordered array of native Stage-1 MAIN-world bootstrap functions.
  - static getMainWorldSleepBootstrap() - Returns the self-contained MAIN-world hidden-tab CustomEvent sleep and rAF bridge bootstrap.
  - static installInCurrentContext(targetRt = null) - Installs all Stage-1 MAIN-world kernel primitives in the current context and returns version.

### core/lib/javascript/mxy/core/chromex/GeminiModalAndPickerRuntime.js (706 lines, 63,495 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiModalAndPickerRuntime.js))

- Class GeminiModalAndPickerRuntime - Encapsulates Stage-2 MAIN-world wellness modal dismissal and strict-IDLE thinking/model selection.
  - static dismissWellnessBreakModal(doc = globalThis.document) - Detects and clicks the dismiss or continue control on an open Gemini wellness-break modal.
  - static scrapeCatalogFromDoc(doc = globalThis.document, opts = {}) - Scrapes live bard-mode-switcher and CDK overlay model/thinking capabilities from doc.
  - static resolveClosestLiveOption(discoveredSnapshot, desired = {}) - Resolves the closest verified live model and thinking level when exact match is disabled.
  - static getMainWorldBootstrap() - Returns the self-contained Stage-2 MAIN-world bootstrap function with zero ES6 closures.
  - static getMainWorldBootstraps() - Returns the ordered array of native Stage-2 MAIN-world bootstrap functions.
  - static installInCurrentContext(targetRt = null) - Installs Stage-2 wellness dismissal and picker runtime helpers onto targetRt or window.

### core/lib/javascript/mxy/core/chromex/GeminiModelCatalogScraper.js (332 lines, 18,313 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiModelCatalogScraper.js))

- Summary: Scrapes live Gemini model/thinking pickers, caches per /u/{N} slot, and detects catalog drift.
- Class GeminiModelCatalogScraper - Scrapes live Gemini model/thinking pickers, caches per /u/{N} slot, and detects catalog drift.
  - static get VERSION() - Returns the scraper schema version string.
  - static normalizeSlotKey(urlOrSlot = "") - Extracts the non-negative integer /u/{N} account slot from a URL, path, or integer.
  - static slugifyModelLabel(rawLabel = "", rawId = "") - Normalizes a Gemini model label or identifier into a canonical lowercase slug.
  - static normalizeThinkingLevel(rawText = "") - Normalizes a thinking-level label into XHIGH, HIGH, MED, LOW, or NONE.
  - static scrapeCatalogFromDoc(doc = globalThis.document, opts = {}) - Scrapes live bard-mode-switcher and CDK overlay items and thinking levels from doc.
  - static buildSlotCatalogSnapshot(rawInput = {}, opts = {}) - Normalizes and caches a discovered model catalog snapshot keyed by /u/{N} slot.
  - static diffCatalogAgainstExpected(discoveredSnapshot, expectedCatalog, opts = {}) - Compares a discovered live catalog snapshot against expected_catalog for drift.
  - static resolveClosestLiveOption(discoveredSnapshot, desired = {}) - Resolves the closest verified live model and thinking level when exact match is unavailable.
  - static getMainWorldBootstrap() - Returns the primary MAIN-world catalog-scraper stage function with zero ES6 closures.
  - static getMainWorldBootstraps() - Returns the ordered array of native MAIN-world bootstrap functions with zero closures.
  - static installInCurrentContext(targetRt = null) - Installs all model catalog scraper stages onto targetRt or window in current context.

### core/lib/javascript/mxy/core/chromex/GeminiPageRuntime.js (300 lines, 17,842 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiPageRuntime.js))

- Class GeminiPageRuntime - ES6 wrapper for the self-contained Chrome MV3 MAIN-world Gemini DOM runtime.
  - static getMainWorldBootstrap() - Returns the self-contained MAIN-world bootstrap function suitable for executeScript serialization.
  - static getMainWorldPickerBootstrap() - Returns the self-contained MAIN-world picker, UI snapshot, and identity bootstrap function.
  - static getMainWorldWellnessBootstrap() - Returns the self-contained MAIN-world wellness-modal dismisser and strict IDLE picker guard bootstrap.
  - static getMainWorldSleepBootstrap() - Returns the self-contained MAIN-world hidden-tab CustomEvent sleep bridge bootstrap without hijacking global setTimeout.
  - static dismissWellnessBreakModal(doc = globalThis.document) - Detects and clicks the dismiss or continue control on an open Gemini wellness-break modal.
  - static serializeUiAnomalySnapshot(doc = globalThis.document, opts = {}) - Serializes a sanitized <= 8 KB UI anomaly DOM skeleton with zero chat or attachment text.
  - static extractVerifiedAccountIdentity(doc = globalThis.document, win = globalThis.window, urlStr = "") - Extracts verified Google account email, Gaia ID, and /u/N index from DOM and WIZ_global_data.
  - static buildAccountScopedGeminiUrl(targetUrlOrPath = "/app", identityOrEmail = null, fallbackUrlStr = "") - Builds an account-scoped Gemini URL preferring ?authuser=email with /u/N fallback.
  - static installInCurrentContext() - Installs the Gemini runtime, wellness/IDLE guards, sleep bridge, and picker/identity addon.
  - static toSafeUploadName(rawName) - Normalizes a filename for Gemini's attachment tray, wrapping .json and .dot files with .txt.
  - static extractUploadStem(safeName) - Extracts the lowercase stem of a safe upload filename for chip-matching comparisons.
  - static doesChipEntryMatchSpec(chipLabel, spec) - Returns true when a rendered Gemini attachment chip label matches a normalized upload spec.
  - static findMissingSpecsAgainstChips(fileNames, chipLabels) - Returns normalized specs from fileNames that do not yet have a matching chip in chipLabels.
  - static async waitForEditorReady(tabIdOrOpts = 15000, opts = {}, scriptingApi = globalThis.chrome?.scripting) - Waits up to maxWaitMs (default 15000ms) for Gemini's .ql-editor (and optional upload affordance) to mount.
  - static async attachAndPopulateOrSendInMainWorld(tabIdOrPayload = {}, payload = {}, scriptingApi = globalThis.chrome?.scripting) - Populates non-empty Quill prompt text first, uploads fileSpecs second, and optionally triggers Send in MAIN world.
  - static async executeInMainWorld(tabId, pageRunnerFn, payload, scriptingApi = globalThis.chrome?.scripting, opts = {}) - Ensures the MAIN-world bootstrap is mounted in tabId and executes pageRunnerFn with payload.

### core/lib/javascript/mxy/core/chromex/GeminiPageStateMonitor.js (669 lines, 32,982 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiPageStateMonitor.js))

- Class GeminiPageStateMonitor - Tracks canonical Gemini DOM lifecycle states, turn baselines, collapsed thinking, and strict non-code quota signals.
  - static get DEFAULT_CHAR_VELOCITY_WINDOW_MS() - Returns the default 2500ms character-velocity streaming tail window.
  - constructor(opts = {}) - Initializes stateful monitor counters, velocity/auto-heal windows, and transition history.
  - static get DEFAULT_STALE_STREAM_AUTO_HEAL_MS() - Returns the default 6000ms zero-delta auto-heal window for wedged baselines and streams.
  - ensureNodeTurnUid(node, prefix = "t") - Assigns or reads a stable monotonic turn UID on a user-query or model-response DOM node.
  - static extractNodeMessageId(node) - Extracts a server or Angular message identifier from a turn element or its immediate children if present.
  - static buildTurnFingerprint({ count = 0, uid = "", messageId = "", cleanText = "" } = {}) - Builds a deterministic turn fingerprint with UID, message ID, and text.
  - static evaluateBaselineAdvancement(baseline = {}, current = {}) - Evaluates whether a new user or model turn mounted relative to baseline.
  - static hasCompletedThoughtDurationLabel(headerText = "") - Returns true when thought header text reports completed duration.
  - static evaluateThinkingActivity(opts = {}) - Evaluates whether a turn is actively reasoning in thoughts or spinner.
  - static isHardStopRefusal(cleanText = "") - Returns true when cleanText begins with an explicit AGENTS.md HARD STOP refusal banner.
  - static classifyQuotaAndStreamErrors(opts = {}) - Disambiguates upload-session, rate-burst, quota-tier, and stream errors.
  - static evaluatePreMountRollback(opts = {}) - Computes pre-mount rollback telemetry including wiped chips and alerts.
  - static deriveCanonicalState(opts = {}) - Derives canonical page state from DOM signals, errors, and baseline.
  - markSubmissionStarted(baseline = null) - Records an outbound submission baseline so ambient state queries reflect SUBMITTED_PRE_MOUNT until settled.
  - clearActiveSubmission() - Clears any active outbound submission baseline and returns the monitor to IDLE when appropriate.
  - recordObservation(signalSnapshot = {}) - Updates velocity/auto-heal and rollback state and returns canonical state.

### core/lib/javascript/mxy/core/chromex/GeminiPickerAndIdentity.js (230 lines, 15,408 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiPickerAndIdentity.js))

- Class GeminiPickerAndIdentity - Static bootstrapper and backward-compatible facade for MAIN-world picker adapters and identity.
  - static getMainWorldBootstrap() - Returns the self-contained MAIN-world bootstrap function with zero ES6 module closures.
  - static getMainWorldBootstraps() - Returns the ordered array of native zero-closure MAIN-world stage bootstrap functions.
  - static installInCurrentContext() - Installs picker fallback adapters, flight ring buffer, snapshot, and identity in current context.

### core/lib/javascript/mxy/core/chromex/GeminiResponseActionBar.js (173 lines, 7,849 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiResponseActionBar.js))

- Summary: Reusable response action-bar helpers for raw Markdown extraction, >= 4-tick fencing, and clipboard copy.
- Class GeminiResponseActionBar - Extracts clean turn Markdown, wraps collision-safe >= 4-tick fences, and builds Copy action descriptors.
  - static findMaxBacktickRun(text = "") - Returns the length of the longest contiguous backtick run inside text.
  - static wrapMarkdownFence(rawMarkdown = "", opts = {}) - Wraps rawMarkdown in a collision-safe >= minTicks (default 4) backtick fence.
  - static extractRawMarkdown(turnOrText = "", opts = {}) - Extracts normalized raw Markdown from a string, turn record, or response DOM node.
  - static buildCopyPayload(turnOrText = "", actionId = GeminiResponseActionBar.ACTION_IDS.COPY_RAW_MD, opts = {}) - Builds the clipboard payload for either Copy Raw MD or Copy 4-Tick Fence.
  - static async copyTextToClipboard(text = "", opts = {}) - Copies text to the clipboard via navigator.clipboard with textarea execCommand fallback.
  - static buildActionDescriptors(turnOrText = "", opts = {}) - Builds reusable Copy Raw MD and Copy 4-Tick Fence action descriptors for a turn.

### core/lib/javascript/mxy/core/chromex/GeminiSidebarController.js (224 lines, 13,975 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiSidebarController.js))

- Summary: Self-contained Chrome MV3 MAIN-world Gemini left-sidebar canonical chat auto-renamer.
- Class GeminiSidebarController - Drives Gemini left-sidebar canonical sprint chat renaming with safe collapsed fallback.
  - static formatCanonicalSprintTitle(opts = {}) - Formats a canonical '<primary_project>: Sprint <sprint_id>' chat title.
  - static extractChatIdFromUrl(urlOrPath = "") - Extracts the lowercase Gemini chatId from a conversation URL or pathname.
  - static isSidebarMounted(doc = globalThis.document) - Returns true when Gemini's left conversation sidebar is mounted and visible in doc.
  - static findChatRowInSidebar(doc = globalThis.document, chatId = "") - Locates the active or chatId-matched conversation row in Gemini's left sidebar.
  - static async renameChatInSidebar(opts = {}, doc = globalThis.document) - Renames the target chat in Gemini's left sidebar via 3-dot More -> Rename idempotently.
  - static getMainWorldBootstrap() - Returns the self-contained MAIN-world sidebar bootstrap function with zero closures.
  - static getMainWorldBootstraps() - Returns the ordered array of native zero-closure MAIN-world sidebar stages.
  - static installInCurrentContext(targetRt = null) - Installs sidebar discovery and rename runtime helpers onto targetRt or window.

### core/lib/javascript/mxy/core/chromex/GeminiStreamAndStopRuntime.js (469 lines, 56,513 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiStreamAndStopRuntime.js))

- Summary: Self-contained Chrome MV3 MAIN-world Stage-4 stream, baseline, stop-glyph, and zombie-recovery runtime.
- Class GeminiStreamAndStopRuntime - Encapsulates Stage-4 MAIN-world stream polling, turn Markdown extraction, and zombie-stream Stop recovery.
  - static detectZombieReconnectBanner(doc = globalThis.document) - Detects an active non-code Reconnecting to response banner in doc and returns its text or empty string.
  - static getMainWorldBootstrap() - Returns the self-contained Stage-4 MAIN-world bootstrap function with zero ES6 closures.
  - static getMainWorldBootstraps() - Returns the ordered array of native Stage-4 MAIN-world bootstrap functions.
  - static installInCurrentContext(targetRt = null) - Installs Stage-4 stream, stop, Markdown, and zombie-recovery helpers onto targetRt or window.

### core/lib/javascript/mxy/core/chromex/GeminiUiAnomalySerializer.js (271 lines, 17,401 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiUiAnomalySerializer.js))

- Summary: Sanitized <= 8 KB UI anomaly DOM skeleton serializer with strict chat and draft redaction.
- Class GeminiUiAnomalySerializer - Serializes sanitized <= 8 KB UI anomaly DOM skeletons with zero chat or composer leakage.
  - static classifyNodePriority(el = null) - Classifies a candidate DOM element into priority bucket 0..3 for snapshot retention.
  - static serializeUiAnomalySnapshot(doc = globalThis.document, opts = {}) - Serializes a sanitized <= 8 KB DOM skeleton with zero chat prose, composer, or attachment text.
  - static sanitizeShortText(raw = "", maxLen = GeminiUiAnomalySerializer.MAX_LABEL_CHARS) - Sanitizes short UI control text, collapsing whitespace and redacting any email literals.
  - static utf8ByteLength(str = "") - Computes exact UTF-8 byte length of a string with pure-JS surrogate fallback.
  - static getMainWorldBootstrap() - Returns the self-contained MAIN-world bootstrap function with zero ES6 module closures.
  - static installInCurrentContext() - Installs the UI anomaly serializer onto window and runtime in the current context.
- Public Functions:
  - serializeUiAnomalySnapshot(doc = globalThis.document, opts = {}) - Serializes a sanitized <= 8 KB DOM skeleton with zero chat prose, composer, or attachment text.

### core/lib/javascript/mxy/core/chromex/GeminiUsageScraper.js (464 lines, 19,849 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestGeminiUsageScraper.js))

- Summary: Resilient parser for Gemini /u/{N}/usage 5-hour and weekly quota snapshots.
- Class GeminiUsageScraper - Extracts 5-hour and weekly quota percentages and reset epochs from Gemini usage pages.
  - static extractAccountSlot(urlOrSlot = "", fallbackSlot = 0) - Extracts non-negative integer /u/{N} account slot from a URL, path, or integer.
  - static buildUsageUrl(accountSlotOrUrl = 0, origin = GEMINI_DEFAULT_ORIGIN) - Builds the canonical https://gemini.google.com/u/{N}/usage endpoint URL.
  - static parsePercentage(rawVal) - Parses a percentage token or number into a clamped [0, 100] value, or null.
  - static parseResetTimestamp(rawInput, nowMs = Date.now()) - Parses relative countdowns, ISO dates, or wall times into epoch milliseconds.
  - static isSignInOrWafHtml(rawHtml = "", finalUrl = "") - Returns true when rawHtml indicates a Google /sorry WAF challenge or sign-in redirect.
  - static parseUsageHtml(htmlText = "", opts = {}) - Parses a /u/{N}/usage HTML or WIZ response string into a structured quota snapshot.
  - static parseUsageDom(doc, opts = {}) - Extracts a structured quota snapshot from a live or mock DOM Document or Element.
  - static parseUsageSnapshot(input, opts = {}) - Parses an HTML string, DOM root, or plain object into a normalized quota snapshot.

### core/lib/javascript/mxy/core/chromex/HumanPaceClock.js (169 lines, 7,844 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestHumanPaceClock.js))

- Class HumanPaceClock - Generates jittered 1.2-2.6s human dwell delays across MV3 service-worker and MAIN-world steps.
  - constructor(opts = {}) - Initializes a reusable dwell clock with optional range, rngFn, sleepFn, and skip defaults.
  - static resolveRange(opts = null) - Resolves normalized [minMs, maxMs] dwell bounds defaulting to 1200-2600ms.
  - static sampleDelayMs(opts = null) - Samples a jittered integer dwell duration in milliseconds, or 0 when skipped.
  - static async dwell(phase = "step", opts = {}) - Awaits a jittered 1.2-2.6s dwell delay for phase using injectable sleep or WorkerTimer.
  - sampleDelayMs(overrides = {}) - Samples a jittered dwell duration using instance defaults merged with overrides.
  - async dwell(phase = "step", overrides = {}) - Awaits a jittered dwell delay for phase using instance defaults merged with overrides.
  - static getMainWorldBootstrap() - Returns the zero-closure MAIN-world human-pace bootstrap function.
  - static getMainWorldBootstraps() - Returns the ordered array of zero-closure MAIN-world human-pace bootstrap functions.
  - static installInCurrentContext(targetRt = null) - Installs rt.dwellHumanPace onto targetRt or window in the current context.

### core/lib/javascript/mxy/core/chromex/KvPossessionLedger.js (749 lines, 35,004 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestKvPossessionLedger.js))

- Summary: CSPRNG multi-anchor Proof-of-KV-Possession pad, turn-pin, and KV-ACK verification ledger.
- Class KvPossessionLedger - Tracks CSPRNG multi-anchor Proof-of-KV-Possession pads, per-turn pins, and KV-ACK verification.
  - constructor(opts = {}) - Initializes a per-chat KV-possession ledger with optional crypto, chatScope, and maxKnownTurn bindings.
  - static classifyTurnBand(turnCount = 0) - Classifies turnCount into GREEN (0-19), YELLOW (20-23), or RED (24+) compaction-risk bands.
  - static generateHexSecret(hexLen = KvPossessionLedger.DEFAULT_HEX_LEN, cryptoApi = globalThis.crypto) - Generates a lowercase hexadecimal CSPRNG secret of hexLen characters via WebCrypto.
  - static stripFencedCodeBlocks(rawText = "") - Strips 3..6-backtick/tilde fenced blocks and inline backtick code spans so literals never spoof KV-ACK tags.
  - allocateFilePadId(preferredId = null) - Allocates or normalizes a monotonic F{n} file-pad identifier without colliding with prior file pads.
  - nextFilePadId() - Peeks the next unused monotonic F{n} file-pad identifier without mutating ledger state.
  - generateTurn1Pad(chatScope = this.chatScope, slotCount = KvPossessionLedger.DEFAULT_TURN1_SLOTS, opts = {}) - Mints and stores a 1-line 40-slot Turn-1 or late-bootstrap anchor_turn=k pad where each slot is used once.
  - generateFileEofPad(fileId = null, fileName = "attachment.txt", slotCount = KvPossessionLedger.DEFAULT_FILE_SLOTS) - Mints and registers an 8-slot attachment EOF pad trailer using monotonic F{n} identifiers.
  - registerFilePad(padSpec = {}, opts = {}) - Registers a file-EOF pad, rewriting duplicate F{n} IDs on different fileNames or recording legacy variants.
  - recordTurnPin(turnIndex, pinHex = null) - Records or mints the 6-hex breadcrumb pin for positive integer turnIndex and updates maxKnownTurn.
  - prepareOutboundChallenge(turnIndex, opts = {}) - Mints Turn-t pin and selects up to 3 un-echoed historical challenges (T1, midpoint T{m}, F{n}).
  - stampOutboundPrompt(promptText = "", turnIndex = 1, opts = {}) - Stamps an outbound user prompt idempotently with Turn-1/anchor_turn=k pad and tail WMC-KV challenge.
  - verifyAssistantResponse(responseText = "", expectedChallenge = null) - Verifies a settled assistant response against expectedChallenge outside fenced and inline code spans.
  - rehydrateFromDomTurns(domTurns = [], opts = {}) - Reconstructs pads, stamped t=N pins, maxKnownTurn, and consumed slots from rendered browser DOM turns.
  - toJSON() - Serializes ledger pads, stamped pins, monotonic counters, and consumed challenge state to plain JSON.
  - static fromJSON(snapshot = {}, opts = {}) - Hydrates a KvPossessionLedger instance from a serialized toJSON snapshot.
- Public Functions:
  - sanitizeIdentifier(rawVal, fallback = "chat", maxLen = 48) - Sanitizes a raw identifier into a bounded alphanumeric/underscore slug.
  - formatSlotNumber(slotNum, padWidth = 2) - Formats a 1-based slot number with leading zero-padding below 100.
  - normalizeChallengeKey(rawKey) - Normalizes a challenge key such as T1#02, F1#03, or T05 into canonical uppercase form.
  - parseSlotPairs(rawPairsText = "") - Parses whitespace-separated slot=hex pairs from a pad body string into a 1-based slot object.
  - maskPromptCodeSpans(rawPrompt = "") - Masks fenced (closed or unclosed) and inline code spans with non-whitespace sentinels for tail scans.

### core/lib/javascript/mxy/core/chromex/PeriodicTablePickerGuard.js (245 lines, 13,704 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestPeriodicTablePickerGuard.js))

- Summary: Zero-closure MAIN-world guard for dismissing and recovering from Periodic Table modals.
- Class PeriodicTablePickerGuard - Manages MAIN-world Periodic Table Easter-egg detection, dismissal, and picker entry hooks.
  - static getPreSyncBootstraps() - Returns zero-closure stages that run after menu overlay setup and before picker sync.
  - static getPostSyncBootstraps() - Returns zero-closure stages that wrap ensureThinkingLevelOnly and ensureModelSelected.
  - static getMainWorldBootstraps() - Returns all zero-closure Periodic Table guard stages in installation order.
  - static getMainWorldBootstrap() - Returns the primary Periodic Table detection bootstrap stage.
  - static installInCurrentContext(targetRt = null) - Installs all Periodic Table guard stages onto targetRt or window runtime.

### core/lib/javascript/mxy/core/chromex/PickerClosedPillResolver.js (605 lines, 36,303 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestPickerClosedPillResolver.js))

- Class PickerClosedPillResolver - Resolves closed/split model & thinking pills, per-tab cache, and picker DOM diagnostics.
  - static isExplicitModeSwitcher(el = null) - Returns true when el is or resides inside an explicit bard-mode-switcher target.
  - static async unoccludeMobileSidenav(doc = globalThis.document, opts = {}) - Collapses an open mobile sidenav occluding the header mode picker before inspection.
  - static normalizeSlotKey(urlOrSlot = "") - Extracts the non-negative integer /u/{N} account slot key from a URL, path, or number.
  - static normalizeModelAndGear(rawText = "") - Normalizes a raw picker label into canonical model family and thinking gear tokens.
  - static parseCurrentlyAriaLabel(rawText = "") - Parses 'Open mode picker, currently <Family> <Level>' aria-labels into family and gear.
  - static readPickerSpans(el = null) - Reads live .picker-primary-text and .picker-secondary-text closed pill spans.
  - static recordVerifiedPickerState(state = {}, opts = {}) - Records verified model family and thinking gear in the per-slot/pathname tab cache.
  - static invalidateVerifiedPickerCache(opts = {}) - Invalidates cached verified picker state for the active scope or all scopes.
  - static resolveClosedOrSplitPill(doc = globalThis.document, desired = {}, opts = {}) - Resolves closed/split pills, open-menu checked state, or cached verified tab state.
  - static buildPickerDiagnostics(doc = globalThis.document, ctx = {}) - Collects structured pillText, menuFound, activeSlot, and sibling diagnostics from doc.
  - static formatFailureDetail(diag = {}, prefix = "") - Formats structured picker DOM diagnostics into an explicit failure detail suffix.
  - static getMainWorldBootstraps() - Returns ordered zero-closure MAIN-world bootstrap stage functions.
  - static getMainWorldBootstrap() - Returns the primary MAIN-world stage function.
  - static installInCurrentContext(targetRt = null) - Installs closed-pill resolver stages onto targetRt or window runtime and returns it.

### core/lib/javascript/mxy/core/chromex/PickerSubmenuHelper.js (309 lines, 17,700 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestPickerSubmenuHelper.js))

- Class PickerSubmenuHelper - Handles Helium family parsing, closed-pill aria-labels, and two-step Thinking submenus.
  - static get FAMILY_TOKENS() - Returns canonical model family tokens including helium alongside hydrogen.
  - static normalizeModelText(raw = "") - Normalizes raw picker text by stripping icons, prefixes, and hyphen separators.
  - static extractFamily(raw = "") - Extracts the canonical lowercase model family token including helium.
  - static normalizeGear(raw = "") - Normalizes thinking effort text into XHIGH, HIGH, MED, LOW, or empty string.
  - static parseCurrentlyAriaLabel(rawText = "") - Parses 'Open mode picker, currently <Family> <Level>' aria-labels into family and gear.
  - static isThinkingSubmenuRow(elOrText, getTextParts = null) - Returns true when elOrText represents a collapsed Thinking level submenu row.
  - static findThinkingSubmenuRow(items = [], getTextParts = null) - Finds the first collapsed Thinking level submenu trigger row in items.
  - static async expandThinkingSubmenu(submenuEl, opts = {}) - Expands a collapsed Thinking level submenu row via click or keyboard navigation.
  - static async selectLevelFromSubmenu(spec, opts = {}) - Expands a collapsed Thinking level submenu and selects/verifies the requested gear.
  - static getMainWorldBootstraps() - Returns ordered zero-closure MAIN-world bootstrap stage functions.
  - static getMainWorldBootstrap() - Returns the primary MAIN-world core stage function.
  - static installInCurrentContext(targetRt = null) - Installs all PickerSubmenuHelper stages onto targetRt or window runtime.

### core/lib/javascript/mxy/core/chromex/PromptAttachmentGuard.js (740 lines, 30,730 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestPromptAttachmentGuard.js))

- Class PromptAttachmentGuard - Capture-phase guard preventing composer sends with missing attachments.
  - constructor(opts = {}) - Bind DOM handles, upload registry, bypass callbacks, and modal state.
  - static stripIgnoredRegions(rawText = "") - Strip fenced blocks, blockquotes, and WMC-KV stamps from prompt text.
  - static normalizeAttachmentToken(rawName = "") - Strip paths, __ prefixes, and .txt wrappers into {full, stem} tokens.
  - static editDistance(a = "", b = "") - Compute Levenshtein edit distance between two strings.
  - static doesCandidateMatchClaim(claimName = "", candidateName = "") - Match claim against candidate by stem, prefix, or edit distance <= 2.
  - static extractAttachmentClaims(rawText = "", chipCount = 0) - Extract named and 0-chip unnamed attachment claims from prompt text.
  - static evaluatePrompt(rawText = "", { chipLabels = [], registryNames = [] } = {}) - Evaluate prompt text against chips and registry for missing files.
  - collectAvailableAttachments() - Collect live composer chip labels and scoped uploadedRegistry names.
  - inspectCurrentComposer(editorEl = null) - Inspect current composer text and attachments and return verdict.
  - dismissModal(focusEditor = true) - Close the confirmation modal and return focus to the composer.
  - async forceSubmitPending() - Close the modal and submit the pending prompt with guard bypassed.
  - install() - Attach capture-phase keydown and click listeners idempotently.
  - uninstall() - Remove capture-phase listeners and close any open modal cleanly.

### core/lib/javascript/mxy/core/chromex/SafeTabSpawner.js (478 lines, 20,464 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestSafeTabSpawner.js))

- Class SafeTabSpawner - Coordinates rate-limited, same-window, WAF-aware Gemini tab creation across Chrome MV3 extensions.
  - constructor(opts = {}) - Initialize rate-limit windows, bound sleep, WAF cooldown, and clock.
  - static isSorryOrWafUrl(urlStr = "") - Returns true when urlStr points to Google's /sorry rate-limit challenge endpoint.
  - static isUnusualTrafficError(errOrText = "") - Returns true when an error message or page text indicates a Google /sorry unusual-traffic block.
  - static formatWafBlockMessage(detail = "", remainingMs = 0) - Formats an operator-facing diagnostic message when Google's /sorry block trips the circuit breaker.
  - static formatRetryWait(waitMs = 0) - Formats a millisecond retry cooldown into compact human-readable minutes and seconds (e.g. '3m 42s').
  - static sanitizeWindowBounds(rawBounds = null) - Sanitizes optional Chrome window bounds into integer {left, top, width, height} fields.
  - recordWafBlock(reason = "google_sorry_redirect", chromeApi = globalThis.chrome) - Latches the browser-wide WAF cooldown circuit breaker and invokes onWafTripped to halt background activity.
  - clearWafBlock(chromeApi = globalThis.chrome) - Clears any active WAF cooldown latch and resets persisted session block timestamps.
  - getWafStatus(chromeApi = globalThis.chrome) - Returns current WAF cooldown status and remaining milliseconds for chromeApi.
  - async inspectTabForWaf(tabId, chromeApi = globalThis.chrome) - Inspects tabId URL after navigation and trips the WAF circuit breaker if redirected to google.com/sorry.
  - claimTab(tabId, claimOwner = "claimed", chromeApi = globalThis.chrome) - Exclusively claim tabId for claimOwner; return false if taken.
  - isTabClaimed(tabId, chromeApi = globalThis.chrome) - Return true when tabId has already been exclusively claimed.
  - async openGeminiTab(opts = {}) - Open a Gemini tab or right-docked window with optional FIFO queuing and tab claim.

### core/lib/javascript/mxy/core/chromex/TabIpcBreaker.js (218 lines, 10,014 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestTabIpcBreaker.js))

- Class TabIpcBreaker - Per-tab 1-in-flight 4s IPC timeout circuit breaker for MV3 sendMessage and executeScript.
  - constructor(opts = {}) - Initializes per-tab in-flight locks, hung-tab pause map, and injectable timer seams.
  - isInFlight(tabId) - Returns true when tabId currently has an in-flight IPC call.
  - isTabHung(tabId) - Returns true when tabId tripped the timeout circuit breaker and is paused.
  - shouldSkipTick(tabId) - Returns true when periodic ticks for tabId must pause due to in-flight or hung state.
  - getTabState(tabId) - Returns a shallow diagnostic snapshot of in-flight and hung state for tabId.
  - resetTab(tabId) - Clears the hung-tab pause latch for tabId so ticks and IPC resume.
  - clearTab(tabId) - Removes all in-flight and hung tracking state for tabId on tab removal.
  - async runWithGuard(tabId, opName, invokeFn, opts = {}) - Enforces 1-in-flight concurrency and a 4s timeout circuit breaker around invokeFn.
  - async sendMessage(tabId, payload, opts = {}) - Sends a 1-in-flight 4s timeout-guarded chrome.tabs.sendMessage call to tabId.
  - async executeScript(tabId, injectSpec, opts = {}) - Runs a 1-in-flight 4s timeout-guarded chrome.scripting.executeScript call on tabId.
  - dispose() - Clears all tracked in-flight and hung tab states on teardown.

### core/lib/javascript/mxy/core/chromex/TabOwnerMutex.js (235 lines, 10,443 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestTabOwnerMutex.js))

- Summary: Coordinates exclusive tab ownership across competing WMC MV3 extensions via documentElement.dataset.wmcOwner.
- Class TabOwnerMutex - Manages DOM dataset tab-ownership leases, heartbeats, stale expiry, and MAIN-world execution.
  - constructor(opts = {}) - Initialize a tab mutex bound to an owner slug, lease token, TTL, clock, and optional document.
  - static normalizeOwner(rawOwner) - Normalize an extension owner slug to lowercase ASCII or return empty string if invalid.
  - static generateToken(owner = "wmc", nowMs = Date.now()) - Generate a unique per-instance lease token tagged with owner and timestamp.
  - static isLeaseStale(lease, nowMs = Date.now(), fallbackTtlMs = TabOwnerMutex.DEFAULT_TTL_MS) - Return true when a lease is unowned or its heartbeat exceeded its TTL.
  - readLease(opts = {}) - Read and decode the current tab ownership lease from documentElement.dataset.
  - acquire(opts = {}) - Acquire or re-entrantly renew exclusive tab ownership if unowned or stale.
  - heartbeat(opts = {}) - Refresh the active lease heartbeat when held by this owner and token.
  - release(opts = {}) - Release tab ownership and clear dataset keys when verified as current holder.
  - forceTakeover(opts = {}) - Forcibly claim tab ownership regardless of the existing holder.
  - canMountHud(opts = {}) - Check without mutating DOM whether this extension may mount a HUD on the tab.
  - async runInTab(tabId, action = "read", opts = {}) - Execute a zero-closure TabOwnerMutex operation in a browser tab via chrome.scripting.

### core/lib/javascript/mxy/core/chromex/TabSidePanelRouter.js (398 lines, 13,219 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestTabSidePanelRouter.js))

- Class TabSidePanelRouter - Shared Chrome MV3 per-tab sidepanel router, sidepanel-side tab resolver,
  - static install(opts = {}, chromeApi = globalThis.chrome)
  - static parseTabIdFromSearch(locationSearch = "")
  - static deriveAccountScopedUrl(currentTabUrl, origin, defaultUrl, appPathSuffix = "/app")
  - static async isTabOpen(tabId, chromeApi = globalThis.chrome)
  - static async resolveInitialTabId(initialTabId, origin = "", chromeApi = globalThis.chrome)
  - static async resolveLockedTab(opts = {}, chromeApi = globalThis.chrome)
  - static formatTabStateKey(keyPrefix, tabId = null)
  - static async loadIsolatedTabState(opts = {}, chromeApi = globalThis.chrome) - Loads isolated per-tab run state (<keyPrefix><tabId>) with live-tab verification:
  - static async saveIsolatedTabState(keyPrefix, tabId, stateObj, chromeApi = globalThis.chrome)
  - static async loadVersionedState(storageKey, schemaVersion, defaultState = {}, busyStatuses = [], pausedStatus = "PAUSED", chromeApi = globalThis.chrome)
  - static async saveVersionedState(storageKey, stateObj, chromeApi = globalThis.chrome)

### core/lib/javascript/mxy/core/chromex/ThinkingIdleGuard.js (230 lines, 8,858 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestThinkingIdleGuard.js))

- Summary: Guards pre-output thinking holds, phantom Stop latches, and DOM readiness.
- Class ThinkingIdleGuard - Evaluates 600s pre-output thinking holds and structural DOM readiness.
  - static bindMonitor(monitorCls) - Binds ThinkingIdleGuard onto a GeminiPageStateMonitor class seam.
  - static bindHostCallable(fn, receiver = globalThis) - Binds a host callable to its owning receiver to prevent Illegal invocation.
  - static hasCompletedDuration(headerText = "") - Returns true when headerText indicates a completed thought duration.
  - static evaluateThinking({ hasThoughtsContainer = false, thoughtHeaderText = "", hasBottomActionBar = false, ariaBusy = false, hasProgressSpinner = false, visibleChars = 0, stopVisible = false, hasExplicitError = false, stalledMs = 0, maxPreOutputStallMs = ThinkingIdleGuard.PRE_OUTPUT_THINKING_CAP_MS, maxPostOutputStallMs = ThinkingIdleGuard.POST_OUTPUT_THOUGHT_STALL_MS, } = {}) - Evaluates active pre-output (600s) and post-output (15s) thinking.
  - static hasTelemetryFooter(text = "") - Returns true when text contains a settled Context Telemetry footer.
  - static isSettledErrorStubText(text = "", { hasCodeBlocks = false } = {}) - Returns true when text is a short non-code canned Neon or platform error stub.
  - static canClearPhantomStop({ stopVisible = false, hasBottomActionBar = false, hasTurnTelemetry = false, hasTelemetryFooter = false, hasTelemetry = false, hasExplicitError = false, hasCodeBlocks = false, cleanTurnText = "", turnText = "", thinkingActive = false, uploadInProgress = false, replaySendActive = false, zeroDeltaMs = 0, minIdleMs = ThinkingIdleGuard.PHANTOM_STOP_AUTO_HEAL_MS, minErrorIdleMs = ThinkingIdleGuard.ERROR_STOP_AUTO_CLEAR_MS, } = {}) - Returns true when a phantom or error-stub Stop latch clears with zero char delta.
  - static canAutoHealStream({ stopVisible = false, explicitStoppedOrAbort = false, hasBottomActionBar = false, hasTurnTelemetry = false, hasTelemetryFooter = false, hasTelemetry = false, hasExplicitError = false, hasCodeBlocks = false, cleanTurnText = "", turnText = "", thinkingActive = false, uploadInProgress = false, replaySendActive = false, visibleChars = 0, hasNewModelTurn = false, zeroDeltaMs = 0, staleStreamAutoHealMs = ThinkingIdleGuard.PHANTOM_STOP_AUTO_HEAL_MS, minErrorIdleMs = ThinkingIdleGuard.ERROR_STOP_AUTO_CLEAR_MS, } = {}) - Evaluates whether a stalled stream, baseline, or error-stub Stop latch can auto-heal.
  - static normalizeStructuralSignals(raw = {}, opts = {}) - Normalizes raw or poll signals into structural DOM readiness fields.
  - static evaluateStructuralReadiness(raw = {}, opts = {}) - Evaluates structural DOM turn readiness with the 600s safety backstop.
  - static isPickerIdlePageState(pageState = "") - Returns true when pageState is IDLE or COMPLETE for picker checks.

### core/lib/javascript/mxy/core/chromex/UploadSpinnerTimeoutHelper.js (175 lines, 11,356 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestUploadSpinnerTimeoutHelper.js))

- Summary: Zero-closure MAIN-world 25s upload chip-spinner timeout, clear, and retry helper.
- Class UploadSpinnerTimeoutHelper - Encapsulates 25s UPLOADING chip-spinner timeout detection, wedged chip clearing, and 1-shot retry.
  - static resolveTimeoutMs(opts = null) - Resolves effective spinner timeout milliseconds, defaulting to 25000ms.
  - static isWedgedSpinnerActive(rt = null) - Returns true when the supplied runtime reports an active upload spinner.
  - static clearWedgedUploadChips(doc = globalThis.document, targetSpecs = []) - Click-removes wedged composer upload chips matching targetSpecs and resets file inputs.
  - static async waitForSpinnerOrTimeout(rtOrOpts = null, timeoutMs = UploadSpinnerTimeoutHelper.DEFAULT_SPINNER_TIMEOUT_MS, pollMs = 150) - Polls upload spinner activity until cleared or timeoutMs elapses.
  - static async runWithSpinnerTimeoutRetry(opts = {}) - Executes an upload attempt with bounded 1-shot clear-and-retry on spinner timeout.
  - static async waitColdTabPostUploadSettle(opts = {}) - Awaits the 2.5s post-upload settle delay on cold-tab uploads before submission.
  - static async dwellHumanPace(phase = "step", opts = {}) - Awaits a jittered 1.2-2.6s human dwell delay via HumanPaceClock.
  - static getMainWorldBootstrap() - Returns the self-contained MAIN-world spinner-timeout bootstrap function.
  - static getColdTabSettleBootstrap() - Returns the zero-closure MAIN-world cold-tab post-upload settle bootstrap stage.
  - static getMainWorldBootstraps() - Returns the ordered array of native zero-closure MAIN-world stage functions.
  - static installInCurrentContext(targetRt = null) - Installs upload spinner timeout recovery helpers onto targetRt or window.

### core/lib/javascript/mxy/core/chromex/WebTurnReadinessMonitor.js (489 lines, 17,846 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestWebTurnReadinessMonitor.js))

- Summary: Provider-agnostic structural DOM turn-readiness monitor with 600s backstop.
- Class WebTurnReadinessMonitor - Evaluates multi-LLM web turn readiness from structural DOM signals.
  - constructor(opts = {}) - Initializes provider adapter, 600s safety backstop, and mutation state.
  - static bindHostCallable(fn, receiver = globalThis) - Binds a host callable to its owning receiver to prevent Illegal invocation.
  - static normalizeProvider(provider = "gemini") - Normalizes a provider token to gemini, claude, chatgpt, or grok.
  - static getAdapterSpec(provider = "gemini") - Returns structural DOM selector descriptors for provider.
  - static normalizeSignals(raw = {}, opts = {}) - Normalizes raw or poll fields into the 5 structural DOM signals.
  - static extractDomSignals(doc, opts = {}) - Extracts normalized structural DOM signals from a document or container.
  - static evaluateReadiness(rawSignals = {}, opts = {}) - Evaluates structural DOM signals with a 600,000ms dead-socket backstop.
  - static isBusySnapshot(rawSignals = {}, opts = {}) - Returns true when structural signals indicate an active turn or lock.
  - observe(rawSignals = {}, opts = {}) - Records structural DOM mutation activity and evaluates turn readiness.
  - reset(nowMs = null) - Resets tracked DOM mutation timestamps and cached structural verdict.

### core/lib/javascript/mxy/core/chromex/WorkerTimer.js (216 lines, 6,773 bytes | Test: OK (core/tests/javascript/mxy/core/chromex/TestWorkerTimer.js))

- Summary: Unthrottled Web Worker timer (sleep) for Chrome MV3 extension pages
- Class WorkerTimer - Unthrottled MV3 Blob Worker timer with bound host fallbacks & Web Locks.
  - static bindHostFn(fn, receiver = globalThis) - Bind a host function to its receiver to avoid Illegal invocation.
  - static canUseBlobWorker(opts = {}) - Return true when Blob Workers are available and CSP-safe.
  - constructor(opts = {}) - Initialize an extension Blob Worker timer or setTimeout fallback.
  - sleep(ms) - Resolve after ms via the Blob Worker or bound setTimeout.
  - dispose() - Terminate active Blob Worker, revoke URL, and resolve sleeps.
  - static sleep(ms) - Sleep for ms using the shared process-wide WorkerTimer.
  - static resetSharedInstance() - Dispose and clear the shared WorkerTimer instance.
  - static formatTabLockName(lockPrefix, tabId = null) - Format a Web Lock name scoped to tabId or unpinned.
  - static async runWithWakeLock(lockName, asyncTaskFn, locksApi = globalThis.navigator?.locks) - Run asyncTaskFn inside a bound navigator.locks.request lease.
  - static async runWithTabWakeLock(lockPrefix, tabId, asyncTaskFn, locksApi = globalThis.navigator?.locks) - Run asyncTaskFn inside a tab-scoped Web Lock lease.

### core/lib/javascript/mxy/core/markdown/MarkdownFenceCodec.js (290 lines, 10,711 bytes | Test: OK (core/tests/javascript/mxy/core/markdown/TestMarkdownFenceCodec.js))

- Summary: - Shared domain-agnostic Markdown and code fence utilities for outer fence unwrapping,
- Class MarkdownFenceCodec - Provides outer code-fence unwrapping, stream pipe-escape repair, and chunk overlap joining.
  - static hasSanitizerCorruption(text) - Returns true when text contains Gemini's LaTeX pipe-escape corruption sequence.
  - static normalizePipeEscapes(text) - Replaces all LaTeX pipe-escape sequences with ASCII | characters.
  - static stripBracketTrailers(text, trailerTags = MarkdownFenceCodec.DEFAULT_TRAILER_TAGS) - Strips configured bracketed trailer tags and telemetry footers.
  - static unwrapOuterFence(rawResponse, opts = {}) - Unwraps an outer 3..6-backtick fence, strips trailers, and repairs pipe escapes for code payloads.
  - static stripDuplicatedLineOverlap(prevTrim, nextTrim, minMatchChars = 60, maxLines = 30) - Strips duplicated boundary lines between two adjacent continuation chunks.
  - static smartJoinChunks(chunks, explicitSeparator, dedupeCodeOverlap = true) - Joins multi-turn text or code chunks while deduplicating overlapping boundary lines.

### core/lib/javascript/mxy/core/prompts/PromptCatalog.js (370 lines, 13,042 bytes | Test: OK (core/tests/javascript/mxy/core/prompts/TestPromptCatalog.js))

- Class PromptCatalog - Zero-data reader and hydrator for compiled prompts_catalog.json files.
  - static normalizeStem(nameOrStem = "") - Normalizes a prompt or snippet path/filename into a validated stem.
  - static resetCache() - Clears the in-memory prompt catalog cache and pending preload promise.
  - static setCatalog(catalogObj) - Installs a parsed prompt catalog object into the in-memory cache.
  - static loadFromFile(filePath) - Loads and caches a prompts_catalog.json file synchronously in Node.
  - static async preload(opts = {}) - Preloads data/prompts_catalog.json asynchronously in MV3 or browser.
  - static getCatalog(opts = {}) - Returns the active prompt catalog, lazily discovering it in Node tests.
  - static extractSection(markdownText = "", sectionTitle = "", strict = true) - Extracts trimmed Markdown beneath an ATX heading outside code fences.
  - static hydrateVars(templateText = "", vars = {}, opts = {}) - Substitutes {{VAR}} placeholders in a single simultaneous pass.
  - static getEntry(stemOrKey, bucket = "prompts", opts = {}) - Looks up a compiled entry object from prompts, profiles, or snippets.
  - static getTemplate(stemOrKey, opts = {}) - Returns expanded template text (supporting 'stem#Section' selectors).
  - static render(stemOrKey, vars = {}, opts = {}) - Renders a template or 'stem#Section' slice with single-pass variables.
  - static renderSection(stem, sectionTitle, vars = {}, opts = {}) - Renders an explicit ATX section inside stem with single-pass variables.

### core/lib/javascript/mxy/core/sprint/SprintManifestValidator.js (722 lines, 44,631 bytes | Test: OK (core/tests/javascript/mxy/core/sprint/TestSprintManifestValidator.js))

- Class SprintManifestValidator - Validates workspace paths, BatchSpecs, Stage-0 seeds, [SPRINT] manifests, and [SPRINT_UPDATE] payloads.
  - static isValidSprintId(rawSprintId, opts = {}) - Checks rawSprintId against 16-char Blueprint or 80-char legacy cap.
  - static checkExpectedFilesCap(files, contextLabel = "batch") - Enforces MAX_EXPECTED_FILES (6, or 8 with >= 3 .json/.md/.markdown files) on batch expected_files.
  - static normalizeRelPath(rawPath) - Strips leading ./ prefixes and trims whitespace from a workspace-relative path string.
  - static isAlwaysGatedPath(rawPath) - Returns true when rawPath targets config/probe and must always require manual approval.
  - static isSafeRelPath(rawPath) - Returns true when rawPath is a safe, contained workspace-relative POSIX file path.
  - static deriveTestMirrorPath(rawPath) - Derives 1:1 s/lib/tests/ Test* mirror path for a lib module, or null.
  - static normalizeGear(rawGear, defaultGear = "MED") - Normalizes a thinking gear string to XHIGH, HIGH, MED, or LOW, returning null when invalid.
  - static normalizeAutonomyMode(rawMode, defaultMode = "yolo") - Normalizes an autonomy_mode string to yolo or manual, returning null when invalid.
  - static normalizeMaxDiscoveryTurns(rawVal, defaultTurns = SprintManifestValidator.DEFAULT_MAX_DISCOVERY_TURNS) - Parses and clamps max_discovery_turns into [0, 3], or null if invalid.
  - static normalizeManualAction(rawItem) - Normalizes string or object manual action to {title, command, note}.
  - static mergeManualActions(existingActions = [], incomingActions = []) - Merges and case-insensitively deduplicates existing and incoming manual action lists.
  - static validateBatchSpec(rawBatch, indexLabel = "batch", opts = {}) - Validates and normalizes a BatchSpec including the 6/8-file batch cap.
  - static validateSeedManifest(rawInput, opts = {}) - Validates and normalizes a Stage-0 batchless [SPRINT] seed manifest.
  - static validateBlueprintManifest(rawInput, opts = {}) - Validates a Turn-2 [SPRINT] Blueprint enforcing <= 16-char sprint_id.
  - static validateManifest(rawInput, opts = {}) - Validates and normalizes a Turn-0 locked [SPRINT] manifest (<= 16-char sprint_id, 1..32 batches).
  - static validateUpdate(rawInput, opts = {}) - Validates and normalizes a [SPRINT_UPDATE] payload and batch file caps.

### core/lib/javascript/mxy/core/sprint/SprintPlanReducer.js (474 lines, 23,260 bytes | Test: OK (core/tests/javascript/mxy/core/sprint/TestSprintPlanReducer.js))

- Class SprintPlanReducer - Reduces validated Stage-0 seeds, [SPRINT] manifests, and immutable [SPRINT_UPDATE] plan transitions.
  - static normalizeRelPath(rawPath) - Strips leading ./ prefixes and trims whitespace from a workspace-relative path string.
  - static isAlwaysGatedPath(rawPath) - Returns true when rawPath targets config/probe and must always require manual approval.
  - static isSafeRelPath(rawPath) - Returns true when rawPath is a safe, contained workspace-relative POSIX file path.
  - static deriveTestMirrorPath(rawPath) - Derives the 1:1 s/lib/tests/ TestClass mirror path for a workspace lib module, or null.
  - static isDataOnlyArtifactPath(rawPath) - Returns true when rawPath is a safe non-code artifact under proj/data/....
  - static isDataOnlyManifestOrSeed(spec) - Returns true when spec sets data_only: true or 100% of batch expected_files are proj/data/* non-code files.
  - static formatSprintPackName(sprintId = "sp", batchId = "", opts = {}) - Formats a concise <= 14-char pack filename strictly from sprintId and optional batchId.
  - static normalizeGear(rawGear, defaultGear = "MED") - Normalizes a thinking gear string to HIGH, MED, or LOW, returning null when invalid.
  - static normalizeAutonomyMode(rawMode, defaultMode = "yolo") - Normalizes an autonomy_mode string to yolo or manual, returning null when invalid.
  - static normalizeKind(rawKind, defaultKind = SprintPlanReducer.DEFAULT_SPRINT_KIND) - Normalizes a sprint kind token to impl, design, corpus, or audit, returning null when invalid.
  - static normalizePostBatchHook(rawHook) - Validates an optional post_batch_hook slug matching [a-z][a-z0-9_]{1,31}, returning slug or null.
  - static normalizeMaxDiscoveryTurns(rawVal, defaultTurns = SprintPlanReducer.DEFAULT_MAX_DISCOVERY_TURNS) - Parses and clamps max_discovery_turns into [0, 3], returning null on non-integer inputs.
  - static normalizeManualAction(rawItem) - Normalizes a string or object manual action item into {title, command, note}, or null.
  - static mergeManualActions(existingActions = [], incomingActions = []) - Merges and case-insensitively deduplicates existing and incoming manual action lists.
  - static validateBatchSpec(rawBatch, indexLabel = "batch", opts = {}) - Validates and normalizes a single sprint BatchSpec object via SprintManifestValidator.
  - static validateSeedManifest(rawInput) - Validates and normalizes a Stage-0 batchless [SPRINT] seed manifest.
  - static validateManifest(rawInput) - Validates and normalizes a Turn-0 locked [SPRINT] manifest with 1..32 unique batches.
  - static validateUpdate(rawInput, opts = {}) - Validates and normalizes a dynamic [SPRINT_UPDATE] JSON payload.
  - static createBatchZeroSpec(opts = {}) - Builds a synthetic Batch 0 descriptor for Stage-0 discovery and Turn-0 planning.
  - static createSeedRuntimePlan(seedInput) - Creates a runtime plan initialized with synthetic Batch 0 for Stage-0 seed discovery.
  - static appendDiscoveryEvent(planState, eventInput) - Immutably appends a per-turn discovery sub-event onto synthetic Batch 0.
  - static lockManifestIntoPlan(seedPlanState, manifestInput) - Transitions a Stage-0 Batch-0 plan into locked Batches 1..N when [SPRINT] arrives.
  - static createRuntimePlan(manifestInput, opts = {}) - Creates a validated runtime sprint plan and freezes authorizedControlPlaneFiles.
  - static applyUpdate(planState, updateInput) - Applies a validated [SPRINT_UPDATE] immutably without expanding authorizedControlPlaneFiles.
  - static evaluateBatchFiles(batchSpec, verifiedRelPathsIterable = []) - Evaluates verified vs missing expected_files for a single sprint BatchSpec.
  - static buildRemainingManifest(planState, opts = {}) - Builds a clean [SPRINT] handoff manifest of remaining non-synthetic batches.

### core/lib/javascript/mxy/core/sprint/SprintUpdateNormalizer.js (541 lines, 23,441 bytes | Test: OK (core/tests/javascript/mxy/core/sprint/TestSprintUpdateNormalizer.js))

- Summary: Stateless idempotent normalizer and queue merger for dynamic [SPRINT_UPDATE] directives.
- Class SprintUpdateNormalizer - Normalizes, deduplicates, and applies [SPRINT_UPDATE] payloads without expanding control-plane pre-auth.
  - static deriveTestMirrorPath(rawPath, isSafePathFn, normalizePathFn) - Derives the 1:1 s/lib/tests/ Test* mirror path for a workspace lib module, or null.
  - static pairFilesWithTestMirrors(files = [], opts = {}) - Groups expected_files in FIFO order keeping 1:1 (Class, TestClass) pairs together.
  - static partitionBatchFiles(files = [], opts = {}) - Partitions 7..12 expected_files into balanced <=6-file chunks keeping 1:1 pairs together.
  - static autoSplitBatches(batches = [], opts = {}) - Auto-splits 7..12-file batches in a list into <=6-file sub-batches ('{id}a', '{id}b', ...).
  - static autoSplitSplitCurrent(update, opts = {}) - Auto-splits 7..12-file current_batch and insert_batches inside a split_current update.
  - static dedupeBatchesById(batches = [], normalizePathFn = null, cloneBatchFn = null) - Deduplicates a batch list in FIFO order by case-insensitive batch.id while normalizing expected_files.
  - static normalizeSplitCurrent(obj, curPatch, appendManualActions, reason, validateBatchFn) - Validates and normalizes a split_current update, merging repeated current_batch.id entries.
  - static dedupeUpdateBatches(rawBatches, validateBatchFn) - Validates and deduplicates batches[] in insert_next, append, or replace_remaining updates.
  - static applyValidatedUpdate(planState, update, rawCurIdx, cloneBatchFn, normalizePathFn) - Computes idempotent queue transition for a validated [SPRINT_UPDATE] directive.

### core/lib/javascript/mxy/core/sprint/WorkspaceRootPolicy.js (121 lines, 3,108 bytes | Test: OK (core/tests/javascript/mxy/core/sprint/TestWorkspaceRootPolicy.js))

- Class WorkspaceRootPolicy - Query helpers over the generated workspace root file policy.
  - static rootModeBFiles() - Returns ordered root filenames permitted in Mode B operations.
  - static rootGovernanceFiles() - Returns ordered root governance and build filenames for inventories.
  - static isRootAllowedFile(relPath) - Returns true when relPath is an allowed workspace-root filename.
