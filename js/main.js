/* Steward: router, events and start-up. */
import { store } from './store.js';
import { C, announce, download } from './ui.js';
import { homeView } from './views/home.js';
import { worldView } from './views/world.js';
import { levelView, stepsFor } from './views/level.js';
import { practiceView, practiceFlash } from './views/practice.js';
import { journeyView, settingsView, setConfirmDelete, checkinMessage } from './views/journey.js';

const app = document.getElementById('app');
let lastHash = null;

function parse() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { parts, query: new URLSearchParams(query || '') };
}

function render(opts = {}) {
  const { parts } = parse();
  const [name, a, b] = parts;
  let html = null;
  let section = 'worlds';
  let immersive = false;

  switch (name) {
    case 'world': html = worldView(a); break;
    case 'level': html = levelView(a, b); immersive = true; break;
    case 'practice': html = practiceView(); section = 'practice'; break;
    case 'journey': html = journeyView(); section = 'journey'; break;
    case 'settings': html = settingsView(); section = 'settings'; break;
    default: html = homeView();
  }
  if (html == null) html = homeView();

  document.body.classList.toggle('immersive', immersive);
  if (immersive) app.removeAttribute('role'); else app.setAttribute('role', 'main');
  app.innerHTML = html;

  document.querySelectorAll('[data-nav]').forEach(el => {
    if (el.dataset.nav === section && !immersive) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });

  const h1 = app.querySelector('h1');
  document.title = (h1 && h1.textContent.trim() ? h1.textContent.trim() + ' · ' : '') + 'Steward';

  const hash = location.hash;
  if (opts.focus) {
    const f = app.querySelector(opts.focus);
    if (f) { if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: false }); }
  } else if (lastHash !== null && lastHash !== hash) {
    window.scrollTo(0, 0);
    const target = app.querySelector('#stage') || app.querySelector('h1');
    if (target) { if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
  }
  lastHash = hash;
}

window.addEventListener('hashchange', () => { setConfirmDelete(false); render(); });

// Lanterns are lit when he moves on from the story and the verses.
document.addEventListener('click', e => {
  const markLink = e.target.closest('a[data-mark]');
  if (markLink) {
    const n = markLink.dataset.level;
    const what = markLink.dataset.mark;
    store.update(s => { s.levels[n] = Object.assign({}, s.levels[n], { [what]: true }); });
  }

  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  if (act === 'mission' || act === 'mission-pick') {
    const n = el.dataset.level;
    const value = act === 'mission-pick' ? 'done' : el.dataset.value;
    store.update(s => {
      const l = Object.assign({}, s.levels[n]);
      if (act === 'mission-pick') l.choice = el.dataset.value;
      if (value === 'done') { l.mission = 'done'; l.missionAt = new Date().toISOString(); store.markFirstAction(); }
      else if (l.mission !== 'done') l.mission = 'later';
      if (!l.completedAt) l.completedAt = new Date().toISOString();
      s.levels[n] = l;
    });
    location.hash = `#/level/${n}/done`;
    return;
  }

  if (act === 'practice') {
    store.logPractice(el.dataset.value);
    practiceFlash.value = el.dataset.value;
    render({ focus: '#flash' });
    announce(el.dataset.value === 'no' ? 'The way back is shown.' : 'Saved.');
    return;
  }

  if (act === 'rung') {
    const to = parseInt(el.dataset.value, 10);
    const reason = el.dataset.reason;
    store.setRung(to, reason);
    const { query } = parse();
    if (query.get('from') === '9') {
      // Level 9's mission: choose the practice.
      location.hash = `#/level/9/${stepsFor(C.SCENES[8]).length - 1}`;
      return;
    }
    render({ focus: '.today-mission h2' });
    announce(`You are on rung ${to}.`);
    return;
  }

  if (act === 'share' || act === 'copy') {
    const text = checkinMessage();
    if (act === 'share' && navigator.share) {
      navigator.share({ text }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => { el.textContent = 'Copied'; announce('Copied.'); }).catch(() => {});
    }
    return;
  }

  if (act === 'export') {
    const d = new Date();
    download(`steward-data-${d.toISOString().slice(0, 10)}.json`, store.exportJSON(), 'application/json');
    return;
  }
  if (act === 'delete-ask') { setConfirmDelete(true); render({ focus: '[data-act="delete-yes"]' }); return; }
  if (act === 'delete-no') { setConfirmDelete(false); render({ focus: '[data-act="delete-ask"]' }); return; }
  if (act === 'delete-yes') {
    store.wipe();
    setConfirmDelete(false);
    location.hash = '#/';
    announce('Your data has been deleted.');
  }
});

// Arrow keys move through a level.
document.addEventListener('keydown', e => {
  if (!document.body.classList.contains('immersive')) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
  if (e.key === 'ArrowRight') { const a = app.querySelector('[data-key="next"]'); if (a) { e.preventDefault(); a.click(); } }
  if (e.key === 'ArrowLeft') { const a = app.querySelector('[data-key="prev"]'); if (a) { e.preventDefault(); a.click(); } }
  if (e.key === 'Escape') { location.hash = '#/world/myself'; }
});

render();

if (!navigator.share) document.documentElement.classList.add('no-share');

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}

// For tests only: a read-only copy of the state.
window.__steward = { state: () => JSON.parse(JSON.stringify(store.state)) };
