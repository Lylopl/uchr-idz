/* view_data.js: экран «Данные»: группа, студенты, предметы, CSV-импорт/экспорт, сброс демо */
(function () {
  var SH = window.SH, U = SH.u, S = SH.store, ui = SH.ui;

  function report(rep) {
    if (rep.error) { ui.toast(rep.error); return; }
    ui.toast('Импорт готов: студентов +' + rep.students + ', заданий +' + rep.assignments + ', отметок ' + rep.marks + (rep.skipped ? ', пропущено строк ' + rep.skipped : ''), true);
  }
  function readFile(input, fn) {
    var file = input.files && input.files[0]; if (!file) return;
    var rd = new FileReader();
    rd.onload = function () { S.snapshot(); var rep = fn(String(rd.result)); if (!rep.error) S.commit(); report(rep); input.value = ''; };
    rd.readAsText(file, 'utf-8');
  }

  SH.ui.views.data = function (root) {
    var st = S.state;
    root.innerHTML = '<div class="page-h"><h1>Данные</h1></div>' +
      '<div class="grid2"><section class="card"><h2>Группа и дата</h2><div class="form">' +
      '<label>Номер группы<input id="gName" maxlength="20" value="' + U.esc(st.meta.group) + '"></label>' +
      '<label>«Сегодня» для демо<input type="date" id="gToday" value="' + U.esc(st.meta.todayOverride) + '"></label>' +
      '<p class="muted small">Дату можно сдвинуть, чтобы показать, как приложение ведёт себя ближе к КТ. Пусто: используется настоящая дата.</p>' +
      '<div class="actions"><button type="button" class="btn ghost" id="gTodayReset">Сбросить дату</button></div></div></section>' +
      '<section class="card"><h2>CSV: обмен с Excel</h2><div class="btns">' +
      '<button type="button" class="btn" id="exM">Скачать матрицу</button><button type="button" class="btn" id="exD">Скачать дедлайны</button><button type="button" class="btn ghost" id="exT">Шаблон дедлайнов</button></div>' +
      '<div class="btns"><label class="btn ghost file">Загрузить матрицу<input type="file" id="imM" accept=".csv,text/csv"></label>' +
      '<label class="btn ghost file">Загрузить дедлайны<input type="file" id="imD" accept=".csv,text/csv"></label></div>' +
      '<p class="muted small">Разделитель «;», кодировка UTF-8. Матрица: колонка «Студент» и по колонке на задание с заголовком «Предмет | Тип | Название | ГГГГ-ММ-ДД». Сначала скачайте файл, поправьте в Excel и загрузите обратно.</p></section></div>' +
      '<div class="grid2"><section class="card"><div class="row-h"><h2>Студенты <span class="muted">(' + st.students.length + ')</span></h2></div>' +
      '<form id="addS" class="inline"><input id="newS" maxlength="60" placeholder="Новое имя" aria-label="Имя студента"><button class="btn" type="submit">Добавить</button></form>' +
      '<details><summary>Вставить список списком</summary><textarea id="bulkS" rows="4" placeholder="Один студент в строке"></textarea><button type="button" class="btn ghost" id="bulkBtn">Добавить из списка</button></details>' +
      '<ul class="elist" id="sList">' + st.students.map(function (s) { return '<li><input data-sname="' + s.id + '" value="' + U.esc(s.name) + '" maxlength="60" aria-label="Имя"><button type="button" class="x" data-delS="' + s.id + '" aria-label="Удалить ' + U.esc(s.name) + '">×</button></li>'; }).join('') + '</ul></section>' +
      '<section class="card"><h2>Предметы <span class="muted">(' + st.subjects.length + ')</span></h2>' +
      '<form id="addP" class="inline"><input id="newPs" maxlength="12" placeholder="Кратко" aria-label="Короткое название" style="max-width:110px"><input id="newPn" maxlength="70" placeholder="Полное название" aria-label="Полное название"><button class="btn" type="submit">Добавить</button></form>' +
      '<ul class="elist">' + st.subjects.map(function (s) { return '<li><b class="short">' + U.esc(s.short) + '</b><span class="grow">' + U.esc(s.name) + '</span><button type="button" class="x" data-delP="' + s.id + '" aria-label="Удалить предмет ' + U.esc(s.short) + '">×</button></li>'; }).join('') + '</ul>' +
      '<p class="muted small">Задания добавляются на вкладке «Дедлайны».</p></section></div>' +
      '<section class="card"><h2>Начать заново</h2><div class="btns"><button type="button" class="btn ghost" id="rDemo">Вернуть демо-данные</button><button type="button" class="btn danger" id="rClear">Очистить всё и начать с нуля</button></div>' +
      '<p class="muted small">Данные хранятся только в этом браузере (localStorage). После сброса появляется кнопка «Отменить».</p></section>';

    root.querySelector('#gName').onchange = function (e) { st.meta.group = e.target.value.trim(); S.commit(); };
    root.querySelector('#gToday').onchange = function (e) { st.meta.todayOverride = U.normDate(e.target.value) || ''; S.commit(); ui.toast('Дата изменена'); };
    root.querySelector('#gTodayReset').onclick = function () { st.meta.todayOverride = ''; S.commit(); ui.toast('Используется настоящая дата'); };

    root.querySelector('#exM').onclick = function () { U.download('matrix_' + S.todayISO() + '.csv', SH.csv.exportMatrix(), 'text/csv;charset=utf-8'); };
    root.querySelector('#exD').onclick = function () { U.download('deadlines_' + S.todayISO() + '.csv', SH.csv.exportDeadlines(), 'text/csv;charset=utf-8'); };
    root.querySelector('#exT').onclick = function () { U.download('deadlines_template.csv', SH.csv.template(), 'text/csv;charset=utf-8'); };
    root.querySelector('#imM').onchange = function (e) { readFile(e.target, SH.csv.importMatrix); };
    root.querySelector('#imD').onchange = function (e) { readFile(e.target, SH.csv.importDeadlines); };

    function addStudent(name) { name = name.trim(); if (!name) return false; st.students.push({ id: S.uid('s', st.students), name: name }); return true; }
    root.querySelector('#addS').onsubmit = function (e) { e.preventDefault(); if (addStudent(root.querySelector('#newS').value)) { S.commit(); ui.toast('Студент добавлен'); } };
    root.querySelector('#bulkBtn').onclick = function () {
      var n = 0; root.querySelector('#bulkS').value.split(/\r?\n/).forEach(function (l) { if (addStudent(l)) n++; });
      if (n) { S.commit(); ui.toast('Добавлено студентов: ' + n); }
    };
    root.querySelectorAll('[data-sname]').forEach(function (i) {
      i.onchange = function () { var s = S.student(i.dataset.sname), v = i.value.trim(); if (v) { s.name = v; S.save(); ui.toast('Имя сохранено'); } else i.value = s.name; };
    });
    root.querySelectorAll('[data-delS]').forEach(function (b) {
      b.onclick = function () { var s = S.student(b.dataset.delS); if (!confirm('Удалить студента «' + s.name + '» и его отметки?')) return; S.snapshot(); S.removeStudent(s.id); S.commit(); ui.toast('Студент удалён', true); };
    });
    root.querySelector('#addP').onsubmit = function (e) {
      e.preventDefault();
      var sh = root.querySelector('#newPs').value.trim(), nm = root.querySelector('#newPn').value.trim() || sh;
      if (!sh) return;
      st.subjects.push({ id: S.uid('p', st.subjects), short: sh, name: nm }); S.commit(); ui.toast('Предмет добавлен');
    };
    root.querySelectorAll('[data-delP]').forEach(function (b) {
      b.onclick = function () {
        var s = S.subject(b.dataset.delP), n = st.assignments.filter(function (a) { return a.subject === s.id; }).length;
        if (!confirm('Удалить предмет «' + s.short + '»' + (n ? ' и ' + n + ' заданий' : '') + '?')) return;
        S.snapshot(); S.removeSubject(s.id); S.commit(); ui.toast('Предмет удалён', true);
      };
    });
    root.querySelector('#rDemo').onclick = function () { if (confirm('Заменить текущие данные демо-набором?')) { S.resetDemo(); ui.toast('Демо-данные восстановлены', true); } };
    root.querySelector('#rClear').onclick = function () { if (confirm('Удалить всех студентов, предметы и задания?')) { S.clearAll(); ui.toast('Всё очищено', true); } };
  };
})();
