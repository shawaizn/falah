import { store } from '../store.js';
import { C, esc, badge } from '../ui.js';
import { lantern, lockIcon } from '../art.js';
import { levelScene } from '../levelart.js';
import { tricksFoundSet } from './world.js';

function whereFound(n) {
  for (const sc of C.SCENES) {
    if (sc.highlights.some(h => h.trick === n)) return sc.n;
    if (sc.sideNotes.some(s => s.kind === 'trick' && s.trick === n)) return sc.n;
  }
  return null;
}

export function checkinMessage() {
  const d = store.daysThisWeek();
  return `This week I did my prayer practice on ${d.yes} of 7 days${d.partly ? ` (and ${d.partly} partly)` : ''}. What did you notice about me?`;
}

function ring(value, max, label) {
  const pct = max ? value / max : 0;
  const c = 2 * Math.PI * 20;
  return `<span class="ring" role="img" aria-label="${esc(label)}: ${value} of ${max}">
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="20" class="ring-bg"/><circle cx="24" cy="24" r="20" class="ring-fg" stroke-dasharray="${(pct * c).toFixed(1)} ${c.toFixed(1)}"/></svg>
    <span class="ring-n">${value}<small>/${max}</small></span>
    <span class="ring-l" aria-hidden="true">${esc(label)}</span>
  </span>`;
}

// Journey: one screen. Four rings, the nine levels as a grid, and the seven tricks.
export function journeyView() {
  const done = store.completedCount();
  const found = tricksFoundSet();
  const days = store.daysThisWeek();

  const tiles = C.SCENES.map(sc => {
    const open = store.isUnlocked(sc.n);
    const lit = store.lanterns(sc.n);
    const inner = `${levelScene(sc.n, 'still')}<span class="tile-shade" aria-hidden="true"></span>
      <span class="tile-num">${sc.n}</span>
      ${open ? `<span class="tile-lanterns" aria-hidden="true">${lit.map(l => lantern(l)).join('')}</span>` : `<span class="tile-lock" aria-hidden="true">${lockIcon()}</span>`}`;
    const label = `Level ${sc.n}: ${sc.title}. ${open ? `${lit.filter(Boolean).length} of 3 lanterns` : 'Locked'}.`;
    return `<li>${open
      ? `<a class="level-tile" href="#/level/${sc.n}" aria-label="${esc(label)}" title="${esc(sc.title)}">${inner}</a>`
      : `<span class="level-tile locked" role="img" aria-label="${esc(label)}">${inner}</span>`}</li>`;
  }).join('');

  return `<div class="view view-journey fit">
    <header class="page-bar">
      <div><p class="eyebrow">Your progress</p><h1 class="h1 page-title">Journey</h1></div>
      <button type="button" class="btn btn-gold btn-sm" data-act="share-sheet">Share your week</button>
    </header>
    <div class="rings">
      ${ring(done, 9, 'Levels')}
      ${ring(store.totalLanterns(), 27, 'Lanterns')}
      ${ring(found.size, 7, 'Tricks')}
      ${ring(days.yes, 7, 'Days')}
    </div>
    <section class="level-grid-wrap" aria-labelledby="lv-title">
      <h2 id="lv-title" class="strip-title">Levels</h2>
      <ol class="level-grid" role="list">${tiles}</ol>
    </section>
    <button type="button" class="tricks-bar" data-act="tricks-sheet">
      <span class="strip-title">The seven tricks</span>
      <span class="trick-chips" aria-hidden="true">${C.TRICKS.map(t => `<span class="tchip ${found.has(t.n) ? 'found' : ''}">${found.has(t.n) ? t.n : '?'}</span>`).join('')}</span>
      <span class="visually-hidden">${found.size} of 7 found. Open the list.</span>
    </button>
  </div>`;
}

export function tricksSheet() {
  const found = tricksFoundSet();
  return `<h2 id="tricks-title" class="h2">The seven tricks</h2>
    <p class="muted">Each one is revealed as you finish the level where it appears.</p>
    <ul class="trick-collection" role="list">
      ${C.TRICKS.map(t => {
        const got = found.has(t.n);
        return `<li class="trick-slot ${got ? 'found' : ''}"><span class="ts-n">${got ? t.n : '?'}</span><span class="ts-name">${got ? esc(t.name) : `Found in level ${whereFound(t.n)}`}</span></li>`;
      }).join('')}
    </ul>
    ${badge({})}`;
}

export function shareSheet() {
  return `<h2 id="share-title" class="h2">Share your week</h2>
    <p>Send one person you trust a short message with your numbers. You talk outside the app. Nothing about them is stored here.</p>
    <blockquote class="share-preview">${esc(checkinMessage())}</blockquote>
    ${badge({})}
    <div class="tm-buttons" style="margin-top:1rem">
      <button type="button" class="btn btn-gold" data-act="share">Share…</button>
      <button type="button" class="btn btn-ghost" data-act="copy">Copy message</button>
    </div>`;
}

let confirmDelete = false;
export function setConfirmDelete(v) { confirmDelete = v; }

export function settingsView() {
  return `<div class="view view-settings fit">
    <header class="page-bar">
      <div><p class="eyebrow">Settings</p><h1 class="h1 page-title">Your data</h1></div>
    </header>
    <section class="panel" aria-labelledby="d-title">
      <h2 id="d-title" class="h3">Export or delete</h2>
      <p class="muted">Everything stays on this device. Nothing is sent anywhere.</p>
      <div class="tm-buttons">
        <button type="button" class="btn btn-ghost" data-act="export">Export my data</button>
        ${confirmDelete ? '' : '<button type="button" class="btn btn-ghost danger" data-act="delete-ask">Delete my data</button>'}
      </div>
      ${confirmDelete ? `<div class="confirm" role="alert">
        <p><strong>Delete everything Steward has saved on this device?</strong> This cannot be undone.</p>
        <div class="tm-buttons"><button type="button" class="btn btn-gold" data-act="delete-yes">Yes, delete it</button><button type="button" class="btn btn-ghost" data-act="delete-no">Cancel</button></div>
      </div>` : ''}
    </section>
    <section class="panel" aria-labelledby="a-title">
      <h2 id="a-title" class="h3">About the content</h2>
      <p>Steward ${esc(C.version)} · ${esc(C.date)}. ${esc(C.status)}</p>
      <p class="meta">Quran text: Sahih International. Hadith text: sunnah.com. Unchecked wording shows "Text pending". Videos are links to the page that hosts them. Fonts: Fraunces and Inter (SIL Open Font License).</p>
      ${badge({})}
    </section>
  </div>`;
}
