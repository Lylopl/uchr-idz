/* rules.js: расчёты для дашборда и «умные» подсказки. Никакого ИИ: простые правила «если ... то ...».
   Пороги собраны в CFG, чтобы их можно было менять в одном месте. */
(function () {
  var SH = (window.SH = window.SH || {});
  var U = SH.u, S = SH.store;
  var CFG = {
    soonDays: 7,        // «ближайшие» дедлайны: сегодня + 7 дней
    kt3Days: 3,         // совсем горящие
    riskHigh: 6, riskMed: 3, // пороги риска студента
    lowSubjectPct: 60,  // «низкая сдача» по предмету, %
    badShare: 40, warnShare: 15 // доли несдавших для уровня подсказки, %
  };

  function pendingStatus(st) { return st === 'none' || st === 'debt'; }

  // Сводка по одному заданию: сколько сдали/на проверке/долг/не сдали
  function assignment(a) {
    var r = { done: 0, review: 0, debt: 0, none: 0, total: S.state.students.length, pending: 0, pendingIds: [] };
    S.state.students.forEach(function (s) {
      var st = S.eff(s.id, a); r[st]++;
      if (pendingStatus(st)) { r.pending++; r.pendingIds.push(s.id); }
    });
    return r;
  }

  // Сводка по предмету. % сдачи считаем только по «закрытым» заданиям (срок прошёл):
  // будущие задания занижали бы процент. Если закрытых нет, процента нет (null).
  function subject(sub) {
    var today = S.todayISO();
    var list = S.state.assignments.filter(function (a) { return a.subject === sub.id; });
    var closed = list.filter(function (a) { return U.diff(today, a.date) < 0; });
    var done = 0, cells = 0, debts = 0;
    closed.forEach(function (a) { var r = assignment(a); done += r.done; cells += r.total; });
    list.forEach(function (a) { debts += assignment(a).debt; });
    return { pct: cells ? U.pct(done, cells) : null, closed: closed.length, total: list.length, debts: debts };
  }

  // Сводка по студенту: долги, несданное в ближайшие дни, на проверке
  function student(st) {
    var today = S.todayISO(), r = { debts: [], soon: [], review: 0, score: 0, level: 'low', reasons: [] };
    S.state.assignments.forEach(function (a) {
      var e = S.eff(st.id, a), d = U.diff(today, a.date);
      if (e === 'debt') r.debts.push(a);
      else if (e === 'review') r.review++;
      if (pendingStatus(e) && d >= 0 && d <= CFG.soonDays) r.soon.push(a);
    });
    // Очки риска: долг = 2 очка, несданное в ближайшую неделю = 1 очко
    r.score = r.debts.length * 2 + r.soon.length;
    r.level = r.score >= CFG.riskHigh ? 'high' : r.score >= CFG.riskMed ? 'med' : 'low';
    if (r.debts.length) r.reasons.push(U.count(r.debts.length, ['долг', 'долга', 'долгов']));
    if (r.soon.length) r.reasons.push(U.count(r.soon.length, ['несданное задание', 'несданных задания', 'несданных заданий']) + ' на неделе');
    return r;
  }

  function overall() {
    var today = S.todayISO(), done = 0, cells = 0, debts = 0, review = 0;
    S.state.assignments.forEach(function (a) {
      var r = assignment(a); debts += r.debt; review += r.review;
      if (U.diff(today, a.date) < 0) { done += r.done; cells += r.total; }
    });
    var upcoming = S.sortedAssignments(function (a) { return U.diff(today, a.date) >= 0; });
    return { pct: cells ? U.pct(done, cells) : null, debts: debts, review: review, upcoming: upcoming,
      soon: upcoming.filter(function (a) { return U.diff(today, a.date) <= CFG.soonDays; }).length };
  }

  // Человеческое название задания: «ИДЗ «анализ датасета»», без повтора «ИДЗ: ИДЗ ...»
  function label(a) {
    var t = a.title.replace(/^[^:]*:\s*/, '');
    return t.toLowerCase().indexOf(a.type.toLowerCase()) === 0 ? t : a.type + ' «' + t + '»';
  }
  function shortOf(a) { var s = S.subject(a.subject); return (s ? s.short : '?'); }

  // Подсказки: массив {level:'bad'|'warn'|'info', text}
  function hints() {
    var today = S.todayISO(), out = [], N = S.state.students.length;
    if (!N) return out;
    var upcoming = S.sortedAssignments(function (a) { return U.diff(today, a.date) >= 0; });

    // 1. Скоро дедлайн, а не сдали многие
    upcoming.forEach(function (a) {
      var d = U.diff(today, a.date); if (d > CFG.soonDays) return;
      var r = assignment(a); if (!r.pending) return;
      var share = U.pct(r.pending, N);
      var level = share >= CFG.badShare ? 'bad' : share >= CFG.warnShare ? 'warn' : 'info';
      out.push({ level: level, order: d, text: U.count(r.pending, ['студент рискует', 'студента рискуют', 'студентов рискуют']) +
        ' не успеть: ' + label(a) + ' (' + shortOf(a) + '), срок ' + U.when(d) + '.' });
    });

    // 2. Скоро КТ или защита, а по предмету у студентов уже есть долги
    upcoming.forEach(function (a) {
      var d = U.diff(today, a.date);
      if (d > 14 || (a.type !== 'КТ' && a.type !== 'защита')) return;
      var n = S.state.students.filter(function (s) {
        return S.state.assignments.some(function (b) { return b.id !== a.id && b.subject === a.subject && S.eff(s.id, b) === 'debt'; });
      }).length;
      if (n) out.push({ level: n / N >= 0.25 ? 'warn' : 'info', order: d + 0.5, text: 'Перед ' + label(a) + ' (' + shortOf(a) + ', ' + U.when(d) + ') у ' +
        U.count(n, ['студента', 'студентов', 'студентов']) + ' уже есть долги по этому предмету: стоит напомнить заранее.' });
    });

    // 3. Много дедлайнов подряд
    upcoming.forEach(function (a, i) {
      var window3 = upcoming.filter(function (b) { return U.diff(a.date, b.date) >= 0 && U.diff(a.date, b.date) <= 3; });
      if (window3.length >= 3 && (i === 0 || upcoming[i - 1].date !== a.date) && !out.some(function (h) { return h.key === 'crowd'; })) {
        out.push({ level: 'warn', key: 'crowd', order: U.diff(today, a.date) + 0.2, text: 'С ' + U.fmt(a.date) + ' подряд ' + window3.length + ' дедлайна за 4 дня: можно заранее предупредить группу.' });
      }
    });

    // 4. Прошёл срок, а сдали меньше половины
    S.state.assignments.forEach(function (a) {
      var d = U.diff(today, a.date); if (d >= 0 || d < -21) return;
      var r = assignment(a);
      if (U.pct(r.done + r.review, N) < 50) out.push({ level: 'bad', order: 100 + d * -1, text: 'Срок прошёл ' + U.when(d) + ', а ' + label(a) + ' (' + shortOf(a) + ') сдали только ' + (r.done + r.review) + ' из ' + N + '.' });
    });

    // 5. Низкая сдача по предмету
    S.state.subjects.forEach(function (sub) {
      var r = subject(sub);
      if (r.pct !== null && r.pct < CFG.lowSubjectPct) out.push({ level: 'warn', order: 200, text: 'По предмету «' + sub.short + '» сдача только ' + r.pct + '%: возможно, нужен общий разбор в чате.' });
    });

    // 6. Студенты с долгами
    S.state.students.forEach(function (s) {
      var r = student(s);
      if (r.debts.length >= 3) out.push({ level: 'bad', order: 300 - r.debts.length, text: s.name + ': ' + U.count(r.debts.length, ['долг', 'долга', 'долгов']) + '. Лучше написать лично, а не в общий чат.' });
    });

    var rank = { bad: 0, warn: 1, info: 2 };
    out.sort(function (x, y) { return rank[x.level] - rank[y.level] || x.order - y.order; });
    return out;
  }

  SH.rules = { CFG: CFG, assignment: assignment, subject: subject, student: student, overall: overall, hints: hints, shortOf: shortOf, label: label };
})();
