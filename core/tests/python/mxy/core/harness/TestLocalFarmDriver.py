"""Unit tests for mxy.core.harness.LocalFarmDriver."""

import io
import json
from pathlib import Path
import sys
import types
import unittest
import urllib.error
import urllib.request
from typing import Any, Dict, List

_CORE_LIB = Path(__file__).resolve().parents[5] / "lib" / "python"
if _CORE_LIB.is_dir() and str(_CORE_LIB) not in sys.path:
    sys.path.insert(0, str(_CORE_LIB))

from mxy.core import harness  # LocalFarmDriver  # noqa: E402


class _FakeHttpResponse:
    """Minimal context-manager HTTP response double for urllib tests."""

    def __init__(self, body_bytes: bytes) -> None:
        self._body = body_bytes

    def read(self) -> bytes:
        return self._body

    def __enter__(self) -> "_FakeHttpResponse":
        return self

    def __exit__(self, *_exc: Any) -> bool:
        return False


class TestLocalFarmDriver(unittest.TestCase):
    """Verify SDK seam, urllib fallback, Bearer auth, and error handling."""

    def test_describe_offline(self) -> None:
        """Report endpoint and boolean key state without leaking raw secrets."""
        drv = harness.LocalFarmDriver(
            endpoint="http://100.64.0.10:4000/v1/",
            api_key="sk-secret-value",
            sdk_loader=lambda: None,
        )
        desc = drv.describe()
        self.assertEqual(desc["endpoint"], "http://100.64.0.10:4000/v1")
        self.assertTrue(desc["has_api_key"])
        self.assertFalse(desc["sdk_available"])
        self.assertFalse("sk-secret-value" in json.dumps(desc))
        self.assertEqual(
            drv.buildChatUrl(), "http://100.64.0.10:4000/v1/chat/completions"
        )

    def test_buildChatPayload(self) -> None:
        """Include model, user message, and optional json_schema response_format."""
        drv = harness.LocalFarmDriver(
            endpoint="http://127.0.0.1:4000/v1", default_model="complex-model"
        )
        pay = drv.buildChatPayload(
            {"prompt": "Check status", "json_schema": {"type": "object"}}
        )
        self.assertEqual(pay["model"], "complex-model")
        self.assertEqual(pay["messages"][0]["content"], "Check status")
        self.assertEqual(pay["response_format"]["type"], "json_schema")

    def test_run_http(self) -> None:
        """Fallback to stdlib urllib POST with Bearer header when SDK is absent."""
        seen: List[Dict[str, Any]] = []

        def fake_open(req: urllib.request.Request, timeout: float) -> _FakeHttpResponse:
            seen.append(
                {
                    "url": req.full_url,
                    "auth": req.get_header("Authorization"),
                    "body": json.loads((req.data or b"{}").decode("utf-8")),
                    "timeout": timeout,
                }
            )
            payload = {
                "choices": [{"message": {"role": "assistant", "content": "farm-ok"}}]
            }
            return _FakeHttpResponse(json.dumps(payload).encode("utf-8"))

        ticks = iter([5.0, 5.04])
        drv = harness.LocalFarmDriver(
            endpoint="http://100.64.0.10:4000/v1",
            api_key="sk-live-key",
            sdk_loader=lambda: None,
            http_opener=fake_open,
            clock_fn=lambda: next(ticks, 5.1),
        )
        res = drv.run({"prompt": "Ping farm", "model": "medium-model"})
        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "farm-ok")
        self.assertEqual(res["meta"]["backend"], "urllib_openai_http")
        self.assertGreaterEqual(res["duration_ms"], 1)
        self.assertEqual(seen[0]["auth"], "Bearer sk-live-key")
        self.assertEqual(seen[0]["body"]["model"], "medium-model")

    def test_run_sdk(self) -> None:
        """Use google.antigravity LocalOpenAIAgentConfig.lightweight when present."""
        recorded: Dict[str, Any] = {}

        class _FakeAgent:
            def run(self, prompt: str) -> str:
                recorded["prompt"] = prompt
                return "sdk-answer"

        class _FakeConfig:
            def __init__(self, base_url: str, api_key: str, model: str) -> None:
                recorded["init"] = (base_url, api_key, model)

            def lightweight(self) -> _FakeAgent:
                return _FakeAgent()

        fake_mod = types.SimpleNamespace(LocalOpenAIAgentConfig=_FakeConfig)
        drv = harness.LocalFarmDriver(
            endpoint="http://100.64.0.10:4000/v1",
            api_key="sk-sdk-key",
            sdk_loader=lambda: fake_mod,
        )
        self.assertTrue(drv.isSdkAvailable())
        res = drv.run({"prompt": "Use sdk", "model": "judge-model"})
        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "sdk-answer")
        self.assertEqual(res["meta"]["backend"], "google_antigravity_sdk")
        self.assertEqual(
            recorded["init"],
            ("http://100.64.0.10:4000/v1", "sk-sdk-key", "judge-model"),
        )

    def test_run_errors(self) -> None:
        """Report missing endpoint and HTTP errors cleanly without raising."""
        drv_empty = harness.LocalFarmDriver(endpoint="", sdk_loader=lambda: None)
        res_empty = drv_empty.run({"prompt": "hi"})
        self.assertFalse(res_empty["ok"])
        self.assertTrue("not configured" in res_empty["error"])

        def fail_http(req: urllib.request.Request, _timeout: float) -> Any:
            raise urllib.error.HTTPError(
                req.full_url, 401, "Unauthorized", {}, io.BytesIO(b"bad key")
            )

        drv_401 = harness.LocalFarmDriver(
            endpoint="http://127.0.0.1:4000/v1",
            sdk_loader=lambda: None,
            http_opener=fail_http,
        )
        res_401 = drv_401.run({"prompt": "hi"})
        self.assertFalse(res_401["ok"])
        self.assertEqual(res_401["exit_code"], 401)
        self.assertTrue("bad key" in res_401["error"])


if __name__ == "__main__":
    unittest.main()
