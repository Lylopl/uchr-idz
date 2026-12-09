"""Агент обучения: план развития навыков по неделям с учётом часов в неделю."""
from __future__ import annotations

import prompts
from agents.base import Agent
from core import knowledge


class LearningAgent(Agent):
    name = "Агент обучения"
    instructions = prompts.LEARNING

    @staticmethod
    def tasks_from_gaps(gaps: list[dict]) -> list[dict]:
        """Из пробелов делает список учебных задач. Приоритет: критичные пробелы, затем желательные, затем слабые места из самооценки."""
        out = []

        def rank(e: dict) -> int:
            """0 критичный, 1 желательный, 2 важное на будущее (метрики, интервью), 3 подтянуть, 4 остальное."""
            if e["kind"] == "критичный пробел":
                return 0
            if e["kind"] == "желательный пробел":
                return 1
            if e["kind"] == "на будущее":
                return 2 if e["skill"] in knowledge.FUTURE_CORE else 4
            return 3

        ranked = sorted(gaps, key=lambda e: (rank(e), -e["demand"], e["level"]))
        for e in ranked:
            for name, hours, result, res in knowledge.LEARNING.get(e["skill"], []):
                out.append({"skill": e["skill"], "task": name, "hours": hours, "result": result,
                            "resources": res, "kind": e["kind"]})
        return out

    @staticmethod
    def draft_v1(tasks: list[dict], weeks: int) -> dict:
        """Первый черновик «в лоб»: первая задача каждого навыка стартует в неделе 1, остальное по одной."""
        plan = {w: [] for w in range(1, weeks + 1)}
        first, rest, seen = [], [], set()
        for t in tasks:
            (rest if t["skill"] in seen else first).append(t)
            seen.add(t["skill"])
        for t in first:
            plan[1].append({**t, "spent": t["hours"], "part": False})
        w = 2
        for t in rest:
            plan[min(w, weeks)].append({**t, "spent": t["hours"], "part": False})
            w += 1
        return plan

    @staticmethod
    def pack(tasks: list[dict], hours: int, weeks: int):
        """Реалистичная версия: заполняем недели по порядку, не превышая часы в неделю."""
        plan = {w: [] for w in range(1, weeks + 1)}
        left = {w: hours for w in plan}
        deferred, w = [], 1
        for t in tasks:
            need = t["hours"]
            while need > 0 and w <= weeks:
                give = min(need, left[w])
                if give > 0:
                    plan[w].append({**t, "spent": give, "part": give < t["hours"]})
                    left[w] -= give
                    need -= give
                if left[w] == 0:
                    w += 1
            if need > 0:
                deferred.append({**t, "hours": need})
        return plan, deferred

    def act(self, ctx: dict, model, feedback=None) -> dict:
        hours, weeks = ctx["hours"], ctx["weeks"]
        tasks = self.tasks_from_gaps(ctx["gaps"]["gaps"])
        if feedback is None:
            plan, deferred, version = self.draft_v1(tasks, weeks), [], "v1 (черновик)"
        else:
            plan, deferred = self.pack(tasks, hours, weeks)
            version = "v2 (учтены замечания Критика)"
        L = [f"# Агент обучения: план развития навыков, вариант {version}", "",
             f"Бюджет времени: {hours} ч в неделю, горизонт {weeks} нед. Задачи идут по приоритету: "
             "сначала критичные пробелы из требований лучших вакансий, потом слабые места из самооценки.", ""]
        for w, items in plan.items():
            tot = sum(i["spent"] for i in items)
            L += [f"## Неделя {w} ({tot} ч из {hours})", ""]
            for i in items:
                part = " (часть задачи)" if i["part"] else ""
                L.append(f"- [{i['skill']}] {i['task']}{part}: {i['spent']} ч. Результат: {i['result']}. "
                         f"Ресурсы: {i['resources']}.")
            if not items:
                L.append("- свободная неделя: закрепление и повтор")
            L.append("")
        if deferred:
            L += ["## Отложено на следующий месяц", ""]
            L += [f"- [{d['skill']}] {d['task']}: {d['hours']} ч" for d in deferred] + [""]
        L.append("Названия сайтов и книг даны как ориентир, проверьте их актуальность и доступность.")
        text = self.with_comment("\n".join(L), model,
                                 "План: " + "; ".join(f"{t['skill']}: {t['task']}" for t in tasks[:5]))
        return {"text": text, "plan": plan, "deferred": deferred, "hours": hours, "weeks": weeks,
                "tasks": tasks, "version": version}
