"""Часть 1: агент автоматической рассылки откликов на вакансии (консольная программа).

Примеры:
    python run_otkliki.py                                   # демо: 5 вымышленных вакансий, dry-run
    python run_otkliki.py --vacancies data/vacancies_demo.csv
    python run_otkliki.py --paste data/vacancy_pasted_example.txt
    python run_otkliki.py --model yandex                    # письма через YandexGPT, если ключ в окружении
    python run_otkliki.py --confirm                         # попытка реальной отправки (сейчас отключена)
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import config
from core import vacancies
from core.models import pick_model
from core.profile import parse_input_txt
from otkliki import pipeline

BASE = Path(__file__).resolve().parent.parent


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Агент откликов на вакансии (учебный, офлайн и dry-run по умолчанию)")
    ap.add_argument("--vacancies", default=str(BASE / "data" / "vacancies_demo.json"),
                    help="CSV (разделитель ;), JSON или текстовый файл с вакансиями")
    ap.add_argument("--paste", help="текстовый файл со вставленными вакансиями (или - для stdin)")
    ap.add_argument("--input", default=str(BASE / "data" / "input.txt"), help="профиль и уровни навыков")
    ap.add_argument("--out", default=str(BASE / "output" / "otkliki"))
    ap.add_argument("--min-score", type=int, default=config.MIN_SCORE_TO_APPLY)
    ap.add_argument("--model", choices=["offline", "yandex", "openai", "ollama", "auto"], default="offline",
                    help="offline (по умолчанию): шаблон; остальные: LLM, если есть ключ или Ollama")
    ap.add_argument("--confirm", action="store_true",
                    help="включить попытку реальной отправки (по умолчанию dry-run; сейчас отключена в config.py)")
    ap.add_argument("--fresh-log", action="store_true", help="начать журнал рассылки с нуля")
    args = ap.parse_args(argv)

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    if args.fresh_log and (out / "mailing_log.csv").exists():
        (out / "mailing_log.csv").unlink()

    profile = parse_input_txt(args.input)
    if args.paste:
        text = sys.stdin.read() if args.paste == "-" else Path(args.paste).read_text(encoding="utf-8")
        vac = vacancies.parse_pasted(text)
    else:
        vac = vacancies.load_any(args.vacancies)
    model, note = pick_model(args.model)

    print("Агент откликов (часть 1)")
    print(f"Загружено вакансий: {len(vac)}")
    print("Письма: " + (f"{model.name}" if model.kind != "offline" else "шаблонный движок (офлайн, без ключей)")
          + (f" ({note})" if note else ""))
    print("Режим: " + ("CONFIRM (запрошена отправка, нужен y/n по каждому письму)" if args.confirm
                       else "DRY-RUN (ничего не отправляется)") + "\n")

    res = pipeline.run(vac, profile, model, out, confirm=args.confirm, min_score=args.min_score)

    print("\nСтатусы рассылки:")
    for q in res["queue"]:
        print(f"  * {q['title'][:40]:<40} -> {q['to']:<18} {q['status']}")
    print(f"\nФайлы: {out}/letters/*.txt, queue.csv, mailing_log.csv, report.md")
    if not args.confirm:
        print("Это dry-run: ни одно письмо не отправлено. Проверьте письма и только потом решайте про --confirm.")
    elif res["stats"]["refused"]:
        print("Реальная отправка не настроена: письма не ушли (см. причину в mailing_log.csv).")
    return 0
