#!/usr/bin/env python3
"""ЧАСТЬ 2. Мультиагентная система для профессионального развития (аналог full_agent.py преподавателя).

Запуск (офлайн, без ключей):
    python run_multiagent.py
    python run_multiagent.py --input data/input.txt --request data/request.txt --out output/multiagent
Другие режимы модели (необязательно):
    python run_multiagent.py --model yandex   # нужны YANDEX_API_KEY и YANDEX_FOLDER_ID в окружении
    python run_multiagent.py --model openai   # нужен OPENAI_API_KEY в окружении
    python run_multiagent.py --model ollama   # нужен запущенный Ollama (ollama serve) и модель qwen2.5:7b
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from agents.coordinator import Coordinator
from core.models import pick_model
from core.profile import parse_input_txt
from core import vacancies as vac_loader

BASE = Path(__file__).resolve().parent


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Мультиагентная система для профразвития (учебная)")
    ap.add_argument("--input", default=str(BASE / "data" / "input.txt"))
    ap.add_argument("--request", default=str(BASE / "data" / "request.txt"), help="файл с запросом или сам текст")
    ap.add_argument("--vacancies", default=str(BASE / "data" / "vacancies_demo.json"))
    ap.add_argument("--out", default=str(BASE / "output" / "multiagent"))
    ap.add_argument("--model", choices=["offline", "yandex", "openai", "ollama", "auto"], default="offline")
    args = ap.parse_args(argv)

    profile = parse_input_txt(args.input)
    try:
        rp = Path(args.request)
        request = rp.read_text(encoding="utf-8") if rp.is_file() else args.request
    except OSError:               # длинный текст запроса не может быть именем файла
        request = args.request
    vac = vac_loader.load_any(args.vacancies)
    model, note = pick_model(args.model)

    print("Мультиагентная система (часть 2): Координатор, Карьерный агент, Агент пробелов навыков, "
          "Агент обучения, Агент-интервьюер, Критик, Агент откликов")
    print(f"Модель: {model.name}" + (f" ({note})" if note else ""))
    print(f"Профиль: навыков {len(profile.skills)}, часов в неделю {profile.hours_per_week}")
    print(f"Запрос: {request.strip()}\n")
    res = Coordinator().run(profile, request, vac, Path(args.out), model)
    print(f"\nГотово. Статус: {'одобрено Критиком' if res['approved'] else 'есть замечания'}")
    print(f"Файлы в {args.out}: 01_vakansii.md ... 06_otkliki.md, itog.md, transcript.md, otkliki/letters/")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
