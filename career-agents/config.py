"""Настройки проекта (аналог config.py из шаблона преподавателя).

Здесь только числа, списки и флаги. Секретов (ключей, паролей) в файле нет и быть не должно:
ключи читаются ТОЛЬКО из переменных окружения (см. core/models.py и otkliki/mailer.py).
"""
import os
from pathlib import Path

# --- Фильтры вакансий (в шаблоне: MIN_SALARY, SKIP_KEYWORDS, BLACKLIST_COMPANIES) ---
MIN_SALARY = 70000          # руб. на руки; если верхняя граница вилки ниже, вакансию пропускаем
SKIP_KEYWORDS = ["senior", "ведущий", "lead", "руководитель отдела", "директор"]
BLACKLIST_COMPANIES: list[str] = []   # сюда можно вписать компании, куда писать не нужно
MAX_YEARS_OK = 2            # если просят 3+ года опыта, вакансию пропускаем

# --- Оценка соответствия ---
MIN_SCORE_TO_APPLY = 55     # ниже этого порога письмо не пишем
STRONG_SCORE = 70           # от этого порога: «подходит»

# --- Рассылка ---
MAX_PER_RUN = 10            # не больше 10 писем за запуск
DELAY_BETWEEN_SEND_SEC = 7  # пауза между отправками, как в шаблоне (DELAY_BETWEEN_APPLIES = 7)

# ВАЖНО: реальная отправка выключена в коде. Чтобы её включить, нужно СОЗНАТЕЛЬНО
# поменять эту константу, запустить с флагом --confirm и задать SMTP_* в окружении.
# Даже тогда программа спросит y/n по каждому письму отдельно.
SENDING_ENABLED = False

# --- Мультиагентная система ---
MAX_CRITIC_ROUNDS = 3       # сколько кругов «Критик → исправление» максимум

# --- Необязательные LLM-режимы (по умолчанию всё работает офлайн, без ключей) ---
YANDEX_MODEL = os.getenv("YANDEX_MODEL", "yandexgpt-lite/latest")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:7b")          # как в full_agent_1.py преподавателя
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
LLM_MAX_TOKENS = 400
LLM_TEMPERATURE = 0.5

# --- Проверка текстов (Критик и проверка писем) ---
# Утверждения, которые нельзя приписывать (из правил профиля: нет KPI, выручки, руководства командой).
FORBIDDEN_CLAIMS = ["kpi", "выручк", "руководил команд", "управлял команд", "увеличил", "вырос",
                    "сократил", "внедрил у заказчик", "в 2 раза", "в 3 раза"]
# Названия, которые нельзя упоминать в письмах и в запросах к LLM (работодатель и названия его внутренних
# продуктов; в письмах используется только «B2B IT-компания»). Список не хранится в коде: он читается из локального
# файла data/banned_internal.txt (по одному названию в строке, строки с # это комментарии). Файла нет в репозитории,
# без него список пустой. Можно также задать названия через переменную окружения BANNED_INTERNAL через запятую.
def _load_banned_internal() -> list[str]:
    items: list[str] = []
    local = Path(__file__).resolve().parent / "data" / "banned_internal.txt"
    if local.exists():
        for line in local.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#"):
                items.append(line.lower())
    items += [x.strip().lower() for x in os.getenv("BANNED_INTERNAL", "").split(",") if x.strip()]
    return items


BANNED_INTERNAL = _load_banned_internal()
