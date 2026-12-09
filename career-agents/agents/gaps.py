"""Агент пробелов навыков: сравнивает требования лучших вакансий с уровнями навыков кандидата."""
from __future__ import annotations

import prompts
from agents.base import Agent


class GapsAgent(Agent):
    name = "Агент пробелов навыков"
    instructions = prompts.GAPS

    def act(self, ctx: dict, model, feedback=None) -> dict:
        profile, top = ctx["profile"], ctx["career"]["top"]
        table: dict[str, dict] = {}
        for r in top:
            for skill, weight in r["found"].items():
                e = table.setdefault(skill, {"skill": skill, "level": profile.level(skill), "demand": 0,
                                             "max_weight": 0, "vacancies": []})
                e["demand"] += weight
                e["max_weight"] = max(e["max_weight"], weight)   # 2: навык стоит в «Требованиях» хотя бы раз
                e["vacancies"].append(r["id"])
        for e in table.values():
            if e["level"] >= 4:
                e["kind"] = "сильная сторона"
            elif e["level"] == 3:
                e["kind"] = "подтянуть"
            else:
                e["kind"] = "критичный пробел" if e["max_weight"] == 2 else "желательный пробел"
        # навыки уровня 1-2 из самооценки, которые не попали в топ-вакансии, остаются в списке как «на будущее»
        for skill, lvl in profile.skills.items():
            if lvl <= 2 and skill not in table:
                table[skill] = {"skill": skill, "level": lvl, "kind": "на будущее", "demand": 0,
                                "max_weight": 0, "vacancies": []}
        order = {"критичный пробел": 0, "желательный пробел": 1, "подтянуть": 2, "на будущее": 3, "сильная сторона": 4}
        rows = sorted(table.values(), key=lambda e: (order[e["kind"]], -e["demand"], e["level"]))
        gaps = [e for e in rows if e["kind"] in ("критичный пробел", "желательный пробел", "подтянуть", "на будущее")]

        L = ["# Агент пробелов навыков", "",
             f"Сравнение требований {len(top)} лучших вакансий с самооценкой навыков (уровни 1-5).", "",
             "| Навык | Ваш уровень | Спрос в вакансиях | Вывод |", "|---|---|---|---|"]
        for e in rows:
            L.append(f"| {e['skill']} | {e['level']}/5 | {e['demand'] or '-'} | {e['kind']} |")
        crit = [e["skill"] for e in rows if e["kind"] == "критичный пробел"]
        L += ["", ("Критичные пробелы: " + ", ".join(crit) + ". Их закрываем в первую очередь.") if crit
              else "Критичных пробелов нет."]
        text = self.with_comment("\n".join(L), model, "Пробелы: " + "; ".join(f"{e['skill']} ({e['kind']})" for e in gaps[:6]))
        return {"text": text, "rows": rows, "gaps": gaps, "critical": crit}
