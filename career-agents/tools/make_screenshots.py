#!/usr/bin/env python3
"""Запускает демо-команды и рисует «скриншоты терминала» в screenshots/*.png (нужен Pillow).

    python tools/make_screenshots.py

Команды выполняются по-настоящему, картинка собирается из их реального вывода.
Заодно обновляются примеры результатов в output/.
"""
from __future__ import annotations

import math
import os
import shutil
import subprocess
import sys
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
COLS = 118
BG, FG, DIM, GREEN, BLUE, RED, BAR = "#0f1b2d", "#dbe6f5", "#7f93ad", "#6fd08c", "#5fb0ff", "#ff7b7b", "#1c2b45"


def run(cmd: str) -> str:
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONDONTWRITEBYTECODE": "1"}
    p = subprocess.run(cmd, shell=True, cwd=ROOT, env=env, capture_output=True, text=True)
    return (p.stdout + p.stderr).rstrip("\n")


def color_for(line: str) -> str:
    low = line.lstrip()
    if low.startswith(("x ", "ОТКАЗ")) or "ОТКАЗ" in line or "FAIL" in line:
        return RED
    if low.startswith(("+ ", "OK", "Ran ")) or "ОДОБРЕНО" in line or "Готово" in line:
        return GREEN
    if low.startswith("[") and "→" in line:
        return BLUE
    if low.startswith(("#", "$")):
        return FG
    return FG


def render(title: str, cmd: str, output: str, path: Path, max_lines: int | None = None) -> None:
    lines: list[tuple[str, str]] = [(w, GREEN) for w in textwrap.wrap(f"$ {cmd}", COLS, subsequent_indent="    ")]
    for raw in output.splitlines():
        wrapped = textwrap.wrap(raw, COLS, replace_whitespace=False, drop_whitespace=False,
                                subsequent_indent="    ") or [""]
        for w in wrapped:
            lines.append((w, color_for(raw)))
    if max_lines and len(lines) > max_lines:
        lines = lines[:max_lines] + [("... (вывод сокращён для скриншота)", DIM)]
    font, fontb = ImageFont.truetype(FONT, 16), ImageFont.truetype(FONT_B, 16)
    cw = math.ceil(font.getlength("M"))
    lh, pad, bar = 24, 22, 38
    w, h = cw * (COLS + 4) + pad * 2, bar + pad * 2 + lh * len(lines)
    img = Image.new("RGB", (w, h), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, bar], fill=BAR)
    for i, c in enumerate(["#ff5f56", "#ffbd2e", "#27c93f"]):
        d.ellipse([16 + i * 22, 12, 28 + i * 22, 24], fill=c)
    d.text((w // 2 - len(title) * cw // 2, 9), title, font=font, fill=DIM)
    y = bar + pad
    for text, col in lines:
        d.text((pad, y), text, font=fontb if col == GREEN and text.startswith(("$ ", "    ")) and y < bar + pad + lh * 3 else font, fill=col)
        y += lh
    img.save(path)
    print("сохранено:", path.relative_to(ROOT), f"({w}x{h})")


def main() -> int:
    SHOTS.mkdir(exist_ok=True)
    for d in ("otkliki", "otkliki_confirm_demo", "multiagent"):
        shutil.rmtree(ROOT / "output" / d, ignore_errors=True)

    shots = [
        ("01_otkliki_dry_run.png", "Часть 1: агент откликов, dry-run",
         "python run_otkliki.py --fresh-log", None),
        ("02_otkliki_letter_and_log.png", "Часть 1: письмо и журнал рассылки",
         "cat output/otkliki/letters/01_*.txt && echo && cut -d';' -f1,2,5,6 output/otkliki/mailing_log.csv", None),
        ("03_otkliki_confirm_refused.png", "Часть 1: --confirm без настройки отправки: отказ",
         "python run_otkliki.py --confirm --fresh-log --out output/otkliki_confirm_demo", None),
        ("04_multiagent_run.png", "Часть 2: мультиагентная система, диалог агентов",
         "python run_multiagent.py", None),
        ("05_multiagent_gaps_critic.png", "Часть 2: пробелы навыков, замечание Критика и исправленный план",
         "sed -n 7,16p output/multiagent/02_probely_navykov.md && echo && grep -E 'Круг|Вердикт|Для «' output/multiagent/05_kritik.md "
         "&& echo && grep -E '^## Неделя' output/multiagent/03_plan_razvitiya.md", None),
        ("06_tests.png", "Тесты: ничего не отправляется без подтверждения",
         "python -m unittest discover -s tests -v 2>&1", None),
    ]
    for fname, title, cmd, ml in shots:
        out = run(cmd.replace("python ", f"{sys.executable} ", 1) if cmd.startswith("python ") else cmd)
        out = out.replace(str(ROOT) + "/", "")
        shown = cmd.replace("python3 ", "python ")
        render(title, shown, out, SHOTS / fname, ml)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
