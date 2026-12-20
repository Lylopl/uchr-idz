(function () {
  "use strict";

  const STORAGE_KEY = "vektor_pm_trainer_v1";
  const TOPICS = window.VEKTOR_TOPICS || [];
  const TESTS = window.VEKTOR_TESTS || [];
  const CASES = window.VEKTOR_CASES || [];
  const STARS = window.VEKTOR_STAR || [];

  const TOPIC_MAP = {};
  TOPICS.forEach((t) => { TOPIC_MAP[t.id] = t.label; });

  function defaultState() {
    return {
      activeTab: "tests",
      quizAnswers: {}, // { qId: { selected: number, correct: boolean } }
      caseScores: {},  // { caseId: number }
      caseDrafts: {},  // { caseId: string }
      starDrafts: {}   // { starId: { s, t, a, r, checked?: boolean } }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed || {});
    } catch (e) {
      return defaultState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // ignore quota errors
    }
  }

  // Runtime UI state
  let currentTopicFilter = "all"; // "all" | topicId | "blitz" | "wrong"
  let currentQuizPool = TESTS.slice();
  let currentQuizIdx = 0;

  let currentCaseId = CASES[0] ? CASES[0].id : null;
  let revealedHints = new Set();
  let timerSeconds = 300;
  let timerInterval = null;

  let currentStarId = STARS[0] ? STARS[0].id : null;

  // Helpers
  const $ = (id) => document.getElementById(id);

  let toastTimer = null;
  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function countWords(text) {
    const trimmed = text.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }

  // Navigation & Tabs
  function switchTab(tabName) {
    state.activeTab = tabName;
    saveState();

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const isAct = btn.dataset.tab === tabName;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", String(isAct));
    });

    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === "panel-" + tabName);
    });

    if (tabName === "progress") {
      renderProgress();
    }
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  $("headerReadinessBtn").addEventListener("click", () => switchTab("progress"));

  // ================= METRICS / READINESS =================
  function computeMetrics() {
    const totalTests = TESTS.length;
    let answeredTests = 0;
    let correctTests = 0;
    const topicStats = {};

    TOPICS.forEach((t) => {
      topicStats[t.id] = { total: 0, answered: 0, correct: 0 };
    });

    TESTS.forEach((q) => {
      topicStats[q.topic].total += 1;
      const ans = state.quizAnswers[q.id];
      if (ans) {
        answeredTests += 1;
        topicStats[q.topic].answered += 1;
        if (ans.correct) {
          correctTests += 1;
          topicStats[q.topic].correct += 1;
        }
      }
    });

    const totalCases = CASES.length;
    const solvedCaseIds = Object.keys(state.caseScores).filter((id) => state.caseScores[id] > 0);
    const solvedCases = solvedCaseIds.length;
    const caseSum = solvedCaseIds.reduce((acc, id) => acc + (state.caseScores[id] || 0), 0);
    const casesMasteryPct = totalCases ? Math.round(caseSum / totalCases) : 0;
    const avgSolvedCase = solvedCases ? Math.round(caseSum / solvedCases) : 0;

    const totalStars = STARS.length;
    let filledStars = 0;
    STARS.forEach((st) => {
      const d = state.starDrafts[st.id];
      if (d && (d.s || "").trim().length >= 15 && (d.t || "").trim().length >= 10 && (d.a || "").trim().length >= 20 && (d.r || "").trim().length >= 15) {
        filledStars += 1;
      }
    });
    const starMasteryPct = totalStars ? Math.round((filledStars / totalStars) * 100) : 0;

    const testsMasteryPct = totalTests ? Math.round((correctTests / totalTests) * 100) : 0;
    const readiness = Math.round(testsMasteryPct * 0.4 + casesMasteryPct * 0.35 + starMasteryPct * 0.25);

    return {
      totalTests,
      answeredTests,
      correctTests,
      topicStats,
      testsMasteryPct,
      totalCases,
      solvedCases,
      casesMasteryPct,
      avgSolvedCase,
      totalStars,
      filledStars,
      starMasteryPct,
      readiness
    };
  }

  function updateGlobalCounters() {
    const m = computeMetrics();
    $("headerReadinessVal").textContent = m.readiness + "%";
    $("tabCountTests").textContent = m.answeredTests + "/" + m.totalTests;
    $("tabCountCases").textContent = m.solvedCases + "/" + m.totalCases;
    $("tabCountStar").textContent = m.filledStars + "/" + m.totalStars;

    const wrongCount = TESTS.filter((q) => state.quizAnswers[q.id] && !state.quizAnswers[q.id].correct).length;
    $("retryWrongBtn").textContent = "Повторить ошибки (" + wrongCount + ")";
    $("retryWrongBtn").disabled = wrongCount === 0;
  }

  // ================= TAB 1: TESTS =================
  function renderTopicPills() {
    const wrap = $("topicPills");
    const items = [{ id: "all", label: "Все темы (" + TESTS.length + ")" }].concat(
      TOPICS.map((t) => ({
        id: t.id,
        label: t.label
      }))
    );

    wrap.innerHTML = items.map((item) => {
      const act = currentTopicFilter === item.id ? " active" : "";
      return '<button type="button" class="filter-pill' + act + '" data-topic="' + item.id + '">' + escapeHtml(item.label) + "</button>";
    }).join("");

    wrap.querySelectorAll(".filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        setQuizFilter(btn.dataset.topic);
      });
    });
  }

  function setQuizFilter(filterId) {
    currentTopicFilter = filterId;
    if (filterId === "all") {
      currentQuizPool = TESTS.slice();
    } else if (filterId === "blitz") {
      const shuffled = TESTS.slice().sort(() => Math.random() - 0.5);
      currentQuizPool = shuffled.slice(0, 5);
    } else if (filterId === "wrong") {
      currentQuizPool = TESTS.filter((q) => state.quizAnswers[q.id] && !state.quizAnswers[q.id].correct);
      if (currentQuizPool.length === 0) {
        currentTopicFilter = "all";
        currentQuizPool = TESTS.slice();
      }
    } else {
      currentQuizPool = TESTS.filter((q) => q.topic === filterId);
    }
    currentQuizIdx = 0;
    renderTopicPills();
    renderQuiz();
  }

  function renderQuiz() {
    updateGlobalCounters();
    if (!currentQuizPool.length) return;
    if (currentQuizIdx >= currentQuizPool.length) currentQuizIdx = 0;

    const q = currentQuizPool[currentQuizIdx];
    const saved = state.quizAnswers[q.id];

    $("quizTopicBadge").textContent = TOPIC_MAP[q.topic] || q.topic;
    const modePrefix = currentTopicFilter === "blitz" ? "Блиц · " : currentTopicFilter === "wrong" ? "Работа над ошибками · " : "";
    $("quizModeBadge").textContent = modePrefix + "Вопрос " + (currentQuizIdx + 1) + " из " + currentQuizPool.length;

    const poolAnswered = currentQuizPool.filter((item) => state.quizAnswers[item.id]).length;
    const poolCorrect = currentQuizPool.filter((item) => state.quizAnswers[item.id] && state.quizAnswers[item.id].correct).length;
    $("quizScoreMini").textContent = "Верно: " + poolCorrect + " из " + poolAnswered;
    $("quizProgressFill").style.width = Math.round((poolAnswered / currentQuizPool.length) * 100) + "%";

    $("quizQuestionText").textContent = q.question;

    const letters = ["A", "B", "C", "D"];
    const optsHtml = q.options.map((opt, idx) => {
      let cls = "option-btn";
      if (saved) {
        if (idx === q.correct) cls += " is-correct";
        else if (idx === saved.selected && !saved.correct) cls += " is-wrong";
      }
      return (
        '<button type="button" class="' + cls + '" data-idx="' + idx + '"' + (saved ? " disabled" : "") + ">" +
        '<span class="option-letter">' + letters[idx] + "</span>" +
        "<span>" + escapeHtml(opt) + "</span>" +
        "</button>"
      );
    }).join("");

    const optionsWrap = $("quizOptions");
    optionsWrap.innerHTML = optsHtml;

    if (!saved) {
      optionsWrap.querySelectorAll(".option-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.idx);
          state.quizAnswers[q.id] = { selected: idx, correct: idx === q.correct };
          saveState();
          renderQuiz();
        });
      });
    }

    const fb = $("quizFeedback");
    if (saved) {
      fb.classList.remove("hidden", "ok", "err");
      fb.classList.add(saved.correct ? "ok" : "err");
      fb.innerHTML =
        '<div class="feedback-title">' + (saved.correct ? "Верно! Отличное решение." : "Не совсем так. Разберём правильный вариант:") + "</div>" +
        "<div><strong>Почему это работает:</strong> " + escapeHtml(q.explanation) + "</div>" +
        '<div class="feedback-trap"><strong>Ловушка в других вариантах:</strong> ' + escapeHtml(q.trap) + "</div>";
    } else {
      fb.classList.add("hidden");
    }

    $("prevQuestionBtn").disabled = currentQuizIdx === 0;
    $("nextQuestionBtn").textContent = currentQuizIdx === currentQuizPool.length - 1 ? "К первому вопросу" : "Следующий вопрос →";

    // Question grid
    const grid = $("questionGrid");
    grid.innerHTML = currentQuizPool.map((item, i) => {
      const a = state.quizAnswers[item.id];
      let cls = "q-dot";
      if (i === currentQuizIdx) cls += " current";
      if (a) cls += a.correct ? " ok" : " err";
      return '<button type="button" class="' + cls + '" data-qidx="' + i + '">' + (i + 1) + "</button>";
    }).join("");

    grid.querySelectorAll(".q-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        currentQuizIdx = Number(dot.dataset.qidx);
        renderQuiz();
      });
    });
  }

  $("prevQuestionBtn").addEventListener("click", () => {
    if (currentQuizIdx > 0) {
      currentQuizIdx -= 1;
      renderQuiz();
    }
  });

  $("nextQuestionBtn").addEventListener("click", () => {
    currentQuizIdx = (currentQuizIdx + 1) % currentQuizPool.length;
    renderQuiz();
  });

  $("blitzBtn").addEventListener("click", () => {
    setQuizFilter("blitz");
    showToast("Запущен случайный блиц из 5 вопросов");
  });

  $("retryWrongBtn").addEventListener("click", () => {
    const wrongIds = TESTS.filter((q) => state.quizAnswers[q.id] && !state.quizAnswers[q.id].correct).map((q) => q.id);
    if (!wrongIds.length) return;
    wrongIds.forEach((id) => { delete state.quizAnswers[id]; });
    saveState();
    currentTopicFilter = "wrong";
    currentQuizPool = TESTS.filter((q) => wrongIds.includes(q.id));
    currentQuizIdx = 0;
    renderTopicPills();
    renderQuiz();
    showToast("Ошибки сброшены, можно пройти их заново");
  });

  $("resetFilterAnswersBtn").addEventListener("click", () => {
    currentQuizPool.forEach((q) => { delete state.quizAnswers[q.id]; });
    saveState();
    renderQuiz();
    showToast("Ответы в текущей подборке сброшены");
  });

  // ================= TAB 2: CASES =================
  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    $("timerToggleBtn").textContent = "Старт";
  }

  function resetTimer(sec) {
    stopTimer();
    timerSeconds = sec || 300;
    const disp = $("timerDisplay");
    disp.textContent = formatTimer(timerSeconds);
    disp.classList.toggle("low", timerSeconds <= 60);
  }

  $("timerToggleBtn").addEventListener("click", () => {
    if (timerInterval) {
      stopTimer();
      return;
    }
    if (timerSeconds <= 0) timerSeconds = 300;
    $("timerToggleBtn").textContent = "Пауза";
    timerInterval = setInterval(() => {
      timerSeconds -= 1;
      const disp = $("timerDisplay");
      disp.textContent = formatTimer(Math.max(0, timerSeconds));
      disp.classList.toggle("low", timerSeconds <= 60);
      if (timerSeconds <= 0) {
        stopTimer();
        showToast("Время вышло! Пора проверить ответ по рубрике.");
      }
    }, 1000);
  });

  $("timerResetBtn").addEventListener("click", () => {
    const activeCase = CASES.find((c) => c.id === currentCaseId);
    resetTimer(activeCase ? activeCase.durationSec : 300);
  });

  function renderCaseList() {
    const list = $("caseList");
    list.innerHTML = CASES.map((c) => {
      const act = c.id === currentCaseId ? " active" : "";
      const best = state.caseScores[c.id];
      const scoreBadge = best ? '<span class="pill-ok">' + best + "/100</span>" : '<span class="pill-muted">Не решён</span>';
      return (
        '<button type="button" class="side-item' + act + '" data-cid="' + c.id + '">' +
        '<div class="side-item-title">' + escapeHtml(c.title) + "</div>" +
        '<div class="side-item-meta"><span>' + escapeHtml(c.difficulty) + "</span>" + scoreBadge + "</div>" +
        "</button>"
      );
    }).join("");

    list.querySelectorAll(".side-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectCase(btn.dataset.cid);
      });
    });
  }

  function renderHints(c) {
    const btns = $("hintButtons");
    btns.innerHTML = c.hints.map((_, i) => {
      const isOpen = revealedHints.has(i);
      return '<button type="button" class="hint-btn' + (isOpen ? " open" : "") + '" data-hidx="' + i + '">Подсказка ' + (i + 1) + "</button>";
    }).join("");

    btns.querySelectorAll(".hint-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.dataset.hidx);
        if (revealedHints.has(idx)) revealedHints.delete(idx);
        else revealedHints.add(idx);
        renderHints(c);
      });
    });

    const rev = $("hintsRevealed");
    const openIndices = Array.from(revealedHints).sort((a, b) => a - b);
    rev.innerHTML = openIndices.map((idx) => (
      '<div class="hint-item"><strong>Подсказка ' + (idx + 1) + ":</strong> " + escapeHtml(c.hints[idx]) + "</div>"
    )).join("");
  }

  function selectCase(caseId) {
    currentCaseId = caseId;
    revealedHints = new Set();
    const c = CASES.find((item) => item.id === caseId);
    if (!c) return;

    resetTimer(c.durationSec || 300);
    renderCaseList();

    $("caseTopicPill").textContent = c.topic;
    $("caseDiffPill").textContent = "Сложность: " + c.difficulty;

    const best = state.caseScores[c.id];
    const bestPill = $("caseBestPill");
    if (best) {
      bestPill.textContent = "Лучший балл: " + best + "/100";
      bestPill.classList.remove("hidden");
    } else {
      bestPill.classList.add("hidden");
    }

    $("caseTitle").textContent = c.title;
    $("caseBrief").textContent = c.brief;
    renderHints(c);

    const input = $("caseAnswerInput");
    input.value = state.caseDrafts[c.id] || "";
    $("caseWordCount").textContent = countWords(input.value) + " слов";

    $("caseRubricResult").classList.add("hidden");
    const sampleBox = $("caseSampleBox");
    sampleBox.classList.add("hidden");
    sampleBox.innerHTML = "<h4>Эталонный разбор кейса</h4>" + escapeHtml(c.sampleAnswer);
  }

  $("caseAnswerInput").addEventListener("input", (e) => {
    const val = e.target.value;
    $("caseWordCount").textContent = countWords(val) + " слов";
    if (currentCaseId) {
      state.caseDrafts[currentCaseId] = val;
      saveState();
    }
  });

  $("evaluateCaseBtn").addEventListener("click", () => {
    const c = CASES.find((item) => item.id === currentCaseId);
    if (!c) return;
    const text = $("caseAnswerInput").value.trim();
    const words = countWords(text);

    if (words < 8) {
      showToast("Напишите чуть подробнее (хотя бы 8-10 слов), чтобы оценить разбор");
      return;
    }

    const lower = text.toLowerCase();
    let covered = 0;
    const details = c.rubric.map((item) => {
      const hit = item.keywords.some((kw) => lower.includes(kw));
      if (hit) covered += 1;
      return { title: item.title, tip: item.tip, hit: hit };
    });

    // 17 points per covered rubric item (max 85) + up to 15 points for depth/structure
    const criteriaScore = covered * 17;
    const depthBonus = words >= 55 ? 15 : words >= 30 ? 10 : words >= 18 ? 6 : 3;
    const score = Math.min(100, criteriaScore + depthBonus);

    const prevBest = state.caseScores[c.id] || 0;
    if (score > prevBest) {
      state.caseScores[c.id] = score;
      saveState();
    }

    let verdictClass = "pill-warn";
    let verdictText = "Нужно доработать";
    if (score >= 80) {
      verdictClass = "pill-ok";
      verdictText = "Сильный разбор";
    } else if (score >= 55) {
      verdictClass = "pill-blue";
      verdictText = "Хорошая база";
    }

    const resBox = $("caseRubricResult");
    resBox.classList.remove("hidden");
    resBox.innerHTML =
      '<div class="rubric-head">' +
        '<div><div class="muted-small">Оценка по рубрике</div><div class="rubric-score">' + score + ' / 100</div></div>' +
        '<span class="' + verdictClass + '">' + verdictText + " · раскрыто " + covered + " из " + c.rubric.length + " пунктов</span>" +
      "</div>" +
      '<div class="rubric-list">' +
        details.map((d) => (
          '<div class="rubric-item ' + (d.hit ? "hit" : "miss") + '">' +
            '<span class="rubric-icon">' + (d.hit ? "✓" : "!") + "</span>" +
            '<div><div><strong>' + escapeHtml(d.title) + "</strong></div>" +
            (d.hit ? "" : '<div class="rubric-tip">' + escapeHtml(d.tip) + "</div>") +
            "</div>" +
          "</div>"
        )).join("") +
      "</div>";

    const bestPill = $("caseBestPill");
    bestPill.textContent = "Лучший балл: " + state.caseScores[c.id] + "/100";
    bestPill.classList.remove("hidden");

    renderCaseList();
    updateGlobalCounters();
  });

  $("toggleSampleBtn").addEventListener("click", () => {
    $("caseSampleBox").classList.toggle("hidden");
  });

  $("copyLlmPromptBtn").addEventListener("click", async () => {
    const c = CASES.find((item) => item.id === currentCaseId);
    if (!c) return;
    const userAnswer = $("caseAnswerInput").value.trim() || "(ответ пока не написан)";
    const promptText = [
      "Выступи в роли Senior Product Manager и проведи строгий, но доброжелательный разбор моего ответа на кейс с собеседования Junior PM.",
      "",
      "Кейс: " + c.title,
      "Условие: " + c.brief,
      "",
      "Критерии оценки:",
      c.rubric.map((r, i) => (i + 1) + ". " + r.title).join("\n"),
      "",
      "Мой ответ:",
      userAnswer,
      "",
      "Что нужно в разборе: 1) оценка по 10-балльной шкале; 2) что получилось сильно; 3) каких шагов, метрик или вопросов не хватило; 4) как улучшить структуру ответа за 3 минуты на живом интервью."
    ].join("\n");

    try {
      await navigator.clipboard.writeText(promptText);
      showToast("Промпт скопирован в буфер обмена");
    } catch (e) {
      showToast("Не удалось скопировать автоматически");
    }
  });

  // ================= TAB 3: STAR =================
  function getStarStatus(starId) {
    const d = state.starDrafts[starId];
    if (!d) return "empty";
    const fields = [d.s || "", d.t || "", d.a || "", d.r || ""];
    const nonEmpty = fields.filter((f) => f.trim().length > 0).length;
    if (nonEmpty === 0) return "empty";
    if (
      fields[0].trim().length >= 15 &&
      fields[1].trim().length >= 10 &&
      fields[2].trim().length >= 20 &&
      fields[3].trim().length >= 15
    ) {
      return "done";
    }
    return "draft";
  }

  function renderStarList() {
    const list = $("starList");
    list.innerHTML = STARS.map((st) => {
      const act = st.id === currentStarId ? " active" : "";
      const status = getStarStatus(st.id);
      const badge = status === "done"
        ? '<span class="pill-ok">Готово</span>'
        : status === "draft"
          ? '<span class="pill-warn">Черновик</span>'
          : '<span class="pill-muted">Пусто</span>';
      return (
        '<button type="button" class="side-item' + act + '" data-sid="' + st.id + '">' +
        '<div class="side-item-title">' + escapeHtml(st.title) + "</div>" +
        '<div class="side-item-meta"><span>STAR</span>' + badge + "</div>" +
        "</button>"
      );
    }).join("");

    list.querySelectorAll(".side-item").forEach((btn) => {
      btn.addEventListener("click", () => selectStar(btn.dataset.sid));
    });
  }

  function selectStar(starId) {
    currentStarId = starId;
    const st = STARS.find((item) => item.id === starId);
    if (!st) return;

    renderStarList();
    $("starQuestionTitle").textContent = st.question;
    $("starIntent").textContent = "Что проверяет интервьюер: " + st.intent;

    const saved = state.starDrafts[st.id] || { s: "", t: "", a: "", r: "" };
    $("starS").value = saved.s || "";
    $("starT").value = saved.t || "";
    $("starA").value = saved.a || "";
    $("starR").value = saved.r || "";

    $("starS").placeholder = st.placeholders.s;
    $("starT").placeholder = st.placeholders.t;
    $("starA").placeholder = st.placeholders.a;
    $("starR").placeholder = st.placeholders.r;

    const status = getStarStatus(st.id);
    const pill = $("starStatusPill");
    pill.textContent = status === "done" ? "Готово" : status === "draft" ? "Черновик" : "Пусто";
    pill.className = status === "done" ? "pill-ok" : status === "draft" ? "pill-warn" : "pill-muted";

    $("starFeedback").classList.add("hidden");
  }

  function saveCurrentStar(silent) {
    if (!currentStarId) return;
    state.starDrafts[currentStarId] = {
      s: $("starS").value.trim(),
      t: $("starT").value.trim(),
      a: $("starA").value.trim(),
      r: $("starR").value.trim()
    };
    saveState();
    renderStarList();
    updateGlobalCounters();

    const status = getStarStatus(currentStarId);
    const pill = $("starStatusPill");
    pill.textContent = status === "done" ? "Готово" : status === "draft" ? "Черновик" : "Пусто";
    pill.className = status === "done" ? "pill-ok" : status === "draft" ? "pill-warn" : "pill-muted";

    if (!silent) showToast("Черновик STAR сохранён");
  }

  $("saveStarBtn").addEventListener("click", () => saveCurrentStar(false));

  $("loadStarSampleBtn").addEventListener("click", () => {
    const st = STARS.find((item) => item.id === currentStarId);
    if (!st) return;
    $("starS").value = st.sample.s;
    $("starT").value = st.sample.t;
    $("starA").value = st.sample.a;
    $("starR").value = st.sample.r;
    saveCurrentStar(true);
    showToast("Загружен сильный пример: можно отредактировать под свой опыт");
  });

  $("checkStarBtn").addEventListener("click", () => {
    saveCurrentStar(true);
    const s = $("starS").value.trim();
    const t = $("starT").value.trim();
    const a = $("starA").value.trim();
    const r = $("starR").value.trim();

    const checks = [];

    // 1. Completeness
    const missing = [];
    if (s.length < 15) missing.push("S (Ситуация)");
    if (t.length < 10) missing.push("T (Задача)");
    if (a.length < 20) missing.push("A (Действия)");
    if (r.length < 15) missing.push("R (Результат)");

    if (missing.length === 0) {
      checks.push({ ok: true, text: "Все 4 блока STAR заполнены достаточно подробно." });
    } else {
      checks.push({ ok: false, text: "Дополните блоки: " + missing.join(", ") + "." });
    }

    // 2. Personal action ("я" vs "мы")
    const aLower = a.toLowerCase();
    const iMatches = (aLower.match(/(?:^|[^а-яё])(я|мне|мой|моя|сделал|сделала|провёл|провел|провела|предложил|предложила|собрал|собрала|организовал|организовала|проанализировал|проанализировала|составил|составила|выяснил|выяснила)(?=$|[^а-яё])/g) || []).length;
    const weMatches = (aLower.match(/(?:^|[^а-яё])(мы|нам|наш|наша|сделали|провели|решили|запустили)(?=$|[^а-яё])/g) || []).length;

    if (a.length >= 20) {
      if (weMatches > iMatches) {
        checks.push({
          ok: false,
          text: "В блоке A (Действия) преобладает «мы» над «я». На интервью важно чётко показать именно ваш личный вклад."
        });
      } else if (iMatches === 0) {
        checks.push({
          ok: false,
          text: "Добавьте в блок A глаголы личного действия («я провёл(а)», «я предложил(а)», «я собрал(а)»)."
        });
      } else {
        checks.push({ ok: true, text: "В блоке A хорошо виден ваш личный вклад от первого лица." });
      }
    }

    // 3. Concrete result / metrics in R
    const rLower = r.toLowerCase();
    const hasNumbers = /\d/.test(rLower);
    const hasOutcomeWord = /(сократ|вырос|увелич|сниз|ускор|вовремя|успел|запуст|итог|вывод|урок|обратн|результат|эффект|отмет)/.test(rLower);

    if (r.length >= 15) {
      if (hasNumbers) {
        checks.push({ ok: true, text: "В блоке R есть конкретные цифры или измеримый масштаб результата." });
      } else if (hasOutcomeWord) {
        checks.push({ ok: false, text: "В блоке R описан качественный итог. Попробуйте усилить его хотя бы одной цифрой (сроки, %, число пользователей)." });
      } else {
        checks.push({ ok: false, text: "В блоке R не хватает чёткого результата и вывода: что именно изменилось благодаря вашим действиям?" });
      }
    }

    const fb = $("starFeedback");
    fb.classList.remove("hidden");
    fb.innerHTML = checks.map((c) => (
      '<div class="check-row ' + (c.ok ? "ok" : "warn") + '">' +
        "<strong>" + (c.ok ? "✓" : "!") + "</strong>" +
        "<span>" + escapeHtml(c.text) + "</span>" +
      "</div>"
    )).join("");
  });

  $("downloadStarMdBtn").addEventListener("click", () => {
    saveCurrentStar(true);
    const lines = ["# Шпаргалка STAR-историй для интервью Junior PM", ""];
    let anySaved = false;

    STARS.forEach((st, idx) => {
      const d = state.starDrafts[st.id];
      if (!d || (!d.s && !d.t && !d.a && !d.r)) return;
      anySaved = true;
      lines.push("## " + (idx + 1) + ". " + st.title);
      lines.push("**Вопрос:** " + st.question);
      lines.push("");
      lines.push("- **S (Ситуация):** " + (d.s || "(не заполнено)"));
      lines.push("- **T (Задача):** " + (d.t || "(не заполнено)"));
      lines.push("- **A (Действия):** " + (d.a || "(не заполнено)"));
      lines.push("- **R (Результат и выводы):** " + (d.r || "(не заполнено)"));
      lines.push("");
    });

    if (!anySaved) {
      showToast("Сначала заполните хотя бы одну историю STAR");
      return;
    }

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vektor_star_cheatsheet.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Файл vektor_star_cheatsheet.md скачан");
  });

  // ================= TAB 4: PROGRESS =================
  function renderProgress() {
    const m = computeMetrics();
    const accuracy = m.answeredTests ? Math.round((m.correctTests / m.answeredTests) * 100) : 0;

    $("progressKpiGrid").innerHTML = [
      {
        label: "Общая готовность",
        val: m.readiness + "%",
        sub: "Тесты 40% · Кейсы 35% · STAR 25%",
        accent: true
      },
      {
        label: "Тесты пройдено",
        val: m.answeredTests + " / " + m.totalTests,
        sub: "Точность ответов: " + accuracy + "%"
      },
      {
        label: "Кейсы решено",
        val: m.solvedCases + " / " + m.totalCases,
        sub: m.solvedCases ? "Средний лучший балл: " + m.avgSolvedCase + "/100" : "Пока нет оценённых кейсов"
      },
      {
        label: "Истории STAR",
        val: m.filledStars + " / " + m.totalStars,
        sub: "Готовых историй к интервью"
      }
    ].map((k) => (
      '<div class="kpi-card">' +
        '<div class="kpi-label">' + k.label + "</div>" +
        '<div class="kpi-val' + (k.accent ? " accent" : "") + '">' + k.val + "</div>" +
        '<div class="kpi-sub">' + k.sub + "</div>" +
      "</div>"
    )).join("");

    const masteryItems = TOPICS.map((t) => {
      const st = m.topicStats[t.id];
      const pct = st.total ? Math.round((st.correct / st.total) * 100) : 0;
      return {
        id: t.id,
        label: t.label,
        pct: pct,
        tab: "tests",
        topic: t.id,
        desc: "На интервью Junior PM часто проверяют базу по теме «" + t.label + "». Пройдите короткую подборку вопросов и разберите ловушки в ответах."
      };
    }).concat([
      {
        id: "cases",
        label: "Продуктовые кейсы",
        pct: m.casesMasteryPct,
        tab: "cases",
        topic: null,
        desc: "Кейсы дают наибольший вес на продуктовом этапе. Попробуйте решить один кейс с таймером на 5 минут и сверить ответ по рубрике."
      },
      {
        id: "star",
        label: "Поведенческое интервью (STAR)",
        pct: m.starMasteryPct,
        tab: "star",
        topic: null,
        desc: "Заранее собранные STAR-истории помогают уверенно отвечать про конфликты, ошибки и достижения без пауз и общих фраз."
      }
    ]);

    $("masteryList").innerHTML = masteryItems.map((item) => (
      "<div>" +
        '<div class="mastery-row-head"><span>' + escapeHtml(item.label) + '</span><span class="mastery-pct">' + item.pct + "%</span></div>" +
        '<div class="progress-track" style="margin-bottom:0"><div class="progress-fill" style="width:' + item.pct + '%"></div></div>' +
      "</div>"
    )).join("");

    // Weakest area recommendation
    const weakest = masteryItems.slice().sort((a, b) => a.pct - b.pct)[0];
    const recCard = $("recommendationCard");
    if (m.readiness >= 90) {
      recCard.innerHTML =
        '<span class="pill-ok">Отличный уровень</span>' +
        '<div class="rec-title">Вы готовы к боевому собеседованию</div>' +
        '<p class="muted-text">Все ключевые разделы проработаны. Перед интервью можно прогнать случайный блиц из 5 вопросов и перечитать шпаргалку STAR.</p>' +
        '<button type="button" class="btn" id="recJumpBtn">Запустить блиц (5 вопросов)</button>';
      $("recJumpBtn").addEventListener("click", () => {
        switchTab("tests");
        setQuizFilter("blitz");
      });
    } else {
      recCard.innerHTML =
        '<span class="pill-blue">Что подтянуть в первую очередь</span>' +
        '<div class="rec-title">' + escapeHtml(weakest.label) + " (" + weakest.pct + "%)</div>" +
        '<p class="muted-text">' + escapeHtml(weakest.desc) + "</p>" +
        '<button type="button" class="btn" id="recJumpBtn">Перейти к разделу &rarr;</button>';
      $("recJumpBtn").addEventListener("click", () => {
        switchTab(weakest.tab);
        if (weakest.tab === "tests" && weakest.topic) {
          setQuizFilter(weakest.topic);
        }
      });
    }
  }

  // Reset progress with inline confirmation
  $("resetAllBtn").addEventListener("click", () => {
    $("resetConfirmBox").classList.remove("hidden");
  });

  $("confirmResetNoBtn").addEventListener("click", () => {
    $("resetConfirmBox").classList.add("hidden");
  });

  $("confirmResetYesBtn").addEventListener("click", () => {
    state = defaultState();
    saveState();
    $("resetConfirmBox").classList.add("hidden");
    currentTopicFilter = "all";
    currentQuizPool = TESTS.slice();
    currentQuizIdx = 0;
    renderTopicPills();
    renderQuiz();
    selectCase(CASES[0].id);
    selectStar(STARS[0].id);
    renderProgress();
    showToast("Весь прогресс сброшен");
  });

  // Initial render
  renderTopicPills();
  renderQuiz();
  if (CASES[0]) selectCase(CASES[0].id);
  if (STARS[0]) selectStar(STARS[0].id);
  updateGlobalCounters();
  switchTab(state.activeTab || "tests");
})();
