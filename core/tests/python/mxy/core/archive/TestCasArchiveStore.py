"""Unit tests for mxy.core.archive.CasArchiveStore."""

import importlib
import os
import stat
import sys
import tempfile
import unittest
from pathlib import Path

LIB_PYTHON = Path(__file__).resolve().parents[5] / "lib" / "python"
if str(LIB_PYTHON) not in sys.path:
    sys.path.insert(0, str(LIB_PYTHON))

from mxy.core import archive  # noqa: E402


class TestCasArchiveStore(unittest.TestCase):
    """Verify extension sniffing, 0444 CAS storage, sidecars, and symlinks."""

    def test_sniffCanonicalExtension_and_tokens(self) -> None:
        """Verify Graphviz .dot vs OLE2 .doc, media magic, and top aliases."""
        store_cls = archive.CasArchiveStore
        top_pkg = importlib.import_module("mxy.core")
        self.assertIs(store_cls, top_pkg.CasArchiveStore)

        dot_bytes = b'digraph HCIP_Corp {\n  rankdir="TB";\n  HoldCo -> InfraCo;\n}\n'
        self.assertEqual(
            store_cls.sniffCanonicalExtension(
                dot_bytes,
                preferred_name="",
                fallback_name="hcip_corp_v10-88618656ccfdfe24.doc",
            ),
            ".dot",
        )
        self.assertEqual(
            store_cls.sniff_canonical_extension(
                dot_bytes,
                preferred_name="hcip_corp_v10.dot",
                fallback_name="hcip_corp_v10-88618656ccfdfe24.doc",
            ),
            ".dot",
        )

        ole2_doc = store_cls.OLE2_MAGIC + b"\x00" * 64
        self.assertEqual(
            store_cls.sniffCanonicalExtension(
                ole2_doc,
                fallback_name="legacy_contract-88618656ccfdfe24.doc",
            ),
            ".doc",
        )
        self.assertEqual(
            store_cls.sniffCanonicalExtension(
                b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR",
                fallback_name="1023_agcomp1-28da59d02442b49f",
            ),
            ".png",
        )
        self.assertEqual(
            store_cls.sniffCanonicalExtension(
                b"%PDF-1.7\n%\xe2\xe3\xcf\xd3\n",
                fallback_name="Brain_MRI-109628153c244ed0.pdf",
            ),
            ".pdf",
        )
        self.assertEqual(
            store_cls.sniffCanonicalExtension(
                b"\x00\x00\x00\x20ftypM4A \x00\x00\x00\x00",
                fallback_name="part01_of_02-0fc6cb691449c770.m4a",
            ),
            ".m4a",
        )
        self.assertEqual(
            store_cls.sniffCanonicalExtension(
                b"PK\x03\x04\x14\x00\x06\x00",
                preferred_name="vendor_quote.docx",
                fallback_name="vendor_quote-1234567890abcdef.docx",
            ),
            ".docx",
        )
        self.assertEqual(
            store_cls.sniffCanonicalExtension(
                b"# AGENTS Rules\n\n* Strict one class per file.\n",
                preferred_name="AGENTS.md",
            ),
            ".md",
        )
        self.assertEqual(
            store_cls.sniffCanonicalExtension(
                b"class WorkspacePaths:\n    pass\n",
                preferred_name="WorkspacePaths.py",
            ),
            ".py",
        )
        self.assertEqual(
            store_cls.extractCleanFilenameExt("photo-28da59d02442b49f.JPEG"),
            ".jpg",
        )
        self.assertEqual(
            store_cls.stripTakeoutToken("Makefile-16b9d2d12c742e00_2"),
            ("Makefile", "16b9d2d12c742e00"),
        )

    def test_computeBytesDigests_and_paths(self) -> None:
        """Verify digest helpers, shardDir, blobPath, and sidecarPathForBlob."""
        store_cls = archive.CasArchiveStore
        data = b"cas-digest-sample"
        sha_b, md5_b, sz_b = store_cls.computeBytesDigests(data)
        self.assertEqual(sz_b, len(data))

        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            sample = root / "sample.bin"
            sample.write_bytes(data)
            self.assertEqual(
                store_cls.computeFileDigests(sample), (sha_b, md5_b, sz_b)
            )
            store = store_cls(archive_root=root / "cas", projects_root=root)
            self.assertEqual(store.shardDir(sha_b), root / "cas" / sha_b[:3])
            blob_p = store.blobPath(sha_b, ".bin")
            self.assertEqual(blob_p, root / "cas" / sha_b[:3] / f"{sha_b}.bin")
            self.assertEqual(
                store.sidecarPathForBlob(blob_p),
                blob_p.parent / f".{blob_p.name}.jsonl",
            )
            self.assertIsNone(store.findExistingBlob(sha_b))

    def test_storeBytes_and_provenance(self) -> None:
        """Verify storeBytes extension tie-breaking and provenance dedup."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            store = archive.CasArchiveStore(
                archive_root=root / "cas", projects_root=root
            )
            with self.assertRaises(ValueError):
                store.ensureLinkGateway()

            body = (
                b"# Shared Markdown Spec\n\n"
                b"Identical bytes across .md and .txt uploads.\n"
            )
            first = store.storeBytes(
                body,
                preferred_name="spec.md",
                provenance_meta={
                    "source_kind": "google_takeout",
                    "account": "operator@example.com",
                    "snapshot_id": "s1",
                    "rel_path": "a/spec.md",
                },
            )
            second = store.store_bytes(
                body,
                preferred_name="spec.txt",
                provenance_meta={
                    "source_kind": "google_takeout",
                    "account": "operator@example.com",
                    "snapshot_id": "s1",
                    "rel_path": "b/spec.txt",
                },
            )
            self.assertEqual(first["canonical_ext"], ".md")
            self.assertEqual(second["canonical_ext"], ".md")
            self.assertEqual(first["blob_path"], second["blob_path"])
            self.assertEqual(
                store.findExistingBlob(first["sha256"]), first["blob_path"]
            )
            entries = store.readProvenance(first["blob_path"])
            self.assertEqual(len(entries), 2)
            self.assertFalse(
                store.recordProvenance(first["blob_path"], entries[0])
            )

    def test_archiveAndLinkFile_dedup_and_links(self) -> None:
        """Verify archiveAndLinkFile, 0444 blobs, formatLexicalRel, & relocation."""
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            ext_drive = root / "external_ssd" / "metaclaw"
            projects_root = root / "workspace" / "src" / "projects"
            gateway = projects_root / "qs" / "data" / "archive"
            snap1_dir = (
                projects_root
                / "qs"
                / "data"
                / "account"
                / "operator@example.com"
                / "20261121-161212"
                / "Takeout"
                / "My Activity"
                / "Gemini Apps"
            )
            snap2_dir = (
                projects_root
                / "qs"
                / "data"
                / "account"
                / "operator@example.com"
                / "20261221-120000"
                / "Takeout"
                / "My Activity"
                / "Gemini Apps"
            )
            snap1_dir.mkdir(parents=True)
            snap2_dir.mkdir(parents=True)

            store = archive.CasArchiveStore(
                projects_root=projects_root,
                link_gateway=gateway,
                environ={"EXTERNAL_DRIVE_PATH": str(ext_drive)},
            )
            self.assertEqual(store.archive_root, ext_drive / "cas_archive")

            png_payload = b"\x89PNG\r\n\x1a\n" + (b"pixel-data-" * 500)
            f1 = snap1_dir / "1023_agcomp1-28da59d02442b49f.png"
            f1_dup = snap1_dir / "1023_agcomp1-5a35ad8fed11e1a9.png"
            f2 = snap2_dir / "1023_agcomp1-28da59d02442b49f.png"
            f1.write_bytes(png_payload)
            f1_dup.write_bytes(png_payload)
            f2.write_bytes(png_payload)

            expected_f1_rel = (
                "qs/data/account/operator@example.com/20261121-161212/"
                "Takeout/My Activity/Gemini Apps/"
                "1023_agcomp1-28da59d02442b49f.png"
            )
            self.assertEqual(store.formatLexicalRel(f1), expected_f1_rel)
            pref_lbl = "1023" + ":agcomp1.png"

            dry = store.archiveAndLinkFile(
                f1,
                preferred_name=pref_lbl,
                account="operator@example.com",
                snapshot_id="20261121-161212",
                dry_run=True,
            )
            self.assertEqual(dry["status"], "would_archive")
            self.assertFalse(f1.is_symlink())
            self.assertFalse(dry["blob_path"].exists())

            res1 = store.archiveAndLinkFile(
                f1,
                preferred_name=pref_lbl,
                account="operator@example.com",
                snapshot_id="20261121-161212",
            )
            self.assertEqual(res1["status"], "archived")
            self.assertTrue(res1["created_blob"])
            self.assertTrue(res1["provenance_appended"])
            self.assertTrue(gateway.is_symlink())
            self.assertTrue(f1.is_symlink())
            self.assertEqual(store.format_lexical_rel(f1), expected_f1_rel)

            raw_link = os.readlink(f1)
            self.assertFalse(os.path.isabs(raw_link))
            self.assertTrue("archive/" in raw_link)
            self.assertEqual(f1.read_bytes(), png_payload)

            blob_path = res1["blob_path"]
            self.assertEqual(stat.S_IMODE(blob_path.stat().st_mode), 0o444)
            self.assertEqual(
                store.computeSymlinkTarget(f1, blob_path), raw_link
            )

            res1_again = store.archiveAndLinkFile(
                f1,
                preferred_name=pref_lbl,
                account="operator@example.com",
                snapshot_id="20261121-161212",
            )
            self.assertEqual(res1_again["status"], "already_linked")
            self.assertFalse(res1_again["provenance_appended"])

            res_dup = store.archive_and_link_file(
                f1_dup,
                preferred_name=pref_lbl,
                account="operator@example.com",
                snapshot_id="20261121-161212",
            )
            self.assertEqual(res_dup["status"], "deduplicated")
            self.assertFalse(res_dup["created_blob"])
            self.assertTrue(res_dup["provenance_appended"])

            res2 = store.archiveAndLinkFile(
                f2,
                preferred_name=pref_lbl,
                account="operator@example.com",
                snapshot_id="20261221-120000",
            )
            self.assertEqual(res2["status"], "deduplicated")
            self.assertEqual(res2["blob_path"], blob_path)

            prov_entries = store.readProvenance(blob_path)
            self.assertEqual(len(prov_entries), 3)
            self.assertEqual(prov_entries[0].rel_path, expected_f1_rel)
            self.assertEqual(prov_entries[0].turn_token, "28da59d02442b49f")
            self.assertEqual(prov_entries[1].turn_token, "5a35ad8fed11e1a9")
            self.assertEqual(prov_entries[2].snapshot_id, "20261221-120000")

            relocated_cas = root / "new_mount" / "cas_archive"
            relocated_cas.parent.mkdir(parents=True)
            store.archive_root.rename(relocated_cas)
            moved_store = archive.CasArchiveStore(
                archive_root=relocated_cas,
                link_gateway=gateway,
                projects_root=projects_root,
            )
            moved_store.ensureLinkGateway()
            self.assertEqual(f1.read_bytes(), png_payload)
            self.assertEqual(f1_dup.read_bytes(), png_payload)
            self.assertEqual(f2.read_bytes(), png_payload)


if __name__ == "__main__":
    unittest.main()
