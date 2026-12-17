import { store } from '../store.js';
import { C, esc, progressBar, WORLD_INFO } from '../ui.js';
import { worldScene, emblem, lockIcon, playIcon, lantern, checkIcon } from '../art.js';
import { levelScene } from '../levelart.js';

// Home: one screen. The next level, the worlds, and today's practice.
export function homeView() {
  const next = store.nextLevel();
  const done = store.completedCount();
  const started = Object.keys(store.state.levels).length > 0;
  const n = next || 9;
  const lvl = C.SCENES[n - 1];
  const lit = next ? store.lanterns(next) : [true, true, true];

  const play = `
  <a class="play-card next-card" href="${next ? `#/level/${next}` : '#/practice'}" aria-describedby="play-sub">
    <span class="play-art" aria-hidden="true">${levelScene(n)}</span>
    <span class="play-shade" aria-hidden="true"></span>
    <span class="play-body">
      <span class="eyebrow">${next ? `${started ? 'Continue' : 'Your first level'} · Level ${n} of 9` : 'Module 1 complete'}</span>
      <span class="play-title">${next ? esc(lvl.title) : 'Keep going with your daily practice'}</span>
      <span class="play-sub" id="play-sub">${started
        ? `World 3 · Myself · ${done} of 9 levels done`
        : 'Short levels built on the Quran and hadith. Each one ends with one thing to do today.'}</span>
      <span class="play-row">
        <span class="btn btn-gold play-btn">${playIcon()} ${next ? (started ? 'Continue' : 'Play level 1') : 'Practice'}</span>
        ${next ? `<span class="play-lanterns" aria-label="${lit.filter(Boolean).length} of 3 lanterns lit">${lit.map(l => lantern(l)).join('')}</span>` : ''}
      </span>
      ${progressBar(done, 9, 'Module 1 progress')}
    </span>
    <span class="play-emblem" aria-hidden="true">${emblem(next ? n : 'practice', 64)}</span>
  </a>`;

  const worlds = `
  <section class="home-worlds" aria-labelledby="worlds-title">
    <h2 id="worlds-title" class="strip-title">Worlds</h2>
    <ul class="world-row" role="list">
      ${WORLD_INFO.map((w, i) => {
        const inner = `${worldScene(w.scene)}<span class="world-shade" aria-hidden="true"></span>
          <span class="world-meta"><span class="world-title">${esc(w.title)}</span>
          ${w.open ? `<span class="world-line">${store.completedCount()}/9 levels</span>` : `<span class="world-soon">${lockIcon()} Soon</span>`}</span>`;
        return `<li>${w.open
          ? `<a class="world-tile" href="#/world/${w.id}" aria-label="World ${i + 1}: ${esc(w.title)}, ${esc(w.line)}">${inner}</a>`
          : `<div class="world-tile locked" role="img" aria-label="World ${i + 1}: ${esc(w.title)}, coming soon">${inner}</div>`}</li>`;
      }).join('')}
    </ul>
  </section>`;

  const rung = store.state.rung ? C.LADDER.find(r => r.rung === store.state.rung) : null;
  const today = store.todayEntry();
  const practice = `
  <a class="practice-bar" href="#/practice">
    <span class="pb-emblem" aria-hidden="true">${emblem('practice', 44)}</span>
    <span class="pb-text">
      <span class="pb-kicker">Daily practice${rung ? ` · rung ${rung.rung} of 6` : ''}</span>
      <span class="pb-title">${rung ? esc(rung.action) : 'Find your rung on the prayer ladder'}</span>
    </span>
    <span class="pb-status ${today ? 'done' : ''}">${today ? `${checkIcon()} Today` : (rung ? 'Check in' : 'Start')}</span>
  </a>`;

  return `<div class="view view-home fit">
    <h1 class="visually-hidden">Steward</h1>
    ${play}
    <div class="home-side">${worlds}${practice}</div>
  </div>`;
}
