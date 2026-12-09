"""Координатор: понимает запрос, раздаёт задачи агентам, гоняет круги «Критик → исправление», собирает итог."""
from __future__ import annotations

import json
import re
from datetime import date
from pathlib import Path

import config
import prompts
from agents.base import Agent, Bus
from agents.career import CareerAgent
from agents.critic import CriticAgent
from agents.gaps import GapsAgent
from agents.interviewer import InterviewerAgent
from agents.learning import LearningAgent
from agents.otkliki import OtklikiAgent

COORD = "Координатор"


def parse_request(text: str) -> dict:
    """Координатор понимает запрос по ключевым словам (без LLM)."""
    low = text.lower()
    hours = re.search(r"(\d+)\s*(?:час|ч\b)", low)
    wk = re.search(r"(\d+)\s*недел", low)
    weeks = int(wk.group(1)) if wk else 4
    return {
        "vacancies": bool(re.search(r"вакан|работ|резюме", low)),
        "interview": bool(re.search(r"собеседован|интервью|подготов", low)),
        "learning": bool(re.search(r"план|навык|развит|учёб|учеб|курс", low)),
        "letters": bool(re.search(r"отклик|письм|рассыл", low)),
        "hours": int(hours.group(1)) if hours else None,
        "weeks": max(1, min(weeks, 8)),
    }


def save_markdown(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def doc_preamble(title: str, agent: str, model_name: str) -> str:
    return f"<!-- {title} | агент: {agent} | модель: {model_name} | дата: {date.today().isoformat()} -->\n\n"


class Coordinator(Agent):
    name = COORD
    instructions = prompts.COORDINATOR

    def run(self, profile, request: str, vacancies: list[dict], out_dir: Path, model, echo: bool = True) -> dict:
        bus = Bus(echo=echo)
        career, gaps, learner = CareerAgent(), GapsAgent(), LearningAgent()
        interviewer, critic, otkliki = InterviewerAgent(), CriticAgent(), OtklikiAgent()

        # --- понять запрос и построить план ---
        intents = parse_request(request)
        hours = intents["hours"] or profile.hours_per_week
        ctx = {"profile": profile, "vacancies": vacancies, "hours": hours, "weeks": intents["weeks"],
               "out_dir": out_dir}
        steps = ["разбор вакансий (Карьерный агент)", "пробелы навыков", "план обучения",
                 "подготовка к собеседованию", "проверка (Критик)"]
        if intents["letters"]:
            steps.append("письма-отклики (Агент откликов, без отправки)")
        bus.send(COORD, "Все", "план", "Понял запрос. Шаги: " + "; ".join(steps) +
                 f". Бюджет времени: {hours} ч в неделю, горизонт {intents['weeks']} нед.")

        # --- Карьерный агент ---
        bus.send(COORD, career.name, "задача", f"Разбери вакансии под цель: {profile.goal}")
        ctx["career"] = career.act(ctx, model)
        top = ctx["career"]["top"]
        bus.send(career.name, COORD, "результат",
                 f"Из {len(vacancies)} вакансий подходят {len(top)}: " +
                 "; ".join(f"{r['title']} ({r['score']})" for r in top))

        # --- Агент пробелов навыков ---
        bus.send(COORD, gaps.name, "задача", "Сравни требования лучших вакансий с уровнями навыков")
        ctx["gaps"] = gaps.act(ctx, model)
        bus.send(gaps.name, COORD, "результат",
                 "Критичные пробелы: " + (", ".join(ctx["gaps"]["critical"]) or "нет"))

        # --- Агент обучения: первый черновик ---
        bus.send(COORD, learner.name, "задача", f"Составь план на {ctx['weeks']} нед. при {hours} ч в неделю")
        ctx["learning"] = learner.act(ctx, model, feedback=None)
        bus.send(learner.name, COORD, "результат", "Готов вариант " + ctx["learning"]["version"])

        # --- Агент-интервьюер ---
        bus.send(COORD, interviewer.name, "задача",
                 f"Подготовь вопросы к собеседованию на «{top[0]['title'] if top else '-'}»")
        ctx["interview"] = interviewer.act(ctx, model)
        bus.send(interviewer.name, COORD, "результат", f"Готово вопросов: {len(ctx['interview']['questions'])}")

        # --- Критик: круги проверки ---
        rounds = []
        for rnd in range(1, config.MAX_CRITIC_ROUNDS + 1):
            bus.send(COORD, critic.name, "задача", f"Проверь результаты (круг {rnd})")
            ctx["critic"] = critic.act(ctx)
            rounds.append(ctx["critic"])
            if not ctx["critic"]["issues"]:
                bus.send(critic.name, COORD, "результат", "ОДОБРЕНО: замечаний нет")
                break
            for who, text in ctx["critic"]["issues"]:
                bus.send(critic.name, COORD, "замечание", f"Для «{who}»: {text}")
                bus.send(COORD, who, "задача", "Исправь по замечанию Критика")
            for who, text in ctx["critic"]["issues"]:
                if who == learner.name:
                    ctx["learning"] = learner.act(ctx, model, feedback=text)
                    bus.send(learner.name, COORD, "результат", "Готов вариант " + ctx["learning"]["version"])
                elif who == career.name:
                    ctx["career"] = career.act(ctx, model, feedback=text)
                elif who == interviewer.name:
                    ctx["interview"] = interviewer.act(ctx, model, feedback=text)
        approved = not ctx["critic"]["issues"]

        # --- Агент откликов (только после одобрения Критика) и проверка писем ---
        if intents["letters"] and approved:
            bus.send(COORD, otkliki.name, "задача", "Напиши письма на подходящие вакансии, режим dry-run, без отправки")
            ctx["otkliki"] = otkliki.act(ctx, model)
            q = ctx["otkliki"]["queue"]
            bus.send(otkliki.name, COORD, "результат",
                     f"Писем в очереди: {len(q)}, отправлено: {ctx['otkliki']['stats']['sent']} (dry-run)")
            bus.send(COORD, critic.name, "задача", "Проверь тексты писем")
            ctx["letters_review"] = critic.review_letters(q, ctx["otkliki"]["texts"])
            lr = ctx["letters_review"]
            bus.send(critic.name, COORD, "результат",
                     f"Писем проверено: {lr['checked']}, " + ("замечаний нет" if lr["ok"] else f"замечаний: {len(lr['issues'])}"))
        elif intents["letters"]:
            bus.send(COORD, otkliki.name, "задача", "Письма не пишем: Критик не одобрил результаты")

        # --- итог и сохранение ---
        final = self.build_final(ctx, request, model, approved, len(rounds))
        bus.send(COORD, "Пользователь", "итог",
                 f"Итог собран ({'одобрено Критиком' if approved else 'есть замечания'}, кругов проверки: {len(rounds)})")
        self.save_all(out_dir, ctx, bus, rounds, final, request, model, [career, gaps, learner, interviewer, critic])
        return {"ctx": ctx, "bus": bus, "rounds": rounds, "approved": approved}

    def save_all(self, out_dir, ctx, bus, rounds, final, request, model, agents):
        career, gaps, learner, interviewer, critic = agents
        name = model.name
        save_markdown(out_dir / "01_vakansii.md", doc_preamble("Вакансии", career.name, name) + ctx["career"]["text"])
        save_markdown(out_dir / "02_probely_navykov.md", doc_preamble("Пробелы", gaps.name, name) + ctx["gaps"]["text"])
        save_markdown(out_dir / "03_plan_razvitiya.md", doc_preamble("План", learner.name, name) + ctx["learning"]["text"])
        save_markdown(out_dir / "04_sobesedovanie.md", doc_preamble("Собеседование", interviewer.name, name) + ctx["interview"]["text"])
        save_markdown(out_dir / "05_kritik.md", doc_preamble("Проверка", critic.name, name) +
                      "\n\n---\n\n".join(f"Круг {i}\n\n" + r["text"] for i, r in enumerate(rounds, 1)))
        if "otkliki" in ctx:
            save_markdown(out_dir / "06_otkliki.md", doc_preamble("Отклики", OtklikiAgent.name, name) + ctx["otkliki"]["text"])
        save_markdown(out_dir / "itog.md", final)
        save_markdown(out_dir / "transcript.md", self.render_transcript(bus, request, name))
        (out_dir / "transcript.json").write_text(
            json.dumps([m.__dict__ for m in bus.log], ensure_ascii=False, indent=2), encoding="utf-8")

    @staticmethod
    def build_final(ctx, request, model, approved, rounds) -> str:
        top, plan = ctx["career"]["top"], ctx["learning"]
        L = ["# Итог мультиагентной системы", "", f"Запрос: «{request.strip()}»", "",
             f"Статус проверки: {'**одобрено Критиком**' if approved else '**есть замечания**'}, кругов проверки: {rounds}.", "",
             "## 1. Куда откликаться", ""]
        for r in top:
            L.append(f"- **{r['title']}**, {r['company'].split(' (')[0]}: оценка {r['score']}/100, {r['verdict']}.")
        L += ["", f"Заголовок резюме: {ctx['career']['headline']}", "",
              "## 2. Пробелы навыков", "",
              "Критичные: " + (", ".join(ctx["gaps"]["critical"]) or "нет") + ".", "",
              "## 3. К собеседованию", "",
              f"Подготовлено {len(ctx['interview']['questions'])} вопросов с подсказками "
              "(файл `04_sobesedovanie.md`). Пробелы называем прямо и показываем, как их закрываем.", "",
              "## 4. План на ближайшие недели", ""]
        w1 = plan["plan"].get(1, [])
        L += ["Неделя 1: " + "; ".join(f"{i['task']} ({i['spent']} ч)" for i in w1) if w1 else "Неделя 1: свободная", ""]
        if plan["deferred"]:
            L += ["Отложено: " + ", ".join(sorted({d["skill"] for d in plan["deferred"]})) + ".", ""]
        if "otkliki" in ctx:
            q = ctx["otkliki"]["queue"]
            L += ["## 5. Письма-отклики (Агент откликов)", "",
                  f"Написано писем: {len(q)}, проверено Критиком, отправлено: 0 (dry-run). Файлы: `otkliki/letters/`.", ""]
        L += ["## Ограничения", "",
              "- Вакансии демонстрационные (вымышленные), реальных откликов система не делает.",
              "- Оценки и планы строятся по правилам и самооценке навыков: это учебный инструмент, решение остаётся за человеком.",
              f"- Модель: {model.name}."]
        return "\n".join(L) + "\n"

    @staticmethod
    def render_transcript(bus: Bus, request: str, model_name: str) -> str:
        L = ["# Транскрипт работы агентов", "", f"Модель: {model_name}. Дата: {date.today().isoformat()}.", "",
             f"**Запрос пользователя:** {request.strip()}", ""]
        for i, m in enumerate(bus.log, 1):
            L.append(f"{i}. **{m.sender} → {m.receiver}** ({m.kind}): {m.text.strip().splitlines()[0]}")
        return "\n".join(L) + "\n"
