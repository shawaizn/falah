import { store } from '../store.js';
import { C, esc, badge, textItem } from '../ui.js';
import { emblem, checkIcon, arrowIcon } from '../art.js';

// Practice: one screen. Today's mission, the check-in, and the last 7 days.
export function practiceView() {
  const s = store.state;
  if (!s.rung) return chooseRungView();

  const row = C.LADDER.find(r => r.rung === s.rung);
  const today = store.todayEntry();
  const week = store.week();
  const days = store.daysThisWeek();

  const meter = `<button type="button" class="rung-meter" data-act="ladder" aria-label="Rung ${row.rung} of 6. Open the ladder to see every rung or adjust.">
    <span class="rm-bars" aria-hidden="true">${C.LADDER.map(r => `<span class="${r.rung < row.rung ? 'below' : r.rung === row.rung ? 'here' : ''}"></span>`).join('')}</span>
    <span class="rm-label">Rung ${row.rung} of 6</span><span class="rm-go" aria-hidden="true">›</span>
  </button>`;

  return `<div class="view view-practice fit">
    <header class="page-bar">
      <div><p class="eyebrow">Daily practice</p><h1 class="h1 page-title">Today's mission</h1></div>
      ${meter}
    </header>

    <section class="today-mission" aria-labelledby="tm-title">
      <div class="tm-top">
        <span class="tm-emblem" aria-hidden="true">${emblem('practice', 56)}</span>
        <h2 id="tm-title" class="tm-action">${esc(row.action)}</h2>
      </div>
      <dl class="tm-grid">
        <div class="tm-cell"><dt>When</dt><dd>${esc(row.anchor)}</dd></div>
        <div class="tm-cell"><dt>Afterwards, ask</dt><dd>${esc(row.check)}${row.lineQuestion ? ' ' + esc(row.lineQuestion) : ''}</dd></div>
        <div class="tm-cell voice"><dt>The voice will say</dt><dd>${esc(row.voice)}</dd></div>
        <div class="tm-cell reply"><dt>Your reply</dt><dd>${esc(row.reply)}</dd></div>
      </dl>
      <div class="tm-foot">${badge({})}</div>
    </section>

    <section class="tm-check" aria-labelledby="tq-title">
      <h2 id="tq-title" class="tm-q">${today ? 'Checked in today. Check in again after the next prayer.' : 'How did it go?'}</h2>
      <div class="tm-buttons">
        <button type="button" class="btn btn-gold" data-act="practice" data-value="yes">${checkIcon()} Done</button>
        <button type="button" class="btn btn-ghost" data-act="practice" data-value="partly">Partly</button>
        <button type="button" class="btn btn-ghost" data-act="practice" data-value="no">Not today</button>
      </div>
    </section>

    <section class="week-strip" aria-labelledby="wk-title">
      <h2 id="wk-title" class="ws-title"><strong>${days.yes}</strong> of 7 days${days.partly ? ` · ${days.partly} partly` : ''}</h2>
      <ol class="week-dots" role="list">
        ${week.map(d => `<li class="dot ${d.done || 'none'}"><span class="dot-orb" aria-hidden="true">${d.done === 'yes' ? checkIcon() : ''}</span><span class="dot-day" aria-hidden="true">${d.date.toLocaleDateString(undefined, { weekday: 'narrow' })}</span><span class="visually-hidden">${d.date.toLocaleDateString(undefined, { weekday: 'long' })}: ${d.done === 'yes' ? 'done' : d.done === 'partly' ? 'partly' : 'no check-in'}</span></li>`).join('')}
      </ol>
      <p class="ws-note">A count, not a streak. A missed day takes nothing away.</p>
    </section>
  </div>`;
}

function chooseRungView() {
  return `<div class="view view-practice fit">
    <header class="page-bar">
      <div><p class="eyebrow">Daily practice · the prayer ladder</p><h1 class="h1 page-title">Where are you today?</h1></div>
    </header>
    <p class="choose-lead">Pick the one that fits. No score, no wrong answer. Your mission is always one rung up.</p>
    <div class="rung-pick">
      ${C.LADDER.map(r => `
        <button type="button" class="rung-card" data-act="rung" data-value="${r.rung}" data-reason="chosen">
          <span class="rung-n">${r.rung}</span>
          <span class="rung-where">${esc(r.where)}</span>
          <span class="rung-go" aria-hidden="true">${arrowIcon('right')}</span>
        </button>`).join('')}
    </div>
    <p class="choose-foot">${badge({})}</p>
  </div>`;
}

// The ladder and the adjust choice, in a sheet.
export function ladderSheet() {
  const s = store.state;
  const row = C.LADDER.find(r => r.rung === s.rung);
  return `<h2 id="ladder-title" class="h2">The prayer ladder</h2>
    <p class="muted">Prayer is the daily practice: five times a day, each at the moment of resistance, each at a fixed time. Start on the rung where you are. Your mission is always one rung up. A lower rung is a step on the way, not a place to stay.</p>
    <ol class="tower" role="list" aria-label="The six rungs">
      ${C.LADDER.slice().reverse().map(r => `
        <li class="rung ${r.rung === s.rung ? 'here' : r.rung < s.rung ? 'below' : 'above'}">
          <span class="rung-n">${r.rung}</span>
          <span class="rung-where">${esc(r.where)}${r.rung === s.rung ? ' <span class="rung-you">You are here</span>' : ''}</span>
          <span class="rung-next">Mission: ${esc(r.action)}</span>
        </li>`).join('')}
    </ol>
    <h3 class="h4">Adjust, once a week</h3>
    <p>Stay on this rung, move up, or go back one. All three are fine.</p>
    <div class="tm-buttons">
      ${row.rung < 6 ? `<button type="button" class="btn btn-ghost" data-act="rung" data-value="${row.rung + 1}" data-reason="up">Move up to rung ${row.rung + 1}</button>` : ''}
      ${row.rung > 1 ? `<button type="button" class="btn btn-ghost" data-act="rung" data-value="${row.rung - 1}" data-reason="back">Go back to rung ${row.rung - 1}</button>` : ''}
    </div>
    ${badge({})}`;
}

// What he sees after a check-in, in a sheet.
export function practiceResult(value) {
  if (value === 'no') {
    return `<section class="way-back" aria-labelledby="wb-title" data-slip="true" id="flash" tabindex="-1">
      <p class="eyebrow">The way back</p>
      <h2 id="wb-title" class="h2">${esc(C.SLIP.line.text)}</h2>
      ${badge(C.SLIP.line)}
      <p class="wb-intro">Adam's words:</p>
      ${textItem(C.SLIP.verse)}
      <div class="next-step"><span class="eyebrow">Your next step</span><strong>${esc(C.SLIP.nextStep)}</strong></div>
    </section>`;
  }
  return `<section class="celebrate" aria-labelledby="cel-title" id="flash" tabindex="-1">
    <span class="cel-icon" aria-hidden="true">${checkIcon()}</span>
    <h2 id="cel-title" class="h2">${esc(C.REWARD.confirmation.text)}</h2>
    ${badge(C.REWARD.confirmation)}
    ${value === 'partly' ? `<p class="cel-next">Next step: ${esc(C.SLIP.nextStep)}</p>` : ''}
  </section>`;
}
