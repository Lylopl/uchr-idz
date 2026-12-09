/* csv.js: чтение и запись CSV. Разделитель «;» (так открывает Excel на русской Windows), кодировка UTF-8 с BOM.
   Два формата:
   1) матрица: первая колонка «Студент», дальше по колонке на задание:
      «Предмет | Тип | Название | ГГГГ-ММ-ДД», в клетках: сдано / не сдано / на проверке / долг;
   2) дедлайны: Предмет;Тип;Название;Дедлайн;Комментарий. */
(function () {
  var SH = (window.SH = window.SH || {});
  var U = SH.u, S = SH.store;

  function parse(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    var first = text.split(/\r?\n/)[0] || '';
    var delim = [';', '\t', ','].map(function (d) { return [d, first.split(d).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }

  function quote(v) {
    v = String(v == null ? '' : v);
    // защита от «формульной инъекции» в Excel: текст, начинающийся с = + - @, оставляем текстом
    if (/^[=+\-@]/.test(v)) v = "'" + v;
    return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function stringify(rows) { return '\uFEFF' + rows.map(function (r) { return r.map(quote).join(';'); }).join('\r\n'); }

  function header(a) { var sub = S.subject(a.subject); return [sub ? sub.short : '?', a.type, a.title, a.date].join(' | '); }

  function exportMatrix() {
    var as = S.sortedAssignments();
    var rows = [['Студент'].concat(as.map(header), ['Сдано, шт.', 'Долгов, шт.'])];
    S.state.students.forEach(function (s) {
      var sts = as.map(function (a) { return S.eff(s.id, a); });
      rows.push([s.name].concat(sts.map(function (x) { return S.LABEL[x].toLowerCase(); }),
        [sts.filter(function (x) { return x === 'done'; }).length, sts.filter(function (x) { return x === 'debt'; }).length]));
    });
    return stringify(rows);
  }
  function exportDeadlines() {
    var rows = [['Предмет', 'Тип', 'Название', 'Дедлайн', 'Комментарий']];
    S.sortedAssignments().forEach(function (a) { var sub = S.subject(a.subject); rows.push([sub ? sub.short : '?', a.type, a.title, a.date, a.note || '']); });
    return stringify(rows);
  }
  function template() {
    return stringify([['Предмет', 'Тип', 'Название', 'Дедлайн', 'Комментарий'],
      ['УЧР', 'ИДЗ', 'Пример задания', U.addDays(S.todayISO(), 7), 'Можно удалить эту строку']]);
  }

  function findSubject(name) {
    name = String(name || '').trim(); var low = name.toLowerCase();
    var f = S.state.subjects.filter(function (s) { return s.short.toLowerCase() === low || s.name.toLowerCase() === low; })[0];
    if (!f && name) { f = { id: S.uid('p', S.state.subjects), short: name, name: name }; S.state.subjects.push(f); }
    return f;
  }
  function normType(t) {
    t = String(t || '').trim().toLowerCase();
    return S.TYPES.filter(function (x) { return x.toLowerCase() === t; })[0] || null;
  }
  function findAssignment(sub, type, title, date) {
    return S.state.assignments.filter(function (a) { return a.subject === sub.id && a.type === type && a.title === title && a.date === date; })[0];
  }
  function ensureAssignment(sub, type, title, date, note, rep) {
    var a = findAssignment(sub, type, title, date);
    if (!a) { a = { id: S.uid('a', S.state.assignments), subject: sub.id, type: type, title: title, date: date, note: note || '' }; S.state.assignments.push(a); rep.assignments++; }
    return a;
  }
  function statusFrom(v) {
    v = String(v == null ? '' : v).trim().toLowerCase();
    if (v === 'сдано' || v === '✓' || v === '+' || v === 'да') return 'done';
    if (v === 'на проверке' || v === 'проверка') return 'review';
    if (v === 'долг' || v === '!') return 'debt';
    return 'none';
  }

  // Импорт матрицы: ищет/создаёт студентов и задания, расставляет статусы. Возвращает отчёт.
  function importMatrix(text) {
    var rows = parse(text), rep = { students: 0, assignments: 0, marks: 0, skipped: 0, error: '' };
    if (rows.length < 2) { rep.error = 'В файле нет данных.'; return rep; }
    var cols = []; // индекс колонки -> задание
    rows[0].forEach(function (h, i) {
      if (i === 0) return;
      var p = String(h).split(' | ');
      if (p.length < 4) return;
      var date = U.normDate(p[p.length - 1]), type = normType(p[1]), title = p.slice(2, p.length - 1).join(' | ').trim();
      if (!date || !type || !title || !p[0].trim()) { rep.skipped++; return; }
      cols[i] = { sub: findSubject(p[0]), type: type, title: title, date: date };
    });
    if (!cols.some(Boolean)) { rep.error = 'Не нашёл колонок заданий. Ожидаю заголовки вида «УЧР | ИДЗ | Название | 2026-12-11».'; return rep; }
    cols.forEach(function (c) { if (c) c.a = ensureAssignment(c.sub, c.type, c.title, c.date, '', rep); });
    rows.slice(1).forEach(function (r) {
      var name = String(r[0] || '').trim(); if (!name) return;
      var st = S.state.students.filter(function (s) { return s.name === name; })[0];
      if (!st) { st = { id: S.uid('s', S.state.students), name: name }; S.state.students.push(st); rep.students++; }
      cols.forEach(function (c, i) { if (c) { S.setStatus(st.id, c.a.id, statusFrom(r[i])); rep.marks++; } });
    });
    return rep;
  }

  function importDeadlines(text) {
    var rows = parse(text), rep = { students: 0, assignments: 0, marks: 0, skipped: 0, error: '' };
    if (rows.length < 2) { rep.error = 'В файле нет данных.'; return rep; }
    rows.slice(1).forEach(function (r) {
      var type = normType(r[1]), date = U.normDate(r[3]), title = String(r[2] || '').trim();
      if (!r[0] || !type || !date || !title) { rep.skipped++; return; }
      ensureAssignment(findSubject(r[0]), type, title, date, String(r[4] || '').trim(), rep);
    });
    return rep;
  }

  SH.csv = { parse: parse, stringify: stringify, exportMatrix: exportMatrix, exportDeadlines: exportDeadlines, template: template,
    importMatrix: importMatrix, importDeadlines: importDeadlines };
})();
