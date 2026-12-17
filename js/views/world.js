import { store } from '../store.js';
import { C, esc, badge, textItem, mediaCard, minutesFor } from '../ui.js';
import { worldScene, emblem, lantern, lockIcon, checkIcon, playIcon } from '../art.js';
import { levelScene } from '../levelart.js';

// The level map scrolls sideways. Stops sit on a wave: x in px, y in % of the map height.
const GAP = 210;
const START = 130;
const WAVE = [34, 66, 38, 68, 34, 64, 38, 68, 36, 60];
const stops = () => WAVE.map((y, i) => [START + i * GAP, y]);
const trackWidth = () => START * 2 + (WAVE.length - 1) * GAP;

function pathD(upTo) {
  const pts = stops();
  const last = upTo == null ? pts.length - 1 : upTo;
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i <= last; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  return d;
}

export function tricksFoundSet() {
  const found = new Set();
  C.SCENES.forEach(sc => {
    if (!store.isComplete(sc.n)) return;
    sc.highlights.forEach(h => h.trick && found.add(h.trick));
    sc.sideNotes.forEach(s => s.kind === 'trick' && found.add(s.trick));
  });
  return found;
}

export function worldView(worldId) {
  if (worldId !== 'myself') {
    return `<div class="view container narrow fit-center"><h1 class="display">Coming soon</h1><p><a href="#/">Back to worlds</a></p></div>`;
  }
  const M = C.MODULE;
  const done = store.completedCount();
  const next = store.nextLevel();
  const reached = next ? next - 1 : 9;
  const W = trackWidth();
  const pts = stops();

  const nodes = C.SCENES.map((sc, i) => {
    const n = sc.n;
    const [x, y] = pts[i];
    const unlocked = store.isUnlocked(n);
    const complete = store.isComplete(n);
    const isNext = n === next;
    const lit = store.lanterns(n);
    const state = complete ? 'is-done' : isNext ? 'current' : unlocked ? 'open' : 'locked';
    const label = `Level ${n}: ${sc.title}. ${complete ? 'Complete' : isNext ? 'Next up' : unlocked ? 'Open' : 'Locked'}.`;
    const inner = `
      <span class="node-card">
        <span class="node-thumb">${levelScene(n, 'still')}</span>
        <span class="node-medal">${emblem(n, 52)}${!unlocked ? `<span class="node-lock">${lockIcon()}</span>` : ''}${complete ? `<span class="node-check">${checkIcon()}</span>` : ''}</span>
        <span class="node-text"><span class="node-num">Level ${n}</span><span class="node-title">${esc(sc.title)}</span>
        ${unlocked ? `<span class="node-lanterns" aria-hidden="true">${lit.map(l => lantern(l)).join('')}</span>` : ''}</span>
      </span>`;
    return unlocked
      ? `<a class="node ${state}" href="#/level/${n}" style="--x:${x}px;--y:${y}%" aria-label="${esc(label)}" data-node="${n}">${inner}</a>`
      : `<div class="node ${state}" style="--x:${x}px;--y:${y}%" role="img" aria-label="${esc(label)}" data-node="${n}">${inner}</div>`;
  }).join('');

  const [px, py] = pts[9];
  const practiceNode = `<a class="node practice ${done === 9 ? 'current' : 'open'}" href="#/practice" style="--x:${px}px;--y:${py}%" aria-label="Daily practice: the prayer ladder" data-node="10">
    <span class="node-card">
      <span class="node-medal solo">${emblem('practice', 72)}</span>
      <span class="node-text"><span class="node-num">Daily practice</span><span class="node-title">The prayer ladder</span></span>
    </span></a>`;

  const found = tricksFoundSet();

  return `<div class="view view-world fit">
    <header class="world-head">
      <div class="wh-art" aria-hidden="true">${worldScene('myself')}</div>
      <div class="wh-text">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Worlds</a> <span aria-hidden="true">/</span> Myself</nav>
        <h1 class="h1 wh-title">${esc(M.title)}</h1>
        <p class="wh-sub">${esc(M.subtitle)} · 9 levels · ~${C.SCENES.reduce((t, s) => t + minutesFor(s), 0)} min</p>
      </div>
      <div class="wh-stats">
        <span class="mini-stat stat"><strong>${done}</strong>/9 <span>levels</span></span>
        <span class="mini-stat"><strong>${store.totalLanterns()}</strong>/27 <span>lanterns</span></span>
        <span class="mini-stat"><strong>${found.size}</strong>/7 <span>tricks</span></span>
      </div>
      <div class="wh-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-act="about-module"><span aria-hidden="true">ⓘ</span> About this module</button>
        ${next ? `<a class="btn btn-gold btn-sm" href="#/level/${next}">${playIcon()} ${done ? `Level ${next}` : 'Start'}</a>` : ''}
      </div>
    </header>

    <section class="map-scroller" aria-label="Level map" tabindex="0" data-map>
      <div class="map map-track" style="width:${W}px">
        <svg class="map-path" viewBox="0 0 ${W} 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d="${pathD()}" class="path-base" vector-effect="non-scaling-stroke"/>
          ${reached > 0 ? `<path d="${pathD(reached)}" class="path-lit" vector-effect="non-scaling-stroke"/>` : ''}
        </svg>
        ${nodes}${practiceNode}
      </div>
    </section>
    <div class="map-controls">
      <button type="button" class="icon-btn" data-act="map-scroll" data-dir="-1" aria-label="Scroll the map left"><span aria-hidden="true">‹</span></button>
      <span class="map-hint">Swipe the map · ${done} of 9 complete</span>
      <button type="button" class="icon-btn" data-act="map-scroll" data-dir="1" aria-label="Scroll the map right"><span aria-hidden="true">›</span></button>
    </div>
  </div>`;
}

// After render: open the map on the current level.
export function mountWorld(root) {
  const scroller = root.querySelector('[data-map]');
  if (!scroller) return;
  const next = store.nextLevel() || 10;
  const node = root.querySelector(`[data-node="${next}"]`);
  if (node) scroller.scrollLeft = node.offsetLeft - scroller.clientWidth / 2;
}

export function aboutModuleSheet() {
  const M = C.MODULE;
  const found = tricksFoundSet();
  return `<h2 id="about-title" class="h2">About this module</h2>
    <p class="notice-draft">Nothing in this module has been reviewed by a scholar yet. Items marked ${badge({})} are drafts.</p>
    <p><strong>Goal.</strong> ${esc(M.goal)}</p>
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
      ${C.TRICKS.map(t => `<li class="${found.has(t.n) ? 'found' : ''}"><span class="trick-chip">${t.n}</span><span><strong>${esc(t.name)}</strong><br><span class="meta">${esc(t.where)}</span></span></li>`).join('')}
    </ul>
    <h3 class="h4">Go further</h3>
    ${M.further.map(mediaCard).join('')}`;
}
