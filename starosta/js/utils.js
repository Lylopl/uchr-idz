/* utils.js: мелкие помощники: даты, склонения, экранирование, скачивание, копирование */
(function () {
  var SH = (window.SH = window.SH || {});
  var WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  var MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // 'YYYY-MM-DD' -> Date (локальная полночь, без сюрпризов с часовыми поясами)
  function parse(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 ? d : null;
  }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function diff(a, b) { return Math.round((parse(b) - parse(a)) / 864e5); } // дней от a до b
  function addDays(isoStr, n) { var d = parse(isoStr); d.setDate(d.getDate() + n); return iso(d); }
  function fmt(isoStr) { var d = parse(isoStr); return d ? pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + ' (' + WD[d.getDay()] + ')' : '—'; }
  function fmtFull(isoStr) { var d = parse(isoStr); return d ? pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() : '—'; }
  // принимает 2026-12-11 или 11.12.2026
  function normDate(s) {
    s = String(s || '').trim();
    if (parse(s)) return s;
    var m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
    if (m) { var r = m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]); return parse(r) ? r : null; }
    return null;
  }
  function plural(n, f) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return f[2];
    if (b > 1 && b < 5) return f[1];
    if (b === 1) return f[0];
    return f[2];
  }
  function count(n, f) { return n + ' ' + plural(n, f); }
  function when(days) { // «сегодня», «завтра», «через 3 дня», «2 дня назад»
    if (days === 0) return 'сегодня';
    if (days === 1) return 'завтра';
    if (days === -1) return 'вчера';
    if (days > 0) return 'через ' + count(days, ['день', 'дня', 'дней']);
    return count(-days, ['день', 'дня', 'дней']) + ' назад';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pct(a, b) { return b ? Math.round((a * 100) / b) : 0; }

  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // Копирование: сначала современный API, при отказе (например, file://) старый способ
  function copy(text) {
    function legacy() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(); });
    }
    return Promise.resolve(legacy());
  }

  SH.u = { pad: pad, parse: parse, iso: iso, diff: diff, addDays: addDays, fmt: fmt, fmtFull: fmtFull, normDate: normDate,
    plural: plural, count: count, when: when, esc: esc, pct: pct, download: download, copy: copy, WD: WD, MONTHS: MONTHS };
})();
