"""Профиль кандидата и словарь навыков.

Уровни навыков (1-5, самооценка) лежат в data/input.txt, как input.txt в шаблоне преподавателя.
Здесь: класс Profile, разбор input.txt и описание навыков (как навык выглядит в тексте вакансии
и что Елизавета может честно сказать о себе).

Сведения о работодателе по стажировке обобщены: «B2B IT-компания». Названий продуктов,
клиентов и цифр здесь нет и быть не должно.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

CANDIDATE = {
    "name": "Елизавета",
    "full_name": "Елизавета Ведина",
    "education": "4 курс СПбГЭТУ «ЛЭТИ», направление «Инноватика»",
    "city": "Санкт-Петербург",
    "experience_where": "на стажировках инженером-стажёром в B2B IT-компании",
    "contacts_line": "Резюме и портфолио пришлю по запросу",
}

# src: intern = подтверждено на стажировках, study = учебные проекты.
# patterns: по каким корням слов навык находится в тексте вакансии (регистр не важен).
# evidence: честная формулировка для резюме и письма (пусто, если сильной стороной это не назвать).
SKILL_INFO = {
    "Анализ рынка и конкурентов": {
        "src": "intern",
        "patterns": ["конкурент", "анализ рынка", "рынк", "маркетингов", "исследован"],
        "evidence": "сравнительный анализ решений и конкурентов"},
    "Работа с требованиями (RFI/RFP)": {
        "src": "intern",
        "patterns": ["требовани", "rfi", "rfp", "user stor", "пользовательских истор", "заказчик"],
        "evidence": "структурирование требований заказчиков в формате RFI/RFP"},
    "Документация": {
        "src": "intern",
        "patterns": ["документац", "руководств", "спецификац", "confluence", "регламент"],
        "evidence": "подготовка продуктовых материалов и руководств"},
    "B2B IT-продукты": {
        "src": "intern",
        "patterns": ["b2b", "saas", "телеком", "it-продукт", "облачн"],
        "evidence": "работа с B2B IT-продуктами и их описанием"},
    "Коммуникация и координация": {
        "src": "study",
        "patterns": ["коммуникац", "координац", "взаимодейств", "стейкхолдер", "переговор"],
        "evidence": "координация участников и организация мероприятий"},
    "Английский для документации": {
        "src": "intern",
        "patterns": ["английск", "english"],
        "evidence": "чтение и подготовка документации на английском"},
    "Управление проектами и задачами": {
        "src": "study",
        "patterns": ["проект", "jira", "agile", "scrum", "kanban", "срок", "backlog", "бэклог"],
        "evidence": "ведение учебных проектов с планом и сроками"},
    "Моделирование процессов": {
        "src": "study",
        "patterns": ["bpmn", "uml", "процесс", "моделирован", "диаграмм"],
        "evidence": "моделирование процессов в BPMN на учебных кейсах"},
    "SQL": {"src": "study", "patterns": ["sql", "баз данных", "базами данных"], "evidence": ""},
    "Продуктовые метрики": {
        "src": "study", "patterns": ["метрик", "a/b", "ab-тест", "воронк", "kpi", "когорт"], "evidence": ""},
    "Discovery и интервью": {
        "src": "study",
        "patterns": ["custdev", "кастдев", "интервью", "discovery", "дискавери", "исследование пользовател"],
        "evidence": ""},
    "Python": {"src": "study", "patterns": ["python", "pandas"], "evidence": ""},
    "BI-инструменты": {
        "src": "study", "patterns": ["power bi", "tableau", "datalens", "superset"], "evidence": ""},
}


@dataclass(frozen=True)
class Profile:
    name: str
    skills: dict          # {"SQL": 2, ...} уровни 1-5, самооценка
    interests: str
    goal: str
    experience: str
    hours_per_week: int

    def level(self, skill: str) -> int:
        return self.skills.get(skill, 1)


def parse_input_txt(path) -> Profile:
    """Читает строки вида «Ключ: значение» (аналог parse_input_txt и Profile из шаблона преподавателя).

    Навыки записаны через «;» как «Название 4/5».
    """
    raw = Path(path).read_text(encoding="utf-8")
    fields: dict[str, str] = {}
    key = None
    for line in raw.splitlines():
        m = re.match(r"^\s*([А-Яа-яЁё ]+?)\s*:\s*(.*)$", line)
        if m:
            key = m.group(1).strip().lower()
            fields[key] = m.group(2).strip()
        elif key and line.strip():
            fields[key] += " " + line.strip()
    skills = {}
    for part in fields.get("компетенции", "").split(";"):
        m = re.match(r"^\s*(.+?)\s+(\d)\s*/\s*5\s*$", part)
        if m:
            skills[m.group(1).strip()] = int(m.group(2))
    hours = re.search(r"\d+", fields.get("часов в неделю", "6"))
    return Profile(
        name=fields.get("имя", CANDIDATE["name"]),
        skills=skills,
        interests=fields.get("интересы", ""),
        goal=fields.get("цель", ""),
        experience=fields.get("опыт", ""),
        hours_per_week=int(hours.group()) if hours else 6,
    )
