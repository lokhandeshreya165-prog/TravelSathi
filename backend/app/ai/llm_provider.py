import json
import re
from abc import ABC, abstractmethod
from typing import Any, Dict, Optional

import httpx

from app.core.config import get_settings
from app.core.logging import logger

settings = get_settings()


def _extract_json_block(text: str) -> Dict[str, Any]:
    text = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.DOTALL)
    if fence:
        text = fence.group(1)
    else:
        # Attempt to locate outermost JSON object if extra prose was emitted
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            text = text[start : end + 1]
    return json.loads(text)


class LLMProvider(ABC):
    name: str = "base"

    @abstractmethod
    async def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        raise NotImplementedError

    @abstractmethod
    async def generate_json(self, system_prompt: str, user_prompt: str) -> Dict[str, Any]:
        raise NotImplementedError


class GeminiProvider(LLMProvider):
    name = "gemini"

    def __init__(self, api_key: str, model: str) -> None:
        from google import genai
        from google.genai import types

        self.client = genai.Client(api_key=api_key)
        self.model = model
        self._types = types

    async def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        resp = self.client.models.generate_content(
            model=self.model,
            contents=user_prompt,
            config=self._types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=0.4,
                max_output_tokens=4096,
            ),
        )
        return resp.text or ""

    async def generate_json(self, system_prompt: str, user_prompt: str) -> Dict[str, Any]:
        last_err: Optional[Exception] = None
        for attempt in range(2):
            try:
                prompt = user_prompt if attempt == 0 else (
                    f"{user_prompt}\n\nIMPORTANT: Your previous response was malformed. "
                    "Return strictly valid, complete JSON with no trailing prose."
                )
                resp = self.client.models.generate_content(
                    model=self.model,
                    contents=prompt,
                    config=self._types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=0.3,
                        max_output_tokens=8192,
                        response_mime_type="application/json",
                    ),
                )
                return _extract_json_block(resp.text or "{}")
            except Exception as exc:
                last_err = exc
                logger.warning(f"Gemini JSON generation attempt {attempt + 1} failed: {exc}")
        raise last_err or RuntimeError("Gemini JSON generation failed")


class OpenAICompatibleProvider(LLMProvider):
    name = "openai-compatible"

    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model

    async def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        async with httpx.AsyncClient(timeout=35.0) as client:
            resp = await client.post(
                f"{self.base_url}/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json={
                    "model": self.model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0.4,
                    "max_tokens": 4096,
                },
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"]

    async def generate_json(self, system_prompt: str, user_prompt: str) -> Dict[str, Any]:
        last_err: Optional[Exception] = None
        async with httpx.AsyncClient(timeout=45.0) as client:
            for attempt in range(2):
                try:
                    resp = await client.post(
                        f"{self.base_url}/chat/completions",
                        headers={"Authorization": f"Bearer {self.api_key}"},
                        json={
                            "model": self.model,
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                            "temperature": 0.3,
                            "max_tokens": 8192,
                            "response_format": {"type": "json_object"},
                        },
                    )
                    resp.raise_for_status()
                    return _extract_json_block(resp.json()["choices"][0]["message"]["content"])
                except Exception as exc:
                    last_err = exc
                    logger.warning(f"OpenAI-compatible JSON generation attempt {attempt + 1} failed: {exc}")
        raise last_err or RuntimeError("OpenAI JSON generation failed")


def get_llm_provider() -> Optional[LLMProvider]:
    provider = settings.LLM_PROVIDER.strip().lower()
    try:
        if provider == "gemini" and settings.GEMINI_API_KEY:
            return GeminiProvider(settings.GEMINI_API_KEY, settings.GEMINI_MODEL)
        if provider == "openai" and settings.OPENAI_API_KEY:
            return OpenAICompatibleProvider(
                settings.OPENAI_API_KEY, settings.OPENAI_BASE_URL, settings.OPENAI_MODEL
            )
        if settings.GEMINI_API_KEY:
            return GeminiProvider(settings.GEMINI_API_KEY, settings.GEMINI_MODEL)
        if settings.OPENAI_API_KEY:
            return OpenAICompatibleProvider(
                settings.OPENAI_API_KEY, settings.OPENAI_BASE_URL, settings.OPENAI_MODEL
            )
    except Exception as exc:
        logger.warning(f"LLM provider initialization failed, falling back to local guide engine: {exc}")
    return None
