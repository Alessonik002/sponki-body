/* Sponki.inc — BODY · приложение */
const App = {
  screen: 'home',
  modal: null,
  onb: null,
  openEx: null,
  restUntil: 0,
  restTotal: 0,
  period: 'month',
  exChart: null,
  libQuery: '',
  libFilter: 'Все',
  pendingConfirm: null,
  pendingImport: null,
  formDraft: { sex: null, goal: 'muscle' },
  installEvent: null,
  toastTimer: null
};

const SCREENS = ['home', 'workout', 'library', 'progress', 'profile', 'program'];
const appEl = document.getElementById('app');
const screensEl = document.getElementById('screens');
const modalEl = document.getElementById('modal');
const toastEl = document.getElementById('toast');
const tabbarEl = document.getElementById('tabbar');

history.scrollRestoration = 'manual';

/* ---------- служебное ---------- */
function currentScreen() {
  const h = (location.hash || '').replace('#', '');
  return SCREENS.indexOf(h) >= 0 ? h : 'home';
}

function navigate(name, replace) {
  if (SCREENS.indexOf(name) < 0) name = 'home';
  App.screen = name;
  closeModal();
  const hash = '#' + name;
  if (location.hash !== hash) {
    if (replace) history.replaceState(null, '', hash);
    else history.pushState(null, '', hash);
  }
  render({ resetScroll: true });
}

function toast(text) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(App.toastTimer);
  App.toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
}

function applyTheme() {
  const s = Store.get();
  const theme = (s && s.settings && s.settings.theme) || 'a';
  document.documentElement.dataset.theme = theme;
  document.body.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  const bg = (typeof THEME_PREVIEW !== 'undefined' && THEME_PREVIEW[theme]) ? THEME_PREVIEW[theme][0] : '#0B0C0F';
  if (meta) meta.setAttribute('content', bg);
}

function setTheme(key) {
  const s = Store.get();
  if (!THEME_NAMES[key]) return;
  s.settings.theme = key;
  Store.save(true);
  applyTheme();
  render({ keepScroll: true });
  toast('Тема: ' + THEME_NAMES[key].toLowerCase());
}

function ensureScreen() {
  let el = document.getElementById('screen');
  if (!el) {
    screensEl.innerHTML = '<div class="screen active" id="screen"></div>';
    el = document.getElementById('screen');
  }
  return el;
}

function render(opts) {
  const s = Store.get();
  applyTheme();

  if (!s.profile) {
    if (!App.onb) startOnboarding();
    appEl.classList.add('tabs-hidden');
    const el = ensureScreen();
    el.innerHTML = UI.onboarding();
    el.scrollTop = 0;
    return;
  }

  appEl.classList.toggle('tabs-hidden', App.screen === 'workout' && !!s.active);

  tabbarEl.querySelectorAll('[data-go]').forEach(btn => {
    const tab = App.screen === 'program' ? 'profile' : App.screen;
    btn.classList.toggle('active', btn.dataset.go === tab);
  });

  let html = '';
  if (App.screen === 'workout') html = UI.workout();
  else if (App.screen === 'library') html = UI.library();
  else if (App.screen === 'progress') html = UI.progress();
  else if (App.screen === 'profile') html = UI.profile();
  else if (App.screen === 'program') html = UI.program();
  else html = UI.home();

  const el = ensureScreen();
  const top = el.scrollTop;
  el.innerHTML = html;
  el.scrollTop = opts && opts.resetScroll ? 0 : top;
}

/* ---------- модальные окна ---------- */
function openModal(spec) {
  App.modal = spec;
  renderModal();
}

function closeModal() {
  App.modal = null;
  App.pendingConfirm = null;
  renderModal();
}

function renderModal() {
  if (!App.modal) {
    modalEl.classList.remove('open');
    modalEl.innerHTML = '';
    return;
  }
  const m = App.modal;
  modalEl.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">'
    + '<div class="sheet-head"><div class="sheet-title">' + esc(m.title || '') + '</div>'
    + '<button class="icon-btn" data-action="modal-close" aria-label="Закрыть">' + ic('x') + '</button></div>'
    + '<div class="sheet-body">' + m.body + '</div>'
    + (m.actions ? '<div class="sheet-actions">' + m.actions + '</div>' : '')
    + '</div>';
  modalEl.classList.add('open');
  const body = modalEl.querySelector('.sheet-body');
  if (body) body.scrollTop = 0;
}

function runConfirm() {
  const fn = App.pendingConfirm;
  App.pendingConfirm = null;
  App.modal = null;
  renderModal();
  if (fn) fn();
}

/* ---------- онбординг ---------- */
function startOnboarding() {
  App.onb = {
    step: 1,
    data: { name: '', sex: null, weightKg: '', goal: 'muscle', experience: 'new', days: 4, equipment: ['Штанга', 'Гантели'] }
  };
}

function syncOnboarding() {
  if (!App.onb) return;
  const n = document.getElementById('onbName');
  const w = document.getElementById('onbWeight');
  if (n) App.onb.data.name = n.value;
  if (w) App.onb.data.weightKg = w.value;
}

function onboardingNext() {
  syncOnboarding();
  const d = App.onb.data;
  if (App.onb.step === 1) {
    const w = num(d.weightKg);
    if (d.weightKg !== '' && (w < 20 || w > 350)) { toast('Проверь вес: от 20 до 350 кг'); return; }
    App.onb.step = 2;
    render();
    return;
  }
  if (App.onb.step === 2) {
    App.onb.step = 3;
    render();
    return;
  }
  completeOnboarding();
}

function completeOnboarding() {
  syncOnboarding();
  const d = App.onb.data;
  const s = Store.get();
  const weight = d.weightKg !== '' ? num(d.weightKg) : null;
  s.profile = {
    name: (d.name || '').trim(),
    sex: d.sex,
    weightKg: weight,
    goal: d.goal,
    experience: d.experience,
    equipment: d.equipment.slice()
  };
  s.program = {
    format: d.days,
    startedAt: isoDate(startOfWeek(new Date())),
    weeks: 12,
    custom: null
  };
  if (weight) {
    s.measurements = s.measurements.filter(m => m.date !== isoDate(new Date()) || m.weight);
    if (!s.measurements.some(m => m.date === isoDate(new Date()) && m.weight)) {
      s.measurements.push({ id: 'm' + Date.now(), date: isoDate(new Date()), weight: String(weight), chest: '', waist: '', hips: '', arm: '' });
    }
  }
  Store.save(true);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  App.onb = null;
  App.screen = 'home';
  history.replaceState(null, '', '#home');
  render();
  toast('Программа готова. Можно тренироваться.');
}

/* ---------- тренировка ---------- */
function parseTargetReps(reps) {
  const m = String(reps || '').match(/\d+/);
  return m ? Number(m[0]) : 10;
}

function makeSets(ex, spec, dayKey) {
  const last = lastSetsFor(ex.id);
  const target = parseTargetReps(spec.reps);
  const rec = recommendedWeight(ex.id, dayKey);
  const kg = rec.kg === '' ? (last ? last.kg : '') : rec.kg;
  let reps = last ? last.reps : target;
  if (rec.repsUp && num(reps)) reps = String(num(reps) + 1);
  const out = [];
  for (let i = 0; i < (spec.sets || 3); i++) {
    out.push({ kg: kg === '' ? '' : String(kg), reps: String(reps), done: false });
  }
  return out;
}

function startWorkout(dayKey) {
  const s = Store.get();
  if (s.active) {
    if (s.active.dayKey === dayKey) navigate('workout');
    else toast('Сначала заверши текущую тренировку');
    return;
  }
  const day = dayByKey(dayKey);
  if (!day) { toast('День программы не найден'); return; }
  s.active = {
    dayKey: day.key,
    dayTitle: day.title,
    startedAt: Date.now(),
    exercises: day.ex.map(spec => {
      const ex = exById(spec.id);
      if (!ex) return null;
      return { id: spec.id, sets: makeSets(ex, spec, day.key) };
    }).filter(Boolean)
  };
  Store.save(true);
  App.openEx = 0;
  clearRest();
  navigate('workout');
  keepScreenAwake();
  toast('Тренировка началась');
}

function syncSetInputs(i, j) {
  const s = Store.get();
  if (!s.active || !s.active.exercises[i]) return;
  const block = s.active.exercises[i];
  const set = block.sets[j];
  if (!set) return;
  const kg = document.querySelector('[data-set-input][data-ex="' + i + '"][data-set="' + j + '"][data-field="kg"]');
  const reps = document.querySelector('[data-set-input][data-ex="' + i + '"][data-set="' + j + '"][data-field="reps"]');
  if (kg) set.kg = kg.value;
  if (reps) set.reps = reps.value;
}

function checkSet(i, j) {
  const s = Store.get();
  if (!s.active) return;
  const block = s.active.exercises[i];
  if (!block) return;
  const set = block.sets[j];
  if (!set) return;
  const ex = exById(block.id);
  syncSetInputs(i, j);

  if (set.done) {
    set.done = false;
    Store.save(true);
    render({ keepScroll: true });
    return;
  }

  if (!num(set.reps)) { toast(isTimeExercise(ex) ? 'Впиши секунды' : 'Впиши повторы'); return; }

  if (!isTimeExercise(ex)) {
    if (!num(set.kg) && ex && ex.bodyweight) {
      set.kg = String(num((s.profile || {}).weightKg) || '');
    }
    if (!num(set.kg)) { toast('Впиши вес в килограммах'); return; }
  }

  set.done = true;
  startRest();

  if (block.sets.every(x => x.done)) {
    const next = s.active.exercises.findIndex((x, k) => k !== i && x.sets.some(y => !y.done));
    if (next >= 0) App.openEx = next;
  }
  Store.save(true);
  render({ keepScroll: true });

  const all = s.active.exercises.every(x => x.sets.every(y => y.done));
  if (all) toast('Все подходы отмечены — можно завершать');
}

function startRest() {
  const sec = (Store.get().settings.restSec || 120);
  App.restTotal = sec;
  App.restUntil = Date.now() + sec * 1000;
  persistRest();
  prepareRestNotification();
  keepScreenAwake();
}

function persistRest() {
  const s = Store.get();
  if (!s.active) return;
  s.active.restUntil = App.restUntil || 0;
  s.active.restTotal = App.restTotal || 0;
  Store.save(true);
}

function clearRest() {
  App.restUntil = 0;
  App.restTotal = 0;
  persistRest();
  cancelRestNotification();
}

function addSet(i) {
  const s = Store.get();
  if (!s.active || !s.active.exercises[i]) return;
  const block = s.active.exercises[i];
  const ex = exById(block.id);
  const last = block.sets[block.sets.length - 1] || {};
  const fallback = lastSetsFor(block.id);
  const kg = last.kg !== undefined ? last.kg : (fallback ? fallback.kg : '');
  const reps = last.reps !== undefined ? last.reps : (isTimeExercise(ex) ? 40 : 10);
  block.sets.push({ kg: String(kg), reps: String(reps), done: false });
  Store.save(true);
  render({ keepScroll: true });
}

function toggleExercise(i) {
  App.openEx = i;
  render({ keepScroll: true });
}

function finishSummary() {
  const s = Store.get();
  const a = s.active;
  if (!a) return null;
  let sets = 0;
  let totalSets = 0;
  let volume = 0;
  const prs = [];

  a.exercises.forEach(block => {
    const ex = exById(block.id);
    totalSets += block.sets.length;
    const done = block.sets.filter(x => x.done);
    sets += done.length;
    done.forEach(x => {
      if (!isTimeExercise(ex)) volume += num(x.kg) * num(x.reps);
    });
    if (!done.length || isTimeExercise(ex)) return;
    const best = done.reduce((acc, x) => {
      if (!acc) return x;
      if (num(x.kg) > num(acc.kg)) return x;
      if (num(x.kg) === num(acc.kg) && num(x.reps) > num(acc.reps)) return x;
      return acc;
    }, null);
    const prior = bestSetFor(block.id);
    if (best && prior && (num(best.kg) > prior.kg || (num(best.kg) === prior.kg && num(best.reps) > prior.reps))) {
      prs.push({ ex, kg: num(best.kg), reps: num(best.reps) });
    }
  });

  return {
    sets,
    totalSets,
    volume,
    prs,
    dayTitle: a.dayTitle,
    durationSec: Math.max(1, Math.round((Date.now() - a.startedAt) / 1000))
  };
}

function askFinish() {
  const sum = finishSummary();
  if (!sum) return;
  if (!sum.sets) { toast('Отметь хотя бы один подход'); return; }
  openModal(UI.finishSheet(sum));
}

function finishWorkout() {
  const s = Store.get();
  const a = s.active;
  if (!a) return;
  const sum = finishSummary();
  if (!sum || !sum.sets) { toast('Отметь хотя бы один подход'); return; }

  const session = {
    id: 's' + Date.now(),
    date: isoDate(new Date(a.startedAt)),
    ts: a.startedAt,
    dayKey: a.dayKey,
    dayTitle: a.dayTitle,
    durationSec: sum.durationSec,
    exercises: a.exercises.map(block => ({
      id: block.id,
      sets: block.sets.filter(x => x.done).map(x => ({ kg: num(x.kg), reps: num(x.reps), done: true }))
    })).filter(x => x.sets.length),
    prs: sum.prs.map(p => ({ exId: p.ex.id, kg: p.kg, reps: p.reps }))
  };

  s.sessions.unshift(session);
  s.active = null;
  App.openEx = null;
  App.pendingAlarm = false;
  clearRest();
  releaseScreenAwake();
  Store.save(true);
  closeModal();
  App.screen = 'home';
  history.pushState(null, '', '#home');
  render();
  toast('Сохранено · ' + fmtNum(sum.volume) + ' кг объёма');
  announceAchievements();
}

function cancelWorkout() {
  App.pendingConfirm = function () {
    const s = Store.get();
    s.active = null;
    Store.save(true);
    App.openEx = null;
    App.pendingAlarm = false;
    clearRest();
    releaseScreenAwake();
    render();
    toast('Тренировка отменена');
  };
  openModal(UI.confirmSheet({
    title: 'Отменить тренировку?',
    text: 'Отмеченные подходы не попадут в историю.',
    label: 'Отменить тренировку',
    danger: true
  }));
}

/* ---------- добавление упражнения ---------- */
function addToWorkout(exId) {
  const s = Store.get();
  if (!s.active) return;
  if (s.active.exercises.some(x => x.id === exId)) { toast('Это упражнение уже есть'); return; }
  const ex = exById(exId);
  if (!ex) return;
  s.active.exercises.push({ id: exId, sets: makeSets(ex, { sets: 4, reps: '10' }) });
  Store.save(true);
  App.openEx = s.active.exercises.length - 1;
  closeModal();
  render({ keepScroll: true });
  toast(ex.name + ' добавлено');
}

/* ---------- модальные сценарии ---------- */
function openExercise(id) {
  const ex = exById(id);
  if (!ex) { toast('Упражнение не найдено'); return; }
  openModal(UI.exerciseSheet(ex));
}

function openHistory() {
  openModal(UI.historySheet());
}

function openSession(id) {
  const session = Store.get().sessions.find(x => x.id === id);
  if (!session) return;
  openModal(UI.sessionSheet(session));
}

function copySession(id) {
  const s = Store.get();
  const sn = s.sessions.find(x => x.id === id);
  if (!sn) return;
  if (s.active) {
    toast('Сначала заверши текущую тренировку');
    return;
  }
  const exercises = (sn.exercises || []).map(b => ({
    id: b.id,
    sets: (b.sets || []).map(x => ({ kg: x.kg, reps: x.reps, done: false }))
  })).filter(b => exById(b.id) && b.sets.length);
  if (!exercises.length) {
    toast('В этой тренировке нет упражнений');
    return;
  }
  s.active = {
    dayKey: sn.dayKey || 'copy',
    dayTitle: sn.dayTitle || 'Копия тренировки',
    startedAt: Date.now(),
    exercises: exercises
  };
  Store.save(true);
  closeModal();
  App.openEx = 0;
  clearRest();
  navigate('workout');
  keepScreenAwake();
  toast('Тренировка скопирована — можно начинать');
}

function openSessionEdit(id) {
  const s = Store.get();
  const sn = s.sessions.find(x => x.id === id);
  if (!sn) return;
  App.sessionDraft = {
    id: sn.id,
    date: sn.date,
    exercises: (sn.exercises || []).map(b => ({
      id: b.id,
      sets: (b.sets || []).map(x => ({ kg: x.kg, reps: x.reps, done: !!x.done }))
    }))
  };
  openModal(UI.sessionEditSheet(App.sessionDraft));
}

function saveSessionEdit() {
  const s = Store.get();
  const d = App.sessionDraft;
  const sn = s.sessions.find(x => x.id === d.id);
  if (!sn) return;
  const dateEl = document.getElementById('seDate');
  if (dateEl && dateEl.value) sn.date = dateEl.value;
  sn.exercises = d.exercises
    .map(b => ({ id: b.id, sets: b.sets.map(x => ({ kg: x.kg, reps: x.reps, done: x.done })) }))
    .filter(b => b.sets.length);
  sn.prs = [];
  Store.save(true);
  closeModal();
  render({ keepScroll: true });
  toast('Тренировка изменена');
}

function askDeleteSession(id) {
  App.pendingConfirm = function () {
    const s = Store.get();
    s.sessions = s.sessions.filter(x => x.id !== id);
    Store.save(true);
    App.modal = null;
    renderModal();
    render({ keepScroll: true });
    toast('Тренировка удалена');
  };
  openModal(UI.confirmSheet({
    title: 'Удалить тренировку?',
    text: 'Запись исчезнет из истории и прогресса. Это действие нельзя отменить.',
    label: 'Удалить',
    danger: true
  }));
}

function openMeasurements() {
  openModal(UI.measurementsSheet());
}

function openMeasureForm() {
  openModal(UI.measureFormSheet());
}

function saveMeasurement() {
  const s = Store.get();
  const weight = (document.getElementById('mWeight') || {}).value || '';
  const chest = (document.getElementById('mChest') || {}).value || '';
  const waist = (document.getElementById('mWaist') || {}).value || '';
  const hips = (document.getElementById('mHips') || {}).value || '';
  const arm = (document.getElementById('mArm') || {}).value || '';
  if (!weight && !chest && !waist && !hips && !arm) { toast('Заполни хотя бы одно поле'); return; }
  const w = num(weight);
  if (weight && (w < 20 || w > 350)) { toast('Проверь вес: от 20 до 350 кг'); return; }

  const clean = v => v ? String(num(v)) : '';
  const today = isoDate(new Date());
  const entry = s.measurements.find(m => m.date === today) || { id: 'm' + Date.now(), date: today };
  ['weight', 'chest', 'waist', 'hips', 'arm'].forEach(key => {
    const value = clean({ weight: weight, chest: chest, waist: waist, hips: hips, arm: arm }[key]);
    if (value) entry[key] = value;
  });
  if (!s.measurements.includes(entry)) s.measurements.push(entry);
  if (weight) s.profile.weightKg = w;
  Store.save(true);
  openModal(UI.measurementsSheet());
  render({ keepScroll: true });
  toast('Замер сохранён');
}

function openCustomForm(mode, ex) {
  if (mode === 'edit' && ex) {
    App.customDraft = { editId: ex.id, name: ex.name, muscle: ex.muscle, equipment: ex.equipment || '', desc: ex.desc || '', tip: ex.tip || '' };
  } else if (mode === 'copy' && ex) {
    App.customDraft = { editId: null, name: ex.name + ' (копия)', muscle: ex.muscle, equipment: ex.equipment || '', desc: ex.desc || '', tip: ex.tip || '' };
  } else {
    App.customDraft = { editId: null, name: '', muscle: 'Грудь', equipment: '', desc: '', tip: '' };
  }
  openModal(UI.customFormSheet());
}

function saveCustom() {
  const s = Store.get();
  const draft = App.customDraft || {};
  const name = ((document.getElementById('cName') || {}).value || '').trim();
  const muscle = (document.getElementById('cMuscle') || {}).value || 'Все';
  const equipment = ((document.getElementById('cEquip') || {}).value || '').trim() || 'Свой вес';
  const desc = ((document.getElementById('cDesc') || {}).value || '').trim();
  const tip = ((document.getElementById('cTip') || {}).value || '').trim();
  if (!name) { toast('Впиши название упражнения'); return; }

  if (draft.editId) {
    const ex = s.customExercises.find(x => x.id === draft.editId);
    if (ex) {
      ex.name = name;
      ex.muscle = muscle === 'Все' ? 'Другое' : muscle;
      ex.equipment = equipment;
      ex.desc = desc || tip || ex.desc;
      ex.tip = tip || ex.tip;
      ex.tags = [ex.muscle, ex.equipment];
      ex.bodyweight = /свой вес/i.test(equipment);
    }
    Store.save(true);
    closeModal();
    render({ keepScroll: true });
    toast('Упражнение изменено');
    return;
  }

  const ex = {
    id: 'custom-' + Date.now(),
    name: name,
    muscle: muscle === 'Все' ? 'Другое' : muscle,
    equipment: equipment,
    tip: tip || 'Следи за техникой и дыши ровно.',
    desc: desc || tip || 'Своё упражнение. Описание можно дополнить позже.',
    steps: [],
    mistakes: '',
    tags: [muscle, equipment],
    custom: true,
    bodyweight: /свой вес/i.test(equipment),
    video: '0:40'
  };
  s.customExercises.push(ex);
  Store.save(true);
  App.libFilter = 'Все';
  App.libQuery = '';
  closeModal();
  navigate('library');
  toast('Упражнение добавлено в библиотеку');
}

function deleteCustomExercise(exId) {
  const s = Store.get();
  App.pendingConfirm = function () {
    s.customExercises = s.customExercises.filter(x => x.id !== exId);
    if (s.program.custom) {
      s.program.custom.days.forEach(d => { d.ex = d.ex.filter(e => e.id !== exId); });
    }
    Store.save(true);
    App.modal = null;
    renderModal();
    render({ keepScroll: true });
    toast('Упражнение удалено');
  };
  openModal(UI.confirmSheet({
    title: 'Удалить упражнение?',
    text: 'Упражнение исчезнет из библиотеки и из своей программы. Записи в истории останутся.',
    label: 'Удалить',
    danger: true
  }));
}

function openProfileForm() {
  const p = Store.get().profile || {};
  App.formDraft = { sex: p.sex, goal: p.goal || 'muscle' };
  openModal(UI.profileFormSheet());
}

function saveProfile() {
  const s = Store.get();
  const name = ((document.getElementById('pName') || {}).value || '').trim();
  const weight = (document.getElementById('pWeight') || {}).value || '';
  const w = num(weight);
  if (weight && (w < 20 || w > 350)) { toast('Проверь вес: от 20 до 350 кг'); return; }
  s.profile = Object.assign({}, s.profile, {
    name: name,
    weightKg: weight ? w : null,
    sex: App.formDraft.sex,
    goal: App.formDraft.goal
  });
  Store.save(true);
  closeModal();
  render({ keepScroll: true });
  toast('Профиль обновлён');
}

function openRestSettings() {
  openModal(UI.restSheet());
}

function setRest(sec) {
  const s = Store.get();
  s.settings.restSec = num(sec);
  Store.save(true);
  openModal(UI.restSheet());
}

async function toggleRestNotify() {
  const s = Store.get();
  s.settings.restNotify = !(s.settings.restNotify !== false);
  Store.save(true);
  openModal(UI.restSheet());
  if (!s.settings.restNotify) return;
  const LN = localNotifications();
  if (!LN) { toast('Уведомления работают в приложении на iPhone'); return; }
  try {
    const perm = await LN.requestPermissions();
    if (!perm || perm.display !== 'granted') {
      s.settings.restNotify = false;
      Store.save(true);
      openModal(UI.restSheet());
      toast('iOS не разрешила уведомления');
    }
  } catch (e) { /* пусто */ }
}

async function toggleWebNotify() {
  const s = Store.get();
  if (s.settings.webNotify === true) {
    s.settings.webNotify = false;
    Store.save(true);
    openModal(UI.restSheet());
    return;
  }
  if (!canWebNotify()) { toast('Браузер не поддерживает уведомления'); return; }
  let perm = Notification.permission;
  if (perm === 'default') {
    try { perm = await Notification.requestPermission(); } catch (e) { /* пусто */ }
  }
  if (perm !== 'granted') {
    toast('Браузер не разрешил уведомления');
    return;
  }
  s.settings.webNotify = true;
  Store.save(true);
  openModal(UI.restSheet());
  toast('Уведомления включены');
}

function openReminders() {
  openModal(UI.reminderSheet());
}

function toggleReminderDay(dow) {
  const s = Store.get();
  const r = s.settings.reminder || (s.settings.reminder = { enabled: false, time: '19:00', days: [] });
  const i = r.days.indexOf(dow);
  if (i >= 0) r.days.splice(i, 1); else r.days.push(dow);
  r.days.sort();
  Store.save(true);
  openModal(UI.reminderSheet());
}

function localNotifications() {
  return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) || null;
}

async function scheduleReminders() {
  const s = Store.get();
  const r = s.settings.reminder || { enabled: false, time: '19:00', days: [] };
  const LN = localNotifications();
  if (!LN) return { ok: false, reason: 'no-plugin' };
  const ids = [];
  for (let i = 1; i <= 64; i++) ids.push(i);
  try { await LN.cancel({ notifications: ids.map(id => ({ id: id })) }); } catch (e) { /* пусто */ }
  if (!r.enabled || !r.days.length) return { ok: true, count: 0 };

  try {
    const perm = await LN.requestPermissions();
    if (!perm || perm.display !== 'granted') return { ok: false, reason: 'denied' };
  } catch (e) { return { ok: false, reason: 'denied' }; }

  const parts = String(r.time || '19:00').split(':');
  const h = num(parts[0]) || 19;
  const m = num(parts[1]) || 0;
  const now = new Date();
  const notes = [];
  for (let w = 0; w < 8 && notes.length < 40; w++) {
    for (let d = 0; d < r.days.length; d++) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + w * 7, h, m, 0, 0);
      at.setDate(at.getDate() + ((r.days[d] - at.getDay() + 7) % 7));
      if (at <= now) continue;
      notes.push({
        id: notes.length + 1,
        title: 'Время тренировки',
        body: 'Sponki BODY ждёт: открой приложение и начни.',
        schedule: { at: at }
      });
    }
  }
  if (notes.length) {
    try { await LN.schedule({ notifications: notes }); } catch (e) { return { ok: false, reason: 'schedule' }; }
  }
  return { ok: true, count: notes.length };
}

async function saveReminders() {
  const s = Store.get();
  const r = s.settings.reminder || (s.settings.reminder = { enabled: false, time: '19:00', days: [] });
  const timeEl = document.getElementById('reminderTime');
  if (timeEl && timeEl.value) r.time = timeEl.value;
  if (!r.days.length) {
    toast('Выбери хотя бы один день');
    return;
  }
  r.enabled = true;
  Store.save(true);
  const res = await scheduleReminders();
  closeModal();
  if (res.ok) toast('Напоминания включены');
  else if (res.reason === 'denied') toast('iOS не разрешила уведомления. Включи их в Настройках');
  else if (res.reason === 'no-plugin') toast('Уведомления доступны в приложении на iPhone');
  else toast('Не удалось включить уведомления');
  render();
}

async function disableReminders() {
  const s = Store.get();
  if (!s.settings.reminder) s.settings.reminder = { enabled: false, time: '19:00', days: [] };
  s.settings.reminder.enabled = false;
  Store.save(true);
  await scheduleReminders();
  closeModal();
  toast('Напоминания выключены');
  render();
}

function cycleTheme() {
  const s = Store.get();
  const i = THEME_ORDER.indexOf(s.settings.theme);
  setTheme(THEME_ORDER[(i + 1) % THEME_ORDER.length]);
}

function openThemePicker() {
  openModal(UI.themeSheet());
}

/* ---------- Своя программа ---------- */
function newProgramDraft(fromCustom) {
  const s = Store.get();
  const c = s.program.custom;
  if (fromCustom && c) {
    App.programDraft = JSON.parse(JSON.stringify(c));
    if (!App.programDraft.saveId) App.programDraft.saveId = c.saveId || null;
    App.programDraft.progressStep = num(c.progressStep) > 0 ? num(c.progressStep) : 2.5;
  } else {
    App.programDraft = { name: 'Моя программа', progressStep: 2.5, saveId: null, days: [{ key: 'my-1', title: 'День 1', dow: 1, focus: '', ex: [] }] };
  }
  if (!App.programDraft.days || !App.programDraft.days.length) {
    App.programDraft.days = [{ key: 'my-1', title: 'День 1', dow: 1, focus: '', ex: [] }];
  }
}

function openProgramEditor(fromCustom) {
  const s = Store.get();
  if (!fromCustom && s.program.draft && s.program.draft.days && s.program.draft.days.length) {
    App.programDraft = JSON.parse(JSON.stringify(s.program.draft));
    toast('Продолжаем черновик');
  } else {
    newProgramDraft(fromCustom);
  }
  openModal(UI.programEditorSheet());
}

function persistProgramDraft() {
  if (!App.programDraft) return;
  const s = Store.get();
  s.program.draft = JSON.parse(JSON.stringify(App.programDraft));
  Store.save(true);
}

function clearProgramDraft() {
  const s = Store.get();
  s.program.draft = null;
  Store.save(true);
  newProgramDraft(false);
  openModal(UI.programEditorSheet());
  toast('Черновик очищен — начинаем заново');
}

function saveProgramCustom() {
  const d = App.programDraft;
  if (!d) return;
  d.name = (d.name || '').trim() || 'Моя программа';
  d.days = (d.days || []).filter(x => x.ex && x.ex.length);
  if (!d.days.length) {
    toast('Добавь хотя бы один день с упражнениями');
    return;
  }
  const usedDows = {};
  for (let i = 0; i < d.days.length; i++) {
    const x = d.days[i];
    if (!x.title || !x.title.trim()) x.title = 'День ' + (i + 1);
    if (usedDows[x.dow]) {
      toast('У дней одинаковый день недели — поправь');
      return;
    }
    usedDows[x.dow] = true;
    if (!x.key) x.key = 'my-' + (i + 1) + '-' + Date.now();
  }
  const step = num(d.progressStep);
  d.progressStep = step > 0 ? step : 2.5;

  const s = Store.get();
  const entry = {
    id: d.saveId || ('p-' + Date.now()),
    name: d.name,
    days: JSON.parse(JSON.stringify(d.days)),
    progressStep: d.progressStep,
    ts: Date.now()
  };
  const list = s.program.saved || (s.program.saved = []);
  const idx = list.findIndex(x => x.id === entry.id);
  if (idx >= 0) list[idx] = entry; else list.push(entry);

  s.program.custom = {
    name: entry.name,
    days: JSON.parse(JSON.stringify(entry.days)),
    progressStep: entry.progressStep,
    saveId: entry.id
  };
  s.program.draft = null;
  Store.save(true);
  closeModal();
  navigate('program');
  toast(idx >= 0 ? 'Программа обновлена' : 'Программа сохранена в «Мои программы»');
}

function deleteProgramCustom() {
  const s = Store.get();
  App.pendingConfirm = function () {
    s.program.custom = null;
    Store.save(true);
    App.modal = null;
    renderModal();
    render();
    toast('Своя программа удалена');
  };
  openModal(UI.confirmSheet({
    title: 'Удалить свою программу?',
    text: 'Вернётся готовый шаблон. Записанные тренировки останутся.',
    label: 'Удалить',
    danger: true
  }));
}

function copyProgramCustom() {
  const s = Store.get();
  const c = s.program.custom;
  if (!c) return;
  newProgramDraft(true);
  App.programDraft.name = (c.name || 'Моя программа') + ' (копия)';
  openModal(UI.programEditorSheet());
}

function copyTemplateToCustom() {
  const s = Store.get();
  const tpl = PROGRAM_TEMPLATES[s.program.format] || PROGRAM_TEMPLATES[4];
  App.programDraft = {
    name: tpl.name + ' (моя)',
    progressStep: 2.5,
    saveId: null,
    days: JSON.parse(JSON.stringify(tpl.days)).map((d, i) => ({
      key: 'my-' + (i + 1) + '-' + Date.now(),
      title: d.title,
      dow: d.dow,
      focus: d.focus || '',
      ex: d.ex
    }))
  };
  openModal(UI.programEditorSheet());
}

/* ---------- Мои программы: шаблоны и обмен ---------- */
function loadProgram(id) {
  const s = Store.get();
  const p = (s.program.saved || []).find(x => x.id === id);
  if (!p) return;
  s.program.custom = {
    name: p.name,
    days: JSON.parse(JSON.stringify(p.days)),
    progressStep: p.progressStep || 2.5,
    saveId: p.id
  };
  Store.save(true);
  closeModal();
  navigate('program');
  toast('Программа «' + p.name + '» включена');
}

function editSavedProgram(id) {
  const s = Store.get();
  const p = (s.program.saved || []).find(x => x.id === id);
  if (!p) return;
  App.programDraft = JSON.parse(JSON.stringify(p));
  App.programDraft.saveId = p.id;
  App.programDraft.progressStep = num(p.progressStep) > 0 ? num(p.progressStep) : 2.5;
  openModal(UI.programEditorSheet());
}

function deleteSavedProgram(id) {
  const s = Store.get();
  const p = (s.program.saved || []).find(x => x.id === id);
  if (!p) return;
  App.pendingConfirm = function () {
    s.program.saved = (s.program.saved || []).filter(x => x.id !== id);
    Store.save(true);
    App.modal = null;
    renderModal();
    render({ keepScroll: true });
    toast('Программа удалена из списка');
  };
  openModal(UI.confirmSheet({
    title: 'Удалить программу?',
    text: '«' + p.name + '» исчезнет из «Мои программы». Текущая активная программа и тренировки не пострадают.',
    label: 'Удалить',
    danger: true
  }));
}

function programCustomExercises(days) {
  const out = [];
  const seen = {};
  (days || []).forEach(d => (d.ex || []).forEach(e => {
    const ex = exById(e.id);
    if (ex && ex.custom && !seen[e.id]) {
      seen[e.id] = true;
      out.push(JSON.parse(JSON.stringify(ex)));
    }
  }));
  return out;
}

function exportProgram(id) {
  const s = Store.get();
  const prog = id
    ? (s.program.saved || []).find(x => x.id === id)
    : s.program.custom;
  if (!prog || !prog.days || !prog.days.length) {
    toast('Нет программы для выгрузки');
    return;
  }
  const payload = {
    app: 'Sponki.inc — BODY',
    type: 'program',
    version: 1,
    exportedAt: new Date().toISOString(),
    program: {
      name: prog.name,
      days: JSON.parse(JSON.stringify(prog.days)),
      progressStep: prog.progressStep || progressStep()
    },
    customExercises: programCustomExercises(prog.days)
  };
  const slug = String(prog.name || 'programma').toLowerCase().replace(/[^a-zа-я0-9]+/gi, '-').replace(/^-+|-+$/g, '') || 'programma';
  const name = 'sponki-programma-' + slug + '.json';
  const text = JSON.stringify(payload, null, 2);
  App.exportPayload = { text: text, name: name, title: 'Программа: ' + prog.name };
  openModal(UI.exportSheet());
}

function deliverFile(content, name, mime, title) {
  try {
    const file = new File([content], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file], title: title || name }).then(function () {
        return 'shared';
      });
    }
  } catch (e) { /* пробуем дальше */ }
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    return Promise.resolve('downloaded');
  } catch (e) {
    return Promise.resolve('failed');
  }
}

function exportShare() {
  const p = App.exportPayload;
  if (!p) return;
  deliverFile(p.text, p.name, 'application/json', p.title).then(function (res) {
    if (res === 'shared') {
      closeModal();
      toast('Выбери, куда отправить файл');
    } else if (res === 'downloaded') {
      closeModal();
      toast('Файл сохранён в загрузки');
    } else {
      toast('Не получилось — попробуй «Скопировать текст»');
    }
  }).catch(function (e) {
    if (e && e.name === 'AbortError') toast('Отправка отменена');
    else toast('Не получилось — попробуй «Скачать» или «Скопировать текст»');
  });
}

function exportDownload() {
  const p = App.exportPayload;
  if (!p) return;
  try {
    const blob = new Blob([p.text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = p.name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    closeModal();
    toast('Файл сохранён в загрузки');
  } catch (e) {
    toast('Не удалось сохранить — попробуй «Скопировать текст»');
  }
}

function exportCopy() {
  const p = App.exportPayload;
  if (!p) return;
  const done = function () {
    closeModal();
    toast('Текст скопирован — вставь в файл или заметку');
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(p.text).then(done).catch(function () {
        fallbackCopy(p.text);
        done();
      });
      return;
    }
    fallbackCopy(p.text);
    done();
  } catch (e) {
    toast('Не удалось скопировать');
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) { /* пусто */ }
  ta.remove();
}

function importProgram() {
  const input = document.getElementById('importProgram');
  if (!input) { toast('Импорт недоступен в этом браузере'); return; }
  input.value = '';
  input.click();
}

async function handleImportProgram(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const p = parsed && parsed.program ? parsed.program : null;
    if (!p || !Array.isArray(p.days) || !p.days.length) {
      toast('Файл не похож на программу');
      return;
    }
    const s = Store.get();

    const idMap = {};
    (parsed.customExercises || []).forEach(e => {
      if (!e || !e.id || !e.name) return;
      const exists = s.customExercises.some(x => x.id === e.id);
      const id = exists ? ('custom-' + Date.now() + '-' + Math.floor(Math.random() * 1000)) : e.id;
      if (exists) idMap[e.id] = id;
      s.customExercises.push(Object.assign({}, e, { id: id, custom: true }));
    });

    const days = JSON.parse(JSON.stringify(p.days)).map(d => {
      d.ex = (d.ex || [])
        .map(e => ({ id: idMap[e.id] || e.id, sets: e.sets, reps: e.reps }))
        .filter(e => exById(e.id));
      return d;
    }).filter(d => d.ex && d.ex.length);

    if (!days.length) {
      toast('В программе нет упражнений из базы');
      return;
    }

    const entry = {
      id: 'p-' + Date.now(),
      name: String(p.name || 'Импорт программы'),
      days: days,
      progressStep: num(p.progressStep) > 0 ? num(p.progressStep) : 2.5,
      ts: Date.now()
    };
    const list = s.program.saved || (s.program.saved = []);
    if (list.some(x => x.name === entry.name)) entry.name += ' (импорт)';
    list.push(entry);
    Store.save(true);
    closeModal();
    navigate('program');
    toast('Программа «' + entry.name + '» добавлена');
  } catch (e) {
    toast('Не удалось прочитать файл');
  }
}

function setFormat(f) {
  const s = Store.get();
  f = num(f);
  if (!PROGRAM_TEMPLATES[f]) return;
  if (f === s.program.format && !s.program.custom) return;

  const apply = function (cancelActive) {
    s.program.format = f;
    s.program.custom = null;
    if (cancelActive) {
      s.active = null;
      App.openEx = null;
    }
    Store.save(true);
    App.modal = null;
    renderModal();
    render();
    toast('Формат: ' + f + ' ' + plural(f, ['день', 'дня', 'дней']));
  };

  if (s.active) {
    App.pendingConfirm = function () { apply(true); };
    openModal(UI.confirmSheet({
      title: 'Сменить формат?',
      text: 'Активная тренировка будет отменена, потому что дни программы изменятся. История сохранится.' + (s.program.custom ? ' Своя программа будет заменена шаблоном.' : ''),
      label: 'Сменить формат'
    }));
    return;
  }
  if (s.program.custom) {
    App.pendingConfirm = function () { apply(false); };
    openModal(UI.confirmSheet({
      title: 'Сменить формат?',
      text: 'Своя программа будет заменена готовым шаблоном. История сохранится.',
      label: 'Сменить формат'
    }));
    return;
  }
  apply(false);
}

/* ---------- бэкап ---------- */
function exportBackup() {
  const text = Store.exportJSON();
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'sponki-body-' + isoDate(new Date()) + '.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1200);
  toast('Файл резервной копии сохранён');
}

function exportExcel() {
  const s = Store.get();
  const sessions = s.sessions.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.ts || 0) - (b.ts || 0));
  if (!sessions.length) {
    toast('Нет завершённых тренировок');
    return;
  }

  const rows = [['дата', 'тренировка', 'упражнения', 'подход', 'количество(раз)', 'вес(кг)']];
  const merges = [];
  let r = 2;

  sessions.forEach(sn => {
    const blocks = (sn.exercises || []).map(b => ({
      name: (exById(b.id) || {}).name || b.id,
      sets: (b.sets || []).filter(x => x.done)
    })).filter(b => b.sets.length);
    if (!blocks.length) return;

    const wStart = r;
    const d = parseISO(sn.date);
    const dateStr = pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + String(d.getFullYear()).slice(-2);

    blocks.forEach((b, bi) => {
      const eStart = r;
      b.sets.forEach((x, i) => {
        rows.push([
          bi === 0 && i === 0 ? dateStr : '',
          bi === 0 && i === 0 ? (sn.dayTitle || '') : '',
          i === 0 ? b.name : '',
          i + 1,
          num(x.reps) || 0,
          num(x.kg) || 0
        ]);
        r++;
      });
      if (b.sets.length > 1) merges.push('C' + eStart + ':C' + (r - 1));
    });

    const wEnd = r - 1;
    if (wEnd > wStart) {
      merges.push('A' + wStart + ':A' + wEnd);
      merges.push('B' + wStart + ':B' + wEnd);
    }
  });

  const bytes = buildXlsx([
    { name: 'Отчёт', rows: rows, merges: merges }
  ]);
  deliverFile(bytes, 'sponki-body-otchet-' + isoDate(new Date()) + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Отчёт Sponki BODY')
    .then(function (res) {
      if (res === 'shared') toast('Выбери, куда отправить отчёт');
      else if (res === 'downloaded') toast('Файл Excel сохранён в загрузки');
      else toast('Не удалось сохранить файл');
    })
    .catch(function (e) {
      if (e && e.name === 'AbortError') toast('Отправка отменена');
      else toast('Не удалось сохранить файл');
    });
}

function importBackup() {
  const input = document.getElementById('importFile');
  if (!input) { toast('Импорт недоступен в этом браузере'); return; }
  input.value = '';
  input.click();
}

async function handleImportFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const data = parsed && parsed.data ? parsed.data : parsed;
    if (!data || typeof data !== 'object' || !('sessions' in data) && !('profile' in data)) throw new Error('bad');
    App.pendingImport = text;
    App.pendingConfirm = function () {
      try {
        Store.importJSON(text);
        App.screen = 'home';
        history.replaceState(null, '', '#home');
        render();
        toast('Данные восстановлены');
      } catch (e) {
        toast('Не удалось восстановить файл');
      }
    };
    openModal(UI.confirmSheet({
      title: 'Импортировать данные?',
      text: 'Текущие данные на телефоне будут заменены содержимым файла.',
      note: 'Сделай экспорт текущей копии, если хочешь сохранить её.',
      label: 'Импортировать'
    }));
  } catch (e) {
    toast('Это не файл резервной копии');
  }
}

const importFileEl = document.getElementById('importFile');
if (importFileEl) {
  importFileEl.addEventListener('change', function () {
    const file = importFileEl.files && importFileEl.files[0];
    handleImportFile(file);
  });
}

const importProgramEl = document.getElementById('importProgram');
if (importProgramEl) {
  importProgramEl.addEventListener('change', function () {
    const file = importProgramEl.files && importProgramEl.files[0];
    handleImportProgram(file);
  });
}

function askReset() {
  App.pendingConfirm = function () {
    Store.reset();
    App.screen = 'home';
    App.openEx = null;
    App.pendingAlarm = false;
    clearRest();
    releaseScreenAwake();
    App.modal = null;
    history.replaceState(null, '', location.pathname);
    render();
    toast('Все данные удалены');
  };
  openModal(UI.confirmSheet({
    title: 'Удалить все данные?',
    text: 'Профиль, программа, история и замеры исчезнут с этого телефона. Резервную копию можно сделать заранее.',
    label: 'Удалить всё',
    danger: true
  }));
}

function fillDemo() {
  App.pendingConfirm = function () { buildDemo(); };
  openModal(UI.confirmSheet({
    title: 'Заполнить демо-данными?',
    text: 'Текущие профиль, история и замеры будут заменены демонстрационным набором за 6 недель.',
    label: 'Заполнить',
    danger: true
  }));
}

function buildDemo() {
  const s = Store.get();
  const fmt = s.program.format || 4;
  const tpl = PROGRAM_TEMPLATES[fmt] || PROGRAM_TEMPLATES[4];
  const profile = s.profile || {};
  const bodyweight = num(profile.weightKg) || 82;

  s.profile = {
    name: profile.name || 'Алекс',
    sex: profile.sex || 'm',
    weightKg: bodyweight,
    goal: profile.goal || 'muscle',
    experience: profile.experience || 'mid',
    equipment: profile.equipment && profile.equipment.length ? profile.equipment : ['Штанга', 'Гантели', 'Блок', 'Тренажёры', 'Турник']
  };

  const start = addDays(startOfWeek(new Date()), -35);
  const base = {
    'bench-press': 60, 'incline-db': 22, squat: 80, rdl: 70, deadlift: 100,
    'lat-pulldown': 55, pullup: 0, ohp: 35, 'lateral-raise': 8, curl: 12,
    triceps: 25, 'leg-press': 120, plank: 0, crunch: 0
  };
  const best = {};
  const sessions = [];

  for (let w = 0; w < 6; w++) {
    const weekStart = addDays(start, w * 7);
    tpl.days.forEach((day, di) => {
      const date = addDays(weekStart, day.dow - 1);
      if (date > new Date()) return;
      if ((w === 0 && di === tpl.days.length - 1) || (w === 2 && di === 1) || (w === 4 && di === 2)) return;

      const exercises = [];
      const prs = [];
      day.ex.forEach(spec => {
        const ex = exById(spec.id);
        if (!ex) return;
        const b = base[spec.id] || 20;
        const weight = ex.bodyweight ? bodyweight : Math.round((b * (1 + w * 0.025)) / 2.5) * 2.5;
        const sets = [];
        for (let k = 0; k < spec.sets; k++) {
          let reps;
          if (isTimeExercise(ex)) reps = 40 + w * 3;
          else if (ex.bodyweight) reps = /6/.test(spec.reps) ? 7 : 10;
          else reps = parseTargetReps(spec.reps) + (k === spec.sets - 1 ? 1 : 0);
          sets.push({ kg: weight, reps: reps, done: true });
        }
        exercises.push({ id: spec.id, sets });
        if (isTimeExercise(ex)) return;

        const bestSet = sets.reduce((a, x) => {
          if (!a) return x;
          if (x.kg > a.kg) return x;
          if (x.kg === a.kg && x.reps > a.reps) return x;
          return a;
        }, null);
        const prior = best[spec.id];
        if (prior && (weight > prior.kg || (weight === prior.kg && bestSet.reps > prior.reps))) {
          prs.push({ exId: spec.id, kg: weight, reps: bestSet.reps });
        }
        if (!prior || weight > prior.kg || (weight === prior.kg && bestSet.reps > prior.reps)) {
          best[spec.id] = { kg: weight, reps: bestSet.reps };
        }
      });

      sessions.push({
        id: 'demo-' + w + '-' + di,
        date: isoDate(date),
        ts: date.getTime() + 18 * 3600 * 1000,
        dayKey: day.key,
        dayTitle: day.title,
        durationSec: 2700 + w * 90 + di * 120,
        exercises: exercises,
        prs: prs
      });
    });
  }

  sessions.sort((a, b) => a.ts - b.ts);
  s.sessions = sessions.reverse();
  s.measurements = [];
  for (let w = 0; w < 6; w++) {
    const date = addDays(start, w * 7 + 6);
    const weight = Math.round((bodyweight + (w < 3 ? w * 0.3 : 0.9 - (w - 3) * 0.1)) * 10) / 10;
    s.measurements.push({
      id: 'demo-m' + w,
      date: isoDate(date),
      weight: String(weight),
      chest: String(104 + w), waist: String(84 - Math.round(w / 2)),
      hips: '', arm: String(37 + Math.floor(w / 3))
    });
  }
  s.program = { format: fmt, startedAt: isoDate(start), weeks: 12 };
  s.settings.theme = s.settings.theme || 'a';
  s.active = null;
  App.screen = 'home';
  App.openEx = null;
  Store.save(true);
  history.replaceState(null, '', '#home');
  render();
  toast('Демо-данные готовы: 6 недель истории');
}

/* ---------- установка PWA ---------- */
function openInstall() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) { toast('Приложение уже установлено'); return; }
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  openModal(UI.installSheet({ ios: ios, canPrompt: !!App.installEvent }));
}

async function installPrompt() {
  if (!App.installEvent) return;
  const ev = App.installEvent;
  App.installEvent = null;
  ev.prompt();
  try { await ev.userChoice; } catch (e) { /* noop */ }
  closeModal();
}

/* ---------- фильтр библиотеки ---------- */
function filterLibrary() {
  const q = (App.libQuery || '').trim().toLowerCase();
  const f = App.libFilter || 'Все';
  document.querySelectorAll('[data-ex-row]').forEach(row => {
    const ok = (f === 'Все' || row.dataset.muscle === f) && (!q || (row.dataset.hay || '').indexOf(q) >= 0);
    row.hidden = !ok;
  });
}

/* ---------- события ---------- */
function handleAction(action, el) {
  if (action.indexOf('onb-') === 0 && !App.onb) startOnboarding();
  switch (action) {
    case 'start': startWorkout(el.dataset.day); break;
    case 'toggle-ex': toggleExercise(num(el.dataset.idx)); break;
    case 'open-ex': openExercise(el.dataset.ex); break;
    case 'check-set': checkSet(num(el.dataset.ex), num(el.dataset.set)); break;
    case 'add-set': addSet(num(el.dataset.ex)); break;
    case 'finish': askFinish(); break;
    case 'finish-confirm': finishWorkout(); break;
    case 'cancel-workout': cancelWorkout(); break;
    case 'rest-plus':
      if (App.restUntil) {
        App.restUntil += 15000;
        App.restTotal += 15;
        persistRest();
        scheduleRestNotification();
        render({ keepScroll: true });
      }
      break;
    case 'rest-minus':
      if (App.restUntil) {
        App.restUntil -= 15000;
        App.restTotal = Math.max(1, App.restTotal - 15);
        if (App.restUntil <= Date.now()) {
          clearRest();
        } else {
          persistRest();
          scheduleRestNotification();
        }
        render({ keepScroll: true });
      }
      break;
    case 'rest-skip': clearRest(); render({ keepScroll: true }); break;
    case 'add-exercise': openModal(UI.addExerciseSheet()); break;
    case 'replace-ex': openModal(UI.replaceExerciseSheet(num(el.dataset.idx))); break;
    case 'replace-ex-pick': {
      const idx = num(el.dataset.idx);
      const b = Store.get().active && Store.get().active.exercises[idx];
      if (b) {
        b.id = el.dataset.ex;
        Store.save(true);
      }
      closeModal();
      render({ keepScroll: true });
      toast('Упражнение заменено');
      break;
    }
    case 'move-ex-up':
    case 'move-ex-down': {
      const a = Store.get().active;
      const i = num(el.dataset.idx);
      const j = el.dataset.action === 'move-ex-up' ? i - 1 : i + 1;
      if (a && j >= 0 && j < a.exercises.length) {
        const t = a.exercises[i];
        a.exercises[i] = a.exercises[j];
        a.exercises[j] = t;
        if (App.openEx === i) App.openEx = j;
        Store.save(true);
        render({ keepScroll: true });
      }
      break;
    }
    case 'del-ex': {
      const a = Store.get().active;
      const i = num(el.dataset.idx);
      if (a && a.exercises.length > 1) {
        a.exercises.splice(i, 1);
        if (App.openEx >= a.exercises.length) App.openEx = a.exercises.length - 1;
        Store.save(true);
        render({ keepScroll: true });
        toast('Упражнение убрано');
      } else {
        toast('Нельзя убрать единственное упражнение');
      }
      break;
    }
    case 'calendar': App.calMonth = new Date(); openModal(UI.calendarSheet()); break;
    case 'cal-prev':
    case 'cal-next': {
      const cur = App.calMonth ? new Date(App.calMonth) : new Date();
      App.calMonth = new Date(cur.getFullYear(), cur.getMonth() + (el.dataset.action === 'cal-next' ? 1 : -1), 1);
      openModal(UI.calendarSheet());
      break;
    }
    case 'cal-day': {
      const list = sessionsOn(el.dataset.date);
      if (list.length) openSession(list[0].id);
      else toast('В этот день тренировки не было');
      break;
    }
    case 'add-to-workout': addToWorkout(el.dataset.ex); break;
    case 'lib-filter': App.libFilter = el.dataset.muscle || 'Все'; render({ keepScroll: true }); break;
    case 'add-custom': openCustomForm(); break;
    case 'save-custom': saveCustom(); break;
    case 'edit-custom': openCustomForm('edit', exById(el.dataset.ex)); break;
    case 'copy-custom': openCustomForm('copy', exById(el.dataset.ex)); break;
    case 'delete-custom': deleteCustomExercise(el.dataset.ex); break;
    case 'period': App.period = el.dataset.period || 'month'; render({ keepScroll: true }); break;
    case 'history': openHistory(); break;
    case 'open-session': openSession(el.dataset.id); break;
    case 'delete-session': askDeleteSession(el.dataset.id); break;
    case 'edit-session': openSessionEdit(el.dataset.id); break;
    case 'copy-session': copySession(el.dataset.id); break;
    case 'save-session-edit': saveSessionEdit(); break;
    case 'ses-set-add': {
      const b = App.sessionDraft.exercises[num(el.dataset.ex)];
      if (b) b.sets.push({ kg: '', reps: '', done: true });
      openModal(UI.sessionEditSheet(App.sessionDraft));
      break;
    }
    case 'ses-set-del': {
      const b = App.sessionDraft.exercises[num(el.dataset.ex)];
      if (b) b.sets.splice(num(el.dataset.i), 1);
      openModal(UI.sessionEditSheet(App.sessionDraft));
      break;
    }
    case 'measurements': openMeasurements(); break;
    case 'add-measure': openMeasureForm(); break;
    case 'save-measure': saveMeasurement(); break;
    case 'edit-profile': openProfileForm(); break;
    case 'save-profile': saveProfile(); break;
    case 'form-sex':
      App.formDraft.sex = el.dataset.sex || null;
      document.querySelectorAll('[data-action="form-sex"]').forEach(b => b.classList.toggle('active', (b.dataset.sex || '') === (el.dataset.sex || '')));
      break;
    case 'form-goal':
      App.formDraft.goal = el.dataset.goal;
      document.querySelectorAll('[data-action="form-goal"]').forEach(b => b.classList.toggle('sel', b.dataset.goal === el.dataset.goal));
      break;
    case 'rest-settings': openRestSettings(); break;
    case 'set-rest': setRest(el.dataset.sec); break;
    case 'toggle-rest-sound': {
      const s2 = Store.get();
      s2.settings.restSound = !(s2.settings.restSound !== false);
      Store.save(true);
      openModal(UI.restSheet());
      if (s2.settings.restSound) {
        unlockRestAudio();
        restAlarm();
      }
      break;
    }
    case 'set-rest-sound': {
      const s2 = Store.get();
      s2.settings.restSoundStyle = el.dataset.sound || 'triple';
      Store.save(true);
      openModal(UI.restSheet());
      unlockRestAudio();
      restAlarm();
      break;
    }
    case 'toggle-rest-notify': toggleRestNotify(); break;
    case 'toggle-web-notify': toggleWebNotify(); break;
    case 'test-alarm':
      unlockRestAudio();
      restAlarm();
      toast('Это сигнал конца отдыха');
      break;
    case 'add-goal': openGoalForm(null); break;
    case 'edit-goal': openGoalForm(el.dataset.id); break;
    case 'wheel-done': wheelDone(); break;
    case 'wheel-set-reps': {
      const wi = num(el.dataset.ex);
      const wj = num(el.dataset.set);
      const s3 = Store.get();
      const set3 = s3.active && s3.active.exercises[wi] && s3.active.exercises[wi].sets[wj];
      if (!set3) break;
      openWheel('Повторы', REPS_VALUES, set3.reps === '' ? '8' : set3.reps, function (v) {
        const s4 = Store.get();
        const set4 = s4.active && s4.active.exercises[wi] && s4.active.exercises[wi].sets[wj];
        if (set4) {
          set4.reps = v;
          Store.save(true);
        }
        render({ keepScroll: true });
      });
      break;
    }
    case 'wheel-pc': {
      const wdi = num(el.dataset.day);
      const wei = num(el.dataset.i);
      const field = el.dataset.field;
      const e1 = App.programDraft && App.programDraft.days[wdi] && App.programDraft.days[wdi].ex[wei];
      if (!e1) break;
      openWheel(field === 'sets' ? 'Подходы' : 'Повторы', field === 'sets' ? SETS_VALUES : REPS_VALUES, e1[field], function (v) {
        const e2 = App.programDraft.days[wdi].ex[wei];
        if (e2) e2[field] = v;
        persistProgramDraft();
        openModal(UI.pcDaySheet(wdi));
      });
      break;
    }
    case 'wheel-ses': {
      const wbi = num(el.dataset.ex);
      const wsi = num(el.dataset.i);
      const set5 = App.sessionDraft && App.sessionDraft.exercises[wbi] && App.sessionDraft.exercises[wbi].sets[wsi];
      if (!set5) break;
      openWheel('Повторы', REPS_VALUES, set5.reps || '8', function (v) {
        const set6 = App.sessionDraft.exercises[wbi].sets[wsi];
        if (set6) set6.reps = v;
        openModal(UI.sessionEditSheet(App.sessionDraft));
      });
      break;
    }
    case 'goal-type':
      App.goalDraft.type = el.dataset.type;
      openModal(UI.goalFormSheet());
      break;
    case 'save-goal': saveGoal(); break;
    case 'del-goal': deleteGoal(el.dataset.id); break;
    case 'reminders': openReminders(); break;
    case 'reminder-day': toggleReminderDay(num(el.dataset.dow)); break;
    case 'reminder-save': saveReminders(); break;
    case 'reminder-off': disableReminders(); break;
    case 'cycle-theme': cycleTheme(); break;
    case 'theme-picker': openThemePicker(); break;
    case 'set-theme': setTheme(el.dataset.theme); closeModal(); break;
    case 'set-format': setFormat(el.dataset.format); break;
    case 'program-custom-new': openProgramEditor(false); break;
    case 'program-open-editor': openProgramEditor(!!Store.get().program.custom); break;
    case 'program-custom-edit': openProgramEditor(true); break;
    case 'program-custom-del': deleteProgramCustom(); break;
    case 'pc-custom-copy': copyProgramCustom(); break;
    case 'pc-template-copy': copyTemplateToCustom(); break;
    case 'load-program': loadProgram(el.dataset.id); break;
    case 'edit-saved': editSavedProgram(el.dataset.id); break;
    case 'del-saved': deleteSavedProgram(el.dataset.id); break;
    case 'export-saved': exportProgram(el.dataset.id); break;
    case 'export-program': exportProgram(null); break;
    case 'export-share': exportShare(); break;
    case 'export-download': exportDownload(); break;
    case 'export-copy': exportCopy(); break;
    case 'import-program': importProgram(); break;
    case 'pc-day-add': {
      const d = App.programDraft;
      const used = d.days.map(x => x.dow);
      let dow = 1;
      while (used.indexOf(dow) >= 0 && dow < 7) dow++;
      d.days.push({ key: '', title: 'День ' + (d.days.length + 1), dow: dow, focus: '', ex: [] });
      persistProgramDraft();
      openModal(UI.programEditorSheet());
      break;
    }
    case 'pc-day-edit': openModal(UI.pcDaySheet(num(el.dataset.idx))); break;
    case 'pc-day-del': App.programDraft.days.splice(num(el.dataset.idx), 1); persistProgramDraft(); openModal(UI.programEditorSheet()); break;
    case 'pc-day-done': openModal(UI.programEditorSheet()); break;
    case 'pc-day-dow': {
      const idx = num(el.dataset.idx);
      const dow = num(el.dataset.dow);
      const days = App.programDraft.days;
      if (days.some((x, i) => i !== idx && x.dow === dow)) {
        toast('Этот день недели уже занят другим днём');
        break;
      }
      days[idx].dow = dow;
      persistProgramDraft();
      openModal(UI.pcDaySheet(idx));
      break;
    }
    case 'pc-ex-add': App.pcPicked = []; openModal(UI.pcExercisePicker(num(el.dataset.idx))); break;
    case 'pc-ex-pick': {
      const id = el.dataset.ex;
      const list = App.pcPicked || (App.pcPicked = []);
      const i = list.indexOf(id);
      if (i >= 0) list.splice(i, 1); else list.push(id);
      const sel = list.indexOf(id) >= 0;
      el.classList.toggle('sel', sel);
      const check = el.querySelector('.pick-check');
      if (check) check.innerHTML = sel ? ic('check') : '';
      const btn = document.getElementById('pcAddBtn');
      if (btn) btn.textContent = list.length ? 'Добавить (' + list.length + ')' : 'Добавить';
      break;
    }
    case 'pc-ex-add-selected': {
      const idx = num(el.dataset.idx);
      const day = App.programDraft.days[idx];
      const picked = App.pcPicked || [];
      let added = 0;
      picked.forEach(id => {
        if (!day.ex.some(e => e.id === id)) {
          day.ex.push({ id: id, sets: 4, reps: '8–12' });
          added++;
        }
      });
      App.pcPicked = [];
      persistProgramDraft();
      openModal(UI.pcDaySheet(idx));
      toast(added ? 'Добавлено упражнений: ' + added : 'Ничего не выбрано');
      break;
    }
    case 'pc-ex-up':
    case 'pc-ex-down': {
      const day = App.programDraft.days[num(el.dataset.idx)];
      const i = num(el.dataset.i);
      const j = el.dataset.action === 'pc-ex-up' ? i - 1 : i + 1;
      if (day && j >= 0 && j < day.ex.length) {
        const t = day.ex[i];
        day.ex[i] = day.ex[j];
        day.ex[j] = t;
        openModal(UI.pcDaySheet(num(el.dataset.idx)));
      }
      break;
    }
    case 'pc-ex-del': {
      const idx = num(el.dataset.idx);
      App.programDraft.days[idx].ex.splice(num(el.dataset.i), 1);
      persistProgramDraft();
      openModal(UI.pcDaySheet(idx));
      break;
    }
    case 'pc-save': saveProgramCustom(); break;
    case 'pc-draft-clear': clearProgramDraft(); break;
    case 'export': exportBackup(); break;
    case 'export-excel': exportExcel(); break;
    case 'import': importBackup(); break;
    case 'demo': fillDemo(); break;
    case 'reset': askReset(); break;
    case 'install': openInstall(); break;
    case 'install-prompt': installPrompt(); break;
    case 'modal-close': closeModal(); break;
    case 'confirm-do': runConfirm(); break;
    case 'onb-next': onboardingNext(); break;
    case 'onb-back': syncOnboarding(); App.onb.step = Math.max(1, App.onb.step - 1); render(); break;
    case 'onb-skip': completeOnboarding(); break;
    case 'onb-sex': syncOnboarding(); App.onb.data.sex = el.dataset.sex || null; render(); break;
    case 'onb-goal': syncOnboarding(); App.onb.data.goal = el.dataset.goal; render(); break;
    case 'onb-exp': syncOnboarding(); App.onb.data.experience = el.dataset.exp; render(); break;
    case 'onb-days': syncOnboarding(); App.onb.data.days = num(el.dataset.days); render(); break;
    case 'onb-equip': {
      syncOnboarding();
      const name = el.dataset.equip;
      const list = App.onb.data.equipment;
      const idx = list.indexOf(name);
      if (idx >= 0) list.splice(idx, 1); else list.push(name);
      render();
      break;
    }
    default: break;
  }
}

document.addEventListener('click', function (e) {
  const go = e.target.closest('[data-go]');
  if (go) {
    e.preventDefault();
    navigate(go.dataset.go);
    return;
  }
  const act = e.target.closest('[data-action]');
  if (!act || act.disabled) return;
  e.preventDefault();
  handleAction(act.dataset.action, act);
});

document.addEventListener('input', function (e) {
  const t = e.target;
  if (t.matches('[data-set-input]')) {
    syncSetInputs(num(t.dataset.ex), num(t.dataset.set));
    Store.save();
    return;
  }
  if (t.id === 'libSearch') {
    App.libQuery = t.value;
    filterLibrary();
    return;
  }
  if (t.id === 'pickSearch') {
    const q = t.value.trim().toLowerCase();
    document.querySelectorAll('[data-pick-row]').forEach(r => {
      r.hidden = q ? String(r.dataset.hay || '').indexOf(q) < 0 : false;
    });
    return;
  }
  if (t.id === 'onbName' || t.id === 'onbWeight') {
    if (App.onb) App.onb.data[t.id === 'onbName' ? 'name' : 'weightKg'] = t.value;
  }
  if (t.id === 'pcName' && App.programDraft) {
    App.programDraft.name = t.value;
    persistProgramDraft();
  }
  if (t.id === 'pcStep' && App.programDraft) {
    App.programDraft.progressStep = t.value;
    persistProgramDraft();
  }
  if (t.id === 'pcDayTitle' && App.programDraft) {
    const day = App.programDraft.days[num(t.dataset.idx)];
    if (day) {
      day.title = t.value;
      persistProgramDraft();
    }
  }
  if (t.id === 'pcDayFocus' && App.programDraft) {
    const day = App.programDraft.days[num(t.dataset.idx)];
    if (day) {
      day.focus = t.value;
      persistProgramDraft();
    }
  }
  if (t.matches('[data-pc-input]') && App.programDraft) {
    const day = App.programDraft.days[num(t.dataset.day)];
    const e = day && day.ex[num(t.dataset.i)];
    if (e) e[t.dataset.field] = t.value;
  }
  if (t.matches('[data-ses-input]') && App.sessionDraft) {
    const b = App.sessionDraft.exercises[num(t.dataset.ex)];
    const set = b && b.sets[num(t.dataset.i)];
    if (set) set[t.dataset.field] = t.value;
  }
});

document.addEventListener('change', function (e) {
  const t = e.target;
  if (t.matches && t.matches('[data-set-input]')) {
    syncSetInputs(num(t.dataset.ex), num(t.dataset.set));
    Store.save();
    return;
  }
  if (t.matches && t.matches('[data-pc-input]') && App.programDraft) {
    const day = App.programDraft.days[num(t.dataset.day)];
    const ex0 = day && day.ex[num(t.dataset.i)];
    if (ex0) ex0[t.dataset.field] = t.value;
    return;
  }
  if (t.matches && t.matches('[data-ses-input]') && App.sessionDraft) {
    const b = App.sessionDraft.exercises[num(t.dataset.ex)];
    const set0 = b && b.sets[num(t.dataset.i)];
    if (set0) set0[t.dataset.field] = t.value;
    return;
  }
  if (e.target.id === 'exSelect') {
    App.exChart = e.target.value;
    render({ keepScroll: true });
    return;
  }
  if (e.target.id === 'reminderTime') {
    const s = Store.get();
    const r = s.settings.reminder || (s.settings.reminder = { enabled: false, time: '19:00', days: [] });
    if (e.target.value) r.time = e.target.value;
    Store.save(true);
  }
  if (e.target.id === 'progStep') {
    const s = Store.get();
    const v = num(e.target.value);
    const step = v > 0 ? v : 2.5;
    if (s.program.custom) s.program.custom.progressStep = step;
    else s.program.progressStep = step;
    Store.save(true);
    toast('Шаг прогрессии: ' + fmtKg(step) + ' кг');
  }
});

modalEl.addEventListener('click', function (e) {
  if (e.target === modalEl) closeModal();
});

window.addEventListener('popstate', function () {
  App.screen = currentScreen();
  closeModal();
  render();
});

window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  App.installEvent = e;
});

window.addEventListener('appinstalled', function () {
  toast('Приложение установлено');
});

document.addEventListener('visibilitychange', function () {
  if (!document.hidden) tick();
});

function announceAchievements() {
  const res = evaluateAchievements();
  if (res.fresh.length) {
    toast('🏆 Достижение: ' + res.fresh[0].title + (res.fresh.length > 1 ? ' и ещё ' + (res.fresh.length - 1) : ''));
  }
}

/* ---------- Цели ---------- */
function openGoalForm(id) {
  const s = Store.get();
  const g = id ? (s.goals || []).find(x => x.id === id) : null;
  const firstEx = allExercises()[0];
  App.goalDraft = g
    ? JSON.parse(JSON.stringify(g))
    : { id: null, type: 'ex', exId: firstEx ? firstEx.id : '', targetKg: '', date: '' };
  if (!App.goalDraft.type) App.goalDraft.type = 'ex';
  openModal(UI.goalFormSheet());
}

function saveGoal() {
  const s = Store.get();
  const d = App.goalDraft || {};
  const isWeight = d.type === 'weight';
  const exId = isWeight ? null : ((document.getElementById('goalEx') || {}).value || d.exId);
  const target = num((document.getElementById('goalKg') || {}).value);
  const date = (document.getElementById('goalDate') || {}).value || '';
  if (!target) {
    toast('Впиши вес цели');
    return;
  }
  if (!isWeight && !exId) {
    toast('Выбери упражнение');
    return;
  }
  const entry = {
    id: d.id || ('g-' + Date.now()),
    type: isWeight ? 'weight' : 'ex',
    exId: exId,
    targetKg: target,
    date: date,
    ts: d.ts || Date.now()
  };
  const list = s.goals || (s.goals = []);
  const idx = list.findIndex(x => x.id === entry.id);
  if (idx >= 0) list[idx] = entry; else list.push(entry);
  Store.save(true);
  closeModal();
  render({ keepScroll: true });
  toast('Цель сохранена');
  announceAchievements();
}

function deleteGoal(id) {
  const s = Store.get();
  App.pendingConfirm = function () {
    s.goals = (s.goals || []).filter(x => x.id !== id);
    Store.save(true);
    App.modal = null;
    renderModal();
    render({ keepScroll: true });
    toast('Цель удалена');
  };
  openModal(UI.confirmSheet({
    title: 'Удалить цель?',
    text: 'Цель исчезнет из списка. Сам прогресс останется в истории.',
    label: 'Удалить',
    danger: true
  }));
}

/* ---------- экран не гаснет во время тренировки ---------- */
let wakeLock = null;

async function keepScreenAwake() {
  try {
    if (!('wakeLock' in navigator)) return;
    if (document.hidden || !Store.get().active) return;
    if (wakeLock && !wakeLock.released) return;
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', function () { wakeLock = null; });
  } catch (e) { wakeLock = null; }
}

function releaseScreenAwake() {
  try { if (wakeLock && !wakeLock.released) wakeLock.release(); } catch (e) { /* пусто */ }
  wakeLock = null;
}

/* ---------- звук и вибрация отдыха ---------- */
let restAudioCtx = null;

let userGestured = false;

function unlockRestAudio() {
  userGestured = true;
  try {
    if (!restAudioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      restAudioCtx = new Ctx();
    }
    if (restAudioCtx.state === 'suspended') restAudioCtx.resume();
  } catch (e) { /* пусто */ }
}

function restAlarm() {
  const s = Store.get();
  const soundOn = !s.settings || s.settings.restSound !== false;
  const style = (s.settings && s.settings.restSoundStyle) || 'triple';
  try {
    if (navigator.vibrate) navigator.vibrate([400, 120, 400, 120, 400, 120, 700]);
  } catch (e) { /* пусто */ }
  if (!soundOn) return;
  try {
    unlockRestAudio();
    if (!restAudioCtx) return;
    const ctx = restAudioCtx;
    const beep = function (freq, start, dur, vol, type) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      const t0 = ctx.currentTime + start;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.22, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    };
    if (style === 'gong') {
      beep(196, 0, 2.2, 0.3);
      beep(392, 0, 1.7, 0.12);
      beep(587, 0, 1.2, 0.06);
    } else if (style === 'bell') {
      beep(1568, 0, 0.28, 0.24);
      beep(1568, 0.24, 0.28, 0.24);
      beep(1568, 0.48, 0.42, 0.24);
    } else if (style === 'beeps') {
      beep(1200, 0, 0.08, 0.25);
      beep(1200, 0.14, 0.08, 0.25);
      beep(1200, 0.28, 0.08, 0.25);
      beep(1200, 0.42, 0.12, 0.25);
    } else {
      beep(880, 0, 0.2);
      beep(880, 0.3, 0.2);
      beep(660, 0.6, 0.3);
    }
  } catch (e) { /* пусто */ }
}

/* ---------- уведомление об отдыхе в фоне ---------- */
const REST_NOTIF_ID = 9001;

async function requestRestNotifyPermission() {
  const s = Store.get();
  const LN = localNotifications();
  if (!LN || !s.settings || s.settings.restNotify === false) return;
  try {
    const perm = LN.checkPermissions ? await LN.checkPermissions() : null;
    if (perm && (perm.display === 'granted' || perm.display === 'denied')) return;
    await LN.requestPermissions();
  } catch (e) { /* пусто */ }
}

async function prepareRestNotification() {
  await requestRestNotifyPermission();
  if (App.restUntil) await scheduleRestNotification();
}

async function scheduleRestNotification() {
  const s = Store.get();
  const LN = localNotifications();
  if (!LN || !App.restUntil || !s.settings || s.settings.restNotify === false) return;
  /* +2 с запаса: если приложение открыто, таймер отменит уведомление раньше */
  const at = new Date(App.restUntil + 2000);
  if (at.getTime() <= Date.now() + 500) return;
  try {
    const perm = LN.checkPermissions ? await LN.checkPermissions() : null;
    if (!perm || perm.display !== 'granted') return;
    await LN.cancel({ notifications: [{ id: REST_NOTIF_ID }] });
    await LN.schedule({
      notifications: [{
        id: REST_NOTIF_ID,
        title: 'Отдых закончился',
        body: 'Пора на следующий подход',
        schedule: { at: at }
      }]
    });
  } catch (e) { /* пусто */ }
}

async function cancelRestNotification() {
  const LN = localNotifications();
  if (!LN) return;
  try { await LN.cancel({ notifications: [{ id: REST_NOTIF_ID }] }); } catch (e) { /* пусто */ }
}

async function showRestNotification() {
  const s = Store.get();
  if (!s.settings || !s.settings.webNotify) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification('Отдых закончился', {
      body: 'Пора на следующий подход',
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      tag: 'rest-end',
      renotify: true,
      vibrate: [400, 120, 400, 120, 700]
    });
  } catch (e) { /* пусто */ }
}

document.addEventListener('pointerdown', unlockRestAudio, { once: true });
document.addEventListener('click', unlockRestAudio, { once: true });

/* ---------- колесо-барабан ---------- */
const WHEEL_ITEM_H = 38;

function openWheel(title, values, current, onPick) {
  let list = values.slice();
  let idx = list.indexOf(String(current));
  if (idx < 0 && current !== '' && current !== null && current !== undefined) {
    list.unshift(String(current));
    idx = 0;
  }
  if (idx < 0) idx = 0;
  App.wheel = { title: title, values: list, current: idx, onPick: onPick };
  openModal(UI.wheelSheet());
  requestAnimationFrame(function () {
    const col = document.getElementById('wheelCol');
    if (!col) return;
    col.scrollTop = idx * WHEEL_ITEM_H;
    col.addEventListener('scroll', function () {
      const i2 = Math.max(0, Math.min(col.children.length - 1, Math.round(col.scrollTop / WHEEL_ITEM_H)));
      Array.prototype.forEach.call(col.children, function (el, k) {
        el.classList.toggle('active', k === i2);
      });
    }, { passive: true });
  });
}

function wheelDone() {
  const w = App.wheel;
  if (!w) return;
  const col = document.getElementById('wheelCol');
  const idx = col ? Math.max(0, Math.min(w.values.length - 1, Math.round(col.scrollTop / WHEEL_ITEM_H))) : w.current;
  const value = w.values[idx];
  App.wheel = null;
  closeModal();
  if (w.onPick) w.onPick(value);
}

/* ---------- перетаскивание с зажатием ---------- */
let dragState = null;
let dragTimer = null;

function dragRowAt(target) {
  return target && target.closest ? target.closest('[data-drag-row]') : null;
}

function commitDragOrder() {
  const st = dragState;
  dragState = null;
  if (!st || !st.moved) return;
  const rows = Array.prototype.slice.call(st.listEl.querySelectorAll('[data-drag-row]'));
  const order = rows.map(r => num(r.dataset.i));
  if (st.kind === 'pc') {
    const day = App.programDraft.days[st.scope];
    if (day) day.ex = order.map(k => st.snapshot[k]);
    persistProgramDraft();
    openModal(UI.pcDaySheet(st.scope));
  } else {
    const a = Store.get().active;
    if (a) {
      a.exercises = order.map(k => st.snapshot[k]);
      if (App.openEx != null) App.openEx = order.indexOf(App.openEx);
      Store.save(true);
    }
    render({ keepScroll: true });
  }
}

document.addEventListener('pointerdown', function (e) {
  if (e.button) return;
  const row = dragRowAt(e.target);
  if (!row) return;
  if (e.target.closest && e.target.closest('input')) return;
  const startY = e.clientY;
  clearTimeout(dragTimer);
  dragTimer = setTimeout(function () {
    dragState = {
      row: row,
      listEl: row.parentElement,
      kind: row.dataset.dragKind || 'pc',
      scope: num(row.dataset.dragScope),
      snapshot: [],
      moved: false
    };
    const kind = dragState.kind;
    if (kind === 'pc') {
      const day = App.programDraft.days[dragState.scope];
      dragState.snapshot = day ? day.ex.slice() : [];
    } else {
      const a = Store.get().active;
      dragState.snapshot = a ? a.exercises.slice() : [];
    }
    row.classList.add('dragging');
    try { if (userGestured && navigator.vibrate) navigator.vibrate(12); } catch (err) { /* пусто */ }
  }, 280);

  const cancelByMove = function (ev) {
    if (Math.abs(ev.clientY - startY) > 8) {
      clearTimeout(dragTimer);
      document.removeEventListener('pointermove', cancelByMove);
    }
  };
  document.addEventListener('pointermove', cancelByMove);

  const endEarly = function () {
    clearTimeout(dragTimer);
    document.removeEventListener('pointermove', cancelByMove);
    document.removeEventListener('pointerup', endEarly);
    document.removeEventListener('pointercancel', endEarly);
  };
  document.addEventListener('pointerup', endEarly);
  document.addEventListener('pointercancel', endEarly);
});

document.addEventListener('pointermove', function (e) {
  if (!dragState) return;
  e.preventDefault();
  dragState.moved = true;
  const rows = Array.prototype.slice.call(dragState.listEl.querySelectorAll('[data-drag-row]'));
  const y = e.clientY;
  let target = null;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r === dragState.row) continue;
    const rect = r.getBoundingClientRect();
    if (y >= rect.top && y <= rect.bottom) {
      target = r;
      break;
    }
  }
  if (target) {
    const rect = target.getBoundingClientRect();
    const before = y < rect.top + rect.height / 2;
    dragState.listEl.insertBefore(dragState.row, before ? target : target.nextSibling);
  } else {
    const last = rows[rows.length - 1];
    if (last && last !== dragState.row) {
      const rect = last.getBoundingClientRect();
      if (y > rect.bottom) dragState.listEl.appendChild(dragState.row);
    }
    const first = rows[0];
    if (first && first !== dragState.row) {
      const rect = first.getBoundingClientRect();
      if (y < rect.top) dragState.listEl.insertBefore(dragState.row, first);
    }
  }
}, { passive: false });

document.addEventListener('pointerup', function () {
  if (!dragState) return;
  dragState.row.classList.remove('dragging');
  commitDragOrder();
});

document.addEventListener('touchmove', function (e) {
  if (dragState) e.preventDefault();
}, { passive: false });

document.addEventListener('pointercancel', function () {
  if (!dragState) return;
  dragState.row.classList.remove('dragging');
  dragState = null;
});

/* ---------- таймеры ---------- */
function tick() {
  const s = Store.get();
  if (!s.active) return;

  const wo = document.getElementById('woTimer');
  if (wo) wo.textContent = fmtTime((Date.now() - s.active.startedAt) / 1000);

  if (App.restUntil) {
    const left = Math.max(0, Math.ceil((App.restUntil - Date.now()) / 1000));
    const time = document.getElementById('restTime');
    const arc = document.getElementById('restArc');
    const box = document.getElementById('restBox');
    if (time) time.textContent = fmtTime(left);
    if (box) box.classList.toggle('ending', left > 0 && left <= 5);
    if (arc) {
      const frac = Math.max(0, Math.min(1, left / Math.max(1, App.restTotal)));
      arc.style.strokeDashoffset = String((1 - frac) * 100);
    }
    if (left <= 0) {
      const endedHidden = document.hidden;
      App.pendingAlarm = endedHidden;
      clearRest();
      if (endedHidden) showRestNotification();
      else restAlarm();
      if (App.screen === 'workout' && !App.modal) render({ keepScroll: true });
    }
  }
}

document.addEventListener('visibilitychange', function () {
  if (!document.hidden) keepScreenAwake();
  if (!document.hidden && App.pendingAlarm) {
    App.pendingAlarm = false;
    restAlarm();
  }
});

setInterval(tick, 1000);

/* ---------- запуск ---------- */
async function init() {
  await Store.init();
  const savedActive = Store.get().active;
  if (savedActive && savedActive.restUntil) {
    if (savedActive.restUntil > Date.now()) {
      App.restUntil = savedActive.restUntil;
      App.restTotal = savedActive.restTotal || 0;
    } else {
      savedActive.restUntil = 0;
      savedActive.restTotal = 0;
      Store.save(true);
    }
  }
  App.screen = currentScreen();
  if (Store.get().active) keepScreenAwake();
  applyTheme();
  render();
  evaluateAchievements();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* офлайн-кэш не критичен */ });
  }
}

init();
