"""Тесты (стандартная библиотека, без pytest): python -m unittest discover -s tests -v

Проверяют главное: офлайн-режим, оценку вакансий, проверку писем, и самое важное,
что без подтверждения ничего не отправляется.
"""
import contextlib
import csv
import io
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import config  # noqa: E402
from agents.coordinator import Coordinator, parse_request  # noqa: E402
from core import vacancies  # noqa: E402
from core.guard import check_text  # noqa: E402
from core.models import OfflineModel, pick_model  # noqa: E402
from core.profile import parse_input_txt  # noqa: E402
from core.scoring import is_ok, min_years, score_vacancy  # noqa: E402
from otkliki import mailer, pipeline  # noqa: E402
from otkliki.letters import check_letter, make_letter  # noqa: E402

PROFILE = parse_input_txt(ROOT / "data" / "input.txt")
VAC = vacancies.load_any(str(ROOT / "data" / "vacancies_demo.json"))


class Scoring(unittest.TestCase):
    def test_five_demo_vacancies(self):
        self.assertEqual(len(VAC), 5)

    def test_senior_is_skipped(self):
        sc = {v["id"]: score_vacancy(v, PROFILE) for v in VAC}
        self.assertEqual(sc["D4"]["verdict"], "пропустить")
        self.assertTrue(any("senior" in s for s in sc["D4"]["stops"]))
        self.assertTrue(is_ok(sc["D1"]))

    def test_years(self):
        self.assertEqual(min_years("Опыт не обязателен"), 0)
        self.assertEqual(min_years("опыт от 5 лет"), 5)
        self.assertIsNone(min_years("без указания"))

    def test_gap_skill_is_not_strength(self):
        sc = score_vacancy(VAC[0], PROFILE)
        self.assertIn("SQL", sc["gaps"])
        self.assertNotIn("SQL", sc["matched"])


class Letters(unittest.TestCase):
    def test_template_letters_pass_check(self):
        for v in VAC:
            sc = score_vacancy(v, PROFILE)
            text, source, notes = make_letter(v, sc, PROFILE, OfflineModel())
            self.assertEqual(source, "шаблон")
            self.assertEqual(check_letter(text), [], (v["id"], notes))

    def test_check_catches_bad_text(self):
        self.assertTrue(check_text("Я увеличила выручку — на 30%"))
        # Список запрещённых названий подгружается из локального файла, в тесте подменяем его примером.
        with mock.patch.object(config, "BANNED_INTERNAL", ["пример-работодателя"]):
            self.assertTrue(check_text("Работала в компании пример-работодателя"))
        self.assertTrue(check_letter("Здравствуйте, [Имя]!"))

    def test_gap_is_stated_honestly(self):
        v = VAC[0]
        text, _, _ = make_letter(v, score_vacancy(v, PROFILE), PROFILE, OfflineModel())
        self.assertIn("SQL пока на базовом уровне", text)


class FakeLLM:
    kind = "fake"
    name = "fake"

    def __init__(self, reply):
        self.reply = reply

    def generate(self, messages, **kw):
        from core.models import ChatMessage
        return ChatMessage("assistant", self.reply)


class LlmMode(unittest.TestCase):
    def test_bad_llm_reply_falls_back_to_template(self):
        v = VAC[0]
        text, source, notes = make_letter(v, score_vacancy(v, PROFILE), PROFILE, FakeLLM("Я — лучший, KPI вырос"))
        self.assertEqual(source, "шаблон")
        self.assertTrue(notes)

    def test_good_llm_reply_is_used(self):
        v = VAC[0]
        _, source, _ = make_letter(v, score_vacancy(v, PROFILE), PROFILE, FakeLLM("Здравствуйте! Хочу откликнуться."))
        self.assertEqual(source, "LLM:fake")

    def test_no_keys_means_offline(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            model, note = pick_model("yandex")
            self.assertEqual(model.kind, "offline")
            self.assertTrue(note)
            self.assertEqual(pick_model("openai")[0].kind, "offline")


class Providers(unittest.TestCase):
    """Проверяем форматы запросов к Yandex и Ollama на подмене: реальных обращений в сеть нет."""

    def test_yandex_request_format(self):
        env = {"YANDEX_API_KEY": "fake", "YANDEX_FOLDER_ID": "folder1"}
        reply = {"result": {"alternatives": [{"message": {"text": "ответ"}}]}}
        with mock.patch.dict(os.environ, env, clear=True), mock.patch("core.models._post", return_value=reply) as post:
            model, _ = pick_model("yandex")
            self.assertEqual(model.kind, "yandex")
            from core.models import ChatMessage
            self.assertEqual(model.generate([ChatMessage("user", "привет")]).content, "ответ")
        url, headers, payload = post.call_args[0][:3]
        self.assertIn("llm.api.cloud.yandex.net", url)
        self.assertTrue(payload["modelUri"].startswith("gpt://folder1/"))
        self.assertEqual(headers["x-folder-id"], "folder1")

    def test_ollama_local_server(self):
        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def do_GET(self):
                self.send_response(200); self.end_headers(); self.wfile.write(b"{}")

            def do_POST(self):
                self.rfile.read(int(self.headers["Content-Length"]))
                self.send_response(200); self.end_headers()
                self.wfile.write(json.dumps({"message": {"content": "Здравствуйте! Локальный ответ."}}).encode())

        srv = HTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            with mock.patch.object(config, "OLLAMA_URL", f"http://127.0.0.1:{srv.server_port}"):
                model, note = pick_model("ollama")
                self.assertEqual(model.kind, "ollama", note)
                v = VAC[0]
                _, source, _ = make_letter(v, score_vacancy(v, PROFILE), PROFILE, model)
                self.assertEqual(source, "LLM:ollama")
        finally:
            srv.shutdown()
            srv.server_close()


class Mailing(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())

    def _run(self, **kw):
        return pipeline.run(VAC, PROFILE, OfflineModel(), self.tmp, echo=False, **kw)

    def _log(self):
        with open(self.tmp / "mailing_log.csv", encoding="utf-8-sig") as f:
            return list(csv.DictReader(f, delimiter=";"))

    def test_dry_run_sends_nothing(self):
        with mock.patch.object(mailer, "send_email") as send, mock.patch("smtplib.SMTP_SSL") as smtp:
            res = self._run()
        send.assert_not_called()
        smtp.assert_not_called()
        self.assertEqual(res["stats"]["sent"], 0)
        self.assertEqual(res["stats"]["dry_run"], 4)
        self.assertEqual({r["Статус"] for r in self._log()}, {"DRY-RUN"})
        self.assertEqual(len(list((self.tmp / "letters").glob("*.txt"))), 4)

    def test_confirm_is_refused_when_unconfigured(self):
        asked = []
        with mock.patch.dict(os.environ, {}, clear=True):
            res = self._run(confirm=True, input_fn=lambda p: asked.append(p) or "y")
        self.assertEqual(res["stats"]["sent"], 0)
        self.assertEqual(res["stats"]["refused"], 4)
        self.assertEqual(asked, [])          # даже вопроса не задаём: отправка не настроена
        self.assertEqual({r["Статус"] for r in self._log()}, {"ОТКАЗ"})

    def test_confirm_refused_even_with_smtp_env_but_disabled_constant(self):
        env = {k: "x" for k in mailer.SMTP_VARS}
        with mock.patch.dict(os.environ, env, clear=True):
            res = self._run(confirm=True, input_fn=lambda p: "y")
        self.assertEqual(res["stats"]["sent"], 0)
        self.assertEqual(res["stats"]["refused"], 4)

    def test_per_letter_confirmation_when_everything_is_enabled(self):
        # Имитация: отправка включена, SMTP задан (фиктивный), отвечаем y, n, да, пусто. Сеть не трогается.
        env = {k: "x" for k in mailer.SMTP_VARS}
        answers = iter(["y", "n", "да", ""])
        sent = []
        queue, _, _ = pipeline.prepare_queue(VAC, PROFILE, OfflineModel(), self.tmp, echo=False)
        with mock.patch.dict(os.environ, env, clear=True), mock.patch.object(config, "SENDING_ENABLED", True), \
                contextlib.redirect_stdout(io.StringIO()):
            stats = mailer.run_mailing(queue, self.tmp, confirm=True, input_fn=lambda p: next(answers),
                                       send_fn=lambda it, body: sent.append(it["id"]), sleep_fn=lambda s: None)
        self.assertEqual(stats["sent"], 2)
        self.assertEqual(stats["declined"], 2)
        self.assertEqual(len(sent), 2)
        # второй запуск: уже отправленные письма повторно не уходят
        queue2, _, _ = pipeline.prepare_queue(VAC, PROFILE, OfflineModel(), self.tmp, echo=False)
        with mock.patch.dict(os.environ, env, clear=True), mock.patch.object(config, "SENDING_ENABLED", True), \
                contextlib.redirect_stdout(io.StringIO()):
            stats2 = mailer.run_mailing(queue2, self.tmp, confirm=True, input_fn=lambda p: "y",
                                        send_fn=lambda it, body: sent.append(it["id"]), sleep_fn=lambda s: None)
        self.assertEqual(stats2["duplicates"], 2)
        self.assertEqual(len(sent), 4)

    def test_sending_is_disabled_in_repository(self):
        self.assertFalse(config.SENDING_ENABLED)


class MultiAgent(unittest.TestCase):
    def test_pipeline_offline(self):
        out = Path(tempfile.mkdtemp())
        request = (ROOT / "data" / "request.txt").read_text(encoding="utf-8")
        res = Coordinator().run(PROFILE, request, VAC, out, OfflineModel(), echo=False)
        self.assertTrue(res["approved"])
        self.assertEqual(len(res["rounds"]), 2)             # круг 1: замечание к плану, круг 2: одобрено
        names = {m.sender for m in res["bus"].log} | {m.receiver for m in res["bus"].log}
        for a in ["Координатор", "Карьерный агент", "Агент пробелов навыков", "Агент обучения",
                  "Агент-интервьюер", "Критик", "Агент откликов"]:
            self.assertIn(a, names)
        for f in ["01_vakansii.md", "02_probely_navykov.md", "03_plan_razvitiya.md", "04_sobesedovanie.md",
                  "05_kritik.md", "06_otkliki.md", "itog.md", "transcript.md", "transcript.json"]:
            self.assertTrue((out / f).exists(), f)
        self.assertEqual(res["ctx"]["otkliki"]["stats"]["sent"], 0)
        plan = res["ctx"]["learning"]["plan"]
        self.assertTrue(all(sum(i["spent"] for i in items) <= 8 for items in plan.values()))

    def test_request_without_letters_skips_otkliki_agent(self):
        out = Path(tempfile.mkdtemp())
        res = Coordinator().run(PROFILE, "Подбери вакансии и составь план развития, 6 часов в неделю",
                                VAC, out, OfflineModel(), echo=False)
        self.assertNotIn("otkliki", res["ctx"])
        self.assertEqual(res["ctx"]["hours"], 6)

    def test_parse_request(self):
        r = parse_request("Составь план на 3 недели, 5 часов в неделю, напиши письма")
        self.assertEqual((r["weeks"], r["hours"], r["letters"]), (3, 5, True))


if __name__ == "__main__":
    unittest.main()
