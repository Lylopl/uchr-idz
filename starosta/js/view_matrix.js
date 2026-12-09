/* view_matrix.js: матрица «студенты × задания». Клик по клетке: меню статусов. */
(function () {
  var SH = window.SH, U = SH.u, S = SH.store, R = SH.rules, ui = SH.ui;
  var GLYPH = { done: '✓', review: '…', none: '–', debt: '!' };

  SH.ui.views.matrix = function (root) {
    var f = ui.st.mx, today = S.todayISO(), N = S.state.students.length;
    var cols = S.sortedAssignments(function (a) { return !f.subject || a.subject === f.subject; });
    if (!N || !S.state.assignments.length) {
      root.innerHTML = '<h1>Матрица сдачи</h1>' + ui.empty('Добавьте студентов и задания, и здесь появится таблица.', '<a class="btn" href="#/data">Открыть «Данные»</a>');
      return;
    }
    var q = f.q.trim().toLowerCase();
    var studs = S.state.students.filter(function (s) {
      if (q && s.name.toLowerCase().indexOf(q) < 0) return false;
      if (f.onlyDebt && !R.student(s).debts.length) return false;
      return true;
    });

    var head = '<tr><th class="sticky-c">Студент</th>' + cols.map(function (a) {
      var d = U.diff(today, a.date);
      return '<th class="colh' + (d < 0 ? ' past' : d <= 3 ? ' hot' : '') + '" title="' + U.esc(a.title) + '"><div class="mx-h">' + ui.chipType(a.type) + '<b>' + U.esc(R.shortOf(a)) + '</b>' +
        '<span class="t">' + U.esc(a.title.replace(/^[^:]*:\s*/, '')) + '</span><small>' + U.fmt(a.date).split(' ')[0] + '</small></div></th>';
    }).join('') + '<th>Долгов</th></tr>';

    var body = studs.map(function (s) {
      var info = R.student(s);
      return '<tr><th class="sticky-c rowh"><span class="risk-dot ' + info.level + '" title="Риск: ' + { high: 'высокий', med: 'средний', low: 'низкий' }[info.level] + '"></span>' + U.esc(s.name) + '</th>' + cols.map(function (a) {
        var e = S.eff(s.id, a), auto = e === 'debt' && S.stored(s.id, a.id) === 'none';
        return '<td><button type="button" class="cell st-' + e + (auto ? ' auto' : '') + '" data-s="' + s.id + '" data-a="' + a.id + '" aria-label="' + U.esc(s.name + ', ' + a.title + ': ' + S.LABEL[e] + (auto ? ' (авто)' : '')) +
          '" title="' + U.esc(S.LABEL[e] + (auto ? ' (срок прошёл, отметки нет)' : '')) + '">' + GLYPH[e] + '</button></td>';
      }).join('') + '<td class="num ' + (info.debts.length ? 'bad' : '') + '">' + info.debts.length + '</td></tr>';
    }).join('');

    var foot = '<tr class="sum"><th class="sticky-c">Сдали, %</th>' + cols.map(function (a) {
      var r = R.assignment(a); return '<td><b>' + U.pct(r.done, N) + '%</b><button type="button" class="mini" data-bulk="' + a.id + '" title="Отметить «сдано» всем показанным студентам">всем ✓</button></td>';
    }).join('') + '<td></td></tr>';

    root.innerHTML = '<div class="page-h"><h1>Матрица сдачи</h1><span class="muted">Нажмите на клетку, чтобы поменять статус</span></div>' +
      '<section class="card toolbar"><label>Предмет<select id="mSub">' + ui.subjOptions(f.subject, true) + '</select></label>' +
      '<label>Поиск студента<input id="mQ" type="search" placeholder="Имя" value="' + U.esc(f.q) + '"></label>' +
      '<label class="chk"><input type="checkbox" id="mDebt"' + (f.onlyDebt ? ' checked' : '') + '> Только с долгами</label></section>' +
      '<section class="card legend"><span class="pill st-done">✓ Сдано</span><span class="pill st-review">… На проверке</span><span class="pill st-none">– Не сдано</span><span class="pill st-debt">! Долг</span>' +
      '<small class="muted">Если срок прошёл, а отметки нет, клетка автоматически становится долгом (пунктирная рамка).</small></section>' +
      '<section class="card nopad"><div class="mx-scroll"><table class="mx"><thead>' + head + '</thead><tbody>' + (body || '<tr><td colspan="' + (cols.length + 2) + '" class="muted pad">Нет студентов по фильтрам.</td></tr>') + '</tbody><tfoot>' + foot + '</tfoot></table></div></section>';

    root.querySelector('#mSub').onchange = function (e) { f.subject = e.target.value; SH.ui.views.matrix(root); };
    root.querySelector('#mDebt').onchange = function (e) { f.onlyDebt = e.target.checked; SH.ui.views.matrix(root); };
    var qi = root.querySelector('#mQ');
    qi.oninput = function (e) { f.q = e.target.value; SH.ui.views.matrix(root); var n = root.querySelector('#mQ'); n.focus(); n.setSelectionRange(f.q.length, f.q.length); };
    root.querySelector('.mx').onclick = function (e) {
      var c = e.target.closest('.cell');
      if (c) {
        ui.openStatusMenu(c, function (st) {
          S.setStatus(c.dataset.s, c.dataset.a, st); S.commit();
        });
        return;
      }
      var b = e.target.closest('[data-bulk]');
      if (b) {
        S.snapshot();
        studs.forEach(function (s) { S.setStatus(s.id, b.dataset.bulk, 'done'); });
        S.commit(); ui.toast('Всем показанным отмечено «сдано»', true);
      }
    };
  };
})();
