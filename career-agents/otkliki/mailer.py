"""Очередь рассылки с обязательным подтверждением. Реальная отправка НЕ настроена.

Защиты от случайной отправки (все четыре действуют одновременно):
  1. По умолчанию dry-run: письма только пишутся в файлы и в журнал, ничего никуда не уходит.
  2. Реальная отправка требует флага --confirm.
  3. Она отключена константой config.SENDING_ENABLED = False и требует переменных SMTP_* в окружении
     (их нет, адреса и пароли в код не вписываются).
  4. Даже когда всё включено, по КАЖДОМУ письму показывается текст и спрашивается y/n.
Формат журнала повторяет applications_log.csv из шаблона преподавателя.
"""
from __future__ import annotations

import csv
import os
import smtplib
import time
from datetime import datetime
from email.message import EmailMessage
from pathlib import Path

import config

QUEUE_COLS = ["id", "company", "title", "to", "score", "verdict", "source", "letter_file", "status"]
LOG_COLS = ["Дата", "Вакансия", "Компания", "Зарплата", "Режим", "Статус", "Ссылка", "Примечание", "id"]
SMTP_VARS = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"]


def write_queue(path: Path, items: list[dict]) -> None:
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=QUEUE_COLS, delimiter=";", extrasaction="ignore")
        w.writeheader()
        w.writerows(items)


def already_sent_ids(log_path: Path) -> set[str]:
    """Вакансии, на которые уже был реальный отклик (чтобы не писать дважды, как в шаблоне)."""
    if not log_path.exists():
        return set()
    with open(log_path, encoding="utf-8-sig", newline="") as f:
        return {r["id"] for r in csv.DictReader(f, delimiter=";") if r.get("Статус") == "ОТПРАВЛЕНО"}


def log_row(log_path: Path, item: dict, mode: str, status: str, note: str = "") -> None:
    new = not log_path.exists()
    with open(log_path, "a", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        if new:
            w.writerow(LOG_COLS)
        w.writerow([datetime.now().strftime("%Y-%m-%d %H:%M"), item["title"], item["company"],
                    item.get("salary", ""), mode, status, item.get("url", ""), note, item["id"]])


def missing_smtp() -> list[str]:
    """Список НЕзаданных переменных SMTP_*."""
    return [v for v in SMTP_VARS if not os.getenv(v)]


def send_email(item: dict, body: str) -> None:
    """Реальная отправка по SMTP. Вызывается только из confirm-ветки после «y» по этому письму."""
    msg = EmailMessage()
    msg["From"] = os.environ["SMTP_FROM"]
    msg["To"] = item["to"]
    msg["Subject"] = f"Отклик на вакансию «{item['title']}»"
    msg.set_content(body)
    with smtplib.SMTP_SSL(os.environ["SMTP_HOST"], int(os.environ["SMTP_PORT"])) as s:
        s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        s.send_message(msg)


def run_mailing(items: list[dict], out_dir: Path, confirm: bool, input_fn=input,
                send_fn=send_email, sleep_fn=time.sleep) -> dict:
    """Проходит по очереди. Возвращает счётчики. В dry-run ничего не отправляет.

    input_fn, send_fn и sleep_fn можно подменить в тестах: так проверяется логика подтверждения без сети.
    """
    log_path = out_dir / "mailing_log.csv"
    stats = {"dry_run": 0, "sent": 0, "declined": 0, "refused": 0, "duplicates": 0, "errors": 0}
    done = already_sent_ids(log_path)

    if not confirm:
        for it in items:
            if it["id"] in done:
                it["status"] = "уже отправлено ранее, пропуск"
                log_row(log_path, it, "dry-run", "ПРОПУСК", "дубль")
                stats["duplicates"] += 1
                continue
            it["status"] = "dry-run: письмо сохранено, не отправлено"
            log_row(log_path, it, "dry-run", "DRY-RUN", "письмо сохранено в letters/, не отправлено")
            stats["dry_run"] += 1
        return stats

    # ---- confirm-ветка: сначала проверяем, настроена ли вообще реальная отправка ----
    missing = missing_smtp()
    reason = None
    if not config.SENDING_ENABLED:
        reason = "реальная отправка выключена в config.py (SENDING_ENABLED = False)"
    elif missing:
        reason = "не заданы переменные окружения: " + ", ".join(missing)
    if reason:
        for it in items:
            it["status"] = "ОТКАЗ: " + reason
            log_row(log_path, it, "confirm", "ОТКАЗ", reason)
            stats["refused"] += 1
        return stats

    sent_now = 0
    for it in items:
        if it["id"] in done:
            it["status"] = "уже отправлено ранее, пропуск"
            log_row(log_path, it, "confirm", "ПРОПУСК", "дубль")
            stats["duplicates"] += 1
            continue
        if sent_now >= config.MAX_PER_RUN:
            it["status"] = "лимит писем за запуск"
            log_row(log_path, it, "confirm", "ПРОПУСК", "лимит MAX_PER_RUN")
            continue
        body = (out_dir / it["letter_file"]).read_text(encoding="utf-8")
        print("\n" + "=" * 60)
        print(f"Кому: {it['to']}\nВакансия: {it['title']} ({it['company']})\n")
        print(body)
        print("=" * 60)
        answer = input_fn("Отправить ЭТО письмо? [y/N]: ").strip().lower()
        if answer not in ("y", "yes", "д", "да"):
            it["status"] = "отклонено вами"
            log_row(log_path, it, "confirm", "ОТКЛОНЕНО", "ответ не «y»")
            stats["declined"] += 1
            continue
        try:
            send_fn(it, body)
            it["status"] = "ОТПРАВЛЕНО"
            log_row(log_path, it, "confirm", "ОТПРАВЛЕНО")
            stats["sent"] += 1
            sent_now += 1
        except Exception as e:
            it["status"] = f"ОШИБКА: {type(e).__name__}"
            log_row(log_path, it, "confirm", "ОШИБКА", str(e)[:120])
            stats["errors"] += 1
        sleep_fn(config.DELAY_BETWEEN_SEND_SEC)
    return stats
