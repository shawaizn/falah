/*
  Builds an EPUB 3 file from the book, in the browser. No server and no library:
  the chapters are already XHTML, so this adds the package files, a cover image,
  the contents page and the chapter art, and zips it all.

  Layout of the EPUB:
    mimetype                      (first, not compressed, as the standard requires)
    META-INF/container.xml
    OEBPS/content.opf             package: metadata, manifest, reading order
    OEBPS/nav.xhtml               contents and landmarks
    OEBPS/text/*.xhtml            the sections, in book.json order
    OEBPS/css/book.css            book.css with its variables resolved, plus fonts
    OEBPS/fonts/*.woff2
    OEBPS/images/cover.jpg, scene-N.jpg
*/
import { levelScene } from '../levelart.js';
import { worldScene } from '../art.js';

const enc = new TextEncoder();
const xmlEsc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ------------------------------------------------------------------ */
/* ZIP writer (stored or deflated entries, CRC-32, central directory)  */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

async function deflateRaw(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (e) {
    return null;
  }
}

function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (Math.floor(d.getSeconds() / 2));
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

export async function zip(entries) {
  const now = dosDateTime(new Date());
  const parts = [];
  const central = [];
  let offset = 0;

  for (const e of entries) {
    const name = enc.encode(e.name);
    const raw = typeof e.data === 'string' ? enc.encode(e.data) : e.data;
    const crc = crc32(raw);
    let body = raw;
    let method = 0;
    if (!e.store) {
      const d = await deflateRaw(raw);
      if (d && d.length < raw.length) { body = d; method = 8; }
    }
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);          // UTF-8 file names
    local.setUint16(8, method, true);
    local.setUint16(10, now.time, true);
    local.setUint16(12, now.date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, body.length, true);
    local.setUint32(22, raw.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, body);

    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, method, true);
    cd.setUint16(12, now.time, true);
    cd.setUint16(14, now.date, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, body.length, true);
    cd.setUint32(24, raw.length, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), name);

    offset += 30 + name.length + body.length;
  }

  const cdSize = central.reduce((t, p) => t + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/epub+zip' });
}

/* ------------------------------------------------------------------ */
/* Pictures: chapter art and the cover, drawn to JPEG with a canvas   */
/* ------------------------------------------------------------------ */

function svgImage(svgMarkup, w, h) {
  const svg = svgMarkup
    .replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `)
    .replace(/ class="[^"]*"/g, '');
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

function canvasJpeg(canvas, quality) {
  return new Promise(resolve => canvas.toBlob(b => b.arrayBuffer().then(a => resolve(new Uint8Array(a))), 'image/jpeg', quality));
}

async function sceneJpeg(n) {
  const w = 1600, h = 1000;
  const img = await svgImage(levelScene(n), w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  return canvasJpeg(c, 0.84);
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  words.forEach(w => {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
  });
  if (line) lines.push(line);
  return lines;
}

async function coverJpeg(book) {
  const W = 1600, H = 2400;
  await Promise.all([
    document.fonts.load('900 200px Fraunces'), document.fonts.load('italic 60px Literata'), document.fonts.load('800 40px Inter')
  ]).catch(() => {});
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // The scene is 400 × 520; fill the 2:3 cover by height and centre it.
  const sceneH = H, sceneW = Math.round(H * 400 / 520);
  const img = await svgImage(worldScene(book.cover?.scene || 'myself'), sceneW, sceneH);
  ctx.drawImage(img, (W - sceneW) / 2, 0, sceneW, sceneH);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(6,7,26,0.86)'); g.addColorStop(0.36, 'rgba(6,7,26,0.12)');
  g.addColorStop(0.62, 'rgba(6,7,26,0.12)'); g.addColorStop(1, 'rgba(6,7,26,0.9)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (book.cover?.kicker) {
    ctx.fillStyle = '#f3c66b';
    ctx.font = '800 44px Inter, sans-serif';
    ctx.letterSpacing = '14px';
    ctx.fillText(book.cover.kicker.toUpperCase(), W / 2, 260);
  }
  ctx.letterSpacing = '0px';
  ctx.fillStyle = '#f5f0e6';
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 40;
  ctx.font = '900 250px Fraunces, Georgia, serif';
  ctx.fillText(book.title, W / 2, 520);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 64px Literata, Georgia, serif';
  ctx.fillStyle = '#e6e1f2';
  wrapLines(ctx, book.subtitle || '', W * 0.72).forEach((l, i) => ctx.fillText(l, W / 2, 660 + i * 86));
  ctx.fillStyle = '#f5f0e6';
  ctx.font = '800 54px Inter, sans-serif';
  ctx.letterSpacing = '12px';
  ctx.fillText((book.author || '').toUpperCase(), W / 2, H - 200);
  ctx.letterSpacing = '0px';
  return canvasJpeg(c, 0.9);
}

/* ------------------------------------------------------------------ */
/* Text files                                                          */
/* ------------------------------------------------------------------ */

// EPUB readers handle CSS variables unevenly, so resolve them to their default values.
function flattenCss(css) {
  const block = css.match(/\.book\s*\{([\s\S]*?)\n\}/);
  const vars = {};
  if (block) block[1].replace(/(--b-[\w-]+)\s*:\s*([^;]+);/g, (_, k, v) => { vars[k] = v.trim(); });
  let out = css;
  for (let i = 0; i < 3; i++) out = out.replace(/var\((--b-[\w-]+)(?:,[^)]*)?\)/g, (m, k) => vars[k] || m);
  return out.replace(/^\s*--b-[\w-]+\s*:[^;]+;\s*$/gm, '');
}

const FONT_FILES = [
  { file: 'literata-latin.woff2', family: 'Literata', weight: '200 900', style: 'normal' },
  { file: 'literata-italic-latin.woff2', family: 'Literata', weight: '200 900', style: 'italic' },
  { file: 'fraunces-latin.woff2', family: 'Fraunces', weight: '100 900', style: 'normal' },
  { file: 'inter-latin.woff2', family: 'Inter', weight: '100 900', style: 'normal' }
];

const EPUB_CSS = `
/* Added for the EPUB edition */
${FONT_FILES.map(f => `@font-face { font-family: "${f.family}"; src: url("../fonts/${f.file}") format("woff2"); font-weight: ${f.weight}; font-style: ${f.style}; }`).join('\n')}
body.book { margin: 0; padding: 0 0.4em; }
.book .opener img { display: block; width: 100%; height: auto; border-radius: 10px; }
.book .footnotes { display: block; }
.book .titlepage { page-break-before: always; }
.cover-page { margin: 0; padding: 0; text-align: center; }
.cover-page img { max-width: 100%; max-height: 100%; height: 100%; }
nav ol { list-style: none; padding-left: 0; }
nav ol ol { padding-left: 1.2em; }
nav li { margin: 0.35em 0; }
nav .toc-part { font-family: "Inter", sans-serif; font-size: 0.75em; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; }
`;

function prepareSection(xhtml, sec) {
  let out = xhtml
    .replace(/href="\.\.\/\.\.\/css\/book\.css"/, 'href="../css/book.css"')
    .replace(/<body(?: class="([^"]*)")?>/, (_, cls) => `<body class="book${cls ? ' ' + cls : ''}">`)
    .replace(/<figure class="opener" data-scene="(\d+)" role="presentation"><\/figure>/g,
      (_, n) => `<figure class="opener" data-scene="${n}" role="presentation"><img src="../images/scene-${n}.jpg" alt="" role="presentation"/></figure>`);
  // A check that the file is still well-formed XML.
  const doc = new DOMParser().parseFromString(out, 'application/xhtml+xml');
  if (doc.querySelector('parsererror')) throw new Error(`"${sec.file}" is not well-formed XHTML: ${doc.querySelector('parsererror').textContent.slice(0, 200)}`);
  return out;
}

function scenesIn(xhtml) {
  return [...xhtml.matchAll(/<figure class="opener" data-scene="(\d+)"/g)].map(m => +m[1]);
}

function doc(title, body, bodyClass, extraHead = '') {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head>
  <meta charset="utf-8"/>
  <title>${xmlEsc(title)}</title>
  <link rel="stylesheet" href="css/book.css"/>${extraHead}
</head>
<body class="${bodyClass}">
${body}
</body>
</html>
`;
}

// A stable identifier when the book has none yet (replace with an ISBN or UUID before publishing).
async function stableUuid(seed) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-1', enc.encode(seed))).slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = [...h].map(b => b.toString(16).padStart(2, '0')).join('');
  return `urn:uuid:${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */

export async function buildEpub(book, onProgress = () => {}) {
  const lang = book.language || 'en';
  const identifier = !book.identifier || /REPLACE/i.test(book.identifier)
    ? await stableUuid(`${book.title}|${book.author}|${book.edition}`)
    : book.identifier;
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

  onProgress('Reading the chapters');
  const sections = [];
  const scenes = new Set();
  for (const sec of book.sections) {
    const raw = await (await fetch(sec.file)).text();
    const x = prepareSection(raw, sec);
    scenesIn(x).forEach(n => scenes.add(n));
    sections.push({ ...sec, href: `text/${sec.id}.xhtml`, xhtml: x });
  }

  onProgress('Drawing the cover and chapter art');
  const cover = await coverJpeg(book);
  const sceneFiles = [];
  for (const n of [...scenes].sort((a, b) => a - b)) sceneFiles.push({ n, data: await sceneJpeg(n) });

  onProgress('Adding the fonts');
  const css = flattenCss(await (await fetch(book.stylesheet || 'css/book.css')).text()) + EPUB_CSS;
  const fonts = [];
  for (const f of FONT_FILES) fonts.push({ ...f, data: new Uint8Array(await (await fetch('fonts/' + f.file)).arrayBuffer()) });

  // Contents page: parts as headings, with their sections under them.
  const tocItems = [];
  let partList = null;
  let partName = null;
  sections.filter(s => s.toc).forEach(s => {
    const li = `<li><a href="${s.href}">${xmlEsc(s.label ? `${s.label}: ${s.title}` : s.title)}</a></li>`;
    if (s.part) {
      if (s.part !== partName) { partName = s.part; partList = []; tocItems.push({ part: partName, items: partList }); }
      partList.push(li);
    } else { partName = null; tocItems.push(li); }
  });
  const tocHtml = tocItems.map(t => typeof t === 'string' ? '      ' + t
    : `      <li><span class="toc-part">${xmlEsc(t.part)}</span>\n        <ol>\n          ${t.items.join('\n          ')}\n        </ol>\n      </li>`).join('\n');
  const firstChapter = sections.find(s => s.type === 'chapter') || sections[0];
  const nav = doc('Contents', `<section class="chapter" epub:type="toc">
  <nav epub:type="toc" id="toc" role="doc-toc">
    <h1 class="chapter-title">Contents</h1>
    <ol>
${tocHtml}
    </ol>
  </nav>
  <nav epub:type="landmarks" id="landmarks" hidden="hidden">
    <ol>
      <li><a epub:type="cover" href="cover.xhtml">Cover</a></li>
      <li><a epub:type="toc" href="nav.xhtml#toc">Contents</a></li>
      <li><a epub:type="bodymatter" href="${firstChapter.href}">Start of the book</a></li>
    </ol>
  </nav>
</section>`, 'book');

  const coverXhtml = doc('Cover', `<section class="cover-page" epub:type="cover">
  <img src="images/cover.jpg" alt="${xmlEsc(`${book.title}: ${book.subtitle || ''}. By ${book.author}.`)}"/>
</section>`, 'cover-page');

  // Reading order: cover, the front matter up to the contents page, the contents, then the rest.
  const frontCount = sections.findIndex(s => s.type !== 'front' || s.toc);
  const before = sections.slice(0, frontCount < 0 ? 0 : frontCount);
  const after = sections.slice(before.length);

  const manifest = [
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`,
    `<item id="cover-image" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>`,
    `<item id="css" href="css/book.css" media-type="text/css"/>`,
    ...fonts.map((f, i) => `<item id="font-${i}" href="fonts/${f.file}" media-type="font/woff2"/>`),
    ...sceneFiles.map(s => `<item id="scene-${s.n}" href="images/scene-${s.n}.jpg" media-type="image/jpeg"/>`),
    ...sections.map(s => `<item id="s-${s.id}" href="${s.href}" media-type="application/xhtml+xml"/>`)
  ];
  const spine = [
    `<itemref idref="cover" linear="yes"/>`,
    ...before.map(s => `<itemref idref="s-${s.id}"/>`),
    `<itemref idref="nav"/>`,
    ...after.map(s => `<itemref idref="s-${s.id}"/>`)
  ];

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${lang}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${xmlEsc(identifier)}</dc:identifier>
    <dc:title>${xmlEsc(book.title)}</dc:title>
    ${book.subtitle ? `<meta property="title-type" refines="#t2">subtitle</meta>\n    <dc:title id="t2">${xmlEsc(book.subtitle)}</dc:title>` : ''}
    <dc:creator id="author">${xmlEsc(book.author)}</dc:creator>
    <meta property="role" refines="#author" scheme="marc:relators">aut</meta>
    <dc:language>${xmlEsc(lang)}</dc:language>
    ${book.date ? `<dc:date>${xmlEsc(book.date)}</dc:date>` : ''}
    <meta property="dcterms:modified">${modified}</meta>
    <meta name="cover" content="cover-image"/>
    <meta property="schema:accessMode">textual</meta>
    <meta property="schema:accessMode">visual</meta>
    <meta property="schema:accessModeSufficient">textual</meta>
    <meta property="schema:accessibilityFeature">tableOfContents</meta>
    <meta property="schema:accessibilityFeature">readingOrder</meta>
    <meta property="schema:accessibilityFeature">structuralNavigation</meta>
    <meta property="schema:accessibilityHazard">none</meta>
    <meta property="schema:accessibilitySummary">Reflowable text with a contents page, headings and footnotes. Chapter pictures are decorative.</meta>
  </metadata>
  <manifest>
    ${manifest.join('\n    ')}
  </manifest>
  <spine>
    ${spine.join('\n    ')}
  </spine>
</package>
`;

  const container = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`;

  onProgress('Packing the EPUB');
  const entries = [
    { name: 'mimetype', data: 'application/epub+zip', store: true },
    { name: 'META-INF/container.xml', data: container },
    { name: 'OEBPS/content.opf', data: opf },
    { name: 'OEBPS/nav.xhtml', data: nav.replace('href="css/book.css"', 'href="css/book.css"') },
    { name: 'OEBPS/cover.xhtml', data: coverXhtml },
    { name: 'OEBPS/css/book.css', data: css },
    { name: 'OEBPS/images/cover.jpg', data: cover, store: true },
    ...sceneFiles.map(s => ({ name: `OEBPS/images/scene-${s.n}.jpg`, data: s.data, store: true })),
    ...fonts.map(f => ({ name: `OEBPS/fonts/${f.file}`, data: f.data, store: true })),
    ...sections.map(s => ({ name: `OEBPS/${s.href}`, data: s.xhtml }))
  ];
  return zip(entries);
}
