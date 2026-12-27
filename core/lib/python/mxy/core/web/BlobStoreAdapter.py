"""Streaming local-filesystem and Google Cloud Storage ('gs://') blob adapter."""

import json
import mimetypes
import os
import shutil
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Callable, Dict, Iterator, List, Mapping, Optional, Sequence, Tuple

from mxy.core import workspace  # AtomicFileWriter, BaseWorkspacePaths


class BlobStoreAdapter:
    """Provides local-directory and GCS ('gs://') CRUD, metadata head, and Range streaming."""

    METADATA_TOKEN_URLS = (
        "http://metadata.google.internal/computeMetadata/v1/"
        "instance/service-accounts/default/token",
        "http://169.254.169.254/computeMetadata/v1/"
        "instance/service-accounts/default/token",
    )
    GCS_API_BASE = "https://storage.googleapis.com"
    TOKEN_REFRESH_MARGIN_SEC = 60.0
    DEFAULT_CHUNK_BYTES = 65536
    DEFAULT_TOKEN_ENV_VARS = ("WMC_GCS_TOKEN", "METAMEDIA_GCS_TOKEN")

    def __init__(
        self,
        base_uri: str | Path,
        token_provider: Optional[Callable[[], str]] = None,
        http_transport: Optional[
            Callable[[str, str, Dict[str, str], Optional[bytes]], Tuple[int, bytes]]
        ] = None,
        metadata_opener: Optional[Callable[[urllib.request.Request, float], Any]] = None,
        sleep_fn: Callable[[float], None] = time.sleep,
        token_env_vars: Sequence[str] = DEFAULT_TOKEN_ENV_VARS,
    ) -> None:
        """Bind local root directory or gs://bucket[/prefix] URI and injectable IO seams."""
        raw_uri = str(base_uri).strip()
        self.is_gcs: bool = raw_uri.startswith("gs://")
        self._token_provider = token_provider
        self._http_transport = http_transport
        self._metadata_opener = metadata_opener
        self._sleep_fn = sleep_fn
        self._token_env_vars: Tuple[str, ...] = tuple(str(v) for v in token_env_vars if v)
        self._cached_token: Optional[str] = None
        self._cached_token_exp: float = 0.0

        self.bucket: str = ""
        self.prefix: str = ""
        self.local_root: Optional[Path] = None

        if self.is_gcs:
            without_scheme = raw_uri[len("gs://") :].strip("/")
            parts = without_scheme.split("/", 1)
            if not parts or not parts[0]:
                raise ValueError(f"Invalid GCS URI (missing bucket): {raw_uri!r}")
            self.bucket = parts[0]
            self.prefix = parts[1].strip("/") if len(parts) > 1 else ""
        else:
            clean_path = raw_uri[len("file://") :] if raw_uri.startswith("file://") else raw_uri
            self.local_root = Path(clean_path).expanduser().resolve()

    def _qualifyGcsKey(self, rel_key: str) -> str:
        """Validate rel_key and prepend any configured GCS object prefix."""
        clean = str(rel_key or "").strip().lstrip("/")
        if not clean or "\\" in clean or ".." in clean.split("/"):
            raise ValueError(f"Unsafe blob key: {rel_key!r}")
        return f"{self.prefix}/{clean}" if self.prefix else clean

    def _resolveLocalPath(self, rel_key: str) -> Path:
        """Resolve rel_key strictly inside self.local_root or raise ValueError."""
        assert self.local_root is not None
        resolved = workspace.BaseWorkspacePaths.resolveContainedPath(
            self.local_root, rel_key
        )
        if resolved is None:
            raise ValueError(f"Unsafe local blob key: {rel_key!r}")
        return resolved

    def _openMetadataRequest(
        self, req: urllib.request.Request, timeout: float
    ) -> Any:
        """Open a GCE/Cloud Run metadata server HTTP request without proxies."""
        if self._metadata_opener is not None:
            return self._metadata_opener(req, timeout)
        no_proxy_opener = urllib.request.build_opener(
            urllib.request.ProxyHandler({})
        )
        return no_proxy_opener.open(req, timeout=timeout)

    def _fetchMetadataServerToken(
        self, diagnostics: List[str]
    ) -> Optional[str]:
        """Fetch and cache an OAuth2 access token from GCE Metadata Server."""
        for attempt in range(3):
            for url in self.METADATA_TOKEN_URLS:
                req = urllib.request.Request(
                    url,
                    headers={"Metadata-Flavor": "Google"},
                    method="GET",
                )
                try:
                    with self._openMetadataRequest(req, 4.0) as resp:
                        raw = resp.read().decode("utf-8", errors="replace")
                        data = json.loads(raw)
                        if isinstance(data, dict) and data.get("access_token"):
                            tok = str(data["access_token"])
                            ttl = float(data.get("expires_in") or 300.0)
                            self._cached_token = tok
                            self._cached_token_exp = time.monotonic() + max(
                                10.0, ttl - self.TOKEN_REFRESH_MARGIN_SEC
                            )
                            return tok
                        diagnostics.append(
                            f"{url}: missing access_token in response"
                        )
                except urllib.error.HTTPError as exc:
                    err_body = ""
                    if exc.fp is not None:
                        try:
                            err_body = (
                                exc.fp.read()
                                .decode("utf-8", errors="replace")
                                .strip()
                            )
                        except Exception:
                            err_body = ""
                    diagnostics.append(
                        f"{url}: HTTP {exc.code} ({err_body[:180]})"
                    )
                except Exception as exc:
                    diagnostics.append(f"{url}: {type(exc).__name__}: {exc}")

            if attempt < 2 and os.environ.get("K_SERVICE"):
                self._sleep_fn(0.6 * (attempt + 1))
            else:
                break
        return None

    def _getOauthToken(self) -> str:
        """Resolve GCP OAuth2 token from provider, env, metadata, or gcloud."""
        if self._token_provider is not None:
            return self._token_provider()

        for env_name in self._token_env_vars:
            env_tok = os.environ.get(env_name, "").strip()
            if env_tok:
                return env_tok

        now = time.monotonic()
        if self._cached_token and now < self._cached_token_exp:
            return self._cached_token

        diagnostics: List[str] = []
        meta_tok = self._fetchMetadataServerToken(diagnostics)
        if meta_tok:
            return meta_tok

        gcloud_bin = shutil.which("gcloud")
        if gcloud_bin:
            proc = subprocess.run(
                [gcloud_bin, "auth", "print-access-token"],
                capture_output=True,
                text=True,
                timeout=8.0,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                tok = proc.stdout.strip()
                self._cached_token = tok
                self._cached_token_exp = now + 300.0
                return tok
            diagnostics.append(
                f"gcloud exit {proc.returncode}: "
                f"{(proc.stderr or '').strip()[:160]}"
            )

        detail = (
            "; ".join(diagnostics[-4:])
            if diagnostics
            else "no providers available"
        )
        raise RuntimeError(
            "Could not obtain GCP OAuth2 access token for gs:// access "
            f"({detail})."
        )

    def _gcsRequest(
        self,
        method: str,
        url: str,
        body: Optional[bytes] = None,
        content_type: Optional[str] = None,
        extra_headers: Optional[Mapping[str, str]] = None,
    ) -> Tuple[int, bytes]:
        """Execute an authenticated GCS JSON API request and return response."""
        headers: Dict[str, str] = {
            "Authorization": f"Bearer {self._getOauthToken()}"
        }
        if content_type:
            headers["Content-Type"] = content_type
        if extra_headers:
            headers.update({str(k): str(v) for k, v in extra_headers.items()})
        if self._http_transport is not None:
            return self._http_transport(method, url, headers, body)

        req = urllib.request.Request(
            url, data=body, headers=headers, method=method
        )
        try:
            with urllib.request.urlopen(req, timeout=30.0) as resp:
                return int(getattr(resp, "status", 200) or 200), resp.read()
        except urllib.error.HTTPError as exc:
            err_bytes = exc.read() if exc.fp else b""
            return int(exc.code), err_bytes

    @classmethod
    def parseByteRange(
        cls,
        range_header: Optional[str],
        total_size: Optional[int] = None,
    ) -> Optional[Tuple[int, int]]:
        """Parse HTTP 'bytes=start-end' header into inclusive (start, end)."""
        raw = str(range_header or "").strip()
        if not raw:
            return None
        if not raw.startswith("bytes=") or "," in raw:
            raise ValueError(f"Unsupported Range header: {range_header!r}")
        spec = raw[len("bytes=") :].strip()
        if "-" not in spec:
            raise ValueError(f"Malformed Range header: {range_header!r}")

        left, right = spec.split("-", 1)
        if not left and not right:
            raise ValueError(f"Empty Range bounds: {range_header!r}")

        if not left:
            suffix_len = int(right)
            if suffix_len <= 0:
                raise ValueError(
                    f"Invalid suffix Range length: {range_header!r}"
                )
            if total_size is None:
                raise ValueError(
                    "total_size is required to resolve suffix Range headers."
                )
            if total_size <= 0:
                raise ValueError("Cannot slice empty resource.")
            start = max(0, total_size - suffix_len)
            return start, total_size - 1

        start = int(left)
        if start < 0:
            raise ValueError(f"Negative Range start: {range_header!r}")
        if total_size is not None and (total_size <= 0 or start >= total_size):
            raise ValueError(
                f"Range start {start} exceeds size {total_size}."
            )

        if not right:
            if total_size is None:
                raise ValueError(
                    "total_size is required to resolve open-ended Ranges."
                )
            return start, total_size - 1

        end = int(right)
        if end < start:
            raise ValueError(f"Range end {end} precedes start {start}.")
        if total_size is not None:
            end = min(end, total_size - 1)
        return start, end

    @classmethod
    def _formatGcsRangeHeader(
        cls,
        byte_range: Optional[Tuple[int, int] | str],
    ) -> Optional[str]:
        """Validate and format a tuple or string Range spec for GCS HTTP."""
        if byte_range is None:
            return None
        if isinstance(byte_range, tuple):
            start, end = int(byte_range[0]), int(byte_range[1])
            if start < 0 or end < start:
                raise ValueError(f"Invalid byte_range tuple: {byte_range!r}")
            return f"bytes={start}-{end}"
        raw = str(byte_range).strip()
        if not raw:
            return None
        if not raw.startswith("bytes=") or "," in raw or "-" not in raw[6:]:
            raise ValueError(f"Unsupported Range header: {byte_range!r}")
        left, right = raw[6:].strip().split("-", 1)
        if not left and not right:
            raise ValueError(f"Empty Range bounds: {byte_range!r}")
        if left and int(left) < 0:
            raise ValueError(f"Negative Range start: {byte_range!r}")
        if not left and int(right) <= 0:
            raise ValueError(f"Invalid suffix Range: {byte_range!r}")
        if left and right and int(right) < int(left):
            raise ValueError(f"Inverted Range bounds: {byte_range!r}")
        return f"bytes={left}-{right}"

    def headBlob(self, key: str) -> Optional[Dict[str, Any]]:
        """Return size and content_type metadata for key without full bytes."""
        guessed_mime = (
            mimetypes.guess_type(key)[0] or "application/octet-stream"
        )
        if not self.is_gcs:
            target = self._resolveLocalPath(key)
            if not target.is_file():
                return None
            st = target.stat()
            return {
                "key": key,
                "size": int(st.st_size),
                "content_type": guessed_mime,
                "mtime": float(st.st_mtime),
            }

        obj_name = urllib.parse.quote(self._qualifyGcsKey(key), safe="")
        meta_url = (
            f"{self.GCS_API_BASE}/storage/v1/b/{self.bucket}/o/{obj_name}"
        )
        status, raw = self._gcsRequest("GET", meta_url)
        if status == 404:
            return None
        if status >= 400:
            snippet = raw.decode("utf-8", errors="replace")[:180]
            raise RuntimeError(
                f"GCS HEAD metadata failed ({status}) for {key}: {snippet}"
            )
        parsed = json.loads(raw.decode("utf-8")) if raw else {}
        return {
            "key": key,
            "size": int(parsed.get("size") or 0),
            "content_type": str(parsed.get("contentType") or guessed_mime),
            "updated": str(parsed.get("updated") or ""),
        }

    def getBytes(self, key: str) -> Optional[bytes]:
        """Read complete raw bytes for key, returning None when absent."""
        if not self.is_gcs:
            target = self._resolveLocalPath(key)
            return target.read_bytes() if target.is_file() else None

        obj_name = urllib.parse.quote(self._qualifyGcsKey(key), safe="")
        url = (
            f"{self.GCS_API_BASE}/storage/v1/b/{self.bucket}/o/"
            f"{obj_name}?alt=media"
        )
        status, payload = self._gcsRequest("GET", url)
        if status == 404:
            return None
        if status >= 400:
            snippet = payload.decode("utf-8", errors="replace")[:180]
            raise RuntimeError(
                f"GCS GET failed ({status}) for {key}: {snippet}"
            )
        return payload

    @staticmethod
    def _iterLocalChunks(
        target: Path,
        start: int,
        remaining: int,
        chunk_size: int,
    ) -> Iterator[bytes]:
        """Yield bounded byte chunks from a local file starting at start."""
        with target.open("rb") as fh:
            if start > 0:
                fh.seek(start)
            left = remaining
            while left > 0:
                piece = fh.read(min(chunk_size, left))
                if not piece:
                    break
                left -= len(piece)
                yield piece

    @staticmethod
    def _iterBufferChunks(payload: bytes, chunk_size: int) -> Iterator[bytes]:
        """Yield bounded byte chunks from an in-memory byte buffer."""
        total = len(payload)
        if total == 0:
            return
        offset = 0
        while offset < total:
            nxt = offset + chunk_size
            yield payload[offset:nxt]
            offset = nxt

    @staticmethod
    def _iterHttpStream(resp: Any, chunk_size: int) -> Iterator[bytes]:
        """Yield bounded byte chunks from an open urllib HTTP response."""
        try:
            while True:
                chunk = resp.read(chunk_size)
                if not chunk:
                    break
                yield chunk
        finally:
            resp.close()

    def streamBytes(
        self,
        key: str,
        byte_range: Optional[Tuple[int, int] | str] = None,
        chunk_size: int = DEFAULT_CHUNK_BYTES,
    ) -> Optional[Iterator[bytes]]:
        """Stream full or Range-sliced bytes for key in bounded chunks."""
        safe_chunk = max(1024, int(chunk_size))
        if not self.is_gcs:
            target = self._resolveLocalPath(key)
            if not target.is_file():
                return None
            total_size = target.stat().st_size
            if byte_range is None:
                return self._iterLocalChunks(target, 0, total_size, safe_chunk)
            if isinstance(byte_range, tuple):
                bounds = self.parseByteRange(
                    f"bytes={byte_range[0]}-{byte_range[1]}", total_size
                )
            else:
                bounds = self.parseByteRange(byte_range, total_size)
            assert bounds is not None
            start, end = bounds
            return self._iterLocalChunks(
                target, start, end - start + 1, safe_chunk
            )

        range_hdr = self._formatGcsRangeHeader(byte_range)
        obj_name = urllib.parse.quote(self._qualifyGcsKey(key), safe="")
        url = (
            f"{self.GCS_API_BASE}/storage/v1/b/{self.bucket}/o/"
            f"{obj_name}?alt=media"
        )
        extra = {"Range": range_hdr} if range_hdr else None

        if self._http_transport is not None:
            status, payload = self._gcsRequest("GET", url, extra_headers=extra)
            if status == 404:
                return None
            if status == 416:
                raise ValueError(
                    f"Unsatisfiable GCS Range {range_hdr!r} for {key}"
                )
            if status >= 400:
                snippet = payload.decode("utf-8", errors="replace")[:180]
                raise RuntimeError(
                    f"GCS stream GET failed ({status}) for {key}: {snippet}"
                )
            if range_hdr and status == 200:
                bounds = self.parseByteRange(range_hdr, len(payload))
                assert bounds is not None
                s_idx, e_idx = bounds
                payload = payload[s_idx : e_idx + 1]
            return self._iterBufferChunks(payload, safe_chunk)

        headers: Dict[str, str] = {
            "Authorization": f"Bearer {self._getOauthToken()}"
        }
        if range_hdr:
            headers["Range"] = range_hdr
        req = urllib.request.Request(url, headers=headers, method="GET")
        try:
            resp = urllib.request.urlopen(req, timeout=30.0)
            return self._iterHttpStream(resp, safe_chunk)
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return None
            if exc.code == 416:
                raise ValueError(
                    f"Unsatisfiable GCS Range {range_hdr!r} for {key}"
                ) from exc
            err_text = (
                exc.read().decode("utf-8", errors="replace")[:180]
                if exc.fp
                else ""
            )
            raise RuntimeError(
                f"GCS stream GET failed ({exc.code}) for {key}: {err_text}"
            ) from exc

    def putBytes(
        self,
        key: str,
        data: bytes,
        content_type: str = "application/octet-stream",
    ) -> None:
        """Atomically persist raw bytes to local storage or GCS media upload."""
        if not self.is_gcs:
            target = self._resolveLocalPath(key)
            target.parent.mkdir(parents=True, exist_ok=True)
            tmp = Path(f"{target}.{os.getpid()}.tmp")
            tmp.write_bytes(data)
            tmp.replace(target)
            return

        obj_name = urllib.parse.quote(self._qualifyGcsKey(key), safe="")
        url = (
            f"{self.GCS_API_BASE}/upload/storage/v1/b/{self.bucket}/o"
            f"?uploadType=media&name={obj_name}"
        )
        status, resp_bytes = self._gcsRequest(
            "POST", url, body=data, content_type=content_type
        )
        if status >= 400:
            snippet = resp_bytes.decode("utf-8", errors="replace")[:180]
            raise RuntimeError(
                f"GCS PUT failed ({status}) for {key}: {snippet}"
            )

    def deleteKey(self, key: str) -> bool:
        """Delete key if present; return True when removed, False if absent."""
        if not self.is_gcs:
            target = self._resolveLocalPath(key)
            if not target.is_file():
                return False
            target.unlink(missing_ok=True)
            return True

        obj_name = urllib.parse.quote(self._qualifyGcsKey(key), safe="")
        url = f"{self.GCS_API_BASE}/storage/v1/b/{self.bucket}/o/{obj_name}"
        status, _resp = self._gcsRequest("DELETE", url)
        if status == 404:
            return False
        if status >= 400:
            raise RuntimeError(f"GCS DELETE failed ({status}) for {key}")
        return True

    def listKeys(self, prefix: str = "") -> List[str]:
        """List relative blob keys matching prefix in sorted order."""
        clean_sub = str(prefix or "").strip().lstrip("/")
        if not self.is_gcs:
            assert self.local_root is not None
            if not self.local_root.is_dir():
                return []
            found: List[str] = []
            for path_item in sorted(self.local_root.rglob("*")):
                if not path_item.is_file() or path_item.name.endswith(
                    (".tmp", ".bak")
                ):
                    continue
                rel = path_item.relative_to(self.local_root).as_posix()
                if not clean_sub or rel.startswith(clean_sub):
                    found.append(rel)
            return found

        full_prefix = (
            self._qualifyGcsKey(clean_sub) if clean_sub else self.prefix
        )
        q_prefix = urllib.parse.quote(full_prefix, safe="")
        url = (
            f"{self.GCS_API_BASE}/storage/v1/b/{self.bucket}/o"
            f"?prefix={q_prefix}"
        )
        status, raw = self._gcsRequest("GET", url)
        if status >= 400:
            raise RuntimeError(
                f"GCS LIST failed ({status}) for prefix={prefix!r}"
            )
        parsed = json.loads(raw.decode("utf-8"))
        items = parsed.get("items", []) if isinstance(parsed, dict) else []
        strip_len = len(self.prefix) + 1 if self.prefix else 0
        keys = [
            str(it["name"])[strip_len:]
            for it in items
            if isinstance(it, dict) and "name" in it
        ]
        return sorted(keys)

    def getJson(self, key: str) -> Optional[Any]:
        """Load and parse UTF-8 JSON value for key, returning None if absent."""
        raw = self.getBytes(key)
        return json.loads(raw.decode("utf-8")) if raw is not None else None

    def putJson(self, key: str, payload: Any) -> None:
        """Serialize payload as canonical UTF-8 JSON and write atomically."""
        text = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
        if not self.is_gcs:
            target = self._resolveLocalPath(key)
            workspace.AtomicFileWriter.writeTextAtomic(target, text)
            return
        self.putBytes(key, text.encode("utf-8"), content_type="application/json")

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    _qualify_gcs_key = _qualifyGcsKey
    _resolve_local_path = _resolveLocalPath
    _open_metadata_request = _openMetadataRequest
    _fetch_metadata_server_token = _fetchMetadataServerToken
    _get_oauth_token = _getOauthToken
    _gcs_request = _gcsRequest
    parse_byte_range = parseByteRange
    _format_gcs_range_header = _formatGcsRangeHeader
    head_blob = headBlob
    get_bytes = getBytes
    _iter_local_chunks = _iterLocalChunks
    _iter_buffer_chunks = _iterBufferChunks
    _iter_http_stream = _iterHttpStream
    stream_bytes = streamBytes
    put_bytes = putBytes
    delete_key = deleteKey
    list_keys = listKeys
    get_json = getJson
    put_json = putJson
