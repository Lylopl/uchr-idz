"""Проверка текстов: нет ли длинных тире, выдуманных достижений и внутренних сведений работодателя."""
from __future__ import annotations

import config


def check_text(text: str, max_len: int | None = None) -> list[str]:
    """Возвращает список проблем. Пустой список значит, что текст можно использовать."""
    problems: list[str] = []
    low = text.lower()
    if not text.strip():
        problems.append("пустой текст")
    if "—" in text or "–" in text:
        problems.append("длинное тире")
    for w in config.FORBIDDEN_CLAIMS:
        if w in low:
            problems.append(f"недопустимое утверждение: «{w}»")
    for w in config.BANNED_INTERNAL:
        if w in low:
            problems.append(f"внутренние сведения работодателя: «{w}»")
    if max_len and len(text) > max_len:
        problems.append("слишком длинный текст")
    return problems
