"""Unit tests for mxy.core.archive.CasProvenanceEntry."""

import importlib
import sys
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import archive  # noqa: E402


class TestCasProvenanceEntry(unittest.TestCase):
    """Verify validation, normalization, JSONL round-trips, and aliases."""

    def test_utcNowIso_and_normalizeExt(self) -> None:
        """Verify UTC timestamp format, suffix normalization, and top shims."""
        entry_cls = archive.CasProvenanceEntry
        top_pkg = importlib.import_module("mxy.core")
        legacy_mod = importlib.import_module("mxy.core.CasProvenanceEntry")
        self.assertIs(entry_cls, top_pkg.CasProvenanceEntry)
        self.assertIs(entry_cls, legacy_mod.CasProvenanceEntry)

        stamp = entry_cls.utcNowIso()
        self.assertTrue(stamp.endswith("Z"))
        self.assertEqual(len(stamp), 20)
        self.assertEqual(entry_cls.normalizeExt("PNG"), ".png")
        self.assertEqual(entry_cls.normalize_ext(".json"), ".json")
        self.assertEqual(entry_cls.normalizeExt("../bad"), "")

    def test_dedupKey_and_toJsonlLine(self) -> None:
        """Verify digest normalization, dedupKey tuple, and JSONL round-trip."""
        entry_cls = archive.CasProvenanceEntry
        sha = "5e4bccab595798798262ab56dce4e757" * 2
        md5 = "5e4bccab595798798262ab56dce4e757"

        entry = entry_cls(
            sha256=sha.upper(),
            md5=md5.upper(),
            size_bytes=4096,
            canonical_ext="PNG",
            source_kind="google_takeout",
            account="operator@example.com",
            snapshot_id="20261121-161212",
            rel_path="qs/data/account/operator@example.com/20261121-161212/img.png",
            original_name="1023:agcomp1.png",
            logical_name="1023_agcomp1.png",
            turn_token="28DA59D02442B49F",
            extra={"chat_id": "60c09532273eadca"},
        )
        self.assertEqual(entry.sha256, sha)
        self.assertEqual(entry.md5, md5)
        self.assertEqual(entry.canonical_ext, ".png")
        self.assertEqual(entry.turn_token, "28da59d02442b49f")
        self.assertEqual(
            entry.dedupKey(),
            (
                "google_takeout",
                "operator@example.com",
                "20261121-161212",
                "qs/data/account/operator@example.com/20261121-161212/img.png",
            ),
        )
        self.assertEqual(entry.dedup_key(), entry.dedupKey())

        line = entry.toJsonlLine()
        self.assertTrue("\n" not in line)
        restored = entry_cls.fromJsonlLine(line)
        self.assertEqual(restored.toDict(), entry.toDict())
        self.assertEqual(
            entry_cls.from_jsonl_line(entry.to_jsonl_line()).to_dict(),
            entry.toDict(),
        )

    def test_fromDict_rejects_invalid_digests(self) -> None:
        """Reject malformed SHA-256/MD5 digests, negative sizes, and non-maps."""
        entry_cls = archive.CasProvenanceEntry
        valid_sha = "a" * 64
        valid_md5 = "b" * 32
        with self.assertRaises(ValueError):
            entry_cls(sha256="short", md5=valid_md5, size_bytes=10)
        with self.assertRaises(ValueError):
            entry_cls(sha256=valid_sha, md5="short", size_bytes=10)
        with self.assertRaises(ValueError):
            entry_cls(sha256=valid_sha, md5=valid_md5, size_bytes=-1)
        with self.assertRaises(TypeError):
            entry_cls.fromDict(["not_a_dict"])  # type: ignore[arg-type]


if __name__ == "__main__":
    unittest.main()
