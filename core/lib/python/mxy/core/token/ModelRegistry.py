"""Model alias catalog, backend resolution, and local tokenizer asset lookup."""

import os
import re
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence, Tuple

from mxy.core import workspace  # BaseWorkspacePaths


class ModelRegistry:
    """Resolves model aliases, backend orders, and zero-CWD tokenizer assets."""

    ENV_TOKENIZER_DIR = "WMC_TOKENIZER_DIR"
    DEFAULT_CHARS_PER_TOKEN = 4.0
    VALID_BACKENDS = (
        "gemini_offline",
        "hf_tokenizer",
        "sentencepiece",
        "tiktoken",
        "google_genai",
        "heuristic",
    )

    _GEMINI_ASSETS = (
        "gemini_tokenizer.json",
        "gemma_tokenizer.model",
        "tokenizer.model",
    )
    _DEFAULT_PROFILES: Tuple[Tuple[Tuple[str, ...], Dict[str, Any]], ...] = (
        (
            (
                "4-carbon",
                "carbon",
                "gemini-2.5-pro",
                "gemini-pro",
                "gemini",
            ),
            {
                "canonical_model": "4-carbon",
                "family": "gemini",
                "backends": (
                    "gemini_offline",
                    "hf_tokenizer",
                    "sentencepiece",
                    "heuristic",
                ),
                "genai_model": "gemini-2.5-pro",
                "asset_names": _GEMINI_ASSETS,
                "chars_per_token": 4.0,
            },
        ),
        (
            ("4-neon", "neon", "gemini-2.5-flash", "gemini-flash"),
            {
                "canonical_model": "4-neon",
                "family": "gemini",
                "backends": (
                    "gemini_offline",
                    "hf_tokenizer",
                    "sentencepiece",
                    "heuristic",
                ),
                "genai_model": "gemini-2.5-flash",
                "asset_names": _GEMINI_ASSETS,
                "chars_per_token": 4.0,
            },
        ),
        (
            ("4-hydrogen", "hydrogen", "gemini-2.0-flash"),
            {
                "canonical_model": "4-hydrogen",
                "family": "gemini",
                "backends": (
                    "gemini_offline",
                    "hf_tokenizer",
                    "sentencepiece",
                    "heuristic",
                ),
                "genai_model": "gemini-2.0-flash",
                "asset_names": _GEMINI_ASSETS,
                "chars_per_token": 4.0,
            },
        ),
        (
            ("4-helium", "helium", "gemma", "gemma-3", "gemma-2"),
            {
                "canonical_model": "4-helium",
                "family": "gemini",
                "backends": (
                    "gemini_offline",
                    "hf_tokenizer",
                    "sentencepiece",
                    "heuristic",
                ),
                "genai_model": "gemini-2.5-flash",
                "asset_names": _GEMINI_ASSETS,
                "chars_per_token": 4.0,
            },
        ),
        (
            (
                "gpt-4o",
                "gpt-4o-mini",
                "gpt-4.1",
                "gpt-5",
                "o1",
                "o3",
                "o3-mini",
                "o4-mini",
                "o200k-base",
            ),
            {
                "canonical_model": "gpt-4o",
                "family": "openai",
                "backends": ("tiktoken", "heuristic"),
                "tiktoken_encoding": "o200k_base",
                "chars_per_token": 4.0,
            },
        ),
        (
            (
                "gpt-4",
                "gpt-4-turbo",
                "gpt-3.5-turbo",
                "cl100k-base",
            ),
            {
                "canonical_model": "gpt-4",
                "family": "openai",
                "backends": ("tiktoken", "heuristic"),
                "tiktoken_encoding": "cl100k_base",
                "chars_per_token": 4.0,
            },
        ),
        (
            (
                "claude",
                "claude-sonnet",
                "claude-opus",
                "claude-4-sonnet",
                "claude-4-opus",
            ),
            {
                "canonical_model": "claude-sonnet",
                "family": "anthropic",
                "backends": ("hf_tokenizer", "heuristic"),
                "asset_names": ("claude_tokenizer.json",),
                "chars_per_token": 3.7,
            },
        ),
        (
            ("llama", "llama-4", "llama-4-scout", "llama-scout", "llama-3"),
            {
                "canonical_model": "llama-4-scout",
                "family": "llama",
                "backends": ("hf_tokenizer", "sentencepiece", "heuristic"),
                "asset_names": ("llama_tokenizer.json", "llama_tokenizer.model"),
                "chars_per_token": 3.9,
            },
        ),
    )

    def __init__(
        self,
        projects_root: Optional[Path | str] = None,
        extra_search_dirs: Optional[Sequence[Path | str]] = None,
        environ: Optional[Mapping[str, str]] = None,
    ) -> None:
        """Bind zero-CWD workspace root, extra tokenizer dirs, and env seam."""
        self.projects_root = (
            Path(projects_root).expanduser().resolve()
            if projects_root is not None
            else workspace.BaseWorkspacePaths.resolveWorkspaceRoot(
                anchor_file=Path(__file__)
            )
        )
        self._environ = dict(os.environ if environ is None else environ)
        self._extra_dirs: Tuple[Path, ...] = tuple(
            Path(item).expanduser().resolve() for item in (extra_search_dirs or ())
        )
        self._profiles: Dict[str, Dict[str, Any]] = {}
        for aliases, spec in self._DEFAULT_PROFILES:
            for alias in aliases:
                self._profiles[self.normalizeModelKey(alias)] = dict(spec)

    @staticmethod
    def normalizeModelKey(raw_model: str) -> str:
        """Normalize model alias text into a lowercase hyphenated lookup key."""
        cleaned = str(raw_model or "").strip().lower()
        return re.sub(r"[\s_]+", "-", cleaned)

    @classmethod
    def parseModelList(cls, raw_models: Sequence[str] | str) -> List[str]:
        """Split comma-delimited model specifications and deduplicate in order."""
        items = [raw_models] if isinstance(raw_models, str) else list(raw_models)
        seen: set[str] = set()
        out: List[str] = []
        for entry in items:
            for part in str(entry or "").split(","):
                trimmed = part.strip()
                if not trimmed:
                    continue
                key = cls.normalizeModelKey(trimmed)
                if key not in seen:
                    seen.add(key)
                    out.append(trimmed)
        return out

    def registerModel(
        self,
        alias: str,
        spec: Mapping[str, Any],
    ) -> Dict[str, Any]:
        """Register or override a model alias specification in this registry."""
        key = self.normalizeModelKey(alias)
        if not key:
            raise ValueError("alias must be non-empty")
        backends = tuple(spec.get("backends") or ("heuristic",))
        for item in backends:
            if item not in self.VALID_BACKENDS:
                raise ValueError(f"Unsupported backend in spec: {item}")
        stored: Dict[str, Any] = {
            "canonical_model": str(spec.get("canonical_model") or key),
            "family": str(spec.get("family") or "custom"),
            "backends": backends,
            "tiktoken_encoding": str(spec.get("tiktoken_encoding") or ""),
            "genai_model": str(spec.get("genai_model") or ""),
            "asset_names": tuple(spec.get("asset_names") or ()),
            "chars_per_token": float(
                spec.get("chars_per_token", self.DEFAULT_CHARS_PER_TOKEN)
            ),
        }
        self._profiles[key] = stored
        return dict(stored)

    def listModels(self) -> List[str]:
        """Return sorted unique canonical model identifiers known to registry."""
        return sorted({str(val["canonical_model"]) for val in self._profiles.values()})

    def searchDirs(self) -> List[Path]:
        """Return ordered zero-CWD directories searched for tokenizer assets."""
        candidates: List[Path] = list(self._extra_dirs)
        env_dir = str(self._environ.get(self.ENV_TOKENIZER_DIR) or "").strip()
        if env_dir:
            candidates.append(Path(env_dir).expanduser().resolve())
        candidates.extend(
            (
                self.projects_root / "tasks" / "data" / ".tokenizers",
                self.projects_root / "core" / "data" / ".tokenizers",
                self.projects_root / ".tokenizers",
            )
        )
        deduped: List[Path] = []
        seen: set[str] = set()
        for path in candidates:
            key = str(path)
            if key not in seen:
                seen.add(key)
                deduped.append(path)
        return deduped

    def findTokenizerAsset(
        self,
        candidates: Sequence[str],
        explicit_path: Optional[Path | str] = None,
    ) -> Optional[Path]:
        """Locate an explicit tokenizer file or first matching workspace asset."""
        if explicit_path is not None and str(explicit_path).strip():
            path = Path(explicit_path).expanduser().resolve()
            return path if path.is_file() else None
        for directory in self.searchDirs():
            if not directory.is_dir():
                continue
            for name in candidates:
                candidate = directory / name
                if candidate.is_file():
                    return candidate.resolve()
        return None

    def _inferPathSpec(self, raw_model: str) -> Optional[Dict[str, Any]]:
        """Detect direct .model, .spm, or .json tokenizer file arguments."""
        lower = raw_model.lower()
        if lower.endswith((".model", ".spm")):
            path = Path(raw_model).expanduser().resolve()
            return {
                "canonical_model": path.stem or raw_model,
                "family": "sentencepiece",
                "backends": ("sentencepiece", "heuristic"),
                "tokenizer_path": str(path),
                "asset_names": (path.name,),
                "chars_per_token": self.DEFAULT_CHARS_PER_TOKEN,
            }
        if lower.endswith(".json"):
            path = Path(raw_model).expanduser().resolve()
            return {
                "canonical_model": path.stem or raw_model,
                "family": "hf",
                "backends": ("hf_tokenizer", "heuristic"),
                "tokenizer_path": str(path),
                "asset_names": (path.name,),
                "chars_per_token": self.DEFAULT_CHARS_PER_TOKEN,
            }
        return None

    def _applyBackendOrder(
        self,
        base_backends: Sequence[str],
        backend_override: Optional[str],
        explicit_path: Optional[Path | str],
        allow_network: bool,
        genai_model: str,
    ) -> Tuple[str, ...]:
        """Compute ordered backend chain honoring overrides and online opt-in."""
        if backend_override:
            norm = str(backend_override).strip().lower()
            if norm not in self.VALID_BACKENDS:
                raise ValueError(f"Unknown backend override: {backend_override}")
            return (norm,)
        ordered: List[str] = []
        if explicit_path is not None and str(explicit_path).strip():
            ext = Path(str(explicit_path)).suffix.lower()
            preferred = "sentencepiece" if ext in (".model", ".spm") else "hf_tokenizer"
            ordered.append(preferred)
        if allow_network and genai_model:
            ordered.append("google_genai")
        for item in base_backends:
            if item not in ordered:
                ordered.append(item)
        return tuple(ordered)

    def resolve(
        self,
        model: str,
        backend_override: Optional[str] = None,
        tokenizer_path: Optional[Path | str] = None,
        allow_network: bool = False,
    ) -> Dict[str, Any]:
        """Resolve a model alias or tokenizer file into a canonical count spec."""
        raw = str(model or "").strip()
        if not raw:
            raise ValueError("model must be non-empty")
        path_spec = self._inferPathSpec(raw)
        if path_spec is not None:
            base = dict(path_spec)
            explicit = tokenizer_path or base.get("tokenizer_path")
        else:
            key = self.normalizeModelKey(raw)
            if key in self._profiles:
                base = dict(self._profiles[key])
            else:
                base = {
                    "canonical_model": key,
                    "family": "unknown",
                    "backends": ("hf_tokenizer", "sentencepiece", "heuristic"),
                    "asset_names": (),
                    "chars_per_token": self.DEFAULT_CHARS_PER_TOKEN,
                }
            explicit = tokenizer_path
        genai_model = str(base.get("genai_model") or "")
        asset = self.findTokenizerAsset(
            base.get("asset_names") or (),
            explicit_path=explicit,
        )
        backends = self._applyBackendOrder(
            base.get("backends") or ("heuristic",),
            backend_override=backend_override,
            explicit_path=explicit,
            allow_network=bool(allow_network),
            genai_model=genai_model,
        )
        return {
            "requested_model": raw,
            "canonical_model": str(base.get("canonical_model") or raw),
            "family": str(base.get("family") or "unknown"),
            "backends": backends,
            "tiktoken_encoding": str(base.get("tiktoken_encoding") or ""),
            "genai_model": genai_model,
            "tokenizer_path": str(asset) if asset is not None else str(explicit or ""),
            "asset_found": asset is not None,
            "chars_per_token": float(
                base.get("chars_per_token", self.DEFAULT_CHARS_PER_TOKEN)
            ),
            "allow_network": bool(allow_network),
        }

    def resolveMany(
        self,
        models: Sequence[str] | str,
        backend_override: Optional[str] = None,
        tokenizer_path: Optional[Path | str] = None,
        allow_network: bool = False,
    ) -> List[Dict[str, Any]]:
        """Resolve an ordered deduplicated sequence of models into specs."""
        parsed = self.parseModelList(models)
        if not parsed:
            raise ValueError("models must contain at least one model name")
        return [
            self.resolve(
                item,
                backend_override=backend_override,
                tokenizer_path=tokenizer_path,
                allow_network=allow_network,
            )
            for item in parsed
        ]
