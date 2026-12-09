/* view_reminders.js: генератор напоминаний. Только текст и кнопка «Копировать»: ничего не отправляется. */
(function () {
  var SH = window.SH, U = SH.u, S = SH.store, R = SH.rules, ui = SH.ui;

  function copyBtn(id, label) { return '<button type="button" class="btn" data-copy="' + id + '">' + (label || 'Копировать') + '</button>'; }

  SH.ui.views.reminders = function (root) {
    var f = ui.st.rem;
    var opts = { horizon: +f.horizon, tone: f.tone, names: f.names, debts: f.debts };
    var ctl = '<section class="card toolbar">' +
      '<div class="seg" role="group" aria-label="Режим"><button type="button" data-mode="group" class="' + (f.mode === 'group' ? 'on' : '') + '">В общий чат</button><button type="button" data-mode="personal" class="' + (f.mode === 'personal' ? 'on' : '') + '">Личные должникам</button></div>' +
      '<label>Горизонт<select id="rH">' + [3, 7, 14].map(function (n) { return '<option value="' + n + '"' + (n === +f.horizon ? ' selected' : '') + '>' + n + ' дн.</option>'; }).join('') + '</select></label>' +
      '<label>Тон<select id="rT"><option value="friendly"' + (f.tone === 'friendly' ? ' selected' : '') + '>Дружелюбный</option><option value="business"' + (f.tone === 'business' ? ' selected' : '') + '>Деловой</option><option value="short"' + (f.tone === 'short' ? ' selected' : '') + '>Короткий</option></select></label>' +
      (f.mode === 'group' ? '<label class="chk"><input type="checkbox" id="rN"' + (f.names ? ' checked' : '') + '> Перечислить, кто не сдал</label><label class="chk"><input type="checkbox" id="rD"' + (f.debts ? ' checked' : '') + '> Добавить долги</label>' :
        '<label>Кому<select id="rS"><option value="debt"' + (f.scope === 'debt' ? ' selected' : '') + '>Только с долгами</option><option value="all"' + (f.scope === 'all' ? ' selected' : '') + '>С долгами и горящими сроками</option></select></label>' +
        '<label>Поиск<input id="rQ" type="search" placeholder="Имя" value="' + U.esc(f.q) + '"></label>') + '</section>' +
      '<p class="note">Приложение ничего не отправляет: скопируйте текст и вставьте в чат группы или в личное сообщение сами.' +
      (f.mode === 'group' && f.names ? ' Список имён в общем чате видят все, поэтому по умолчанию он выключен.' : '') + '</p>';

    var main = '';
    if (f.mode === 'group') {
      main = '<section class="card"><div class="row-h"><h2>Сообщение для чата группы</h2>' + copyBtn('g') + '</div><textarea id="txt-g" class="msg" rows="14" aria-label="Текст сообщения">' + U.esc(SH.remind.group(opts)) + '</textarea></section>';
    } else {
      var q = f.q.trim().toLowerCase(), cards = [];
      S.state.students.forEach(function (s) {
        if (q && s.name.toLowerCase().indexOf(q) < 0) return;
        var t = SH.remind.personal(s, opts); if (!t) return;
        var info = R.student(s); if (f.scope === 'debt' && !info.debts.length) return;
        cards.push({ s: s, t: t, r: info });
      });
      cards.sort(function (a, b) { return b.r.score - a.r.score; });
      main = '<section class="card row-h"><div><h2>Личные напоминания</h2><span class="muted">' + (cards.length ? U.count(cards.length, ['студент', 'студента', 'студентов']) + (f.scope === 'debt' ? ' с долгами' : ' с долгами или горящими сроками') : '') + '</span></div>' +
        (cards.length ? copyBtn('all', 'Скопировать все') : '') + '</section>' +
        (cards.length ? '<div class="grid2 cards">' + cards.map(function (c, i) {
          return '<section class="card"><div class="row-h"><div><b>' + U.esc(c.s.name) + '</b> <span class="risk ' + c.r.level + '">' + { high: 'высокий', med: 'средний', low: 'низкий' }[c.r.level] + '</span></div>' + copyBtn('p' + i) + '</div>' +
            '<textarea id="txt-p' + i + '" class="msg" rows="8" aria-label="Текст для ' + U.esc(c.s.name) + '">' + U.esc(c.t) + '</textarea></section>';
        }).join('') + '</div>' : ui.empty('Напоминать некому: по выбранным условиям никого нет.'));
    }
    root.innerHTML = '<div class="page-h"><h1>Напоминания</h1></div>' + ctl + main;

    function rerender() { SH.ui.views.reminders(root); }
    root.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { f.mode = b.dataset.mode; rerender(); }; });
    root.querySelector('#rH').onchange = function (e) { f.horizon = +e.target.value; rerender(); };
    root.querySelector('#rT').onchange = function (e) { f.tone = e.target.value; rerender(); };
    var n = root.querySelector('#rN'); if (n) n.onchange = function (e) { f.names = e.target.checked; rerender(); };
    var d = root.querySelector('#rD'); if (d) d.onchange = function (e) { f.debts = e.target.checked; rerender(); };
    var sc = root.querySelector('#rS'); if (sc) sc.onchange = function (e) { f.scope = e.target.value; rerender(); };
    var qi = root.querySelector('#rQ');
    if (qi) qi.oninput = function (e) { f.q = e.target.value; rerender(); var x = root.querySelector('#rQ'); x.focus(); x.setSelectionRange(f.q.length, f.q.length); };
    root.querySelectorAll('[data-copy]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.copy, text;
        if (id === 'all') text = Array.prototype.map.call(root.querySelectorAll('textarea.msg'), function (t) { return t.value; }).join('\n\n———\n\n');
        else text = root.querySelector('#txt-' + id).value;
        U.copy(text).then(function (ok) { ui.toast(ok ? 'Скопировано. Вставьте в чат.' : 'Не удалось скопировать: выделите текст и нажмите Ctrl+C'); });
      };
    });
  };
})();
