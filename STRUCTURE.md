# Структура репозитория `uchr-idz`

```text
uchr-idz/
├── index.html                   общая разводящая страница для GitHub Pages
├── README.md                    описание всех решений и ссылки
├── STRUCTURE.md                 эта схема репозитория
├── vektor/                      обязательное решение (п. 4.5): ИИ-ассистент «Вектор»
│   ├── index.html
│   ├── README.md
│   ├── STRUCTURE.md
│   ├── css/styles.css
│   ├── js/{data,engine,app}.js
│   ├── assets/qr-local.png
│   └── docs/                    SYSTEM_PROMPT.md, knowledge.md, scenarios.md, examples.md, idz_text.md, dlya_zashchity.md
├── starosta/                    дополнительное решение (+0,5 балла): «Помощник старосты»
│   ├── index.html
│   ├── README.md
│   ├── STRUCTURE.md
│   ├── PROMPTS.md
│   ├── объяснение_кода.md
│   ├── css/style.css
│   ├── js/                      модули дашборда, дедлайнов, матрицы сдач, напоминаний и CSV
│   └── screenshots/
└── career-agents/               дополнительные решения (+0,25 и +0,25 балла): агент откликов и мультиагент
    ├── index.html               интерактивная веб-версия (4 вкладки)
    ├── app.js                   логика веб-версии в браузере
    ├── README.md
    ├── STRUCTURE.md
    ├── PROMPTS.md
    ├── объяснение_кода.md
    ├── config.py                пороги скоринга, веса навыков, параметры агентов
    ├── run_otkliki.py           запуск агента откликов (Python CLI)
    ├── run_multiagent.py        запуск мультиагентной системы (Python CLI)
    ├── run_all.py               общий запуск обеих частей
    ├── agents/                  7 специализированных агентов
    ├── core/                    профиль, база знаний, скоринг, защита --confirm
    ├── otkliki/                 пайплайн откликов, генератор писем, журнал
    ├── data/                    демо-вакансии и входные файлы
    ├── tests/test_all.py        автотесты
    └── career-agents.zip        архив для скачивания и локального запуска
```
