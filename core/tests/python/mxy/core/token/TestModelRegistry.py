"""Unit tests for mxy.core.token.ModelRegistry."""

import importlib
import tempfile
import unittest
from pathlib import Path

from mxy.core import token  # ModelRegistry


def _modelRegistryClass():
    """Resolve ModelRegistry class via package export or direct module load."""
    cls = getattr(token, "ModelRegistry", None)
    if isinstance(cls, type):
        return cls
    return importlib.import_module("mxy.core.token.ModelRegistry").ModelRegistry


class TestModelRegistry(unittest.TestCase):
    """Verify ModelRegistry alias resolution, asset discovery, and overrides."""

    def test_normalizeModelKey(self) -> None:
        """Normalize casing, spaces, and underscores into hyphenated keys."""
        reg_cls = _modelRegistryClass()
        self.assertEqual(reg_cls.normalizeModelKey(" 4 Carbon "), "4-carbon")
        self.assertEqual(reg_cls.normalizeModelKey("o200k_base"), "o200k-base")

    def test_parseModelList(self) -> None:
        """Split comma-delimited models and deduplicate aliases in order."""
        reg_cls = _modelRegistryClass()
        parsed = reg_cls.parseModelList(["4-carbon, gpt-4o", "4 Carbon", "o3"])
        self.assertEqual(parsed, ["4-carbon", "gpt-4o", "o3"])

    def test_resolve_gemini(self) -> None:
        """Resolve Gemini aliases and locate workspace .tokenizers asset."""
        reg_cls = _modelRegistryClass()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            tok_file = root / "tasks" / "data" / ".tokenizers" / "gemini_tokenizer.json"
            tok_file.parent.mkdir(parents=True, exist_ok=True)
            tok_file.write_text("{}", encoding="utf-8")
            reg = reg_cls(projects_root=root, environ={})
            spec = reg.resolve("4 Carbon")
            self.assertEqual(spec["canonical_model"], "4-carbon")
            self.assertEqual(spec["family"], "gemini")
            self.assertEqual(spec["genai_model"], "gemini-2.5-pro")
            self.assertTrue(spec["asset_found"])
            self.assertEqual(Path(spec["tokenizer_path"]), tok_file)
            self.assertEqual(spec["backends"][0], "gemini_offline")

    def test_resolve_openai(self) -> None:
        """Map gpt-4o and cl100k_base aliases to expected tiktoken encodings."""
        reg_cls = _modelRegistryClass()
        with tempfile.TemporaryDirectory() as tmp:
            reg = reg_cls(projects_root=Path(tmp).resolve(), environ={})
            spec_o = reg.resolve("gpt-4o")
            self.assertEqual(spec_o["tiktoken_encoding"], "o200k_base")
            self.assertEqual(spec_o["backends"], ("tiktoken", "heuristic"))
            spec_c = reg.resolve("cl100k_base")
            self.assertEqual(spec_c["tiktoken_encoding"], "cl100k_base")

    def test_resolve_localfile(self) -> None:
        """Detect direct .model and .json paths as SentencePiece or HF adapters."""
        reg_cls = _modelRegistryClass()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            spm = root / "custom.model"
            hf = root / "custom_tokenizer.json"
            spm.write_bytes(b"sp")
            hf.write_text("{}", encoding="utf-8")
            reg = reg_cls(projects_root=root, environ={})
            sp_spec = reg.resolve(str(spm))
            self.assertEqual(sp_spec["backends"][0], "sentencepiece")
            self.assertTrue(sp_spec["asset_found"])
            hf_spec = reg.resolve(str(hf))
            self.assertEqual(hf_spec["backends"][0], "hf_tokenizer")
            self.assertTrue(hf_spec["asset_found"])

    def test_resolve_network(self) -> None:
        """Prepend google_genai only when allow_network is explicitly True."""
        reg_cls = _modelRegistryClass()
        with tempfile.TemporaryDirectory() as tmp:
            reg = reg_cls(projects_root=Path(tmp).resolve(), environ={})
            offline = reg.resolve("4-neon", allow_network=False)
            self.assertTrue("google_genai" not in offline["backends"])
            online = reg.resolve("4-neon", allow_network=True)
            self.assertEqual(online["backends"][0], "google_genai")

    def test_searchDirs(self) -> None:
        """Include extra dirs, WMC_TOKENIZER_DIR env override, and workspace dirs."""
        reg_cls = _modelRegistryClass()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            extra = root / "extra_tok"
            env_dir = root / "env_tok"
            reg = reg_cls(
                projects_root=root,
                extra_search_dirs=[extra],
                environ={reg_cls.ENV_TOKENIZER_DIR: str(env_dir)},
            )
            dirs = reg.searchDirs()
            self.assertEqual(dirs[0], extra)
            self.assertEqual(dirs[1], env_dir)
            self.assertTrue((root / "tasks" / "data" / ".tokenizers") in dirs)

    def test_registerModel(self) -> None:
        """Register custom model aliases and reject unknown backend identifiers."""
        reg_cls = _modelRegistryClass()
        with tempfile.TemporaryDirectory() as tmp:
            reg = reg_cls(projects_root=Path(tmp).resolve(), environ={})
            reg.registerModel(
                "local-qwen",
                {
                    "canonical_model": "local-qwen",
                    "family": "qwen",
                    "backends": ("hf_tokenizer", "heuristic"),
                    "chars_per_token": 3.5,
                },
            )
            self.assertTrue("local-qwen" in reg.listModels())
            spec = reg.resolve("local-qwen")
            self.assertEqual(spec["chars_per_token"], 3.5)
            with self.assertRaises(ValueError):
                reg.registerModel("bad", {"backends": ("bogus_backend",)})

    def test_resolveMany(self) -> None:
        """Resolve multiple comma-separated models in deterministic order."""
        reg_cls = _modelRegistryClass()
        with tempfile.TemporaryDirectory() as tmp:
            reg = reg_cls(projects_root=Path(tmp).resolve(), environ={})
            specs = reg.resolveMany("4-carbon,gpt-4o")
            self.assertEqual(
                [item["canonical_model"] for item in specs],
                ["4-carbon", "gpt-4o"],
            )


if __name__ == "__main__":
    unittest.main()
