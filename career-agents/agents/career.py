"""Карьерный агент: разбор вакансий и рекомендации по резюме."""
from __future__ import annotations

import prompts
from agents.base import Agent
from core.profile import SKILL_INFO
from core.scoring import is_ok, score_vacancy

HEADLINE = "Junior Product / Project Manager | B2B IT | Анализ продуктов и структурирование требований"


class CareerAgent(Agent):
    name = "Карьерный агент"
    instructions = prompts.CAREER

    def act(self, ctx: dict, model, feedback=None) -> dict:
        profile, base = ctx["profile"], ctx["vacancies"]
        ranked = sorted((score_vacancy(v, profile) for v in base), key=lambda r: -r["score"])
        top = [r for r in ranked if is_ok(r)][:3]
        best = top[0] if top else None

        bullets = []
        if best:
            order = sorted(best["matched"], key=lambda s: (-best["found"][s], -profile.level(s)))
            bullets = [{"skill": s, "text": SKILL_INFO[s]["evidence"]}
                       for s in order if SKILL_INFO[s]["evidence"]][:4]

        L = ["# Карьерный агент: разбор вакансий и резюме", "",
             f"Источник вакансий: демонстрационная база ({len(base)} вымышленных вакансий). "
             "Агент не ищет в интернете и не придумывает вакансии.", "",
             "| Вакансия | Компания | Оценка | Вердикт | Совпало | Пробелы и стоп-факторы |",
             "|---|---|---|---|---|---|"]
        for r in ranked:
            stop = ("; " + "; ".join(r["stops"])) if r["stops"] else ""
            L.append(f"| {r['title']} | {r['company'].split(' (')[0]} | {r['score']} | {r['verdict']} | "
                     f"{len(r['matched'])} | {', '.join(r['gaps']) or '-'}{stop} |")
        L += ["", "## Разбор лучшей вакансии", ""]
        if best:
            sec = best["sections"]
            L += [f"**{best['title']}**, {best['company'].split(' (')[0]}, формат: {best['format']}, "
                  f"зарплата: {best['salary']} руб.", "",
                  f"- Задачи: {sec['tasks'] or 'не выделены'}",
                  f"- Требования: {sec['requirements'] or 'не выделены'}",
                  f"- Желательно: {sec['nice'] or 'не указано'}",
                  f"- Опыт: {'не нужен' if best['years'] == 0 else ('от ' + str(best['years']) + ' лет') if best['years'] else 'не указан'}"]
        else:
            L.append("Подходящих вакансий нет.")
        L += ["", "## Что сделать с резюме", "", f"Заголовок профиля: **{HEADLINE}**", ""]
        if best:
            L.append(f"Поставьте выше те факты, которые просит вакансия «{best['title']}»:")
            L += [f"- {b['text']} (навык «{b['skill']}», уровень {profile.level(b['skill'])}/5)" for b in bullets]
        L += ["", "Чего в резюме писать нельзя: цифры эффекта, KPI, руководство командой и названия "
                  "внутренних продуктов работодателя."]
        text = self.with_comment(
            "\n".join(L), model,
            f"Лучшая вакансия: {best['title'] if best else 'нет'}; пробелы: {', '.join(best['gaps']) if best else '-'}")
        return {"text": text, "ranked": ranked, "top": top, "bullets": bullets, "headline": HEADLINE}
