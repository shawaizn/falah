import { store } from '../store.js';
import { C, esc, progressBar, WORLD_INFO } from '../ui.js';
import { worldScene, emblem, lockIcon, playIcon, lantern } from '../art.js';

export function homeView() {
  const next = store.nextLevel();
  const done = store.completedCount();
  const started = done > 0 || Object.keys(store.state.levels).length > 0;
  const lvl = next ? C.SCENES[next - 1] : null;

  const hero = `
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-bg" aria-hidden="true">${worldScene('myself')}</div>
    <div class="hero-inner">
      <p class="eyebrow">${started ? 'Continue your journey' : 'Your journey starts here'}</p>
      <h1 id="hero-title" class="display">${started ? 'Welcome back.' : 'Learn it. Then live it.'}</h1>
      <p class="hero-lead">${started
        ? 'One level at a time. Each one ends with something to do in the real world.'
        : 'Short levels built on the Quran and hadith. Each one ends with one thing to do today, away from the screen.'}</p>

      ${lvl ? `
      <a class="next-card" href="#/level/${next}">
        <span class="next-emblem">${emblem(next, 84)}</span>
        <span class="next-text">
          <span class="next-kicker">Level ${next} of 9 · Myself</span>
          <span class="next-title">${esc(lvl.title)}</span>
          <span class="next-progress">${progressBar(done, 9, 'Module 1 progress')}<span class="next-count">${done} of 9 complete</span></span>
        </span>
        <span class="btn btn-gold next-go">${playIcon()} ${started ? 'Continue' : 'Start level 1'}</span>
      </a>` : `
      <a class="next-card" href="#/practice">
        <span class="next-emblem">${emblem('practice', 84)}</span>
        <span class="next-text">
          <span class="next-kicker">Module 1 complete</span>
          <span class="next-title">Keep going with your daily practice</span>
        </span>
        <span class="btn btn-gold next-go">${playIcon()} Practice</span>
      </a>`}
    </div>
  </section>`;

  const worlds = `
  <section class="section" aria-labelledby="worlds-title">
    <div class="section-head">
      <h2 id="worlds-title" class="h2">Worlds</h2>
      <p class="section-sub">Your responsibilities, in three groups: Allah, yourself and other people.</p>
    </div>
    <ul class="world-grid" role="list">
      ${WORLD_INFO.map((w, i) => w.open ? `
        <li>
          <a class="world-card" href="#/world/${w.id}" style="--i:${i}">
            ${worldScene(w.scene)}
            <span class="world-shade" aria-hidden="true"></span>
            <span class="world-meta">
              <span class="world-num">World ${i + 1}</span>
              <span class="world-title">${esc(w.title)}</span>
              <span class="world-line">${esc(w.line)}</span>
              <span class="world-lanterns" aria-label="${store.totalLanterns()} of 27 lanterns lit">${lantern(true)}<span>${store.totalLanterns()}/27</span></span>
            </span>
          </a>
        </li>` : `
        <li>
          <div class="world-card locked" aria-disabled="true" style="--i:${i}">
            ${worldScene(w.scene)}
            <span class="world-shade" aria-hidden="true"></span>
            <span class="world-meta">
              <span class="world-num">World ${i + 1}</span>
              <span class="world-title">${esc(w.title)}</span>
              <span class="world-soon">${lockIcon()} Coming soon</span>
            </span>
          </div>
        </li>`).join('')}
    </ul>
  </section>`;

  const rung = store.state.rung ? C.LADDER.find(r => r.rung === store.state.rung) : null;
  const today = store.todayEntry();
  const practice = `
  <section class="section" aria-labelledby="practice-title">
    <a class="practice-teaser" href="#/practice">
      <span class="pt-emblem">${emblem('practice', 72)}</span>
      <span class="pt-text">
        <span class="eyebrow">Daily practice</span>
        <span id="practice-title" class="pt-title">${rung ? esc(rung.action) : 'The prayer ladder'}</span>
        <span class="pt-sub">${rung
          ? (today ? 'Checked in today.' : `Rung ${rung.rung} of 6 · ${esc(rung.anchor)}`)
          : 'Six rungs. Start where you are, then climb one step at a time.'}</span>
      </span>
      <span class="pt-go" aria-hidden="true">→</span>
    </a>
  </section>`;

  return `<div class="view view-home">${hero}<div class="container">${worlds}${practice}</div></div>`;
}
