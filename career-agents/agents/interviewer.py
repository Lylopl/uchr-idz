"""Агент-интервьюер: вопросы к собеседованию и подсказки, как честно отвечать."""
from __future__ import annotations

import prompts
from agents.base import Agent
from core import knowledge


class InterviewerAgent(Agent):
    name = "Агент-интервьюер"
    instructions = prompts.INTERVIEWER

    def act(self, ctx: dict, model, feedback=None) -> dict:
        profile, top = ctx["profile"], ctx["career"]["top"]
        if not top:
            return {"text": "# Подготовка к собеседованию\n\nНет подходящих вакансий, готовить не к чему.",
                    "questions": [], "vacancy": None}
        t = top[0]
        qs = [{"type": "общий", "q": q, "hint": h} for q, h in knowledge.QUESTIONS_GENERAL]
        order = sorted(t["matched"], key=lambda s: (-t["found"][s], -profile.level(s)))
        by_role = 0
        for s in order:
            if s in knowledge.QUESTIONS_ROLE and by_role < 3:
                q, hint = knowledge.QUESTIONS_ROLE[s]
                qs.append({"type": "по роли", "q": q, "hint": hint, "skill": s})
                by_role += 1
        for g in t["gaps"]:
            if g in knowledge.GAP_ANSWER:
                qs.append({"type": "про пробел", "q": f"Оцените свой уровень: {g}.",
                           "hint": knowledge.GAP_ANSWER[g], "skill": g})
        L = [f"# Агент-интервьюер: подготовка к «{t['title']}»", "",
             f"Компания (вымышленная): {t['company']}. Вопросы собраны из требований вакансии и вашего профиля.", ""]
        for i, q in enumerate(qs, 1):
            L += [f"**{i}. [{q['type']}] {q['q']}**", f"   Как отвечать: {q['hint']}", ""]
        L += ["## Что спросить у работодателя", ""] + [f"- {x}" for x in knowledge.QUESTIONS_TO_ASK]
        L += ["", "## Правила на собеседовании", "",
              "- Говорите только то, что можете подтвердить примером.",
              "- Про стажировки называйте задачи и свою роль, без внутренних названий продуктов и клиентов.",
              "- Пробелы называйте прямо и сразу добавляйте, что делаете, чтобы их закрыть."]
        text = self.with_comment("\n".join(L), model, "Вопросы: " + "; ".join(q["q"] for q in qs[:5]))
        return {"text": text, "questions": qs, "vacancy": t}
