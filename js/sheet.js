/* Steward: one bottom sheet (a modal dialog) for secondary content, and swipeable card decks. */

let dlg = null;

export function openSheet(html, labelId) {
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.className = 'sheet';
    document.body.appendChild(dlg);
    // A click on the backdrop closes the sheet.
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  }
  dlg.innerHTML = `<div class="sheet-inner">
    <span class="sheet-grip" aria-hidden="true"></span>
    <button type="button" class="icon-btn sheet-close" data-close aria-label="Close"><span aria-hidden="true">✕</span></button>
    ${html}
  </div>`;
  if (labelId) dlg.setAttribute('aria-labelledby', labelId); else dlg.removeAttribute('aria-labelledby');
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.sheet-inner').scrollTop = 0;
  initDecks(dlg);
  return dlg;
}

export function closeSheet() { if (dlg && dlg.open) dlg.close(); }
export function sheetOpen() { return !!(dlg && dlg.open); }

/* ---------------- Decks ---------------- */

export function deck(slides, label, moreLabel) {
  if (slides.length === 1) return `<div class="deck single">${slides[0]}</div>`;
  return `<div class="deck" data-deck role="region" aria-roledescription="carousel" aria-label="${label}" ${moreLabel ? `data-more="${moreLabel}"` : ''}>
    <div class="deck-track" tabindex="0">
      ${slides.map((s, i) => `<div class="deck-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${slides.length}">${s}</div>`).join('')}
    </div>
    <div class="deck-nav">
      <button type="button" class="deck-btn" data-deck-dir="-1" aria-label="Previous"><span aria-hidden="true">‹</span></button>
      <span class="deck-dots" aria-hidden="true">${slides.map(() => '<span class="deck-dot"></span>').join('')}</span>
      <span class="deck-count" aria-live="polite"></span>
      <button type="button" class="deck-btn" data-deck-dir="1" aria-label="Next"><span aria-hidden="true">›</span></button>
    </div>
  </div>`;
}

function slidesOf(d) { return [...d.querySelectorAll('.deck-slide')]; }

// Index of the first slide that is mostly in view.
function current(d) {
  const track = d.querySelector('.deck-track');
  const slides = slidesOf(d);
  const left = track.scrollLeft;
  let best = 0, dist = Infinity;
  slides.forEach((s, i) => { const dd = Math.abs(s.offsetLeft - track.offsetLeft - left); if (dd < dist) { dist = dd; best = i; } });
  return best;
}

function visibleCount(d) {
  const track = d.querySelector('.deck-track');
  const s = slidesOf(d)[0];
  return Math.max(1, Math.round(track.clientWidth / (s.offsetWidth || 1)));
}

export function deckAtEnd(d) {
  return current(d) + visibleCount(d) >= slidesOf(d).length;
}

// Moves a deck by one slide. Returns false if it is already at that end.
export function deckStep(d, dir) {
  const slides = slidesOf(d);
  const i = current(d);
  const target = i + dir;
  if (dir > 0 && deckAtEnd(d)) return false;
  if (target < 0) return false;
  const track = d.querySelector('.deck-track');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollTo({ left: slides[target].offsetLeft - track.offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
  if (reduce) update(d);
  return true;
}

function update(d) {
  const i = current(d);
  const n = slidesOf(d).length;
  const vis = visibleCount(d);
  d.querySelectorAll('.deck-dot').forEach((dot, k) => dot.classList.toggle('on', k >= i && k < i + vis));
  const count = d.querySelector('.deck-count');
  if (count) count.textContent = vis > 1 ? '' : `${i + 1} of ${n}`;
  const [prev, next] = d.querySelectorAll('.deck-btn');
  if (prev) prev.disabled = i === 0;
  if (next) next.disabled = deckAtEnd(d);
  // The main "Next" button says what comes next while cards remain.
  const more = d.dataset.more;
  const label = document.querySelector('[data-key="next"] .next-label');
  if (more && label) {
    if (!label.dataset.base) label.dataset.base = label.textContent;
    label.textContent = deckAtEnd(d) ? label.dataset.base : more;
  }
}

export function initDecks(root) {
  root.querySelectorAll('[data-deck]').forEach(d => {
    const track = d.querySelector('.deck-track');
    let t;
    track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => update(d), 60); }, { passive: true });
    d.querySelectorAll('[data-deck-dir]').forEach(b => b.addEventListener('click', () => deckStep(d, +b.dataset.deckDir)));
    update(d);
  });
}
