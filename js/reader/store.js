/* Reader state, kept on this device in localStorage. */

const KEY = 'steward-book.v1';

export const DEFAULT_SETTINGS = {
  theme: 'paper',        // paper | sepia | dusk | night
  font: 'literata',      // literata | fraunces | atkinson | inter
  size: 3,               // 1..7
  leading: 2,            // 1..3
  margins: 2,            // 1..3
  layout: 'paged',       // paged | scroll
  justify: false,
  spread: true           // two pages side by side on wide screens
};

function fresh() {
  return {
    version: 1,
    firstOpen: new Date().toISOString(),
    position: null,        // { section, fraction, quote }
    settings: { ...DEFAULT_SETTINGS },
    bookmarks: [],         // { id, section, fraction, excerpt, ts }
    highlights: [],        // { id, section, quote: { exact, prefix, suffix }, color, note, ts }
    finished: {}           // { [sectionId]: ts } sections read to the end
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    const f = fresh();
    return { ...f, ...s, settings: { ...f.settings, ...(s.settings || {}) } };
  } catch (e) { return null; }
}

let S = load() || fresh();
persist();

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked or full */ }
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const store = {
  get state() { return S; },
  update(fn) { fn(S); persist(); },

  setPosition(pos) { S.position = pos; persist(); },
  setSetting(k, v) { S.settings[k] = v; persist(); },

  addBookmark(b) { S.bookmarks.push({ id: uid(), ts: new Date().toISOString(), ...b }); persist(); },
  removeBookmark(id) { S.bookmarks = S.bookmarks.filter(b => b.id !== id); persist(); },

  addHighlight(h) { const x = { id: uid(), ts: new Date().toISOString(), note: '', ...h }; S.highlights.push(x); persist(); return x; },
  updateHighlight(id, patch) { const h = S.highlights.find(x => x.id === id); if (h) Object.assign(h, patch); persist(); return h; },
  removeHighlight(id) { S.highlights = S.highlights.filter(h => h.id !== id); persist(); },

  markFinished(sectionId) { if (!S.finished[sectionId]) { S.finished[sectionId] = new Date().toISOString(); persist(); } },

  exportJSON(book) {
    return JSON.stringify({ app: 'Steward reader', book: book.title, exportedAt: new Date().toISOString(), data: S }, null, 2);
  },

  exportMarkdown(book) {
    const lines = [`# ${book.title}: my highlights and notes`, '', `Exported ${new Date().toLocaleString()}`, ''];
    book.sections.forEach(sec => {
      const hs = S.highlights.filter(h => h.section === sec.id);
      if (!hs.length) return;
      lines.push(`## ${sec.label ? sec.label + ': ' : ''}${sec.title}`, '');
      hs.forEach(h => {
        lines.push(`> ${h.quote.exact.replace(/\s+/g, ' ')}`);
        if (h.note) lines.push('', h.note);
        lines.push('');
      });
    });
    return lines.join('\n');
  },

  wipe() {
    localStorage.removeItem(KEY);
    S = fresh();
    persist();
  }
};
