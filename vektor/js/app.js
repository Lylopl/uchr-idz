(function () {
  const V = window.VEKTOR;
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "true");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    }
  }

  function flash(btn, ok) {
    if (!btn) return;
    const prev = btn.textContent;
    btn.textContent = ok ? "Скопировано" : "Не удалось скопировать";
    btn.classList.toggle("is-copied", ok);
    setTimeout(function () {
      btn.textContent = prev;
      btn.classList.remove("is-copied");
    }, 1600);
  }

  function setView(id) {
    $$(".view").forEach(function (el) { el.hidden = el.dataset.view !== id; });
    $$(".nav-btn").forEach(function (btn) {
      const on = btn.dataset.go === id;
      btn.classList.toggle("is-active", on);
      if (on) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
    window.scrollTo(0, 0);
  }

  function currentScenarioId() {
    const sel = $("#scenario-select");
    return sel ? sel.value : "vacancy";
  }

  function currentScenario() {
    const id = currentScenarioId();
    return V.scenarios.find(function (s) { return s.id === id; }) || V.scenarios[1];
  }

  function fillScenarioSelect() {
    const sel = $("#scenario-select");
    sel.innerHTML = V.scenarios.map(function (s) {
      return '<option value="' + s.id + '">' + s.num + " · " + esc(s.title) + "</option>";
    }).join("");
    sel.value = "vacancy";
  }

  function syncScenarioUI() {
    const s = currentScenario();
    $("#input-label").textContent = s.inputLabel;
    const area = $("#scenario-input");
    area.placeholder = s.inputHint || "";
    if (s.id === "vacancy" && !area.value.trim()) area.value = V.sampleVacancy;
    if (s.id !== "vacancy" && area.value === V.sampleVacancy) area.value = "";
    $("#scenario-lead").textContent = s.short;
  }

  function renderOverview() {
    const p = V.profile;
    $("#comp-table").innerHTML = "<thead><tr><th>Компетенция</th><th>Сейчас</th><th>Цель</th><th>Разрыв</th><th>Действие</th></tr></thead>" +
      "<tbody>" + p.competencies.map(function (c) {
        const gap = c.now - c.need;
        const gapText = gap === 0 ? "0" : String(gap);
        const cls = gap < 0 ? "gap-neg" : "gap-ok";
        return "<tr><td>" + esc(c.name) + "</td><td>" + c.now + "</td><td>" + c.need +
          "</td><td class=\"" + cls + "\">" + gapText + "</td><td>" + esc(c.action) + "</td></tr>";
      }).join("") + "</tbody>";
  }

  function renderKnowledge() {
    const p = V.profile;
    const facts = [
      ["Имя", p.name],
      ["Образование", p.education],
      ["Опыт", p.experience],
      ["Целевая роль", p.target],
      ["УТП", p.utp],
      ["Ядро бренда", p.core],
      ["Рабочий заголовок", p.headline],
      ["SMART-цель", p.smart],
      ["Ритм контента", p.contentRhythm]
    ];
    $("#knowledge-facts").innerHTML = facts.map(function (f) {
      return '<article class="fact"><h3>' + esc(f[0]) + "</h3><p>" + esc(f[1]) + "</p></article>";
    }).join("");
    $("#knowledge-brand").innerHTML = p.brand.map(function (row) {
      return "<tr><th>" + esc(row[0]) + "</th><td>" + esc(row[1]) + "</td></tr>";
    }).join("");
    $("#knowledge-notes").innerHTML = [p.specialtyNote, p.adjacent, p.motivators, p.values, p.team]
      .map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    $("#knowledge-open").innerHTML = p.openItems.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    $("#skill-yes").innerHTML = p.skillsConfirmed.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    $("#skill-dev").innerHTML = p.skillsDeveloping.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
  }

  function renderScenarios() {
    $("#scenario-grid").innerHTML = V.scenarios.map(function (s) {
      return '<article class="scenario-card" data-open="' + s.id + '">' +
        '<span class="num">' + s.num + "</span>" +
        "<h3>" + esc(s.title) + "</h3>" +
        "<p>" + esc(s.short) + "</p>" +
        '<div class="row-actions">' +
        '<button type="button" class="btn btn-ghost" data-copy-sc="' + s.id + '">Промпт</button>' +
        '<button type="button" class="btn btn-accent" data-demo-sc="' + s.id + '">Открыть в демо</button>' +
        "</div></article>";
    }).join("");
  }

  function renderExamples() {
    $("#example-list").innerHTML = V.examples.map(function (ex) {
      return '<article class="example">' +
        "<h3>" + esc(ex.title) + "</h3>" +
        '<p class="query"><span>Запрос</span> ' + esc(ex.query) + "</p>" +
        '<div class="answer">' + esc(ex.answer).replace(/\n/g, "<br>") + "</div></article>";
    }).join("");
  }

  function renderPrompt() {
    $("#system-prompt").textContent = V.systemPrompt;
  }

  function renderIdz() {
    $("#idz-text").textContent = V.idzText;
  }

  function runDemo() {
    const s = currentScenario();
    const extra = $("#scenario-input").value;
    const out = $("#demo-output");
    out.innerHTML = V.engine.run(s.id, extra);
    out.focus();
  }

  function showExampleInDemo() {
    const s = currentScenario();
    const out = $("#demo-output");
    const ex = V.examples.find(function (e) { return e.id === s.id; });
    if (ex) {
      out.innerHTML = '<p class="note">Готовый пример диалога из материалов ИДЗ. Чтобы собрать ответ локальным движком, нажмите «Собрать ответ».</p>' +
        '<p class="query"><span>Запрос</span> ' + esc(ex.query) + "</p>" +
        '<div class="answer">' + esc(ex.answer).replace(/\n/g, "<br>") + "</div>";
    } else {
      runDemo();
    }
  }

  async function copyPack(btn) {
    const s = currentScenario();
    const extra = $("#scenario-input") ? $("#scenario-input").value : "";
    const ok = await copyText(V.buildPromptPack(s, extra));
    flash(btn, ok);
  }

  function bind() {
    $$(".nav-btn, [data-go]").forEach(function (btn) {
      btn.addEventListener("click", function () { setView(btn.dataset.go); });
    });
    $("#scenario-select").addEventListener("change", syncScenarioUI);
    $("#btn-run").addEventListener("click", runDemo);
    $("#btn-example").addEventListener("click", showExampleInDemo);
    $("#btn-copy-pack").addEventListener("click", function () { copyPack(this); });
    $("#btn-copy-prompt").addEventListener("click", async function () {
      flash(this, await copyText(V.systemPrompt));
    });
    $("#btn-copy-idz").addEventListener("click", async function () {
      flash(this, await copyText(V.idzText));
    });
    $("#btn-copy-knowledge").addEventListener("click", async function () {
      flash(this, await copyText(V.knowledgePack()));
    });
    $("#scenario-grid").addEventListener("click", function (e) {
      const copyBtn = e.target.closest("[data-copy-sc]");
      const demoBtn = e.target.closest("[data-demo-sc]");
      if (copyBtn) {
        const sc = V.scenarios.find(function (s) { return s.id === copyBtn.dataset.copySc; });
        copyText(V.buildPromptPack(sc, "")).then(function (ok) { flash(copyBtn, ok); });
      }
      if (demoBtn) {
        setView("demo");
        $("#scenario-select").value = demoBtn.dataset.demoSc;
        syncScenarioUI();
      }
    });
    window.addEventListener("hashchange", function () {
      const id = location.hash.replace("#", "");
      if ($(`.view[data-view="${id}"]`)) setView(id);
    });
  }

  function init() {
    fillScenarioSelect();
    syncScenarioUI();
    renderOverview();
    renderKnowledge();
    renderScenarios();
    renderExamples();
    renderPrompt();
    renderIdz();
    bind();
    const start = location.hash.replace("#", "") || "overview";
    setView($(`.view[data-view="${start}"]`) ? start : "overview");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
