"""Pure-Rust offline Gemini/Gemma-4 tokenizer singleton with zero PyTorch overhead."""

import json
import math
import os
import threading
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from .AtomicFileWriter import AtomicFileWriter
from .BaseWorkspacePaths import BaseWorkspacePaths


class GeminiTokenCounter:
    """Counts Gemini tokens via standalone Rust tokenizers.Tokenizer or byte estimates."""

    SOURCE_RUST_TOKENIZER = "gemini_rust_tokenizer"
    SOURCE_BYTES_ESTIMATE = "bytes_estimate"
    SOURCE_REST_API = "gemini_rest_api"
    ENV_TOKENIZER_PATH = "WMC_GEMINI_TOKENIZER_JSON"
    WORKSPACE_CACHE_REL = "tasks/data/.tokenizers/gemini_tokenizer.json"
    SECONDARY_CACHE_REL = "hodo/data/.tokenizers/gemini_tokenizer.json"
    DEFAULT_REST_MODEL = "gemini-2.5-pro"
    PROSE_BYTES_PER_TOKEN = 4.0
    CODE_BYTES_PER_TOKEN = 3.4
    HF_REPO_PREFIXES = (
        "models--google--gemma-4",
        "models--google--gemini",
        "models--google--gemma-3",
        "models--google--gemma",
    )

    _SINGLETON_LOCK = threading.Lock()
    _DEFAULT_INSTANCE: Optional["GeminiTokenCounter"] = None

    def __init__(
        self,
        projects_root: Optional[str | Path] = None,
        tokenizer_path: Optional[str | Path] = None,
        home_dir: Optional[str | Path] = None,
        environ: Optional[Mapping[str, str]] = None,
        tokenizer_loader: Optional[Callable[[str], Any]] = None,
        http_post_fn: Optional[Callable[[str, bytes, Dict[str, str], float], bytes]] = None,
    ) -> None:
        """Bind candidate paths, lazy Rust tokenizer loader, and injectable REST seam."""
        base = BaseWorkspacePaths(anchor_file=__file__, projects_root=projects_root)
        self.projects_root: Path = base.projects_root
        self._explicit_path: Optional[Path] = (
            Path(tokenizer_path) if tokenizer_path is not None else None
        )
        self._home_dir: Optional[Path] = (
            Path(home_dir) if home_dir is not None else None
        )
        self._environ: Optional[Mapping[str, str]] = environ
        self._tokenizer_loader: Optional[Callable[[str], Any]] = tokenizer_loader
        self._http_post_fn: Optional[
            Callable[[str, bytes, Dict[str, str], float], bytes]
        ] = http_post_fn
        self._load_lock = threading.Lock()
        self._loaded: bool = False
        self._rust_tokenizer: Optional[Any] = None
        self._resolved_tokenizer_path: Optional[Path] = None

    @classmethod
    def getDefault(
        cls,
        projects_root: Optional[str | Path] = None,
        tokenizer_path: Optional[str | Path] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> "GeminiTokenCounter":
        """Return thread-safe singleton counter (or custom override instance)."""
        if (
            projects_root is not None
            or tokenizer_path is not None
            or environ is not None
        ):
            return cls(
                projects_root=projects_root,
                tokenizer_path=tokenizer_path,
                environ=environ,
            )
        with cls._SINGLETON_LOCK:
            if cls._DEFAULT_INSTANCE is None:
                cls._DEFAULT_INSTANCE = cls()
            return cls._DEFAULT_INSTANCE

    @classmethod
    def resetSingleton(cls) -> None:
        """Clear the process-wide singleton counter for deterministic tests."""
        with cls._SINGLETON_LOCK:
            cls._DEFAULT_INSTANCE = None

    @classmethod
    def discoverHfTokenizerJson(
        cls,
        home_dir: Optional[str | Path] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> Optional[Path]:
        """Locate cached Gemma-4/Gemini tokenizer.json in HuggingFace dirs."""
        env = environ if environ is not None else os.environ
        hub_roots: List[Path] = []
        hf_hub = str(env.get("HF_HUB_CACHE") or "").strip()
        hf_home = str(env.get("HF_HOME") or "").strip()
        if hf_hub:
            hub_roots.append(Path(hf_hub))
        if hf_home:
            hub_roots.append(Path(hf_home) / "hub")
        try:
            eff_home = Path(home_dir) if home_dir is not None else Path.home()
            hub_roots.append(eff_home / ".cache" / "huggingface" / "hub")
        except (OSError, RuntimeError):
            pass

        for root in hub_roots:
            found = cls._scanHfHubRoot(root)
            if found is not None:
                return found
        return None

    @classmethod
    def _scanHfHubRoot(cls, hub_root: Path) -> Optional[Path]:
        """Scan one HuggingFace hub directory in priority order offline."""
        try:
            if not hub_root.is_dir():
                return None
            repo_dirs = [p for p in hub_root.iterdir() if p.is_dir()]
        except OSError:
            return None

        ranked: List[Tuple[int, str, Path]] = []
        for repo in repo_dirs:
            low_name = repo.name.lower()
            tier: Optional[int] = None
            for idx, prefix in enumerate(cls.HF_REPO_PREFIXES):
                if low_name.startswith(prefix):
                    tier = idx
                    break
            if tier is None and "gemini" in low_name:
                tier = len(cls.HF_REPO_PREFIXES)
            if tier is not None:
                ranked.append((tier, low_name, repo))
        ranked.sort(key=lambda item: (item[0], item[1]))

        for _, _, repo in ranked:
            snaps_dir = repo / "snapshots"
            try:
                if not snaps_dir.is_dir():
                    continue
                candidates = [
                    snap / "tokenizer.json"
                    for snap in snaps_dir.iterdir()
                    if snap.is_dir() and (snap / "tokenizer.json").is_file()
                ]
                if candidates:
                    candidates.sort(
                        key=lambda p: p.stat().st_mtime_ns, reverse=True
                    )
                    return candidates[0]
            except OSError:
                continue
        return None

    @classmethod
    def resolveTokenizerPath(
        cls,
        projects_root: Optional[str | Path] = None,
        explicit_path: Optional[str | Path] = None,
        home_dir: Optional[str | Path] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> Optional[Path]:
        """Resolve tokenizer.json from arg, env, workspace cache, or HF hub."""
        env = environ if environ is not None else os.environ
        base = BaseWorkspacePaths(
            anchor_file=__file__, projects_root=projects_root
        )
        p_root = base.projects_root

        direct_candidates: List[Path] = []
        if explicit_path is not None and str(explicit_path).strip():
            direct_candidates.append(Path(explicit_path))
        env_val = str(env.get(cls.ENV_TOKENIZER_PATH) or "").strip()
        if env_val:
            direct_candidates.append(Path(env_val))
        direct_candidates.append(p_root / cls.WORKSPACE_CACHE_REL)
        direct_candidates.append(p_root / cls.SECONDARY_CACHE_REL)

        for cand in direct_candidates:
            try:
                if cand.is_file() and cand.stat().st_size > 0:
                    return cand
            except OSError:
                continue
        return cls.discoverHfTokenizerJson(home_dir=home_dir, environ=env)

    @classmethod
    def ensureWorkspaceCache(
        cls,
        projects_root: Optional[str | Path] = None,
        home_dir: Optional[str | Path] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> Optional[Path]:
        """Stage HuggingFace tokenizer.json into tasks/data/.tokenizers/."""
        base = BaseWorkspacePaths(
            anchor_file=__file__, projects_root=projects_root
        )
        dest = base.projects_root / cls.WORKSPACE_CACHE_REL
        try:
            if dest.is_file() and dest.stat().st_size > 0:
                return dest
        except OSError:
            return None

        src = cls.resolveTokenizerPath(
            projects_root=base.projects_root,
            home_dir=home_dir,
            environ=environ,
        )
        if src is None:
            return None
        try:
            raw_json = src.read_text(encoding="utf-8")
            parsed = json.loads(raw_json)
            if not isinstance(parsed, Mapping):
                return None
            AtomicFileWriter.writeTextAtomic(dest, raw_json)
            return dest
        except (OSError, ValueError):
            return None

    @classmethod
    def estimateTokensFromBytes(cls, text: str, is_code: bool = False) -> int:
        """Compute deterministic UTF-8 byte-divisor offline token estimate."""
        if not text:
            return 0
        utf8_len = len(str(text).encode("utf-8"))
        divisor = (
            cls.CODE_BYTES_PER_TOKEN if is_code else cls.PROSE_BYTES_PER_TOKEN
        )
        return max(1, int(math.ceil(utf8_len / divisor)))

    def _getRustTokenizer(self) -> Optional[Any]:
        """Lazily load standalone Rust Tokenizer without importing torch."""
        if self._loaded:
            return self._rust_tokenizer
        with self._load_lock:
            if self._loaded:
                return self._rust_tokenizer
            resolved = self.resolveTokenizerPath(
                projects_root=self.projects_root,
                explicit_path=self._explicit_path,
                home_dir=self._home_dir,
                environ=self._environ,
            )
            if resolved is not None:
                try:
                    loader = self._tokenizer_loader
                    if loader is None:
                        from tokenizers import Tokenizer  # type: ignore[import-untyped]

                        loader = Tokenizer.from_file
                    tok = loader(str(resolved))
                    if hasattr(tok, "no_padding"):
                        tok.no_padding()
                    if hasattr(tok, "no_truncation"):
                        tok.no_truncation()
                    self._rust_tokenizer = tok
                    self._resolved_tokenizer_path = resolved
                except Exception:
                    self._rust_tokenizer = None
            self._loaded = True
            return self._rust_tokenizer

    def _countViaRest(
        self,
        text: str,
        api_key: Optional[str] = None,
        model: str = DEFAULT_REST_MODEL,
        timeout_sec: float = 10.0,
    ) -> Optional[int]:
        """Call Gemini REST countTokens via stdlib urllib when requested."""
        env = self._environ if self._environ is not None else os.environ
        key = str(
            api_key
            or env.get("GEMINI_API_KEY")
            or env.get("GOOGLE_API_KEY")
            or ""
        ).strip()
        if not key:
            return None
        if not text:
            return 0
        clean_model = urllib.parse.quote(
            model.removeprefix("models/").strip(), safe="-_."
        )
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{clean_model}:countTokens"
        )
        body = json.dumps(
            {"contents": [{"parts": [{"text": str(text)}]}]}
        ).encode("utf-8")
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
        }
        try:
            if self._http_post_fn is not None:
                raw_resp = self._http_post_fn(url, body, headers, timeout_sec)
            else:
                req = urllib.request.Request(
                    url, data=body, headers=headers, method="POST"
                )
                with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                    raw_resp = resp.read()
            parsed = json.loads(raw_resp.decode("utf-8"))
            total = parsed.get("totalTokens")
            return int(total) if isinstance(total, int) and total >= 0 else None
        except (OSError, urllib.error.URLError, ValueError, TypeError):
            return None

    def countText(
        self,
        text: str,
        is_code: bool = False,
        prefer_online: bool = False,
        api_key: Optional[str] = None,
        model: str = DEFAULT_REST_MODEL,
    ) -> Tuple[int, str]:
        """Return (token_count, source) for text with zero PyTorch imports."""
        norm = str(text or "")
        if prefer_online:
            online_count = self._countViaRest(
                norm, api_key=api_key, model=model
            )
            if online_count is not None:
                return online_count, self.SOURCE_REST_API

        tok = self._getRustTokenizer()
        if tok is not None:
            if not norm:
                return 0, self.SOURCE_RUST_TOKENIZER
            try:
                encoded = tok.encode(norm, add_special_tokens=False)
                return len(encoded.ids), self.SOURCE_RUST_TOKENIZER
            except Exception:
                pass
        return (
            self.estimateTokensFromBytes(norm, is_code=is_code),
            self.SOURCE_BYTES_ESTIMATE,
        )

    def countTokens(self, text: str, is_code: bool = False) -> int:
        """Return integer Gemini token count for text."""
        count, _ = self.countText(text, is_code=is_code)
        return count

    def countTurnParts(
        self,
        prompt_text: str = "",
        thinking_text: Optional[str] = None,
        response_text: str = "",
        prefer_online: bool = False,
        api_key: Optional[str] = None,
        model: str = DEFAULT_REST_MODEL,
    ) -> Dict[str, Any]:
        """Count prompt, thinking, response, and total tokens with provenance."""
        p_tok, p_src = self.countText(
            prompt_text,
            prefer_online=prefer_online,
            api_key=api_key,
            model=model,
        )
        t_tok, t_src = self.countText(
            thinking_text or "",
            prefer_online=prefer_online,
            api_key=api_key,
            model=model,
        )
        r_tok, r_src = self.countText(
            response_text,
            prefer_online=prefer_online,
            api_key=api_key,
            model=model,
        )
        sources = {p_src, t_src, r_src}
        if self.SOURCE_BYTES_ESTIMATE in sources:
            eff_src = self.SOURCE_BYTES_ESTIMATE
        elif self.SOURCE_REST_API in sources:
            eff_src = self.SOURCE_REST_API
        else:
            eff_src = self.SOURCE_RUST_TOKENIZER
        return {
            "prompt_tokens": p_tok,
            "thinking_tokens": t_tok,
            "response_tokens": r_tok,
            "total_tokens": p_tok + t_tok + r_tok,
            "token_count_source": eff_src,
        }

    def countBatch(
        self,
        texts: Sequence[str],
        is_code: bool = False,
        prefer_online: bool = False,
        api_key: Optional[str] = None,
        model: str = DEFAULT_REST_MODEL,
    ) -> Dict[str, Any]:
        """Count a sequence of texts and return per-item counts and total."""
        counts: List[int] = []
        sources: set[str] = set()
        for item in texts:
            c_val, c_src = self.countText(
                item,
                is_code=is_code,
                prefer_online=prefer_online,
                api_key=api_key,
                model=model,
            )
            counts.append(c_val)
            sources.add(c_src)
        if not sources:
            _, default_src = self.countText(
                "",
                is_code=is_code,
                prefer_online=prefer_online,
                api_key=api_key,
                model=model,
            )
            eff_src = default_src
        elif self.SOURCE_BYTES_ESTIMATE in sources:
            eff_src = self.SOURCE_BYTES_ESTIMATE
        elif self.SOURCE_REST_API in sources:
            eff_src = self.SOURCE_REST_API
        else:
            eff_src = self.SOURCE_RUST_TOKENIZER
        return {
            "counts": counts,
            "total_tokens": sum(counts),
            "token_count_source": eff_src,
        }

    # Legacy snake_case compatibility aliases for downstream sibling projects.
    get_default = getDefault
    reset_singleton = resetSingleton
    discover_hf_tokenizer_json = discoverHfTokenizerJson
    _scan_hf_hub_root = _scanHfHubRoot
    resolve_tokenizer_path = resolveTokenizerPath
    ensure_workspace_cache = ensureWorkspaceCache
    estimate_tokens_from_bytes = estimateTokensFromBytes
    _get_rust_tokenizer = _getRustTokenizer
    _count_via_rest = _countViaRest
    count_text = countText
    count_tokens = countTokens
    count_turn_parts = countTurnParts
    count_batch = countBatch
