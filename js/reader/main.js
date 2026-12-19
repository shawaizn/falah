/* Steward reader: cover, reading view, contents, bookmarks, highlights, notes, search, settings. */
import { store, DEFAULT_SETTINGS } from './store.js';
import { loadBook, renderSection, sectionIndex, sectionById } from './book.js';
import { Paginator } from './paginator.js';
import { quoteFromRange, rangeFromQuote, wrapRange, unwrap } from './annotate.js';
import { worldScene } from '../art.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const WPM = 220;

const els = {
  cover: $('#cover'),
  reader: $('#reader'),
  viewport: $('#viewport'),
  box: $('#box'),
  flow: $('#flow'),
  title: $('#r-title'),
  label: $('#r-label'),
  pageInfo: $('#r-page'),
  timeInfo: $('#r-time'),
  bookBar: $('#r-bookbar'),
  scrub: $('#r-scrub'),
  ribbon: $('#ribbon'),
  bmBtn: $('[data-act="bookmark"]'),
  live: $('#live'),
  pop: $('#sel-pop'),
  fnPop: $('#fn-pop')
};

let book = null;
let current = null;           // current section
let pager = null;
let lastAnnounced = '';

function announce(msg) {
  if (msg === lastAnnounced) return;
  lastAnnounced = msg;
  els.live.textContent = msg;
}

/* ====================================================================
   Settings
   ==================================================================== */

const SIZES = [0.92, 1, 1.08, 1.17, 1.28, 1.42, 1.58];
const LEADING = [1.45, 1.65, 1.88];
const FONTS = {
  literata: '"Literata", Georgia, serif',
  fraunces: '"Fraunces", Georgia, serif',
  atkinson: '"Atkinson Hyperlegible", system-ui, sans-serif',
  inter: '"Inter", system-ui, sans-serif'
};

function applySettings() {
  const s = store.state.settings;
  document.body.dataset.theme = s.theme;
  const f = els.flow;
  f.style.setProperty('--b-size', SIZES[s.size - 1] + 'rem');
  f.style.setProperty('--b-leading', LEADING[s.leading - 1]);
  f.style.setProperty('--b-font', FONTS[s.font]);
  f.classList.toggle('justify', !!s.justify);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--r-bg').trim() || '#0b0d26';
}

/* ====================================================================
   Opening sections and turning pages
   ==================================================================== */

// Waits for the fonts the current settings use, so pages are counted with the real text.
const FAMILY = { literata: 'Literata', fraunces: 'Fraunces', atkinson: 'Atkinson Hyperlegible', inter: 'Inter' };
async function ensureFonts() {
  const fam = FAMILY[store.state.settings.font] || 'Literata';
  try {
    await Promise.all([
      document.fonts.load(`1em "${fam}"`), document.fonts.load(`italic 1em "${fam}"`), document.fonts.load(`700 1em "${fam}"`),
      document.fonts.load('800 1em Fraunces'), document.fonts.load('600 1em Inter')
    ]);
  } catch (e) { /* a missing font falls back; layout continues */ }
}

async function layoutAndKeep(anchorIndex) {
  applySettings();
  await ensureFonts();
  pager.layout(store.state.settings);
  if (anchorIndex != null) pager.goToAnchor(anchorIndex);
  updateUI();
}

async function openSection(id, opts = {}) {
  const sec = sectionById(id) || book.sections[0];
  const same = current && current.id === sec.id;
  current = sec;
  if (!same) {
    renderSection(els.flow, sec);
    applySettings();
    applyHighlights();
    els.viewport.scrollTop = 0;
  }
  els.flow.classList.remove('animate');
  pager.layout(store.state.settings);
  await ensureFonts();
  pager.layout(store.state.settings);

  if (opts.range) {
    pager.reveal(opts.range, false);
  } else if (opts.anchor != null) {
    pager.goToAnchor(opts.anchor);
  } else if (opts.last) {
    pager.mode === 'scroll' ? pager.goToFraction(1) : pager.show(pager.views - 1, false);
  } else if (opts.fraction != null) {
    pager.goToFraction(opts.fraction);
  } else {
    pager.goToFraction(0);
  }
  if (!same) els.flow.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: reduceMotion() ? 0 : 260 });
  if (location.hash !== `#/read/${sec.id}`) history.replaceState(null, '', `#/read/${sec.id}`);
  savePosition();
  updateUI();
}

function next() {
  if (pager.mode === 'paged' && pager.view < pager.views - 1) {
    pager.show(pager.view + 1, !reduceMotion());
    afterTurn();
    return true;
  }
  const i = sectionIndex(current.id);
  if (i < book.sections.length - 1) { store.markFinished(current.id); openSection(book.sections[i + 1].id); return true; }
  store.markFinished(current.id);
  announce('End of the book.');
  return false;
}

function prev() {
  if (pager.mode === 'paged' && pager.view > 0) {
    pager.show(pager.view - 1, !reduceMotion());
    afterTurn();
    return true;
  }
  const i = sectionIndex(current.id);
  if (i > 0) { openSection(book.sections[i - 1].id, { last: true }); return true; }
  return false;
}

function afterTurn() {
  hidePopovers();
  if (pager.mode === 'paged' && pager.view === pager.views - 1) store.markFinished(current.id);
  savePosition();
  updateUI();
}

// The position is saved once the page has stopped moving (a turn slides for about 0.4 s),
// because the anchor is read from what is on screen.
let saveTimer = null;
function savePosition() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!current) return;
    store.setPosition({ section: current.id, fraction: pager.fraction(), anchor: pager.anchor() });
  }, reduceMotion() ? 60 : 480);
}
window.addEventListener('pagehide', () => {
  if (current && !els.reader.hidden) store.setPosition({ section: current.id, fraction: pager.fraction(), anchor: pager.anchor() });
});

/* ====================================================================
   Reader chrome: title, page numbers, progress, bookmark state
   ==================================================================== */

function pagesLabel() {
  if (pager.mode === 'scroll') return `${Math.round(pager.fraction() * 100)}% of this section`;
  const total = pager.views * pager.ppv;
  const first = pager.view * pager.ppv + 1;
  const last = Math.min(total, first + pager.ppv - 1);
  return pager.ppv === 2 ? `Pages ${first}–${last} of ${total}` : `Page ${first} of ${total}`;
}

function currentBookmark() {
  const [a, b] = pager.span();
  return store.state.bookmarks.find(bm => bm.section === current.id && bm.fraction >= a - 1e-6 && bm.fraction < b - 1e-6);
}

function updateUI() {
  if (!current) return;
  els.title.textContent = current.title;
  els.label.textContent = current.part || current.label || book.title;
  const frac = pager.fraction();
  const readWords = current.startWords + frac * current.words;
  const pct = Math.round((readWords / book.totalWords) * 100);
  const minsLeft = Math.max(0, Math.ceil(((1 - frac) * current.words) / WPM));
  els.pageInfo.textContent = pagesLabel();
  const narrow = window.innerWidth < 520;
  els.timeInfo.textContent = narrow
    ? `${minsLeft ? `${minsLeft} min left` : 'End'} · ${pct}%`
    : `${minsLeft ? `${minsLeft} min left in ${current.type === 'chapter' ? 'chapter' : 'section'}` : 'End of section'} · ${pct}% of book`;
  els.bookBar.style.width = pct + '%';
  els.bookBar.parentElement.setAttribute('aria-valuenow', pct);
  els.scrub.hidden = pager.mode === 'scroll' || pager.views < 2;
  els.scrub.max = String(pager.views);
  els.scrub.value = String(pager.view + 1);
  els.scrub.setAttribute('aria-valuetext', pagesLabel());
  const bm = currentBookmark();
  els.ribbon.hidden = !bm;
  els.bmBtn.setAttribute('aria-pressed', String(!!bm));
  els.bmBtn.setAttribute('aria-label', bm ? 'Remove bookmark from this page' : 'Bookmark this page');
  $('[data-act="prev"]').disabled = pager.view === 0 && sectionIndex(current.id) === 0 && pager.mode === 'paged';
  $('[data-act="next"]').disabled = pager.mode === 'paged' && pager.view === pager.views - 1 && sectionIndex(current.id) === book.sections.length - 1;
  const endNav = $('#end-nav');
  if (endNav) endNav.hidden = pager.mode !== 'scroll';
  announce(`${current.title}. ${pagesLabel()}.`);
}

/* ====================================================================
   Cover
   ==================================================================== */

function renderCover() {
  const pos = store.state.position;
  const sec = pos ? sectionById(pos.section) : null;
  const chapters = book.sections.filter(s => s.type === 'chapter').length;
  const mins = Math.round(book.totalWords / WPM);
  const pct = sec ? Math.round(((sec.startWords + (pos.fraction || 0) * sec.words) / book.totalWords) * 100) : 0;
  const hcount = store.state.highlights.length;
  els.cover.innerHTML = `
    <div class="cover-art" aria-hidden="true">${worldScene(book.cover.scene || 'myself')}</div>
    <div class="cover-layout">
      <div class="book-cover" role="img" aria-label="Cover: ${esc(book.title)}, ${esc(book.subtitle)}, by ${esc(book.author)}">
        <div class="bc-art" aria-hidden="true">${worldScene(book.cover.scene || 'myself')}</div>
        <div class="bc-shade" aria-hidden="true"></div>
        <div class="bc-text" aria-hidden="true">
          <span class="bc-kicker">${esc(book.cover.kicker || '')}</span>
          <span class="bc-title">${esc(book.title)}</span>
          <span class="bc-sub">${esc(book.subtitle)}</span>
          <span class="bc-author">${esc(book.author)}</span>
        </div>
        <span class="bc-spine" aria-hidden="true"></span>
      </div>
      <div class="cover-info">
        <p class="eyebrow">${esc(book.edition || '')}</p>
        <h1 class="cover-title">${esc(book.title)}</h1>
        <p class="cover-sub">${esc(book.subtitle)}</p>
        <p class="cover-meta">${chapters} chapters · about ${mins} minutes · ${esc(book.author)}</p>
        <div class="cover-actions">
          ${sec
            ? `<a class="btn btn-gold btn-lg" href="#/read/${esc(sec.id)}" data-resume>Continue reading</a>
               <p class="cover-resume">${esc(sec.label ? sec.label + ': ' : '')}${esc(sec.title)} · ${pct}% of the book</p>`
            : `<a class="btn btn-gold btn-lg" href="#/read/${esc(book.sections[0].id)}">Start reading</a>`}
          <button type="button" class="btn btn-ghost" data-act="contents">Contents</button>
        </div>
        <p class="cover-download"><button type="button" class="link-btn" data-act="download-epub">Download as EPUB</button> <span class="epub-status" aria-live="polite"></span></p>
        ${hcount || store.state.bookmarks.length ? `<p class="cover-stats">${hcount} highlight${hcount === 1 ? '' : 's'} · ${store.state.bookmarks.length} bookmark${store.state.bookmarks.length === 1 ? '' : 's'}</p>` : ''}
        <p class="cover-note">Draft edition. Nothing in this book has been reviewed by a scholar yet.</p>
      </div>
    </div>`;
}

/* ====================================================================
   Drawer: contents, bookmarks, highlights and notes
   ==================================================================== */

const drawer = $('#drawer');
let drawerTab = 'contents';

function renderDrawer() {
  $$('[data-tab]', drawer).forEach(t => t.setAttribute('aria-selected', String(t.dataset.tab === drawerTab)));
  const body = $('#drawer-body');
  if (drawerTab === 'contents') {
    let part = null;
    let html = '<ol class="toc" role="list">';
    book.sections.filter(s => s.toc).forEach(s => {
      if (s.part && s.part !== part) { part = s.part; html += `<li class="toc-part" role="presentation">${esc(part)}</li>`; }
      const here = current && current.id === s.id;
      const done = store.state.finished[s.id];
      html += `<li><a href="#/read/${esc(s.id)}" class="toc-link${here ? ' here' : ''}" ${here ? 'aria-current="true"' : ''}>
        <span class="toc-label">${esc(s.label)}</span><span class="toc-title">${esc(s.title)}</span>
        <span class="toc-meta">${done ? 'Read' : `${Math.max(1, Math.round(s.words / WPM))} min`}</span></a></li>`;
    });
    body.innerHTML = html + '</ol>';
  } else if (drawerTab === 'bookmarks') {
    const bms = [...store.state.bookmarks].sort((a, b) => sectionIndex(a.section) - sectionIndex(b.section) || a.fraction - b.fraction);
    body.innerHTML = bms.length ? `<ul class="annot-list" role="list">${bms.map(b => {
      const s = sectionById(b.section);
      return `<li><button type="button" class="annot" data-act="goto-bookmark" data-id="${b.id}">
        <span class="annot-where">${esc(s ? (s.label || s.title) : '')} · ${Math.round(b.fraction * 100)}%</span>
        <span class="annot-text">${esc(b.excerpt)}</span></button>
        <button type="button" class="icon-btn small" data-act="del-bookmark" data-id="${b.id}" aria-label="Delete bookmark"><span aria-hidden="true">✕</span></button></li>`;
    }).join('')}</ul>` : '<p class="empty">No bookmarks yet. Tap the ribbon at the top while reading to mark a page.</p>';
  } else {
    const hs = [...store.state.highlights].sort((a, b) => sectionIndex(a.section) - sectionIndex(b.section));
    body.innerHTML = hs.length ? `<div class="annot-tools"><button type="button" class="btn btn-ghost btn-sm" data-act="export-md">Export as text</button></div>
      <ul class="annot-list" role="list">${hs.map(h => {
      const s = sectionById(h.section);
      return `<li><button type="button" class="annot" data-act="goto-highlight" data-id="${h.id}">
        <span class="annot-where"><span class="swatch" data-color="${h.color}" aria-hidden="true"></span>${esc(s ? (s.label || s.title) : '')}</span>
        <span class="annot-text quote">${esc(h.quote.exact.length > 180 ? h.quote.exact.slice(0, 178) + '…' : h.quote.exact)}</span>
        ${h.note ? `<span class="annot-note">${esc(h.note)}</span>` : ''}</button></li>`;
    }).join('')}</ul>` : '<p class="empty">No highlights yet. Select any text while reading to highlight it or add a note.</p>';
  }
}

function openDrawer(tab) {
  if (tab) drawerTab = tab;
  renderDrawer();
  if (!drawer.open) drawer.showModal();
  const here = $('.toc-link.here', drawer);
  if (here) here.scrollIntoView({ block: 'center' });
}

/* ====================================================================
   Highlights and notes
   ==================================================================== */

function applyHighlights() {
  store.state.highlights.filter(h => h.section === current.id).forEach(paintHighlight);
}

function paintHighlight(h) {
  const range = rangeFromQuote(els.flow, h.quote);
  if (!range) return [];
  return wrapRange(range, () => {
    const m = document.createElement('mark');
    m.className = 'hl' + (h.note ? ' has-note' : '');
    m.dataset.id = h.id;
    m.dataset.color = h.color;
    m.tabIndex = -1;
    return m;
  });
}

function repaintHighlight(h) {
  unwrap(`mark.hl[data-id="${h.id}"]`, els.flow);
  if (store.state.highlights.some(x => x.id === h.id)) paintHighlight(h);
}

let popState = null;   // { kind: 'new', range } or { kind: 'edit', id }

function showSelPopover(rect, state) {
  popState = state;
  const pop = els.pop;
  const isEdit = state.kind === 'edit';
  const h = isEdit ? store.state.highlights.find(x => x.id === state.id) : null;
  $('[data-act="hl-delete"]', pop).hidden = !isEdit;
  $('[data-act="hl-note"]', pop).textContent = h && h.note ? 'Edit note' : 'Note';
  $$('[data-act="hl-color"]', pop).forEach(b => b.setAttribute('aria-pressed', String(!!h && h.color === b.dataset.color)));
  pop.hidden = false;
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = rect.left + rect.width / 2 - pw / 2;
  x = Math.max(8, Math.min(window.innerWidth - pw - 8, x));
  let y = rect.top - ph - 10;
  if (y < 8) y = rect.bottom + 10;
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
}

function hidePopovers() {
  els.pop.hidden = true;
  els.fnPop.hidden = true;
  popState = null;
}

function selectionInFlow() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!els.flow.contains(r.commonAncestorContainer)) return null;
  if (!r.toString().trim()) return null;
  return r;
}

function createHighlight(range, color) {
  const quote = quoteFromRange(els.flow, range);
  if (!quote || !quote.exact.trim()) return null;
  const h = store.addHighlight({ section: current.id, quote, color });
  window.getSelection().removeAllRanges();
  paintHighlight(h);
  announce('Highlighted.');
  return h;
}

const noteDlg = $('#note-dlg');
let noteFor = null;

function openNote(h) {
  noteFor = h.id;
  $('#note-quote').textContent = h.quote.exact.length > 220 ? h.quote.exact.slice(0, 218) + '…' : h.quote.exact;
  $('#note-text').value = h.note || '';
  noteDlg.showModal();
  $('#note-text').focus();
}

/* ====================================================================
   Search
   ==================================================================== */

const searchDlg = $('#search');

function runSearch(q) {
  const out = $('#search-results');
  q = q.trim();
  if (q.length < 2) { out.innerHTML = '<p class="empty">Type at least two letters.</p>'; return; }
  const needle = q.toLowerCase();
  const results = [];
  book.sections.forEach(sec => {
    const text = sec.text;
    const lower = text.toLowerCase();
    let at = lower.indexOf(needle);
    while (at !== -1 && results.length < 200) {
      results.push({ sec, at, len: q.length, text });
      at = lower.indexOf(needle, at + needle.length);
    }
  });
  if (!results.length) { out.innerHTML = `<p class="empty">No results for “${esc(q)}”.</p>`; return; }
  out.innerHTML = `<p class="search-count" role="status">${results.length}${results.length === 200 ? '+' : ''} result${results.length === 1 ? '' : 's'}</p><ul class="annot-list" role="list">${results.map((r, i) => {
    const a = Math.max(0, r.at - 60), b = Math.min(r.text.length, r.at + r.len + 60);
    const snip = (a > 0 ? '…' : '') + esc(r.text.slice(a, r.at)) + '<mark>' + esc(r.text.slice(r.at, r.at + r.len)) + '</mark>' + esc(r.text.slice(r.at + r.len, b)) + (b < r.text.length ? '…' : '');
    return `<li><button type="button" class="annot" data-act="goto-result" data-i="${i}"><span class="annot-where">${esc(r.sec.label || r.sec.title)}</span><span class="annot-text">${snip}</span></button></li>`;
  }).join('')}</ul>`;
  out._results = results;
}

async function gotoResult(r) {
  searchDlg.close();
  // The search text is whitespace-collapsed; find the same words in the live text.
  const words = r.text.slice(r.at, r.at + r.len);
  const before = r.text.slice(Math.max(0, r.at - 24), r.at);
  await openSection(r.sec.id);
  unwrap('mark.search-hit', els.flow);
  let range = findNormalized(words, before);
  if (!range) return;
  const marks = wrapRange(range, () => { const m = document.createElement('mark'); m.className = 'search-hit'; return m; });
  if (marks[0]) { pager.reveal(marks[0], false); updateUI(); savePosition(); }
  setTimeout(() => unwrap('mark.search-hit', els.flow), 4000);
}

// Finds text in the flow, ignoring differences in whitespace.
function findNormalized(words, before) {
  const walker = document.createTreeWalker(els.flow, NodeFilter.SHOW_TEXT);
  const map = [];
  let norm = '';
  let n, lastSpace = true;
  while ((n = walker.nextNode())) {
    if (n.parentElement.closest('svg')) continue;
    for (let i = 0; i < n.data.length; i++) {
      const c = n.data[i];
      const space = /\s/.test(c);
      if (space && lastSpace) continue;
      norm += space ? ' ' : c;
      map.push([n, i]);
      lastSpace = space;
    }
  }
  const lower = norm.toLowerCase();
  const target = words.toLowerCase();
  let best = -1, bestScore = -1, at = lower.indexOf(target);
  const pre = before.toLowerCase();
  while (at !== -1) {
    let sc = 0;
    for (let i = 1; i <= pre.length && at - i >= 0; i++) { if (lower[at - i] === pre[pre.length - i]) sc++; else break; }
    if (sc > bestScore) { best = at; bestScore = sc; }
    at = lower.indexOf(target, at + 1);
  }
  if (best < 0) return null;
  const [sn, so] = map[best];
  const [en, eo] = map[best + target.length - 1];
  const range = document.createRange();
  range.setStart(sn, so);
  range.setEnd(en, eo + 1);
  return range;
}

/* ====================================================================
   Settings dialog
   ==================================================================== */

const settingsDlg = $('#settings');

function syncSettingsForm() {
  const s = store.state.settings;
  $$('input[name]', settingsDlg).forEach(inp => {
    const v = s[inp.name];
    if (inp.type === 'checkbox') inp.checked = !!v;
    else if (inp.type === 'radio') inp.checked = String(v) === inp.value;
    else if (inp.type === 'range') inp.value = v;
  });
  $('#size-out').textContent = `${Math.round(SIZES[s.size - 1] * 100)}%`;
}

settingsDlg.addEventListener('input', e => {
  const inp = e.target;
  if (!inp.name) return;
  const anchor = pager && current ? pager.anchor() : null;
  let v = inp.type === 'checkbox' ? inp.checked : inp.value;
  if (['size', 'leading', 'margins'].includes(inp.name)) v = parseInt(v, 10);
  store.setSetting(inp.name, v);
  syncSettingsForm();
  if (current) layoutAndKeep(anchor).then(savePosition);
  else applySettings();
});

/* ====================================================================
   Routing
   ==================================================================== */

async function route() {
  const m = location.hash.match(/^#\/read\/([\w-]+)/);
  hidePopovers();
  $$('dialog[open]').forEach(d => d.close());
  if (m) {
    els.cover.hidden = true;
    els.reader.hidden = false;
    document.body.classList.add('reading');
    const pos = store.state.position;
    const resume = pos && pos.section === m[1] && (!current || current.id !== m[1]);
    if (!current || current.id !== m[1]) {
      await openSection(m[1], resume ? { anchor: pos.anchor, fraction: pos.fraction } : {});
    } else {
      pager.layout(store.state.settings);
      updateUI();
    }
    els.viewport.focus({ preventScroll: true });
  } else {
    document.body.classList.remove('reading');
    els.reader.hidden = true;
    els.cover.hidden = false;
    renderCover();
    const h = $('h1', els.cover);
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
}

window.addEventListener('hashchange', route);

/* ====================================================================
   Events
   ==================================================================== */

document.addEventListener('click', async e => {
  const t = e.target;

  // Footnote references open a small popover instead of jumping.
  const ref = t.closest('a.noteref');
  if (ref && els.flow.contains(ref)) {
    e.preventDefault();
    const fn = els.flow.querySelector(ref.getAttribute('href'));
    if (fn) {
      const p = els.fnPop;
      $('#fn-text').innerHTML = fn.innerHTML.replace(/<a class="backlink"[^>]*>.*?<\/a>/, '');
      p.hidden = false;
      const r = ref.getBoundingClientRect();
      const pw = p.offsetWidth;
      p.style.left = Math.max(8, Math.min(innerWidth - pw - 8, r.left - pw / 2)) + 'px';
      p.style.top = Math.min(innerHeight - p.offsetHeight - 8, r.bottom + 8) + 'px';
      $('[data-act="fn-close"]').focus();
    }
    return;
  }

  // A tap on a highlight opens its menu.
  const mark = t.closest('mark.hl');
  if (mark && els.flow.contains(mark) && !selectionInFlow()) {
    showSelPopover(mark.getBoundingClientRect(), { kind: 'edit', id: mark.dataset.id });
    return;
  }

  const act = t.closest('[data-act]');
  if (act) {
    const a = act.dataset.act;
    switch (a) {
      case 'next': next(); return;
      case 'prev': prev(); return;
      case 'contents': openDrawer('contents'); return;
      case 'bookmarks': openDrawer('bookmarks'); return;
      case 'notes': openDrawer('notes'); return;
      case 'tab': drawerTab = act.dataset.tab; renderDrawer(); return;
      case 'search': searchDlg.showModal(); $('#search-input').select(); return;
      case 'settings': syncSettingsForm(); settingsDlg.showModal(); return;
      case 'cover': location.hash = '#/'; return;
      case 'bookmark': {
        const bm = currentBookmark();
        if (bm) { store.removeBookmark(bm.id); announce('Bookmark removed.'); }
        else { store.addBookmark({ section: current.id, fraction: pager.span()[0], anchor: pager.anchor(), excerpt: pager.excerpt() }); announce('Page bookmarked.'); }
        updateUI();
        return;
      }
      case 'goto-bookmark': {
        const b = store.state.bookmarks.find(x => x.id === act.dataset.id);
        drawer.close();
        if (b) { if (location.hash !== `#/read/${b.section}`) { els.cover.hidden = true; els.reader.hidden = false; document.body.classList.add('reading'); } await openSection(b.section, { anchor: b.anchor, fraction: b.fraction }); }
        return;
      }
      case 'del-bookmark': store.removeBookmark(act.dataset.id); renderDrawer(); if (current) updateUI(); return;
      case 'goto-highlight': {
        const h = store.state.highlights.find(x => x.id === act.dataset.id);
        drawer.close();
        if (!h) return;
        els.cover.hidden = true; els.reader.hidden = false; document.body.classList.add('reading');
        await openSection(h.section);
        const m = els.flow.querySelector(`mark.hl[data-id="${h.id}"]`);
        if (m) { pager.reveal(m, false); updateUI(); savePosition(); }
        return;
      }
      case 'goto-result': {
        const r = $('#search-results')._results[+act.dataset.i];
        if (r) { els.cover.hidden = true; els.reader.hidden = false; document.body.classList.add('reading'); gotoResult(r); }
        return;
      }
      case 'hl-color': {
        if (popState && popState.kind === 'new') createHighlight(popState.range, act.dataset.color);
        else if (popState && popState.kind === 'edit') { const h = store.updateHighlight(popState.id, { color: act.dataset.color }); repaintHighlight(h); }
        hidePopovers();
        return;
      }
      case 'hl-note': {
        let h = null;
        if (popState && popState.kind === 'new') h = createHighlight(popState.range, 'yellow');
        else if (popState) h = store.state.highlights.find(x => x.id === popState.id);
        hidePopovers();
        if (h) openNote(h);
        return;
      }
      case 'hl-copy': {
        const text = popState && popState.kind === 'new' ? popState.range.toString() : (store.state.highlights.find(x => x.id === popState?.id)?.quote.exact || '');
        navigator.clipboard?.writeText(`“${text.trim()}” (${book.title}, ${current.label ? current.label + ': ' : ''}${current.title})`).then(() => announce('Copied.')).catch(() => {});
        hidePopovers();
        window.getSelection().removeAllRanges();
        return;
      }
      case 'hl-delete': {
        if (popState && popState.kind === 'edit') { const id = popState.id; store.removeHighlight(id); unwrap(`mark.hl[data-id="${id}"]`, els.flow); announce('Highlight deleted.'); }
        hidePopovers();
        return;
      }
      case 'note-save': {
        const h = store.updateHighlight(noteFor, { note: $('#note-text').value.trim() });
        noteDlg.close();
        if (h) repaintHighlight(h);
        announce('Note saved.');
        return;
      }
      case 'note-cancel': noteDlg.close(); return;
      case 'fn-close': els.fnPop.hidden = true; return;
      case 'download-epub': downloadEpub(act); return;
      case 'export-md': download(`${slug(book.title)}-highlights.md`, store.exportMarkdown(book), 'text/markdown'); return;
      case 'export-json': download(`${slug(book.title)}-reader-data.json`, store.exportJSON(book), 'application/json'); return;
      case 'delete-ask': $('#delete-confirm').hidden = false; $('[data-act="delete-yes"]').focus(); return;
      case 'delete-no': $('#delete-confirm').hidden = true; return;
      case 'delete-yes': {
        store.wipe();
        $('#delete-confirm').hidden = true;
        settingsDlg.close();
        unwrap('mark.hl', els.flow);
        applySettings();
        syncSettingsForm();
        announce('Your reading data has been deleted.');
        location.hash = '#/';
        if (location.hash === '#/') route();
        return;
      }
      case 'reset-settings': {
        const anchor = pager.anchor();
        store.update(s => { s.settings = { ...DEFAULT_SETTINGS }; });
        syncSettingsForm();
        if (current) layoutAndKeep(anchor);
        return;
      }
    }
    return;
  }

  // Close popovers when clicking elsewhere.
  if (!t.closest('#sel-pop, #fn-pop')) { if (!els.pop.hidden || !els.fnPop.hidden) { hidePopovers(); return; } }

  // Tap zones on the page: left third back, right third forward, middle shows or hides the bars.
  if (els.viewport.contains(t) && !t.closest('a, button') && pager && pager.mode === 'paged' && !selectionInFlow()) {
    const r = els.viewport.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (x < 0.3) prev();
    else if (x > 0.7) next();
    else document.body.classList.toggle('chrome-hidden');
  }
});

// Show the highlight menu when text is selected.
let selTimer = null;
document.addEventListener('selectionchange', () => {
  clearTimeout(selTimer);
  selTimer = setTimeout(() => {
    const r = selectionInFlow();
    if (r) showSelPopover(r.getBoundingClientRect(), { kind: 'new', range: r.cloneRange() });
    else if (popState && popState.kind === 'new') hidePopovers();
  }, 220);
});

// Swipe to turn pages.
let touch = null;
els.viewport.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) { touch = null; return; }
  touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
}, { passive: true });
els.viewport.addEventListener('touchend', e => {
  if (!touch || pager.mode !== 'paged') return;
  const dx = e.changedTouches[0].clientX - touch.x;
  const dy = e.changedTouches[0].clientY - touch.y;
  const quick = Date.now() - touch.t < 600;
  touch = null;
  if (selectionInFlow()) return;
  if (quick && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    e.preventDefault();
    dx < 0 ? next() : prev();
  }
});

// Scroll mode: keep track of position.
els.viewport.addEventListener('scroll', () => {
  if (pager && pager.mode === 'scroll') { savePosition(); updateUI(); }
}, { passive: true });

// Keyboard.
document.addEventListener('keydown', e => {
  if (els.reader.hidden || document.querySelector('dialog[open]')) return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape') { if (!els.pop.hidden || !els.fnPop.hidden) hidePopovers(); else location.hash = '#/'; return; }
  if (pager.mode !== 'paged') return;
  if (['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey)) { e.preventDefault(); prev(); }
  else if (e.key === 'Home') { e.preventDefault(); pager.show(0); afterTurn(); }
  else if (e.key === 'End') { e.preventDefault(); pager.show(pager.views - 1); afterTurn(); }
});

// Keyboard focus on a link on another page: bring that page into view.
els.flow.addEventListener('focusin', e => {
  if (pager.mode === 'paged' && e.target !== els.flow) { const v = pager.viewOf(e.target); if (v !== pager.view) { pager.show(v, false); afterTurn(); } }
});

els.scrub.addEventListener('input', () => { pager.show(parseInt(els.scrub.value, 10) - 1, false); afterTurn(); });

$('#search-input').addEventListener('input', e => runSearch(e.target.value));
$('#search-form').addEventListener('submit', e => { e.preventDefault(); runSearch($('#search-input').value); });

// Closing a dialog by clicking its backdrop.
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

// Keep the place when the window changes size.
let resizeTimer = null;
let lastSize = '';
new ResizeObserver(() => {
  if (!current || els.reader.hidden) return;
  const size = `${els.viewport.clientWidth}x${els.viewport.clientHeight}`;
  if (size === lastSize) return;
  const first = !lastSize;
  lastSize = size;
  if (first) return;               // the first report is the opening layout, already done
  clearTimeout(resizeTimer);
  // The old layout stays in place until we re-lay it, so the anchor is read just before.
  resizeTimer = setTimeout(() => layoutAndKeep(pager.anchor()), 120);
}).observe(els.viewport);

let epubBusy = false;
async function downloadEpub(button) {
  if (epubBusy) return;
  epubBusy = true;
  const statuses = $$('.epub-status');
  const say = msg => { statuses.forEach(el => { el.textContent = msg; }); };
  const label = button.textContent;
  $$('[data-act="download-epub"]').forEach(b => { b.disabled = true; });
  button.textContent = 'Preparing…';
  try {
    const { buildEpub } = await import('./epub.js');
    const blob = await buildEpub(book, step => say(step + '…'));
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${slug(book.title)}.epub`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    say(`Ready: ${slug(book.title)}.epub (${(blob.size / 1024 / 1024).toFixed(1)} MB).`);
    announce('The EPUB file has been downloaded.');
  } catch (e) {
    say('Sorry, the EPUB could not be made. ' + (e && e.message ? e.message : ''));
  } finally {
    button.textContent = label;
    $$('[data-act="download-epub"]').forEach(b => { b.disabled = false; });
    epubBusy = false;
  }
}

function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ====================================================================
   Start
   ==================================================================== */

(async function start() {
  applySettings();
  book = await loadBook();
  pager = new Paginator(els.viewport, els.box, els.flow);
  document.title = book.title;
  $('#about-edition').textContent = `${book.title} · ${book.edition} · ${book.author}`;
  await route();
  document.body.classList.add('ready');
})();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// For tests only: a read-only view of the state and the pager.
window.__reader = {
  state: () => JSON.parse(JSON.stringify(store.state)),
  pager: () => pager && { view: pager.view, views: pager.views, mode: pager.mode, ppv: pager.ppv },
  section: () => current && current.id,
  anchor: () => pager && pager.anchor()
};
