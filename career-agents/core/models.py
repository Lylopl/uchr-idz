"""«Мозг» агентов. Четыре варианта, как в материалах преподавателя:

  OfflineModel     без интернета и ключей: агенты работают по правилам (режим по умолчанию)
  YandexGPTModel   YandexGPT по API (как YandexGPTModel в «Алгоритм карьерный мультиагент на АПИ от Яндекс»)
  OpenAIModel      OpenAI (как в 2_openai_api/auto_apply_openai_interactive.py), ключ из окружения
  OllamaModel      локальная модель через Ollama (как в full_agent_1.py: qwen2.5:7b на localhost:11434)

Ключи берутся ТОЛЬКО из переменных окружения. В коде ключей нет и быть не должно.
Если выбранный режим недоступен (нет ключа, не запущен Ollama), pick_model возвращает офлайн-модель.
"""
from __future__ import annotations

import json
import os
import urllib.request
from dataclasses import dataclass

import config


@dataclass
class ChatMessage:
    """Как в smolagents: у сообщения всегда есть .role и .content (а не просто строка)."""
    role: str      # "system" | "user" | "assistant"
    content: str


def _post(url: str, headers: dict, payload: dict, timeout: int = 60) -> dict:
    hdr = {"Content-Type": "application/json", **headers}
    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=hdr)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


class OfflineModel:
    kind = "offline"
    name = "офлайн (правила и шаблоны, без LLM)"

    def generate(self, messages: list[ChatMessage], **kw) -> ChatMessage:
        return ChatMessage(role="assistant", content="")


class YandexGPTModel:
    kind = "yandex"
    API_URL = "https://llm.api.cloud.yandex.net/foundationModels/v1/completion"

    def __init__(self, model_id: str | None = None):
        self.model_id = model_id or config.YANDEX_MODEL
        self.folder_id = os.getenv("YANDEX_FOLDER_ID") or os.getenv("YC_FOLDER_ID") or ""
        if os.getenv("YANDEX_API_KEY"):
            self.auth = "Api-Key " + os.environ["YANDEX_API_KEY"]
        elif os.getenv("YC_IAM_TOKEN"):          # имя переменной как в шаблоне преподавателя
            self.auth = "Bearer " + os.environ["YC_IAM_TOKEN"]
        else:
            self.auth = ""
        self.name = f"YandexGPT ({self.model_id})"

    @staticmethod
    def available() -> bool:
        has_key = bool(os.getenv("YANDEX_API_KEY") or os.getenv("YC_IAM_TOKEN"))
        has_folder = bool(os.getenv("YANDEX_FOLDER_ID") or os.getenv("YC_FOLDER_ID"))
        return has_key and has_folder

    def generate(self, messages: list[ChatMessage], **kw) -> ChatMessage:
        payload = {
            "modelUri": f"gpt://{self.folder_id}/{self.model_id}",
            "completionOptions": {"stream": False,
                                  "temperature": kw.get("temperature", config.LLM_TEMPERATURE),
                                  "maxTokens": str(kw.get("max_tokens", config.LLM_MAX_TOKENS))},
            "messages": [{"role": m.role, "text": m.content} for m in messages],
        }
        data = _post(self.API_URL, {"Authorization": self.auth, "x-folder-id": self.folder_id}, payload)
        return ChatMessage("assistant", data["result"]["alternatives"][0]["message"]["text"])


class OpenAIModel:
    kind = "openai"
    API_URL = "https://api.openai.com/v1/chat/completions"

    def __init__(self, model_id: str | None = None):
        self.model_id = model_id or config.OPENAI_MODEL
        self.name = f"OpenAI ({self.model_id})"

    @staticmethod
    def available() -> bool:
        return bool(os.getenv("OPENAI_API_KEY"))

    def generate(self, messages: list[ChatMessage], **kw) -> ChatMessage:
        payload = {"model": self.model_id,
                   "max_tokens": kw.get("max_tokens", config.LLM_MAX_TOKENS),
                   "temperature": kw.get("temperature", config.LLM_TEMPERATURE),
                   "messages": [{"role": m.role, "content": m.content} for m in messages]}
        data = _post(self.API_URL, {"Authorization": "Bearer " + os.environ["OPENAI_API_KEY"]}, payload)
        return ChatMessage("assistant", data["choices"][0]["message"]["content"])


class OllamaModel:
    kind = "ollama"

    def __init__(self, model_id: str | None = None, base: str | None = None):
        self.model_id = model_id or config.OLLAMA_MODEL
        self.base = base or config.OLLAMA_URL
        self.name = f"Ollama ({self.model_id}, локально)"

    @staticmethod
    def available(base: str | None = None) -> bool:
        """Как check_ollama_running() в шаблоне: пингуем /api/tags."""
        try:
            with urllib.request.urlopen((base or config.OLLAMA_URL) + "/api/tags", timeout=2) as r:
                return r.status == 200
        except Exception:
            return False

    def generate(self, messages: list[ChatMessage], **kw) -> ChatMessage:
        payload = {"model": self.model_id, "stream": False,
                   "messages": [{"role": m.role, "content": m.content} for m in messages],
                   "options": {"temperature": kw.get("temperature", config.LLM_TEMPERATURE)}}
        data = _post(self.base + "/api/chat", {}, payload, timeout=180)
        return ChatMessage("assistant", data["message"]["content"])


def pick_model(choice: str = "offline"):
    """offline (по умолчанию) | yandex | openai | ollama | auto. Возвращает (модель, заметка)."""
    note = ""
    if choice == "yandex":
        if YandexGPTModel.available():
            return YandexGPTModel(), note
        note = "YANDEX_API_KEY (или YC_IAM_TOKEN) и YANDEX_FOLDER_ID не заданы, работаю офлайн"
    elif choice == "openai":
        if OpenAIModel.available():
            return OpenAIModel(), note
        note = "OPENAI_API_KEY не задан, работаю офлайн"
    elif choice == "ollama":
        if OllamaModel.available():
            return OllamaModel(), note
        note = "Ollama не запущен на localhost:11434, работаю офлайн"
    elif choice == "auto":
        for cls in (YandexGPTModel, OpenAIModel, OllamaModel):
            if cls.available():
                return cls(), note
        note = "ни Yandex, ни OpenAI, ни Ollama не найдены, работаю офлайн"
    return OfflineModel(), note
