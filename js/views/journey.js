import { store } from '../store.js';
import { C, esc, badge, progressBar } from '../ui.js';
import { emblem, lantern, lockIcon, checkIcon } from '../art.js';
import { levelScene } from '../levelart.js';

export function tricksFound() {
  const found = new Map(); // trick number -> level
  C.SCENES.forEach(sc => {
    if (!store.isComplete(sc.n)) return;
    sc.highlights.forEach(h => h.trick && found.set(h.trick, sc.n));
    sc.sideNotes.forEach(s => s.kind === 'trick' && found.set(s.trick, sc.n));
  });
  return found;
}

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

export function journeyView() {
  const done = store.completedCount();
  const lanterns = store.totalLanterns();
  const found = tricksFound();
  const days = store.daysThisWeek();

  const stats = `
  <div class="stat-cards">
    <div class="stat-card"><span class="sc-n">${done}<small>/9</small></span><span class="sc-l">Levels complete</span>${progressBar(done, 9, 'Levels complete')}</div>
    <div class="stat-card"><span class="sc-n">${lanterns}<small>/27</small></span><span class="sc-l">Lanterns lit</span>${progressBar(lanterns, 27, 'Lanterns lit')}</div>
    <div class="stat-card"><span class="sc-n">${found.size}<small>/7</small></span><span class="sc-l">Tricks found</span>${progressBar(found.size, 7, 'Tricks found')}</div>
    <div class="stat-card"><span class="sc-n">${days.yes}<small>/7</small></span><span class="sc-l">Practice days this week</span>${progressBar(days.yes, 7, 'Practice days')}</div>
  </div>`;

  const levels = `
  <section class="section" aria-labelledby="lv-title">
    <h2 id="lv-title" class="h2">Levels</h2>
    <ol class="level-rows" role="list">
      ${C.SCENES.map(sc => {
        const open = store.isUnlocked(sc.n);
        const lit = store.lanterns(sc.n);
        const complete = store.isComplete(sc.n);
        return `<li class="level-row ${open ? '' : 'locked'}">
          <span class="lr-art">${levelScene(sc.n, 'still')}<span class="lr-emblem">${emblem(sc.n, 40)}</span></span>
          <span class="lr-text"><span class="lr-num">Level ${sc.n}</span><span class="lr-title">${esc(sc.title)}</span></span>
          <span class="lr-lanterns" aria-label="${lit.filter(Boolean).length} of 3 lanterns">${lit.map(l => lantern(l)).join('')}</span>
          ${open ? `<a class="btn btn-ghost btn-sm" href="#/level/${sc.n}">${complete ? 'Replay' : 'Play'}<span class="visually-hidden"> level ${sc.n}</span></a>` : `<span class="lr-lock">${lockIcon()}<span class="visually-hidden">Locked</span></span>`}
        </li>`;
      }).join('')}
    </ol>
  </section>`;

  const tricks = `
  <section class="section" aria-labelledby="tr-title">
    <h2 id="tr-title" class="h2">The seven tricks</h2>
    <p class="section-sub">Each one is revealed as you finish the level where it appears.</p>
    <ul class="trick-collection" role="list">
      ${C.TRICKS.map(t => {
        const got = found.has(t.n);
        return `<li class="trick-slot ${got ? 'found' : ''}">
          <span class="ts-n">${got ? t.n : '?'}</span>
          <span class="ts-name">${got ? esc(t.name) : `Found in level ${whereFound(t.n)}`}</span>
        </li>`;
      }).join('')}
    </ul>
    ${badge({})}
  </section>`;

  const partner = `
  <section class="section partner-card" aria-labelledby="pa-title">
    <div>
      <h2 id="pa-title" class="h2">Share your week</h2>
      <p>Send one person you trust a short message with your numbers. You talk outside the app. Nothing about them is stored here.</p>
      <blockquote class="share-preview" id="share-text">${esc(checkinMessage())}</blockquote>
      ${badge({})}
    </div>
    <div class="share-actions">
      <button type="button" class="btn btn-gold" data-act="share">Share…</button>
      <button type="button" class="btn btn-ghost" data-act="copy">Copy message</button>
    </div>
  </section>`;

  return `<div class="view view-journey">
    <header class="page-head"><div class="container">
      <p class="eyebrow">Your progress</p>
      <h1 class="display">Journey</h1>
      <p class="banner-lead">What you have done so far. Success is what you do away from the screen.</p>
    </div></header>
    <div class="container">${stats}${levels}${tricks}${partner}</div>
  </div>`;
}

let confirmDelete = false;
export function setConfirmDelete(v) { confirmDelete = v; }

export function settingsView() {
  return `<div class="view view-settings">
    <header class="page-head"><div class="container narrow">
      <p class="eyebrow">Settings</p>
      <h1 class="display">Your data</h1>
      <p class="banner-lead">Everything stays on this device. Nothing is sent anywhere.</p>
    </div></header>
    <div class="container narrow">
      <section class="panel" aria-labelledby="d-title">
        <h2 id="d-title" class="h3">Export or delete</h2>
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
        <p>Quran text is the Sahih International translation. Hadith text is from sunnah.com. Where wording has not been checked, the app shows the reference and "Text pending".</p>
        <p class="meta">Videos are links to the creator's page or the site that hosts them. Nothing is copied. Fonts: Fraunces and Inter (SIL Open Font License).</p>
        ${badge({})}
      </section>
    </div>
  </div>`;
}
