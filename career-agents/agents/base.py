"""Общие части агентов: сообщение, «общий чат» (шина) и базовый класс агента.

Как в шаблоне преподавателя, у каждого агента есть
  - роль и instructions (инструкция, то есть системный промпт),
  - метод act(): взять задачу и вернуть результат.
Отличие: правила работают офлайн, а LLM (Yandex, OpenAI или Ollama) по желанию
добавляет «комментарий агента» поверх готовых фактов.
"""
from __future__ import annotations

from dataclasses import dataclass

import prompts
from core.guard import check_text
from core.models import ChatMessage


@dataclass
class Message:
    sender: str
    receiver: str
    kind: str          # план / задача / результат / замечание / итог
    text: str


class Bus:
    """«Общий чат» агентов: сюда пишут все сообщения, потом он сохраняется как транскрипт."""

    def __init__(self, echo: bool = True):
        self.log: list[Message] = []
        self.echo = echo

    def send(self, sender: str, receiver: str, kind: str, text: str) -> None:
        self.log.append(Message(sender, receiver, kind, text))
        if self.echo:
            print(f"[{sender} → {receiver}] ({kind}) {text.strip().splitlines()[0]}")


class Agent:
    name = "Агент"
    instructions = ""

    def llm_comment(self, model, facts: str) -> str:
        """Необязательный слой: LLM пишет короткий комментарий поверх готовых фактов.

        В офлайн-режиме возвращает пустую строку. Если ответ LLM не прошёл проверку, он отбрасывается.
        """
        if getattr(model, "kind", "offline") == "offline":
            return ""
        msgs = [ChatMessage("system", self.instructions),
                ChatMessage("user", prompts.COMMENT_USER.format(facts=facts))]
        try:
            text = model.generate(msgs).content.strip()
        except Exception as e:
            return f"_(LLM недоступна: {type(e).__name__}, оставлен офлайн-результат)_"
        problems = check_text(text)
        if problems:
            return "_(комментарий LLM отклонён проверкой: " + "; ".join(problems) + ")_"
        return text

    def with_comment(self, text: str, model, facts: str) -> str:
        comment = self.llm_comment(model, facts)
        return text + ("\n\n## Комментарий агента\n\n" + comment if comment else "")
