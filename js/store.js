/* Steward: all state lives on this device, in localStorage. */

const KEY = 'steward.v2';
const DAY = 864e5;

function fresh() {
  return {
    version: 2,
    firstOpen: new Date().toISOString(),
    firstActionDone: null,
    levels: {},        // { [n]: { story, verses, trick, codex, mission: 'done'|'later'|null, completedAt, lastStep } }
    rung: null,
    rungHistory: [],   // { from, to, ts, reason }
    practice: [],      // { ts, rung, done: 'yes'|'partly'|'no' }
    seenIntro: false
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return Object.assign(fresh(), JSON.parse(raw));
  } catch (e) {
    return null;
  }
}

let S = load();
const listeners = new Set();

if (!S) { S = fresh(); persist(); }

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked */ }
}

function emit() { listeners.forEach(fn => fn(S)); }

export const store = {
  get state() { return S; },

  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  update(mutator) {
    mutator(S);
    persist();
    emit();
  },

  markFirstAction() {
    if (!S.firstActionDone) S.firstActionDone = new Date().toISOString();
  },

  // ---- Levels ----
  level(n) { return S.levels[n] || {}; },

  isUnlocked(n) {
    if (n === 1) return true;
    return !!(S.levels[n - 1] && S.levels[n - 1].completedAt);
  },

  isComplete(n) { return !!(S.levels[n] && S.levels[n].completedAt); },

  lanterns(n) {
    const l = S.levels[n] || {};
    return [!!l.story, !!l.verses, l.mission === 'done'];
  },

  totalLanterns() {
    let t = 0;
    for (let n = 1; n <= 9; n++) t += this.lanterns(n).filter(Boolean).length;
    return t;
  },

  completedCount() {
    let c = 0;
    for (let n = 1; n <= 9; n++) if (this.isComplete(n)) c++;
    return c;
  },

  nextLevel() {
    for (let n = 1; n <= 9; n++) if (!this.isComplete(n)) return n;
    return null;
  },

  // ---- Practice ----
  setRung(to, reason) {
    this.update(s => {
      if (s.rung === to) return;
      s.rungHistory.push({ from: s.rung, to, ts: new Date().toISOString(), reason });
      s.rung = to;
    });
  },

  logPractice(done) {
    this.update(s => {
      s.practice.push({ ts: new Date().toISOString(), rung: s.rung, done });
      if (done !== 'no') this.markFirstAction();
    });
  },

  todayEntry() {
    const k = dayKey(new Date());
    const today = S.practice.filter(p => dayKey(new Date(p.ts)) === k);
    return today.length ? today[today.length - 1] : null;
  },

  // Last 7 days, oldest first: [{ date, done }]
  week() {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * DAY);
      const k = dayKey(d);
      const entries = S.practice.filter(p => dayKey(new Date(p.ts)) === k);
      let done = null;
      if (entries.some(e => e.done === 'yes')) done = 'yes';
      else if (entries.some(e => e.done === 'partly')) done = 'partly';
      else if (entries.length) done = 'no';
      out.push({ date: d, done });
    }
    return out;
  },

  daysThisWeek() {
    const w = this.week();
    return { yes: w.filter(d => d.done === 'yes').length, partly: w.filter(d => d.done === 'partly').length };
  },

  // ---- Your data ----
  exportJSON() {
    const first = new Date(S.firstOpen).getTime();
    const act = S.firstActionDone ? new Date(S.firstActionDone).getTime() : null;
    return JSON.stringify({
      app: 'Steward',
      exportedAt: new Date().toISOString(),
      timeToFirstActionSeconds: act ? Math.round((act - first) / 1000) : null,
      data: S
    }, null, 2);
  },

  wipe() {
    localStorage.removeItem(KEY);
    localStorage.removeItem('steward.v1'); // data from the first version
    S = fresh();
    persist();
    emit();
  }
};

export function dayKey(d) {
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
