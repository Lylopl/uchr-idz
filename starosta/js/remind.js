/* remind.js: генератор текстов напоминаний. Только готовый текст для копирования: приложение ничего не отправляет. */
(function () {
  var SH = (window.SH = window.SH || {});
  var U = SH.u, S = SH.store, R = SH.rules;

  function nm(ids) { return ids.map(function (id) { var s = S.student(id); return s ? s.name : ''; }).join(', '); }
  function days(h) { return U.count(h, ['день', 'дня', 'дней']); }
  function line(a, today) {
    var d = U.diff(today, a.date);
    return U.fmt(a.date) + ' (' + U.when(d) + '): ' + R.shortOf(a) + ', ' + R.label(a);
  }

  // Общее сообщение для чата группы. opts: {horizon, tone: 'friendly'|'business'|'short', names: bool, debts: bool}
  function group(o) {
    var today = S.todayISO(), g = S.state.meta.group || '', N = S.state.students.length, out = [];
    var head = { friendly: 'Привет, ' + (g ? 'группа ' + g : 'все') + '! 👋 Напоминаю про дедлайны на ближайшие ' + days(o.horizon) + ':',
      business: (g ? 'Группа ' + g + ', ' : '') + 'напоминание о сроках на ближайшие ' + days(o.horizon) + ':',
      short: 'Дедлайны на ' + o.horizon + ' дн.:' }[o.tone];
    var soon = S.sortedAssignments(function (a) { var d = U.diff(today, a.date); return d >= 0 && d <= o.horizon; });
    out.push(head, '');
    if (!soon.length) out.push('Ближайших дедлайнов нет.');
    soon.forEach(function (a) {
      var r = R.assignment(a), txt = '• ' + line(a, today);
      if (!r.pending) txt += o.tone === 'friendly' ? ': все сдали 🎉' : ': все сдали';
      else if (o.names) txt += '\n   Не сдали (' + r.pending + '): ' + nm(r.pendingIds);
      else txt += ': не сдали ' + r.pending + ' из ' + N;
      out.push(txt);
    });
    if (o.debts) {
      var past = S.sortedAssignments(function (a) { return U.diff(today, a.date) < 0 && R.assignment(a).pending > 0; });
      if (past.length) {
        out.push('', o.tone === 'friendly' ? 'Ещё висят долги:' : 'Незакрытые долги:');
        past.forEach(function (a) {
          var r = R.assignment(a);
          out.push('• ' + R.shortOf(a) + ', ' + R.label(a) + ' (срок был ' + U.fmt(a.date) + ')' + (o.names ? ': ' + nm(r.pendingIds) : ': ' + r.pending + ' чел.'));
        });
      }
    }
    out.push('', { friendly: 'Если что-то не получается или нужна помощь, пишите мне. Давайте успеем всё вовремя 🙂',
      business: 'Просьба закрыть задолженности и сдать работы в срок. Вопросы можно задать мне.',
      short: 'Вопросы: пишите мне.' }[o.tone]);
    return out.join('\n');
  }

  // Личное сообщение студенту. Возвращает null, если напоминать не о чем.
  function personal(st, o) {
    var today = S.todayISO(), info = R.student(st);
    var debts = info.debts, soon = S.sortedAssignments(function (a) {
      var d = U.diff(today, a.date), e = S.eff(st.id, a);
      return d >= 0 && d <= o.horizon && (e === 'none' || e === 'debt');
    });
    if (!debts.length && !soon.length) return null;
    var out = [], hello = { friendly: 'Привет, ' + st.name + '! ', business: 'Здравствуйте, ' + st.name + '. ', short: st.name + ', ' }[o.tone];
    if (debts.length) {
      out.push(hello + { friendly: 'Напоминаю, что за тобой числятся долги:', business: 'Напоминаю, что за вами числятся долги:', short: 'за тобой долги:' }[o.tone]);
      debts.sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (a) { out.push('• ' + R.shortOf(a) + ', ' + R.label(a) + ' (срок был ' + U.fmt(a.date) + ')'); });
    }
    if (soon.length) {
      out.push(debts.length ? '' : hello + (o.tone === 'short' ? 'скоро сроки:' : 'Напоминаю про ближайшие сроки, которые ещё не закрыты:'));
      if (debts.length) out.push('И скоро сроки:');
      soon.forEach(function (a) { out.push('• ' + line(a, today)); });
    }
    out.push('', { friendly: 'Когда сможешь сдать? Если нужна помощь или перенос, напиши мне 🙂',
      business: 'Пожалуйста, сообщите, когда сможете закрыть задолженности.',
      short: 'Когда сдашь?' }[o.tone]);
    return out.join('\n');
  }

  SH.remind = { group: group, personal: personal };
})();
