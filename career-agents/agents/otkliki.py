"""Агент откликов: один из агентов мультиагентной системы.

Берёт вакансии, которые одобрил Критик, пишет письма и ставит их в очередь рассылки.
Внутри мультиагентной системы он работает ТОЛЬКО в режиме dry-run: письма сохраняются в файлы
и в журнал, ничего не отправляется. Реальная отправка возможна лишь через отдельную часть 1
(run_otkliki.py --confirm) и сейчас отключена.
"""
from __future__ import annotations

from pathlib import Path

import prompts
from agents.base import Agent
from otkliki import mailer, pipeline


class OtklikiAgent(Agent):
    name = "Агент откликов"
    instructions = prompts.OTKLIKI

    def act(self, ctx: dict, model, feedback=None) -> dict:
        out: Path = ctx["out_dir"] / "otkliki"
        (out / "mailing_log.csv").unlink(missing_ok=True)   # журнал демо-прогона начинаем с нуля
        queue, skipped, texts = pipeline.prepare_queue(
            ctx["vacancies"], ctx["profile"], model, out, echo=False)
        stats = mailer.run_mailing(queue, out, confirm=False)      # всегда dry-run
        mailer.write_queue(out / "queue.csv", queue)
        pipeline.write_report(out, queue, skipped, model, stats, confirm=False)
        L = ["# Агент откликов: очередь рассылки (dry-run)", "",
             "Письма написаны и сохранены, ничего не отправлено. Список:", "",
             "| Вакансия | Компания | Оценка | Письмо | Статус |", "|---|---|---|---|---|"]
        for q in queue:
            L.append(f"| {q['title']} | {q['company'].split(' (')[0]} | {q['score']} | "
                     f"`otkliki/{q['letter_file']}` | {q['status']} |")
        L += ["", "Пропущены: " + ("; ".join(f"{s['title']} ({'; '.join(s['stops']) or 'низкая оценка'})"
                                           for s in skipped) or "нет")]
        return {"text": "\n".join(L), "queue": queue, "skipped": skipped, "texts": texts, "stats": stats}
