#!/usr/bin/env python3
"""Обе части подряд: сначала агент откликов (часть 1), потом мультиагентная система (часть 2). Только dry-run."""
import sys

from otkliki.cli import main as part1
from run_multiagent import main as part2

if __name__ == "__main__":
    print("=" * 70 + "\nЧАСТЬ 1. Агент откликов\n" + "=" * 70)
    part1(["--fresh-log"])
    print("\n" + "=" * 70 + "\nЧАСТЬ 2. Мультиагентная система\n" + "=" * 70)
    sys.exit(part2([]))
