"""Unit tests for mxy.core.web.BlobStoreAdapter."""

import io
import json
import os
import sys
import tempfile
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from unittest.mock import patch

_PROJ_ROOT = Path(__file__).resolve().parents[5]
if str(_PROJ_ROOT / "lib" / "python") not in sys.path:
    sys.path.insert(0, str(_PROJ_ROOT / "lib" / "python"))

from mxy.core import web  # noqa: E402


class TestBlobStoreAdapter(unittest.TestCase):
    """Verify local containment, GCS CRUD, Metadata auth, head, & streaming."""

    @staticmethod
    def _buildMockGcs(
        fake_bucket: Dict[str, bytes],
        test_case: unittest.TestCase,
    ) -> Any:
        """Construct a BlobStoreAdapter wired to an in-memory fake GCS bucket."""

        def mock_http(
            method: str,
            url: str,
            headers: Dict[str, str],
            body: Optional[bytes],
        ) -> Tuple[int, bytes]:
            test_case.assertEqual(
                headers.get("Authorization"), "Bearer tok-xyz"
            )
            if method == "POST" and "uploadType=media" in url:
                name = url.split("name=", 1)[1]
                fake_bucket[name] = body or b""
                return 200, b"{}"
            if method == "GET" and "alt=media" in url:
                name = url.split("/o/", 1)[1].split("?", 1)[0]
                if name not in fake_bucket:
                    return 404, b"Not Found"
                return 200, fake_bucket[name]
            if method == "GET" and "?prefix=" in url:
                items = [{"name": k.replace("%2F", "/")} for k in fake_bucket]
                return 200, json.dumps({"items": items}).encode("utf-8")
            if method == "GET" and "/o/" in url:
                name = url.split("/o/", 1)[1]
                if name not in fake_bucket:
                    return 404, b"Not Found"
                meta = {
                    "size": str(len(fake_bucket[name])),
                    "contentType": "application/pdf",
                    "updated": "2026-12-05T12:00:00Z",
                }
                return 200, json.dumps(meta).encode("utf-8")
            if method == "DELETE":
                name = url.split("/o/", 1)[1]
                if name not in fake_bucket:
                    return 404, b""
                del fake_bucket[name]
                return 204, b""
            return 500, b""

        return web.BlobStoreAdapter(
            "gs://hip-portal-bucket/bundles",
            token_provider=lambda: "tok-xyz",
            http_transport=mock_http,
        )

    def test_getBytes_local_and_traversal(self) -> None:
        """Expose via mxy.core.web, return None on miss, and block escapes."""
        self.assertTrue("BlobStoreAdapter" in web.__all__)
        with tempfile.TemporaryDirectory() as td:
            store = web.BlobStoreAdapter(Path(td).resolve())
            self.assertFalse(store.is_gcs)
            self.assertIsNone(store.getBytes("absent.bin"))
            self.assertIsNone(store.get_bytes("absent.bin"))
            with self.assertRaises(ValueError):
                store.getBytes("../outside.txt")

    def test_putJson_getJson_listKeys_deleteKey(self) -> None:
        """Persist UTF-8 JSON atomically, list keys, and delete keys locally."""
        with tempfile.TemporaryDirectory() as td:
            store = web.BlobStoreAdapter(Path(td).resolve())
            store.putJson("catalog/index.json", {"version": 12})
            self.assertEqual(
                store.getJson("catalog/index.json"), {"version": 12}
            )
            self.assertEqual(
                store.get_json("catalog/index.json"), {"version": 12}
            )
            self.assertEqual(store.listKeys("catalog"), ["catalog/index.json"])
            self.assertEqual(store.list_keys("catalog"), ["catalog/index.json"])
            self.assertTrue(store.deleteKey("catalog/index.json"))
            self.assertFalse(store.delete_key("catalog/index.json"))

    def test_headBlob_and_putBytes(self) -> None:
        """Inspect blob size and MIME metadata locally and on GCS."""
        with tempfile.TemporaryDirectory() as td:
            local = web.BlobStoreAdapter(Path(td).resolve())
            self.assertIsNone(local.headBlob("none.pdf"))
            local.putBytes("docs/spec.pdf", b"0123456789")
            head = local.headBlob("docs/spec.pdf")
            assert head is not None
            self.assertEqual(head["size"], 10)
            self.assertEqual(head["content_type"], "application/pdf")
            self.assertEqual(local.head_blob("docs/spec.pdf"), head)

        fake_bucket: Dict[str, bytes] = {}
        gcs = self._buildMockGcs(fake_bucket, self)
        self.assertIsNone(gcs.headBlob("docs/missing.pdf"))
        gcs.put_bytes("docs/deck.pdf", b"abcdef")
        g_head = gcs.headBlob("docs/deck.pdf")
        assert g_head is not None
        self.assertEqual(g_head["size"], 6)
        self.assertEqual(g_head["content_type"], "application/pdf")

    def test_parseByteRange(self) -> None:
        """Parse bounded, open-ended, and suffix HTTP Range headers."""
        bsa = web.BlobStoreAdapter
        self.assertIsNone(bsa.parseByteRange(None, 100))
        self.assertEqual(bsa.parseByteRange("bytes=0-9", 100), (0, 9))
        self.assertEqual(bsa.parseByteRange("bytes=90-", 100), (90, 99))
        self.assertEqual(bsa.parseByteRange("bytes=-15", 100), (85, 99))
        self.assertEqual(bsa.parse_byte_range("bytes=80-500", 100), (80, 99))
        with self.assertRaises(ValueError):
            bsa.parseByteRange("bytes=100-120", 100)
        with self.assertRaises(ValueError):
            bsa.parseByteRange("bytes=20-10", 100)

    def test_streamBytes_local_and_gcs(self) -> None:
        """Stream full and Range-sliced local and GCS blobs in chunks."""
        with tempfile.TemporaryDirectory() as td:
            store = web.BlobStoreAdapter(Path(td).resolve())
            payload = b"abcdefghij" * 300
            store.putBytes("models/site.bin", payload)
            self.assertIsNone(store.streamBytes("models/missing.bin"))

            full_chunks = list(
                store.streamBytes("models/site.bin", chunk_size=1024) or ()
            )
            self.assertEqual(len(full_chunks), 3)
            self.assertEqual(b"".join(full_chunks), payload)

            ranged = list(
                store.stream_bytes(
                    "models/site.bin", byte_range="bytes=2-6", chunk_size=1024
                )
                or ()
            )
            self.assertEqual(b"".join(ranged), b"cdefg")

        fake_bucket: Dict[str, bytes] = {}
        gcs = self._buildMockGcs(fake_bucket, self)
        self.assertIsNone(gcs.streamBytes("missing.bin"))
        gcs.putBytes("v12/scene.bin", b"0123456789abcdef")
        sliced = list(
            gcs.streamBytes("v12/scene.bin", byte_range=(4, 9)) or ()
        )
        self.assertEqual(b"".join(sliced), b"456789")

    def test_putJson_listKeys_deleteKey_gcs(self) -> None:
        """Round-trip GCS JSON payloads, key listings, and deletions."""
        fake_bucket: Dict[str, bytes] = {}
        gcs = self._buildMockGcs(fake_bucket, self)
        gcs.putJson("meta/manifest.json", {"ok": True})
        self.assertEqual(gcs.getJson("meta/manifest.json"), {"ok": True})
        self.assertEqual(gcs.listKeys("meta"), ["meta/manifest.json"])
        self.assertTrue(gcs.deleteKey("meta/manifest.json"))
        self.assertIsNone(gcs.getBytes("meta/manifest.json"))

    def test_getBytes_metadata_and_env_auth(self) -> None:
        """Honor WMC_GCS_TOKEN env override and Metadata Server fallback."""
        seen_urls: List[str] = []

        def fake_meta(
            req: urllib.request.Request, _timeout: float
        ) -> io.BytesIO:
            seen_urls.append(req.full_url)
            if "metadata.google.internal" in req.full_url:
                raise urllib.error.URLError("DNS unavailable")
            doc = json.dumps(
                {"access_token": "meta-abc", "expires_in": 3600}
            ).encode("utf-8")
            return io.BytesIO(doc)

        gcs = web.BlobStoreAdapter(
            "gs://hip-portal-bucket/prod",
            http_transport=lambda _m, _u, hdrs, _b: (
                200,
                hdrs["Authorization"].encode("utf-8"),
            ),
            metadata_opener=fake_meta,
            sleep_fn=lambda _s: None,
        )
        with patch.dict(
            os.environ, {"WMC_GCS_TOKEN": "env-tok-99"}, clear=False
        ):
            self.assertEqual(gcs.getBytes("x.txt"), b"Bearer env-tok-99")

        with patch.dict(
            os.environ,
            {"WMC_GCS_TOKEN": "", "METAMEDIA_GCS_TOKEN": ""},
            clear=False,
        ):
            self.assertEqual(gcs.getBytes("a.txt"), b"Bearer meta-abc")
            self.assertEqual(gcs.getBytes("b.txt"), b"Bearer meta-abc")
            self.assertEqual(len(seen_urls), 2)


if __name__ == "__main__":
    unittest.main()
