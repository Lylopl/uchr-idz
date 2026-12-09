"""Разбор вакансии и оценка соответствия профилю (0-100) по понятным правилам.

Из чего складывается оценка:
  навыки   до 60 баллов  (какие навыки из вакансии есть у кандидата и на каком уровне)
  роль     до 20 баллов  (насколько название похоже на целевые роли)
  уровень  до 10 баллов  (junior / нужен ли опыт)
  место    до 10 баллов  (Санкт-Петербург или удалённо)
Плюс «стоп-факторы»: senior в названии, опыт 3+ лет, зарплата ниже порога, компания из чёрного списка.

Этим модулем пользуются обе части проекта: Карьерный агент (мультиагентная система)
и Агент откликов (рассылка). Правила в одном месте, поэтому оценки везде совпадают.
"""
from __future__ import annotations

import re

import config
from core.profile import SKILL_INFO, Profile

ROLE_TABLE = [  # (регулярка в названии, баллы)
    (r"junior product|product manager|менеджер продукт|продакт|руководитель продукт", 20),
    (r"системн\w+ аналитик|продуктов\w+ аналитик|бизнес-аналитик|аналитик", 18),
    (r"project manager|менеджер проект|координатор|руководител\w+ проект|помощник руководителя", 15),
    (r"стажёр|стажер|intern|менеджер по развитию", 12),
]


def split_sections(desc: str) -> dict:
    """Делит описание на задачи, требования и «будет плюсом» (по словам-заголовкам)."""
    out = {"tasks": "", "requirements": "", "nice": ""}
    m = re.search(r"задачи\s*:(.*?)(?=требовани\w*\s*:|будет плюсом|$)", desc, flags=re.S | re.I)
    if m:
        out["tasks"] = m.group(1).strip()
    m = re.search(r"требовани\w*\s*:(.*?)(?=будет плюсом|условия|опыт\b|$)", desc, flags=re.S | re.I)
    if m:
        out["requirements"] = m.group(1).strip()
    m = re.search(r"будет плюсом\s*:(.*?)(?=опыт\b|условия|$)", desc, flags=re.S | re.I)
    if m:
        out["nice"] = m.group(1).strip()
    return out


def find_required_skills(text: str) -> dict[str, int]:
    """Возвращает {навык: вес}. Вес 2, если навык назван в «Требованиях», иначе 1."""
    low = text.lower()
    req = split_sections(text)["requirements"].lower()
    low = re.sub(r"(требовани\w*|задачи|условия)\s*:", " ", low)  # заголовки не считаются навыками
    found: dict[str, int] = {}
    for skill, info in SKILL_INFO.items():
        for p in info["patterns"]:
            if p in low:
                found[skill] = 2 if p in req else 1
                break
    return found


def min_years(text: str) -> int | None:
    """Сколько лет опыта просят. 0: опыт не нужен. None: не указано."""
    low = text.lower()
    if re.search(r"опыт не (обязателен|требуется|нужен)|без опыта|от 0", low):
        return 0
    m = re.search(r"(?:опыт\w*[^.\d]{0,25}?от|от)\s*(\d+)\s*(?:\+)?\s*(?:лет|года|год)", low)
    if m:
        return int(m.group(1))
    m = re.search(r"(\d+)\+?\s*(?:лет|года|год)", low)
    return int(m.group(1)) if m else None


def analyze_vacancy(v: dict) -> dict:
    """Разбор вакансии: разделы текста, навыки с весами, требуемый опыт."""
    text = f"{v['title']} {v['description']}"
    return {"sections": split_sections(v["description"]), "skills": find_required_skills(text),
            "years": min_years(text)}


def score_vacancy(v: dict, profile: Profile) -> dict:
    an = analyze_vacancy(v)
    found, yrs = an["skills"], an["years"]
    text = f"{v['title']} {v['description']}"

    # 1. Навыки (60)
    if found:
        total_w = sum(found.values())
        got = sum(w * profile.level(s) / 5 for s, w in found.items())
        skill_pts = 60 * got / total_w
    else:
        skill_pts = 20  # вакансия без явных навыков: нейтрально-низкая оценка
    matched = [s for s in found if profile.level(s) >= 3]
    gaps = [s for s in found if profile.level(s) <= 2]

    # 2. Роль (20)
    role_pts = 5
    for pat, pts in ROLE_TABLE:
        if re.search(pat, v["title"].lower()):
            role_pts = pts
            break

    # 3. Уровень (10)
    low = text.lower()
    if yrs is None:
        level_pts = 6 if ("junior" in low or "начинающ" in low or "студент" in low) else 5
    elif yrs == 0:
        level_pts = 10
    elif yrs <= config.MAX_YEARS_OK:
        level_pts = 6 if yrs <= 1 else 3
    else:
        level_pts = 0

    # 4. Место (10)
    place = (v["city"] + " " + v["format"]).lower()
    if "удал" in place:
        place_pts = 10
    elif "санкт" in place or "спб" in place:
        place_pts = 9 if "офис" in v["format"].lower() else 10
    else:
        place_pts = 0

    # Стоп-факторы
    stops = []
    for kw in config.SKIP_KEYWORDS:
        if kw in v["title"].lower():
            stops.append(f"в названии «{kw}»")
    if yrs is not None and yrs > config.MAX_YEARS_OK:
        stops.append(f"нужен опыт от {yrs} лет")
    if v["salary_to"] and v["salary_to"] < config.MIN_SALARY:
        stops.append(f"зарплата до {v['salary_to']:,} ниже порога {config.MIN_SALARY:,}".replace(",", " "))
    if any(b.lower() in v["company"].lower() for b in config.BLACKLIST_COMPANIES):
        stops.append("компания в чёрном списке")
    if place_pts == 0:
        stops.append("другой город без удалёнки")

    score = round(skill_pts + role_pts + level_pts + place_pts)
    if stops:
        verdict = "пропустить"
    elif score >= config.STRONG_SCORE:
        verdict = "подходит"
    elif score >= config.MIN_SCORE_TO_APPLY:
        verdict = "можно откликнуться (есть пробелы)"
    else:
        verdict = "пропустить"

    return {"id": v["id"], "title": v["title"], "company": v["company"], "email": v["email"],
            "url": v["url"], "score": score,
            "parts": {"навыки": round(skill_pts), "роль": role_pts, "уровень": level_pts, "место": place_pts},
            "found": found, "matched": matched, "gaps": gaps, "years": yrs, "stops": stops,
            "verdict": verdict, "sections": an["sections"], "format": v["format"],
            "salary": f"{v['salary_from'] or '?'}-{v['salary_to'] or '?'}"}


def is_ok(sc: dict, min_score: int | None = None) -> bool:
    """Годится ли вакансия для отклика: нет стоп-факторов и оценка не ниже порога."""
    return sc["verdict"] != "пропустить" and sc["score"] >= (min_score if min_score is not None
                                                             else config.MIN_SCORE_TO_APPLY)
