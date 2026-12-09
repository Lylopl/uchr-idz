/* data.js: демо-данные. Все студенты вымышленные («Студент 1..20»).
   Даты задаются сдвигом от «сегодня», поэтому демо всегда выглядит «живым». */
(function () {
  var SH = (window.SH = window.SH || {});

  var SUBJECTS = [
    { id: 'p1', short: 'УЧР', name: 'Управление человеческими ресурсами' },
    { id: 'p2', short: 'АнДанн', name: 'Анализ данных' },
    { id: 'p3', short: 'ОНП', name: 'Организация наукоёмкого производства' },
    { id: 'p4', short: 'СтрМен', name: 'Стратегический менеджмент' },
    { id: 'p5', short: 'ИТИнтВе', name: 'ИТ в инновационной деятельности' },
    { id: 'p6', short: 'УпрИДПр', name: 'Управление инновационными проектами' }
  ];

  // [предмет, тип, название, сдвиг дней от сегодня, комментарий]
  var ASSIGN = [
    ['p4', 'КТ', 'КТ2: стратегический анализ', -14, 'Результаты уже выставлены'],
    ['p5', 'ИДЗ', 'ИДЗ: модель процесса', -18, ''],
    ['p2', 'тест', 'Тест: регрессия', -10, 'Онлайн-тест в ЛК'],
    ['p3', 'ИДЗ', 'ИДЗ: расчёт производства', -8, 'Отчёт в Word'],
    ['p1', 'ИДЗ', 'ИДЗ: профессиональный профиль', -3, ''],
    ['p5', 'ИДЗ', 'ИДЗ: сравнение решений', -1, ''],
    ['p6', 'тест', 'Тест: жизненный цикл проекта', 1, ''],
    ['p4', 'тест', 'Тест: типы стратегий', 2, ''],
    ['p3', 'защита', 'Защита ИДЗ', 3, 'Очно, по графику'],
    ['p2', 'ИДЗ', 'ИДЗ: анализ датасета', 4, 'Файл + краткий вывод'],
    ['p5', 'КТ', 'КТ: цифровой продукт', 5, ''],
    ['p1', 'КТ', 'КТ: цифровой инструмент', 8, 'Показ приложения'],
    ['p2', 'защита', 'Защита ИДЗ', 11, ''],
    ['p1', 'защита', 'Защита ИДЗ', 12, ''],
    ['p4', 'ИДЗ', 'ИДЗ: стратегия компании', 16, ''],
    ['p6', 'ИДЗ', 'ИДЗ: план проекта', 20, ''],
    ['p6', 'КТ', 'КТ: итоговая', 25, '']
  ];

  // Детерминированный генератор случайных чисел: демо одинаковое при каждом сбросе
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function build(todayIso) {
    var U = SH.u, rand = rng(3692);
    var students = [], assignments = [], subs = {};
    for (var i = 1; i <= 20; i++) students.push({ id: 's' + i, name: 'Студент ' + i });
    ASSIGN.forEach(function (a, k) {
      assignments.push({ id: 'a' + (k + 1), subject: a[0], type: a[1], title: a[2], date: U.addDays(todayIso, a[3]), note: a[4] });
    });
    // «старательность»: у трёх студентов она низкая, чтобы на дашборде были долги и риски
    var diligence = {};
    students.forEach(function (s) { diligence[s.id] = 0.82 + rand() * 0.16; });
    diligence.s4 = 0.35; diligence.s9 = 0.45; diligence.s15 = 0.55; diligence.s12 = 0.65;

    students.forEach(function (s) {
      assignments.forEach(function (a) {
        var d = U.diff(todayIso, a.date), r = rand(), dl = diligence[s.id], st = 'none';
        if (d < 0) {                       // срок прошёл
          if (r < dl) st = 'done';
          else if (r < dl + 0.05 && d > -7) st = 'review';
          else st = rand() < 0.5 ? 'debt' : 'none'; // 'none' после срока автоматически считается долгом
        } else if (d <= 5) {               // срок скоро
          if (r < dl * 0.55) st = 'done';
          else if (r < dl * 0.65) st = 'review';
        } else if (d <= 12) {
          if (r < dl * 0.12) st = 'done';
        }
        if (st !== 'none') subs[s.id + '|' + a.id] = st;
      });
    });
    return { meta: { group: '3692', todayOverride: '' }, students: students, subjects: SUBJECTS.map(function (x) { return { id: x.id, short: x.short, name: x.name }; }), assignments: assignments, subs: subs };
  }

  SH.demo = { build: build };
})();
