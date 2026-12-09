/* main.js: запуск и «роутер»: адрес вида #/dashboard выбирает, какой экран рисовать */
(function () {
  var SH = window.SH, S = SH.store, ui = SH.ui, U = SH.u;
  var ROUTES = ['dashboard', 'deadlines', 'matrix', 'reminders', 'data'];

  function current() { var r = (location.hash || '').replace(/^#\/?/, '').split('?')[0]; return ROUTES.indexOf(r) >= 0 ? r : 'dashboard'; }

  var lastRoute = '';
  function render() {
    var route = current(), root = document.getElementById('view');
    document.querySelectorAll('#nav a').forEach(function (a) {
      var on = a.dataset.route === route; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.getElementById('groupLine').textContent = (S.state.meta.group ? 'группа ' + S.state.meta.group + ' · ' : '') + U.count(S.state.students.length, ['студент', 'студента', 'студентов']);
    ui.closePop();
    root.dataset.route = route;
    var old = root.querySelector('.mx-scroll'), keep = old && current() === lastRoute ? [old.scrollLeft, old.scrollTop] : null;
    lastRoute = route;
    try { ui.views[route](root); }
    catch (e) { root.innerHTML = '<div class="card"><h2>Что-то пошло не так</h2><p>' + U.esc(e.message) + '</p><a class="btn" href="#/data">Открыть «Данные» и сбросить демо</a></div>'; console.error(e); }
    var nw = root.querySelector('.mx-scroll'); if (keep && nw) { nw.scrollLeft = keep[0]; nw.scrollTop = keep[1]; }
  }

  S.load();
  S.subscribe(render);
  window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); document.getElementById('nav').classList.remove('open'); document.getElementById('burger').setAttribute('aria-expanded', 'false'); });
  document.getElementById('burger').onclick = function () { var n = document.getElementById('nav'), o = n.classList.toggle('open'); this.setAttribute('aria-expanded', o ? 'true' : 'false'); };
  render();
})();
