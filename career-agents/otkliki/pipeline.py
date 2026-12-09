"""Конвейер откликов: вакансии -> оценка -> письма -> очередь -> рассылка (по умолчанию dry-run) -> отчёт.

Этим конвейером пользуются и отдельная программа (run_otkliki.py), и Агент откликов
внутри мультиагентной системы (agents/otkliki.py).
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import config
from core.profile import Profile
from core.scoring import is_ok, score_vacancy
from otkliki import mailer
from otkliki.letters import make_letter

_TR = dict(zip("абвгдеёжзийклмнопрстуфхцчшщъыьэюя",
               ["a", "b", "v", "g", "d", "e", "e", "zh", "z", "i", "y", "k", "l", "m", "n", "o", "p", "r", "s",
                "t", "u", "f", "h", "c", "ch", "sh", "sch", "", "y", "", "e", "yu", "ya"]))


def slug(s: str) -> str:
    """Название вакансии -> безопасное имя файла латиницей."""
    s = "".join(_TR.get(ch, ch) for ch in s.lower())
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_")[:40] or "vacancy"


def prepare_queue(vacancies: list[dict], profile: Profile, model, out_dir: Path,
                  min_score: int | None = None, echo: bool = True):
    """Оценивает вакансии, пишет письма в out_dir/letters и возвращает (очередь, пропущенные, тексты писем)."""
    (out_dir / "letters").mkdir(parents=True, exist_ok=True)
    queue, skipped, texts = [], [], {}
    vmap = {v["id"]: v for v in vacancies}
    for v in vacancies:
        sc = score_vacancy(v, profile)
        ok = is_ok(sc, min_score)
        if echo:
            print(f"{'+' if ok else 'x'} [{v['id']}] {v['title'][:44]:<44} оценка {sc['score']:>3}  {sc['verdict']}")
            if sc["stops"]:
                print(f"      стоп-факторы: {'; '.join(sc['stops'])}")
        row = {"id": v["id"], "company": v["company"], "title": v["title"], "to": v["email"], "url": v["url"],
               "salary": sc["salary"], "score": sc["score"], "verdict": sc["verdict"], "parts": sc["parts"],
               "matched": sc["matched"], "gaps": sc["gaps"], "stops": sc["stops"]}
        if not ok:
            skipped.append(row)
            continue
        if len(queue) >= config.MAX_PER_RUN:
            if echo:
                print(f"Достигнут лимит {config.MAX_PER_RUN} писем за запуск")
            break
        text, source, notes = make_letter(vmap[v["id"]], sc, profile, model)
        fname = f"{len(queue) + 1:02d}_{v['id']}_{slug(v['title'])}.txt"
        (out_dir / "letters" / fname).write_text(text + "\n", encoding="utf-8")
        texts[v["id"]] = text
        row.update({"source": source, "letter_file": f"letters/{fname}", "status": "в очереди"})
        for n in notes:
            if echo:
                print(f"      заметка: {n}")
        queue.append(row)
    return queue, skipped, texts


def write_report(out: Path, rows: list[dict], skipped: list[dict], model, stats: dict, confirm: bool) -> None:
    mode = "CONFIRM (запрошена реальная отправка)" if confirm else "DRY-RUN (ничего не отправлено)"
    L = ["# Отчёт агента откликов", "",
         f"Режим: **{mode}**. Письма: {'шаблонный движок (офлайн)' if model.kind == 'offline' else model.name}.", "",
         "## Очередь на рассылку", "",
         "| № | Вакансия | Компания | Оценка | Вердикт | Статус |", "|---|---|---|---|---|---|"]
    for i, r in enumerate(rows, 1):
        L.append(f"| {i} | {r['title']} | {r['company']} | {r['score']} | {r['verdict']} | {r['status']} |")
    L += ["", "## Пропущено", ""]
    for s in skipped:
        L.append(f"- **{s['title']}** ({s['company']}), оценка {s['score']}: "
                 f"{'; '.join(s['stops']) or 'оценка ниже порога'}")
    L += ["", "## Разбор оценок", ""]
    for r in rows + skipped:
        p = r["parts"]
        L.append(f"- **{r['title']}**: навыки {p['навыки']}/60, роль {p['роль']}/20, уровень {p['уровень']}/10, "
                 f"место {p['место']}/10. Совпало: {', '.join(r['matched']) or 'нет'}. "
                 f"Пробелы: {', '.join(r['gaps']) or 'нет'}.")
    L += ["", "Итого: " + ", ".join(f"{k} {v}" for k, v in stats.items()) + ".", ""]
    (out / "report.md").write_text("\n".join(L), encoding="utf-8")


def run(vacancies: list[dict], profile: Profile, model, out: Path, confirm: bool = False,
        min_score: int | None = None, echo: bool = True, input_fn=input) -> dict:
    """Полный цикл части 1. Возвращает {'queue','skipped','stats','texts'}."""
    out.mkdir(parents=True, exist_ok=True)
    queue, skipped, texts = prepare_queue(vacancies, profile, model, out, min_score, echo)
    if echo:
        print(f"\nПисем в очереди: {len(queue)}; пропущено вакансий: {len(skipped)}")
    stats = mailer.run_mailing(queue, out, confirm=confirm, input_fn=input_fn)
    mailer.write_queue(out / "queue.csv", queue)
    (out / "scores.json").write_text(json.dumps(queue + skipped, ensure_ascii=False, indent=2), encoding="utf-8")
    write_report(out, queue, skipped, model, stats, confirm)
    return {"queue": queue, "skipped": skipped, "stats": stats, "texts": texts}
