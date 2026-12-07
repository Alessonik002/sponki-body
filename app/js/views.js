/* Экраны приложения */
const UI = {};

UI.initials = function (name) {
  return (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
};

UI.ring = function (done, total) {
  const pct = total ? Math.min(1, done / total) : 0;
  return '<div class="ring-col"><div class="ring-wrap"><svg class="ring" viewBox="0 0 64 64">'
    + '<circle class="ring-bg" cx="32" cy="32" r="26"/>'
    + '<circle class="ring-fg" cx="32" cy="32" r="26" pathLength="100" stroke-dasharray="100" style="stroke-dashoffset:' + (100 - pct * 100).toFixed(1) + '"/>'
    + '</svg><div class="ring-label"><div class="ring-num">' + done + '<em>/' + total + '</em></div></div></div>'
    + '<div class="ring-cap">неделя</div></div>';
};

UI.streakRing = function (count, pct) {
  return '<div class="ring-col"><div class="ring-wrap"><svg class="ring" viewBox="0 0 64 64">'
    + '<circle class="ring-bg" cx="32" cy="32" r="26"/>'
    + '<circle class="ring-fg" cx="32" cy="32" r="26" pathLength="100" stroke-dasharray="100" style="stroke-dashoffset:' + (100 - (pct || 0) * 100).toFixed(1) + '"/>'
    + '</svg><div class="ring-label"><div class="flame">🔥</div><div class="ring-num">' + count + '</div></div></div>'
    + '<div class="ring-cap">серия</div></div>';
};

UI.empty = function (title, text, action) {
  return '<div class="empty">' + ic('dumbbell') + '<b>' + title + '</b>' + text + (action || '') + '</div>';
};

/* Прокрутка-барабан (как в таймере iOS) */
const SETS_VALUES = [];
for (let i = 1; i <= 15; i++) SETS_VALUES.push(String(i));
const REPS_VALUES = ['1','2','3','4','5','6','7','8','9','10','11','12','13','14','15','16','17','18','19','20','21','22','23','24','25','30',
  '3–5', '5–8', '6–10', '8–10', '8–12', '10–15', '12–15', '15–20', '20–25',
  '30 с', '40 с', '45 с', '60 с', '90 с'];

UI.wheelSheet = function () {
  const w = App.wheel || { values: [], current: 0 };
  const items = w.values.map((v, i) => '<div class="wheel-item' + (i === w.current ? ' active' : '') + '">' + esc(String(v)) + '</div>').join('');
  return {
    title: w.title || 'Выбор',
    body: '<div class="wheel-wrap"><div class="wheel-band"></div><div class="wheel" id="wheelCol">' + items + '</div></div>',
    actions: '<button class="btn" data-action="wheel-done">Готово</button>'
  };
};

UI.exerciseRow = function (ex) {
  return '<button class="ex" data-action="open-ex" data-ex="' + ex.id + '" data-muscle="' + esc(ex.muscle) + '">'
    + '<span class="ex-icon">' + ic(ex.bodyweight ? 'activity' : 'dumbbell') + '</span>'
    + '<span style="flex:1;min-width:0"><span class="ex-name">' + esc(ex.name) + (ex.custom ? ' <span class="tag">моё</span>' : '') + '</span>'
    + '<span class="ex-meta">' + esc(ex.muscle) + ' · ' + esc(ex.equipment || 'Свой вес') + '</span></span>'
    + ic('chev-r', 'chev') + '</button>';
};

/* ---------- Главная ---------- */
UI.home = function () {
  const s = Store.get();
  const name = s.profile ? s.profile.name : '';
  const week = weekInfo();
  const streak = planStreak();
  const weekNo = programWeek();
  const fmt = s.program.format;
  const prs = prsThisMonth();
  const volume = week.sessions.reduce((sum, x) => sum + sessionVolume(x), 0);
  const time = week.sessions.reduce((sum, x) => sum + (x.durationSec || 0), 0);
  const pct = week.planned ? Math.round(week.done / week.planned * 100) : 0;

  let days = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(week.start, i);
    const iso = isoDate(d);
    const day = dayForDate(d);
    const done = sessionsOn(iso);
    const today = isSameDay(d, new Date());
    const cls = done.length ? 'done' : day ? 'plan' : 'rest';
    days += '<div class="day ' + cls + (today && !done.length ? ' today' : '') + '">'
      + '<span>' + WEEKDAYS_SHORT[d.getDay()] + '</span>'
      + '<span class="dot">' + d.getDate() + '</span></div>';
  }

  const active = s.active;
  const nw = nextWorkout();
  let hero;
  if (active) {
    const totalSets = active.exercises.reduce((n, e) => n + e.sets.length, 0);
    const doneSets = active.exercises.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0);
    hero = '<div class="hero"><div class="hero-head"><span>Тренировка идёт</span><span class="hero-badge">' + doneSets + '/' + totalSets + '</span></div>'
      + '<div class="hero-title">' + active.dayTitle + '</div>'
      + '<div class="hero-meta">' + fmtDuration((Date.now() - active.startedAt) / 1000) + ' · продолжай с того места</div>'
      + '<button class="hero-btn btn" data-go="workout">Продолжить' + ic('chev-r') + '</button></div>';
  } else if (nw) {
    const badge = nw.offset === 0 ? 'Сегодня' : nw.offset === 1 ? 'Завтра' : fmtDayShort(isoDate(nw.date));
    const mins = nw.day.ex.reduce((m, e) => m + e.sets * 3, 0);
    hero = '<div class="hero"><div class="hero-head"><span>Следующая тренировка</span><span class="hero-badge">' + badge + '</span></div>'
      + '<div class="hero-title">' + nw.day.title + '</div>'
      + '<div class="hero-meta">' + nw.day.ex.length + ' упражнений · ~' + mins + ' мин · ' + nw.day.focus + '</div>'
      + '<button class="hero-btn btn" data-action="start" data-day="' + nw.day.key + '">Начать тренировку</button></div>';
  } else {
    hero = '<div class="card" style="margin-top:13px">' + UI.empty('Программа не настроена', 'Выбери формат в разделе «Программа».', '<button class="btn" style="margin-top:12px" data-go="program">Открыть программу</button>') + '</div>';
  }

  const muscles = muscleLoad(7);
  const muscleHtml = muscles.length
    ? muscles.map(m => '<div class="muscle"><span>' + m.muscle + '</span><div class="bar"><i style="width:' + Math.max(6, m.pct) + '%"></i></div><em>' + m.pct + '%</em></div>').join('')
    : '<div class="empty" style="padding:10px 0">Пока нет данных за неделю.</div>';

  const prsList = personalRecords(3);
  const prsHtml = prsList.length
    ? prsList.map(p => '<div class="pr-row"><div class="pr-ic">' + ic('trophy') + '</div>'
      + '<div class="pr-name">' + p.ex.name + '<span>' + fmtDay(p.date) + '</span></div>'
      + '<div class="pr-val"><b>' + fmtNum(p.kg) + ' кг</b><span>× ' + (p.reps || '—') + '</span></div></div>').join('')
    : '<div class="empty" style="padding:8px 0">Рекорды появятся после первых тренировок.</div>';

  return '<div class="home-top"><div><div class="eyebrow">' + fmtDateLong() + '</div>'
    + '<h2 class="h2">Привет' + (name ? ', ' + esc(name.split(' ')[0]) : '') + '</h2></div>'
    + '<button class="avatar" data-go="profile" aria-label="Профиль">' + esc(UI.initials(name)) + '</button></div>'

    + '<div class="card"><div class="week-head"><div><div class="eyebrow">Текущая неделя</div>'
    + '<div class="week-title">' + esc(programTitle()) + ' <span class="tag">Неделя ' + weekNo + '</span></div>'
    + '<div class="week-note">Выполнено ' + week.done + ' из ' + week.planned + ' ' + plural(week.planned, ['тренировки', 'тренировок', 'тренировок']) + '</div></div>'
    + '<div class="rings">' + UI.ring(week.done, week.planned) + UI.streakRing(streak.count, streak.pct) + '</div></div>'
    + '<div class="days">' + days + '</div>'
    + '<div class="week-stats"><div><b>' + fmtNum(volume) + '</b><span>объём, кг</span></div>'
    + '<div><b>' + (time ? fmtDuration(time) : '0 мин') + '</b><span>время</span></div>'
    + '<div><b>' + prs + '</b><span>' + plural(prs, ['рекорд', 'рекорда', 'рекордов']) + '</span></div></div></div>'

    + hero

    + '<div class="section-head"><h3 class="h3">Нагрузка по мышцам</h3><span class="muted small">7 дней</span></div>'
    + '<div class="card">' + muscleHtml + '</div>'

    + '<div class="section-head"><h3 class="h3">Последние рекорды</h3><button class="link" data-go="progress">Все</button></div>'
    + '<div class="card">' + prsHtml + '</div>'

    + '<div class="streak">' + ic('flame') + '<b>' + streakWeeks() + ' ' + plural(streakWeeks(), ['неделя', 'недели', 'недель']) + '</b> без пропусков</div>';
};

/* ---------- Тренировка ---------- */
UI.workout = function () {
  const s = Store.get();
  if (!s.active) {
    const nw = nextWorkout();
    const days = plannedDays();
    return '<div class="page-head"><div><div class="eyebrow">Тренировка</div><h2 class="h2">Сегодня</h2></div></div>'
      + '<div class="card">' + UI.empty('Тренировка не начата', 'Выбери день программы или начни следующую по плану.',
        (nw ? '<button class="btn" style="margin-top:12px" data-action="start" data-day="' + nw.day.key + '">Начать «' + nw.day.title + '»</button>' : '')) + '</div>'
      + '<div class="section-head"><h3 class="h3">Дни программы</h3></div>'
      + '<div class="card list">' + days.map(d => {
        const doneToday = sessionsOn(isoDate(new Date())).some(x => x.dayKey === d.key);
        return '<div class="pday' + (dayForDate(new Date()) && dayForDate(new Date()).key === d.key ? ' today' : '') + '">'
          + '<div class="pday-date">' + WEEKDAYS_SHORT[d.dow % 7] + '</div>'
          + '<div class="pday-info"><b>' + d.title + '</b><span>' + d.ex.length + ' упражнений · ' + d.focus + '</span></div>'
          + (doneToday ? '<div class="pday-status">' + ic('check') + 'Выполнено</div>' : '<button class="mini-btn" data-action="start" data-day="' + d.key + '">Начать</button>')
          + '</div>';
      }).join('') + '</div>';
  }

  const a = s.active;
  const totalSets = a.exercises.reduce((n, e) => n + e.sets.length, 0);
  const doneSets = a.exercises.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0);
  const pct = totalSets ? Math.round(doneSets / totalSets * 100) : 0;
  const openIdx = (typeof App !== 'undefined' && App.openEx != null) ? App.openEx : a.exercises.findIndex(e => e.sets.some(x => !x.done));
  const restSec = Math.max(0, Math.round(((App.restUntil || 0) - Date.now()) / 1000));
  const restFrac = App.restTotal ? Math.max(0, Math.min(1, restSec / App.restTotal)) : 1;

  let blocks = '';
  a.exercises.forEach((block, i) => {
    const ex = exById(block.id);
    if (!ex) return;
    const isOpen = i === (openIdx < 0 ? 0 : openIdx);
    const doneCount = block.sets.filter(x => x.done).length;
    const last = lastSetsFor(block.id);
    const rec = recommendedWeight(block.id, a.dayKey);
    if (!isOpen) {
      blocks += '<div class="ex-collapsed" data-action="toggle-ex" data-idx="' + i + '" data-drag-row data-drag-kind="wo" data-i="' + i + '">'
        + '<div class="ex-ic">' + ic('dumbbell') + '</div>'
        + '<div style="flex:1;min-width:0"><div class="ex-title">' + ex.name + '</div>'
        + '<div class="ex-sub">' + doneCount + '/' + block.sets.length + ' подходов' + (last ? ' · ' + last.kg + ' кг' : '') + '</div></div>'
        + ic('chev-r', 'chev') + '</div>';
      return;
    }
    const rows = block.sets.map((set, j) => {
      return '<div class="set-row' + (set.done ? ' done' : '') + '">'
        + '<span class="set-n">' + (j + 1) + '</span>'
        + '<input class="val" type="text" inputmode="decimal" value="' + (set.kg === '' ? '' : set.kg) + '" placeholder="' + (last ? last.kg : (ex.bodyweight ? (s.profile.weightKg || '') : '0')) + '" data-set-input data-ex="' + i + '" data-set="' + j + '" data-field="kg" aria-label="Вес, подход ' + (j + 1) + '">'
        + '<button class="val val-wheel" type="button" data-action="wheel-set-reps" data-ex="' + i + '" data-set="' + j + '" aria-label="Повторы, подход ' + (j + 1) + '">' + esc(String(set.reps === '' ? (isTimeExercise(ex) ? '40 с' : '8') : set.reps)) + '</button>'
        + '<button class="set-check" data-action="check-set" data-ex="' + i + '" data-set="' + j + '" aria-label="Отметить подход">' + ic('check') + '</button></div>';
    }).join('');

    blocks += '<div class="ex-block" data-drag-row data-drag-kind="wo" data-i="' + i + '"><div class="ex-head"><div style="flex:1;min-width:0" data-action="open-ex" data-ex="' + ex.id + '">'
      + '<div class="ex-title">' + ex.name + '</div>'
      + '<div class="ex-sub">' + ex.muscle + ' · ' + block.sets.length + ' ' + plural(block.sets.length, ['подход', 'подхода', 'подходов']) + ' · отдых ' + fmtTime(s.settings.restSec) + '</div></div>'
      + '<button class="more" data-action="open-ex" data-ex="' + ex.id + '" aria-label="Техника">' + ic('more') + '</button></div>'
      + '<div class="ex-tools">'
      + '<span class="drag-grip">≡</span>'
      + '<button class="mini-ghost" data-action="replace-ex" data-idx="' + i + '">Заменить</button>'
      + '<button class="mini-ghost" data-action="del-ex" data-idx="' + i + '">Убрать</button>'
      + '</div>'
      + '<div class="ex-tip">' + ex.tip + '</div>'
      + '<button class="video-btn" data-action="open-ex" data-ex="' + ex.id + '"><span>▶</span> Техника и видео</button>'
      + '<div class="set-table"><div class="set-head"><span>№</span><span>Кг</span><span>Повт</span><span></span></div>' + rows + '</div>'
      + '<div class="wo-hint">' + (last ? 'Прошлый раз: ' + last.kg + ' кг × ' + last.reps + ' · ' + fmtDay(last.date) + '<br>' : '')
      + 'Рекомендация: <b>' + (rec.kg !== '' ? fmtKg(rec.kg) + ' кг' : '—') + '</b>' + (rec.note ? ' · ' + esc(rec.note) : '') + '</div>'
      + '<button class="add-set" data-action="add-set" data-ex="' + i + '">+ Добавить подход</button></div>';
  });

  const restHtml = (App.restUntil && App.restUntil > Date.now())
    ? '<div class="rest-card" id="restBox"><svg class="rest-ring" viewBox="0 0 48 48"><circle class="tr" cx="24" cy="24" r="20" pathLength="100"/><circle class="fg" id="restArc" cx="24" cy="24" r="20" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' + ((1 - restFrac) * 100) + '"/></svg>'
      + '<div class="rest-info"><div class="eyebrow">Отдых</div><div class="rest-time" id="restTime">' + fmtTime(restSec) + '</div><div class="rest-next">Следующий подход</div></div>'
      + '<div class="rest-actions"><button data-action="rest-minus">−15 с</button><button data-action="rest-plus">+15 с</button><button data-action="rest-skip">Пропустить</button></div></div>'
    : '';

  return '<div class="wo-head"><button class="icon-btn" data-go="home" aria-label="Свернуть">' + ic('chev-l') + '</button>'
    + '<div class="wo-titles"><div class="eyebrow">Тренировка</div><div class="wo-title">' + a.dayTitle + '</div></div>'
    + '<div class="timer-chip">' + ic('timer') + '<span id="woTimer">' + fmtTime((Date.now() - a.startedAt) / 1000) + '</span></div>'
    + '<button class="done-chip" data-action="finish">Готово</button></div>'
    + restHtml
    + '<div class="wo-progress"><div><b>' + doneSets + '</b> из ' + totalSets + ' подходов</div><span>' + pct + '%</span></div>'
    + '<div class="progress"><i style="width:' + pct + '%"></i></div>'
    + blocks
    + '<button class="add-ex" data-action="add-exercise">+ Добавить упражнение</button>'
    + '<button class="finish" data-action="finish">' + ic('check') + 'Завершить тренировку</button>'
    + '<button class="mini-ghost" style="width:100%;margin-top:9px" data-action="cancel-workout">Отменить тренировку</button>';
};

/* ---------- Библиотека ---------- */
UI.library = function () {
  const q = App.libQuery || '';
  const filter = App.libFilter || 'Все';
  const list = allExercises();
  const chips = MUSCLES.map(m => '<button class="chip' + (m === filter ? ' active' : '') + '" data-action="lib-filter" data-muscle="' + m + '">' + (m === 'Все' ? 'Все' : m) + '</button>').join('');
  const rows = list.map(ex => {
    const hay = (ex.name + ' ' + ex.muscle + ' ' + (ex.equipment || '')).toLowerCase();
    const visible = (filter === 'Все' || ex.muscle === filter) && (!q || hay.includes(q));
    return '<div data-ex-row ' + (visible ? '' : 'hidden ') + 'data-muscle="' + ex.muscle + '" data-hay="' + hay.replace(/"/g, '') + '">' + UI.exerciseRow(ex) + '</div>';
  }).join('');

  return '<div class="page-head"><div><div class="eyebrow">Каталог</div><h2 class="h2">Упражнения</h2></div>'
    + '<button class="icon-btn" data-action="add-custom" aria-label="Своё упражнение">' + ic('plus') + '</button></div>'
    + '<label class="search">' + ic('search') + '<input id="libSearch" type="search" value="' + q.replace(/"/g, '') + '" placeholder="Поиск упражнения" style="flex:1;min-width:0;border:0;background:none;outline:none;font-size:10.5px;color:inherit"></label>'
    + '<div class="chips" id="libChips">' + chips + '</div>'
    + '<div class="card list" id="exList">' + rows + '</div>'
    + '<button class="btn-outline" data-action="add-custom">' + ic('plus') + 'Своё упражнение</button>'
    + '<div class="form-note">База: ' + list.length + ' упражнений. Свои упражнения хранятся только на этом телефоне.</div>';
};

/* ---------- Программа ---------- */
UI.program = function () {
  const s = Store.get();
  const fmt = s.program.format;
  const tpl = PROGRAM_TEMPLATES[fmt] || PROGRAM_TEMPLATES[4];
  const custom = s.program.custom;
  const daysList = programDays(fmt);
  const week = weekInfo();
  const weekNo = programWeek();
  const totalWorkouts = daysList.length * s.program.weeks;
  const doneTotal = Store.get().sessions.length;
  const pct = totalWorkouts ? Math.min(100, Math.round(doneTotal / totalWorkouts * 100)) : 0;
  const nw = nextWorkout();
  const progName = custom ? custom.name : tpl.name;
  const progNote = custom
    ? 'Своя программа · ' + daysList.length + ' ' + plural(daysList.length, ['день', 'дня', 'дней']) + ' в неделю'
    : tpl.note;

  const formats = [3, 4, 6].map(f => {
    const t = PROGRAM_TEMPLATES[f];
    const names = { 3: 'Всё тело', 4: 'Верх / низ', 6: 'Жим / тяга / ноги' };
    return '<button class="format-card' + (f === fmt && !custom ? ' active' : '') + '" data-action="set-format" data-format="' + f + '"><b>' + f + ' ' + plural(f, ['день', 'дня', 'дней']) + '</b><span>' + names[f] + '</span></button>';
  }).join('');

  const days = daysList.map(d => {
    const today = isSameDay(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()), addDays(startOfWeek(), d.dow - 1));
    const done = sessionsInWeek().some(x => x.dayKey === d.key);
    const isNext = nw && nw.day.key === d.key;
    return '<div class="pday' + (today ? ' today' : '') + '">'
      + '<div class="pday-date">' + WEEKDAYS_SHORT[d.dow % 7] + '</div>'
      + '<div class="pday-info"><b>' + esc(d.title) + '</b><span>' + d.ex.length + ' ' + plural(d.ex.length, ['упражнение', 'упражнения', 'упражнений']) + (d.focus ? ' · ' + esc(d.focus) : '') + '</span></div>'
      + (done ? '<div class="pday-status">' + ic('check') + 'Выполнено</div>'
        : isNext ? '<button class="mini-btn" data-action="start" data-day="' + esc(d.key) + '">Начать</button>'
          : '<button class="mini-ghost" data-action="start" data-day="' + esc(d.key) + '">Начать</button>')
      + '</div>';
  }).join('');

  const customBlock = custom
    ? '<div class="format-note" style="margin-top:10px;display:flex;gap:8px">'
      + '<button class="btn-outline" style="flex:1" data-action="program-custom-edit">Изменить</button>'
      + '<button class="btn-outline" style="flex:1" data-action="pc-custom-copy">Копировать</button>'
      + '<button class="btn-outline" style="flex:1;color:#FF7A6B" data-action="program-custom-del">Удалить</button></div>'
    : '<button class="btn" style="width:100%;margin-top:10px" data-action="program-custom-new">' + ic('plus') + 'Создать свою программу</button>'
      + '<button class="btn-outline" style="width:100%;margin-top:8px" data-action="pc-template-copy">Взять шаблон за основу</button>';

  const savedList = s.program.saved || [];
  const savedRows = savedList.map(p => '<div class="saved-item">'
    + '<div style="flex:1;min-width:0"><b>' + esc(p.name) + '</b><span>' + (p.days || []).length + ' ' + plural((p.days || []).length, ['день', 'дня', 'дней']) + ' · шаг ' + fmtKg(num(p.progressStep) > 0 ? num(p.progressStep) : 2.5) + ' кг</span></div>'
    + '<div class="saved-actions">'
    + '<button class="mini-btn" data-action="load-program" data-id="' + p.id + '">Включить</button>'
    + '<button class="mini-ghost" data-action="edit-saved" data-id="' + p.id + '">Изменить</button>'
    + '<button class="mini-ghost" data-action="export-saved" data-id="' + p.id + '">Файл</button>'
    + '<button class="mini-ghost" data-action="del-saved" data-id="' + p.id + '" aria-label="Удалить">' + ic('x') + '</button>'
    + '</div></div>').join('');

  const savedBlock = '<div class="section-head"><h3 class="h3">Мои программы</h3><span class="muted small">' + savedList.length + ' ' + plural(savedList.length, ['шаблон', 'шаблона', 'шаблонов']) + '</span></div>'
    + '<div class="card list">' + (savedRows || '<div class="empty" style="padding:16px 8px">Сохранённые программы появятся здесь</div>') + '</div>'
    + '<div style="display:flex;gap:8px;margin-top:8px">'
    + '<button class="btn-outline" style="flex:1" data-action="import-program">' + ic('download') + 'Импорт</button>'
    + '<button class="btn-outline" style="flex:1" data-action="export-program">' + ic('download') + 'Файл текущей</button></div>';

  return '<div class="page-head"><button class="icon-btn" data-go="profile" aria-label="Назад">' + ic('chev-l') + '</button><div style="flex:1"><div class="eyebrow">План</div><h2 class="h2">Программа</h2></div>'
    + '<span class="tag tag-accent">' + (custom ? 'Своя' : 'Активна') + '</span></div>'
    + '<div class="card prog-hero"><div class="prog-title">' + esc(progName) + '</div>'
    + '<div class="prog-sub">' + esc(progNote) + '</div>'
    + '<div class="prog-meta" style="margin-top:10px"><span>' + s.program.weeks + ' недель · ' + totalWorkouts + ' ' + plural(totalWorkouts, ['тренировка', 'тренировки', 'тренировок']) + '</span><span>Неделя ' + weekNo + ' из ' + s.program.weeks + '</span></div>'
    + '<div class="progress"><i style="width:' + pct + '%"></i></div>'
    + '<div class="prog-meta"><span>' + doneTotal + ' выполнено</span><span>' + pct + '% пройдено</span></div>'
    + '<div class="prog-step"><span>Шаг прогрессии, кг</span><input class="field-input" id="progStep" type="text" inputmode="decimal" value="' + esc(fmtKg(progressStep())) + '" style="width:70px;text-align:center" aria-label="Шаг прогрессии, кг"></div></div>'

    + customBlock

    + savedBlock

    + '<div class="section-head"><h3 class="h3">Формат тренировок</h3><span class="muted small">готовые шаблоны</span></div>'
    + '<div class="format-grid">' + formats + '</div>'
    + '<div class="format-note">' + tpl.note + ' История сохраняется при смене формата. Смена формата заменит свою программу.</div>'

    + '<div class="section-head"><h3 class="h3">Дни недели</h3><span class="muted small">' + week.done + ' из ' + week.planned + '</span></div>'
    + '<div class="card list">' + days + '</div>'
    + '<div class="form-note">Программа меняет только план. Записанные тренировки не удаляются.</div>';
};

/* ---------- Прогресс ---------- */
UI.progress = function () {
  const s = Store.get();
  const period = App.period || 'month';
  const series = volumeSeries(period);
  const total = series.reduce((a, b) => a + b.value, 0);
  const prev = series.length > 1 ? series[series.length - 2].value : 0;
  const last = series[series.length - 1].value;
  const delta = prev ? Math.round((last - prev) / prev * 100) : 0;
  const max = Math.max.apply(null, series.map(x => x.value).concat([1]));

  const bars = series.map(x => '<div class="bar-col"><i class="' + (x.current ? 'hi' : '') + '" style="height:' + Math.max(3, Math.round(x.value / max * 100)) + '%"></i><span>' + x.label + '</span></div>').join('');

  const withData = allExercises().filter(ex => exerciseSeries(ex.id).length);
  if (!App.exChart || !withData.some(e => e.id === App.exChart)) App.exChart = withData.length ? withData[0].id : null;
  const ex = App.exChart ? exById(App.exChart) : null;
  const exSeries = ex ? exerciseSeries(ex.id, 8) : [];
  const best = ex ? bestSetFor(ex.id) : null;

  const options = withData.length
    ? withData.map(e => '<option value="' + e.id + '"' + (e.id === App.exChart ? ' selected' : '') + '>' + e.name + '</option>').join('')
    : '<option>Нет данных</option>';

  const mine = s.measurements.slice().sort((a, b) => b.date.localeCompare(a.date));
  const latest = mine[0];
  const prevM = mine[1];
  const weightDelta = latest && prevM ? (num(latest.weight) - num(prevM.weight)) : 0;

  const prs = personalRecords(5);

  const goals = s.goals || [];
  const goalCards = goals.map(g => {
    const isW = g.type === 'weight';
    const gex = isW ? null : exById(g.exId);
    const target = num(g.targetKg);
    const ws = isW ? bodyWeightGoalState(g) : null;
    const best = isW ? ws.current : goalBestKg(g);
    const pct = isW ? ws.pct : (target ? Math.min(100, Math.round(best / target * 100)) : 0);
    const reached = goalReached(g);
    const title = isW ? '⚖️ Вес тела · ' + ws.mode.toLowerCase() : esc(gex ? gex.name : g.exId);
    const sub = isW
      ? (reached ? '🎯 Цель взята — ' + fmtKg(target) + ' кг!' : fmtKg(ws.current) + ' → ' + fmtKg(target) + ' кг' + (g.date ? ' · до ' + fmtDay(g.date) : ''))
      : (reached ? '🎯 Цель взята — ' + fmtKg(target) + ' кг!' : fmtKg(best) + ' → ' + fmtKg(target) + ' кг' + (g.date ? ' · до ' + fmtDay(g.date) : ''));
    return '<div class="goal-card">'
      + '<div style="display:flex;align-items:center;gap:8px">'
      + '<div style="flex:1;min-width:0"><b>' + title + '</b>'
      + '<div class="muted small">' + sub + '</div></div>'
      + '<button class="mini-ghost" data-action="edit-goal" data-id="' + g.id + '">Изменить</button></div>'
      + '<div class="progress" style="margin-top:8px"><i style="width:' + pct + '%"></i></div>'
      + '<div class="muted small" style="margin-top:4px">' + pct + '%</div>'
      + '</div>';
  }).join('');

  const ach = evaluateAchievements();
  const unlockedCount = ach.list.filter(a => ach.unlocked[a.id]).length;
  const badges = ach.list.map(a => {
    const on = !!ach.unlocked[a.id];
    return '<div class="badge' + (on ? ' on' : '') + '"><span>' + a.icon + '</span><b>' + esc(a.title) + '</b><i>' + (on ? 'открыто' : esc(a.desc)) + '</i></div>';
  }).join('');

  return '<div class="page-head"><div><div class="eyebrow">Аналитика</div><h2 class="h2">Прогресс</h2></div>'
    + '<div class="period">'
    + ['week', 'month', 'year'].map(p => '<button class="' + (p === period ? 'active' : '') + '" data-action="period" data-period="' + p + '">' + ({ week: 'Нед', month: 'Мес', year: 'Год' })[p] + '</button>').join('')
    + '</div></div>'

    + '<div class="card"><div class="metric-head"><div><div class="eyebrow">Объём · ' + ({ week: '7 дней', month: '6 недель', year: '12 месяцев' })[period] + '</div>'
    + '<div class="metric">' + fmtNum(total) + ' <span>кг</span></div></div>'
    + (prev ? '<span class="delta">' + (delta >= 0 ? '+' : '') + delta + '%</span>' : '') + '</div>'
    + '<div class="bars">' + bars + '</div></div>'

    + '<div class="ex-select"><span>Упражнение</span><select id="exSelect" style="flex:1;min-width:0;border:0;background:none;font-size:10.5px;font-weight:650;color:var(--text);text-align:right;appearance:none;outline:none">' + options + '</select>' + ic('chev-r', 'chev') + '</div>'

    + '<div class="card" style="margin-top:8px"><div class="metric-head"><div><div class="eyebrow">Лучший подход за месяц</div>'
    + '<div class="metric">' + (best ? fmtNum(best.kg) + ' <span>кг × ' + best.reps + '</span>' : '—') + '</div></div>'
    + '<span class="muted small">' + (best ? fmtDay(best.date) : '') + '</span></div>'
    + UI.lineChart(exSeries, ex) + '</div>'

    + '<div class="section-head"><h3 class="h3">Личные рекорды</h3><span class="muted small">' + prs.length + '</span></div>'
    + '<div class="card">' + (prs.length ? prs.map(p => '<div class="pr-row"><div class="pr-ic">' + ic('trophy') + '</div>'
      + '<div class="pr-name">' + p.ex.name + '<span>' + fmtDay(p.date) + '</span></div>'
      + '<div class="pr-val"><b>' + fmtNum(p.kg) + ' кг</b><span>× ' + (p.reps || '—') + '</span></div></div>').join('')
      : '<div class="empty" style="padding:10px 0">Рекорды появятся после тренировок.</div>') + '</div>'
    + '<button class="btn-outline" data-action="history">' + ic('calendar') + 'История тренировок · ' + s.sessions.length + '</button>'

    + '<div class="section-head"><h3 class="h3">Цели</h3><button class="link" data-action="add-goal">Добавить цель</button></div>'
    + '<div class="card">' + (goalCards || '<div class="empty" style="padding:10px 0">Поставь цель — например, жим 100 кг. Прогресс посчитается сам.</div>') + '</div>'

    + '<div class="section-head"><h3 class="h3">Достижения</h3><span class="muted small">' + unlockedCount + ' из ' + ach.list.length + '</span></div>'
    + '<div class="badges">' + badges + '</div>'

    + '<div class="section-head"><h3 class="h3">Вес и замеры</h3><button class="link" data-action="measurements">Добавить</button></div>'
    + '<div class="card"><div class="metric-head"><div><div class="eyebrow">Вес тела</div>'
    + '<div class="metric">' + (latest && latest.weight ? latest.weight.replace('.', ',') + ' <span>кг</span>' : '—') + '</div></div>'
    + (weightDelta ? '<span class="delta">' + (weightDelta > 0 ? '+' : '') + weightDelta.toFixed(1).replace('.', ',') + ' кг</span>' : '') + '</div>'
    + (latest ? '<div class="form-note">Замер от ' + fmtDay(latest.date) + '. Замеры необязательны — можно не вести.</div>' : '<div class="form-note">Можно не вести. Если решишь — добавляй вес и обхваты в любое время.</div>')
    + '</div>';
};

UI.lineChart = function (series, ex) {
  if (!series.length || !ex) {
    return '<div class="chart-empty" style="margin-top:12px">Нет истории по этому упражнению</div>';
  }
  const W = 100, H = 40;
  const values = series.map(p => p.kg);
  const min = Math.min.apply(null, values);
  const max = Math.max.apply(null, values);
  const span = Math.max(1, max - min);
  const pts = series.map((p, i) => {
    const x = series.length === 1 ? W / 2 : (i / (series.length - 1)) * W;
    const y = H - ((p.kg - min) / span) * (H - 6) - 3;
    return { x, y, kg: p.kg, date: p.date };
  });
  const line = pts.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
  const dots = pts.map(p => '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="1.6" fill="currentColor"/>').join('');
  const mid = series[Math.floor((series.length - 1) / 2)];
  const first = series[0], lastP = series[series.length - 1];

  return '<div class="chart-body"><div class="chart-y"><span>' + fmtNum(max) + '</span><span>' + fmtNum(Math.round((max + min) / 2)) + '</span><span>' + fmtNum(min) + '</span></div>'
    + '<div class="chart-plot"><svg class="linechart" viewBox="0 0 100 40" preserveAspectRatio="none">'
    + '<line class="grid" x1="0" y1="10" x2="100" y2="10"/><line class="grid" x1="0" y1="20" x2="100" y2="20"/><line class="grid" x1="0" y1="30" x2="100" y2="30"/>'
    + '<polyline points="' + line + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'
    + dots + '</svg><div class="chart-x"><span>' + fmtDayShort(first.date) + '</span><span class="mid">' + (mid ? fmtDayShort(mid.date) : '') + '</span><span>' + fmtDayShort(lastP.date) + '</span></div></div></div>';
};

/* ---------- Профиль ---------- */
UI.profile = function () {
  const s = Store.get();
  const p = s.profile || {};
  const sex = p.sex === 'm' ? 'Мужской' : p.sex === 'f' ? 'Женский' : 'Пол не указан';
  const goal = (GOALS.find(g => g.id === p.goal) || {}).label || 'Цель не указана';
  const exp = (EXPERIENCE.find(e => e.id === p.experience) || {}).label || 'Опыт не указан';
  const total = s.sessions.length;
  const hours = Math.round(s.sessions.reduce((sum, x) => sum + (x.durationSec || 0), 0) / 3600);
  const themeLabel = THEME_NAMES[s.settings.theme] || 'Тёмная';
  const install = !window.matchMedia('(display-mode: standalone)').matches && s.settings.installHint;

  return '<div class="page-head"><div><div class="eyebrow">Мои данные</div><h2 class="h2">Профиль</h2></div>'
    + '<button class="icon-btn" data-action="edit-profile" aria-label="Редактировать">' + ic('edit') + '</button></div>'
    + '<div class="card identity"><div class="avatar lg">' + esc(UI.initials(p.name)) + '</div>'
    + '<div style="min-width:0"><b>' + esc(p.name || 'Без имени') + '</b><span>' + sex + ' · ' + goal + ' · ' + exp + '</span></div></div>'
    + '<div class="card stats"><div><b>' + total + '</b><span>' + plural(total, ['тренировка', 'тренировки', 'тренировок']) + '</span></div>'
    + '<div><b>' + streakWeeks() + '</b><span>' + plural(streakWeeks(), ['неделя серия', 'недели серия', 'недель серия']) + '</span></div>'
    + '<div><b>' + hours + '</b><span>часов</span></div></div>'

    + '<div class="section-head"><h3 class="h3">Настройки</h3></div>'
    + '<div class="card list">'
    + '<button class="menu-row" data-action="measurements"><span class="menu-ic">' + ic('target') + '</span><span class="menu-label">Цели и замеры</span><span class="menu-val">' + (s.profile && s.profile.weightKg ? String(s.profile.weightKg).replace('.', ',') + ' кг' : '—') + '</span>' + ic('chev-r', 'chev') + '</button>'
    + '<button class="menu-row" data-go="program"><span class="menu-ic">' + ic('layers') + '</span><span class="menu-label">Моя программа</span><span class="menu-val">' + esc(programTitle()) + '</span>' + ic('chev-r', 'chev') + '</button>'
    + '<button class="menu-row" data-action="program-open-editor"><span class="menu-ic">' + ic('plus') + '</span><span class="menu-label">Своя программа</span><span class="menu-val">' + (s.program.custom ? 'редактировать' : 'создать') + '</span>' + ic('chev-r', 'chev') + '</button>'
    + '<button class="menu-row" data-action="theme-picker"><span class="menu-ic">' + ic('settings') + '</span><span class="menu-label">Тема</span><span class="menu-val">' + esc(themeLabel) + '</span>' + ic('chev-r', 'chev') + '</button>'
    + '<button class="menu-row" data-action="rest-settings"><span class="menu-ic">' + ic('timer') + '</span><span class="menu-label">Отдых между подходами</span><span class="menu-val">' + fmtTime(s.settings.restSec) + '</span>' + ic('chev-r', 'chev') + '</button>'
    + (isNativeApp() ? '' : '<button class="menu-row" data-action="install"><span class="menu-ic">' + ic('download') + '</span><span class="menu-label">Установить на телефон</span><span class="menu-val">' + (install ? 'как приложение' : 'установлено') + '</span>' + ic('chev-r', 'chev') + '</button>')
    + '</div>'

    + '<div class="section-head"><h3 class="h3">Данные</h3><span class="badge-off">офлайн</span></div>'
    + '<div class="card list">'
    + '<button class="menu-row" data-action="history"><span class="menu-ic">' + ic('calendar') + '</span><span class="menu-label">История тренировок</span><span class="menu-val">' + total + '</span>' + ic('chev-r', 'chev') + '</button>'
    + '<button class="menu-row" data-action="export"><span class="menu-ic">' + ic('download') + '</span><span class="menu-label">Экспорт резервной копии</span>' + ic('chev-r', 'chev') + '</button>'
    + '<button class="menu-row" data-action="export-excel"><span class="menu-ic">' + ic('chart') + '</span><span class="menu-label">Выгрузка тренировок (Excel)</span><span class="menu-val">.xlsx</span>' + ic('chev-r', 'chev') + '</button>'
    + '<button class="menu-row" data-action="import"><span class="menu-ic">' + ic('layers') + '</span><span class="menu-label">Импорт из файла</span>' + ic('chev-r', 'chev') + '</button>'
    + '<button class="menu-row" data-action="demo"><span class="menu-ic">' + ic('activity') + '</span><span class="menu-label">Заполнить демо-данными</span>' + ic('chev-r', 'chev') + '</button>'
    + '<button class="menu-row" data-action="reset"><span class="menu-ic">' + ic('logout') + '</span><span class="menu-label" style="color:#FF7A6B">Удалить все данные</span>' + ic('chev-r', 'chev') + '</button>'
    + '</div>'

    + '<div class="streak" style="flex-direction:column;gap:4px"><span>Sponki.inc — BODY · версия 1.0</span><span class="small">Данные хранятся только на этом устройстве</span></div>';
};

/* ---------- Онбординг ---------- */
UI.onboarding = function () {
  const o = App.onb || { step: 1, data: { name: '', sex: null, weightKg: '', goal: 'muscle', experience: 'new', days: 4, equipment: ['Штанга', 'Гантели'] } };
  const d = o.data;
  const steps = 3;
  const bars = Array.from({ length: steps }, (_, i) => '<i class="' + (i < o.step ? 'done' : '') + '"></i>').join('');

  let body = '';
  if (o.step === 1) {
    body = '<div class="onb-sub">Это нужно для расчёта нагрузки. Всё можно изменить в профиле.</div>'
      + '<label class="form-label">Имя</label>'
      + '<input class="field-input" id="onbName" type="text" value="' + (d.name || '').replace(/"/g, '') + '" placeholder="Как к тебе обращаться" autocomplete="given-name">'
      + '<label class="form-label">Пол <span style="text-transform:none;letter-spacing:0">— можно не указывать</span></label>'
      + '<div class="chips-wrap">' + SEX.map(x => '<button class="pick' + (d.sex === x.id ? ' active' : '') + '" data-action="onb-sex" data-sex="' + (x.id || '') + '">' + x.label + '</button>').join('') + '</div>'
      + '<label class="form-label">Вес тела, кг</label>'
      + '<input class="field-input" id="onbWeight" type="text" inputmode="decimal" value="' + (d.weightKg || '') + '" placeholder="82">'
      + '<div class="form-note">Нужен для упражнений со своим весом и объёма. Только килограммы.</div>';
  } else if (o.step === 2) {
    body = '<div class="onb-sub">Цель и опыт помогают подобрать нагрузку и программу.</div>'
      + '<label class="form-label">Цель</label>'
      + '<div class="goal-grid">' + GOALS.map(g => '<button class="goal' + (d.goal === g.id ? ' sel' : '') + '" data-action="onb-goal" data-goal="' + g.id + '">' + ic(g.ic) + g.label + '</button>').join('') + '</div>'
      + '<label class="form-label">Опыт</label>'
      + '<div class="chips-wrap">' + EXPERIENCE.map(x => '<button class="pick' + (d.experience === x.id ? ' active' : '') + '" data-action="onb-exp" data-exp="' + x.id + '">' + x.label + '</button>').join('') + '</div>';
  } else {
    body = '<div class="onb-sub">Формат можно поменять в любой момент — история сохранится.</div>'
      + '<label class="form-label">Сколько дней в неделю</label>'
      + '<div class="format-grid">'
      + [3, 4, 6].map(f => '<button class="format-card' + (d.days === f ? ' active' : '') + '" data-action="onb-days" data-days="' + f + '"><b>' + f + ' ' + plural(f, ['день', 'дня', 'дней']) + '</b><span>' + PROGRAM_TEMPLATES[f].name + '</span></button>').join('')
      + '</div>'
      + '<div class="format-note">' + PROGRAM_TEMPLATES[d.days].note + '</div>'
      + '<label class="form-label">Оборудование</label>'
      + '<div class="chips-wrap">' + EQUIPMENT.map(e => '<button class="pick' + (d.equipment.indexOf(e) >= 0 ? ' active' : '') + '" data-action="onb-equip" data-equip="' + e + '">' + e + '</button>').join('') + '</div>'
      + '<div class="onb-note">Всё офлайн: без аккаунта и синхронизации. Данные можно выгрузить файлом.</div>';
  }

  return '<div class="onb-head"><div><div class="eyebrow">Настройка</div><div class="wo-title">Шаг ' + o.step + ' из ' + steps + '</div></div>'
    + (o.step < steps ? '<button class="link" data-action="onb-skip">Пропустить</button>' : '') + '</div>'
    + '<div class="onb-progress">' + bars + '</div>'
    + '<div class="card"><h3 class="h3" style="font-size:15px">' + (o.step === 1 ? 'Профиль' : o.step === 2 ? 'Цель и опыт' : 'Режим и оборудование') + '</h3>'
    + body + '</div>'
    + '<div class="sheet-actions">'
    + (o.step > 1 ? '<button class="btn-ghost" data-action="onb-back" style="flex:0 0 96px">Назад</button>' : '')
    + '<button class="btn" data-action="onb-next">' + (o.step === steps ? 'Начать' : 'Далее') + ic('chev-r') + '</button></div>'
    + '<div class="form-note" style="text-align:center">Без аккаунта и регистрации. Всё остаётся на телефоне.</div>';
};

/* ---------- Карточка упражнения ---------- */
UI.exerciseSheet = function (ex) {
  if (!ex) return { title: 'Упражнение', body: '<div class="empty">Не найдено</div>', actions: '' };
  const last = lastSetsFor(ex.id);
  const best = bestSetFor(ex.id);
  const tags = (ex.tags || [ex.muscle]).map(t => '<span class="tag">' + esc(t) + '</span>').join('');
  const steps = (ex.steps || []).map((s, i) => '<div class="ex-step"><i>' + (i + 1) + '</i><span>' + esc(s) + '</span></div>').join('');

  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  const videoHtml = (ex.vidId && online)
    ? '<div class="ex-video-frame"><iframe src="' + rutubeEmbed(ex.vidId) + '" title="' + esc(ex.name) + '" allow="autoplay; fullscreen; encrypted-media" allowfullscreen frameborder="0"></iframe></div>'
      + '<a class="ex-video" href="' + rutubeSearch(ex.name) + '" target="_blank" rel="noopener">'
      + '<span class="ex-play">▶</span><span>Другие видео техники на RuTube</span></a>'
    : '<a class="ex-video" href="' + rutubeSearch(ex.name) + '" target="_blank" rel="noopener">'
      + '<span class="ex-play">▶</span><span>' + (ex.vidId ? 'Видео техники на RuTube · нужен интернет' : 'Найти видео техники на RuTube') + '</span></a>';

  return {
    title: 'Техника',
    body: '<div class="eyebrow">' + esc(ex.muscle) + ' · ' + esc(ex.equipment || 'Свой вес') + '</div>'
      + '<div class="ex-hero-title">' + esc(ex.name) + '</div>'
      + '<div class="ex-hero-meta">' + (ex.bodyweight ? 'Свой вес' : 'С отягощением')
      + (best ? ' · лучший ' + fmtNum(best.kg) + ' кг × ' + best.reps : '') + '</div>'
      + videoHtml
      + '<div class="ex-section"><h4>Как выполнять</h4><p class="ex-text">' + esc(ex.desc || '') + '</p>' + steps + '</div>'
      + (ex.mistakes ? '<div class="ex-section"><h4>Частые ошибки</h4><p class="ex-text">' + esc(ex.mistakes) + '</p></div>' : '')
      + '<div class="ex-section"><h4>Оборудование</h4><div class="ex-tags"><span class="tag">' + esc(ex.equipment || 'Свой вес') + '</span>' + tags + '</div></div>'
      + (last ? '<div class="form-note">В прошлый раз: ' + last.kg + ' кг × ' + last.reps + ' · ' + fmtDay(last.date) + '</div>' : '')
      + '<div class="sheet-note">Описание техники работает офлайн. Видео — с RuTube, для просмотра нужен интернет.</div>',
    actions: ex.custom
      ? '<button class="btn-ghost" data-action="edit-custom" data-ex="' + ex.id + '">Изменить</button>'
        + '<button class="btn-ghost" data-action="copy-custom" data-ex="' + ex.id + '">Копировать</button>'
        + '<button class="btn" data-action="delete-custom" data-ex="' + ex.id + '" style="background:#FF7A6B;color:#15171C">Удалить</button>'
      : '<button class="btn-ghost" data-action="copy-custom" data-ex="' + ex.id + '">Копировать</button>'
        + '<button class="btn" data-action="modal-close">Понятно</button>'
  };
};

/* ---------- Завершение тренировки ---------- */
UI.finishSheet = function (sum) {
  const prs = (sum.prs || []).length
    ? '<div class="sheet-note"><b>Новые рекорды:</b> ' + sum.prs.map(p => p.ex.name + ' — ' + fmtNum(p.kg) + ' кг × ' + p.reps).join('; ') + '</div>'
    : '';
  return {
    title: 'Завершить тренировку',
    body: '<div class="onb-sub">Проверь итог. После завершения тренировка попадёт в историю и прогресс.</div>'
      + '<div class="stats-line"><div><b>' + sum.sets + '/' + sum.totalSets + '</b><span>подходов</span></div>'
      + '<div><b>' + fmtNum(sum.volume) + '</b><span>объём, кг</span></div>'
      + '<div><b>' + fmtDuration(sum.durationSec) + '</b><span>время</span></div></div>'
      + '<div class="card" style="margin-top:12px"><div class="eyebrow">' + esc(sum.dayTitle) + '</div>'
      + '<div class="h3" style="font-size:14px;margin-top:5px">' + sum.sets + ' ' + plural(sum.sets, ['подход', 'подхода', 'подходов']) + ' отмечено</div>'
      + (sum.sets < sum.totalSets ? '<div class="form-note">Неотмеченные подходы не попадут в историю.</div>' : '<div class="form-note">Все подходы отмечены — отличная работа.</div>')
      + prs + '</div>',
    actions: '<button class="btn-ghost" data-action="modal-close">Вернуться</button>'
      + '<button class="btn" data-action="finish-confirm">Завершить</button>'
  };
};

/* ---------- История ---------- */
UI.historySheet = function () {
  const sessions = Store.get().sessions;
  if (!sessions.length) {
    return {
      title: 'История тренировок',
      body: UI.empty('Пока пусто', 'Завершённые тренировки появятся здесь и в прогрессе.'),
      actions: '<button class="btn" data-action="modal-close">Закрыть</button>'
    };
  }
  const rows = sessions.map(s => {
    const d = parseISO(s.date);
    return '<button class="hist-row" data-action="open-session" data-id="' + s.id + '">'
      + '<span class="hist-date"><b>' + d.getDate() + '</b>' + MONTHS_SHORT[d.getMonth()] + '</span>'
      + '<span class="hist-info"><b>' + esc(s.dayTitle) + '</b><span>' + doneSetsCount(s) + ' подх. · ' + (s.durationSec ? fmtDuration(s.durationSec) : '—') + '</span></span>'
      + '<span class="hist-meta"><b>' + fmtNum(sessionVolume(s)) + '</b>кг</span>'
      + ic('chev-r', 'chev') + '</button>';
  }).join('');
  return {
    title: 'История тренировок',
    body: '<div class="sheet-note" style="margin-top:0">Всего ' + sessions.length + ' ' + plural(sessions.length, ['тренировка', 'тренировки', 'тренировок']) + '. Нажми на запись, чтобы посмотреть подходы.</div>'
      + '<button class="btn-outline" style="width:100%;margin:10px 0 2px" data-action="calendar">' + ic('calendar') + 'Открыть календарь</button>'
      + '<div class="card list" style="margin-top:10px">' + rows + '</div>',
    actions: '<button class="btn" data-action="modal-close">Закрыть</button>'
  };
};

UI.sessionSheet = function (s) {
  const d = parseISO(s.date);
  const exercises = (s.exercises || []).map(e => {
    const ex = exById(e.id);
    const sets = (e.sets || []).filter(x => x.done).map((x, i) =>
      '<div class="set-log"><span>Подход ' + (i + 1) + '</span><b>' + (num(x.kg) ? fmtNum(x.kg) + ' кг' : 'свой вес') + ' × ' + (x.reps || '—') + '</b></div>'
    ).join('');
    if (!sets) return '';
    return '<div class="ex-section" style="margin-top:13px"><h4>' + esc(ex ? ex.name : e.id) + '</h4>' + sets + '</div>';
  }).join('');
  const prs = (s.prs || []).map(p => {
    const ex = exById(p.exId);
    return '<span class="tag tag-accent">' + esc(ex ? ex.name : p.exId) + ' · ' + fmtNum(p.kg) + ' кг</span>';
  }).join(' ');

  return {
    title: 'Тренировка',
    body: '<div class="eyebrow">' + WEEKDAYS_LONG[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS_GEN[d.getMonth()] + '</div>'
      + '<div class="ex-hero-title" style="font-size:19px">' + esc(s.dayTitle) + '</div>'
      + '<div class="stats-line"><div><b>' + doneSetsCount(s) + '</b><span>подходов</span></div>'
      + '<div><b>' + fmtNum(sessionVolume(s)) + '</b><span>объём, кг</span></div>'
      + '<div><b>' + (s.durationSec ? fmtDuration(s.durationSec) : '—') + '</b><span>время</span></div></div>'
      + (prs ? '<div class="ex-tags" style="margin-top:11px">' + prs + '</div>' : '')
      + exercises,
    actions: '<button class="btn-ghost" data-action="edit-session" data-id="' + s.id + '">Изменить</button>'
      + '<button class="btn-ghost" data-action="copy-session" data-id="' + s.id + '">Копировать</button>'
      + '<button class="btn-ghost danger-note" data-action="delete-session" data-id="' + s.id + '">Удалить</button>'
      + '<button class="btn" data-action="modal-close">Закрыть</button>'
  };
};

UI.sessionEditSheet = function (d) {
  const blocks = d.exercises.map((b, bi) => {
    const ex = exById(b.id);
    const rows = b.sets.map((x, i) => '<div class="pc-ex-row">'
      + '<div class="pc-ex-name">' + (i + 1) + '</div>'
      + '<label class="pc-field"><span>Кг</span><input type="text" inputmode="decimal" value="' + esc(String(x.kg === 0 ? '' : (x.kg || ''))) + '" data-ses-input data-ex="' + bi + '" data-i="' + i + '" data-field="kg"></label>'
      + '<label class="pc-field"><span>Повт</span><button class="pc-sel" type="button" data-action="wheel-ses" data-ex="' + bi + '" data-i="' + i + '">' + esc(String(x.reps || '8')) + '</button></label>'
      + '<button class="mini-ghost" data-action="ses-set-del" data-ex="' + bi + '" data-i="' + i + '" aria-label="Удалить подход">' + ic('x') + '</button>'
      + '</div>').join('');
    return '<div class="ex-section" style="margin-top:13px"><h4>' + esc(ex ? ex.name : b.id) + '</h4>'
      + '<div class="pc-ex-list">' + rows + '</div>'
      + '<button class="mini-btn" style="margin-top:8px" data-action="ses-set-add" data-ex="' + bi + '">+ Подход</button></div>';
  }).join('');
  return {
    title: 'Изменить тренировку',
    body: '<div class="onb-sub">Поправь дату, вес и повторы. Лишние подходы можно удалить.</div>'
      + '<label class="form-label">Дата</label>'
      + '<input class="field-input" id="seDate" type="date" value="' + esc(d.date) + '">'
      + blocks
      + '<div class="sheet-note">Рекорды пересчитаются автоматически после сохранения.</div>',
    actions: '<button class="btn-ghost" data-action="modal-close">Отмена</button>'
      + '<button class="btn" data-action="save-session-edit">Сохранить</button>'
  };
};

/* ---------- Замеры ---------- */
UI.measurementsSheet = function () {
  const s = Store.get();
  const list = s.measurements.slice().sort((a, b) => b.date.localeCompare(a.date));
  const rows = list.map(m => {
    const d = parseISO(m.date);
    return '<div class="hist-row" style="cursor:default">'
      + '<span class="hist-date"><b>' + d.getDate() + '</b>' + MONTHS_SHORT[d.getMonth()] + '</span>'
      + '<span class="hist-info"><b>' + (m.weight ? m.weight.replace('.', ',') + ' кг' : 'Без веса') + '</b>'
      + '<span>' + [m.chest && 'грудь ' + m.chest, m.waist && 'талия ' + m.waist, m.hips && 'бёдра ' + m.hips, m.arm && 'рука ' + m.arm].filter(Boolean).join(' · ') + '</span></span>'
      + '</div>';
  }).join('');
  return {
    title: 'Вес и замеры',
    body: '<div class="onb-sub">Замеры необязательны. Вес отсюда подставляется в упражнения со своим весом.</div>'
      + (list.length ? '<div class="card list" style="margin-top:10px">' + rows + '</div>' : '<div class="empty" style="padding:16px 0">Замеров пока нет.</div>')
      + '<button class="btn-outline" data-action="add-measure">' + ic('plus') + 'Добавить замер</button>'
      + '<div class="sheet-note">Только килограммы и сантиметры. Данные никуда не отправляются.</div>',
    actions: '<button class="btn" data-action="modal-close">Закрыть</button>'
  };
};

UI.measureFormSheet = function () {
  const p = (Store.get().profile || {});
  return {
    title: 'Новый замер',
    body: '<label class="form-label">Вес, кг</label>'
      + '<input class="field-input" id="mWeight" type="text" inputmode="decimal" value="' + esc(p.weightKg || '') + '" placeholder="82">'
      + '<div class="form-row" style="margin-top:8px">'
      + '<div><label class="form-label">Грудь, см</label><input class="field-input" id="mChest" type="text" inputmode="decimal" placeholder="—"></div>'
      + '<div><label class="form-label">Талия, см</label><input class="field-input" id="mWaist" type="text" inputmode="decimal" placeholder="—"></div>'
      + '<div><label class="form-label">Бёдра, см</label><input class="field-input" id="mHips" type="text" inputmode="decimal" placeholder="—"></div>'
      + '<div><label class="form-label">Рука, см</label><input class="field-input" id="mArm" type="text" inputmode="decimal" placeholder="—"></div>'
      + '</div>'
      + '<div class="form-note">Можно заполнить только вес или только обхваты. Пустые поля не сохраняются.</div>',
    actions: '<button class="btn-ghost" data-action="open-measurements">Назад</button>'
      + '<button class="btn" data-action="save-measure">Сохранить</button>'
  };
};

/* ---------- Своё упражнение ---------- */
UI.customFormSheet = function () {
  const d = App.customDraft || { editId: null, name: '', muscle: 'Грудь', equipment: '', desc: '', tip: '' };
  const isEdit = !!d.editId;
  return {
    title: isEdit ? 'Изменить упражнение' : 'Своё упражнение',
    body: '<label class="form-label">Название</label>'
      + '<input class="field-input" id="cName" type="text" value="' + esc(d.name || '') + '" placeholder="Например, тяга в наклоне">'
      + '<div class="form-row" style="margin-top:8px"><div><label class="form-label">Мышца</label><select class="field-input" id="cMuscle">' + MUSCLES.filter(m => m !== 'Все').map(m => '<option' + (m === d.muscle ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></div>'
      + '<div><label class="form-label">Оборудование</label><input class="field-input" id="cEquip" type="text" value="' + esc(d.equipment || '') + '" placeholder="Гантели" list="equipList"></div></div>'
      + '<datalist id="equipList">' + EQUIPMENT.map(e => '<option value="' + e + '">').join('') + '</datalist>'
      + '<label class="form-label">Описание техники</label>'
      + '<textarea class="field-input" id="cDesc" placeholder="Как выполнять упражнение, на что смотреть">' + esc(d.desc || '') + '</textarea>'
      + '<label class="form-label">Короткая подсказка</label>'
      + '<input class="field-input" id="cTip" type="text" value="' + esc(d.tip || '') + '" placeholder="Одна главная мысль">'
      + '<div class="sheet-note">' + (isEdit ? 'Изменения применятся везде: в библиотеке и тренировках.' : 'Упражнение появится в библиотеке и его можно будет добавить в тренировку.') + '</div>',
    actions: '<button class="btn-ghost" data-action="modal-close">Отмена</button>'
      + '<button class="btn" data-action="save-custom">Сохранить</button>'
  };
};

/* ---------- Профиль ---------- */
UI.profileFormSheet = function () {
  const p = (Store.get().profile || {});
  return {
    title: 'Профиль',
    body: '<label class="form-label">Имя</label>'
      + '<input class="field-input" id="pName" type="text" value="' + esc(p.name || '') + '" placeholder="Как к тебе обращаться">'
      + '<label class="form-label">Вес тела, кг</label>'
      + '<input class="field-input" id="pWeight" type="text" inputmode="decimal" value="' + esc(p.weightKg || '') + '" placeholder="82">'
      + '<label class="form-label">Пол</label>'
      + '<div class="chips-wrap">' + SEX.map(x => '<button class="pick' + (p.sex === x.id ? ' active' : '') + '" data-action="form-sex" data-sex="' + (x.id || '') + '">' + x.label + '</button>').join('') + '</div>'
      + '<label class="form-label">Цель</label>'
      + '<div class="goal-grid">' + GOALS.map(g => '<button class="goal' + (p.goal === g.id ? ' sel' : '') + '" data-action="form-goal" data-goal="' + g.id + '">' + ic(g.ic) + g.label + '</button>').join('') + '</div>'
      + '<div class="sheet-note">Вес нужен для упражнений со своим весом и расчёта объёма.</div>',
    actions: '<button class="btn-ghost" data-action="modal-close">Отмена</button>'
      + '<button class="btn" data-action="save-profile">Сохранить</button>'
  };
};

/* ---------- Своя программа ---------- */
UI.programEditorSheet = function () {
  const d = App.programDraft || { name: '', days: [] };
  const rows = d.days.map((day, i) => '<div class="pday">'
    + '<div class="pday-date">' + WEEKDAYS_SHORT[day.dow % 7] + '</div>'
    + '<div class="pday-info"><b>' + esc(day.title || 'День ' + (i + 1)) + '</b><span>' + day.ex.length + ' ' + plural(day.ex.length, ['упражнение', 'упражнения', 'упражнений']) + '</span></div>'
    + '<button class="mini-btn" data-action="pc-day-edit" data-idx="' + i + '">Изменить</button>'
    + '<button class="mini-ghost" data-action="pc-day-del" data-idx="' + i + '" aria-label="Удалить день">' + ic('x') + '</button>'
    + '</div>').join('');
  return {
    title: 'Своя программа',
    body: '<div class="onb-sub">Собери программу сам: дни недели и упражнения с подходами.</div>'
      + '<label class="form-label">Название программы</label>'
      + '<input class="field-input" id="pcName" type="text" value="' + esc(d.name || '') + '" placeholder="Моя программа">'
      + '<label class="form-label">Шаг прогрессии, кг</label>'
      + '<input class="field-input" id="pcStep" type="text" inputmode="decimal" value="' + esc(fmtKg(num(d.progressStep) > 0 ? num(d.progressStep) : 2.5)) + '" placeholder="2,5">'
      + '<div class="form-note" style="margin-top:4px">На сколько кг повышать вес каждый следующий раз этого дня.</div>'
      + '<label class="form-label">Дни тренировок</label>'
      + '<div class="card list">' + (rows || '<div class="empty" style="padding:18px 8px">Пока нет дней</div>') + '</div>'
      + '<button class="btn-outline" style="width:100%;margin-top:10px" data-action="pc-day-add">' + ic('plus') + 'Добавить день</button>'
      + '<div class="form-note">Черновик сохраняется автоматически после каждого дня — можно закрыть и вернуться позже.</div>'
      + '<button class="btn-ghost" style="width:100%;margin-top:6px" data-action="pc-draft-clear">Начать с нуля</button>',
    actions: '<button class="btn-ghost" data-action="modal-close">Отмена</button>'
      + '<button class="btn" data-action="pc-save">Сохранить</button>'
  };
};

UI.pcDaySheet = function (idx) {
  const d = App.programDraft;
  const day = d.days[idx];
  const dowNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const chips = dowNames.map((n, k) => '<button class="pick' + (day.dow === k + 1 ? ' active' : '') + '" data-action="pc-day-dow" data-idx="' + idx + '" data-dow="' + (k + 1) + '">' + n + '</button>').join('');
  const exRows = day.ex.map((e, i) => {
    const ex = exById(e.id);
    return '<div class="pc-ex-row" data-drag-row data-drag-kind="pc" data-drag-scope="' + idx + '" data-i="' + i + '">'
      + '<span class="drag-grip">≡</span>'
      + '<div class="pc-ex-name">' + esc(ex ? ex.name : e.id) + '</div>'
      + '<label class="pc-field"><span>Подх.</span><button class="pc-sel" type="button" data-action="wheel-pc" data-day="' + idx + '" data-i="' + i + '" data-field="sets">' + esc(String(e.sets)) + '</button></label>'
      + '<label class="pc-field"><span>Повт</span><button class="pc-sel" type="button" data-action="wheel-pc" data-day="' + idx + '" data-i="' + i + '" data-field="reps">' + esc(String(e.reps)) + '</button></label>'
      + '<button class="mini-ghost" data-action="pc-ex-del" data-idx="' + idx + '" data-i="' + i + '" aria-label="Удалить">' + ic('x') + '</button>'
      + '</div>';
  }).join('');
  return {
    title: 'День программы',
    body: '<div class="onb-sub">Название дня, день недели и упражнения.</div>'
      + '<label class="form-label">Название дня</label>'
      + '<input class="field-input" id="pcDayTitle" type="text" data-idx="' + idx + '" value="' + esc(day.title || '') + '" placeholder="Например: Верх 1">'
      + '<label class="form-label">День недели</label>'
      + '<div class="chips-wrap">' + chips + '</div>'
      + '<label class="form-label">Фокус (необязательно)</label>'
      + '<input class="field-input" id="pcDayFocus" type="text" data-idx="' + idx + '" value="' + esc(day.focus || '') + '" placeholder="Например: Грудь, плечи">'
      + '<label class="form-label">Упражнения <span style="text-transform:none;letter-spacing:0">— зажми и перетащи, чтобы поменять местами</span></label>'
      + (exRows ? '<div class="pc-ex-list">' + exRows + '</div>' : '<div class="empty" style="padding:18px 8px">Пока нет упражнений</div>')
      + '<button class="btn-outline" style="width:100%;margin-top:10px" data-action="pc-ex-add" data-idx="' + idx + '">' + ic('plus') + 'Добавить упражнение</button>',
    actions: '<button class="btn" data-action="pc-day-done">Готово</button>'
  };
};

UI.pcExercisePicker = function (idx) {
  const day = App.programDraft.days[idx];
  const used = day.ex.map(e => e.id);
  const picked = App.pcPicked || [];
  const rows = allExercises().map(ex => {
    const dis = used.indexOf(ex.id) >= 0;
    const sel = picked.indexOf(ex.id) >= 0;
    const hay = (ex.name + ' ' + ex.muscle + ' ' + (ex.equipment || '')).toLowerCase();
    return '<button class="ex pick-ex' + (sel ? ' sel' : '') + '" data-action="pc-ex-pick" data-idx="' + idx + '" data-ex="' + ex.id + '" data-pick-row data-hay="' + esc(hay) + '"' + (dis ? ' disabled' : '') + '>'
      + '<span class="pick-check">' + (sel ? ic('check') : '') + '</span>'
      + '<span class="ex-icon">' + ic(ex.bodyweight ? 'activity' : 'dumbbell') + '</span>'
      + '<span style="flex:1;min-width:0"><span class="ex-name">' + esc(ex.name) + (dis ? ' <span class="tag">добавлено</span>' : '') + '</span>'
      + '<span class="ex-meta">' + esc(ex.muscle) + ' · ' + esc(ex.equipment || 'Свой вес') + '</span></span>'
      + '</button>';
  }).join('');
  return {
    title: 'Добавить упражнения',
    body: '<div class="onb-sub">Отметь нужные галочками и нажми «Добавить».</div>'
      + '<label class="search">' + ic('search') + '<input id="pickSearch" type="search" placeholder="Поиск упражнения" style="flex:1;min-width:0;border:0;background:none;outline:none;font-size:10.5px;color:inherit"></label>'
      + '<div class="card list" style="margin-top:10px">' + rows + '</div>',
    actions: '<button class="btn-ghost" data-action="pc-day-edit" data-idx="' + idx + '">Назад</button>'
      + '<button class="btn" data-action="pc-ex-add-selected" data-idx="' + idx + '" id="pcAddBtn">Добавить' + (picked.length ? ' (' + picked.length + ')' : '') + '</button>'
  };
};

/* ---------- Передача файла ---------- */
UI.exportSheet = function () {
  const p = App.exportPayload || { name: 'файл' };
  return {
    title: 'Передать файл',
    body: '<div class="onb-sub">' + esc(p.name) + '</div>'
      + '<div class="sheet-note">«Отправить» — меню телефона: мессенджер, почта, «Файлы». «Скачать» — сохранит в загрузки. Если оба не выходят — «Скопировать текст» и вставь в файл или заметку.</div>',
    actions: '<button class="btn-ghost" data-action="export-copy">Скопировать текст</button>'
      + '<button class="btn-ghost" data-action="export-download">Скачать</button>'
      + '<button class="btn" data-action="export-share">Отправить</button>'
  };
};

/* ---------- Цель ---------- */
UI.goalFormSheet = function () {
  const d = App.goalDraft || { id: null, type: 'ex', exId: '', targetKg: '', date: '' };
  const isWeight = d.type === 'weight';
  const opts = allExercises().map(ex => '<option value="' + ex.id + '"' + (ex.id === d.exId ? ' selected' : '') + '>' + esc(ex.name) + '</option>').join('');
  const best = (!isWeight && d.exId) ? goalBestKg({ exId: d.exId }) : 0;
  const bw = bodyWeightGoalState({ type: 'weight', targetKg: d.targetKg || 0 });

  return {
    title: d.id ? 'Изменить цель' : 'Новая цель',
    body: '<div class="onb-sub">Выбери, к чему стремишься.</div>'
      + '<div class="chips-wrap">'
      + '<button class="pick' + (!isWeight ? ' active' : '') + '" data-action="goal-type" data-type="ex">Вес в упражнении</button>'
      + '<button class="pick' + (isWeight ? ' active' : '') + '" data-action="goal-type" data-type="weight">Вес тела</button>'
      + '</div>'
      + (isWeight
        ? '<label class="form-label">Цель по весу тела, кг</label>'
          + '<input class="field-input" id="goalKg" type="text" inputmode="decimal" value="' + esc(String(d.targetKg || '')) + '" placeholder="Например, 78">'
          + '<div class="form-note" style="margin-top:4px">Сейчас ' + fmtKg(bw.current) + ' кг. Цель определяется автоматически: набор или похудение.</div>'
        : '<label class="form-label">Упражнение</label>'
          + '<select class="field-input" id="goalEx">' + opts + '</select>'
          + '<label class="form-label">Цель, кг</label>'
          + '<input class="field-input" id="goalKg" type="text" inputmode="decimal" value="' + esc(String(d.targetKg || '')) + '" placeholder="Например, 100">'
          + '<div class="form-note" style="margin-top:4px">' + (best ? 'Сейчас лучший подход: ' + fmtKg(best) + ' кг.' : 'Пока нет данных по этому упражнению.') + '</div>')
      + '<label class="form-label">Желаемая дата (необязательно)</label>'
      + '<input class="field-input" id="goalDate" type="date" value="' + esc(d.date || '') + '">',
    actions: (d.id ? '<button class="btn-ghost" data-action="del-goal" data-id="' + d.id + '">Удалить</button>' : '')
      + '<button class="btn" data-action="save-goal">Сохранить</button>'
  };
};

/* ---------- Тема ---------- */
UI.themeSheet = function () {
  const cur = Store.get().settings.theme;
  const cards = THEME_ORDER.map(k => {
    const p = THEME_PREVIEW[k] || ['#222', '#888'];
    return '<button class="theme-card' + (k === cur ? ' active' : '') + '" data-action="set-theme" data-theme="' + k + '">'
      + '<span class="theme-sw"><i style="background:' + p[0] + '"></i><i style="background:' + p[1] + '"></i></span>'
      + '<b>' + THEME_NAMES[k] + '</b>'
      + '<span>' + (THEME_POPULAR[k] ? THEME_POPULAR[k] : (k === cur ? 'выбрана' : '')) + '</span>'
      + '</button>';
  }).join('');
  return {
    title: 'Цветовая тема',
    body: '<div class="onb-sub">Тема меняет цвета приложения. Всё остальное работает как обычно.</div>'
      + '<div class="theme-grid">' + cards + '</div>',
    actions: '<button class="btn" data-action="modal-close">Готово</button>'
  };
};

/* ---------- Отдых ---------- */
UI.restSheet = function () {
  const s = Store.get();
  const cur = s.settings.restSec;
  const soundOn = s.settings.restSound !== false;
  const soundStyle = s.settings.restSoundStyle || 'triple';
  const notifyOn = s.settings.restNotify !== false;
  const webNotifyOn = s.settings.webNotify === true;
  const native = isNativeApp();
  const opts = [60, 90, 120, 150, 180, 240];
  return {
    title: 'Отдых между подходами',
    body: '<div class="onb-sub">Таймер запускается после отметки подхода.</div>'
      + '<div class="chips-wrap" style="margin-top:12px">' + opts.map(v => '<button class="pick' + (v === cur ? ' active' : '') + '" data-action="set-rest" data-sec="' + v + '">' + fmtTime(v) + '</button>').join('') + '</div>'
      + '<button class="menu-row" style="width:100%;margin-top:14px" data-action="toggle-rest-sound"><span class="menu-ic">' + ic('bell') + '</span><span class="menu-label">Звук и вибрация в конце</span><span class="menu-val">' + (soundOn ? 'вкл' : 'выкл') + '</span>' + ic('chev-r', 'chev') + '</button>'
      + (soundOn
        ? '<div class="rest-sound-block"><div class="menu-label" style="margin:6px 0 0">Звук сигнала</div>'
          + '<div class="chips-wrap">' + REST_SOUNDS.map(x => '<button class="pick' + (x.id === soundStyle ? ' active' : '') + '" data-action="set-rest-sound" data-sound="' + x.id + '">' + x.name + '</button>').join('') + '</div></div>'
        : '')
      + (native
        ? '<button class="menu-row" style="width:100%;margin-top:14px" data-action="toggle-rest-notify"><span class="menu-ic">' + ic('timer') + '</span><span class="menu-label">Уведомление при заблокированном экране</span><span class="menu-val">' + (notifyOn ? 'вкл' : 'выкл') + '</span>' + ic('chev-r', 'chev') + '</button>'
        : (canWebNotify()
          ? '<button class="menu-row" style="width:100%;margin-top:14px" data-action="toggle-web-notify"><span class="menu-ic">' + ic('bell') + '</span><span class="menu-label">Уведомления в браузере</span><span class="menu-val">' + (webNotifyOn ? 'вкл' : 'выкл') + '</span>' + ic('chev-r', 'chev') + '</button>'
          : ''))
      + '<button class="btn-outline" style="width:100%;margin-top:12px" data-action="test-alarm">' + ic('play') + 'Проверить сигнал</button>'
      + '<div class="sheet-note">В конце отдыха телефон пикнет и завибрирует (вибрация — в Chrome на Android).' + (native ? ' Уведомление при заблокированном экране сообщит о конце отдыха, даже если экран погас.' : ' Включи уведомления, чтобы получить сигнал, если вкладка скрыта или экран заблокирован.') + '</div>',
    actions: '<button class="btn" data-action="modal-close">Готово</button>'
  };
};

/* ---------- Напоминания ---------- */
UI.reminderSheet = function () {
  const r = Store.get().settings.reminder || { enabled: false, time: '19:00', days: [1, 3, 5] };
  const days = [[1, 'Пн'], [2, 'Вт'], [3, 'Ср'], [4, 'Чт'], [5, 'Пт'], [6, 'Сб'], [0, 'Вс']];
  const native = isNativeApp();
  return {
    title: 'Напоминания',
    body: '<div class="onb-sub">Телефон сам напомнит о тренировке в выбранные дни. Работает без интернета.</div>'
      + '<label class="form-label">Дни тренировок</label>'
      + '<div class="chips-wrap">' + days.map(d => '<button class="pick' + (r.days.indexOf(d[0]) >= 0 ? ' active' : '') + '" data-action="reminder-day" data-dow="' + d[0] + '">' + d[1] + '</button>').join('') + '</div>'
      + '<label class="form-label">Время</label>'
      + '<input class="field-input" id="reminderTime" type="time" value="' + esc(r.time) + '">'
      + '<div class="sheet-note">' + (native
        ? 'При первом включении iOS спросит разрешение на уведомления — нажми «Разрешить».'
        : 'Уведомления работают в приложении на iPhone. В браузере доступен только просмотр настроек.') + '</div>',
    actions: '<button class="btn-ghost" data-action="reminder-off"' + (r.enabled ? '' : ' style="opacity:.5"') + '>Выключить</button>'
      + '<button class="btn" data-action="reminder-save">Сохранить</button>'
  };
};

/* ---------- Установка ---------- */
UI.installSheet = function (opts) {
  const steps = opts.ios
    ? [['1', 'Нажми «Поделиться» внизу Safari.'], ['2', 'Выбери «На экран Домой».'], ['3', 'Нажми «Добавить» — откроется как приложение.']]
    : [['1', 'Открой меню браузера (три точки).'], ['2', 'Выбери «Установить приложение» или «На главный экран».'], ['3', 'Подтверди установку.']];
  return {
    title: 'Установить на телефон',
    body: '<div class="onb-sub">Приложение работает офлайн и без аккаунта. Установка добавляет иконку на главный экран.</div>'
      + steps.map(x => '<div class="install-step"><i>' + x[0] + '</i><span>' + x[1] + '</span></div>').join('')
      + '<div class="sheet-note">На iPhone установка доступна только из Safari. Если открыто в другом браузере — скопируй ссылку в Safari.</div>',
    actions: (opts.canPrompt ? '<button class="btn" data-action="install-prompt">Установить</button>' : '')
      + '<button class="btn' + (opts.canPrompt ? '-ghost' : '') + '" data-action="modal-close">' + (opts.canPrompt ? 'Позже' : 'Понятно') + '</button>'
  };
};

/* ---------- Подтверждение ---------- */
UI.confirmSheet = function (opts) {
  return {
    title: opts.title || 'Подтвердить',
    body: '<div class="onb-sub">' + esc(opts.text || '') + '</div>'
      + (opts.note ? '<div class="sheet-note' + (opts.danger ? ' danger-note' : '') + '">' + esc(opts.note) + '</div>' : ''),
    actions: '<button class="btn-ghost" data-action="modal-close">Отмена</button>'
      + '<button class="btn" data-action="confirm-do"' + (opts.danger ? ' style="background:#FF7A6B;color:#15171C"' : '') + '>' + esc(opts.label || 'Подтвердить') + '</button>'
  };
};

/* ---------- Добавить упражнение в тренировку ---------- */
UI.addExerciseSheet = function () {
  const active = Store.get().active;
  const used = active ? active.exercises.map(e => e.id) : [];
  const rows = allExercises().map(ex => {
    const dis = used.indexOf(ex.id) >= 0;
    const hay = (ex.name + ' ' + ex.muscle + ' ' + (ex.equipment || '')).toLowerCase();
    return '<button class="ex" data-action="add-to-workout" data-ex="' + ex.id + '" data-pick-row data-hay="' + esc(hay) + '"' + (dis ? ' disabled style="opacity:.45"' : '') + '>'
      + '<span class="ex-icon">' + ic(ex.bodyweight ? 'activity' : 'dumbbell') + '</span>'
      + '<span style="flex:1;min-width:0"><span class="ex-name">' + esc(ex.name) + '</span>'
      + '<span class="ex-meta">' + esc(ex.muscle) + ' · ' + esc(ex.equipment || 'Свой вес') + '</span></span>'
      + (dis ? '<span class="badge-off">уже есть</span>' : ic('plus', 'chev')) + '</button>';
  }).join('');
  return {
    title: 'Добавить упражнение',
    body: '<label class="search">' + ic('search') + '<input id="pickSearch" type="search" placeholder="Поиск упражнения" style="flex:1;min-width:0;border:0;background:none;outline:none;font-size:10.5px;color:inherit"></label>'
      + '<div class="card list" style="margin-top:10px">' + rows + '</div>',
    actions: '<button class="btn" data-action="modal-close">Закрыть</button>'
  };
};

UI.replaceExerciseSheet = function (idx) {
  const active = Store.get().active;
  const cur = active && active.exercises[idx];
  const rows = allExercises().map(ex => {
    const dis = cur && ex.id === cur.id;
    const hay = (ex.name + ' ' + ex.muscle + ' ' + (ex.equipment || '')).toLowerCase();
    return '<button class="ex" data-action="replace-ex-pick" data-idx="' + idx + '" data-ex="' + ex.id + '" data-pick-row data-hay="' + esc(hay) + '"' + (dis ? ' disabled style="opacity:.45"' : '') + '>'
      + '<span class="ex-icon">' + ic(ex.bodyweight ? 'activity' : 'dumbbell') + '</span>'
      + '<span style="flex:1;min-width:0"><span class="ex-name">' + esc(ex.name) + '</span>'
      + '<span class="ex-meta">' + esc(ex.muscle) + ' · ' + esc(ex.equipment || 'Свой вес') + '</span></span>'
      + (dis ? '<span class="badge-off">сейчас</span>' : ic('chev-r', 'chev')) + '</button>';
  }).join('');
  return {
    title: 'Заменить упражнение',
    body: '<div class="onb-sub">Выбери новое упражнение вместо текущего. Подходы останутся.</div>'
      + '<label class="search">' + ic('search') + '<input id="pickSearch" type="search" placeholder="Поиск упражнения" style="flex:1;min-width:0;border:0;background:none;outline:none;font-size:10.5px;color:inherit"></label>'
      + '<div class="card list" style="margin-top:10px">' + rows + '</div>',
    actions: '<button class="btn" data-action="modal-close">Закрыть</button>'
  };
};

/* ---------- Календарь ---------- */
UI.calendarSheet = function () {
  const cur = App.calMonth ? new Date(App.calMonth) : new Date();
  const y = cur.getFullYear();
  const m = cur.getMonth();
  const startShift = (new Date(y, m, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const todayIso = isoDate(new Date());

  let cells = '';
  for (let i = 0; i < startShift; i++) cells += '<div class="cal-cell empty"></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = y + '-' + pad2(m + 1) + '-' + pad2(d);
    const has = sessionsOn(iso).length > 0;
    cells += '<button class="cal-cell' + (has ? ' done' : '') + (iso === todayIso ? ' today' : '') + '" data-action="cal-day" data-date="' + iso + '">' + d + (has ? '<i></i>' : '') + '</button>';
  }

  return {
    title: 'Календарь',
    body: '<div class="cal-head"><button class="mini-ghost" data-action="cal-prev">‹</button><b>' + MONTHS_GEN[m] + ' ' + y + '</b><button class="mini-ghost" data-action="cal-next">›</button></div>'
      + '<div class="cal-week">' + ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(w => '<span>' + w + '</span>').join('') + '</div>'
      + '<div class="cal-grid">' + cells + '</div>'
      + '<div class="sheet-note">Цветной день — с тренировкой. Нажми на день, чтобы посмотреть запись.</div>',
    actions: '<button class="btn" data-action="modal-close">Закрыть</button>'
  };
};
