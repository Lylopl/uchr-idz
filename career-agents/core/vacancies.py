"""Загрузка вакансий: CSV, JSON или просто вставленный текст."""
from __future__ import annotations

import csv
import json
import re
from pathlib import Path

FIELDS = ["id", "title", "company", "city", "format", "salary_from", "salary_to",
          "email", "url", "description"]


def _to_int(x) -> int | None:
    if x in (None, "", "null"):
        return None
    digits = re.sub(r"[^\d]", "", str(x))
    return int(digits) if digits else None


def _normalize(raw: dict, idx: int) -> dict:
    v = {k: (raw.get(k) or "").strip() if isinstance(raw.get(k), str) else raw.get(k) for k in FIELDS}
    v["id"] = str(v.get("id") or f"V{idx:02d}")
    v["salary_from"] = _to_int(raw.get("salary_from"))
    v["salary_to"] = _to_int(raw.get("salary_to"))
    for k in ("title", "company", "city", "format", "email", "url", "description"):
        v[k] = v.get(k) or ""
    return v


def load_csv(path: Path) -> list[dict]:
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f, delimiter=";"))
    return [_normalize(r, i + 1) for i, r in enumerate(rows)]


def load_json(path: Path) -> list[dict]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if isinstance(data, dict):
        data = data.get("vacancies", [])
    return [_normalize(r, i + 1) for i, r in enumerate(data)]


_HEADER = {
    "название": "title", "должность": "title", "компания": "company", "город": "city",
    "формат": "format", "email": "email", "почта": "email", "ссылка": "url",
}


def parse_pasted(text: str) -> list[dict]:
    """Разбирает вставленный текст. Вакансии разделяются строкой из трёх дефисов (---).

    Внутри блока первые строки вида «Название: ...», «Компания: ...», «Зарплата: 90000-120000»
    считаются заголовком, всё остальное описанием. Если заголовков нет,
    название берётся из первой строки.
    """
    out = []
    blocks = [b.strip() for b in re.split(r"^\s*---+\s*$", text, flags=re.M) if b.strip()]
    for i, block in enumerate(blocks, 1):
        raw: dict = {"id": f"P{i:02d}"}
        body = []
        for line in block.splitlines():
            m = re.match(r"^\s*([А-Яа-яA-Za-z]+)\s*:\s*(.+)$", line)
            key = m.group(1).lower() if m else ""
            if m and key in _HEADER:
                raw[_HEADER[key]] = m.group(2).strip()
            elif m and key == "зарплата":
                nums = re.findall(r"\d[\d\s]*", m.group(2))
                nums = [re.sub(r"\s", "", n) for n in nums if n.strip()]
                if nums:
                    raw["salary_from"] = nums[0]
                    raw["salary_to"] = nums[-1]
            else:
                body.append(line)
        if not raw.get("title"):
            first = next((l for l in body if l.strip()), "Вакансия")
            raw["title"] = first.strip()
        raw["description"] = "\n".join(body).strip()
        out.append(_normalize(raw, i))
    return out


def load_any(path: str) -> list[dict]:
    p = Path(path)
    suffix = p.suffix.lower()
    if suffix == ".csv":
        return load_csv(p)
    if suffix == ".json":
        return load_json(p)
    return parse_pasted(p.read_text(encoding="utf-8"))
