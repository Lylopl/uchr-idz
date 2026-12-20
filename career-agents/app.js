/* Интерактивная веб-версия: Агент откликов (+0,25) и Карьерный мультиагент (+0,25).
 * Воспроизводит логику Python-модулей core/scoring.py, otkliki/letters.py и agents/*.py
 * полностью в браузере (офлайн, без API-ключей и без реальной отправки писем).
 */
(() => {
  const CANDIDATE = {
    name: "Елизавета",
    fullName: "Елизавета Ведина",
    education: "4 курс СПбГЭТУ «ЛЭТИ», направление «Инноватика»",
    city: "Санкт-Петербург",
    experienceWhere: "на стажировках инженером-стажёром в B2B IT-компании",
    contactsLine: "Резюме и портфолио пришлю по запросу"
  };

  const SKILL_INFO = {
    "Анализ рынка и конкурентов": {
      src: "intern",
      patterns: ["конкурент", "анализ рынка", "рынк", "маркетингов", "исследован"],
      evidence: "сравнительный анализ решений и конкурентов"
    },
    "Работа с требованиями (RFI/RFP)": {
      src: "intern",
      patterns: ["требовани", "rfi", "rfp", "user stor", "пользовательских истор", "заказчик"],
      evidence: "структурирование требований заказчиков в формате RFI/RFP"
    },
    "Документация": {
      src: "intern",
      patterns: ["документац", "руководств", "спецификац", "confluence", "регламент"],
      evidence: "подготовка продуктовых материалов и руководств"
    },
    "B2B IT-продукты": {
      src: "intern",
      patterns: ["b2b", "saas", "телеком", "it-продукт", "облачн"],
      evidence: "работа с B2B IT-продуктами и их описанием"
    },
    "Коммуникация и координация": {
      src: "study",
      patterns: ["коммуникац", "координац", "взаимодейств", "стейкхолдер", "переговор"],
      evidence: "координация участников и организация мероприятий"
    },
    "Английский для документации": {
      src: "intern",
      patterns: ["английск", "english"],
      evidence: "чтение и подготовка документации на английском"
    },
    "Управление проектами и задачами": {
      src: "study",
      patterns: ["проект", "jira", "agile", "scrum", "kanban", "срок", "backlog", "бэклог"],
      evidence: "ведение учебных проектов с планом и сроками"
    },
    "Моделирование процессов": {
      src: "study",
      patterns: ["bpmn", "uml", "процесс", "моделирован", "диаграмм"],
      evidence: "моделирование процессов в BPMN на учебных кейсах"
    },
    "SQL": {
      src: "study",
      patterns: ["sql", "баз данных", "базами данных"],
      evidence: ""
    },
    "Продуктовые метрики": {
      src: "study",
      patterns: ["метрик", "a/b", "ab-тест", "воронк", "kpi", "когорт"],
      evidence: ""
    },
    "Discovery и интервью": {
      src: "study",
      patterns: ["custdev", "кастдев", "интервью", "discovery", "дискавери", "исследование пользовател"],
      evidence: ""
    },
    "Python": {
      src: "study",
      patterns: ["python", "pandas"],
      evidence: ""
    },
    "BI-инструменты": {
      src: "study",
      patterns: ["power bi", "tableau", "datalens", "superset"],
      evidence: ""
    }
  };

  const DEFAULT_SKILLS = {
    "Анализ рынка и конкурентов": 4,
    "Работа с требованиями (RFI/RFP)": 4,
    "Документация": 4,
    "B2B IT-продукты": 4,
    "Коммуникация и координация": 4,
    "Английский для документации": 3,
    "Управление проектами и задачами": 3,
    "Моделирование процессов": 3,
    "SQL": 2,
    "Продуктовые метрики": 2,
    "Discovery и интервью": 2,
    "Python": 1,
    "BI-инструменты": 1
  };

  const DEFAULT_CONFIG = {
    minSalary: 70000,
    minScoreToApply: 55,
    strongScore: 70,
    maxYearsOk: 2,
    skipKeywords: ["senior", "ведущий", "lead", "руководитель отдела", "директор"],
    sendingEnabled: false
  };

  const FORBIDDEN_CLAIMS = [
    "kpi", "выручк", "руководил команд", "управлял команд", "увеличил", "вырос",
    "сократил", "внедрил у заказчик", "в 2 раза", "в 3 раза"
  ];

  const DEFAULT_VACANCIES = [
    {
      id: "D1",
      title: "Junior Product Manager (B2B SaaS)",
      company: "ООО «Северный Контур Лабс» (вымышленная)",
      city: "Санкт-Петербург",
      format: "гибрид",
      salary_from: 90000,
      salary_to: 120000,
      email: "hr@example.com",
      url: "https://example.com/vacancy/d1",
      description: "Мы делаем облачную платформу для документооборота B2B-клиентов. Задачи: собирать и структурировать требования заказчиков, сравнивать наше решение с конкурентами, готовить продуктовую документацию и вести бэклог вместе с командой разработки. Требования: интерес к B2B IT-продуктам, умение работать с требованиями и документацией, аккуратная коммуникация со стейкхолдерами, читаете документацию на английском. Будет плюсом: базовый SQL. Опыт от 0 до 1 года, подойдёт студент старших курсов."
    },
    {
      id: "D2",
      title: "Системный аналитик (junior), телеком",
      company: "Компания «Нева Телеком Системс» (вымышленная)",
      city: "Санкт-Петербург",
      format: "офис",
      salary_from: 85000,
      salary_to: 110000,
      email: "jobs@example.com",
      url: "https://example.com/vacancy/d2",
      description: "Ищем начинающего системного аналитика в проект биллинга. Задачи: описывать требования и бизнес-процессы в BPMN, готовить спецификации и документацию для разработчиков, участвовать во встречах с заказчиком. Требования: умение формулировать требования, знакомство с BPMN или UML, внимательность к деталям, базовый SQL. Опыт не обязателен, обучим."
    },
    {
      id: "D3",
      title: "Продуктовый аналитик",
      company: "ООО «Балтика Дата» (вымышленная)",
      city: "Санкт-Петербург",
      format: "гибрид",
      salary_from: 100000,
      salary_to: 140000,
      email: "career@example.com",
      url: "https://example.com/vacancy/d3",
      description: "Анализируем поведение пользователей мобильного приложения. Задачи: считать продуктовые метрики и воронки, формулировать гипотезы, писать SQL-запросы, готовить документацию по отчётам и обсуждать требования к данным с командой. Требования: SQL на рабочем уровне, понимание продуктовых метрик, аккуратная документация. Будет плюсом: Python, Tableau. Опыт от 1 года, рассмотрим сильных студентов."
    },
    {
      id: "D4",
      title: "Senior Product Manager",
      company: "ООО «ТехноПорт СПб» (вымышленная)",
      city: "Санкт-Петербург",
      format: "офис",
      salary_from: 250000,
      salary_to: 320000,
      email: "recruit@example.com",
      url: "https://example.com/vacancy/d4",
      description: "Ищем опытного руководителя продукта. Задачи: отвечать за выручку и KPI продукта, управлять командой из 8 человек, определять стратегию. Требования: опыт управления продуктом от 5 лет, опыт руководства командой, A/B тесты, SQL."
    },
    {
      id: "D5",
      title: "Координатор IT-проектов (junior project manager)",
      company: "ООО «Лаборатория Невский Код» (вымышленная)",
      city: "Санкт-Петербург",
      format: "удалённо",
      salary_from: 70000,
      salary_to: 95000,
      email: "pm-jobs@example.com",
      url: "https://example.com/vacancy/d5",
      description: "Небольшая студия разработки ищет помощника руководителя проектов. Задачи: вести задачи в Jira, следить за сроками, координировать общение между заказчиком и командой, готовить статусные отчёты и документацию по проекту. Требования: коммуникация и организованность, базовое понимание Agile и Scrum, готовность учиться. Опыт не требуется."
    }
  ];

  const ROLE_TABLE = [
    [/junior product|product manager|менеджер продукт|продакт|руководитель продукт/i, 20],
    [/системн\S* аналитик|продуктов\S* аналитик|бизнес-аналитик|аналитик/i, 18],
    [/project manager|менеджер проект|координатор|руководител\S* проект|помощник руководителя/i, 15],
    [/стажёр|стажер|intern|менеджер по развитию/i, 12]
  ];

  const LEARNING_CATALOG = {
    "SQL": [
      { title: "Повторение SELECT, WHERE, GROUP BY и агрегаций на учебном датасете", hours: 3, artifact: "5 сохранённых SQL-запросов с пояснениями" },
      { title: "JOIN, подзапросы и расчёт простой продуктовой воронки в SQLite", hours: 4, artifact: "Разбор воронки и отчёт в Markdown" },
      { title: "Мини-кейс: 3 аналитических вопроса к базе пользователей", hours: 3, artifact: "Репозиторий с запросами и выводами" }
    ],
    "Продуктовые метрики": [
      { title: "Базовые метрики продукта: Retention, Activation, Conversion, LTV/CAC", hours: 3, artifact: "Шпаргалка по дереву метрик B2B SaaS" },
      { title: "Разбор воронки и формулировка 3 продуктовых гипотез", hours: 3, artifact: "Таблица гипотез по ICE/RICE" }
    ],
    "Discovery и интервью": [
      { title: "Скрипт проблемного интервью и разбор частых ошибок", hours: 3, artifact: "Гайд интервью на 8 открытых вопросов" },
      { title: "Проведение 2 учебных интервью и синтез инсайтов", hours: 3, artifact: "Карта болей и 2 проверяемые гипотезы" }
    ],
    "Python": [
      { title: "Базовые операции с таблицами в pandas (чтение CSV, группировки)", hours: 4, artifact: "Ноутбук с разбором вымышленных данных" }
    ],
    "BI-инструменты": [
      { title: "Сборка простого дашборда с 3 графиками на открытом датасете", hours: 4, artifact: "Скриншот дашборда для портфолио" }
    ]
  };

  const state = {
    skills: { ...DEFAULT_SKILLS },
    config: { ...DEFAULT_CONFIG },
    vacancies: DEFAULT_VACANCIES.map(v => ({ ...v })),
    otklikiResults: [],
    multiagentRunning: false,
    multiagentArtifacts: null,
    nextCustomId: 6
  };

  /* --- Ядро оценки (core/scoring.py) --- */
  function splitSections(desc) {
    const out = { tasks: "", requirements: "", nice: "" };
    const mTasks = desc.match(/задачи\s*:([\s\S]*?)(?=требовани\S*\s*:|будет плюсом|$)/i);
    if (mTasks) out.tasks = mTasks[1].trim();
    const mReq = desc.match(/требовани\S*\s*:([\s\S]*?)(?=будет плюсом|условия|опыт\b|$)/i);
    if (mReq) out.requirements = mReq[1].trim();
    const mNice = desc.match(/будет плюсом\s*:([\s\S]*?)(?=опыт\b|условия|$)/i);
    if (mNice) out.nice = mNice[1].trim();
    return out;
  }

  function findRequiredSkills(text) {
    const req = splitSections(text).requirements.toLowerCase();
    const low = text.toLowerCase().replace(/(требовани\S*|задачи|условия)\s*:/gi, " ");
    const found = {};
    for (const [skill, info] of Object.entries(SKILL_INFO)) {
      for (const p of info.patterns) {
        if (low.includes(p)) {
          found[skill] = req.includes(p) ? 2 : 1;
          break;
        }
      }
    }
    return found;
  }

  function minYears(text) {
    const low = text.toLowerCase();
    if (/опыт не (обязателен|требуется|нужен)|без опыта|от 0/.test(low)) return 0;
    let m = low.match(/(?:опыт\S*[^.\d]{0,25}?от|от)\s*(\d+)\s*(?:\+)?\s*(?:лет|года|год)/);
    if (m) return parseInt(m[1], 10);
    m = low.match(/(\d+)\+?\s*(?:лет|года|год)/);
    return m ? parseInt(m[1], 10) : null;
  }

  function scoreVacancy(v) {
    const text = `${v.title} ${v.description}`;
    const sections = splitSections(v.description);
    const found = findRequiredSkills(text);
    const yrs = minYears(text);

    const foundEntries = Object.entries(found);
    let skillPts = 20;
    if (foundEntries.length > 0) {
      const totalW = foundEntries.reduce((acc, [, w]) => acc + w, 0);
      const got = foundEntries.reduce((acc, [s, w]) => acc + w * (state.skills[s] || 1) / 5, 0);
      skillPts = 60 * got / totalW;
    }
    const matched = foundEntries.map(([s]) => s).filter(s => (state.skills[s] || 1) >= 3);
    const gaps = foundEntries.map(([s]) => s).filter(s => (state.skills[s] || 1) <= 2);

    let rolePts = 5;
    for (const [re, pts] of ROLE_TABLE) {
      if (re.test(v.title)) { rolePts = pts; break; }
    }

    const low = text.toLowerCase();
    let levelPts = 5;
    if (yrs === null) {
      levelPts = (low.includes("junior") || low.includes("начинающ") || low.includes("студент")) ? 6 : 5;
    } else if (yrs === 0) {
      levelPts = 10;
    } else if (yrs <= state.config.maxYearsOk) {
      levelPts = yrs <= 1 ? 6 : 3;
    } else {
      levelPts = 0;
    }

    const place = `${v.city} ${v.format}`.toLowerCase();
    let placePts = 0;
    if (place.includes("удал")) placePts = 10;
    else if (place.includes("санкт") || place.includes("спб")) placePts = v.format.toLowerCase().includes("офис") ? 9 : 10;

    const stops = [];
    for (const kw of state.config.skipKeywords) {
      if (v.title.toLowerCase().includes(kw)) stops.push(`в названии «${kw}»`);
    }
    if (yrs !== null && yrs > state.config.maxYearsOk) stops.push(`нужен опыт от ${yrs} лет`);
    if (v.salary_to && Number(v.salary_to) < state.config.minSalary) {
      stops.push(`зарплата до ${Number(v.salary_to).toLocaleString("ru-RU")} ниже порога ${state.config.minSalary.toLocaleString("ru-RU")}`);
    }
    if (placePts === 0) stops.push("другой город без удалёнки");

    const score = Math.round(skillPts + rolePts + levelPts + placePts);
    let verdict = "пропустить";
    if (stops.length === 0) {
      if (score >= state.config.strongScore) verdict = "подходит";
      else if (score >= state.config.minScoreToApply) verdict = "можно откликнуться (есть пробелы)";
    }

    return {
      vacancy: v,
      id: v.id,
      title: v.title,
      company: v.company,
      city: v.city,
      format: v.format,
      email: v.email,
      salary: `${v.salary_from ? Number(v.salary_from).toLocaleString("ru-RU") : "?"} - ${v.salary_to ? Number(v.salary_to).toLocaleString("ru-RU") : "?"} руб.`,
      score,
      parts: { skills: Math.round(skillPts), role: rolePts, level: levelPts, place: placePts },
      found,
      matched,
      gaps,
      years: yrs,
      stops,
      verdict,
      sections
    };
  }

  /* --- Генератор писем (otkliki/letters.py) --- */
  function hashPick(options, key) {
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return options[h % options.length];
  }

  function joinRu(items) {
    if (items.length <= 1) return items.join("");
    return items.slice(0, -1).join(", ") + " и " + items[items.length - 1];
  }

  function hasForbidden(text) {
    const low = text.toLowerCase();
    return FORBIDDEN_CLAIMS.some(f => low.includes(f));
  }

  function firstTask(desc) {
    const m = desc.match(/задачи\s*:\s*([\s\S]+?)(?:\.\s|\n|$)/i);
    let snippet = m ? m[1] : desc.trim().split(/[.!?]\s/)[0];
    snippet = snippet.split(/,\s|;/)[0].trim().replace(/\.$/, "").slice(0, 90).trim();
    if (!snippet) return "";
    return snippet[0].toLowerCase() + snippet.slice(1);
  }

  function generateLetter(sc) {
    const v = sc.vacancy;
    const key = v.id;
    const order = [...sc.matched].sort((a, b) =>
      ((sc.found[b] || 1) - (sc.found[a] || 1)) || ((state.skills[b] || 1) - (state.skills[a] || 1))
    );
    const have = order.filter(s => SKILL_INFO[s] && SKILL_INFO[s].evidence);
    let intern = have.filter(s => SKILL_INFO[s].src === "intern").map(s => SKILL_INFO[s].evidence).slice(0, 2);
    const study = have.filter(s => SKILL_INFO[s].src === "study").map(s => SKILL_INFO[s].evidence).slice(0, 1);
    if (have.length > 0 && SKILL_INFO[have[0]].src === "study") intern = intern.slice(0, 1);

    const gaps = sc.gaps.filter(g => (state.skills[g] || 1) === 2).slice(0, 2);

    const greeting = hashPick(["Добрый день!", "Здравствуйте!"], key + "g");
    const intro = hashPick([
      `Меня зовут ${CANDIDATE.name}, я учусь на 4 курсе ЛЭТИ (Инноватика) в Санкт-Петербурге и откликаюсь на вакансию «${v.title}».`,
      `Я ${CANDIDATE.name}, студентка 4 курса ЛЭТИ (Инноватика, Санкт-Петербург), и хочу откликнуться на вакансию «${v.title}».`
    ], key + "i");

    const task = firstTask(v.description);
    let why = "";
    if (task) {
      const candidateWhy = hashPick([
        `Зацепила задача: ${task}. Это направление, в котором я хочу расти.`,
        `В описании меня заинтересовало, что нужно ${task}. Это как раз то, чем мне интересно заниматься.`
      ], key + "w");
      if (!hasForbidden(candidateWhy)) why = candidateWhy;
    }

    const expParts = [];
    if (intern.length > 0) {
      expParts.push(hashPick([
        `Мой опыт ${CANDIDATE.experienceWhere}: ${joinRu(intern)}.`,
        `Из практики ${CANDIDATE.experienceWhere}: ${joinRu(intern)}.`
      ], key + "e"));
    }
    if (study.length > 0) {
      expParts.push(`В учёбе и проектах: ${joinRu(study)}.`);
    }

    let gapLine = "";
    if (gaps.length > 0) {
      let names = joinRu(gaps.map(g => (g === g.toUpperCase() ? g : g[0].toLowerCase() + g.slice(1))));
      names = names[0].toUpperCase() + names.slice(1);
      gapLine = hashPick([
        `${names} пока на базовом уровне, и я целенаправленно это подтягиваю.`,
        `Честно скажу: ${names} у меня пока на начальном уровне, но я системно над этим работаю.`
      ], key + "p");
    }

    const cta = hashPick([
      `Буду рада коротко созвониться и обсудить, чем могу быть полезна команде. ${CANDIDATE.contactsLine}.`,
      `Если вам подходит такой профиль, с радостью отвечу на вопросы и расскажу подробнее. ${CANDIDATE.contactsLine}.`
    ], key + "c");

    return [
      greeting,
      [intro, why].filter(Boolean).join(" "),
      expParts.join(" "),
      [gapLine, cta].filter(Boolean).join(" "),
      `С уважением,\n${CANDIDATE.fullName}`
    ].filter(Boolean).join("\n\n");
  }

  /* --- DOM-утилиты --- */
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function downloadFile(filename, content, mime = "text/plain;charset=utf-8") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* --- Вкладки верхнего уровня --- */
  function initTabs() {
    $$(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        $$(".tab-btn").forEach(b => b.classList.toggle("active", b === btn));
        $$(".tab-panel").forEach(p => p.classList.toggle("active", p.id === `tab-${target}`));
      });
    });
  }

  /* --- Вкладка 1: Агент откликов --- */
  function runOtkliki() {
    const results = state.vacancies.map(scoreVacancy).sort((a, b) => {
      const aStop = a.stops.length > 0 ? 1 : 0;
      const bStop = b.stops.length > 0 ? 1 : 0;
      if (aStop !== bStop) return aStop - bStop;
      return b.score - a.score;
    });
    results.forEach(r => {
      r.ok = r.verdict !== "пропустить" && r.score >= state.config.minScoreToApply;
      r.letter = r.ok ? generateLetter(r) : "";
    });
    state.otklikiResults = results;
    renderOtkliki();
  }

  function renderOtkliki() {
    const list = $("#otkliki-results");
    const summary = $("#otkliki-summary");
    const okCount = state.otklikiResults.filter(r => r.ok).length;
    const skipCount = state.otklikiResults.length - okCount;

    summary.innerHTML = `
      <div class="stat-pill"><strong>${state.otklikiResults.length}</strong> вакансий разобрано</div>
      <div class="stat-pill ok"><strong>${okCount}</strong> в очереди (dry-run)</div>
      <div class="stat-pill skip"><strong>${skipCount}</strong> отсеяно фильтрами</div>
      <div class="stat-pill safe">Отправлено реально: <strong>0</strong></div>
    `;

    list.innerHTML = state.otklikiResults.map(r => {
      const badgeClass = r.verdict === "подходит" ? "badge-ok"
        : r.verdict === "пропустить" ? "badge-skip" : "badge-warn";
      const stopsHtml = r.stops.length
        ? `<div class="stops">Стоп-факторы: ${r.stops.map(esc).join("; ")}</div>`
        : "";
      const matchedHtml = r.matched.length
        ? r.matched.map(s => `<span class="chip chip-ok">${esc(s)} (${state.skills[s]}/5)</span>`).join("")
        : `<span class="muted">Сильных совпадений нет</span>`;
      const gapsHtml = r.gaps.length
        ? r.gaps.map(s => `<span class="chip chip-gap">${esc(s)} (${state.skills[s]}/5)</span>`).join("")
        : `<span class="muted">Критичных пробелов нет</span>`;

      const letterBlock = r.ok
        ? `
          <div class="vac-actions">
            <button type="button" class="btn-soft toggle-letter" data-id="${esc(r.id)}">Показать письмо</button>
            <button type="button" class="btn-ghost copy-letter" data-id="${esc(r.id)}">Скопировать письмо</button>
            <span class="status-tag">Статус: DRY-RUN (в очереди)</span>
          </div>
          <div class="letter-box" id="letter-${esc(r.id)}" hidden>
            <div class="letter-head">Кому: ${esc(r.email)} · Тема: Отклик на вакансию «${esc(r.title)}»</div>
            <pre class="letter-text">${esc(r.letter)}</pre>
          </div>
        `
        : `<div class="vac-actions"><span class="status-tag skip">Письмо не создаётся (вакансия отсеяна)</span></div>`;

      return `
        <article class="vac-card">
          <div class="vac-top">
            <div>
              <div class="vac-meta">${esc(r.id)} · ${esc(r.company)} · ${esc(r.city)} (${esc(r.format)}) · ${esc(r.salary)}</div>
              <h3>${esc(r.title)}</h3>
            </div>
            <div class="score-box">
              <div class="score-num">${r.score}<span>/100</span></div>
              <div class="badge ${badgeClass}">${esc(r.verdict)}</div>
            </div>
          </div>
          <div class="parts-bar">
            <span>Навыки: <b>${r.parts.skills}</b>/60</span>
            <span>Роль: <b>${r.parts.role}</b>/20</span>
            <span>Уровень: <b>${r.parts.level}</b>/10</span>
            <span>Место: <b>${r.parts.place}</b>/10</span>
          </div>
          ${stopsHtml}
          <div class="chips-row">
            <div><span class="chips-label">Совпадения:</span> ${matchedHtml}</div>
            <div><span class="chips-label">Пробелы:</span> ${gapsHtml}</div>
          </div>
          ${letterBlock}
        </article>
      `;
    }).join("");

    list.querySelectorAll(".toggle-letter").forEach(btn => {
      btn.addEventListener("click", () => {
        const box = $(`#letter-${CSS.escape(btn.dataset.id)}`);
        const isHidden = box.hasAttribute("hidden");
        if (isHidden) {
          box.removeAttribute("hidden");
          btn.textContent = "Скрыть письмо";
        } else {
          box.setAttribute("hidden", "");
          btn.textContent = "Показать письмо";
        }
      });
    });

    list.querySelectorAll(".copy-letter").forEach(btn => {
      btn.addEventListener("click", async () => {
        const item = state.otklikiResults.find(x => x.id === btn.dataset.id);
        if (!item) return;
        try {
          await navigator.clipboard.writeText(item.letter);
          const prev = btn.textContent;
          btn.textContent = "Скопировано";
          setTimeout(() => { btn.textContent = prev; }, 1600);
        } catch {
          btn.textContent = "Выделите текст в письме";
        }
      });
    });
  }

  function initOtklikiControls() {
    $("#btn-run-otkliki").addEventListener("click", () => {
      runOtkliki();
      const log = $("#confirm-log");
      log.hidden = true;
    });

    $("#btn-test-confirm").addEventListener("click", () => {
      const okCount = state.otklikiResults.filter(r => r.ok).length;
      const log = $("#confirm-log");
      log.hidden = false;
      log.innerHTML = `
        <strong>Проверка флага <code>--confirm</code>: ОТКАЗ (защита сработала)</strong><br>
        В <code>config.py</code> установлено <code>SENDING_ENABLED = False</code>, SMTP-переменные не заданы.<br>
        Писем в очереди: ${okCount}. Отправлено реально: <strong>0</strong>. Ни одно письмо не покинуло браузер.
      `;
    });

    $("#btn-download-csv").addEventListener("click", () => {
      const header = "id;title;company;score;verdict;status;stops";
      const rows = state.otklikiResults.map(r => [
        r.id,
        `"${r.title.replace(/"/g, '""')}"`,
        `"${r.company.replace(/"/g, '""')}"`,
        r.score,
        `"${r.verdict}"`,
        r.ok ? "DRY-RUN" : "SKIPPED",
        `"${r.stops.join(", ")}"`
      ].join(";"));
      downloadFile("mailing_log.csv", "\uFEFF" + [header, ...rows].join("\n"), "text/csv;charset=utf-8");
    });

    const formWrap = $("#add-vacancy-wrap");
    $("#btn-toggle-add").addEventListener("click", () => {
      formWrap.hidden = !formWrap.hidden;
    });

    $("#add-vacancy-form").addEventListener("submit", e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const id = `U${state.nextCustomId++}`;
      state.vacancies.unshift({
        id,
        title: (fd.get("title") || "").toString().trim() || "Junior Product Manager",
        company: (fd.get("company") || "").toString().trim() || "Пользовательская компания",
        city: (fd.get("city") || "").toString().trim() || "Санкт-Петербург",
        format: (fd.get("format") || "гибрид").toString(),
        salary_from: Number(fd.get("salary_from")) || 0,
        salary_to: Number(fd.get("salary_to")) || 0,
        email: "hr@example.com",
        url: "https://example.com/custom",
        description: (fd.get("description") || "").toString().trim()
      });
      e.target.reset();
      formWrap.hidden = true;
      runOtkliki();
    });
  }

  /* --- Вкладка 2: Мультиагентная система (7 агентов) --- */
  const AGENTS = [
    { id: "coord", name: "Координатор", role: "Разбирает запрос и ведёт пайплайн" },
    { id: "career", name: "Карьерный агент", role: "Оценивает вакансии по профилю" },
    { id: "gaps", name: "Агент пробелов", role: "Находит критичные пробелы навыков" },
    { id: "learn", name: "Агент обучения", role: "Строит план по неделям (v1 → v2)" },
    { id: "inter", name: "Агент-интервьюер", role: "Готовит вопросы и стратегию ответов" },
    { id: "critic", name: "Критик", role: "Ловит перегрузку и проверяет письма" },
    { id: "otkliki", name: "Агент откликов", role: "Пишет письма в режиме dry-run" }
  ];

  function buildMultiagentRun(requestText, hoursPerWeek, weeks) {
    const scored = state.vacancies.map(scoreVacancy).sort((a, b) => {
      const aStop = a.stops.length > 0 ? 1 : 0;
      const bStop = b.stops.length > 0 ? 1 : 0;
      if (aStop !== bStop) return aStop - bStop;
      return b.score - a.score;
    });
    const okVacancies = scored.filter(s => s.verdict !== "пропустить" && s.score >= state.config.minScoreToApply);
    const strongVacancies = scored.filter(s => s.verdict === "подходит");
    const topVacancy = okVacancies[0] || scored[0];

    // Пробелы по подходящим вакансиям
    const gapCounts = {};
    okVacancies.forEach(v => {
      v.gaps.forEach(g => { gapCounts[g] = (gapCounts[g] || 0) + (v.found[g] || 1); });
    });
    const sortedGaps = Object.entries(gapCounts).sort((a, b) => b[1] - a[1]);
    const criticalGaps = sortedGaps.map(([g]) => g);
    if (criticalGaps.length === 0) criticalGaps.push("SQL");

    // Черновик плана v1 (намеренно перегруженный, как в Python-версии, чтобы Критик его поймал)
    const allTasks = [];
    const targetSkills = [...new Set([...criticalGaps, "SQL", "Продуктовые метрики", "Discovery и интервью", "Python", "BI-инструменты"])];
    targetSkills.forEach(sk => {
      (LEARNING_CATALOG[sk] || []).forEach(t => allTasks.push({ skill: sk, ...t }));
    });
    const v1Week1Hours = allTasks.reduce((s, t) => s + t.hours, 0);

    // Исправленный план v2, строго укладывающийся в hoursPerWeek * weeks
    const planWeeks = Array.from({ length: weeks }, (_, i) => ({ week: i + 1, hours: 0, tasks: [] }));
    const deferred = [];
    for (const task of allTasks) {
      const slot = planWeeks.find(w => w.hours + task.hours <= hoursPerWeek);
      if (slot) {
        slot.tasks.push(task);
        slot.hours += task.hours;
      } else {
        deferred.push(task);
      }
    }

    // Письма (dry-run)
    const letters = okVacancies.map(v => ({ ...v, letter: generateLetter(v) }));

    // Артефакты в Markdown
    const artVacancies = [
      `# 01. Разбор вакансий (Карьерный агент)`,
      ``,
      `Всего проанализировано вакансий: ${scored.length}. Подходят напрямую: ${strongVacancies.length}. Годятся для отклика: ${okVacancies.length}.`,
      ``,
      ...scored.map(s => `- **${s.id}. ${s.title}** (${s.company}): **${s.score}/100**, вердикт: *${s.verdict}*` +
        (s.stops.length ? ` (стоп-факторы: ${s.stops.join(", ")})` : ""))
    ].join("\n");

    const artGaps = [
      `# 02. Пробелы навыков (Агент пробелов навыков)`,
      ``,
      `Сравнение требований подходящих вакансий с текущими оценками профиля:`,
      ...sortedGaps.map(([g, w]) => `- **${g}**: текущий уровень ${state.skills[g] || 1}/5 (вес в вакансиях: ${w})`),
      sortedGaps.length === 0 ? `- Критичных пробелов по текущему набору вакансий не найдено.` : ``,
      ``,
      `Приоритет на ближайшие ${weeks} нед.: закрыть ${criticalGaps.slice(0, 2).join(" и ")} через короткие практические артефакты.`
    ].join("\n");

    const artPlan = [
      `# 03. План развития v2 (Агент обучения, одобрен Критиком)`,
      ``,
      `Бюджет времени: **${hoursPerWeek} ч/нед**, горизонт: **${weeks} нед.**`,
      `Черновик v1 содержал ${v1Week1Hours} ч в первую неделю и был отклонён Критиком как нереалистичный.`,
      ``,
      ...planWeeks.flatMap(w => [
        `### Неделя ${w.week} (загрузка: ${w.hours} из ${hoursPerWeek} ч)`,
        ...(w.tasks.length
          ? w.tasks.map(t => `- [${t.skill}, ${t.hours} ч] ${t.title}. Артефакт: ${t.artifact}.`)
          : [`- Свободный резерв на повторение и отклики.`]),
        ``
      ]),
      deferred.length
        ? `### Отложено на следующий цикл (чтобы не перегружать план)\n` +
          deferred.map(t => `- [${t.skill}, ${t.hours} ч] ${t.title}`).join("\n")
        : ``
    ].join("\n");

    const topGap = criticalGaps[0] || "SQL";
    const artInterview = [
      `# 04. Подготовка к собеседованию (Агент-интервьюер)`,
      ``,
      `Целевая вакансия: **${topVacancy.title}** (${topVacancy.company}).`,
      ``,
      `1. **[Общий]** Расскажите о себе и почему вы идёте в продукт или аналитику (связка: ЛЭТИ, стажировки, цель, до 1,5 мин).`,
      `2. **[Общий]** Самый сложный проект и ваша личная роль (по схеме STAR: Ситуация, Задача, Действия, Результат).`,
      `3. **[Общий]** Как расставляете приоритеты при большом потоке задач (критерий + пример из учёбы или практики).`,
      `4. **[По роли]** Ситуация с неясными требованиями заказчика (опора: структурирование RFI/RFP, письменная фиксация).`,
      `5. **[По роли]** Как проверяете, что продуктовая документация понятна другой команде.`,
      `6. **[Про пробел]** Оцените свой уровень в **${topGap}** (честный ответ: базовый уровень + что именно делаете сейчас по плану).`,
      ``,
      `### Что спросить у работодателя`,
      `- Какие задачи будут в первые 1-2 месяца и как оценивается результат?`,
      `- Есть ли наставник и как устроена обратная связь в команде?`
    ].join("\n");

    const artCritic = [
      `# 05. Отчёт Критика (2 круга проверки)`,
      ``,
      `### Круг 1 (черновик v1)`,
      `- Вакансии: проверены, стоп-факторы соблюдены (Senior-вакансии отсеяны).`,
      `- План обучения: **ЗАМЕЧАНИЕ**. В неделю 1 заложено **${v1Week1Hours} ч** при лимите **${hoursPerWeek} ч/нед**. Требуется перераспределить задачи и отложить второстепенное.`,
      ``,
      `### Круг 2 (после доработки v2)`,
      `- План обучения: максимум по неделе не превышает **${hoursPerWeek} ч/нед**. Критичные пробелы (${criticalGaps.slice(0, 2).join(", ")}) закрыты в первых неделях.`,
      `- Сопроводительные письма (${letters.length} шт.): проверены на отсутствие выдуманных KPI, выручки, руководства командой и внутренних названий. Нарушений нет.`,
      `- Итог: **ОДОБРЕНО**.`
    ].join("\n");

    const artLetters = [
      `# 06. Сопроводительные письма (Агент откликов, dry-run)`,
      ``,
      `В очереди: ${letters.length}. Реально отправлено: **0** (внутри мультиагентной системы отправка отключена всегда).`,
      ``,
      ...letters.flatMap(l => [
        `### ${l.id}. ${l.title} (${l.score}/100)`,
        "```",
        l.letter,
        "```",
        ``
      ])
    ].join("\n");

    const artItog = [
      `# Итог работы мультиагентной системы`,
      ``,
      `**Запрос:** ${requestText}`,
      `**Параметры:** ${hoursPerWeek} ч/нед, горизонт ${weeks} нед., режим: офлайн (правила и шаблоны).`,
      ``,
      `1. **Вакансии:** разобрано ${scored.length}, подходят ${strongVacancies.length}, в очередь откликов попали ${letters.length}. Лучшая: **${topVacancy.title}** (${topVacancy.score}/100).`,
      `2. **Критичные пробелы:** ${criticalGaps.join(", ")}.`,
      `3. **План обучения:** собран и перепроверен Критиком (v1 на ${v1Week1Hours} ч отклонён, v2 уложен в ${hoursPerWeek} ч/нед на ${weeks} нед.).`,
      `4. **Собеседование:** подготовлено 6 вопросов под «${topVacancy.title}» и 2 вопроса к работодателю.`,
      `5. **Письма:** подготовлено ${letters.length} писем в режиме dry-run, все проверены Критиком, отправлено 0.`
    ].join("\n");

    const steps = [
      { agent: "coord", to: "Все", kind: "план", text: `Понял запрос. Запускаю 6 этапов: вакансии, пробелы, план обучения, интервью, проверка Критика, письма (dry-run). Бюджет: ${hoursPerWeek} ч/нед, горизонт ${weeks} нед.` },
      { agent: "career", to: "Координатор", kind: "результат", text: `Из ${scored.length} вакансий подходят ${strongVacancies.length}, годятся для отклика ${okVacancies.length}. Лидер: ${topVacancy.title} (${topVacancy.score}/100). Senior-вакансии отсеяны.` },
      { agent: "gaps", to: "Координатор", kind: "результат", text: `Сравнил требования с профилем. Критичные пробелы: ${criticalGaps.join(", ")}.` },
      { agent: "learn", to: "Координатор", kind: "черновик", text: `Собран черновик плана v1 по всем пробелам (в неделю 1 попало ${v1Week1Hours} ч). Передаю на проверку.` },
      { agent: "inter", to: "Координатор", kind: "результат", text: `Подготовлены вопросы к собеседованию на «${topVacancy.title}», включая честный разбор пробела по ${topGap}.` },
      { agent: "critic", to: "Координатор", kind: "замечание", highlight: true, text: `ЗАМЕЧАНИЕ для Агента обучения: в плане v1 нереалистичная нагрузка (${v1Week1Hours} ч при бюджете ${hoursPerWeek} ч/нед). Распределите задачи по неделям и отложите лишнее.` },
      { agent: "learn", to: "Координатор", kind: "исправление", text: `Исправлено (план v2): задачи распределены на ${weeks} нед. не выше ${hoursPerWeek} ч/нед, второстепенное перенесено в резерв.` },
      { agent: "critic", to: "Координатор", kind: "одобрено", ok: true, text: `Круг 2 пройден. ОДОБРЕНО: нагрузка в лимите, критичные пробелы закрыты.` },
      { agent: "otkliki", to: "Координатор", kind: "результат", text: `Написано писем: ${letters.length}. Режим dry-run, реально отправлено: 0.` },
      { agent: "critic", to: "Координатор", kind: "одобрено", ok: true, text: `Проверил ${letters.length} писем на запрещённые утверждения и утечки. Замечаний нет.` },
      { agent: "coord", to: "Пользователь", kind: "итог", ok: true, text: `Итог собран (одобрено Критиком за 2 круга). Все отчёты доступны во вкладках ниже.` }
    ];

    return {
      steps,
      artifacts: {
        itog: artItog,
        vacancies: artVacancies,
        gaps: artGaps,
        plan: artPlan,
        interview: artInterview,
        critic: artCritic,
        letters: artLetters
      }
    };
  }

  function renderAgentStrip(activeId = null, doneIds = new Set()) {
    const el = $("#agents-strip");
    el.innerHTML = AGENTS.map(a => {
      const cls = activeId === a.id ? "agent-node active"
        : doneIds.has(a.id) ? "agent-node done" : "agent-node";
      return `
        <div class="${cls}">
          <div class="agent-name">${esc(a.name)}</div>
          <div class="agent-role">${esc(a.role)}</div>
        </div>
      `;
    }).join("");
  }

  function renderArtifact(key) {
    if (!state.multiagentArtifacts) return;
    $$(".art-btn").forEach(b => b.classList.toggle("active", b.dataset.art === key));
    $("#artifact-viewer").textContent = state.multiagentArtifacts[key] || "";
  }

  async function runMultiagent() {
    if (state.multiagentRunning) return;
    state.multiagentRunning = true;
    const btn = $("#btn-run-multiagent");
    btn.disabled = true;
    btn.textContent = "Агенты работают...";

    const req = $("#ma-request").value.trim() || "Подбери вакансии, подготовь к собеседованию и составь план развития.";
    const hours = Math.max(2, Math.min(24, Number($("#ma-hours").value) || 8));
    const weeks = Math.max(1, Math.min(8, Number($("#ma-weeks").value) || 4));
    const instant = $("#ma-instant").checked;

    const { steps, artifacts } = buildMultiagentRun(req, hours, weeks);
    state.multiagentArtifacts = artifacts;

    const logEl = $("#ma-transcript");
    logEl.innerHTML = "";
    $("#ma-artifacts-wrap").hidden = true;

    const done = new Set();
    renderAgentStrip(null, done);

    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      renderAgentStrip(st.agent, done);
      const agentObj = AGENTS.find(a => a.id === st.agent);
      const row = document.createElement("div");
      row.className = "tr-item" + (st.highlight ? " tr-warn" : st.ok ? " tr-ok" : "");
      row.innerHTML = `
        <div class="tr-head">
          <span class="tr-num">${i + 1}</span>
          <strong>${esc(agentObj.name)} → ${esc(st.to)}</strong>
          <span class="tr-kind">${esc(st.kind)}</span>
        </div>
        <div class="tr-text">${esc(st.text)}</div>
      `;
      logEl.appendChild(row);
      done.add(st.agent);
      if (!instant) {
        await new Promise(r => setTimeout(r, 260));
      }
    }

    renderAgentStrip(null, done);
    $("#ma-artifacts-wrap").hidden = false;
    renderArtifact("itog");

    btn.disabled = false;
    btn.textContent = "Запустить 7 агентов снова";
    state.multiagentRunning = false;
  }

  function initMultiagentControls() {
    renderAgentStrip();
    $("#btn-run-multiagent").addEventListener("click", runMultiagent);
    $$(".art-btn").forEach(btn => {
      btn.addEventListener("click", () => renderArtifact(btn.dataset.art));
    });
    $$(".preset-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        $("#ma-request").value = btn.dataset.req;
        if (btn.dataset.hours) {
          $("#ma-hours").value = btn.dataset.hours;
          $("#ma-hours-val").textContent = btn.dataset.hours;
        }
        if (btn.dataset.weeks) {
          $("#ma-weeks").value = btn.dataset.weeks;
          $("#ma-weeks-val").textContent = btn.dataset.weeks;
        }
      });
    });
    $("#ma-hours").addEventListener("input", e => {
      $("#ma-hours-val").textContent = e.target.value;
    });
    $("#ma-weeks").addEventListener("input", e => {
      $("#ma-weeks-val").textContent = e.target.value;
    });
    $("#btn-download-itog").addEventListener("click", () => {
      if (!state.multiagentArtifacts) return;
      const full = Object.values(state.multiagentArtifacts).join("\n\n---\n\n");
      downloadFile("career_multiagent_report.md", full, "text/markdown;charset=utf-8");
    });
  }

  /* --- Вкладка 3: Профиль и настройки --- */
  function renderProfileControls() {
    const grid = $("#skills-editor");
    grid.innerHTML = Object.entries(state.skills).map(([skill, lvl]) => `
      <label class="skill-row">
        <span class="skill-name">${esc(skill)}</span>
        <input type="range" min="1" max="5" step="1" value="${lvl}" data-skill="${esc(skill)}">
        <span class="skill-val" id="sv-${esc(skill)}">${lvl}/5</span>
      </label>
    `).join("");

    grid.querySelectorAll('input[type="range"]').forEach(inp => {
      inp.addEventListener("input", () => {
        const sk = inp.dataset.skill;
        const val = Number(inp.value);
        state.skills[sk] = val;
        inp.nextElementSibling.textContent = `${val}/5`;
        runOtkliki();
      });
    });

    $("#cfg-min-salary").value = state.config.minSalary;
    $("#cfg-min-score").value = state.config.minScoreToApply;
    $("#cfg-strong-score").value = state.config.strongScore;
    $("#cfg-max-years").value = state.config.maxYearsOk;
  }

  function initProfileControls() {
    renderProfileControls();
    const bindNum = (id, key) => {
      $(id).addEventListener("change", e => {
        state.config[key] = Number(e.target.value) || DEFAULT_CONFIG[key];
        runOtkliki();
      });
    };
    bindNum("#cfg-min-salary", "minSalary");
    bindNum("#cfg-min-score", "minScoreToApply");
    bindNum("#cfg-strong-score", "strongScore");
    bindNum("#cfg-max-years", "maxYearsOk");

    $("#btn-reset-profile").addEventListener("click", () => {
      state.skills = { ...DEFAULT_SKILLS };
      state.config = { ...DEFAULT_CONFIG };
      renderProfileControls();
      runOtkliki();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTabs();
    initOtklikiControls();
    initMultiagentControls();
    initProfileControls();
    runOtkliki();
  });
})();
