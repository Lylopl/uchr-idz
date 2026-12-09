"""Сопроводительное письмо под вакансию.

Режим 1 (по умолчанию): шаблонный движок. Работает без интернета и без ключей.
Режим 2 (необязательный): LLM (Yandex, OpenAI или Ollama, см. core/models.py), как в шаблоне
преподавателя с OpenAI (generate_letter). Если LLM ответил плохо (длинное тире, выдуманные
достижения, пустой текст) или недоступен, берём шаблон.
"""
from __future__ import annotations

import hashlib
import re

import prompts
from core.guard import check_text
from core.models import ChatMessage
from core.profile import CANDIDATE, SKILL_INFO, Profile

MAX_LETTER_LEN = 1400


def _pick(options: list[str], key: str, salt: str) -> str:
    """Выбирает вариант фразы детерминированно (по id вакансии), чтобы письма не были одинаковыми."""
    h = int(hashlib.md5((key + salt).encode()).hexdigest(), 16)
    return options[h % len(options)]


def _first_task(desc: str) -> str:
    """Достаёт первую задачу из блока «Задачи:» (для фразы «зацепила задача»)."""
    m = re.search(r"задачи\s*:\s*(.+?)(?:\.\s|\n|$)", desc, flags=re.I | re.S)
    snippet = m.group(1) if m else re.split(r"(?<=[.!?])\s", desc.strip())[0]
    snippet = re.split(r",\s|;", snippet)[0].strip().rstrip(".")
    snippet = snippet[:90].rstrip()
    return snippet[:1].lower() + snippet[1:] if snippet else ""


def _join_ru(items: list[str]) -> str:
    if len(items) <= 1:
        return "".join(items)
    return ", ".join(items[:-1]) + " и " + items[-1]


def _strengths(sc: dict, profile: Profile) -> tuple[list[str], list[str]]:
    """До 2 фактов со стажировок и до 1 факта из учёбы, сначала самые нужные вакансии."""
    order = sorted(sc["matched"], key=lambda s: (-sc["found"].get(s, 1), -profile.level(s)))
    have = [s for s in order if SKILL_INFO[s]["evidence"]]
    intern = [SKILL_INFO[s]["evidence"] for s in have if SKILL_INFO[s]["src"] == "intern"][:2]
    study = [SKILL_INFO[s]["evidence"] for s in have if SKILL_INFO[s]["src"] == "study"][:1]
    if have and SKILL_INFO[have[0]]["src"] == "study":
        intern = intern[:1]   # если вакансия просит прежде всего «учебные» навыки, со стажировок берём один факт
    return intern, study


def template_letter(v: dict, sc: dict, profile: Profile) -> str:
    key = v["id"]
    intern, study = _strengths(sc, profile)
    gaps = [g for g in sc["gaps"] if profile.level(g) == 2][:2]
    name = CANDIDATE["name"]

    greeting = _pick(["Добрый день!", "Здравствуйте!"], key, "g")
    intro = _pick([
        f"Меня зовут {name}, я учусь на 4 курсе ЛЭТИ (Инноватика) в Санкт-Петербурге и откликаюсь на вакансию «{v['title']}».",
        f"Я {name}, студентка 4 курса ЛЭТИ (Инноватика, Санкт-Петербург), и хочу откликнуться на вакансию «{v['title']}».",
    ], key, "i")
    task = _first_task(v["description"])
    why = ""
    if task:
        why = _pick([
            f"Зацепила задача: {task}. Это направление, в котором я хочу расти.",
            f"В описании меня заинтересовало, что нужно {task}. Это как раз то, чем мне интересно заниматься.",
        ], key, "w")
        if check_text(why):   # задача звучит как недопустимое утверждение: не цитируем её
            why = ""

    exp_parts = []
    if intern:
        exp_parts.append(_pick([
            f"Мой опыт {CANDIDATE['experience_where']}: {_join_ru(intern)}.",
            f"Из практики {CANDIDATE['experience_where']}: {_join_ru(intern)}.",
        ], key, "e"))
    if study:
        exp_parts.append(f"В учёбе и проектах: {_join_ru(study)}.")

    gap = ""
    if gaps:
        names = _join_ru([g if g.isupper() else g[:1].lower() + g[1:] for g in gaps])
        names = names[:1].upper() + names[1:]
        gap = _pick([
            f"{names} пока на базовом уровне, и я целенаправленно это подтягиваю.",
            f"Честно скажу: {names} у меня пока на начальном уровне, но я системно над этим работаю.",
        ], key, "p")
    cta = _pick([
        f"Буду рада коротко созвониться и обсудить, чем могу быть полезна команде. {CANDIDATE['contacts_line']}.",
        f"Если вам подходит такой профиль, с радостью отвечу на вопросы и расскажу подробнее. {CANDIDATE['contacts_line']}.",
    ], key, "c")

    paragraphs = [greeting,
                  " ".join(x for x in [intro, why] if x),
                  " ".join(exp_parts),
                  " ".join(x for x in [gap, cta] if x),
                  f"С уважением,\n{CANDIDATE['full_name']}"]
    return "\n\n".join(p for p in paragraphs if p)


def check_letter(text: str) -> list[str]:
    """Возвращает список проблем. Пустой список значит, что письмо можно использовать."""
    problems = check_text(text, max_len=MAX_LETTER_LEN)
    if re.search(r"\[[^\]]*\]|YOUR_|{{", text):   # в письме не должно остаться заготовок вроде [Имя]
        problems.append("остался шаблонный плейсхолдер")
    return problems


def build_user_prompt(v: dict, sc: dict, profile: Profile) -> str:
    """Блок «ОБО МНЕ» + «ВАКАНСИЯ» для LLM. Только факты из профиля, без данных работодателя."""
    facts = [f"- {SKILL_INFO[s]['evidence']} (уровень {profile.level(s)} из 5)"
             for s in sc["matched"] if SKILL_INFO[s]["evidence"]]
    gaps = [f"- {g} (уровень {profile.level(g)} из 5, пробел)" for g in sc["gaps"]]
    return ("ОБО МНЕ:\n"
            f"Имя: {CANDIDATE['name']}\nУчёба: {CANDIDATE['education']}\nГород: {CANDIDATE['city']}\n"
            f"Опыт: {CANDIDATE['experience_where']}\nФакты:\n" + "\n".join(facts) +
            "\nПробелы:\n" + ("\n".join(gaps) or "- нет") +
            f"\n\nВАКАНСИЯ:\nНазвание: {v['title']}\nКомпания: {v['company']}\nОписание: {v['description'][:2500]}")


def make_letter(v: dict, sc: dict, profile: Profile, model) -> tuple[str, str, list[str]]:
    """Возвращает (текст, источник, заметки). Источник: «шаблон» или «LLM:<вид модели>»."""
    notes: list[str] = []
    if getattr(model, "kind", "offline") != "offline":
        try:
            msgs = [ChatMessage("system", prompts.LETTER_SYSTEM),
                    ChatMessage("user", build_user_prompt(v, sc, profile))]
            text = model.generate(msgs).content.strip()
            problems = check_letter(text)
            if not problems:
                return text, f"LLM:{model.kind}", notes
            notes.append("ответ LLM отклонён проверкой: " + "; ".join(problems))
        except Exception as e:   # сеть, ключ, формат ответа
            notes.append(f"ошибка LLM ({type(e).__name__}), использован шаблон")
    text = template_letter(v, sc, profile)
    problems = check_letter(text)
    if problems:             # защита от ошибок в самом шаблоне
        notes.append("шаблонное письмо не прошло проверку: " + "; ".join(problems))
    return text, "шаблон", notes
