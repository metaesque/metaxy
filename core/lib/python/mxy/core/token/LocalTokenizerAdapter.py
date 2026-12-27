"""Offline multi-backend tokenizer adapter with lazy optional dependencies."""

import importlib
import math
import re
from pathlib import Path
from typing import Any, Callable, Dict, List, Mapping, Optional, Sequence, Tuple

from mxy.core import workspace  # GeminiTokenCounter

from .TokenResult import TokenResult


class LocalTokenizerAdapter:
    """Counts tokens offline via Gemini, SentencePiece, HF, tiktoken, or fallback."""

    HEAVY_ML_MODULES = (
        "torch",
        "transformers",
        "tensorflow",
        "jax",
        "scipy",
        "numpy",
    )
    DEFAULT_CHARS_PER_TOKEN = 4.0
    _SPAN_CHUNK_RE = re.compile(r"\S+|\s+")

    def __init__(
        self,
        importer: Optional[Callable[[str], Any]] = None,
        gemini_factory: Optional[Callable[[], Any]] = None,
        spm_factory: Optional[Callable[[str], Any]] = None,
        hf_factory: Optional[Callable[[str], Any]] = None,
        tiktoken_factory: Optional[Callable[[], Any]] = None,
    ) -> None:
        """Bind lazy module importer and optional injectable backend factories."""
        self._importer = importer or importlib.import_module
        self._gemini_factory = gemini_factory
        self._spm_factory = spm_factory
        self._hf_factory = hf_factory
        self._tiktoken_factory = tiktoken_factory
        self._cache: Dict[str, Any] = {}

    def _importOptional(self, module_name: str) -> Optional[Any]:
        """Lazily import optional lightweight tokenizer library or return None."""
        try:
            return self._importer(module_name)
        except (ImportError, ModuleNotFoundError):
            return None

    def availableBackends(self) -> Dict[str, bool]:
        """Report availability of local backends without heavy ML imports."""
        has_gemini = (
            self._gemini_factory is not None
            or getattr(workspace, "GeminiTokenCounter", None) is not None
        )
        has_spm = (
            self._spm_factory is not None
            or self._importOptional("sentencepiece") is not None
        )
        has_hf = (
            self._hf_factory is not None
            or self._importOptional("tokenizers") is not None
        )
        has_tik = (
            self._tiktoken_factory is not None
            or self._importOptional("tiktoken") is not None
        )
        return {
            "gemini_offline": has_gemini or has_hf or has_spm,
            "sentencepiece": has_spm,
            "hf_tokenizer": has_hf,
            "tiktoken": has_tik,
            "heuristic": True,
        }

    def _loadSpm(self, model_path: str) -> Optional[Any]:
        """Load and cache a SentencePiece processor for model_path."""
        cache_key = f"spm:{model_path}"
        if cache_key in self._cache:
            return self._cache[cache_key]
        if self._spm_factory is not None:
            proc = self._spm_factory(model_path)
            self._cache[cache_key] = proc
            return proc
        mod = self._importOptional("sentencepiece")
        if mod is None:
            return None
        proc = mod.SentencePieceProcessor(model_file=model_path)
        self._cache[cache_key] = proc
        return proc

    def _loadHf(self, json_path: str) -> Optional[Any]:
        """Load and cache a HuggingFace tokenizers.Tokenizer from json_path."""
        cache_key = f"hf:{json_path}"
        if cache_key in self._cache:
            return self._cache[cache_key]
        if self._hf_factory is not None:
            tok = self._hf_factory(json_path)
            self._cache[cache_key] = tok
            return tok
        mod = self._importOptional("tokenizers")
        if mod is None:
            return None
        tok = mod.Tokenizer.from_file(json_path)
        self._cache[cache_key] = tok
        return tok

    def _loadTiktokenEncoding(self, spec: Mapping[str, Any]) -> Optional[Any]:
        """Load and cache a tiktoken encoding for spec or return None."""
        enc_name = str(spec.get("tiktoken_encoding") or "").strip()
        model_name = str(spec.get("requested_model") or "").strip()
        cache_key = f"tik:{enc_name or model_name}"
        if cache_key in self._cache:
            return self._cache[cache_key]
        mod = (
            self._tiktoken_factory()
            if self._tiktoken_factory is not None
            else self._importOptional("tiktoken")
        )
        if mod is None:
            return None
        enc = None
        if enc_name and hasattr(mod, "get_encoding"):
            try:
                enc = mod.get_encoding(enc_name)
            except KeyError:
                enc = None
        if enc is None and model_name and hasattr(mod, "encoding_for_model"):
            try:
                enc = mod.encoding_for_model(model_name)
            except KeyError:
                enc = None
        if enc is not None:
            self._cache[cache_key] = enc
        return enc

    @staticmethod
    def _buildAlignedSpans(
        text: str,
        ids: Sequence[int],
        pieces: Sequence[str],
        offsets: Optional[Sequence[Tuple[int, int]]] = None,
    ) -> List[Dict[str, Any]]:
        """Assemble normalized span records from ids, pieces, and optional offsets."""
        spans: List[Dict[str, Any]] = []
        cursor = 0
        for idx, tid in enumerate(ids):
            piece = str(pieces[idx]) if idx < len(pieces) else ""
            start: Optional[int] = None
            end: Optional[int] = None
            if offsets is not None and idx < len(offsets):
                start, end = int(offsets[idx][0]), int(offsets[idx][1])
            elif piece:
                probe = piece.replace("\u2581", " ")
                pos = text.find(probe, cursor)
                if pos == -1 and probe.startswith(" "):
                    pos = text.find(probe.lstrip(" "), cursor)
                    probe = probe.lstrip(" ")
                if pos != -1:
                    start = pos
                    end = pos + len(probe)
                    cursor = end
            spans.append(
                {
                    "index": idx,
                    "id": int(tid),
                    "piece": piece,
                    "start": start,
                    "end": end,
                    "utf8_bytes": len(piece.encode("utf-8")),
                }
            )
        return spans

    def _countSentencePiece(
        self,
        text: str,
        spec: Mapping[str, Any],
        source: str,
        include_spans: bool,
    ) -> Tuple[Optional[TokenResult], str]:
        """Count tokens using SentencePiece .model file if present and installed."""
        tok_path = str(spec.get("tokenizer_path") or "").strip()
        if not tok_path or not Path(tok_path).is_file():
            return (None, "sentencepiece: model file missing")
        if Path(tok_path).suffix.lower() not in (".model", ".spm"):
            return (None, "sentencepiece: asset is not .model/.spm")
        try:
            proc = self._loadSpm(tok_path)
        except Exception as exc:
            return (None, f"sentencepiece: load failed ({exc})")
        if proc is None:
            return (None, "sentencepiece: package not installed")
        if hasattr(proc, "encode_as_ids"):
            ids = list(proc.encode_as_ids(text))
        else:
            ids = list(proc.encode(text, out_type=int))
        spans: List[Dict[str, Any]] = []
        if include_spans and ids:
            if hasattr(proc, "encode_as_pieces"):
                pieces = list(proc.encode_as_pieces(text))
            else:
                pieces = list(proc.encode(text, out_type=str))
            spans = self._buildAlignedSpans(text, ids, pieces)
        chars, utf8_b, lines = TokenResult.textMetrics(text)
        return (
            TokenResult(
                model=str(spec.get("requested_model") or spec.get("canonical_model")),
                canonical_model=str(spec.get("canonical_model") or ""),
                backend="sentencepiece",
                token_count=len(ids),
                exact=True,
                char_count=chars,
                utf8_bytes=utf8_b,
                line_count=lines,
                source=source,
                spans=spans,
                tokenizer_path=tok_path,
            ),
            "",
        )

    def _countHfTokenizer(
        self,
        text: str,
        spec: Mapping[str, Any],
        source: str,
        include_spans: bool,
    ) -> Tuple[Optional[TokenResult], str]:
        """Count tokens using HuggingFace tokenizer.json via lightweight tokenizers."""
        tok_path = str(spec.get("tokenizer_path") or "").strip()
        if not tok_path or not Path(tok_path).is_file():
            return (None, "hf_tokenizer: tokenizer.json file missing")
        if Path(tok_path).suffix.lower() != ".json":
            return (None, "hf_tokenizer: asset is not .json")
        try:
            tok = self._loadHf(tok_path)
        except Exception as exc:
            return (None, f"hf_tokenizer: load failed ({exc})")
        if tok is None:
            return (None, "hf_tokenizer: tokenizers package not installed")
        try:
            enc = tok.encode(text, add_special_tokens=False)
        except TypeError:
            enc = tok.encode(text)
        ids = list(getattr(enc, "ids", ()))
        spans: List[Dict[str, Any]] = []
        if include_spans and ids:
            pieces = list(getattr(enc, "tokens", ()))
            raw_offsets = getattr(enc, "offsets", None)
            offsets = list(raw_offsets) if raw_offsets is not None else None
            spans = self._buildAlignedSpans(text, ids, pieces, offsets=offsets)
        chars, utf8_b, lines = TokenResult.textMetrics(text)
        return (
            TokenResult(
                model=str(spec.get("requested_model") or spec.get("canonical_model")),
                canonical_model=str(spec.get("canonical_model") or ""),
                backend="hf_tokenizer",
                token_count=len(ids),
                exact=True,
                char_count=chars,
                utf8_bytes=utf8_b,
                line_count=lines,
                source=source,
                spans=spans,
                tokenizer_path=tok_path,
            ),
            "",
        )

    def _countTiktoken(
        self,
        text: str,
        spec: Mapping[str, Any],
        source: str,
        include_spans: bool,
    ) -> Tuple[Optional[TokenResult], str]:
        """Count tokens using optional tiktoken BPE encoding when installed."""
        try:
            enc = self._loadTiktokenEncoding(spec)
        except Exception as exc:
            return (None, f"tiktoken: load failed ({exc})")
        if enc is None:
            return (None, "tiktoken: package or encoding unavailable")
        try:
            ids = list(enc.encode(text, disallowed_special=()))
        except TypeError:
            ids = list(enc.encode(text))
        spans: List[Dict[str, Any]] = []
        if include_spans and ids:
            pieces: List[str] = []
            for tid in ids:
                if hasattr(enc, "decode_single_token_bytes"):
                    raw_b = enc.decode_single_token_bytes(tid)
                    pieces.append(raw_b.decode("utf-8", errors="replace"))
                else:
                    pieces.append(str(enc.decode([tid])))
            spans = self._buildAlignedSpans(text, ids, pieces)
        chars, utf8_b, lines = TokenResult.textMetrics(text)
        return (
            TokenResult(
                model=str(spec.get("requested_model") or spec.get("canonical_model")),
                canonical_model=str(spec.get("canonical_model") or ""),
                backend="tiktoken",
                token_count=len(ids),
                exact=True,
                char_count=chars,
                utf8_bytes=utf8_b,
                line_count=lines,
                source=source,
                spans=spans,
            ),
            "",
        )

    def _invokeWorkspaceGemini(self, text: str) -> Optional[Tuple[int, bool]]:
        """Probe injected or workspace.GeminiTokenCounter for an offline count."""
        counter = self._cache.get("gemini_counter")
        if counter is None:
            if self._gemini_factory is not None:
                counter = self._gemini_factory()
            else:
                cls = getattr(workspace, "GeminiTokenCounter", None)
                counter = cls() if isinstance(cls, type) else None
            if counter is not None:
                self._cache["gemini_counter"] = counter
        if counter is None:
            return None
        for method_name in ("countTokens", "countText", "count"):
            fn = getattr(counter, method_name, None)
            if not callable(fn):
                continue
            raw = fn(text)
            if isinstance(raw, int) and not isinstance(raw, bool):
                exact = bool(getattr(counter, "is_exact", True))
                return (max(0, raw), exact)
            if isinstance(raw, Mapping):
                val = raw.get("token_count", raw.get("tokens"))
                if isinstance(val, int) and not isinstance(val, bool):
                    return (max(0, val), bool(raw.get("exact", True)))
        return None

    def _countGeminiOffline(
        self,
        text: str,
        spec: Mapping[str, Any],
        source: str,
        include_spans: bool,
    ) -> Tuple[Optional[TokenResult], str]:
        """Count Gemini tokens offline via workspace counter or local asset."""
        tok_path = str(spec.get("tokenizer_path") or "").strip()
        if not include_spans:
            try:
                probe = self._invokeWorkspaceGemini(text)
            except Exception:
                probe = None
            if probe is not None and probe[1]:
                chars, utf8_b, lines = TokenResult.textMetrics(text)
                return (
                    TokenResult(
                        model=str(
                            spec.get("requested_model") or spec.get("canonical_model")
                        ),
                        canonical_model=str(spec.get("canonical_model") or ""),
                        backend="gemini_offline",
                        token_count=probe[0],
                        exact=True,
                        char_count=chars,
                        utf8_bytes=utf8_b,
                        line_count=lines,
                        source=source,
                        tokenizer_path=tok_path,
                    ),
                    "",
                )
        if tok_path and Path(tok_path).is_file():
            ext = Path(tok_path).suffix.lower()
            if ext == ".json":
                res, err = self._countHfTokenizer(text, spec, source, include_spans)
            else:
                res, err = self._countSentencePiece(text, spec, source, include_spans)
            if res is not None:
                return (res, "")
            return (None, f"gemini_offline: {err}")
        return (None, "gemini_offline: no exact local Gemini tokenizer available")

    def countHeuristic(
        self,
        text: str,
        spec: Mapping[str, Any],
        source: str = "<text>",
        include_spans: bool = False,
        notes: Sequence[str] = (),
    ) -> TokenResult:
        """Estimate token count via model chars-per-token ratio with exact=False."""
        chars, utf8_b, lines = TokenResult.textMetrics(text)
        ratio = max(
            0.5,
            float(spec.get("chars_per_token", self.DEFAULT_CHARS_PER_TOKEN)),
        )
        token_count = 0 if chars == 0 else max(1, int(math.ceil(chars / ratio)))
        spans: List[Dict[str, Any]] = []
        note_list = list(notes)
        if include_spans and text:
            for idx, match in enumerate(self._SPAN_CHUNK_RE.finditer(text)):
                piece = match.group(0)
                spans.append(
                    {
                        "index": idx,
                        "id": None,
                        "piece": piece,
                        "start": match.start(),
                        "end": match.end(),
                        "utf8_bytes": len(piece.encode("utf-8")),
                    }
                )
            note_list.append("heuristic spans are whitespace-delimited approximations")
        return TokenResult(
            model=str(spec.get("requested_model") or spec.get("canonical_model") or "unknown"),
            canonical_model=str(spec.get("canonical_model") or "unknown"),
            backend="heuristic",
            token_count=token_count,
            exact=False,
            char_count=chars,
            utf8_bytes=utf8_b,
            line_count=lines,
            source=source,
            spans=spans,
            tokenizer_path=str(spec.get("tokenizer_path") or ""),
            notes=note_list,
        )

    def countText(
        self,
        text: str,
        spec: Mapping[str, Any],
        source: str = "<text>",
        include_spans: bool = False,
        strict: bool = False,
    ) -> TokenResult:
        """Count text across ordered local backends with optional strict mode."""
        raw = str(text or "")
        backends = tuple(spec.get("backends") or ("heuristic",))
        notes: List[str] = []
        dispatch = {
            "gemini_offline": self._countGeminiOffline,
            "hf_tokenizer": self._countHfTokenizer,
            "sentencepiece": self._countSentencePiece,
            "tiktoken": self._countTiktoken,
        }
        for name in backends:
            if name == "google_genai":
                continue
            if name == "heuristic":
                if strict:
                    continue
                return self.countHeuristic(
                    raw, spec, source=source, include_spans=include_spans, notes=notes
                )
            handler = dispatch.get(name)
            if handler is None:
                notes.append(f"{name}: unsupported local backend")
                continue
            result, reason = handler(raw, spec, source, include_spans)
            if result is not None:
                if notes:
                    return TokenResult(
                        model=result.model,
                        canonical_model=result.canonical_model,
                        backend=result.backend,
                        token_count=result.token_count,
                        exact=result.exact,
                        char_count=result.char_count,
                        utf8_bytes=result.utf8_bytes,
                        line_count=result.line_count,
                        source=result.source,
                        spans=result.spans,
                        tokenizer_path=result.tokenizer_path,
                        notes=list(result.notes) + notes,
                    )
                return result
            if reason:
                notes.append(reason)
        if strict:
            detail = "; ".join(notes) or "no exact local backend matched"
            raise RuntimeError(
                f"Strict mode failed for model {spec.get('requested_model')}: {detail}"
            )
        return self.countHeuristic(
            raw, spec, source=source, include_spans=include_spans, notes=notes
        )
