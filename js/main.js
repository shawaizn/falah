/* Steward: router, events and start-up. */
import { store } from './store.js';
import { C, announce, download } from './ui.js';
import { openSheet, closeSheet, sheetOpen, initDecks, deckStep, deckAtEnd } from './sheet.js';
import { homeView } from './views/home.js';
import { worldView, mountWorld, aboutModuleSheet } from './views/world.js';
import { levelView, stepsFor } from './views/level.js';
import { practiceView, ladderSheet, practiceResult } from './views/practice.js';
import { journeyView, settingsView, setConfirmDelete, checkinMessage, tricksSheet, shareSheet } from './views/journey.js';

const app = document.getElementById('app');
let lastHash = null;

function parse() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { parts, query: new URLSearchParams(query || '') };
}

function focusEl(el) {
  if (!el) return;
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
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
  initDecks(app);
  if (name === 'world') mountWorld(app);

  document.querySelectorAll('[data-nav]').forEach(el => {
    if (el.dataset.nav === section && !immersive) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });

  const h1 = app.querySelector('h1:not(.visually-hidden)') || app.querySelector('h1');
  document.title = (name && h1 && h1.textContent.trim() ? h1.textContent.trim() + ' · ' : '') + 'Steward';

  const hash = location.hash;
  if (opts.focus) {
    focusEl(app.querySelector(opts.focus));
  } else if (lastHash !== null && lastHash !== hash) {
    app.scrollTop = 0;
    focusEl(app.querySelector('#stage') || app.querySelector('h1'));
  }
  lastHash = hash;
}

window.addEventListener('hashchange', () => { setConfirmDelete(false); closeSheet(); render(); });

// The first deck on the stage, if it still has cards to show.
function stageDeckWithMore() {
  const d = app.querySelector('.stage [data-deck]');
  return d && !deckAtEnd(d) ? d : null;
}

document.addEventListener('click', e => {
  // "Next" in a level first moves through the cards of a deck, then to the next step.
  const nextLink = e.target.closest('a[data-key="next"]');
  if (nextLink && !nextLink.closest('.intro')) {
    const d = stageDeckWithMore();
    if (d) { e.preventDefault(); deckStep(d, 1); return; }
  }

  // Lanterns are lit when he moves on from the story and the verses.
  const markLink = e.target.closest('a[data-mark]');
  if (markLink) {
    const n = markLink.dataset.level;
    const what = markLink.dataset.mark;
    store.update(s => { s.levels[n] = Object.assign({}, s.levels[n], { [what]: true }); });
  }

  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  switch (act) {
    case 'mission':
    case 'mission-pick': {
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

    case 'practice': {
      const v = el.dataset.value;
      store.logPractice(v);
      render();
      const dlg = openSheet(practiceResult(v), v === 'no' ? 'wb-title' : 'cel-title');
      focusEl(dlg.querySelector('#flash'));
      announce(v === 'no' ? 'The way back is shown.' : 'Saved.');
      return;
    }

    case 'rung': {
      const to = parseInt(el.dataset.value, 10);
      store.setRung(to, el.dataset.reason);
      closeSheet();
      if (parse().query.get('from') === '9') {
        // Level 9's mission: choose the practice.
        location.hash = `#/level/9/${stepsFor(C.SCENES[8]).length - 1}`;
        return;
      }
      render({ focus: '.today-mission h2' });
      announce(`You are on rung ${to}.`);
      return;
    }

    case 'ladder': openSheet(ladderSheet(), 'ladder-title'); return;
    case 'about-module': openSheet(aboutModuleSheet(), 'about-title'); return;
    case 'tricks-sheet': openSheet(tricksSheet(), 'tricks-title'); return;
    case 'share-sheet': openSheet(shareSheet(), 'share-title'); return;

    case 'map-scroll': {
      const sc = app.querySelector('[data-map]');
      if (sc) sc.scrollBy({ left: +el.dataset.dir * sc.clientWidth * 0.7, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }

    case 'share':
    case 'copy': {
      const text = checkinMessage();
      if (act === 'share' && navigator.share) navigator.share({ text }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { el.textContent = 'Copied'; announce('Copied.'); }).catch(() => {});
      return;
    }

    case 'export': {
      const d = new Date();
      download(`steward-data-${d.toISOString().slice(0, 10)}.json`, store.exportJSON(), 'application/json');
      return;
    }
    case 'delete-ask': setConfirmDelete(true); render({ focus: '[data-act="delete-yes"]' }); return;
    case 'delete-no': setConfirmDelete(false); render({ focus: '[data-act="delete-ask"]' }); return;
    case 'delete-yes':
      store.wipe();
      setConfirmDelete(false);
      location.hash = '#/';
      announce('Your data has been deleted.');
      return;
  }
});

// Arrow keys move through a level: first through a deck's cards, then to the next step.
document.addEventListener('keydown', e => {
  if (sheetOpen()) return;              // the sheet handles its own keys; Escape closes it
  if (!document.body.classList.contains('immersive')) return;
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.key === 'ArrowRight') {
    const d = stageDeckWithMore();
    if (d) { e.preventDefault(); deckStep(d, 1); return; }
    const a = app.querySelector('[data-key="next"]');
    if (a) { e.preventDefault(); a.click(); }
  }
  if (e.key === 'ArrowLeft') {
    const d = app.querySelector('.stage [data-deck]');
    if (d && deckStep(d, -1)) { e.preventDefault(); return; }
    const a = app.querySelector('[data-key="prev"]');
    if (a) { e.preventDefault(); a.click(); }
  }
  if (e.key === 'Escape') location.hash = '#/world/myself';
});

render();

if (!navigator.share) document.documentElement.classList.add('no-share');

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}

// For tests only: a read-only copy of the state.
window.__steward = { state: () => JSON.parse(JSON.stringify(store.state)) };
