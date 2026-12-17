import { store } from '../store.js';
import { C, esc, badge, textItem } from '../ui.js';
import { emblem, checkIcon, arrowIcon } from '../art.js';

// In-memory result of the last check-in, to show the confirmation or the way back.
export const practiceFlash = { value: null };

export function practiceView() {
  const s = store.state;
  const head = `
  <header class="page-head">
    <div class="container">
      <p class="eyebrow">Daily practice</p>
      <h1 class="display">The prayer ladder</h1>
      <p class="banner-lead">Prayer is the daily practice: five times a day, each at the moment of resistance, each at a fixed time. Start on the rung where you are. Your mission is always one rung up.</p>
    </div>
  </header>`;

  if (!s.rung) return `<div class="view view-practice">${head}<div class="container">${chooseRung()}</div></div>`;

  const row = C.LADDER.find(r => r.rung === s.rung);
  const today = store.todayEntry();
  const week = store.week();
  const days = store.daysThisWeek();
  const flash = practiceFlash.value;
  practiceFlash.value = null;

  const tower = `
  <ol class="tower" role="list" aria-label="The six rungs">
    ${C.LADDER.slice().reverse().map(r => `
      <li class="rung ${r.rung === s.rung ? 'here' : r.rung < s.rung ? 'below' : 'above'}">
        <span class="rung-n">${r.rung}</span>
        <span class="rung-where">${esc(r.where)}</span>
        ${r.rung === s.rung ? '<span class="rung-you">You are here</span>' : ''}
      </li>`).join('')}
  </ol>`;

  let result = '';
  if (flash === 'no') {
    result = `<section class="way-back" aria-labelledby="wb-title" data-slip="true" tabindex="-1" id="flash">
      <p class="eyebrow">The way back</p>
      <h2 id="wb-title" class="h2">${esc(C.SLIP.line.text)}</h2>
      ${badge(C.SLIP.line)}
      <p class="wb-intro">Adam's words:</p>
      ${textItem(C.SLIP.verse)}
      <div class="next-step"><span class="eyebrow">Your next step</span><strong>${esc(C.SLIP.nextStep)}</strong></div>
    </section>`;
  } else if (flash === 'yes' || flash === 'partly') {
    result = `<section class="celebrate" aria-labelledby="cel-title" tabindex="-1" id="flash">
      <span class="cel-icon">${checkIcon()}</span>
      <h2 id="cel-title" class="h2">${esc(C.REWARD.confirmation.text)}</h2>
      ${badge(C.REWARD.confirmation)}
      ${flash === 'partly' ? `<p>Next step: ${esc(C.SLIP.nextStep)}</p>` : ''}
    </section>`;
  }

  const mission = `
  <section class="today-mission" aria-labelledby="tm-title">
    <div class="tm-top">
      <span class="tm-emblem">${emblem('practice', 72)}</span>
      <div>
        <p class="eyebrow">Today's mission · rung ${row.rung} of 6</p>
        <h2 id="tm-title" class="tm-action">${esc(row.action)}</h2>
      </div>
    </div>
    <dl class="tm-grid">
      <div class="tm-cell"><dt>When</dt><dd>${esc(row.anchor)}</dd></div>
      <div class="tm-cell voice"><dt>The voice will say</dt><dd>${esc(row.voice)}</dd></div>
      <div class="tm-cell reply"><dt>Your reply</dt><dd>${esc(row.reply)}</dd></div>
      <div class="tm-cell"><dt>Afterwards, ask yourself</dt><dd>${esc(row.check)}${row.lineQuestion ? ' ' + esc(row.lineQuestion) : ''}</dd></div>
    </dl>
    ${badge({})}
    <div class="tm-check" role="group" aria-label="How did it go today?">
      <p class="tm-q">${today ? 'You checked in today. You can check in again after the next prayer.' : 'How did it go?'}</p>
      <div class="tm-buttons">
        <button type="button" class="btn btn-gold" data-act="practice" data-value="yes">${checkIcon()} Done</button>
        <button type="button" class="btn btn-ghost" data-act="practice" data-value="partly">Partly</button>
        <button type="button" class="btn btn-ghost" data-act="practice" data-value="no">Not today</button>
      </div>
    </div>
  </section>`;

  const weekCard = `
  <section class="week-card" aria-labelledby="wk-title">
    <h2 id="wk-title" class="h3">Your last 7 days</h2>
    <p class="week-count"><strong>${days.yes}</strong> of 7 days done${days.partly ? ` · ${days.partly} partly` : ''}</p>
    <ol class="week-dots" role="list">
      ${week.map(d => `<li class="dot ${d.done || 'none'}"><span class="dot-orb" aria-hidden="true">${d.done === 'yes' ? checkIcon() : ''}</span><span class="dot-day">${d.date.toLocaleDateString(undefined, { weekday: 'narrow' })}</span><span class="visually-hidden">${d.date.toLocaleDateString(undefined, { weekday: 'long' })}: ${d.done === 'yes' ? 'done' : d.done === 'partly' ? 'partly' : 'no check-in'}</span></li>`).join('')}
    </ol>
    <p class="meta">This is a count, not a streak. A missed day takes nothing away.</p>
  </section>`;

  const adjust = `
  <section class="adjust-card" aria-labelledby="adj-title">
    <h2 id="adj-title" class="h3">Adjust</h2>
    <p>Once a week, choose: stay on this rung, move up, or go back one. All three are fine.</p>
    <div class="tm-buttons">
      ${row.rung < 6 ? `<button type="button" class="btn btn-ghost" data-act="rung" data-value="${row.rung + 1}" data-reason="up">Move up to rung ${row.rung + 1}</button>` : ''}
      ${row.rung > 1 ? `<button type="button" class="btn btn-ghost" data-act="rung" data-value="${row.rung - 1}" data-reason="back">Go back to rung ${row.rung - 1}</button>` : ''}
    </div>
  </section>`;

  return `<div class="view view-practice">${head}
    <div class="container practice-layout">
      <div class="practice-main">${result}${mission}${weekCard}</div>
      <aside class="practice-side">${tower}${adjust}</aside>
    </div>
  </div>`;
}

function chooseRung() {
  return `<section class="choose-rung" aria-labelledby="cr-title">
    <h2 id="cr-title" class="h2">Where are you today?</h2>
    <p class="section-sub">Pick the one that fits. There is no score and no wrong answer. You can change it later.</p>
    <div class="rung-pick">
      ${C.LADDER.map(r => `
        <button type="button" class="rung-card" data-act="rung" data-value="${r.rung}" data-reason="chosen">
          <span class="rung-n">${r.rung}</span>
          <span class="rung-where">${esc(r.where)}</span>
          <span class="rung-next">Your mission: ${esc(r.action)}</span>
          <span class="rung-go" aria-hidden="true">${arrowIcon('right')}</span>
        </button>`).join('')}
    </div>
    ${badge({})}
  </section>`;
}
