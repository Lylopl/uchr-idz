/* view_dashboard.js: экран «Дашборд»: цифры, сдача по предметам, ближайшие дедлайны, подсказки, должники */
(function () {
  var SH = window.SH, U = SH.u, S = SH.store, R = SH.rules, ui = SH.ui;

  SH.ui.views.dashboard = function (root) {
    var st = S.state, today = S.todayISO();
    if (!st.students.length || !st.assignments.length) {
      root.innerHTML = '<h1>Дашборд</h1>' + ui.empty('Пока нет данных: добавьте студентов и задания или вернитесь к демо.',
        '<a class="btn" href="#/data">Открыть «Данные»</a>');
      return;
    }
    var ov = R.overall(), hints = R.hints(), N = st.students.length;
    var pctCls = ov.pct === null ? '' : ov.pct >= 80 ? 'ok' : ov.pct >= 60 ? '' : 'bad';
    var next = ov.upcoming[0];

    var kpi = '<section class="kpis">' +
      '<div class="card kpi"><span>Сдача по закрытым заданиям</span><b class="' + pctCls + '">' + (ov.pct === null ? '—' : ov.pct + '%') + '</b><small>сданы вовремя или с опозданием</small></div>' +
      '<div class="card kpi"><span>Долгов в группе</span><b class="' + (ov.debts ? 'bad' : 'ok') + '">' + ov.debts + '</b><small>' + U.count(ov.review, ['работа', 'работы', 'работ']) + ' на проверке</small></div>' +
      '<div class="card kpi"><span>Дедлайнов на неделе</span><b>' + ov.soon + '</b><small>ближайшие 7 дней</small></div>' +
      '<div class="card kpi"><span>Ближайший дедлайн</span><b class="sm">' + (next ? U.fmt(next.date) : '—') + '</b><small>' + (next ? U.esc(R.shortOf(next)) + ', ' + next.type + ' · ' + U.when(U.diff(today, next.date)) : 'нет впереди') + '</small></div>' +
      '</section>';

    var subj = st.subjects.map(function (sub) {
      var r = R.subject(sub), cls = r.pct === null ? '' : r.pct >= 80 ? 'ok' : r.pct >= R.CFG.lowSubjectPct ? '' : 'bad';
      return '<div class="subj"><div class="subj-h"><b>' + U.esc(sub.short) + '</b><span>' + (r.pct === null ? 'сроки впереди' : r.pct + '%') + '</span></div>' + ui.bar(r.pct, cls) +
        '<small>' + U.esc(sub.name) + ' · закрыто ' + r.closed + ' из ' + r.total + ', долгов ' + r.debts + '</small></div>';
    }).join('');

    var up = ov.upcoming.slice(0, 6).map(function (a) {
      var r = R.assignment(a), d = U.diff(today, a.date), p = U.pct(r.done + r.review, N);
      return '<li><div class="up-d ' + (d <= 2 ? 'hot' : '') + '"><b>' + U.fmt(a.date) + '</b><small>' + U.when(d) + '</small></div>' +
        '<div class="up-b"><div>' + ui.chipType(a.type) + ' <b>' + U.esc(R.shortOf(a)) + '</b> ' + U.esc(a.title) + '</div>' + ui.bar(p, p >= 80 ? 'ok' : p >= 40 ? '' : 'bad') +
        '<small>сдали или на проверке: ' + (r.done + r.review) + ' из ' + N + '</small></div></li>';
    }).join('') || '<li class="muted">Впереди дедлайнов нет.</li>';

    var shown = hints.slice(0, 7);
    var hintHtml = hints.length ? '<ul class="hints">' + shown.map(function (h) {
      return '<li class="hint ' + h.level + '"><i></i><span>' + U.esc(h.text) + '</span></li>'; }).join('') + '</ul>' +
      (hints.length > shown.length ? '<p class="muted small">Ещё подсказок: ' + (hints.length - shown.length) + '. Показаны самые важные.</p>' : '') :
      '<p class="muted">Всё спокойно: рисков по правилам не найдено.</p>';

    var rows = st.students.map(function (s) { return { s: s, r: R.student(s) }; })
      .filter(function (x) { return x.r.debts.length || x.r.soon.length; })
      .sort(function (a, b) { return b.r.score - a.r.score; }).slice(0, 8);
    var debtors = rows.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Студент</th><th>Долги</th><th>Что именно</th><th>Риск</th></tr></thead><tbody>' + rows.map(function (x) {
      var lv = { high: 'Высокий', med: 'Средний', low: 'Низкий' }[x.r.level];
      return '<tr><td><b>' + U.esc(x.s.name) + '</b></td><td>' + x.r.debts.length + '</td><td class="small">' +
        (x.r.debts.slice(0, 3).map(function (a) { return U.esc(R.shortOf(a)) + ' ' + a.type; }).join(', ') || ('несдано на неделе: ' + x.r.soon.length)) + (x.r.debts.length > 3 ? ' и ещё ' + (x.r.debts.length - 3) : '') +
        '</td><td><span class="risk ' + x.r.level + '" title="' + U.esc(x.r.reasons.join(', ')) + '">' + lv + '</span></td></tr>';
    }).join('') + '</tbody></table></div><p class="muted small">Риск считается по очкам: долг = 2, несданное на этой неделе = 1; от ' + R.CFG.riskMed + ' средний, от ' + R.CFG.riskHigh + ' высокий.</p>'
      : '<p class="muted">Долгов и горящих заданий ни у кого нет.</p>';

    root.innerHTML = '<div class="page-h"><h1>Дашборд</h1><span class="muted">Сегодня: ' + U.fmtFull(today) + (st.meta.todayOverride ? ' (дата из настроек)' : '') + '</span></div>' + kpi +
      '<div class="grid2"><section class="card"><h2>Сдача по предметам</h2>' + subj + '</section>' +
      '<section class="card"><h2>Ближайшие дедлайны</h2><ul class="upl">' + up + '</ul><a class="btn ghost" href="#/deadlines">Все дедлайны</a></section></div>' +
      '<section class="card"><div class="row-h"><h2>Подсказки</h2><a class="btn ghost" href="#/reminders">Сделать напоминание</a></div>' + hintHtml + '</section>' +
      '<section class="card"><div class="row-h"><h2>У кого долги и риски</h2><a class="btn ghost" href="#/matrix">Открыть матрицу</a></div>' + debtors + '</section>';
  };
})();
