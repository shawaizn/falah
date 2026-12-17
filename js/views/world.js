import { store } from '../store.js';
import { C, esc, badge, textItem, mediaCard, progressBar, minutesFor } from '../ui.js';
import { worldScene, emblem, lantern, lockIcon, checkIcon, playIcon } from '../art.js';
import { levelScene } from '../levelart.js';

// Node positions on the level path, as percentages of the map box (x, y).
const NODES = [
  [26, 5], [58, 13], [76, 23], [50, 33], [24, 43], [46, 53], [76, 63], [52, 73], [26, 84], [62, 95]
];

function pathD(upTo = NODES.length - 1) {
  // A smooth curve through the nodes (up to node index upTo), in a 100 × 100 box.
  let d = `M ${NODES[0][0]} ${NODES[0][1]}`;
  for (let i = 1; i <= upTo; i++) {
    const [x0, y0] = NODES[i - 1];
    const [x1, y1] = NODES[i];
    const my = (y0 + y1) / 2;
    d += ` C ${x0} ${my}, ${x1} ${my}, ${x1} ${y1}`;
  }
  return d;
}

export function worldView(worldId) {
  if (worldId !== 'myself') {
    return `<div class="view container narrow"><h1 class="display">Coming soon</h1><p><a href="#/">Back to worlds</a></p></div>`;
  }
  const M = C.MODULE;
  const done = store.completedCount();
  const next = store.nextLevel();
  const totalMin = C.SCENES.reduce((t, s) => t + minutesFor(s), 0);

  // How far along the path is drawn in gold.
  const reached = next ? next - 1 : 9;

  const nodes = C.SCENES.map((sc, i) => {
    const n = sc.n;
    const [x, y] = NODES[i];
    const unlocked = store.isUnlocked(n);
    const complete = store.isComplete(n);
    const current = n === next;
    const lit = store.lanterns(n);
    const state = complete ? 'is-done' : current ? 'current' : unlocked ? 'open' : 'locked';
    const label = `Level ${n}: ${sc.title}. ${complete ? 'Complete' : current ? 'Next up' : unlocked ? 'Open' : 'Locked'}.`;
    const inner = `
      <span class="node-medal">${emblem(n, 64)}${!unlocked ? `<span class="node-lock">${lockIcon()}</span>` : ''}${complete ? `<span class="node-check">${checkIcon()}</span>` : ''}</span>
      <span class="node-label"><span class="node-thumb">${levelScene(n, 'still')}</span><span class="node-num">Level ${n}</span><span class="node-title">${esc(sc.title)}</span>
      ${unlocked ? `<span class="node-lanterns" aria-hidden="true">${lit.map(l => lantern(l)).join('')}</span>` : ''}</span>`;
    return unlocked
      ? `<a class="node ${state}" href="#/level/${n}" style="--x:${x}%;--y:${y}%" aria-label="${esc(label)}">${inner}</a>`
      : `<div class="node ${state}" style="--x:${x}%;--y:${y}%" role="img" aria-label="${esc(label)}">${inner}</div>`;
  }).join('');

  const [px, py] = NODES[9];
  const practiceNode = `<a class="node practice ${done === 9 ? 'current' : 'open'}" href="#/practice" style="--x:${px}%;--y:${py}%" aria-label="Daily practice: the prayer ladder">
    <span class="node-medal">${emblem('practice', 64)}</span>
    <span class="node-label"><span class="node-num">Daily practice</span><span class="node-title">The prayer ladder</span></span></a>`;

  const tricksFound = new Set();
  C.SCENES.forEach(sc => {
    if (!store.isComplete(sc.n)) return;
    sc.highlights.forEach(h => h.trick && tricksFound.add(h.trick));
    sc.sideNotes.forEach(s => s.kind === 'trick' && tricksFound.add(s.trick));
  });

  return `<div class="view view-world">
    <header class="world-banner">
      <div class="world-banner-art" aria-hidden="true">${worldScene('myself')}</div>
      <div class="container world-banner-inner">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Worlds</a> <span aria-hidden="true">/</span> Myself</nav>
        <p class="eyebrow">World 3 · Myself · Self-control</p>
        <h1 class="display">${esc(M.title)}</h1>
        <p class="banner-lead">${esc(M.subtitle)}. ${esc(M.goal)}</p>
        <div class="stat-row">
          <div class="stat"><span class="stat-n">${done}<small>/9</small></span><span class="stat-l">Levels</span></div>
          <div class="stat"><span class="stat-n">${store.totalLanterns()}<small>/27</small></span><span class="stat-l">Lanterns</span></div>
          <div class="stat"><span class="stat-n">${tricksFound.size}<small>/7</small></span><span class="stat-l">Tricks found</span></div>
          <div class="stat"><span class="stat-n">~${totalMin}<small> min</small></span><span class="stat-l">Reading</span></div>
        </div>
        ${next ? `<a class="btn btn-gold" href="#/level/${next}">${playIcon()} ${done ? `Continue: level ${next}` : 'Start level 1'}</a>` : ''}
      </div>
    </header>

    <div class="container world-layout">
      <section class="map-wrap" aria-labelledby="map-title">
        <h2 id="map-title" class="h2">Levels</h2>
        <p class="section-sub">Finish a level to open the next. Each level lights up to three lanterns: the story, the verses, and the mission.</p>
        ${progressBar(done, 9, 'Module progress')}
        <div class="map">
          <svg class="map-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="${pathD()}" class="path-base" vector-effect="non-scaling-stroke"/>
            ${reached > 0 ? `<path d="${pathD(reached)}" class="path-lit" vector-effect="non-scaling-stroke"/>` : ''}
          </svg>
          ${nodes}${practiceNode}
        </div>
      </section>

      <aside class="course-panel" aria-labelledby="about-title">
        <h2 id="about-title" class="h3">About this module</h2>
        <p class="notice-draft">Nothing in this module has been reviewed by a scholar yet. Items marked ${badge({})} are drafts.</p>
        <p><strong>Why this story first.</strong> ${esc(M.whyFirst)}</p>
        <p>${esc(M.coreIdea)}</p>

        <h3 class="h4">The five steps of the skill</h3>
        <ol class="steps-list">${M.steps.map((s, i) => `<li><span class="step-n">${i + 1}</span>${esc(s)}</li>`).join('')}</ol>
        <p class="meta">${esc(M.stepsNote)} ${esc(M.goalNote)}</p>
        ${textItem(M.skill)}

        <h3 class="h4">Key lines</h3>
        ${M.keyLines.map(textItem).join('')}
        ${textItem(M.successNote)}

        <h3 class="h4">The seven tricks</h3>
        <p class="meta">${esc(M.tricksNote)}</p>
        ${badge({})}
        <ul class="trick-list" role="list">
          ${C.TRICKS.map(t => `<li class="${tricksFound.has(t.n) ? 'found' : ''}"><span class="trick-chip">${t.n}</span><span><strong>${esc(t.name)}</strong><br><span class="meta">${esc(t.where)}</span></span></li>`).join('')}
        </ul>

        <h3 class="h4">Go further</h3>
        ${M.further.map(mediaCard).join('')}
      </aside>
    </div>
  </div>`;
}
