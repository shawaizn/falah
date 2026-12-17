import { store } from '../store.js';
import { C, esc, badge, textItem, mediaCard, minutesFor } from '../ui.js';
import { emblem, lantern, arrowIcon, sparks, checkIcon } from '../art.js';
import { levelScene } from '../levelart.js';
import { deck } from '../sheet.js';

export function stepsFor(sc) {
  const steps = [
    { key: 'intro', label: 'Intro' },
    { key: 'story', label: 'Story' },
    { key: 'verses', label: 'Verses' }
  ];
  if (sc.highlights.length) {
    steps.push({ key: 'trick', label: sc.highlights.some(h => h.trick) ? 'Trick' : 'Insight' });
  }
  steps.push({ key: 'codex', label: 'Go deeper' });
  steps.push({ key: 'mission', label: 'Mission' });
  return steps;
}

export function levelView(nStr, stepStr) {
  const n = parseInt(nStr, 10);
  if (!(n >= 1 && n <= 9)) return null;
  if (!store.isUnlocked(n)) {
    return `<div class="view container narrow locked-view"><h1 class="display">Level ${n} is locked</h1>
      <p>Finish level ${n - 1} to open it.</p><a class="btn btn-gold" href="#/level/${n - 1}">Go to level ${n - 1}</a></div>`;
  }
  const sc = C.SCENES[n - 1];
  const steps = stepsFor(sc);
  if (stepStr === 'done') return completeView(n, sc);
  let i = parseInt(stepStr, 10);
  if (!(i >= 0 && i < steps.length)) i = 0;
  const step = steps[i];
  const lit = store.lanterns(n);

  const header = `
  <header class="stage-bar">
    <a class="icon-btn" href="#/world/myself" aria-label="Close level and go back to the map"><span aria-hidden="true">✕</span></a>
    <div class="stage-title">
      <span class="stage-kicker">Level ${n} of 9</span>
      <span class="stage-name">${esc(sc.title)}</span>
    </div>
    <div class="stage-lanterns" aria-label="${lit.filter(Boolean).length} of 3 lanterns lit">${lit.map(l => lantern(l)).join('')}</div>
  </header>
  <nav class="stepper" aria-label="Level steps">
    <ol role="list">
      ${steps.map((s, j) => `<li class="${j < i ? 'past' : j === i ? 'now' : ''}"><a href="#/level/${n}/${j}" ${j === i ? 'aria-current="step"' : ''}><span class="step-bar" aria-hidden="true"></span><span class="step-label">${esc(s.label)}</span></a></li>`).join('')}
    </ol>
  </nav>`;

  let body = '';
  switch (step.key) {
    case 'intro': body = introStep(n, sc); break;
    case 'story': body = storyStep(n, sc); break;
    case 'verses': body = versesStep(sc); break;
    case 'trick': body = trickStep(sc); break;
    case 'codex': body = codexStep(n, sc); break;
    case 'mission': body = missionStep(n, sc); break;
  }

  const isLast = i === steps.length - 1;
  const mark = step.key === 'story' ? 'story' : step.key === 'verses' ? 'verses' : '';
  const controls = step.key === 'intro' || isLast ? '' : `
  <div class="stage-controls">
    <a class="btn btn-ghost" href="#/level/${n}/${i - 1}" data-key="prev">${arrowIcon('left')} Back</a>
    <a class="btn btn-gold" href="#/level/${n}/${i + 1}" data-key="next" ${mark ? `data-mark="${mark}" data-level="${n}"` : ''}>
      <span class="next-label">${mark === 'story' ? 'I read the story' : mark === 'verses' ? 'I read the verses' : 'Next'}</span> ${arrowIcon('right')}</a>
  </div>`;

  return `<div class="view view-level step-${step.key}" data-level="${n}">
    <div class="stage-bg" aria-hidden="true"><span class="orb o1"></span><span class="orb o2"></span></div>
    ${header}
    <main class="stage" id="stage" tabindex="-1">
      <div class="stage-inner" data-step="${step.key}">${body}</div>
    </main>
    ${controls}
  </div>`;
}

function introStep(n, sc) {
  return `<section class="intro" aria-labelledby="intro-title">
    <div class="intro-hero">
      ${levelScene(n)}
      <span class="intro-hero-shade" aria-hidden="true"></span>
      <div class="intro-emblem">${emblem(n, 112)}</div>
    </div>
    <p class="eyebrow">Level ${n} · ${minutesFor(sc)} min</p>
    <h1 id="intro-title" class="display">${esc(sc.title)}</h1>
    <p class="intro-trains"><span class="chip">Trains</span> ${esc(sc.trains)}${sc.trainsNote ? `. <span class="muted">${esc(sc.trainsNote)}</span>` : ''}</p>
    <ul class="intro-path" role="list">
      <li>${lantern(false)}<span>Read the story</span></li>
      <li>${lantern(false)}<span>Read the verses</span></li>
      <li>${lantern(false)}<span>Do the mission</span></li>
    </ul>
    <a class="btn btn-gold btn-lg" href="#/level/${n}/1" data-key="next">Begin ${arrowIcon('right')}</a>
  </section>`;
}

function storyStep(n, sc) {
  return `<section class="reading" aria-labelledby="story-title">
    <p class="eyebrow">The story</p>
    <h1 id="story-title" class="h1 visually-hidden">The story</h1>
    <div class="story-banner">${levelScene(n)}</div>
    <article class="parchment with-banner">
      <p class="story drop" dir="auto">${esc(sc.story)}</p>
      <p class="meta">In plain words, only what the verses say. ${badge({})}</p>
    </article>
  </section>`;
}

function versesStep(sc) {
  return `<section class="reading" aria-labelledby="verses-title">
    <p class="eyebrow">From the sources</p>
    <h1 id="verses-title" class="h1">The verses</h1>
    <div class="verse-stack">${deck(sc.verses.map(textItem), 'Verses', 'Next verse')}</div>
  </section>`;
}

function trickStep(sc) {
  const numbered = sc.highlights.some(h => h.trick);
  return `<section class="reading" aria-labelledby="trick-title">
    <p class="eyebrow">${numbered ? 'Revealed' : 'Look closer'}</p>
    <h1 id="trick-title" class="h1">${numbered ? (sc.highlights.filter(h => h.trick).length > 1 ? 'Two of his tricks' : 'One of his tricks') : 'The key insight'}</h1>
    ${numbered ? '<p class="lead-soft">Shaytan has seven tricks. He moves to the next only when the one before fails. This scene shows you:</p>' : ''}
    <div class="trick-reveal">${deck(sc.highlights.map((h, k) => `
      <article class="trick-card ${h.trick ? 'numbered' : 'insight'}" style="--k:${k}" ${h.trick ? `data-trick="${h.trick}"` : ''}>
        <div class="trick-badge" aria-hidden="true">${h.trick ? h.trick : '✦'}</div>
        <p class="trick-num">${h.trick ? `Trick ${h.trick}` : 'Insight'}</p>
        <h2 class="trick-title">${esc(h.trick ? capital(h.label) : h.label)}</h2>
        ${h.quote ? `<blockquote class="quote" dir="auto">"${esc(h.quote)}"</blockquote>` : ''}
        ${h.text ? `<p>${esc(h.text)}</p>` : ''}
        ${h.note ? `<p class="meta">${esc(h.note)}</p>` : ''}
        ${badge(h)}
      </article>`), 'Tricks', 'Next trick')}
    </div>
  </section>`;
}

function capital(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function codexStep(n, sc) {
  // Text first, then talks and papers, as one deck of cards.
  const items = [...sc.sideNotes.filter(s => s.kind !== 'media'), ...sc.sideNotes.filter(s => s.kind === 'media')];
  return `<section class="reading wide" aria-labelledby="codex-title">
    <p class="eyebrow">Optional</p>
    <h1 id="codex-title" class="h1">Go deeper</h1>
    <p class="lead-soft">${n === 9 ? 'Tricks 5 to 7 are not in the story. They are here instead.' : 'Supporting verses, hadith and talks. Swipe through, then go on to your mission.'}</p>
    <div class="codex-deck">${deck(items.map(it => `<div class="codex-card">${textItem(it)}</div>`), 'Go deeper', 'Next card')}</div>
  </section>`;
}

function missionStep(n, sc) {
  const a = sc.action;
  const st = store.level(n);
  let choices = '';
  if (a.type === 'choose') {
    choices = `<div class="choice-grid three" role="group" aria-label="${esc(a.label)}">${a.options.map(o => `
      <button type="button" class="choice-card ${st.choice === o ? 'picked' : ''}" data-act="mission-pick" data-level="${n}" data-value="${esc(o)}" aria-pressed="${st.choice === o}">
        <span class="door" aria-hidden="true"></span><span class="choice-label">${esc(o)}</span></button>`).join('')}</div>
      ${a.note ? `<p class="meta center">${esc(a.note)}</p>` : ''}`;
  } else if (a.type === 'prayer') {
    choices = `<div class="choice-grid five" role="group" aria-label="${esc(a.label)}">${C.PRAYERS.map(p => `
      <button type="button" class="choice-card ${st.choice === p.name ? 'picked' : ''}" data-act="mission-pick" data-level="${n}" data-value="${p.name}" aria-pressed="${st.choice === p.name}">
        <span class="choice-label">${p.name}</span></button>`).join('')}</div>`;
  }

  const offline = (a.type === 'write' || a.type === 'write-check')
    ? '<p class="mission-how">Do it on paper, in your notes or in your head. Nothing is typed into the app.</p>' : '';

  let buttons;
  if (a.type === 'ladder') {
    buttons = store.state.rung
      ? `<div class="mission-actions"><a class="btn btn-ghost" href="#/practice">See the ladder</a><button type="button" class="btn btn-gold btn-lg" data-act="mission" data-level="${n}" data-value="done">${checkIcon()} This is my practice</button></div>`
      : `<div class="mission-actions"><a class="btn btn-gold btn-lg" href="#/practice?from=9">Go to the prayer ladder ${arrowIcon('right')}</a></div>`;
  } else if (choices) {
    buttons = `<div class="mission-actions"><button type="button" class="btn btn-ghost" data-act="mission" data-level="${n}" data-value="later">Later</button></div>`;
  } else {
    buttons = `<div class="mission-actions">
      <button type="button" class="btn btn-ghost" data-act="mission" data-level="${n}" data-value="later">I'll do it later</button>
      <button type="button" class="btn btn-gold btn-lg" data-act="mission" data-level="${n}" data-value="done">${checkIcon()} Mission done</button>
    </div>`;
  }

  return `<section class="mission" aria-labelledby="mission-title">
    <div class="mission-glow" aria-hidden="true"></div>
    <p class="eyebrow">Your mission</p>
    <h1 id="mission-title" class="mission-text">${esc(a.text)}</h1>
    ${badge(a)}
    ${offline}
    ${choices}
    ${buttons}
    ${st.mission === 'done' ? `<p class="mission-status">${checkIcon()} Done. You can change it any time.</p>` : ''}
  </section>`;
}

function completeView(n, sc) {
  const lit = store.lanterns(n);
  const labels = ['Story', 'Verses', 'Mission'];
  const next = n < 9 ? C.SCENES[n] : null;
  const conf = C.REWARD.confirmation;
  return `<div class="view view-complete" data-level="${n}">
    <div class="stage-bg" aria-hidden="true"><div class="stage-scene">${levelScene(n)}</div><span class="orb o1"></span><span class="orb o2"></span></div>
    <main class="complete" id="stage" tabindex="-1" aria-labelledby="complete-title">
      <div class="complete-burst" aria-hidden="true">${sparks(18)}</div>
      <div class="complete-emblem">${emblem(n, 148)}</div>
      <p class="eyebrow">Level ${n} complete</p>
      <h1 id="complete-title" class="display">${esc(sc.title)}</h1>
      ${lit[2] ? `<p class="complete-line">${esc(conf.text)} ${badge(conf)}</p>` : '<p class="complete-line">Your mission is waiting. Come back and light the last lantern when you have done it.</p>'}
      <ul class="complete-lanterns" role="list">
        ${lit.map((l, k) => `<li class="${l ? 'lit' : ''}" style="--k:${k}">${lantern(l)}<span>${labels[k]}</span></li>`).join('')}
      </ul>
      <div class="complete-actions">
        ${!lit[2] ? `<a class="btn btn-ghost" href="#/level/${n}/${stepsFor(sc).length - 1}">Back to the mission</a>` : ''}
        <a class="btn btn-ghost" href="#/world/myself">Level map</a>
        ${next ? `<a class="btn btn-gold btn-lg" href="#/level/${n + 1}">Level ${n + 1}: ${esc(next.title)} ${arrowIcon('right')}</a>`
               : `<a class="btn btn-gold btn-lg" href="#/practice">Start your daily practice ${arrowIcon('right')}</a>`}
      </div>
    </main>
  </div>`;
}
