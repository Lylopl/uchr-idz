/* view_deadlines.js: экран «Дедлайны»: список и календарь месяца, добавление/правка/удаление заданий */
(function () {
  var SH = window.SH, U = SH.u, S = SH.store, R = SH.rules, ui = SH.ui;

  function editForm(a) {
    var isNew = !a.id;
    var html = '<form id="af" class="form">' +
      '<label>Предмет<select name="subject" required>' + ui.subjOptions(a.subject) + '</select></label>' +
      '<label>Тип<select name="type">' + S.TYPES.map(function (t) { return '<option' + (t === a.type ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label>' +
      '<label>Название<input name="title" maxlength="80" required value="' + U.esc(a.title) + '" placeholder="Например: ИДЗ: расчёт"></label>' +
      '<label>Дедлайн<input type="date" name="date" required value="' + U.esc(a.date) + '"></label>' +
      '<label>Комментарий<input name="note" maxlength="120" value="' + U.esc(a.note || '') + '" placeholder="Где сдавать, формат"></label>' +
      '<p class="err" id="aferr" hidden></p>' +
      '<div class="actions"><button class="btn" type="submit">' + (isNew ? 'Добавить' : 'Сохранить') + '</button>' +
      (isNew ? '' : '<button class="btn danger" type="button" id="afdel">Удалить</button>') + '<button class="btn ghost" type="button" data-close>Отмена</button></div></form>';
    ui.modal(isNew ? 'Новое задание' : 'Редактирование задания', html, function (root) {
      var f = root.querySelector('#af');
      f.onsubmit = function (e) {
        e.preventDefault();
        var d = new FormData(f), date = U.normDate(d.get('date')), title = String(d.get('title')).trim();
        var err = root.querySelector('#aferr');
        if (!title || !date) { err.hidden = false; err.textContent = 'Заполните название и дату.'; return; }
        a.subject = d.get('subject'); a.type = d.get('type'); a.title = title; a.date = date; a.note = String(d.get('note')).trim();
        if (isNew) { a.id = S.uid('a', S.state.assignments); S.state.assignments.push(a); }
        S.commit(); ui.closeModal(); ui.toast(isNew ? 'Задание добавлено' : 'Сохранено');
      };
      var del = root.querySelector('#afdel');
      if (del) del.onclick = function () {
        if (!confirm('Удалить задание «' + a.title + '» вместе с отметками о сдаче?')) return;
        S.snapshot(); S.removeAssignment(a.id); S.commit(); ui.closeModal(); ui.toast('Задание удалено', true);
      };
    });
  }

  function listView(items, today) {
    if (!items.length) return ui.empty('По фильтрам ничего не найдено.');
    var N = S.state.students.length, groups = [
      { t: 'Просрочено', f: function (d) { return d < 0; }, cls: 'past' },
      { t: 'Горит: ближайшие 3 дня', f: function (d) { return d >= 0 && d <= 3; }, cls: 'hot' },
      { t: 'На этой неделе', f: function (d) { return d > 3 && d <= 7; }, cls: '' },
      { t: 'Позже', f: function (d) { return d > 7; }, cls: '' }];
    return groups.map(function (g) {
      var rows = items.filter(function (a) { return g.f(U.diff(today, a.date)); });
      if (!rows.length) return '';
      return '<section class="card"><h2 class="gh ' + g.cls + '">' + g.t + ' <span class="muted">(' + rows.length + ')</span></h2><ul class="dl">' + rows.map(function (a) {
        var r = R.assignment(a), d = U.diff(today, a.date), p = U.pct(r.done + r.review, N);
        return '<li class="dl-i"><div class="dl-date"><b>' + U.fmt(a.date) + '</b><small>' + U.when(d) + '</small></div>' +
          '<div class="dl-main"><div>' + ui.chipType(a.type) + ' <b>' + U.esc(R.shortOf(a)) + '</b> ' + U.esc(a.title) + '</div>' +
          (a.note ? '<small class="muted">' + U.esc(a.note) + '</small>' : '') + '</div>' +
          '<div class="dl-prog">' + ui.bar(p, p >= 80 ? 'ok' : p >= 40 ? '' : 'bad') + '<small>' + (r.done + r.review) + '/' + N + (r.debt ? ' · долгов ' + r.debt : '') + '</small></div>' +
          '<button type="button" class="btn ghost sm" data-edit="' + a.id + '">Изменить</button></li>';
      }).join('') + '</ul></section>';
    }).join('');
  }

  function calView(items, today) {
    var f = ui.st.dl, ym = f.month || today.slice(0, 7), y = +ym.slice(0, 4), m = +ym.slice(5) - 1;
    var first = new Date(y, m, 1), startOffset = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), cells = '';
    ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].forEach(function (w) { cells += '<div class="cal-w">' + w + '</div>'; });
    for (var i = 0; i < startOffset; i++) cells += '<div class="cal-c empty"></div>';
    for (var d = 1; d <= days; d++) {
      var iso = y + '-' + U.pad(m + 1) + '-' + U.pad(d), list = items.filter(function (a) { return a.date === iso; });
      cells += '<div class="cal-c' + (iso === today ? ' today' : '') + (iso < today ? ' past' : '') + '"><span class="cal-n">' + d + '</span>' +
        list.map(function (a) { return '<button type="button" class="cal-e type-' + U.esc(a.type) + '" data-edit="' + a.id + '" title="' + U.esc(a.title) + '">' + U.esc(R.shortOf(a)) + ' · ' + a.type + '</button>'; }).join('') + '</div>';
    }
    return '<section class="card"><div class="row-h"><button type="button" class="btn ghost sm" data-month="-1" aria-label="Предыдущий месяц">←</button><h2>' + U.MONTHS[m] + ' ' + y +
      '</h2><button type="button" class="btn ghost sm" data-month="1" aria-label="Следующий месяц">→</button></div><div class="cal">' + cells + '</div></section>';
  }

  SH.ui.views.deadlines = function (root) {
    var f = ui.st.dl, today = S.todayISO();
    var items = S.sortedAssignments(function (a) {
      return (!f.subject || a.subject === f.subject) && (!f.type || a.type === f.type) && (f.view === 'cal' || f.past || U.diff(today, a.date) >= 0);
    });
    var pastCount = S.state.assignments.filter(function (a) { return U.diff(today, a.date) < 0; }).length;
    root.innerHTML = '<div class="page-h"><h1>Дедлайны</h1><button type="button" class="btn" id="addA">+ Добавить задание</button></div>' +
      '<section class="card toolbar"><label>Предмет<select id="fSub">' + ui.subjOptions(f.subject, true) + '</select></label>' +
      '<label>Тип<select id="fType"><option value="">Все типы</option>' + S.TYPES.map(function (t) { return '<option' + (t === f.type ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label>' +
      '<label class="chk"><input type="checkbox" id="fPast"' + (f.past ? ' checked' : '') + (f.view === 'cal' ? ' disabled' : '') + '> Показать прошедшие (' + pastCount + ')</label>' +
      '<div class="seg" role="group" aria-label="Вид"><button type="button" data-view="list" class="' + (f.view === 'list' ? 'on' : '') + '">Список</button><button type="button" data-view="cal" class="' + (f.view === 'cal' ? 'on' : '') + '">Календарь</button></div></section>' +
      (f.view === 'cal' ? calView(items, today) : listView(items, today));

    root.querySelector('#addA').onclick = function () { editForm({ subject: (S.state.subjects[0] || {}).id, type: 'ИДЗ', title: '', date: U.addDays(today, 7), note: '' }); };
    function rerender() { SH.ui.views.deadlines(root); }
    root.querySelector('#fSub').onchange = function (e) { f.subject = e.target.value; rerender(); };
    root.querySelector('#fType').onchange = function (e) { f.type = e.target.value; rerender(); };
    root.querySelector('#fPast').onchange = function (e) { f.past = e.target.checked; rerender(); };
    root.querySelectorAll('[data-view]').forEach(function (b) { b.onclick = function () { f.view = b.dataset.view; rerender(); }; });
    root.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { editForm(S.assignment(b.dataset.edit)); }; });
    root.querySelectorAll('[data-month]').forEach(function (b) {
      b.onclick = function () { var cur = new Date(y0(f, today), m0(f, today) + (+b.dataset.month), 1); f.month = cur.getFullYear() + '-' + U.pad(cur.getMonth() + 1); rerender(); };
    });
    function y0(f, t) { return +(f.month || t.slice(0, 7)).slice(0, 4); }
    function m0(f, t) { return +(f.month || t.slice(0, 7)).slice(5) - 1; }
  };
})();
