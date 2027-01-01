"""Unit tests for mxy.core.harness.LocalFarmDriver."""

import contextlib
import io
import json
from pathlib import Path
import sys
import tempfile
import types
import unittest
import urllib.error
import urllib.request
from typing import Any, Dict, Iterator, List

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
    """Verify async Agent SDK seam, auth relay, urllib fallback, and errors."""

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

        def fake_open(
            req: urllib.request.Request, timeout: float
        ) -> _FakeHttpResponse:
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
        """Enter async Agent(LocalOpenAIAgentConfig.lightweight()) with policies."""
        recorded: Dict[str, Any] = {}

        class _FakeResponse:
            async def text(self) -> str:
                return "sdk-async-answer"

        class _FakeAgent:
            def __init__(self, cfg: Any) -> None:
                recorded["agent_cfg"] = cfg
                self.conversation = types.SimpleNamespace(
                    total_usage={"input_tokens": 40, "output_tokens": 12}
                )

            async def __aenter__(self) -> "_FakeAgent":
                recorded["entered"] = True
                return self

            async def __aexit__(self, *_exc: Any) -> bool:
                recorded["exited"] = True
                return False

            async def chat(self, prompt: str) -> _FakeResponse:
                recorded["prompt"] = prompt
                return _FakeResponse()

        class _FakeConfig:
            def __init__(self, **kwargs: Any) -> None:
                recorded["kwargs"] = dict(kwargs)
                self.is_lightweight = False

            def lightweight(self) -> "_FakeConfig":
                self.is_lightweight = True
                return self

        fake_policy = types.SimpleNamespace(
            workspace_only=lambda ws: ("workspace_only", list(ws)),
            allow_all=lambda: "allow_all",
        )
        fake_mod = types.SimpleNamespace(
            Agent=_FakeAgent,
            LocalOpenAIAgentConfig=_FakeConfig,
            policy=fake_policy,
        )
        progress: List[str] = []
        with tempfile.TemporaryDirectory() as td:
            root = Path(td).resolve()
            (root / "canary").mkdir()
            drv = harness.LocalFarmDriver(
                endpoint="http://100.64.0.10:4000/v1",
                api_key="sk-sdk-key",
                sdk_loader=lambda: fake_mod,
                progress_fn=progress.append,
            )
            self.assertTrue(drv.isSdkAvailable())
            res = drv.run(
                {
                    "prompt": "Patch canary",
                    "model": "complex-model",
                    "cwd": str(root),
                    "add_dirs": ["canary"],
                    "stream": True,
                }
            )

        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "sdk-async-answer")
        self.assertEqual(res["meta"]["backend"], "google_antigravity_sdk")
        self.assertTrue(recorded["entered"] and recorded["exited"])
        self.assertTrue(recorded["agent_cfg"].is_lightweight)
        self.assertEqual(recorded["kwargs"]["api_key"], "sk-sdk-key")
        self.assertEqual(
            recorded["kwargs"]["workspaces"], [str(root), str(root / "canary")]
        )
        self.assertIn("allow_all", recorded["kwargs"]["policies"])
        self.assertEqual(res["parsed_json"]["usage"]["output_tokens"], 12)
        self.assertGreaterEqual(len(progress), 2)

    def test_run_plan(self) -> None:
        """Omit allow_all policy in plan mode and support async token iterators."""
        recorded: Dict[str, Any] = {}

        class _FakeStreamResp:
            def __aiter__(self) -> "_FakeStreamResp":
                self._items = iter(["plan-", "ok"])
                return self

            async def __anext__(self) -> str:
                try:
                    return next(self._items)
                except StopIteration as exc:
                    raise StopAsyncIteration from exc

        class _FakeAgent:
            def __init__(self, cfg: Any) -> None:
                self.cfg = cfg

            async def __aenter__(self) -> "_FakeAgent":
                return self

            async def __aexit__(self, *_exc: Any) -> bool:
                return False

            async def chat(self, _prompt: str) -> _FakeStreamResp:
                return _FakeStreamResp()

        class _FakeConfig:
            def __init__(self, **kwargs: Any) -> None:
                recorded["kwargs"] = dict(kwargs)

            def lightweight(self) -> "_FakeConfig":
                return self

        fake_mod = types.SimpleNamespace(
            Agent=_FakeAgent,
            LocalOpenAIAgentConfig=_FakeConfig,
            policy=types.SimpleNamespace(allow_all=lambda: "allow_all"),
        )
        drv = harness.LocalFarmDriver(
            endpoint="http://100.64.0.10:4000/v1",
            sdk_loader=lambda: fake_mod,
        )
        res = drv.run({"prompt": "Inspect only", "mode": "plan"})
        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "plan-ok")
        self.assertNotIn("policies", recorded["kwargs"])

    def test_run_relay(self) -> None:
        """Use loopback auth relay when LocalOpenAIAgentConfig lacks auth fields."""
        recorded: Dict[str, Any] = {}

        @contextlib.contextmanager
        def fake_relay(
            endpoint: str, api_key: str, timeout: float
        ) -> Iterator[str]:
            recorded["relay"] = (endpoint, api_key, timeout)
            yield "http://127.0.0.1:59123/v1"

        class _StrictPydanticConfig:
            model_fields = {"base_url": object(), "model": object()}

            def __init__(self, base_url: str, model: str) -> None:
                recorded["cfg"] = (base_url, model)

            def lightweight(self) -> "_StrictPydanticConfig":
                return self

        class _FakeAgent:
            def __init__(self, _cfg: Any) -> None:
                pass

            async def __aenter__(self) -> "_FakeAgent":
                return self

            async def __aexit__(self, *_exc: Any) -> bool:
                return False

            async def chat(self, _prompt: str) -> str:
                return "relayed-ok"

        fake_mod = types.SimpleNamespace(
            Agent=_FakeAgent, LocalOpenAIAgentConfig=_StrictPydanticConfig
        )
        drv = harness.LocalFarmDriver(
            endpoint="http://100.123.133.121:4000/v1",
            api_key="sk-proxy-master",
            sdk_loader=lambda: fake_mod,
            relay_factory=fake_relay,
        )
        res = drv.run({"prompt": "Test relay", "model": "complex-model"})
        self.assertTrue(res["ok"])
        self.assertEqual(res["output"], "relayed-ok")
        self.assertEqual(
            recorded["relay"][:2],
            ("http://100.123.133.121:4000/v1", "sk-proxy-master"),
        )
        self.assertEqual(
            recorded["cfg"], ("http://127.0.0.1:59123/v1", "complex-model")
        )

    def test_run_workspaces(self) -> None:
        """Auto-authorize parent .Makefile.inherit and core symlink targets."""
        with tempfile.TemporaryDirectory() as td:
            base = Path(td).resolve()
            real_core = base / "real_core"
            real_core.mkdir()
            sb = base / "sandbox"
            sb.mkdir()
            (sb / ".Makefile.inherit").write_text("# mk\n", encoding="utf-8")
            (sb / "core").symlink_to(real_core)
            clone = sb / "canary"
            clone.mkdir()

            ws = harness.LocalFarmDriver._resolveWorkspaces({"cwd": str(clone)})
            self.assertEqual(ws, [str(clone), str(sb), str(real_core)])

        summary = harness.LocalFarmDriver._summarizeRelayResponse(
            b'data: {"choices":[{"delta":{"tool_calls":[{"function":{"name":"view_file"}}]}}]}\n'
            b'data: {"usage":{"total_tokens":512}}\n',
            200,
            3.4,
        )
        self.assertTrue("call view_file" in summary and "tok=512" in summary)

    def test_run_errors(self) -> None:
        """Catch missing endpoint, HTTP 401, and custom SDK Exception classes."""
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

        class _AntigravityConnectionError(Exception):
            pass

        class _FailingAgent:
            def __init__(self, _cfg: Any) -> None:
                pass

            async def __aenter__(self) -> "_FailingAgent":
                raise _AntigravityConnectionError("upstream 403")

            async def __aexit__(self, *_exc: Any) -> bool:
                return False

        bad_sdk = types.SimpleNamespace(
            Agent=_FailingAgent,
            LocalOpenAIAgentConfig=lambda **_kw: types.SimpleNamespace(),
        )
        drv_sdk_err = harness.LocalFarmDriver(
            endpoint="http://127.0.0.1:4000/v1",
            sdk_loader=lambda: bad_sdk,
        )
        res_sdk = drv_sdk_err.run({"prompt": "hi"})
        self.assertFalse(res_sdk["ok"])
        self.assertTrue("upstream 403" in res_sdk["error"])


if __name__ == "__main__":
    unittest.main()
