/* Хранилище: IndexedDB, с резервным localStorage */
const Store = (() => {
  const DB_NAME = 'sponki-body';
  const DB_VERSION = 1;
  const KEY = 'state';
  let db = null;
  let state = null;
  let timer = null;
  let usingMemory = false;

  function defaults() {
    return {
      version: 1,
      profile: null,
      settings: { theme: 'a', restSec: 150, installHint: true, restSound: true, restSoundStyle: 'triple', restNotify: true, webNotify: false, reminder: { enabled: false, time: '19:00', days: [1, 3, 5] } },
      program: { format: 4, startedAt: null, weeks: 12, custom: null, progressStep: 2.5, saved: [], draft: null },
      goals: [],
      achievements: {},
      customExercises: [],
      sessions: [],
      measurements: [],
      active: null
    };
  }

  function merge(base) {
    const d = defaults();
    const s = Object.assign(d, base || {});
    s.settings = Object.assign(defaults().settings, (base && base.settings) || {});
    s.program = Object.assign(defaults().program, (base && base.program) || {});
    s.sessions = Array.isArray(s.sessions) ? s.sessions : [];
    s.measurements = Array.isArray(s.measurements) ? s.measurements : [];
    s.customExercises = Array.isArray(s.customExercises) ? s.customExercises : [];
    s.goals = Array.isArray(s.goals) ? s.goals : [];
    s.achievements = s.achievements && typeof s.achievements === 'object' ? s.achievements : {};
    return s;
  }

  function openDB() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) return resolve(null);
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { return resolve(null); }
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
      setTimeout(() => resolve(null), 2500);
    });
  }

  function idbGet(d) {
    return new Promise((resolve) => {
      const tx = d.transaction('kv', 'readonly');
      const r = tx.objectStore('kv').get(KEY);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => resolve(null);
    });
  }

  function idbPut(d, value) {
    return new Promise((resolve, reject) => {
      const tx = d.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  function readLocal() {
    try {
      const raw = localStorage.getItem('sponki-body');
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function writeLocal(value) {
    try { localStorage.setItem('sponki-body', JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }

  async function init() {
    db = await openDB();
    let loaded = null;
    if (db) loaded = await idbGet(db);
    if (!loaded) loaded = readLocal();
    if (!loaded) usingMemory = true;
    state = merge(loaded);
    return state;
  }

  function get() { return state; }

  function save(immediate) {
    if (!state) return;
    const write = () => {
      const data = JSON.parse(JSON.stringify(state));
      const fallback = () => { if (!writeLocal(data)) usingMemory = true; };
      if (db) idbPut(db, data).catch(fallback);
      else fallback();
    };
    if (immediate) {
      clearTimeout(timer);
      timer = null;
      write();
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(write, 180);
  }

  async function replace(next) {
    state = merge(next);
    save(true);
    return state;
  }

  function reset() {
    state = defaults();
    save(true);
    return state;
  }

  function isMemoryOnly() { return usingMemory; }

  function exportJSON() {
    return JSON.stringify({
      app: 'Sponki.inc — BODY',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state
    }, null, 2);
  }

  function importJSON(text) {
    const parsed = JSON.parse(text);
    const data = parsed && parsed.data ? parsed.data : parsed;
    if (!data || typeof data !== 'object') throw new Error('bad file');
    state = merge(data);
    save(true);
    return state;
  }

  return { init, get, save, replace, reset, exportJSON, importJSON, isMemoryOnly };
})();

function allExercises() {
  return EXERCISES.concat(Store.get().customExercises || []);
}

function exById(id) {
  return allExercises().find(e => e.id === id) || null;
}

function programDays(format) {
  const s = Store.get();
  const custom = s && s.program && s.program.custom;
  if (custom && custom.days && custom.days.length) return custom.days;
  return (PROGRAM_TEMPLATES[format] || PROGRAM_TEMPLATES[4]).days;
}

function dayByKey(key) {
  const fmt = Store.get().program.format;
  return programDays(fmt).find(d => d.key === key) || null;
}
