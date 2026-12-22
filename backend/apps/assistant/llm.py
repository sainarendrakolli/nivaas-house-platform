"""One small client for several chat-model APIs, picked with LLM_PROVIDER in backend/.env.

gemini     Google AI Studio key (free tier)           LLM_MODEL default gemini-2.5-flash
anthropic  Claude API key                              LLM_MODEL default claude-haiku-5-5
openai     OpenAI key                                  LLM_MODEL default gpt-4o-mini
groq       Groq key (free tier, OpenAI-compatible)     LLM_MODEL default llama-3.3-70b-versatile
openai_compatible  any /chat/completions server (Ollama, OpenRouter, LM Studio) via LLM_BASE_URL
none       no model: the assistant answers with the best matching passages
"""

import requests
from django.conf import settings

DEFAULTS = {
    "gemini": "gemini-2.5-flash",
    "anthropic": "claude-haiku-5-5",
    "openai": "gpt-4o-mini",
    "groq": "llama-3.3-70b-versatile",
    "openai_compatible": "llama3.1",
}
BASES = {"openai": "https://api.openai.com/v1", "groq": "https://api.groq.com/openai/v1"}


class LLMError(Exception):
    pass


def configured():
    p = settings.LLM_PROVIDER
    return p in DEFAULTS and (settings.LLM_API_KEY or p == "openai_compatible")


def model_name():
    return settings.LLM_MODEL or DEFAULTS.get(settings.LLM_PROVIDER, "")


def chat(system, messages, *, max_tokens=700, temperature=0.2):
    """messages: [{"role": "user"|"assistant", "content": str}] → reply text."""
    p, key, model = settings.LLM_PROVIDER, settings.LLM_API_KEY, model_name()
    try:
        if p == "gemini":
            r = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                headers={"x-goog-api-key": key},
                json={
                    "systemInstruction": {"parts": [{"text": system}]},
                    "contents": [{"role": "model" if m["role"] == "assistant" else "user", "parts": [{"text": m["content"]}]} for m in messages],
                    "generationConfig": {"temperature": temperature, "maxOutputTokens": max_tokens},
                },
                timeout=settings.LLM_TIMEOUT,
            )
            r.raise_for_status()
            parts = r.json()["candidates"][0]["content"]["parts"]
            return "".join(x.get("text", "") for x in parts).strip()
        if p == "anthropic":
            r = requests.post(
                "https://api.anthropic.com/v1/messages",
                headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
                json={"model": model, "max_tokens": max_tokens, "temperature": temperature, "system": system, "messages": messages},
                timeout=settings.LLM_TIMEOUT,
            )
            r.raise_for_status()
            return "".join(b.get("text", "") for b in r.json()["content"] if b.get("type") == "text").strip()
        base = settings.LLM_BASE_URL or BASES.get(p)
        if not base:
            raise LLMError(f"Unknown LLM_PROVIDER {p!r}")
        r = requests.post(
            f"{base.rstrip('/')}/chat/completions",
            headers={"Authorization": f"Bearer {key}"} if key else {},
            json={"model": model, "max_tokens": max_tokens, "temperature": temperature, "messages": [{"role": "system", "content": system}, *messages]},
            timeout=settings.LLM_TIMEOUT,
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"].strip()
    except requests.HTTPError as e:
        body = e.response.text[:300] if e.response is not None else ""
        raise LLMError(f"{p} returned {getattr(e.response, 'status_code', '?')}: {body}") from e
    except (requests.RequestException, KeyError, IndexError, ValueError) as e:
        raise LLMError(f"{p} call failed: {e}") from e
