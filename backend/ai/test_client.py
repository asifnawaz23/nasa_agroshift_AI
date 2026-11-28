"""ai.client tests with a fake Gemini session (no network, no key, no cost)."""
import json

import pytest

from ai import client as ai_client
from ai.client import ANSWER_SCHEMA, ask_llm

ANSWER = {"summary": "July is dry.", "points": [], "actions": [], "needs_expert": [],
          "confidence": "medium"}
MESSAGES = [{"role": "user", "content": "Why is July risky?"}]


# --- Gemini (free tier) -----------------------------------------------------------------------

class FakeResp:
    def __init__(self, status=200, payload=None):
        self.status_code, self._payload = status, payload

    def json(self):
        return self._payload


def gemini_ok(answer=ANSWER, finish="STOP"):
    return FakeResp(200, {"candidates": [{"finishReason": finish,
                                          "content": {"parts": [{"text": json.dumps(answer)}]}}]})


class FakeSession:
    def __init__(self, *responses):
        self.responses, self.calls = list(responses), []

    def post(self, url, json=None, timeout=None, headers=None):
        import copy
        self.calls.append({"url": url, "json": copy.deepcopy(json), "headers": headers})
        return self.responses.pop(0)


@pytest.fixture
def gemini_env(monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")


def test_gemini_key_alone_selects_gemini(gemini_env):
    assert ai_client.provider() == "gemini"


def test_gemini_returns_json_and_keeps_key_out_of_url(gemini_env):
    session = FakeSession(gemini_ok())
    assert ask_llm("system", MESSAGES, ANSWER_SCHEMA, session=session, use_cache=False) == ANSWER
    call = session.calls[0]
    assert "test-key" not in call["url"]
    assert call["headers"]["x-goog-api-key"] == "test-key"
    assert call["json"]["systemInstruction"]["parts"][0]["text"] == "system"
    assert call["json"]["contents"][0] == {"role": "user", "parts": [{"text": "Why is July risky?"}]}
    assert call["json"]["generationConfig"]["responseJsonSchema"] == ANSWER_SCHEMA


def test_gemini_turns_thinking_off_and_falls_back_on_400_and_404(gemini_env):
    session = FakeSession(FakeResp(404), FakeResp(400), FakeResp(400), FakeResp(400), gemini_ok())
    assert ask_llm("system", MESSAGES, ANSWER_SCHEMA, session=session, use_cache=False) == ANSWER
    configs = [c["json"]["generationConfig"] for c in session.calls]
    assert "gemini-flash-lite-latest" in session.calls[0]["url"]
    assert all("gemini-3.5-flash-lite" in c["url"] for c in session.calls[1:])
    assert configs[1]["thinkingConfig"] == {"thinkingBudget": 0}
    assert configs[2]["thinkingConfig"] == {"thinkingLevel": "minimal"}
    assert "thinkingConfig" not in configs[3] and "responseJsonSchema" in configs[3]
    assert "thinkingConfig" not in configs[4] and "responseJsonSchema" not in configs[4]


def test_gemini_busy_model_falls_through_to_the_next(gemini_env):
    session = FakeSession(FakeResp(503), gemini_ok())
    assert ask_llm("system", MESSAGES, ANSWER_SCHEMA, session=session, use_cache=False) == ANSWER
    assert "gemini-flash-lite-latest" in session.calls[0]["url"]
    assert "gemini-3.5-flash-lite" in session.calls[1]["url"]


@pytest.mark.parametrize("bad", [
    FakeResp(401), FakeResp(403), gemini_ok(finish="SAFETY"), gemini_ok(answer={"summary": "x"}),
])
def test_gemini_problems_return_none(gemini_env, bad):
    assert ask_llm("system", MESSAGES, ANSWER_SCHEMA, session=FakeSession(bad), use_cache=False) is None


def test_gemini_network_error_returns_none(gemini_env):
    class Broken:
        def post(self, *args, **kwargs):
            raise TimeoutError()
    assert ask_llm("system", MESSAGES, ANSWER_SCHEMA, session=Broken(), use_cache=False) is None


def test_gemini_slow_model_is_skipped(gemini_env):
    class SlowThenOk(FakeSession):
        def post(self, url, json=None, timeout=None, headers=None):
            self.calls.append({"url": url})
            if len(self.calls) == 1:
                raise TimeoutError()
            return gemini_ok()
    session = SlowThenOk()
    assert ask_llm("system", MESSAGES, ANSWER_SCHEMA, session=session, use_cache=False) == ANSWER
    assert "gemini-flash-lite-latest" in session.calls[0]["url"]
    assert "gemini-3.5-flash-lite" in session.calls[1]["url"]
