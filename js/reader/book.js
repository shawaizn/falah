/* Loads the book: book.json lists the sections; each section is its own XHTML file. */
import { levelScene } from '../levelart.js';

let book = null;

export async function loadBook() {
  if (book) return book;
  const res = await fetch('book/book.json');
  const meta = await res.json();
  const parser = new DOMParser();
  const sections = await Promise.all(meta.sections.map(async sec => {
    const txt = await (await fetch(sec.file)).text();
    // The files are XHTML (for EPUB later). Parse as HTML here: it is more forgiving.
    const doc = parser.parseFromString(txt, 'text/html');
    const body = doc.body;
    body.querySelectorAll('script, style, link').forEach(n => n.remove());
    const text = body.textContent.replace(/\s+/g, ' ').trim();
    return { ...sec, html: body.innerHTML, bodyClass: body.className || '', text, words: text.split(' ').length };
  }));
  book = { ...meta, sections };
  book.totalWords = sections.reduce((t, s) => t + s.words, 0);
  let acc = 0;
  sections.forEach(s => { s.startWords = acc; acc += s.words; });
  return book;
}

export function sectionIndex(id) { return book.sections.findIndex(s => s.id === id); }
export function sectionById(id) { return book.sections.find(s => s.id === id); }

// Puts a section's content into a container and adds the reader-only extras (chapter art).
export function renderSection(container, sec) {
  container.innerHTML = sec.html;
  container.className = 'book flow ' + sec.bodyClass;
  container.dataset.section = sec.id;
  container.querySelectorAll('figure.opener[data-scene]').forEach(f => {
    const n = parseInt(f.dataset.scene, 10);
    if (n >= 1 && n <= 9) f.innerHTML = levelScene(n);
  });
  // Links to other websites open in a new tab.
  container.querySelectorAll('a[href^="http"]').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
}
