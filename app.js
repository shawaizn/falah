/*
  Steward app. Plain JavaScript, no framework, no network.
  All data lives in localStorage under one key.
*/
(function () {
  'use strict';

  const C = window.STEWARD_CONTENT;
  const KEY = 'steward.v1';
  const DAY = 24 * 60 * 60 * 1000;
  const WEEK = 7 * DAY;
  const BADGE = 'Awaiting scholar review';

  // ======================================================================
  // State
  // ======================================================================

  function freshState() {
    return {
      version: 1,
      firstOpen: new Date().toISOString(),
      firstActionDone: null,
      onboarding: { done: false, step: 0 },
      baseline: null,            // { prayerToday, rung, voice, savedAt, editedAt }
      rung: null,
      rungHistory: [],           // { from, to, ts, reason }
      actions: [],               // { id, kind, scene, rung, done, count, text, forAllah, ts }
      diary: [],                 // { id, actionId, kind, scene, rung, done, voice, noticed, mind, feel, ts }
      reviews: [],               // { ts, daysDone, partly, forWhom, choice, rungBefore, rungAfter }
      sceneAnswers: {},          // { [n]: { text, ts } }
      sceneSeen: 0,
      settings: {
        prayerTimes: { fajr: '', dhuhr: '', asr: '', maghrib: '', isha: '' },
        forAllahTap: true,
        reminders: false
      },
      partner: { invitedAt: null }
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      const base = freshState();
      // Fill in anything missing from older saves.
      return Object.assign(base, s, {
        settings: Object.assign(base.settings, s.settings || {}, {
          prayerTimes: Object.assign(base.settings.prayerTimes, (s.settings || {}).prayerTimes || {})
        }),
        onboarding: Object.assign(base.onboarding, s.onboarding || {}),
        partner: Object.assign(base.partner, s.partner || {})
      });
    } catch (e) {
      return null;
    }
  }

  let S = load();
  if (!S) { S = freshState(); save(); }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ }
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function recordAction(a) {
    const action = Object.assign({ id: uid(), ts: new Date().toISOString() }, a);
    S.actions.push(action);
    if (!S.firstActionDone && (action.done === 'yes' || action.done === 'partly' || action.done === 'line' || action.done === 'set')) {
      S.firstActionDone = action.ts;
    }
    save();
    return action;
  }

  function setRung(to, reason) {
    const from = S.rung;
    if (from === to) return;
    S.rung = to;
    S.rungHistory.push({ from: from, to: to, ts: new Date().toISOString(), reason: reason });
    save();
  }

  // ======================================================================
  // Helpers
  // ======================================================================

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function badge(item) {
    if (item && item.reviewed === true) return '';
    return '<span class="badge">' + BADGE + '</span>';
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  }

  function fmtDateTime(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function dayKey(iso) {
    const d = new Date(iso);
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function rungRow(n) { return C.LADDER.find(function (r) { return r.rung === n; }); }

  function announce(msg) {
    const live = document.getElementById('live');
    live.textContent = '';
    setTimeout(function () { live.textContent = msg; }, 50);
  }

  // ---------- Week and measure ----------

  // "This week" is the last 7 days, today included.
  function lastWeekRungActions() {
    const since = Date.now() - WEEK;
    return S.actions.filter(function (a) { return a.kind === 'rung' && new Date(a.ts).getTime() >= since; });
  }

  function daysDoneThisWeek() {
    const acts = lastWeekRungActions();
    const yes = new Set();
    const partly = new Set();
    acts.forEach(function (a) {
      if (a.done === 'yes' || a.done === 'line') yes.add(dayKey(a.ts));
      else if (a.done === 'partly') partly.add(dayKey(a.ts));
    });
    yes.forEach(function (k) { partly.delete(k); });
    return { yes: yes.size, partly: partly.size };
  }

  function lastWeekDiary() {
    const since = Date.now() - WEEK;
    return S.diary.filter(function (d) { return new Date(d.ts).getTime() >= since; });
  }

  function reviewDue() {
    const last = S.reviews.length ? new Date(S.reviews[S.reviews.length - 1].ts).getTime() : new Date(S.firstOpen).getTime();
    return Date.now() - last >= WEEK;
  }

  function doneToday(kind) {
    const today = dayKey(new Date().toISOString());
    return S.actions.some(function (a) { return a.kind === kind && dayKey(a.ts) === today && a.done !== 'no'; });
  }

  // ---------- Prayer times ----------

  function timesSet() {
    const t = S.settings.prayerTimes;
    return C.PRAYERS.every(function (p) { return /^\d{2}:\d{2}$/.test(t[p.id] || ''); });
  }

  function toMinutes(hhmm) {
    const parts = hhmm.split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  // Returns { current: {id,name,time}, next: {id,name,time} } or null.
  function prayerNow(date) {
    if (!timesSet()) return null;
    const now = date || new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const t = S.settings.prayerTimes;
    const list = C.PRAYERS.map(function (p) { return { id: p.id, name: p.name, time: t[p.id], m: toMinutes(t[p.id]) }; })
      .sort(function (a, b) { return a.m - b.m; });
    let current = null;
    for (let i = 0; i < list.length; i++) { if (list[i].m <= mins) current = list[i]; }
    if (!current) current = list[list.length - 1]; // before the first prayer: the last one is still in
    const idx = list.indexOf(current);
    const next = list[(idx + 1) % list.length];
    return { current: current, next: next };
  }

  // ======================================================================
  // Reminders: notifications while open, and .ics files
  // ======================================================================

  let reminderTimer = null;

  function scheduleReminder() {
    if (reminderTimer) { clearTimeout(reminderTimer); reminderTimer = null; }
    if (!S.settings.reminders || !timesSet()) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const pn = prayerNow();
    const now = new Date();
    const target = new Date(now);
    const parts = pn.next.time.split(':');
    target.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);
    const wait = target - now;
    if (wait > 2147483000) return;
    reminderTimer = setTimeout(function () {
      const row = S.rung ? rungRow(S.rung) : null;
      const body = row ? row.action : '';
      const title = pn.next.name + ' has started';
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(function (reg) {
          reg.showNotification(title, { body: body, icon: 'icons/icon-192.png', tag: 'prayer' });
        }).catch(function () {});
      } else {
        try { new Notification(title, { body: body }); } catch (e) {}
      }
      scheduleReminder();
    }, wait);
  }

  function icsFor(prayerIds) {
    const t = S.settings.prayerTimes;
    const now = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const date = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate());
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const row = S.rung ? rungRow(S.rung) : null;
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Steward//Prayer reminders//EN', 'CALSCALE:GREGORIAN'];
    prayerIds.forEach(function (id) {
      const p = C.PRAYERS.find(function (x) { return x.id === id; });
      const hm = t[id].replace(':', '');
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + uid() + '-' + id + '@steward.local',
        'DTSTAMP:' + stamp,
        'DTSTART:' + date + 'T' + hm + '00',
        'DURATION:PT15M',
        'RRULE:FREQ=DAILY',
        'SUMMARY:' + p.name,
        'DESCRIPTION:' + icsEscape((row ? row.anchor + ' ' : '') + 'Prayer times change through the year. Update this time in your calendar every few weeks.'),
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:' + p.name,
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  function icsEscape(s) { return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }

  function download(filename, text, type) {
    const blob = new Blob([text], { type: type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // ======================================================================
  // Rendering building blocks
  // ======================================================================

  // A verse, hadith or note. If there is no checked wording, show the reference and "Text pending".
  function renderItem(it) {
    if (it.kind === 'media') return renderMedia(it);
    if (it.kind === 'trick') return renderTrickNote(it);
    const pending = (it.status === C.STATUS.TO_VERIFY) || !it.text;
    let refLabel = '';
    if (it.kind === 'quran') refLabel = 'Quran ' + it.ref;
    else if (it.kind === 'hadith') refLabel = it.ref;
    let h = '<div class="item" data-status="' + esc(it.status) + '"' + (pending ? ' data-pending="true"' : '') + '>';
    h += '<div class="item-head">';
    if (refLabel) h += '<span class="ref">' + esc(refLabel) + '</span>';
    h += badge(it) + '</div>';
    if (pending) {
      h += '<p class="pending">Text pending</p>';
      if (it.about) h += '<p class="meta">About: ' + esc(it.about) + '</p>';
    } else {
      h += '<p class="quote" dir="auto">' + esc(it.text) + '</p>';
    }
    const meta = [];
    if (it.kind === 'quran' && !pending) meta.push('Sahih International');
    if (it.numberToCheck) meta.push('Verse number to be checked');
    if (it.grade) meta.push(it.grade);
    if (it.also) meta.push(it.also);
    if (it.source && it.kind === 'note') meta.push(it.source);
    if (it.gloss) meta.push(it.gloss);
    if (typeof it.scholarToConfirm === 'string') meta.push(it.scholarToConfirm);
    else if (it.scholarToConfirm) meta.push('Scholar to confirm');
    if (meta.length) h += '<p class="meta">' + meta.map(esc).join(' · ') + '</p>';
    h += '</div>';
    return h;
  }

  function renderMedia(m) {
    let h = '<div class="media-card" data-status="' + esc(m.status) + '">';
    h += '<div class="item-head"><span class="creator">' + esc(m.creator) + '</span>' + badge(m) + '</div>';
    h += '<span class="title">' + esc(m.title) + '</span>';
    if (m.about) h += '<p class="meta small muted">' + esc(m.about) + '</p>';
    h += '<p class="small muted" style="margin:0">Not yet watched and checked against the verses.</p>';
    if (!m.links.length) {
      h += '<p class="pending small" style="margin:0.4rem 0 0">Link pending</p>';
    } else {
      h += '<ul>';
      m.links.forEach(function (l) {
        h += '<li><a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + esc(l.label) + '<span class="visually-hidden"> (opens in a new tab)</span></a></li>';
      });
      if (m.videoPending) h += '<li class="pending small">Video link pending</li>';
      h += '</ul>';
    }
    h += '</div>';
    return h;
  }

  function renderTrickNote(t) {
    return '<div class="item trick-note" data-trick="' + t.trick + '" data-status="' + esc(t.status) + '">' +
      '<div class="item-head"><span class="hl-label">Trick ' + t.trick + '</span>' + badge(t) + '</div>' +
      '<p style="margin:0">' + esc(t.text) + '</p>' +
      '<p class="meta">Source: ' + esc(t.source) + '</p></div>';
  }

  function renderHighlight(hl) {
    const label = hl.trick ? 'Trick ' + hl.trick + ': ' + hl.label : hl.label;
    let h = '<aside class="highlight" aria-label="Highlight: ' + esc(label) + '"' + (hl.trick ? ' data-trick="' + hl.trick + '"' : '') + '>';
    h += '<span class="hl-label">' + esc(label) + '</span>';
    if (hl.quote) h += '<p class="quote" dir="auto">"' + esc(hl.quote) + '"</p>';
    if (hl.text) h += '<p>' + esc(hl.text) + '</p>';
    if (hl.note) h += '<p class="meta small">' + esc(hl.note) + '</p>';
    h += '<p style="margin:0.5rem 0 0">' + badge(hl) + '</p>';
    h += '</aside>';
    return h;
  }

  function draftNotice() {
    return '<p class="notice">Nothing in this module has been reviewed by a scholar yet. Items marked <span class="badge">' + BADGE + '</span> are drafts.</p>';
  }

  // The plan card for a prayer rung.
  function planCardRung(opts) {
    opts = opts || {};
    const row = rungRow(S.rung || 1);
    const m = daysDoneThisWeek();
    let h = '<section class="card accent plan" aria-labelledby="plan-title">';
    h += '<div class="row spread" style="margin-top:0"><h2 id="plan-title" style="margin:0">' + esc(opts.title || 'Your one action') + '</h2>' + badge({}) + '</div>';
    h += '<dl>';
    h += '<div><dt>Action</dt><dd class="action-text">' + esc(row.action) + '</dd></div>';
    h += '<div><dt>When</dt><dd>' + esc(row.anchor) + prayerLine() + '</dd></div>';
    h += '<div><dt>The voice says</dt><dd>' + esc(row.voice);
    if (S.baseline && S.baseline.voice) h += '<br><span class="muted small">You wrote: "' + esc(S.baseline.voice) + '"</span>';
    h += '</dd></div>';
    h += '<div><dt>A reply</dt><dd>' + esc(row.reply) + '</dd></div>';
    h += '<div><dt>Check afterwards</dt><dd>' + esc(row.check) + (row.lineQuestion ? ' ' + esc(row.lineQuestion) : '') + '</dd></div>';
    h += '<div><dt>Measure</dt><dd>Days you did it in the last 7 days: ' + m.yes + (m.partly ? ' (and ' + m.partly + ' partly)' : '') + '</dd></div>';
    h += '<div><dt>Adjust</dt><dd>Once a week: stay on this rung, move up, or go back one. All three are fine.</dd></div>';
    h += '</dl>';
    if (!opts.noStart) {
      if (S.settings.forAllahTap) {
        const on = flow.forAllah === true;
        h += '<div class="row"><button type="button" class="btn secondary" data-act="toggle-allah" aria-pressed="' + on + '">' + esc(C.INTENTION.tapLabel) + '</button>' +
          '<span class="small muted">Optional. Only Allah knows your intention.</span></div>';
      }
      h += '<div class="row"><button type="button" class="btn block" data-act="start-now">Start now</button></div>';
    }
    h += '</section>';
    return h;
  }

  function prayerLine() {
    const pn = prayerNow();
    if (!pn) return '<br><span class="small"><a href="#settings">Set your five prayer times</a> to see which prayer is in now.</span>';
    return '<br><span class="small muted">In now: ' + esc(pn.current.name) + ' (from ' + esc(pn.current.time) + '). Next: ' + esc(pn.next.name) + ' at ' + esc(pn.next.time) + '.</span>';
  }

  function rungChoices(name, selected) {
    let h = '<div class="choices">';
    C.LADDER.forEach(function (r) {
      h += '<label class="choice"><input type="radio" name="' + name + '" value="' + r.rung + '"' + (selected === r.rung ? ' checked' : '') + ' required> <span>' + esc(r.where) + '</span></label>';
    });
    h += '</div>';
    return h;
  }

  function ynpChoices(name, legend) {
    return '<fieldset><legend>' + esc(legend) + '</legend><div class="choices inline">' +
      '<label class="choice"><input type="radio" name="' + name + '" value="yes" required> <span>Yes</span></label>' +
      '<label class="choice"><input type="radio" name="' + name + '" value="partly"> <span>Partly</span></label>' +
      '<label class="choice"><input type="radio" name="' + name + '" value="no"> <span>No</span></label>' +
      '</div></fieldset>';
  }

  function prayerTimesForm(submitLabel) {
    const t = S.settings.prayerTimes;
    let h = '<form data-form="times">';
    h += '<p class="small muted">Enter today\'s times from your mosque or a timetable you trust. Nothing is looked up.</p>';
    C.PRAYERS.forEach(function (p) {
      h += '<div class="field"><label for="t-' + p.id + '">' + p.name + '</label><input type="time" id="t-' + p.id + '" name="' + p.id + '" value="' + esc(t[p.id]) + '" required></div>';
    });
    h += '<button class="btn" type="submit">' + esc(submitLabel || 'Save prayer times') + '</button>';
    h += '</form>';
    return h;
  }

  function remindersBlock() {
    if (!timesSet()) return '<p class="small muted">Set your prayer times first.</p>';
    let h = '<h3>Add to calendar</h3><p class="small muted">A calendar reminder works even when this app is closed. Each file repeats daily. Prayer times change through the year, so update them every few weeks.</p>';
    h += '<div class="row">';
    C.PRAYERS.forEach(function (p) {
      h += '<button type="button" class="btn secondary" data-act="ics" data-prayer="' + p.id + '">' + p.name + ' (' + esc(S.settings.prayerTimes[p.id]) + ')</button>';
    });
    h += '<button type="button" class="btn secondary" data-act="ics" data-prayer="all">All five</button>';
    h += '</div>';
    h += '<h3>Notifications</h3>';
    if (!('Notification' in window)) {
      h += '<p class="small muted">This browser does not support notifications. Use the calendar files above.</p>';
    } else {
      h += '<label class="switch"><input type="checkbox" data-act="reminders"' + (S.settings.reminders ? ' checked' : '') + '> Notify me when a prayer time starts</label>';
      h += '<p class="small muted">These only work while Steward is open. One quiet notification per prayer, nothing else.</p>';
      if (S.settings.reminders && Notification.permission === 'denied') h += '<p class="small">Notifications are blocked in your browser settings. Use the calendar files instead.</p>';
    }
    return h;
  }

  // ======================================================================
  // Today
  // ======================================================================

  // In-memory flow for the Today tab: 'card' | 'now' | 'check' | 'done' | 'slip' | 'due-ask' | 'set-times'
  let flow = { stage: 'card', forAllah: false, last: null };

  function viewToday() {
    if (!S.onboarding.done) return viewOnboarding();
    let h = '<div class="wrap">';
    h += '<h1>Today</h1>';
    if (flow.stage === 'now') h += stageNow();
    else if (flow.stage === 'check') h += stageCheck();
    else if (flow.stage === 'done') h += stageDone();
    else if (flow.stage === 'slip') h += stageSlip();
    else if (flow.stage === 'set-done') h += stageSetDone();
    else {
      h += whereYouAre();
      h += planCardRung();
      if (doneToday('rung')) h += '<p class="notice">You checked in today. You can do it again at the next prayer.</p>';
      h += '<p><button type="button" class="btn quiet" data-act="slip">Missed one? See the way back</button></p>';
    }
    h += '</div>';
    return h;
  }

  function whereYouAre() {
    const next = Math.min(S.sceneSeen + 1, 9);
    const finished = S.sceneSeen >= 9;
    const row = rungRow(S.rung || 1);
    let h = '<section class="where" aria-labelledby="where-title"><h2 id="where-title" class="eyebrow">Where you are</h2><ul>';
    h += '<li><strong>Story:</strong> ' + (finished ? 'all 9 scenes read. <a href="#module">Read it again</a>' :
      'scene ' + next + ' of 9. <a href="#scene/' + next + '">' + (S.sceneSeen ? 'Continue the story' : 'Start the story') + '</a>') + '</li>';
    h += '<li><strong>Prayer:</strong> rung ' + row.rung + ' of 6, ' + esc(row.where.toLowerCase()) + '. <a href="#ladder">See the ladder</a></li>';
    if (reviewDue()) h += '<li><a href="#diary/review">Your weekly review is ready</a></li>';
    h += '</ul></section>';
    return h;
  }

  function stageNow() {
    const row = rungRow(S.rung || 1);
    const pn = prayerNow();
    let h = '<section class="card accent" aria-labelledby="now-title">';
    h += '<h2 id="now-title">Now</h2>';
    h += '<p class="lead"><strong>' + esc(row.action) + '</strong></p>';
    h += '<p>' + esc(row.anchor) + '</p>';
    if (pn) {
      h += '<p><strong>' + esc(pn.current.name) + '</strong> is in now (from ' + esc(pn.current.time) + '). Next is ' + esc(pn.next.name) + ' at ' + esc(pn.next.time) + '.</p>';
    } else {
      h += '<p class="small muted"><a href="#settings">Set your prayer times</a> to see which prayer is in.</p>';
    }
    h += '<p>Put the phone down and go. Come back here afterwards.</p>';
    h += '<div class="row"><button type="button" class="btn" data-act="to-check">I\'m back: check</button>' +
      '<button type="button" class="btn quiet" data-act="cancel-flow">Not now</button></div>';
    h += '</section>';
    return h;
  }

  function checkForm(row, context) {
    let h = '<form data-form="check" data-context="' + context + '">';
    if (row.checkType === 'ynp') {
      h += ynpChoices('done', row.check);
      if (row.lineQuestion) h += '<div class="field"><label for="c-feel">' + esc(row.lineQuestion) + '</label><input type="text" id="c-feel" name="feel" dir="auto"></div>';
    } else if (row.checkType === 'count') {
      h += '<div class="field"><label for="c-count">' + esc(row.check) + '</label><input type="number" id="c-count" name="count" min="0" max="5" inputmode="numeric" required></div>';
    } else if (row.checkType === 'line') {
      h += '<div class="field"><label for="c-mind">' + esc(row.check) + ' <span class="hint">A line, not a tick.</span></label><textarea id="c-mind" name="mind" dir="auto" required></textarea></div>';
    }
    h += '<div class="field"><label for="c-voice">' + esc(C.DIARY_QUESTIONS.voice) + ' <span class="hint">Optional. One line.</span></label><input type="text" id="c-voice" name="voice" dir="auto"></div>';
    h += '<div class="field"><label for="c-noticed">' + esc(C.DIARY_QUESTIONS.noticed) + ' <span class="hint">Optional. One line.</span></label><input type="text" id="c-noticed" name="noticed" dir="auto"></div>';
    if (row.quality && row.checkType !== 'line') {
      h += '<div class="field"><label for="c-mind2">' + esc(C.DIARY_QUESTIONS.mind) + ' <span class="hint">Optional. One line.</span></label><input type="text" id="c-mind2" name="mind" dir="auto"></div>';
    }
    h += '<button type="submit" class="btn">Save</button>';
    h += '</form>';
    return h;
  }

  function stageCheck() {
    const row = rungRow(S.rung || 1);
    let h = '<section class="card accent" aria-labelledby="check-title"><h2 id="check-title">Check</h2>';
    h += '<p class="muted small">' + esc(row.action) + '</p>';
    h += checkForm(row, 'today');
    h += '</section>';
    return h;
  }

  function stageDone() {
    const a = flow.last;
    let h = '<section class="card accent" aria-labelledby="done-title" tabindex="-1" id="done-box">';
    h += '<h2 id="done-title">' + esc(C.REWARD.confirmation.text) + '</h2>';
    h += '<p>' + badge(C.REWARD.confirmation) + '</p>';
    if (a && a.done === 'partly') h += '<p>Next step: ' + esc(C.SLIP.nextStep) + '</p>';
    const pn = prayerNow();
    if (pn) h += '<p class="muted">Next prayer: ' + esc(pn.next.name) + ' at ' + esc(pn.next.time) + '.</p>';
    h += '<button type="button" class="btn secondary" data-act="cancel-flow">Back to Today</button>';
    h += '</section>';
    return h;
  }

  function stageSetDone() {
    const pn = prayerNow();
    let h = '<section class="card accent" tabindex="-1" id="done-box"><h2>Done. Your next prayer is ' + esc(pn.next.name) + ' at ' + esc(pn.next.time) + '.</h2>';
    h += '<p>When it starts, stand up. Come back here afterwards and press "Start now".</p>';
    h += remindersBlock();
    h += '<div class="row"><button type="button" class="btn" data-act="ob-finish">Go to Today</button></div></section>';
    return h;
  }

  function stageSlip() {
    let h = '<section class="card" aria-labelledby="slip-title" tabindex="-1" id="slip-box" data-slip="true">';
    h += '<h2 id="slip-title">The way back</h2>';
    h += '<p>' + esc(C.SLIP.line.text) + ' ' + badge(C.SLIP.line) + '</p>';
    h += '<p>Adam\'s words:</p>';
    h += renderItem(C.SLIP.verse);
    h += '<h3>Your next step</h3><p class="lead"><strong>' + esc(C.SLIP.nextStep) + '</strong></p>';
    const pn = prayerNow();
    if (pn) h += '<p class="muted">' + esc(pn.current.name) + ' is in now. Next is ' + esc(pn.next.name) + ' at ' + esc(pn.next.time) + '.</p>';
    if (S.sceneAnswers[8] && S.sceneAnswers[8].text) {
      h += '<h3>What you said you would do first</h3><p dir="auto">"' + esc(S.sceneAnswers[8].text) + '"</p>';
    }
    h += '<button type="button" class="btn" data-act="cancel-flow">Back to Today</button>';
    h += '</section>';
    return h;
  }

  // ---------- First ten minutes ----------

  function viewOnboarding() {
    const step = S.onboarding.step;
    let h = '<div class="wrap">';
    h += '<p class="eyebrow">Getting started · step ' + (step + 1) + ' of 4</p>';

    if (step === 0) {
      h += '<h1>Welcome</h1>';
      h += '<p class="lead">Steward helps you turn what you learn into one thing you do today.</p>';
      h += '<p>No account. No sign-up. Everything stays on this device.</p>';
      h += draftNotice();
      h += '<button type="button" class="btn block" data-act="ob-next">Begin</button>';
    }

    if (step === 1) {
      const b = S.baseline || {};
      h += '<h1>Where you are now</h1>';
      h += '<p>Three short questions, in your own words. There is no score. You can edit this later.</p>';
      h += baselineForm(b, 'Save and continue');
    }

    if (step === 2) {
      const sc = C.SCENES[0];
      h += '<h1>The story</h1>';
      h += '<p>' + esc(C.MODULE.coreIdea.split('.')[0]) + ': Adam and Shaytan. ' + esc(C.MODULE.whyFirst) + '</p>';
      h += '<section class="card"><p class="eyebrow">Scene 1 of 9</p><h2>' + esc(sc.title) + '</h2>';
      h += '<p class="story" dir="auto">' + esc(sc.story) + ' ' + badge({}) + '</p>';
      sc.verses.forEach(function (v) { h += renderItem(v); });
      h += '<p class="small muted">This scene trains: ' + esc(sc.trains) + '. ' + esc(sc.trainsNote) + '</p>';
      h += '</section>';
      h += sceneActionCard(sc, 'onboarding');
    }

    if (step === 3) {
      h += '<h1>Your first action</h1>';
      if (flow.stage === 'due-ask') {
        h += '<section class="card accent"><h2>Is a prayer time in now?</h2>';
        h += '<div class="row"><button type="button" class="btn" data-act="due-yes">Yes, one is in</button>' +
          '<button type="button" class="btn secondary" data-act="due-no">No, not yet</button></div></section>';
      } else if (flow.stage === 'now') {
        h += stageNow();
      } else if (flow.stage === 'check') {
        h += stageCheck();
      } else if (flow.stage === 'set-times') {
        h += '<section class="card accent"><h2>Set your five prayer times</h2>';
        h += prayerTimesForm('Save and set the reminder');
        h += '</section>';
      } else if (flow.stage === 'done' || flow.stage === 'slip') {
        h += flow.stage === 'done' ? stageDone() : stageSlip();
      } else {
        h += '<p>This is your plan card. It shows the step one rung above where you are.</p>';
        h += planCardRung({ title: 'Your plan card' });
      }
    }

    h += '</div>';
    return h;
  }

  function baselineForm(b, submitLabel) {
    const Q = C.BASELINE_QUESTIONS;
    let h = '<form data-form="baseline">';
    h += '<div class="field"><label for="b-today">1. ' + esc(Q.prayerToday) + '</label><textarea id="b-today" name="prayerToday" dir="auto" required>' + esc(b.prayerToday || '') + '</textarea></div>';
    h += '<fieldset><legend>2. ' + esc(Q.rung) + '</legend>' + rungChoices('rung', b.rung || null) + '</fieldset>';
    h += '<div class="field"><label for="b-voice">3. ' + esc(Q.voice) + '</label><textarea id="b-voice" name="voice" dir="auto" required>' + esc(b.voice || '') + '</textarea></div>';
    h += '<button class="btn" type="submit">' + esc(submitLabel) + '</button>';
    h += '</form>';
    return h;
  }

  // ======================================================================
  // Library, module, scenes, ladder
  // ======================================================================

  function viewLibrary() {
    let h = '<div class="wrap"><h1>Library</h1>';
    h += '<p class="muted">Your responsibilities, in three groups: Allah, yourself and other people.</p>';
    C.LIBRARY.forEach(function (sec) {
      h += '<section class="card" aria-labelledby="lib-' + sec.id + '"><h2 id="lib-' + sec.id + '">' + esc(sec.title) + '</h2>';
      if (!sec.items.length) {
        h += '<p class="muted" style="margin:0">Coming soon</p>';
      } else {
        h += '<ul class="list">';
        sec.items.forEach(function (it) {
          h += '<li><p class="eyebrow" style="margin:0">' + esc(it.topic) + '</p>' +
            '<a class="row-link" href="#module"><span><span class="row-title">Module 1: ' + esc(C.MODULE.title) + '</span><br><span class="small muted">' + esc(C.MODULE.subtitle) + ' · 9 scenes</span></span><span aria-hidden="true">›</span></a></li>';
        });
        h += '<li><p class="muted" style="margin:0">More modules: coming soon</p></li>';
        h += '</ul>';
      }
      h += '</section>';
    });
    h += '</div>';
    return h;
  }

  function viewModule() {
    const M = C.MODULE;
    let h = '<div class="wrap">';
    h += '<p class="crumbs"><a href="#library">Library</a> › Myself › Self-control</p>';
    h += '<p class="eyebrow">Module 1</p><h1>' + esc(M.title) + '</h1>';
    h += '<p class="lead">' + esc(M.subtitle) + '</p>';
    h += draftNotice();

    h += '<h2>The nine scenes</h2><ol class="list" style="list-style:none">';
    C.SCENES.forEach(function (sc) {
      const done = S.sceneAnswers[sc.n];
      h += '<li><a class="row-link" href="#scene/' + sc.n + '"><span><span class="small muted">Scene ' + sc.n + '</span><br><span class="row-title">' + esc(sc.title) + '</span></span>' +
        '<span class="small muted">' + (done ? 'Action done' : '') + ' <span aria-hidden="true">›</span></span></a></li>';
    });
    h += '</ol>';
    h += '<div class="row"><a class="btn secondary" href="#friend">After the story</a><a class="btn secondary" href="#ladder">The prayer ladder</a></div>';

    h += '<h2>About this module</h2>';
    h += '<p><strong>Goal:</strong> ' + esc(M.goal) + '</p>';
    h += '<div class="card">' + '<p class="label">Skill</p>' + renderItem(M.skill) + '</div>';
    h += '<p><strong>Why this story first:</strong> ' + esc(M.whyFirst) + '</p>';
    h += '<p>' + esc(M.coreIdea) + '</p>';
    h += '<h3>The five steps of the skill</h3><ol>';
    M.steps.forEach(function (s) { h += '<li>' + esc(s) + '</li>'; });
    h += '</ol><p class="muted">' + esc(M.stepsNote) + ' ' + esc(M.goalNote) + '</p>';

    h += '<h3>Key lines</h3><div class="card">';
    M.keyLines.forEach(function (v) { h += renderItem(v); });
    h += renderItem(M.successNote);
    h += '</div>';

    h += '<h3>The seven tricks</h3>';
    h += '<p class="small muted">' + esc(M.tricksNote) + ' ' + badge({}) + '</p>';
    h += '<div class="card" style="overflow-x:auto"><table><thead><tr><th scope="col">#</th><th scope="col">Trick</th><th scope="col">Where</th></tr></thead><tbody>';
    C.TRICKS.forEach(function (t) {
      h += '<tr><td>' + t.n + '</td><td>' + esc(t.name) + '</td><td class="small">' + esc(t.where) + '</td></tr>';
    });
    h += '</tbody></table></div>';

    h += '<h3>Further learning</h3>';
    M.further.forEach(function (m) { h += renderMedia(m); });
    h += '</div>';
    return h;
  }

  function sceneActionCard(sc, context) {
    const a = sc.action;
    const prev = S.sceneAnswers[sc.n];
    let h = '<section class="card accent plan" aria-labelledby="act-' + sc.n + '">';
    h += '<div class="row spread" style="margin-top:0"><h2 id="act-' + sc.n + '" style="margin:0">The one action</h2>' + badge(a) + '</div>';
    h += '<dl><div><dt>Action</dt><dd class="action-text">' + esc(a.text) + '</dd></div>';
    if (a.note) h += '<div><dd class="small muted">' + esc(a.note) + '</dd></div>';
    if (a.type !== 'ladder') {
      h += '<div><dt>When</dt><dd>' + (a.type === 'write-check' ? 'Today.' : 'Now, before you move on.') + '</dd></div>';
      h += '<div><dt>Check</dt><dd>' + esc(C.DIARY_QUESTIONS.done) + '</dd></div>';
    }
    h += '</dl>';

    if (prev && context !== 'edit-' + sc.n) {
      h += '<div class="notice" data-scene-done="' + sc.n + '"><strong>Done on ' + esc(fmtDate(prev.ts)) + '.</strong>' + (prev.text ? '<br><span dir="auto">"' + esc(prev.text) + '"</span>' : '') + '</div>';
      if (a.type !== 'ladder') h += '<button type="button" class="btn quiet" data-act="edit-scene" data-scene="' + sc.n + '">Change my answer</button>';
      if (context === 'onboarding') h += '<div class="row"><button type="button" class="btn block" data-act="ob-next">Continue</button></div>';
      h += '</section>';
      return h;
    }

    if (a.type === 'ladder') {
      h += '<p>The practice is prayer: five times a day, each at a fixed time.</p>';
      h += '<a class="btn" href="#ladder/choose">Go to the prayer ladder</a>';
      h += '</section>';
      return h;
    }

    h += '<form data-form="scene" data-scene="' + sc.n + '" data-context="' + esc(context) + '">';
    if (a.type === 'write' || a.type === 'write-check') {
      h += '<div class="field"><label for="sa-' + sc.n + '">' + esc(a.label) + '</label><textarea id="sa-' + sc.n + '" name="text" dir="auto" required>' + esc(prev ? prev.text : '') + '</textarea></div>';
    }
    if (a.type === 'write-check') {
      h += ynpChoices('done', C.DIARY_QUESTIONS.done);
    }
    if (a.type === 'choose') {
      h += '<fieldset><legend>' + esc(a.label) + '</legend><div class="choices">';
      a.options.forEach(function (o) {
        h += '<label class="choice"><input type="radio" name="text" value="' + esc(o) + '" required' + (prev && prev.text === o ? ' checked' : '') + '> <span>' + esc(o) + '</span></label>';
      });
      h += '</div></fieldset>';
    }
    if (a.type === 'prayer') {
      h += '<fieldset><legend>' + esc(a.label) + '</legend><div class="choices inline">';
      C.PRAYERS.forEach(function (p) {
        h += '<label class="choice"><input type="radio" name="text" value="' + p.name + '" required' + (prev && prev.text === p.name ? ' checked' : '') + '> <span>' + p.name + (S.settings.prayerTimes[p.id] ? ' <span class="small muted">' + esc(S.settings.prayerTimes[p.id]) + '</span>' : '') + '</span></label>';
      });
      h += '</div></fieldset>';
    }
    h += '<button type="submit" class="btn">Save</button>';
    h += '</form></section>';
    return h;
  }

  let editingScene = null;

  function viewScene(n) {
    n = parseInt(n, 10);
    if (!(n >= 1 && n <= 9)) return viewModule();
    const sc = C.SCENES[n - 1];
    if (n > S.sceneSeen) { S.sceneSeen = n; save(); }
    let h = '<div class="wrap wide">';
    h += '<p class="crumbs"><a href="#library">Library</a> › Myself › Self-control › <a href="#module">Module 1</a></p>';
    h += '<div class="scene-grid"><article class="scene-main" aria-labelledby="scene-title">';
    h += '<p class="eyebrow">Scene ' + n + ' of 9</p>';
    h += '<h1 id="scene-title">' + esc(sc.title) + '</h1>';
    h += '<p class="small muted">This scene trains: <strong>' + esc(sc.trains) + '</strong>' + (sc.trainsNote ? '. ' + esc(sc.trainsNote) : '') + '</p>';

    h += '<h2 class="visually-hidden">The story</h2>';
    h += '<p class="story" dir="auto">' + esc(sc.story) + '</p>';
    h += '<p class="small muted" style="margin-top:-0.5rem">Story in plain words, from the verses below. ' + badge({}) + '</p>';

    h += '<h2>The verses</h2><div class="card">';
    sc.verses.forEach(function (v) { h += renderItem(v); });
    h += '</div>';

    sc.highlights.forEach(function (hl) { h += renderHighlight(hl); });

    h += sceneActionCard(sc, editingScene === n ? 'edit-' + n : 'scene');

    h += '<nav class="pager" aria-label="Scenes">';
    h += n > 1 ? '<a class="btn secondary" href="#scene/' + (n - 1) + '"><span aria-hidden="true">‹</span> Back: scene ' + (n - 1) + '</a>' : '<a class="btn secondary" href="#module"><span aria-hidden="true">‹</span> Back to the module</a>';
    h += n < 9 ? '<a class="btn" href="#scene/' + (n + 1) + '">Next: scene ' + (n + 1) + ' <span aria-hidden="true">›</span></a>' : '<a class="btn" href="#friend">Next: after the story <span aria-hidden="true">›</span></a>';
    h += '</nav>';
    h += '</article>';

    h += '<aside class="side" aria-labelledby="side-title"><h2 id="side-title">Side notes</h2>';
    if (n === 9) h += '<p class="small muted">Tricks 5 to 7 are not in the story. They are here instead.</p>';
    sc.sideNotes.forEach(function (it) { h += renderItem(it); });
    h += '</aside></div></div>';
    return h;
  }

  function viewFriend() {
    const F = C.FRIEND;
    let h = '<div class="wrap">';
    h += '<p class="crumbs"><a href="#library">Library</a> › Myself › Self-control › <a href="#module">Module 1</a></p>';
    h += '<h1>' + esc(F.title) + '</h1>';
    h += '<div class="card">';
    F.body.forEach(function (it) { h += renderItem(it); });
    h += '</div>';
    h += '<p>' + esc(F.humility) + '</p>';
    h += '<div class="card">' + renderItem(F.verse) + '</div>';
    h += '<nav class="pager" aria-label="Pages"><a class="btn secondary" href="#scene/9"><span aria-hidden="true">‹</span> Back: scene 9</a><a class="btn" href="#ladder">The prayer ladder <span aria-hidden="true">›</span></a></nav>';
    h += '</div>';
    return h;
  }

  function viewLadder(arg) {
    const choosing = arg === 'choose';
    let h = '<div class="wrap">';
    h += '<p class="crumbs"><a href="#library">Library</a> › Myself › Self-control › <a href="#module">Module 1</a></p>';
    h += '<h1>The prayer ladder</h1>';
    h += '<p>Prayer is the daily practice: five times a day, each at the moment of resistance, each at a fixed time. You start on the rung where you already are. Your plan card always shows the step one rung up.</p>';
    h += '<p class="muted small">A lower rung is a step on the way, not a place to stay. Moving up, staying and going back one are all allowed. ' + badge({}) + '</p>';

    if (choosing && S.rung) {
      h += '<section class="card accent"><h2>Choose your practice</h2><p>You are on rung ' + S.rung + ': ' + esc(rungRow(S.rung).where.toLowerCase()) + '.</p>';
      h += '<button type="button" class="btn" data-act="choose-practice">This is my practice</button></section>';
    }

    C.LADDER.forEach(function (r) {
      const current = S.rung === r.rung;
      h += '<section class="card ladder-rung plan' + (current ? ' current' : '') + '" aria-labelledby="rung-' + r.rung + '">';
      h += '<div class="row spread" style="margin-top:0"><h2 id="rung-' + r.rung + '" style="margin:0">Rung ' + r.rung + '</h2>' + (current ? '<strong>You are here</strong>' : '') + '</div>';
      h += '<dl style="margin-top:0.75rem">';
      h += '<div><dt>If you are</dt><dd>' + esc(r.where) + '</dd></div>';
      h += '<div><dt>Your next step</dt><dd><strong>' + esc(r.action) + '</strong></dd></div>';
      h += '<div><dt>When</dt><dd>' + esc(r.anchor) + '</dd></div>';
      h += '<div><dt>The voice says</dt><dd>' + esc(r.voice) + '</dd></div>';
      h += '<div><dt>A reply</dt><dd>' + esc(r.reply) + '</dd></div>';
      h += '<div><dt>Check</dt><dd>' + esc(r.check) + (r.lineQuestion ? ' ' + esc(r.lineQuestion) : '') + (r.quality ? ' <span class="small muted">(measured by a line in your diary)</span>' : '') + '</dd></div>';
      h += '</dl>';
      if (!S.rung) {
        h += '<div class="row"><button type="button" class="btn secondary" data-act="set-rung" data-rung="' + r.rung + '">This describes me</button></div>';
      } else if (current) {
        h += '<div class="row">';
        if (r.rung < 6) h += '<button type="button" class="btn secondary" data-act="rung-up">Move up one</button>';
        if (r.rung > 1) h += '<button type="button" class="btn secondary" data-act="rung-back">Go back one</button>';
        h += '</div>';
      }
      h += '</section>';
    });
    h += '</div>';
    return h;
  }

  // ======================================================================
  // Partner
  // ======================================================================

  function inviteText() {
    return 'Assalamu alaikum. I am using an app called Steward to work on my prayer, one step at a time. Will you be my partner? Once a week I will send you a short message about how it went, and I would like you to tell me honestly what you notice. You do not need the app.' +
      (location.protocol.indexOf('http') === 0 ? ' ' + location.origin + location.pathname : '');
  }

  function checkinText() {
    const m = daysDoneThisWeek();
    const lines = lastWeekDiary().slice().reverse();
    const voice = (lines.find(function (d) { return d.voice; }) || {}).voice || '…';
    const noticed = (lines.find(function (d) { return d.noticed; }) || {}).noticed || '…';
    let t = C.PARTNER.checkinTemplate;
    t = t.replace('[n]', String(m.yes)).replace('[target]', '7 days');
    t = t.replace('[line]', voice).replace('[line]', noticed);
    return t;
  }

  function shareBlock(id, text) {
    let h = '<div class="field"><label for="' + id + '">Message <span class="hint">You can change it before you send it.</span></label><textarea id="' + id + '" dir="auto" rows="5">' + esc(text) + '</textarea></div>';
    h += '<div class="row">';
    if (navigator.share) h += '<button type="button" class="btn" data-act="share" data-src="' + id + '">Share…</button>';
    h += '<button type="button" class="btn ' + (navigator.share ? 'secondary' : '') + '" data-act="copy" data-src="' + id + '">Copy</button>';
    h += '<button type="button" class="btn secondary" data-act="whatsapp" data-src="' + id + '">Open in WhatsApp</button>';
    h += '</div>';
    return h;
  }

  function viewPartner() {
    let h = '<div class="wrap"><h1>Partner</h1>';
    h += '<p>Choose one person you trust. Steward only helps you write to them. You talk outside the app.</p>';
    h += '<p class="small muted">There is no chat, no group and no profile here. Nothing about your partner is stored.</p>';

    h += '<section class="card" aria-labelledby="invite-title"><h2 id="invite-title">1. Invite one person</h2>';
    h += shareBlock('invite-text', inviteText());
    h += '<p class="small muted" style="margin:0">' + badge({}) + '</p>';
    if (S.partner.invitedAt) h += '<p class="small muted">You shared an invite on ' + esc(fmtDate(S.partner.invitedAt)) + '.</p>';
    h += '</section>';

    const m = daysDoneThisWeek();
    h += '<section class="card" aria-labelledby="checkin-title"><h2 id="checkin-title">2. Weekly check-in</h2>';
    h += '<p>Built from your last 7 days: you did your action on ' + m.yes + ' of 7 days' + (m.partly ? ' (and ' + m.partly + ' partly)' : '') + '. The lines come from your diary.</p>';
    h += shareBlock('checkin-text', checkinText());
    h += '<p class="small muted" style="margin:0">' + badge({}) + '</p>';
    h += '</section></div>';
    return h;
  }

  // ======================================================================
  // Diary
  // ======================================================================

  function viewDiary(arg) {
    let h = '<div class="wrap"><h1>Diary</h1>';
    if (arg === 'review') return h + viewReview() + '</div>';
    if (arg === 'baseline') {
      h += '<section class="card"><h2>Edit your baseline note</h2>' + baselineForm(S.baseline || {}, 'Save') + '</section></div>';
      return h;
    }

    h += '<section class="card' + (reviewDue() ? ' accent' : '') + '" aria-labelledby="wk-title"><h2 id="wk-title">Weekly review</h2>';
    h += '<p>You then, you now. Then choose how to adjust.</p>';
    if (reviewDue()) h += '<p><strong>Your weekly review is ready.</strong></p>';
    else h += '<p class="small muted">The next one is ready on ' + esc(fmtDate(new Date((S.reviews.length ? new Date(S.reviews[S.reviews.length - 1].ts).getTime() : new Date(S.firstOpen).getTime()) + WEEK).toISOString())) + '. You can open it any time.</p>';
    h += '<a class="btn' + (reviewDue() ? '' : ' secondary') + '" href="#diary/review">Open the weekly review</a>';
    h += '</section>';

    h += '<section class="card" aria-labelledby="base-title"><h2 id="base-title">Your baseline note</h2>';
    if (S.baseline) {
      h += baselineDisplay();
      h += '<a class="btn secondary" href="#diary/baseline">Edit</a>';
    } else {
      h += '<p class="muted">Not written yet.</p><a class="btn secondary" href="#diary/baseline">Write it</a>';
    }
    h += '</section>';

    h += '<section class="card" aria-labelledby="lines-title"><h2 id="lines-title">Daily lines</h2>';
    if (!S.diary.length) h += '<p class="muted" style="margin:0">Your lines appear here after each action.</p>';
    else h += diaryList(S.diary.slice().reverse());
    h += '</section>';

    h += '<section class="card" aria-labelledby="story-title"><h2 id="story-title">Your answers from the story</h2>';
    const keys = Object.keys(S.sceneAnswers).sort(function (a, b) { return a - b; });
    if (!keys.length) h += '<p class="muted" style="margin:0">Each scene has one action. Your answers appear here.</p>';
    else {
      h += '<ul class="list">';
      keys.forEach(function (k) {
        const a = S.sceneAnswers[k];
        h += '<li><a href="#scene/' + k + '">Scene ' + k + ': ' + esc(C.SCENES[k - 1].title) + '</a><br><span dir="auto">' + esc(a.text || 'Done') + '</span> <span class="small muted">· ' + esc(fmtDate(a.ts)) + '</span></li>';
      });
      h += '</ul>';
    }
    h += '</section></div>';
    return h;
  }

  function baselineDisplay() {
    const b = S.baseline;
    const Q = C.BASELINE_QUESTIONS;
    const row = rungRow(b.rung);
    return '<p class="small muted">Written on ' + esc(fmtDate(b.savedAt)) + (b.editedAt ? ', edited ' + esc(fmtDate(b.editedAt)) : '') + '</p>' +
      '<p class="label">' + esc(Q.prayerToday) + '</p><p dir="auto" data-baseline="prayerToday">' + esc(b.prayerToday) + '</p>' +
      '<p class="label">' + esc(Q.rung) + '</p><p>' + esc(row ? row.where : '') + '</p>' +
      '<p class="label">' + esc(Q.voice) + '</p><p dir="auto" data-baseline="voice">' + esc(b.voice) + '</p>';
  }

  function doneLabel(d) {
    if (d.done === 'yes') return 'Yes';
    if (d.done === 'partly') return 'Partly';
    if (d.done === 'no') return 'No';
    if (d.done === 'line') return 'A line';
    return '';
  }

  function diaryList(items) {
    let h = '<ul class="list">';
    items.forEach(function (d) {
      const what = d.kind === 'rung' ? 'Prayer, rung ' + d.rung : 'Scene ' + d.scene;
      h += '<li><p class="small muted" style="margin:0">' + esc(fmtDateTime(d.ts)) + ' · ' + esc(what) + '</p>';
      h += '<p style="margin:0.2rem 0"><strong>' + esc(C.DIARY_QUESTIONS.done) + '</strong> ' + esc(doneLabel(d)) + (typeof d.count === 'number' ? ' (' + d.count + ' of 5 within their time)' : '') + '</p>';
      if (d.mind) h += '<p style="margin:0.2rem 0"><strong>' + esc(C.DIARY_QUESTIONS.mind) + '</strong> <span dir="auto">' + esc(d.mind) + '</span></p>';
      if (d.feel) h += '<p style="margin:0.2rem 0"><strong>How did it feel?</strong> <span dir="auto">' + esc(d.feel) + '</span></p>';
      if (d.voice) h += '<p style="margin:0.2rem 0"><strong>' + esc(C.DIARY_QUESTIONS.voice) + '</strong> <span dir="auto">' + esc(d.voice) + '</span></p>';
      if (d.noticed) h += '<p style="margin:0.2rem 0"><strong>' + esc(C.DIARY_QUESTIONS.noticed) + '</strong> <span dir="auto">' + esc(d.noticed) + '</span></p>';
      h += '</li>';
    });
    h += '</ul>';
    return h;
  }

  function viewReview() {
    const m = daysDoneThisWeek();
    const lines = lastWeekDiary().slice().reverse();
    const row = rungRow(S.rung || 1);
    let h = '<p class="crumbs"><a href="#diary">Diary</a> › Weekly review</p>';
    h += '<h2 style="margin-top:0">You then, you now</h2>';
    h += '<div class="then-now">';
    h += '<section class="card" aria-labelledby="then-title" data-then="true"><h3 id="then-title">You then</h3>';
    if (S.baseline) h += baselineDisplay(); else h += '<p class="muted">No baseline note yet. <a href="#diary/baseline">Write it</a></p>';
    h += '</section>';
    h += '<section class="card" aria-labelledby="now-title2" data-now="true"><h3 id="now-title2">You now: the last 7 days</h3>';
    h += '<p><strong>Days you did your action: ' + m.yes + ' of 7</strong>' + (m.partly ? ' (and ' + m.partly + ' partly)' : '') + '</p>';
    if (lines.length) h += diaryList(lines); else h += '<p class="muted">No diary lines in the last 7 days.</p>';
    h += '</section></div>';

    h += '<form data-form="review" class="card accent">';
    h += '<div class="field"><label for="r-who">' + esc(C.INTENTION.weeklyQuestion) + ' <span class="hint">Intention is judged by Allah. The app cannot check it. This is only for you.</span></label><textarea id="r-who" name="forWhom" dir="auto"></textarea></div>';
    h += '<div class="small">' + renderItem(C.INTENTION.source) + '</div>';
    h += '<fieldset><legend>Adjust: you are on rung ' + row.rung + ' (' + esc(row.where.toLowerCase()) + ')</legend><div class="choices">';
    h += '<label class="choice"><input type="radio" name="choice" value="stay" required> <span>Stay on this rung</span></label>';
    if (row.rung < 6) h += '<label class="choice"><input type="radio" name="choice" value="up"> <span>Move up</span></label>';
    if (row.rung > 1) h += '<label class="choice"><input type="radio" name="choice" value="back"> <span>Go back one</span></label>';
    h += '</div><p class="small muted">All of these are fine.</p></fieldset>';
    h += '<button type="submit" class="btn">Save this week</button>';
    h += '</form>';

    h += '<section class="card"><h3>Before you close</h3>';
    h += '<div class="item" data-pending="true"><div class="item-head"><span class="ref">' + esc(C.WEEKLY.closing.text) + '</span>' + badge(C.WEEKLY.closing) + '</div><p class="pending">Text pending</p></div>';
    h += '<p class="small muted">On taking account of yourself:</p>' + renderMedia(C.WEEKLY.video);
    h += '</section>';

    if (S.reviews.length) {
      h += '<section class="card"><h3>Past weeks</h3><ul class="list">';
      S.reviews.slice().reverse().forEach(function (r) {
        h += '<li><span class="small muted">' + esc(fmtDate(r.ts)) + '</span><br>' + r.daysDone + ' of 7 days. Rung ' + r.rungBefore + (r.rungAfter !== r.rungBefore ? ' → ' + r.rungAfter : ' (stayed)') + '.' + (r.forWhom ? '<br><span dir="auto">' + esc(r.forWhom) + '</span>' : '') + '</li>';
      });
      h += '</ul></section>';
    }
    return h;
  }

  // ======================================================================
  // Settings
  // ======================================================================

  let confirmDelete = false;

  function viewSettings() {
    let h = '<div class="wrap"><h1>Settings</h1>';
    h += '<section class="card" aria-labelledby="pt-title"><h2 id="pt-title">Prayer times</h2>' + prayerTimesForm() + '</section>';
    h += '<section class="card" aria-labelledby="rem-title"><h2 id="rem-title">Reminders</h2>' + remindersBlock() + '</section>';
    h += '<section class="card" aria-labelledby="int-title"><h2 id="int-title">"For Allah" tap</h2>';
    h += '<label class="switch"><input type="checkbox" data-act="for-allah"' + (S.settings.forAllahTap ? ' checked' : '') + '> Show a "For Allah" tap before each action</label>';
    h += '<p class="small muted">The weekly review always asks "Who is this for?".</p></section>';

    h += '<section class="card" aria-labelledby="data-title"><h2 id="data-title">Your data</h2>';
    h += '<p>Everything stays on this device. Nothing is sent anywhere.</p>';
    h += '<div class="row"><button type="button" class="btn secondary" data-act="export">Export my data</button>';
    if (!confirmDelete) {
      h += '<button type="button" class="btn secondary" data-act="delete-ask">Delete my data</button></div>';
    } else {
      h += '</div><div class="notice" role="alert"><p><strong>Delete everything Steward has saved on this device?</strong> This cannot be undone. Export first if you want a copy.</p>' +
        '<div class="row" style="margin-bottom:0"><button type="button" class="btn" data-act="delete-yes">Yes, delete my data</button><button type="button" class="btn secondary" data-act="delete-no">Cancel</button></div></div>';
    }
    h += '</section>';

    h += '<section class="card" aria-labelledby="about-title"><h2 id="about-title">About</h2>';
    h += '<p>Steward, version ' + esc(C.version) + ' (' + esc(C.date) + ').</p>';
    h += '<p>Nothing in this app has been reviewed by a scholar yet. Quran text is the Sahih International translation. Hadith text is from sunnah.com. Where wording has not been checked, the app shows the reference and "Text pending".</p>';
    h += '<p class="small muted" style="margin:0">Videos are links to the creator\'s page or the site that hosts them. Nothing is copied.</p>';
    h += '</section></div>';
    return h;
  }

  // ======================================================================
  // Router
  // ======================================================================

  const main = document.getElementById('main');
  let lastRoute = null;

  function render(opts) {
    opts = opts || {};
    const hash = location.hash.replace(/^#/, '') || 'today';
    const parts = hash.split('/');
    const name = parts[0];
    const arg = parts[1];
    let html;
    let tab = name;
    switch (name) {
      case 'library': html = viewLibrary(); break;
      case 'module': html = viewModule(); tab = 'library'; break;
      case 'scene': html = viewScene(arg); tab = 'library'; break;
      case 'friend': html = viewFriend(); tab = 'library'; break;
      case 'ladder': html = viewLadder(arg); tab = 'library'; break;
      case 'partner': html = viewPartner(); break;
      case 'diary': html = viewDiary(arg); break;
      case 'settings': html = viewSettings(); tab = null; break;
      default: html = viewToday(); tab = 'today';
    }
    main.innerHTML = html;
    document.querySelectorAll('.tabs a').forEach(function (a) {
      if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const sl = document.getElementById('settings-link');
    if (name === 'settings') sl.setAttribute('aria-current', 'page'); else sl.removeAttribute('aria-current');

    const titleEl = main.querySelector('h1');
    document.title = (titleEl ? titleEl.textContent + ' · ' : '') + 'Steward';

    // Move focus for keyboard and screen reader users.
    if (opts.focus) {
      const f = main.querySelector(opts.focus);
      if (f) { if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1'); f.focus(); }
    } else if (lastRoute !== hash || opts.top) {
      window.scrollTo(0, 0);
      if (lastRoute !== null) main.focus({ preventScroll: true });
    }
    lastRoute = hash;
  }

  // Re-render the same route and put focus at a sensible place.
  function rerender(focusSel) {
    render({ focus: focusSel || 'h1', top: true });
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', function () {
    editingScene = null;
    confirmDelete = false;
    if (flow.stage !== 'card' && S.onboarding.done) flow = { stage: 'card', forAllah: false, last: null };
    render();
  });

  // ======================================================================
  // Events
  // ======================================================================

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el || el.tagName === 'INPUT') return;
    const act = el.getAttribute('data-act');

    switch (act) {
      case 'ob-next':
        S.onboarding.step = Math.min(S.onboarding.step + 1, 3);
        save();
        rerender('h1');
        break;

      case 'ob-finish':
        S.onboarding.done = true;
        save();
        flow = { stage: 'card', forAllah: false, last: null };
        location.hash = '#today';
        rerender('h1');
        break;

      case 'toggle-allah':
        flow.forAllah = !flow.forAllah;
        el.setAttribute('aria-pressed', String(flow.forAllah));
        break;

      case 'start-now':
        if (!S.onboarding.done && !timesSet()) flow.stage = 'due-ask';
        else flow.stage = 'now';
        rerender('h2');
        break;

      case 'due-yes':
        flow.stage = 'now';
        rerender('h2');
        break;

      case 'due-no':
        flow.stage = 'set-times';
        rerender('h2');
        break;

      case 'to-check':
        flow.stage = 'check';
        rerender('h2');
        break;

      case 'cancel-flow':
        if (!S.onboarding.done && S.onboarding.step === 3 && (flow.stage === 'done' || flow.stage === 'slip')) {
          S.onboarding.done = true;
          save();
        }
        flow = { stage: 'card', forAllah: false, last: null };
        if (location.hash !== '#today' && location.hash !== '') location.hash = '#today';
        else rerender('h1');
        break;

      case 'slip':
        flow.stage = 'slip';
        rerender('#slip-title');
        break;

      case 'edit-scene':
        editingScene = parseInt(el.getAttribute('data-scene'), 10);
        render({ focus: '#sa-' + editingScene + ', [name="text"]' });
        break;

      case 'choose-practice':
        recordSceneAnswer(9, 'Prayer ladder, rung ' + S.rung, 'yes');
        location.hash = '#scene/9';
        break;

      case 'set-rung':
        setRung(parseInt(el.getAttribute('data-rung'), 10), 'chosen');
        rerender('h1');
        break;

      case 'rung-up':
        if (S.rung < 6) setRung(S.rung + 1, 'up');
        announce('You are now on rung ' + S.rung + '.');
        rerender('.ladder-rung.current h2');
        break;

      case 'rung-back':
        if (S.rung > 1) setRung(S.rung - 1, 'back');
        announce('You are now on rung ' + S.rung + '.');
        rerender('.ladder-rung.current h2');
        break;

      case 'ics': {
        const which = el.getAttribute('data-prayer');
        const ids = which === 'all' ? C.PRAYERS.map(function (p) { return p.id; }) : [which];
        download('steward-' + which + '.ics', icsFor(ids), 'text/calendar');
        break;
      }

      case 'share': {
        const text = document.getElementById(el.getAttribute('data-src')).value;
        navigator.share({ text: text }).then(function () { markInvite(el); }).catch(function () {});
        break;
      }

      case 'copy': {
        const ta = document.getElementById(el.getAttribute('data-src'));
        const done = function () { announce('Copied.'); el.textContent = 'Copied'; markInvite(el); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(ta.value).then(done).catch(function () { ta.select(); document.execCommand('copy'); done(); });
        } else { ta.select(); document.execCommand('copy'); done(); }
        break;
      }

      case 'whatsapp': {
        const text = document.getElementById(el.getAttribute('data-src')).value;
        markInvite(el);
        window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
        break;
      }

      case 'export':
        exportData();
        break;

      case 'delete-ask':
        confirmDelete = true;
        render({ focus: '[data-act="delete-yes"]' });
        break;

      case 'delete-no':
        confirmDelete = false;
        render({ focus: '[data-act="delete-ask"]' });
        break;

      case 'delete-yes':
        localStorage.removeItem(KEY);
        if (reminderTimer) clearTimeout(reminderTimer);
        S = freshState();
        save();
        confirmDelete = false;
        flow = { stage: 'card', forAllah: false, last: null };
        location.hash = '#today';
        rerender('h1');
        announce('Your data has been deleted.');
        break;
    }
  });

  document.addEventListener('change', function (e) {
    const el = e.target;
    const act = el.getAttribute && el.getAttribute('data-act');
    if (act === 'for-allah') {
      S.settings.forAllahTap = el.checked;
      save();
    }
    if (act === 'reminders') {
      S.settings.reminders = el.checked;
      save();
      if (el.checked && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().then(function () { scheduleReminder(); render({ focus: '[data-act="reminders"]' }); });
      } else {
        scheduleReminder();
      }
    }
  });

  function markInvite(el) {
    if (el.getAttribute('data-src') === 'invite-text') { S.partner.invitedAt = new Date().toISOString(); save(); }
  }

  function recordSceneAnswer(n, text, done) {
    S.sceneAnswers[n] = { text: text, ts: new Date().toISOString(), done: done };
    const a = recordAction({ kind: 'scene', scene: n, done: done, text: text });
    S.diary.push({ id: uid(), actionId: a.id, kind: 'scene', scene: n, done: done, ts: a.ts });
    save();
    return a;
  }

  document.addEventListener('submit', function (e) {
    const form = e.target;
    const kind = form.getAttribute('data-form');
    if (!kind) return;
    e.preventDefault();
    const fd = new FormData(form);
    const get = function (k) { return (fd.get(k) || '').toString().trim(); };

    if (kind === 'baseline') {
      const rung = parseInt(get('rung'), 10);
      const isNew = !S.baseline;
      S.baseline = Object.assign({}, S.baseline || {}, {
        prayerToday: get('prayerToday'),
        rung: rung,
        voice: get('voice'),
        savedAt: (S.baseline && S.baseline.savedAt) || new Date().toISOString(),
        editedAt: isNew ? null : new Date().toISOString()
      });
      if (isNew || !S.rung) setRung(rung, 'baseline');
      save();
      if (!S.onboarding.done) {
        S.onboarding.step = 2; save();
        rerender('h1');
      } else {
        location.hash = '#diary';
        announce('Baseline note saved.');
      }
      return;
    }

    if (kind === 'scene') {
      const n = parseInt(form.getAttribute('data-scene'), 10);
      const text = get('text');
      const done = form.querySelector('[name="done"]') ? get('done') : 'yes';
      if (!text) return;
      recordSceneAnswer(n, text, done);
      editingScene = null;
      announce('Saved.');
      if (form.getAttribute('data-context') === 'onboarding') {
        S.onboarding.step = 3; save();
        flow = { stage: 'card', forAllah: false, last: null };
        rerender('h1');
      } else {
        render({ focus: '[data-scene-done="' + n + '"]' });
      }
      return;
    }

    if (kind === 'check') {
      const row = rungRow(S.rung || 1);
      let done;
      let count;
      if (row.checkType === 'ynp') done = get('done');
      else if (row.checkType === 'count') {
        count = Math.max(0, Math.min(5, parseInt(get('count'), 10) || 0));
        done = count === 5 ? 'yes' : count > 0 ? 'partly' : 'no';
      } else done = 'line';
      const a = recordAction({ kind: 'rung', rung: row.rung, done: done, count: count, forAllah: S.settings.forAllahTap ? flow.forAllah === true : null });
      S.diary.push({
        id: uid(), actionId: a.id, kind: 'rung', rung: row.rung, done: done, count: count,
        voice: get('voice'), noticed: get('noticed'), mind: get('mind'), feel: get('feel'), ts: a.ts
      });
      if (!S.onboarding.done) S.onboarding.done = true; // the first ten minutes end with the first check
      save();
      flow.last = a;
      flow.stage = done === 'no' ? 'slip' : 'done';
      rerender(done === 'no' ? '#slip-title' : '#done-title');
      return;
    }

    if (kind === 'times') {
      C.PRAYERS.forEach(function (p) { S.settings.prayerTimes[p.id] = get(p.id); });
      save();
      scheduleReminder();
      if (!S.onboarding.done && S.onboarding.step === 3) {
        recordAction({ kind: 'setup', done: 'set', text: 'Prayer times and reminder set' });
        S.onboarding.done = true;
        save();
        flow.stage = 'set-done';
        rerender('#done-box h2');
      } else {
        announce('Prayer times saved.');
        render({ focus: '#rem-title' });
      }
      return;
    }

    if (kind === 'review') {
      const choice = get('choice');
      const before = S.rung || 1;
      let after = before;
      if (choice === 'up' && before < 6) after = before + 1;
      if (choice === 'back' && before > 1) after = before - 1;
      const m = daysDoneThisWeek();
      S.reviews.push({ ts: new Date().toISOString(), daysDone: m.yes, partly: m.partly, forWhom: get('forWhom'), choice: choice, rungBefore: before, rungAfter: after });
      if (after !== before) setRung(after, choice);
      save();
      location.hash = '#diary';
      announce('Saved. Your plan card now shows rung ' + after + '.');
      return;
    }
  });

  function exportData() {
    const first = new Date(S.firstOpen).getTime();
    const firstAct = S.firstActionDone ? new Date(S.firstActionDone).getTime() : null;
    const out = {
      app: 'Steward',
      exportedAt: new Date().toISOString(),
      contentVersion: C.version,
      timeToFirstActionSeconds: firstAct ? Math.round((firstAct - first) / 1000) : null,
      data: S
    };
    const d = new Date();
    const name = 'steward-data-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
    download(name, JSON.stringify(out, null, 2), 'application/json');
  }

  // ======================================================================
  // Start
  // ======================================================================

  render();
  scheduleReminder();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  // For tests only: read-only access to state.
  window.__steward = { state: function () { return JSON.parse(JSON.stringify(S)); } };
})();
