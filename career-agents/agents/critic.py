"""Критик: проверяет результаты других агентов и возвращает замечания с адресатом."""
from __future__ import annotations

import prompts
from agents.base import Agent
from agents.career import CareerAgent
from agents.interviewer import InterviewerAgent
from agents.learning import LearningAgent
from core import knowledge
from core.guard import check_text
from otkliki.letters import check_letter


class CriticAgent(Agent):
    name = "Критик"
    instructions = prompts.CRITIC

    def act(self, ctx: dict, model=None, feedback=None) -> dict:
        profile, base = ctx["profile"], ctx["vacancies"]
        career, inter, learn = ctx["career"], ctx["interview"], ctx["learning"]
        issues, passed = [], []

        # 1. вакансии только из базы, без стоп-факторов
        ids = {v["id"] for v in base}
        ghost = [r["id"] for r in career["ranked"] if r["id"] not in ids]
        if ghost:
            issues.append((CareerAgent.name, f"вакансии не из базы: {ghost}"))
        else:
            passed.append("все вакансии есть в базе (ничего не выдумано)")
        bad_top = [r["title"] for r in career["top"] if r["stops"]]
        if bad_top:
            issues.append((CareerAgent.name, f"в рекомендациях есть вакансии со стоп-факторами: {bad_top}"))
        else:
            passed.append("в рекомендациях нет вакансий со стоп-факторами (senior, опыт 3+ лет, другой город)")

        # 2. утверждения в резюме (проверяем сами утверждения, а не памятку «чего писать нельзя»)
        weak = [b["skill"] for b in career["bullets"] if profile.level(b["skill"]) < 3]
        g = check_text(" ".join([career["headline"]] + [b["text"] for b in career["bullets"]]))
        if weak or g:
            issues.append((CareerAgent.name, f"резюме: слабые навыки выданы за сильные {weak}; {g}"))
        else:
            passed.append("в резюме только навыки уровня 3+ и нет запрещённых утверждений")

        # 3. интервью
        g = check_text(inter["text"])
        no_honest = [q["skill"] for q in inter["questions"]
                     if q["type"] == "про пробел" and "Честный ответ" not in q["hint"]]
        if g or no_honest:
            issues.append((InterviewerAgent.name, f"интервью: {g} {no_honest}"))
        else:
            passed.append("подсказки для собеседования честные: пробелы названы прямо, внутренних данных нет")

        # 4. план обучения: нагрузка и покрытие критичных пробелов
        hours = learn["hours"]
        over = {w: sum(i["spent"] for i in items) for w, items in learn["plan"].items()
                if sum(i["spent"] for i in items) > hours}
        if over:
            worst = ", ".join(f"неделя {w}: {h} ч" for w, h in over.items())
            issues.append((LearningAgent.name,
                           f"нереалистичная нагрузка при бюджете {hours} ч в неделю ({worst}). "
                           "Распределите задачи по неделям и отложите менее важное"))
        else:
            passed.append(f"нагрузка по неделям не превышает {hours} ч")
        crit = [s for s in ctx["gaps"]["critical"] if s in knowledge.LEARNING]
        covered = {i["skill"] for items in learn["plan"].values() for i in items}
        missing = [s for s in crit if s not in covered]
        if missing:
            issues.append((LearningAgent.name, f"в плане нет критичных навыков: {missing}"))
        elif crit:
            passed.append("критичные пробелы (" + ", ".join(crit) + ") закрыты задачами с измеримым результатом")
        g = check_text(learn["text"])
        if g:
            issues.append((LearningAgent.name, f"план: {g}"))

        verdict = "ЗАМЕЧАНИЯ" if issues else "ОДОБРЕНО"
        L = ["# Критик: проверка результатов", "", f"Вердикт: **{verdict}**", "", "## Прошло проверку", ""]
        L += [f"- {p}" for p in passed]
        if issues:
            L += ["", "## Замечания", ""] + [f"- Для «{a}»: {t}" for a, t in issues]
        return {"text": "\n".join(L), "issues": issues, "passed": passed, "verdict": verdict}

    def review_letters(self, queue: list[dict], letters_text: dict[str, str]) -> dict:
        """Последний шаг: проверка писем Агента откликов (длинные тире, выдуманные достижения, чужие названия)."""
        issues = []
        for it in queue:
            problems = check_letter(letters_text[it["id"]])
            if problems:
                issues.append((it["id"], "; ".join(problems)))
        return {"issues": issues, "ok": not issues, "checked": len(queue)}
