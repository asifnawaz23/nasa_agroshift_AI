"""LLM client wrapper for the AI explanation and chat endpoints. Owner: Aman.

One function (plan section 10 / 15.3):

    ask_llm(system, messages, json_schema, timeout=15) -> dict | None

- Server-side only. The key comes from the LLM_API_KEY environment variable and never reaches
  the browser. LLM_MODEL picks the model (default gemini-flash-lite-latest).
- The answer is forced into `json_schema` with structured outputs, so callers get a dict
  (summary, points, actions, needs_expert, confidence) instead of free text to parse.
- Returns None on ANY problem: no key configured, timeout, network or API error, refusal,
  truncated or invalid output. The caller then shows the template text from engine/explain.py,
  so the demo never depends on the LLM.
- Answers are cached in LocationCache(kind="ai") by a hash of the full request, so asking the
  same question about the same analysis twice costs nothing. The cache is skipped silently
  when Django or the table is not available (plain pytest, notebooks).
- Refusals: the request opts into server-side fallbacks ("default" routing), so a request a
  safety classifier declines is retried on Anthropic's recommended fallback model in the same
  call. If the whole chain still refuses, the result is None (template fallback).
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import time

logger = logging.getLogger(__name__)

DEFAULT_MODEL = "gemini-flash-lite-latest"
DEFAULT_TIMEOUT_S = 15
# Explanations are short; this leaves room for adaptive thinking plus the JSON answer.
MAX_TOKENS = 4000
# Short grounded explanations do not need deep reasoning; low effort keeps answers fast
# enough for the 15 s budget.
EFFORT = "low"
FALLBACK_BETA = "server-side-fallback-2026-07-01"
CACHE_KIND = "ai"


def _setting(name, default=""):
    """Django setting if configured, else the environment variable."""
    try:
        from django.conf import settings

        if settings.configured and hasattr(settings, name):
            return getattr(settings, name) or default
    except ImportError:
        pass
    return os.environ.get(name, default)


def cache_key(system, messages, json_schema, model) -> str:
    raw = json.dumps([system, messages, json_schema, model], sort_keys=True, ensure_ascii=False)
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()


def _cache_get(key):
    try:
        from locations.models import LocationCache

        row = LocationCache.objects.filter(kind=CACHE_KIND, grid_key=key).first()
        return row.payload if row else None
    except Exception:  # Django not set up, table missing, DB down: no cache
        return None


def _cache_set(key, payload, model):
    try:
        from locations.models import LocationCache

        LocationCache.objects.update_or_create(
            kind=CACHE_KIND, grid_key=key, defaults={"payload": payload, "source_url": model}
        )
    except Exception:
        pass


def _client(api_key, timeout):
    import anthropic

    # max_retries=0: one attempt only, so the farmer is not kept waiting past the timeout;
    # a failed call falls back to the template text instead.
    return anthropic.Anthropic(api_key=api_key, timeout=timeout, max_retries=0)


def provider() -> str:
    """Which LLM to call: "anthropic" or "gemini".

    LLM_PROVIDER wins when set. Otherwise a GEMINI_API_KEY with no LLM_API_KEY means Gemini
    (free tier from Google AI Studio), so adding one env var on Render is enough.
    """
    chosen = (_setting("LLM_PROVIDER") or "").strip().lower()
    if chosen in ("anthropic", "gemini"):
        return chosen
    if _setting("GEMINI_API_KEY") and not _setting("LLM_API_KEY"):
        return "gemini"
    return "anthropic"


def ask_llm(system: str, messages: list, json_schema: dict, timeout: float = DEFAULT_TIMEOUT_S,
            *, client=None, use_cache: bool = True, session=None) -> dict | None:
    """Ask the LLM for a JSON answer that matches `json_schema`. None means: use the template.

    messages: [{"role": "user" | "assistant", "content": "..."}], oldest first (the frontend
    keeps the chat history and sends it every time).
    """
    if client is None and provider() == "gemini":
        return ask_gemini(system, messages, json_schema, timeout,
                          session=session, use_cache=use_cache)

    api_key = _setting("LLM_API_KEY")
    if client is None and not api_key:
        return None

    model = _setting("LLM_MODEL", DEFAULT_MODEL)
    key = cache_key(system, messages, json_schema, model)
    if use_cache:
        cached = _cache_get(key)
        if cached is not None:
            return cached

    import anthropic

    started = time.monotonic()
    try:
        client = client or _client(api_key, timeout)
        response = client.beta.messages.create(
            model=model,
            max_tokens=MAX_TOKENS,
            system=system,
            messages=messages,
            thinking={"type": "adaptive"},
            output_config={
                "effort": EFFORT,
                "format": {"type": "json_schema", "schema": json_schema},
            },
            betas=[FALLBACK_BETA],
            fallbacks="default",
        )
    except anthropic.APITimeoutError:
        logger.warning("LLM timed out after %.1fs", time.monotonic() - started)
        return None
    except anthropic.RateLimitError:
        logger.warning("LLM rate limited")
        return None
    except anthropic.APIStatusError as exc:
        logger.warning("LLM API error %s: %s", exc.status_code, exc.message)
        return None
    except anthropic.APIConnectionError:
        logger.warning("LLM connection error")
        return None
    except anthropic.AnthropicError as exc:
        logger.warning("LLM client error: %s", exc)
        return None

    elapsed = time.monotonic() - started
    if response.stop_reason == "refusal":
        category = getattr(response.stop_details, "category", None) if response.stop_details else None
        logger.warning("LLM refused (category=%s) after %.1fs", category, elapsed)
        return None
    if response.stop_reason == "max_tokens":
        logger.warning("LLM answer cut off at max_tokens after %.1fs", elapsed)
        return None

    text = next((block.text for block in response.content if block.type == "text"), None)
    try:
        answer = json.loads(text) if text else None
    except json.JSONDecodeError:
        answer = None
    if not isinstance(answer, dict):
        logger.warning("LLM returned no usable JSON")
        return None

    logger.info("LLM answered in %.1fs (model=%s)", elapsed, response.model)
    if use_cache:
        _cache_set(key, answer, response.model)
    return answer


# --- Google Gemini (free tier) ---------------------------------------------------------------
# Plain REST with `requests`, so no extra package. The key goes in a header, never in the URL.
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
# Tried in order. Lite models answer in a few seconds on the free tier; the live check
# (/api/health/?ai=1) showed "gemini-flash-latest" hanging for 30 s+. A model that is missing
# (404) or too slow is skipped. Override with GEMINI_MODEL (one name, or several comma-separated).
GEMINI_DEFAULT_MODELS = ("gemini-flash-lite-latest", "gemini-3.5-flash-lite", "gemini-2.5-flash",
                         "gemini-flash-latest")
# Longest wait for one model before trying the next one.
GEMINI_PER_MODEL_S = 15
# Seconds for one Gemini answer (GEMINI_TIMEOUT overrides). Gunicorn allows 120 s per request.
GEMINI_TIMEOUT_S = 40


def _error_text(resp):
    """Short error message from Google (never contains our key)."""
    try:
        return str(resp.json().get("error", {}).get("message", ""))[:200]
    except Exception:
        return ""


def _gemini_contents(messages):
    return [{"role": "model" if m.get("role") == "assistant" else "user",
             "parts": [{"text": str(m.get("content", ""))}]} for m in messages]


def _valid_answer(answer, json_schema):
    if not isinstance(answer, dict):
        return False
    return all(key in answer for key in (json_schema or {}).get("required", []))


def _gemini_models():
    custom = [m.strip() for m in str(_setting("GEMINI_MODEL") or "").split(",") if m.strip()]
    return custom or list(GEMINI_DEFAULT_MODELS)


def ask_gemini(system: str, messages: list, json_schema: dict, timeout: float = DEFAULT_TIMEOUT_S,
               *, session=None, use_cache: bool = True) -> dict | None:
    """Same contract as ask_llm, using the Gemini API. None on any problem (template fallback)."""
    api_key = _setting("GEMINI_API_KEY") or _setting("LLM_API_KEY")
    if not api_key:
        return None
    models = _gemini_models()

    key = cache_key(system, messages, json_schema, "gemini:" + models[0])
    if use_cache:
        cached = _cache_get(key)
        if cached is not None:
            return cached

    import requests

    http = session or requests
    # Free-tier Flash models answer in Urdu/Sindhi/Punjabi more slowly than the 15 s default.
    try:
        timeout = max(timeout, float(_setting("GEMINI_TIMEOUT", GEMINI_TIMEOUT_S)))
    except (TypeError, ValueError):
        timeout = max(timeout, GEMINI_TIMEOUT_S)
    started = time.monotonic()
    for model in models:
        model_started = time.monotonic()
        # Newest settings first. Flash models "think" before answering by default, which is
        # slow; turn it off (older models: thinkingBudget 0, newer ones: thinkingLevel). A 400
        # means the model does not know that field, so drop it and try the next variant.
        variants = [
            {"responseJsonSchema": json_schema, "thinkingConfig": {"thinkingBudget": 0}},
            {"responseJsonSchema": json_schema, "thinkingConfig": {"thinkingLevel": "minimal"}},
            {"responseJsonSchema": json_schema},
            {},  # JSON only; the answer is still validated below
        ]
        for index, extra in enumerate(variants):
            body = {
                "systemInstruction": {"parts": [{"text": system}]},
                "contents": _gemini_contents(messages),
                "generationConfig": {
                    "responseMimeType": "application/json",
                    "temperature": 0.3,
                    "maxOutputTokens": MAX_TOKENS,
                    **extra,
                },
            }
            remaining = timeout - (time.monotonic() - started)
            if remaining <= 1:
                logger.warning("Gemini out of time budget")
                return None
            wait = min(remaining, GEMINI_PER_MODEL_S - (time.monotonic() - model_started))
            if wait <= 1:
                break  # this model already used its share: try the next one
            try:
                resp = http.post(GEMINI_URL.format(model=model), json=body, timeout=wait,
                                 headers={"x-goog-api-key": api_key,
                                          "Content-Type": "application/json"})
            except Exception as exc:  # timeout, connection error: try the next model
                logger.warning("Gemini %s request failed: %s", model, type(exc).__name__)
                break
            if resp.status_code == 404:
                logger.warning("Gemini model %s not found", model)
                break  # try the next model name
            if resp.status_code == 400 and index < len(variants) - 1:
                logger.info("Gemini 400 for %s variant %d, trying the next one: %s",
                            model, index, _error_text(resp))
                continue
            if resp.status_code in (429, 500, 502, 503, 504):
                # Busy or rate-limited model ("high demand" is common on the free tier):
                # another model usually answers straight away.
                logger.warning("Gemini %s busy (%s): %s", model, resp.status_code, _error_text(resp))
                break
            if resp.status_code != 200:
                logger.warning("Gemini API error %s: %s", resp.status_code, _error_text(resp))
                return None
            try:
                data = resp.json()
                candidate = (data.get("candidates") or [{}])[0]
                if candidate.get("finishReason") not in (None, "STOP"):
                    logger.warning("Gemini stopped: %s", candidate.get("finishReason"))
                    return None
                text = "".join(p.get("text", "") for p in candidate.get("content", {}).get("parts", []))
                answer = json.loads(text) if text else None
            except (ValueError, AttributeError, IndexError, TypeError):
                answer = None
            if not _valid_answer(answer, json_schema):
                logger.warning("Gemini returned no usable JSON")
                return None
            logger.warning("Gemini answered in %.1fs (model=%s)", time.monotonic() - started, model)
            if use_cache:
                _cache_set(key, answer, "gemini:" + model)
            return answer
    return None


def ai_diagnostics() -> dict:
    """Small, safe status check for /api/health/?ai=1. Never returns the key.

    For Gemini: lists the Flash models this key can use and times one tiny answer, so a slow
    or broken setup shows up without reading server logs.
    """
    info = {"provider": provider(), "key_configured": False}
    if info["provider"] != "gemini":
        info["key_configured"] = bool(_setting("LLM_API_KEY"))
        return info
    api_key = _setting("GEMINI_API_KEY") or _setting("LLM_API_KEY")
    info["key_configured"] = bool(api_key)
    if not api_key:
        return info
    import requests

    headers = {"x-goog-api-key": api_key}
    started = time.monotonic()
    try:
        resp = requests.get("https://generativelanguage.googleapis.com/v1beta/models",
                            headers=headers, params={"pageSize": 200}, timeout=10)
        info["models_status"] = resp.status_code
        info["models_ms"] = round((time.monotonic() - started) * 1000)
        if resp.status_code == 200:
            names = [m.get("name", "").removeprefix("models/") for m in resp.json().get("models", [])]
            info["flash_models"] = sorted(n for n in names if "flash" in n)[:30]
        else:
            info["models_error"] = _error_text(resp)
    except Exception as exc:
        info["models_error"] = type(exc).__name__
    info["tests"] = []
    for model in _gemini_models():
        started = time.monotonic()
        result = {"model": model}
        try:
            resp = requests.post(GEMINI_URL.format(model=model), headers=headers, timeout=10, json={
                "contents": [{"role": "user", "parts": [{"text": "Reply with the word ok."}]}],
                "generationConfig": {"maxOutputTokens": 20},
            })
            result["status"] = resp.status_code
            if resp.status_code != 200:
                result["error"] = _error_text(resp)
        except Exception as exc:
            result["error"] = type(exc).__name__
        result["ms"] = round((time.monotonic() - started) * 1000)
        info["tests"].append(result)
        if result.get("status") == 200:
            break  # the first working model is the one the app will use
    return info


# The answer shape asked from the LLM (plan section 10). Shayan's ai/prompts.py can pass this
# as json_schema for /api/explain/ and /api/chat/.
ANSWER_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string"},
        "points": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    # "general" = general farming knowledge (chat), not from this farm's data
                    "type": {"type": "string",
                             "enum": ["observed", "estimated_cause", "prediction", "general"]},
                    "text": {"type": "string"},
                    "source": {"type": "string"},
                },
                "required": ["type", "text", "source"],
                "additionalProperties": False,
            },
        },
        "actions": {"type": "array", "items": {"type": "string"}},
        "needs_expert": {"type": "array", "items": {"type": "string"}},
        "confidence": {"type": "string", "enum": ["low", "medium", "high"]},
    },
    "required": ["summary", "points", "actions", "needs_expert", "confidence"],
    "additionalProperties": False,
}
