# Steward: the book

A book that reads in the browser and installs on a phone like an app. It works offline, keeps your place, and lets you bookmark, highlight, add notes and search. All of that stays on your device.

The text in it now is **sample content** taken from the Steward Module 1 draft (the story of Adam and Shaytan). Replace it with the real text whenever it is ready. The reader does not need to change.

Plain HTML, CSS and JavaScript (ES modules). No framework, no build step, no server code, no accounts, no analytics.

## What the reader does

- **Cover** with "Start reading" or "Continue reading" from where you stopped.
- **Pages or scroll.** Pages turn with a tap on the left or right of the page, a swipe, the arrow keys, Page Up and Page Down, or the buttons. On wide screens it shows two pages side by side. A slider moves through the chapter.
- **Contents** by part, with reading time and "Read" marks. **Bookmarks** (the ribbon). **Highlights** in four colours, each with an optional **note**. Export them as text.
- **Search** the whole book; results jump to the page and mark the words.
- **Footnotes** open in a small pop-up.
- **Reading settings:** theme (Paper, Sepia, Dusk, Night), font (Literata, Fraunces, Atkinson Hyperlegible, Inter), text size, line spacing, margins, pages or scroll, two-page spread, justified text.
- Shows the page, time left in the chapter, and progress through the book.
- Works offline after the first visit; installable to the home screen.
- Keyboard and screen reader friendly; respects "reduce motion".

## Where the book lives

```
book/
  book.json          the list of sections in reading order, plus title, author, cover
  front/             title page, copyright, introduction
  chapters/          ch01.html … ch10.html
  back/              appendices and the note on sources
css/book.css         how the text looks (shared with the EPUB later)
```

Each section is its own complete XHTML file, which is exactly what goes inside an EPUB.

### Adding or changing content

1. Edit the chapter file, or copy one to make a new chapter.
2. Add or reorder it in `book/book.json`: `id`, `file`, `title`, `label` ("Chapter 11"), `type` (`front`, `chapter`, `appendix`, `back`), `toc` (show in contents), and optional `part`.
3. Add the new file's path to the `FILES` list in `sw.js` and raise the `CACHE` name (for example `steward-book-v1` → `v2`) so installed copies update.

Building blocks you can use in a chapter (all plain HTML, styled by `css/book.css`):

| Block | Markup |
|---|---|
| Chapter heading | `<header class="chapter-head"><p class="chapter-label">Chapter 3</p><h1 class="chapter-title">…</h1></header>` |
| Chapter art | `<figure class="opener" data-scene="3" role="presentation"></figure>` (scenes 1–9, drawn by the reader) |
| Drop cap | `<p class="dropcap">…</p>` |
| Verse or hadith | `<blockquote class="verse"><p>…</p><footer><cite>Quran 7:23</cite> · Sahih International</footer></blockquote>` |
| Unchecked wording | `<blockquote class="verse pending"><p class="pending-text">Text pending</p><footer><cite>Quran 2:30</cite></footer></blockquote>` |
| Review mark | `<span class="review">Awaiting scholar review</span>` |
| Highlighted idea | `<aside class="trick">…</aside>` or `<aside class="insight">…</aside>` |
| Action box | `<aside class="mission"><p class="box-label">Your mission</p><p class="mission-text">…</p></aside>` |
| Questions | `<aside class="reflect"><p class="box-label">Reflect</p><ul>…</ul></aside>` |
| Footnote | `<a class="noteref" epub:type="noteref" href="#ch03-n1">1</a>` and, at the end, `<aside class="footnote" epub:type="footnote" id="ch03-n1">…</aside>` inside `<section class="footnotes">` |

Keep the files well-formed XML (close every tag, write `&amp;` for &), so they stay valid for EPUB.

## Turning it into an EPUB later

The content is already in EPUB's own format: XHTML chapters, one stylesheet, a reading order and metadata in `book.json`. An EPUB is a zip of these files plus three small generated ones (`mimetype`, `META-INF/container.xml`, and a package file listing the chapters and contents). That is a short script, and the chapters themselves do not change. Before converting, put a real identifier (ISBN or UUID) in `book.json` and make a cover image.

## Run it locally

A service worker needs a real web server, so opening the file directly will not work:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Run the tests

With the local server running:

```bash
npm install playwright
```

```bash
npx playwright install chromium
```

```bash
node tests/acceptance.js
```

The 18 acceptance tests cover reading, page turning (keys, taps, swipes), contents, bookmarks, highlights and notes, search, footnotes, settings, resuming, export and delete, the content rules, offline use, installing, keyboard-only use and layout on phones, a tablet and laptops. Screenshots go to `tests/screenshots/`.

## Put it online

It is a static site. On GitHub Pages: Settings → Pages → Deploy from a branch → choose the branch and `/ (root)`. On Netlify: drag the folder onto app.netlify.com → Add new site → Deploy manually.

## Licences

Fonts (Fraunces, Inter, Literata, Atkinson Hyperlegible) are under the SIL Open Font License; see `fonts/OFL.txt`. Artwork is original SVG.
