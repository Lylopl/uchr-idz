/* ui.js: общие кусочки интерфейса: уведомление (toast), окно-форма, всплывающее меню статусов, мелкая разметка */
(function () {
  var SH = (window.SH = window.SH || {});
  var U = SH.u, S = SH.store;
  var ui = { views: {}, st: { mx: { subject: '', onlyDebt: false, q: '' }, dl: { subject: '', type: '', past: false, view: 'list', month: '' },
    rem: { mode: 'group', horizon: 7, tone: 'friendly', names: false, debts: true, q: '', scope: 'debt' } } };

  var toastTimer;
  ui.toast = function (msg, undo) {
    var t = document.getElementById('toast');
    t.innerHTML = '<span>' + U.esc(msg) + '</span>' + (undo ? ' <button type="button" class="link" data-undo>Отменить</button>' : '');
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, undo ? 7000 : 2600);
  };
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-undo]')) { if (S.undo()) ui.toast('Действие отменено'); }
  });

  // Окно с формой. html: содержимое; onMount(root) вешает обработчики
  ui.modal = function (title, html, onMount) {
    var ov = document.getElementById('overlay');
    ov.hidden = false;
    ov.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + U.esc(title) + '"><div class="modal-head"><h3>' + U.esc(title) +
      '</h3><button type="button" class="x" data-close aria-label="Закрыть">×</button></div><div class="modal-body">' + html + '</div></div>';
    ov.onclick = function (e) { if (e.target === ov || e.target.closest('[data-close]')) ui.closeModal(); };
    if (onMount) onMount(ov.querySelector('.modal-body'));
    var f = ov.querySelector('input,select,textarea,button.btn'); if (f) f.focus();
  };
  ui.closeModal = function () { var ov = document.getElementById('overlay'); ov.hidden = true; ov.innerHTML = ''; };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { ui.closeModal(); ui.closePop(); } });

  // Всплывающее меню статусов у клетки матрицы
  ui.closePop = function () { var p = document.getElementById('pop'); if (p) p.remove(); };
  ui.openStatusMenu = function (btn, onPick) {
    ui.closePop();
    var cur = S.stored(btn.dataset.s, btn.dataset.a), p = document.createElement('div');
    p.id = 'pop'; p.className = 'pop'; p.setAttribute('role', 'menu');
    p.innerHTML = S.STATUSES.map(function (st) {
      return '<button type="button" role="menuitem" class="pop-i st-' + st + (cur === st ? ' cur' : '') + '" data-st="' + st + '"><i class="dot st-' + st + '"></i>' + S.LABEL[st] + '</button>';
    }).join('');
    document.body.appendChild(p);
    var r = btn.getBoundingClientRect(), pw = p.offsetWidth, ph = p.offsetHeight;
    var left = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 8);
    var top = r.bottom + 6 + ph > window.innerHeight ? r.top - ph - 6 : r.bottom + 6;
    p.style.left = left + window.scrollX + 'px'; p.style.top = top + window.scrollY + 'px';
    p.onclick = function (e) { var b = e.target.closest('[data-st]'); if (b) { onPick(b.dataset.st); ui.closePop(); } };
  };
  document.addEventListener('click', function (e) { if (!e.target.closest('#pop') && !e.target.closest('.cell')) ui.closePop(); });

  ui.chipType = function (t) { return '<span class="chip type-' + U.esc(t) + '">' + U.esc(t) + '</span>'; };
  ui.statusPill = function (st) { return '<span class="pill st-' + st + '">' + S.LABEL[st] + '</span>'; };
  ui.bar = function (pct, cls) { return '<div class="bar" role="progressbar" aria-valuenow="' + (pct || 0) + '" aria-valuemin="0" aria-valuemax="100"><i class="' + (cls || '') + '" style="width:' + (pct || 0) + '%"></i></div>'; };
  ui.empty = function (msg, btn) { return '<div class="empty"><p>' + msg + '</p>' + (btn || '') + '</div>'; };
  ui.subjOptions = function (sel, withAll) {
    return (withAll ? '<option value="">Все предметы</option>' : '') + S.state.subjects.map(function (s) {
      return '<option value="' + U.esc(s.id) + '"' + (s.id === sel ? ' selected' : '') + '>' + U.esc(s.short) + ' · ' + U.esc(s.name) + '</option>'; }).join('');
  };

  SH.ui = ui;
})();
