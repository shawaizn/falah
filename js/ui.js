/* Steward: shared rendering helpers. */

export const C = window.STEWARD_CONTENT;
export const BADGE_TEXT = 'Awaiting scholar review';

export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function badge(item) {
  if (item && item.reviewed === true) return '';
  return `<span class="badge"><span class="badge-dot" aria-hidden="true"></span>${BADGE_TEXT}</span>`;
}

export function isPending(it) {
  return it.status === C.STATUS.TO_VERIFY || !it.text;
}

// A verse, hadith or note. Without checked wording: the reference and "Text pending", never made-up text.
export function textItem(it) {
  if (it.kind === 'media') return mediaCard(it);
  if (it.kind === 'trick') return trickNote(it);
  const pending = isPending(it);
  const ref = it.kind === 'quran' ? `Quran ${it.ref}` : it.kind === 'hadith' ? it.ref : '';
  const meta = [];
  if (it.kind === 'quran' && !pending) meta.push('Sahih International');
  if (it.kind === 'hadith' && !pending) meta.push('sunnah.com');
  if (it.numberToCheck) meta.push('Verse number to be checked');
  if (it.grade) meta.push(it.grade);
  if (it.also) meta.push(it.also);
  if (it.source && it.kind === 'note') meta.push(it.source);
  if (it.gloss) meta.push(it.gloss);
  if (typeof it.scholarToConfirm === 'string') meta.push(it.scholarToConfirm);
  else if (it.scholarToConfirm) meta.push('Scholar to confirm');

  const kindLabel = it.kind === 'quran' ? 'Quran' : it.kind === 'hadith' ? 'Hadith' : 'Note';
  return `<figure class="text-item kind-${it.kind}" data-status="${esc(it.status)}"${pending ? ' data-pending="true"' : ''}>
    <div class="text-item-head">
      <span class="kind-tag">${kindLabel}</span>
      ${ref ? `<span class="ref">${esc(ref)}</span>` : ''}
      ${badge(it)}
    </div>
    ${pending
      ? `<p class="pending"><span class="pending-mark" aria-hidden="true">…</span> Text pending</p>${it.about ? `<p class="meta">About: ${esc(it.about)}</p>` : ''}`
      : `<blockquote class="quote" dir="auto">${esc(it.text)}</blockquote>`}
    ${meta.length ? `<figcaption class="meta">${meta.map(esc).join(' · ')}</figcaption>` : ''}
  </figure>`;
}

export function mediaCard(m) {
  const fmt = m.format === 'paper' ? 'Paper' : m.format === 'transcript' ? 'Transcript' : 'Video';
  return `<article class="media-card" data-status="${esc(m.status)}">
    <div class="media-thumb" aria-hidden="true"><span class="media-fmt">${fmt}</span></div>
    <div class="media-body">
      <p class="media-creator">${esc(m.creator)}</p>
      <h4 class="media-title">${esc(m.title)}</h4>
      ${m.about ? `<p class="meta">${esc(m.about)}</p>` : ''}
      <p class="meta">Not yet watched and checked against the verses.</p>
      <div class="media-links">
        ${m.links.length
          ? m.links.map(l => `<a class="link-out" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}<span class="visually-hidden"> (opens in a new tab)</span> <span aria-hidden="true">↗</span></a>`).join('')
          : '<span class="pending small">Link pending</span>'}
        ${m.videoPending ? '<span class="pending small">Video link pending</span>' : ''}
      </div>
      ${badge(m)}
    </div>
  </article>`;
}

export function trickNote(t) {
  return `<article class="trick-card side" data-trick="${t.trick}" data-status="${esc(t.status)}">
    <p class="trick-num">Trick ${t.trick}</p>
    <p class="trick-text">${esc(t.text)}</p>
    <p class="meta">Source: ${esc(t.source)}</p>
    ${badge(t)}
  </article>`;
}

export function progressBar(value, max, label) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}" aria-label="${esc(label)}">
    <span class="progress-fill" style="width:${pct}%"></span>
  </div>`;
}

export function minutesFor(scene) {
  const words = [scene.story, ...scene.verses.map(v => v.text || ''), ...scene.sideNotes.map(s => s.text || s.title || '')]
    .join(' ').split(/\s+/).length;
  return Math.max(2, Math.round(words / 160) + 1);
}

export function announce(msg) {
  const live = document.getElementById('live');
  if (!live) return;
  live.textContent = '';
  setTimeout(() => { live.textContent = msg; }, 60);
}

export function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const WORLD_INFO = [
  { id: 'start', title: 'Start here', line: 'How the journey works', scene: 'start', open: false },
  { id: 'allah', title: 'Allah', line: 'Your duty to your Lord', scene: 'allah', open: false },
  { id: 'myself', title: 'Myself', line: 'Self-control · 9 levels', scene: 'myself', open: true },
  { id: 'others', title: 'Other people', line: 'Family, friends, neighbours', scene: 'others', open: false }
];
