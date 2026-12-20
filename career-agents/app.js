(() => {
  "use strict";

  // 1. State & Data
  const SKILLS_META = [
    { id: "discovery", label: "Product Discovery", defaultVal: 3 },
    { id: "metrics", label: "Продуктовые метрики", defaultVal: 3 },
    { id: "sql", label: "SQL и аналитика", defaultVal: 2 },
    { id: "b2b", label: "Требования и B2B", defaultVal: 4 },
    { id: "pm", label: "Управление проектами", defaultVal: 4 }
  ];

  const state = {
    skills: {
      discovery: 3,
      metrics: 3,
      sql: 2,
      b2b: 4,
      pm: 4
    },
    threshold: 60,
    selectedVacancyId: "v1",
    chatHistory: {}, // vacancyId -> array of extra turns
    letterOverrides: {}, // vacancyId -> custom text
    letterStyle: {}, // vacancyId -> "default" | "short" | "b2b" | "questions"
    teamPreset: "pm-month",
    teamGoal: "Подготовиться к стажировке и первым собеседованиям на Junior Product Manager за 4 недели без перегруза с учёбой.",
    hoursPerWeek: 8,
    weeks: 4,
    teamRunId: 0
  };

  const vacancies = [
    {
      id: "v1",
      title: "Junior Product Manager (B2B SaaS)",
      company: "B2B SaaS-платформа · Санкт-Петербург / гибрид",
      city: "Санкт-Петербург / гибрид",
      level: "junior",
      isSenior: false,
      requiredSkills: ["discovery", "b2b", "pm", "metrics"],
      reqLabels: ["Product Discovery", "Требования и B2B", "Управление проектами", "Продуктовые метрики"],
      summary: "Сбор требований от корпоративных клиентов, ведение бэклога, проведение интервью и отслеживание метрик релизов.",
      highlight: "сильная база в описании B2B-требований и координации задач команды"
    },
    {
      id: "v2",
      title: "Assistant Product Manager",
      company: "Цифровые сервисы · удалённо",
      city: "Удалённо",
      level: "junior",
      isSenior: false,
      requiredSkills: ["discovery", "pm", "metrics"],
      reqLabels: ["Product Discovery", "Управление проектами", "Продуктовые метрики"],
      summary: "Помощь продакт-менеджеру в проверке гипотез, подготовке пользовательских сценариев и контроле сроков спринта.",
      highlight: "системный подход к планированию задач и работе с пользовательскими сценариями"
    },
    {
      id: "v3",
      title: "Продуктовый аналитик (Junior)",
      company: "Финтех-сервис · Санкт-Петербург / удалённо",
      city: "Санкт-Петербург / удалённо",
      level: "junior",
      isSenior: false,
      requiredSkills: ["metrics", "sql", "discovery"],
      reqLabels: ["Продуктовые метрики", "SQL и аналитика", "Product Discovery"],
      summary: "Анализ воронки, проверка продуктовых гипотез, расчёт метрик удержания и подготовка выводов для команды.",
      highlight: "понимание продуктовых метрик и готовность быстро добрать практику по SQL"
    },
    {
      id: "v4",
      title: "Координатор IT-проектов (B2B)",
      company: "IT-интегратор · Санкт-Петербург",
      city: "Санкт-Петербург",
      level: "junior",
      isSenior: false,
      requiredSkills: ["pm", "b2b"],
      reqLabels: ["Управление проектами", "Требования и B2B"],
      summary: "Координация этапов внедрения для B2B-заказчиков, ведение дорожной карты, контроль сроков и документации.",
      highlight: "опыт ведения учебных и практических проектов с чёткими сроками и структурой"
    },
    {
      id: "v5",
      title: "Senior Product Manager (Enterprise)",
      company: "Крупная IT-компания · Москва",
      city: "Москва",
      level: "senior",
      isSenior: true,
      stopReason: "Указан уровень Senior (требуется 5+ лет коммерческого опыта управления продуктом и P&L).",
      requiredSkills: ["discovery", "metrics", "sql", "b2b", "pm"],
      reqLabels: ["Опыт 5+ лет", "Управление P&L", "Enterprise B2B", "Стратегия"],
      summary: "Управление линейкой корпоративных продуктов, бюджет, стратегия выхода на новые рынки."
    }
  ];

  const TEAM_AGENTS = [
    { id: "coord", name: "Координатор", short: "КО", color: "#2F8FE5", role: "Ставит задачи команде" },
    { id: "career", name: "Карьерный агент", short: "КА", color: "#0EA5A4", role: "Ориентиры рынка" },
    { id: "gaps", name: "Агент пробелов", short: "АП", color: "#6366F1", role: "Находит зоны роста" },
    { id: "learn", name: "Агент обучения", short: "АО", color: "#10B981", role: "Собирает план" },
    { id: "critic", name: "Критик", short: "КР", color: "#D97706", role: "Проверяет нагрузку" },
    { id: "interviewer", name: "Интервьюер", short: "ИН", color: "#E11D48", role: "Готовит вопросы" },
    { id: "otkliki", name: "Агент откликов", short: "ОТ", color: "#0284C7", role: "Связывает с вакансиями" }
  ];

  const PRESETS = {
    "pm-month": {
      goal: "Подготовиться к стажировке и первым собеседованиям на Junior Product Manager за 4 недели без перегруза с учёбой.",
      hours: 8,
      weeks: 4
    },
    "interview": {
      goal: "Пройти быстрый интенсив перед собеседованиями на Junior PM: разобрать продуктовые кейсы, метрики и самопрезентацию.",
      hours: 10,
      weeks: 2
    },
    "sql-metrics": {
      goal: "Закрыть пробелы по SQL, продуктовым метрикам и аналитике воронок, чтобы уверенно проходить тестовые задания.",
      hours: 6,
      weeks: 4
    }
  };

  // 2. Scoring & Letter Helpers
  function evaluateVacancy(vac) {
    if (vac.isSenior) {
      return {
        score: 28,
        status: "skip",
        matched: ["Требования и B2B"],
        missing: ["Опыт 5+ лет (Senior)", "Управление P&L"],
        reason: vac.stopReason || "Позиция уровня Senior не подходит для старта: фильтр уровня пропустил вакансию."
      };
    }

    const req = vac.requiredSkills && vac.requiredSkills.length ? vac.requiredSkills : ["pm", "b2b"];
    let sum = 0;
    const matched = [];
    const missing = [];

    req.forEach((skillId) => {
      const meta = SKILLS_META.find((s) => s.id === skillId);
      const val = state.skills[skillId] || 3;
      sum += val;
      if (meta) {
        if (val >= 3) {
          matched.push(meta.label);
        } else {
          missing.push(meta.label);
        }
      }
    });

    const avg = sum / req.length; // 1..5
    let score = Math.round(24 + avg * 14.5);
    if (vac.city.toLowerCase().includes("санкт-петербург") || vac.city.toLowerCase().includes("удалённо")) {
      score = Math.min(98, score + 4);
    }
    const status = score >= state.threshold ? "match" : "skip";
    const reason = status === "match"
      ? "Совпадают уровень (Junior), формат работы и ключевые навыки профиля."
      : "Балл совпадения (" + score + "%) ниже установленного порога (" + state.threshold + "%).";

    return { score, status, matched, missing, reason };
  }

  function buildCoverLetter(vac, evalData, mode = "default") {
    const matchedText = evalData.matched.length
      ? evalData.matched.slice(0, 3).join(", ").toLowerCase()
      : "управление задачами и аналитика";
    const highlight = vac.highlight || "системный подход к задачам и внимательная работа с требованиями";

    if (mode === "short") {
      return [
        "Здравствуйте!",
        "",
        "Интересна позиция «" + vac.title + "». У меня профильная подготовка по управлению проектами и продуктами, сильные стороны: " + matchedText + ".",
        "",
        "Готова выполнить небольшое тестовое задание и рассказать о своих учебных и проектных кейсах на коротком созвоне.",
        "",
        "Спасибо за внимание!"
      ].join("\n");
    }

    if (mode === "b2b") {
      return [
        "Здравствуйте!",
        "",
        "Откликаюсь на вакансию «" + vac.title + "». Мне особенно близок B2B-контекст: умею структурировать требования заказчиков, переводить бизнес-задачи в понятные спецификации и держать сроки релизов в команде.",
        "",
        "В работе опираюсь на " + matchedText + ", а также на " + highlight + ". Готова подробно разобрать кейсы на собеседовании.",
        "",
        "Буду рада обратной связи!"
      ].join("\n");
    }

    if (mode === "questions") {
      return [
        "Здравствуйте!",
        "",
        "Заинтересовала вакансия «" + vac.title + "». Меня привлекают задачи вашей команды, а мой профиль хорошо закрывает ключевые направления: " + matchedText + ".",
        "",
        "Коротко обо мне: " + highlight + ". Быстро включаюсь в процессы и аккуратно веду документацию.",
        "",
        "Буду рада обсудить детали на встрече. Подскажите, пожалуйста:",
        "1. Какие задачи станут главными для нового сотрудника в первые 3 месяца?",
        "2. Как в команде сейчас выстроена работа с гипотезами и обратной связью от пользователей?",
        "",
        "Спасибо!"
      ].join("\n");
    }

    return [
      "Здравствуйте!",
      "",
      "Откликаюсь на позицию «" + vac.title + "». Мне интересны задачи вашей команды, особенно работа с продуктом и понятный измеримый результат.",
      "",
      "Из ключевых навыков для этой роли у меня уже есть база по направлениям: " + matchedText + ". Среди сильных сторон: " + highlight + ".",
      "",
      "Буду рада пройти собеседование или выполнить тестовое задание, чтобы показать подход на практике.",
      "",
      "С уважением, кандидат на позицию Junior PM"
    ].join("\n");
  }

  function getSortedGaps() {
    return SKILLS_META
      .map((s) => ({ ...s, value: state.skills[s.id] }))
      .sort((a, b) => a.value - b.value);
  }

  // 3. Toast Helper
  let toastTimer = null;
  function showToast(text) {
    const el = document.getElementById("toast");
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
  }

  // 4. Tab Switching
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => {
        const isActive = b.dataset.tab === target;
        b.classList.toggle("active", isActive);
        b.setAttribute("aria-selected", String(isActive));
      });
      document.querySelectorAll(".tab-panel").forEach((p) => {
        p.classList.toggle("active", p.id === "tab-" + target);
      });
    });
  });

  // 5. Tab 1 Rendering (Агент откликов)
  function renderVacancyList() {
    const container = document.getElementById("vacancy-list");
    container.innerHTML = "";

    let matchedCount = 0;

    vacancies.forEach((vac) => {
      const ev = evaluateVacancy(vac);
      if (ev.status === "match") matchedCount += 1;

      const card = document.createElement("button");
      card.type = "button";
      card.className = "vacancy-card" + (vac.id === state.selectedVacancyId ? " active" : "");
      card.dataset.id = vac.id;

      const badgeHtml = ev.status === "match"
        ? '<span class="badge badge-green">' + ev.score + '% · Подходит</span>'
        : '<span class="badge badge-red">Пропустить</span>';

      card.innerHTML = [
        '<div class="vacancy-title">' + escapeHtml(vac.title) + '</div>',
        '<div class="vacancy-meta">' + escapeHtml(vac.company) + '</div>',
        '<div class="vacancy-bottom">',
        '  ' + badgeHtml,
        '  <span style="font-size:11.5px; color:var(--muted);">Открыть чат →</span>',
        '</div>'
      ].join("");

      card.addEventListener("click", () => {
        state.selectedVacancyId = vac.id;
        renderTab1();
      });

      container.appendChild(card);
    });

    document.getElementById("vac-count-badge").textContent = matchedCount + " из " + vacancies.length;
    document.getElementById("summary-counter").textContent = "Подобрано " + matchedCount + " из " + vacancies.length + " вакансий";
    updateLiveSyncBanner(matchedCount);
  }

  function renderOtklikiChat(vac, ev) {
    const chat = document.getElementById("otkliki-chat");
    chat.innerHTML = "";

    const messages = [];

    messages.push({
      sender: "user",
      text: "Посмотри вакансию «" + vac.title + "»: подходит мне?"
    });

    if (ev.status === "match") {
      const matchedStr = ev.matched.length ? ev.matched.join(", ") : "базовые навыки";
      const missingStr = ev.missing.length
        ? "Зона внимания: " + ev.missing.join(", ") + " (можно мягко компенсировать кейсами)."
        : "Все ключевые требования закрыты вашим текущим профилем.";

      messages.push({
        sender: "agent",
        html: [
          '<div class="msg-sender">Агент откликов <span class="msg-time">оценка ' + ev.score + '/100</span></div>',
          '<div>Да, эта позиция вам <strong>подходит</strong>. Вот что совпало:</div>',
          '<ul class="msg-list">',
          '  <li><strong>Формат и город:</strong> ' + escapeHtml(vac.city) + '</li>',
          '  <li><strong>Сильные совпадения:</strong> ' + escapeHtml(matchedStr) + '</li>',
          '  <li><strong>Комментарий:</strong> ' + escapeHtml(missingStr) + '</li>',
          '</ul>'
        ].join("")
      });

      messages.push({
        sender: "agent",
        html: [
          '<div class="msg-sender">Агент откликов <span class="msg-time">черновик готов</span></div>',
          '<div>Собрал персональное сопроводительное письмо под эту вакансию. Можете скопировать его справа или поправить под себя.</div>',
          '<div class="msg-note">Ничего не отправляется без вашего клика: письмо сохранено только как черновик.</div>'
        ].join("")
      });
    } else {
      messages.push({
        sender: "agent",
        html: [
          '<div class="msg-sender">Агент откликов <span class="msg-time">пропустить</span></div>',
          '<div>Эту вакансию лучше <strong>пропустить</strong>.</div>',
          '<ul class="msg-list">',
          '  <li><strong>Причина:</strong> ' + escapeHtml(ev.reason) + '</li>',
          '  <li><strong>Рекомендация:</strong> сфокусироваться на позициях Junior и Assistant PM, где отклик даст высокий шанс на приглашение.</li>',
          '</ul>'
        ].join("")
      });
    }

    const extras = state.chatHistory[vac.id] || [];
    extras.forEach((turn) => messages.push(turn));

    messages.forEach((m) => {
      const row = document.createElement("div");
      row.className = "msg-row " + (m.sender === "user" ? "user" : "agent");

      if (m.sender === "user") {
        row.innerHTML = '<div class="msg-bubble">' + escapeHtml(m.text) + '</div>';
      } else {
        row.innerHTML = [
          '<div class="avatar avatar-sm" style="background: linear-gradient(135deg, #2F8FE5, #5BB0FA);">АО</div>',
          '<div class="msg-bubble">' + m.html + '</div>'
        ].join("");
      }
      chat.appendChild(row);
    });

    chat.scrollTop = chat.scrollHeight;
  }

  function renderResultPanel(vac, ev) {
    document.getElementById("result-vac-subtitle").textContent = vac.title;
    const statusBadge = document.getElementById("result-status-badge");
    const scoreEl = document.getElementById("result-score");
    const progressEl = document.getElementById("result-progress");
    const skillsEl = document.getElementById("result-skills");
    const editorWrap = document.getElementById("letter-editor-wrap");
    const skipWrap = document.getElementById("skip-notice-wrap");
    const textarea = document.getElementById("letter-textarea");

    scoreEl.textContent = ev.score + " / 100";
    progressEl.style.width = Math.max(8, ev.score) + "%";
    progressEl.classList.toggle("skip", ev.status !== "match");

    if (ev.status === "match") {
      statusBadge.className = "badge badge-green";
      statusBadge.textContent = "Подходит";
      editorWrap.style.display = "block";
      skipWrap.style.display = "none";

      const mode = state.letterStyle[vac.id] || "default";
      const letterText = state.letterOverrides[vac.id] !== undefined
        ? state.letterOverrides[vac.id]
        : buildCoverLetter(vac, ev, mode);
      textarea.value = letterText;
    } else {
      statusBadge.className = "badge badge-red";
      statusBadge.textContent = "Пропустить";
      editorWrap.style.display = "none";
      skipWrap.style.display = "block";
      document.getElementById("skip-notice-text").textContent = ev.reason + " Выберите другую вакансию слева, чтобы увидеть готовое письмо.";
    }

    skillsEl.innerHTML = "";
    ev.matched.forEach((s) => {
      const pill = document.createElement("span");
      pill.className = "skill-pill match";
      pill.textContent = "✓ " + s;
      skillsEl.appendChild(pill);
    });
    ev.missing.forEach((s) => {
      const pill = document.createElement("span");
      pill.className = "skill-pill miss";
      pill.textContent = "Докачать: " + s;
      skillsEl.appendChild(pill);
    });
  }

  function renderTab1() {
    renderVacancyList();
    const vac = vacancies.find((v) => v.id === state.selectedVacancyId) || vacancies[0];
    const ev = evaluateVacancy(vac);
    renderOtklikiChat(vac, ev);
    renderResultPanel(vac, ev);
  }

  // Quick-reply chips in Tab 1
  document.getElementById("otkliki-chips").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip-btn");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "next") {
      const idx = vacancies.findIndex((v) => v.id === state.selectedVacancyId);
      const nextIdx = (idx + 1) % vacancies.length;
      state.selectedVacancyId = vacancies[nextIdx].id;
      renderTab1();
      return;
    }

    const vac = vacancies.find((v) => v.id === state.selectedVacancyId) || vacancies[0];
    const ev = evaluateVacancy(vac);
    if (ev.status !== "match") {
      showToast("Эта вакансия пропущена: выберите подходящую позицию слева");
      return;
    }

    if (!state.chatHistory[vac.id]) state.chatHistory[vac.id] = [];

    let userPrompt = "";
    let agentReply = "";
    let mode = "default";

    if (action === "shorter") {
      userPrompt = "Сделать письмо короче";
      agentReply = "Готово! Сократил черновик до 3 коротких абзацев: суть, сильные навыки и готовность к тестовому. Обновлённый текст уже справа.";
      mode = "short";
    } else if (action === "b2b") {
      userPrompt = "Сделать акцент на B2B-опыте";
      agentReply = "Сделал акцент на работе с корпоративными заказчиками, сборе требований и контроле сроков релизов. Проверьте обновлённый черновик справа.";
      mode = "b2b";
    } else if (action === "questions") {
      userPrompt = "Добавить вопросы к рекрутеру";
      agentReply = "Добавил в конец письма 2 аккуратных вопроса про задачи на первые 3 месяца и работу с гипотезами. Так отклик выглядит живее и предметнее.";
      mode = "questions";
    }

    state.letterStyle[vac.id] = mode;
    delete state.letterOverrides[vac.id];

    state.chatHistory[vac.id].push({ sender: "user", text: userPrompt });
    state.chatHistory[vac.id].push({
      sender: "agent",
      html: '<div class="msg-sender">Агент откликов <span class="msg-time">обновлено</span></div><div>' + escapeHtml(agentReply) + '</div>'
    });

    renderTab1();
    showToast("Черновик письма обновлён");
  });

  // Letter editing, copying, resetting
  document.getElementById("letter-textarea").addEventListener("input", (e) => {
    state.letterOverrides[state.selectedVacancyId] = e.target.value;
  });

  document.getElementById("reset-letter-btn").addEventListener("click", () => {
    delete state.letterOverrides[state.selectedVacancyId];
    state.letterStyle[state.selectedVacancyId] = "default";
    renderTab1();
    showToast("Черновик возвращён к исходному виду");
  });

  document.getElementById("copy-letter-btn").addEventListener("click", async () => {
    const text = document.getElementById("letter-textarea").value;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      }
      showToast("Письмо скопировано в буфер обмена");
    } catch {
      showToast("Письмо выделено: нажмите Ctrl+C для копирования");
    }
  });

  // Add custom vacancy
  const addBox = document.getElementById("add-vacancy-box");
  document.getElementById("toggle-add-vacancy-btn").addEventListener("click", () => {
    addBox.classList.toggle("open");
    if (addBox.classList.contains("open")) {
      document.getElementById("new-vac-title").focus();
    }
  });

  document.getElementById("cancel-vacancy-btn").addEventListener("click", () => {
    addBox.classList.remove("open");
  });

  document.getElementById("save-vacancy-btn").addEventListener("click", () => {
    const title = document.getElementById("new-vac-title").value.trim();
    const company = document.getElementById("new-vac-company").value.trim() || "Технологическая компания · удалённо";
    const reqText = document.getElementById("new-vac-req").value.trim().toLowerCase();

    if (!title) {
      showToast("Введите название вакансии");
      return;
    }

    const isSenior = /\b(senior|lead|head|director|сеньор)\b/i.test(title);
    const detected = [];
    if (/discover|интервью|гипотез|custdev/.test(reqText)) detected.push("discovery");
    if (/метрик|kpi|воронк|аналит|ab/.test(reqText)) detected.push("metrics");
    if (/sql|баз|данн/.test(reqText)) detected.push("sql");
    if (/b2b|требован|клиент|заказчик/.test(reqText)) detected.push("b2b");
    if (/проект|бэклог|срок|agile|scrum|jira|координ/.test(reqText)) detected.push("pm");
    if (!detected.length) detected.push("discovery", "pm", "b2b");

    const newId = "custom-" + Date.now();
    vacancies.unshift({
      id: newId,
      title,
      company,
      city: company,
      level: isSenior ? "senior" : "junior",
      isSenior,
      stopReason: isSenior ? "Обнаружен уровень Senior в названии вакансии." : undefined,
      requiredSkills: detected,
      summary: reqText || "Пользовательская вакансия для оценки совпадения.",
      highlight: "готовность быстро погрузиться в продукт и структурировать задачи"
    });

    document.getElementById("new-vac-title").value = "";
    document.getElementById("new-vac-company").value = "";
    document.getElementById("new-vac-req").value = "";
    addBox.classList.remove("open");

    state.selectedVacancyId = newId;
    renderTab1();
    showToast("Вакансия добавлена и разобрана агентом");
  });

  // Download CSV Journal
  document.getElementById("download-csv-btn").addEventListener("click", () => {
    const header = ["Вакансия", "Компания и город", "Балл", "Статус", "Комментарий"];
    const rows = vacancies.map((v) => {
      const ev = evaluateVacancy(v);
      return [
        v.title,
        v.company,
        String(ev.score),
        ev.status === "match" ? "Подходит" : "Пропустить",
        ev.reason
      ].map((cell) => '"' + String(cell).replace(/"/g, '""') + '"').join(",");
    });
    const csv = "\uFEFF" + header.join(",") + "\n" + rows.join("\n");
    triggerDownload("otkliki_journal.csv", csv, "text/csv;charset=utf-8");
    showToast("Журнал откликов (CSV) скачан");
  });

  // 6. Tab 2: Multi-Agent Group Chat (Команда агентов)
  function renderAgentLegend() {
    const el = document.getElementById("agent-legend");
    el.innerHTML = TEAM_AGENTS.map((a) => (
      '<div class="legend-item">' +
      '  <span class="legend-dot" style="background:' + a.color + '"></span>' +
      '  <span>' + escapeHtml(a.name) + '</span>' +
      '</div>'
    )).join("");
  }

  function buildTeamPlanData() {
    const h = state.hoursPerWeek;
    const w = state.weeks;
    const totalH = h * w;
    const gaps = getSortedGaps();
    const topGaps = gaps.slice(0, 3);
    const matchedVacCount = vacancies.filter((v) => evaluateVacancy(v).status === "match").length;

    const v1Hours = h + Math.max(2, Math.round(h * 0.35));

    const weekFocuses = [
      {
        title: "Неделя 1: " + topGaps[0].label + " (база и практика)",
        desc: "Разбор 15 типовых задач, конспект формул и мини-кейс на реальных данных без лишней теории."
      },
      {
        title: "Неделя 2: " + topGaps[1].label + " и продуктовые решения",
        desc: "Проектирование дерева метрик, разбор воронки и 2 коротких разбора пользовательских сценариев."
      },
      {
        title: "Неделя 3: " + topGaps[2].label + " и портфолио кейсов",
        desc: "Упаковка 2 сильных кейсов в формат STAR, оформление краткой карточки продукта и проверка гипотез."
      },
      {
        title: "Неделя 4: Мок-интервью и прицельные отклики",
        desc: "Тренировка ответов на 5 ключевых вопросов, доработка черновиков писем и отправка лучших откликов."
      }
    ];

    const planWeeks = [];
    for (let i = 0; i < w; i++) {
      const tpl = weekFocuses[i % weekFocuses.length];
      planWeeks.push({
        weekNum: i + 1,
        title: i < 4 ? tpl.title : "Неделя " + (i + 1) + ": Углубление кейсов и практика интервью",
        desc: i < 4 ? tpl.desc : "Закрепление слабых тем, разбор тестовых заданий и итерация по обратной связи от рекрутеров.",
        hours: h
      });
    }

    const questions = [
      "Как вы поймёте, что новая фича в B2B-продукте действительно сработала? Какие 3 метрики выберете?",
      "Пользовательский сценарий проседает на втором шаге воронки: как проверите причины через " + topGaps[0].label + "?",
      "Заказчик просит срочно добавить 5 функций в релиз, а времени хватает на 2. Как проведёте приоритизацию?",
      "Расскажите про учебный или практический проект, где требования менялись по ходу работы. Что вы сделали?",
      "Какую задачу в роли Junior PM вы бы взяли на себя в первую неделю на новом месте?"
    ];

    const messages = [
      {
        agentId: "coord",
        text: "Принял задачу: «" + state.teamGoal + "». Бюджет времени: " + h + " ч/нед на " + w + " нед (всего " + totalH + " ч). Подключаю команду по очереди."
      },
      {
        agentId: "career",
        text: "Для уверенного старта на Junior PM и смежных позициях работодатели чаще всего проверяют: понимание метрик, умение формулировать гипотезы, работу с требованиями и базовую аналитику."
      },
      {
        agentId: "gaps",
        text: "Сверил ваш текущий профиль навыков с рынком. Главные зоны роста сейчас: " + topGaps.map((g) => g.label + " (" + g.value + "/5)").join(", ") + ". Предлагаю сфокусироваться именно на них."
      },
      {
        agentId: "learn",
        tag: "Черновик v1",
        text: "Собрал первичный план v1: добавил полный курс теории, 4 больших проекта и ежедневную практику. По расчёту выходит " + v1Hours + " ч/нед."
      },
      {
        agentId: "critic",
        isCritic: true,
        tag: "Проверка нагрузки · v1 -> v2",
        text: "Останавливаю план v1: он требует " + v1Hours + " ч/нед при вашем лимите " + h + " ч/нед (перегруз на " + (v1Hours - h) + " ч каждую неделю). Прошу Агента обучения убрать дублирующую теорию и уложить практику ровно в " + h + " ч/нед."
      },
      {
        agentId: "learn",
        tag: "Финальный план v2",
        text: "Принято! Сократил теорию до коротких шпаргалок и оставил практические кейсы. Итоговый план v2 укладывается ровно в " + h + " ч/нед (" + totalH + " ч за " + w + " нед). Расписание уже обновилось справа."
      },
      {
        agentId: "interviewer",
        text: "Подобрал 5 практических вопросов для собеседования под ваши зоны роста (" + topGaps[0].label + " и " + topGaps[1].label + "). Список готов в правой колонке."
      },
      {
        agentId: "otkliki",
        text: "Со своей стороны сверил вакансии: сейчас подходят " + matchedVacCount + " из " + vacancies.length + " позиций. Черновики писем ждут вас на вкладке «Агент откликов»."
      }
    ];

    return { h, w, totalH, v1Hours, topGaps, planWeeks, questions, messages };
  }

  function renderPlanPanel(data) {
    document.getElementById("plan-budget-badge").textContent = data.h + " ч/нед · " + data.w + " нед";

    const weeksEl = document.getElementById("plan-weeks-list");
    weeksEl.innerHTML = data.planWeeks.map((wk) => (
      '<div class="week-card">' +
      '  <div class="week-head">' +
      '    <span class="week-name">' + escapeHtml(wk.title) + '</span>' +
      '    <span class="week-hours">' + wk.hours + ' ч</span>' +
      '  </div>' +
      '  <div class="week-desc">' + escapeHtml(wk.desc) + '</div>' +
      '</div>'
    )).join("");

    const qEl = document.getElementById("interview-questions-list");
    qEl.innerHTML = data.questions.map((q, idx) => (
      '<div class="question-item"><span class="question-num">' + (idx + 1) + '.</span>' + escapeHtml(q) + '</div>'
    )).join("");
  }

  function createTeamMessageNode(msg) {
    const agent = TEAM_AGENTS.find((a) => a.id === msg.agentId) || TEAM_AGENTS[0];
    const row = document.createElement("div");
    row.className = "msg-row agent" + (msg.isCritic ? " critic" : "");

    const tagHtml = msg.tag
      ? '<span class="badge ' + (msg.isCritic ? "badge-amber" : "badge-blue") + '" style="padding:2px 7px; font-size:10.5px;">' + escapeHtml(msg.tag) + '</span>'
      : "";

    row.innerHTML = [
      '<div class="avatar avatar-sm" style="background:' + agent.color + ';">' + agent.short + '</div>',
      '<div class="msg-bubble">',
      '  <div class="msg-sender" style="color:' + (msg.isCritic ? "#9A5B08" : agent.color) + ';">' + escapeHtml(agent.name) + ' ' + tagHtml + '</div>',
      '  <div>' + escapeHtml(msg.text) + '</div>',
      '</div>'
    ].join("");
    return row;
  }

  async function runTeamDiscussion(instant) {
    const runId = ++state.teamRunId;
    const data = buildTeamPlanData();
    const chat = document.getElementById("team-chat");
    const statusEl = document.getElementById("team-chat-status");

    chat.innerHTML = "";
    renderPlanPanel(data);

    if (instant) {
      data.messages.forEach((m) => chat.appendChild(createTeamMessageNode(m)));
      statusEl.textContent = "7 агентов · обсуждение завершено";
      chat.scrollTop = chat.scrollHeight;
      return;
    }

    statusEl.textContent = "Команда обсуждает ваш запрос...";

    for (let i = 0; i < data.messages.length; i++) {
      if (runId !== state.teamRunId) return;
      const m = data.messages[i];
      const agent = TEAM_AGENTS.find((a) => a.id === m.agentId) || TEAM_AGENTS[0];

      const typing = document.createElement("div");
      typing.className = "typing-indicator";
      typing.innerHTML = '<span>' + escapeHtml(agent.name) + ' печатает</span><span class="typing-dots"><span></span><span></span><span></span></span>';
      chat.appendChild(typing);
      chat.scrollTop = chat.scrollHeight;

      await new Promise((r) => setTimeout(r, 380));
      if (runId !== state.teamRunId) return;

      typing.remove();
      chat.appendChild(createTeamMessageNode(m));
      chat.scrollTop = chat.scrollHeight;
    }

    statusEl.textContent = "7 агентов · план v2 согласован";
  }

  // Tab 2 controls
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.preset;
      const p = PRESETS[key];
      if (!p) return;
      state.teamPreset = key;
      state.teamGoal = p.goal;
      state.hoursPerWeek = p.hours;
      state.weeks = p.weeks;

      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("active", b.dataset.preset === key));
      document.getElementById("team-goal-input").value = p.goal;
      document.getElementById("hours-slider").value = String(p.hours);
      document.getElementById("hours-val").textContent = p.hours + " ч/нед";
      document.getElementById("weeks-slider").value = String(p.weeks);
      document.getElementById("weeks-val").textContent = p.weeks + " нед";

      runTeamDiscussion(true);
    });
  });

  document.getElementById("team-goal-input").addEventListener("input", (e) => {
    state.teamGoal = e.target.value.trim() || "Подготовка к роли Junior Product Manager";
  });

  document.getElementById("hours-slider").addEventListener("input", (e) => {
    state.hoursPerWeek = Number(e.target.value);
    document.getElementById("hours-val").textContent = state.hoursPerWeek + " ч/нед";
    renderPlanPanel(buildTeamPlanData());
  });

  document.getElementById("weeks-slider").addEventListener("input", (e) => {
    state.weeks = Number(e.target.value);
    document.getElementById("weeks-val").textContent = state.weeks + " нед";
    renderPlanPanel(buildTeamPlanData());
  });

  document.getElementById("run-team-btn").addEventListener("click", () => {
    const instant = document.getElementById("instant-mode-chk").checked;
    runTeamDiscussion(instant);
  });

  document.getElementById("download-plan-btn").addEventListener("click", () => {
    const data = buildTeamPlanData();
    const md = [
      "# План развития (версия v2 после проверки Критика)",
      "",
      "- Цель: " + state.teamGoal,
      "- Бюджет времени: " + data.h + " ч/нед на " + data.w + " нед (всего " + data.totalH + " ч)",
      "- Главные зоны роста: " + data.topGaps.map((g) => g.label + " (" + g.value + "/5)").join(", "),
      "- Проверка Критика: черновик v1 (" + data.v1Hours + " ч/нед) сокращён до " + data.h + " ч/нед без перегруза.",
      "",
      "## План по неделям",
      ...data.planWeeks.map((wk) => "- **" + wk.title + "** (" + wk.hours + " ч): " + wk.desc),
      "",
      "## Вопросы к собеседованию (от Интервьюера)",
      ...data.questions.map((q, i) => (i + 1) + ". " + q),
      ""
    ].join("\n");

    triggerDownload("career_plan_v2.md", md, "text/markdown;charset=utf-8");
    showToast("План развития (.md) скачан");
  });

  // 7. Tab 3: Settings, Sliders & Guard Demo
  function renderSkillsSliders() {
    const wrap = document.getElementById("skills-sliders");
    wrap.innerHTML = SKILLS_META.map((s) => (
      '<div class="slider-group">' +
      '  <div class="slider-head">' +
      '    <span>' + escapeHtml(s.label) + '</span>' +
      '    <span id="skill-val-' + s.id + '" class="slider-val">' + state.skills[s.id] + ' / 5</span>' +
      '  </div>' +
      '  <input type="range" min="1" max="5" step="1" value="' + state.skills[s.id] + '" data-skill="' + s.id + '" />' +
      '</div>'
    )).join("");

    wrap.querySelectorAll("input[data-skill]").forEach((input) => {
      input.addEventListener("input", (e) => {
        const id = e.target.dataset.skill;
        const val = Number(e.target.value);
        state.skills[id] = val;
        document.getElementById("skill-val-" + id).textContent = val + " / 5";
        renderTab1();
        runTeamDiscussion(true);
      });
    });
  }

  document.getElementById("threshold-slider").addEventListener("input", (e) => {
    state.threshold = Number(e.target.value);
    document.getElementById("threshold-val").textContent = state.threshold + "%";
    renderTab1();
    runTeamDiscussion(true);
  });

  function updateLiveSyncBanner(matchedCount) {
    const weakest = getSortedGaps()[0];
    const banner = document.getElementById("live-sync-banner");
    if (banner) {
      banner.textContent = "Сейчас подходят " + matchedCount + " из " + vacancies.length + " вакансий · главная зона роста: " + weakest.label + " (" + weakest.value + "/5)";
    }
  }

  document.getElementById("guard-safe-btn").addEventListener("click", () => {
    const matched = vacancies.filter((v) => evaluateVacancy(v).status === "match").length;
    document.getElementById("guard-console").textContent = [
      "$ python run_otkliki.py",
      "[guard] Режим черновиков (dry-run): флаг --confirm не передан.",
      "[guard] Реальная отправка заблокирована.",
      "[ok] Сохранено " + matched + " черновиков писем в output/otkliki/letters/",
      "[ok] Журнал очереди записан в output/otkliki/queue.csv"
    ].join("\n");
    showToast("Проверка: без --confirm отправка заблокирована");
  });

  document.getElementById("guard-confirm-btn").addEventListener("click", () => {
    const matched = vacancies.filter((v) => evaluateVacancy(v).status === "match").length;
    document.getElementById("guard-console").textContent = [
      "$ python run_otkliki.py --send --confirm",
      "[guard] Получено явное подтверждение --confirm.",
      "[guard] Лимит безопасности: не более 5 писем за запуск, пауза между отправками.",
      "[ok] Проверено " + matched + " откликов, журнал аудита записан в output/otkliki/mailing_log.csv"
    ].join("\n");
    showToast("Проверка: с --confirm активирован контроль и журнал аудита");
  });

  // 8. Utilities
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function triggerDownload(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // 9. Init
  renderSkillsSliders();
  renderAgentLegend();
  renderTab1();
  runTeamDiscussion(true);
})();
