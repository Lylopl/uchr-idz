/* store.js: состояние приложения + сохранение в localStorage.
   Всё, что видит пользователь, лежит в одном объекте SH.store.state. */
(function () {
  var SH = (window.SH = window.SH || {});
  var U = SH.u, KEY = 'starosta_helper_v1';
  var STATUSES = ['done', 'review', 'none', 'debt'];
  var LABEL = { done: 'Сдано', review: 'На проверке', none: 'Не сдано', debt: 'Долг' };
  var TYPES = ['ИДЗ', 'КТ', 'защита', 'тест'];
  var listeners = [], undoSnap = null;

  var store = { state: null, STATUSES: STATUSES, LABEL: LABEL, TYPES: TYPES };

  function realToday() { return U.iso(new Date()); }
  store.todayISO = function () { return (store.state && store.state.meta.todayOverride) || realToday(); };

  store.load = function () {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    if (raw && raw.students && raw.assignments && raw.subs && raw.subjects) {
      raw.meta = raw.meta || { group: '3692', todayOverride: '' };
      store.state = raw;
    } else {
      store.state = SH.demo.build(realToday());
      store.save();
    }
  };
  store.save = function () { try { localStorage.setItem(KEY, JSON.stringify(store.state)); } catch (e) { /* приватный режим: работаем без сохранения */ } };
  store.subscribe = function (fn) { listeners.push(fn); };
  store.commit = function () { store.save(); listeners.forEach(function (f) { f(); }); };

  // Одна «отмена» последнего массового действия (импорт, «всем сдано», сброс)
  store.snapshot = function () { undoSnap = JSON.stringify(store.state); };
  store.undo = function () {
    if (!undoSnap) return false;
    store.state = JSON.parse(undoSnap); undoSnap = null; store.commit(); return true;
  };

  store.resetDemo = function () { store.snapshot(); store.state = SH.demo.build(realToday()); store.commit(); };
  store.clearAll = function () {
    store.snapshot();
    store.state = { meta: { group: store.state.meta.group, todayOverride: '' }, students: [], subjects: [], assignments: [], subs: {} };
    store.commit();
  };

  store.uid = function (prefix, list) {
    var n = list.length + 1, used = {};
    list.forEach(function (x) { used[x.id] = 1; });
    while (used[prefix + n]) n++;
    return prefix + n;
  };

  store.subject = function (id) { return store.state.subjects.filter(function (s) { return s.id === id; })[0]; };
  store.student = function (id) { return store.state.students.filter(function (s) { return s.id === id; })[0]; };
  store.assignment = function (id) { return store.state.assignments.filter(function (a) { return a.id === id; })[0]; };

  // Хранимый статус (в subs лежат только отметки, отличные от «не сдано»)
  store.stored = function (sid, aid) { return store.state.subs[sid + '|' + aid] || 'none'; };
  // Эффективный статус: «не сдано» после дедлайна автоматически становится «долгом»
  store.eff = function (sid, a) {
    var st = store.stored(sid, a.id);
    if (st === 'none' && U.diff(store.todayISO(), a.date) < 0) return 'debt';
    return st;
  };
  store.setStatus = function (sid, aid, st) {
    var k = sid + '|' + aid;
    if (st === 'none') delete store.state.subs[k]; else store.state.subs[k] = st;
  };

  // Сортировка заданий по дате
  store.sortedAssignments = function (filter) {
    return store.state.assignments.filter(filter || function () { return true; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  };

  store.removeAssignment = function (id) {
    store.state.assignments = store.state.assignments.filter(function (a) { return a.id !== id; });
    Object.keys(store.state.subs).forEach(function (k) { if (k.split('|')[1] === id) delete store.state.subs[k]; });
  };
  store.removeStudent = function (id) {
    store.state.students = store.state.students.filter(function (s) { return s.id !== id; });
    Object.keys(store.state.subs).forEach(function (k) { if (k.split('|')[0] === id) delete store.state.subs[k]; });
  };
  store.removeSubject = function (id) {
    store.state.assignments.filter(function (a) { return a.subject === id; }).forEach(function (a) { store.removeAssignment(a.id); });
    store.state.subjects = store.state.subjects.filter(function (s) { return s.id !== id; });
  };

  SH.store = store;
})();
