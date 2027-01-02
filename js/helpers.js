/* Утилиты: даты, форматирование, статистика */
const DAY_MS = 86400000;
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WEEKDAYS_LONG = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

const REST_SOUNDS = [
  { id: 'triple', name: 'Три сигнала' },
  { id: 'gong', name: 'Гонг' },
  { id: 'bell', name: 'Колокол' },
  { id: 'beeps', name: 'Писк' }
];

function pad2(n) { return n < 10 ? '0' + n : String(n); }

function isoDate(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function parseISO(iso) {
  if (!iso) return new Date();
  const p = String(iso).slice(0, 10).split('-');
  return new Date(+p[0], +p[1] - 1, +p[2]);
}

function startOfWeek(d) {
  d = d || new Date();
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const shift = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - shift);
  return x;
}

function addDays(d, n) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function fmtDay(iso) {
  const d = parseISO(iso);
  return d.getDate() + ' ' + MONTHS_GEN[d.getMonth()];
}

function fmtDayShort(iso) {
  const d = parseISO(iso);
  return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()];
}

function fmtDateLong(d) {
  d = d || new Date();
  return WEEKDAYS_LONG[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS_GEN[d.getMonth()];
}

function fmtNum(n) {
  n = Math.round(Number(n) || 0);
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function fmtKg(v) {
  const n = Number(v) || 0;
  return String(Math.round(n * 10) / 10).replace('.', ',');
}

function num(v) {
  if (v === null || v === undefined || v === '') return 0;
  return Number(String(v).replace(',', '.')) || 0;
}

function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? h + ':' + pad2(m) + ':' + pad2(s) : pad2(m) + ':' + pad2(s);
}

function fmtDuration(sec) {
  if (sec < 60) return Math.max(1, Math.round(sec)) + ' с';
  const m = Math.round(sec / 60);
  if (m < 60) return m + ' мин';
  const h = Math.floor(m / 60);
  return h + ' ч ' + (m % 60 ? (m % 60) + ' мин' : '');
}

function isNativeApp() {
  return typeof window !== 'undefined' && !!window.Capacitor && !!window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
}

function canWebNotify() {
  return typeof Notification !== 'undefined' && 'serviceWorker' in navigator;
}

function plural(n, forms) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

function ic(name, cls) {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '"><use href="#i-' + name + '"/></svg>';
}

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function rutubeEmbed(vidId) {
  return 'https://rutube.ru/play/embed/' + vidId;
}

function rutubeSearch(name) {
  return 'https://rutube.ru/search/?query=' + encodeURIComponent('техника ' + name);
}

/* Неделя месяца 1–5: недели считаются строками календаря с понедельника. */
function monthWeek(date) {
  const d = date || new Date();
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const shift = (first.getDay() + 6) % 7;
  return Math.min(5, Math.floor((d.getDate() - 1 + shift) / 7) + 1);
}

function plannedDays() {
  return programDays(Store.get().program.format);
}

function programTitle() {
  const s = Store.get();
  if (s.program.custom && s.program.custom.name) return s.program.custom.name;
  return (PROGRAM_TEMPLATES[s.program.format] || PROGRAM_TEMPLATES[4]).name;
}

/* Серия: тренировки по плану подряд. Сегодняшняя незакрытая — не рвёт серию. */
function planStreak() {
  const s = Store.get();
  const p = s.program;
  const days = programDays(p.format);
  if (!p.startedAt || !days.length) return { count: 0, best: 0, pct: 0 };

  const todayIso = isoDate(new Date());
  const start = startOfWeek(parseISO(p.startedAt));
  const weekStarts = [];
  for (let w = start; w <= startOfWeek(new Date()); w = addDays(w, 7)) weekStarts.push(w);

  const due = [];
  weekStarts.forEach(w => {
    days.forEach(d => {
      const date = addDays(w, d.dow - 1);
      const iso = isoDate(date);
      if (iso > todayIso) return;
      due.push({ done: s.sessions.some(x => x.date === iso), today: iso === todayIso });
    });
  });

  let count = 0;
  let touched = false;
  for (let i = due.length - 1; i >= 0; i--) {
    if (due[i].done) { count++; touched = true; continue; }
    if (!touched && due[i].today) continue;
    break;
  }

  let best = 0;
  let run = 0;
  due.forEach(x => {
    run = x.done ? run + 1 : 0;
    if (run > best) best = run;
  });

  const pct = best ? Math.min(1, count / best) : (count ? 1 : 0);
  return { count: count, best: best, pct: pct };
}

/* ---------- Цели ---------- */
function goalBestKg(goal) {
  const best = bestSetFor(goal.exId);
  return best ? num(best.kg) : 0;
}

function bodyWeightGoalState(goal) {
  const s = Store.get();
  const weights = s.measurements
    .filter(m => num(m.weight))
    .map(m => ({ date: m.date, w: num(m.weight) }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const target = num(goal.targetKg);
  const current = weights.length ? weights[weights.length - 1].w : num((s.profile || {}).weightKg);
  const start = weights.length ? weights[0].w : current;
  let pct = 0;
  if (target && start !== target) {
    pct = Math.max(0, Math.min(100, Math.round((current - start) / (target - start) * 100)));
  } else if (target && current === target) {
    pct = 100;
  }
  const reached = target > 0 && (start <= target ? current >= target : current <= target);
  const mode = target && start > target ? 'Похудение' : 'Набор веса';
  return { current: current, start: start, target: target, pct: pct, reached: reached, mode: mode };
}

function goalReached(goal) {
  if (goal.type === 'weight') return bodyWeightGoalState(goal).reached;
  return num(goal.targetKg) > 0 && goalBestKg(goal) >= num(goal.targetKg);
}

/* ---------- Достижения ---------- */
function evaluateAchievements() {
  const s = Store.get();
  let maxKg = 0;
  let volume = 0;
  let early = false;
  s.sessions.forEach(x => {
    volume += sessionVolume(x);
    if (x.ts && new Date(x.ts).getHours() < 8) early = true;
    (x.exercises || []).forEach(e => (e.sets || []).forEach(t => {
      if (t.done && num(t.kg) > maxKg) maxKg = num(t.kg);
    }));
  });

  const stats = {
    sessions: s.sessions.length,
    weeks: streakWeeks(),
    volume: volume,
    maxKg: maxKg,
    early: early,
    custom: !!(s.program.custom && s.program.custom.days && s.program.custom.days.length),
    goalsDone: (s.goals || []).some(g => goalReached(g))
  };

  const list = [
    { id: 'first', icon: '🎉', title: 'Первая тренировка', desc: 'Начало пути', ok: stats.sessions >= 1 },
    { id: 's10', icon: '💪', title: '10 тренировок', desc: 'Регулярность', ok: stats.sessions >= 10 },
    { id: 's25', icon: '🏋️', title: '25 тренировок', desc: 'Серьёзный стаж', ok: stats.sessions >= 25 },
    { id: 's50', icon: '🏆', title: '50 тренировок', desc: 'Половина сотни', ok: stats.sessions >= 50 },
    { id: 'streak4', icon: '🔥', title: 'Месяц без пропусков', desc: 'Серия 4 недели', ok: stats.weeks >= 4 },
    { id: 'streak8', icon: '⚡', title: 'Серия 8 недель', desc: 'Два месяца подряд', ok: stats.weeks >= 8 },
    { id: 'vol100', icon: '📦', title: '100 000 кг', desc: 'Суммарный объём', ok: stats.volume >= 100000 },
    { id: 'kg100', icon: '💥', title: 'Сотка', desc: 'Подход со 100 кг', ok: stats.maxKg >= 100 },
    { id: 'early', icon: '🌅', title: 'Ранняя пташка', desc: 'Тренировка до 8 утра', ok: stats.early },
    { id: 'custom', icon: '🛠', title: 'Свой путь', desc: 'Своя программа', ok: stats.custom },
    { id: 'goal', icon: '🎯', title: 'Цель взята', desc: 'Достигнута цель', ok: stats.goalsDone }
  ];

  const unlocked = s.achievements;
  const fresh = [];
  list.forEach(a => {
    if (a.ok && !unlocked[a.id]) {
      unlocked[a.id] = Date.now();
      fresh.push(a);
    }
  });
  if (fresh.length) Store.save(true);
  return { list: list, unlocked: unlocked, fresh: fresh };
}

function progressStep() {
  const s = Store.get();
  const custom = s.program && s.program.custom;
  const v = num(custom && custom.progressStep);
  const g = num(s.program && s.program.progressStep);
  const step = v > 0 ? v : (g > 0 ? g : 2.5);
  return step;
}

/* Прогрессия: вес следующего выполнения того же дня = прошлый рабочий вес + шаг */
function recommendedWeight(exId, dayKey) {
  const s = Store.get();
  const ex = exById(exId);
  const step = progressStep();

  if (dayKey) {
    const sameDay = s.sessions
      .filter(x => x.dayKey === dayKey)
      .sort((a, b) => (a.ts || 0) - (b.ts || 0));
    for (let i = sameDay.length - 1; i >= 0; i--) {
      const b = (sameDay[i].exercises || []).find(e => e.id === exId);
      if (b) {
        const top = (b.sets || []).filter(x => x.done && num(x.kg)).reduce((m, x) => Math.max(m, num(x.kg)), 0);
        if (top) {
          if (ex && ex.bodyweight) return { kg: top, repsUp: true, note: 'свой вес — добавляй повторы' };
          return { kg: Math.round((top + step) * 2) / 2, note: '+' + fmtKg(step) + ' кг к прошлому разу' };
        }
      }
    }
  }

  const last = lastSetsFor(exId);
  if (last && num(last.kg)) return { kg: num(last.kg), note: 'как прошлый раз' };
  const bw = ex && ex.bodyweight ? num((s.profile || {}).weightKg) : 0;
  return { kg: bw || '', note: 'первый раз — впиши рабочий вес' };
}

function dayForDate(date) {
  const dow = date.getDay() === 0 ? 7 : date.getDay();
  return plannedDays().find(d => d.dow === dow) || null;
}

function sessionsOn(iso) {
  return Store.get().sessions.filter(s => s.date === iso);
}

function sessionsInWeek(date) {
  const start = startOfWeek(date);
  const end = addDays(start, 7);
  return Store.get().sessions.filter(s => {
    const d = parseISO(s.date);
    return d >= start && d < end;
  });
}

function isTimeExercise(ex) {
  return !!(ex && ex.id === 'plank');
}

function setVolume(ex, set) {
  if (!set || !set.done) return 0;
  if (isTimeExercise(ex)) return 0;
  return num(set.kg) * num(set.reps);
}

function sessionVolume(session) {
  return (session.exercises || []).reduce((sum, e) => {
    const ex = exById(e.id);
    return sum + (e.sets || []).reduce((v, s) => v + setVolume(ex, s), 0);
  }, 0);
}

function doneSetsCount(session) {
  return (session.exercises || []).reduce((n, e) => n + (e.sets || []).filter(s => s.done).length, 0);
}

function lastSetsFor(exId) {
  const sessions = Store.get().sessions;
  for (let i = 0; i < sessions.length; i++) {
    const block = (sessions[i].exercises || []).find(e => e.id === exId);
    if (!block) continue;
    const done = (block.sets || []).filter(s => s.done && num(s.kg) > 0);
    if (!done.length) continue;
    const best = done.reduce((a, b) => (num(b.kg) > num(a.kg) ? b : a), done[0]);
    return { kg: num(best.kg), reps: num(best.reps), date: sessions[i].date, sets: done.length };
  }
  return null;
}

function bestSetFor(exId) {
  let best = null;
  Store.get().sessions.forEach(s => {
    (s.exercises || []).forEach(e => {
      if (e.id !== exId) return;
      (e.sets || []).forEach(set => {
        if (!set.done || num(set.kg) <= 0) return;
        if (!best || num(set.kg) > best.kg) best = { kg: num(set.kg), reps: num(set.reps), date: s.date };
      });
    });
  });
  return best;
}

function personalRecords(limit) {
  const list = [];
  const ids = new Set();
  Store.get().sessions.forEach(s => (s.exercises || []).forEach(e => ids.add(e.id)));
  ids.forEach(id => {
    const ex = exById(id);
    if (!ex) return;
    const best = bestSetFor(id);
    if (best) list.push(Object.assign({ ex }, best));
  });
  list.sort((a, b) => b.kg - a.kg);
  return limit ? list.slice(0, limit) : list;
}

function prsThisMonth() {
  const now = new Date();
  let count = 0;
  Store.get().sessions.forEach(s => {
    const d = parseISO(s.date);
    if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return;
    count += (s.prs || []).length;
  });
  return count;
}

function streakWeeks() {
  const dates = Store.get().sessions.map(s => parseISO(s.date));
  if (!dates.length) return 0;
  const weeks = new Set(dates.map(d => isoDate(startOfWeek(d))));
  let cursor = startOfWeek(new Date());
  if (!weeks.has(isoDate(cursor))) {
    cursor = addDays(cursor, -7);
    if (!weeks.has(isoDate(cursor))) return 0;
  }
  let n = 0;
  while (weeks.has(isoDate(cursor))) {
    n++;
    cursor = addDays(cursor, -7);
    if (n > 520) break;
  }
  return n;
}

function muscleLoad(days) {
  const from = Date.now() - (days || 7) * DAY_MS;
  const counts = {};
  Store.get().sessions.forEach(s => {
    if (new Date(s.ts || s.date).getTime() < from) return;
    (s.exercises || []).forEach(e => {
      const ex = exById(e.id);
      if (!ex) return;
      const n = (e.sets || []).filter(x => x.done).length;
      counts[ex.muscle] = (counts[ex.muscle] || 0) + n;
    });
  });
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return Object.keys(counts)
    .map(m => ({ muscle: m, sets: counts[m], pct: total ? Math.round(counts[m] / total * 100) : 0 }))
    .sort((a, b) => b.sets - a.sets)
    .slice(0, 5);
}

function weeklyVolumeSeries(n) {
  const out = [];
  const thisWeek = startOfWeek(new Date());
  for (let i = n - 1; i >= 0; i--) {
    const start = addDays(thisWeek, -7 * i);
    const end = addDays(start, 7);
    const total = Store.get().sessions
      .filter(s => { const d = parseISO(s.date); return d >= start && d < end; })
      .reduce((sum, s) => sum + sessionVolume(s), 0);
    out.push({ label: fmtDayShort(isoDate(start)), value: total, current: i === 0 });
  }
  return out;
}

function dailyVolumeSeries() {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(new Date(), -i);
    const total = Store.get().sessions
      .filter(s => s.date === isoDate(d))
      .reduce((sum, s) => sum + sessionVolume(s), 0);
    out.push({ label: WEEKDAYS_SHORT[d.getDay()], value: total, current: i === 0 });
  }
  return out;
}

function monthlyVolumeSeries() {
  const out = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const total = Store.get().sessions
      .filter(s => { const x = parseISO(s.date); return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth(); })
      .reduce((sum, s) => sum + sessionVolume(s), 0);
    out.push({ label: MONTHS_SHORT[d.getMonth()], value: total, current: i === 0 });
  }
  return out;
}

function volumeSeries(period) {
  if (period === 'week') return dailyVolumeSeries();
  if (period === 'year') return monthlyVolumeSeries();
  return weeklyVolumeSeries(6);
}

function exerciseSeries(exId, limit) {
  const rows = [];
  Store.get().sessions.forEach(s => {
    const block = (s.exercises || []).find(e => e.id === exId);
    if (!block) return;
    const done = (block.sets || []).filter(x => x.done && num(x.kg) > 0);
    if (!done.length) return;
    const best = done.reduce((a, b) => (num(b.kg) > num(a.kg) ? b : a), done[0]);
    rows.push({ date: s.date, kg: num(best.kg), reps: num(best.reps) });
  });
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return limit ? rows.slice(-limit) : rows;
}

function nextWorkout(fromDate) {
  const start = fromDate || new Date();
  for (let i = 0; i < 14; i++) {
    const d = addDays(start, i);
    const day = dayForDate(d);
    if (!day) continue;
    const ws = startOfWeek(d);
    const we = addDays(ws, 7);
    const done = Store.get().sessions.some(s => {
      if (s.dayKey !== day.key) return false;
      const x = parseISO(s.date);
      return x >= ws && x < we;
    });
    if (!done) return { date: d, day, offset: i };
  }
  return null;
}

function weekInfo(date) {
  const start = startOfWeek(date || new Date());
  const planned = plannedDays();
  const sessions = sessionsInWeek(date || new Date());
  const keys = new Set();
  sessions.forEach(s => {
    if (planned.some(d => d.key === s.dayKey)) keys.add(s.dayKey);
    else keys.add('session-' + s.id);
  });
  return { start, planned: planned.length, done: Math.min(keys.size, planned.length), sessions };
}

function bestMetricForEx(exId) {
  const ex = exById(exId);
  const series = exerciseSeries(exId);
  if (!series.length) return null;
  const best = series.reduce((a, b) => (b.kg > a.kg ? b : a), series[0]);
  return { kg: best.kg, reps: best.reps, date: best.date, ex };
}
