# Steward

A web app that installs on a phone. It works like a game: worlds, then levels inside each world. Each level is a short lesson built on the Quran and hadith, and it ends with one mission to do in the real world.

World 3, "Myself", holds Module 1: the story of Adam and Shaytan (the skill of self-control), as 9 levels plus the daily prayer practice. The other worlds show "Coming soon".

Plain HTML, CSS and JavaScript (ES modules). No framework, no build step, no backend, no accounts, no analytics, and nothing to type. All progress stays on the device in `localStorage`. After the first load it works offline and makes no network requests. The fonts are stored in the app.

Status: draft content. Nothing has been reviewed by a scholar yet, and the app says so on every item.

## How it is built

| File | What it is |
|---|---|
| `index.html` | The page shell and the navigation |
| `styles.css` | The whole design system: colours, type, components, animations |
| `content.js` | `Steward content.md` turned into data. Every item keeps its status tag |
| `js/main.js` | Router, events, start-up |
| `js/store.js` | Progress on the device: levels, lanterns, prayer rung, practice days, export and delete |
| `js/art.js` | All artwork, drawn in SVG (world scenes, level emblems, lanterns). Abstract only: no people are drawn |
| `js/ui.js` | Shared pieces: verse cards, video cards, badges |
| `js/sheet.js` | The slide-up panel and the swipeable card decks |
| `js/levelart.js` | One illustrated scene per level |
| `js/views/` | One file per screen: `home`, `world` (level map), `level`, `practice`, `journey` (and settings) |
| `fonts/` | Fraunces and Inter, served locally (SIL Open Font License) |
| `manifest.json`, `sw.js`, `icons/` | Install to home screen and offline use |
| `tests/acceptance.js` | The acceptance tests (Playwright) |

### One screen per view

Each view is built to fit the screen with no scrolling on a standard phone (390×844), a tablet and a laptop. Longer content moves sideways instead: the level map scrolls left and right, and verses, tricks and "Go deeper" are card decks you swipe (or step through with the arrow keys and the Next button). Background detail opens in a panel that slides up: "About this module", the full ladder, the seven tricks, and "Share your week". On very small phones (360×640) a few screens scroll a little rather than shrink the text further. `tests/acceptance.js` test 13 reports exactly which.

### How a level works

Intro → Story → Verses → Trick (levels 2, 4, 7) or Insight (levels 5, 8) → Go deeper → Mission → Level complete.

Each level lights up to three lanterns: one for the story, one for the verses, and one when the mission is done. Finishing a level opens the next.

### Changing the content

Edit `content.js`. An item shows "Awaiting scholar review" until it has `reviewed: true`. An item with status `to-verify`, or with no text, shows its reference and "Text pending".

## Run it locally

A service worker needs a real web server, so opening the file directly will not work. From this folder:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080 in a browser.

To test it on your phone on the same Wi-Fi, open `http://<your computer's IP>:8080`. Phones only allow installing over `https` (or `localhost`), so to test install use one of the hosting options below.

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

Screenshots are saved to `tests/screenshots/`.

## Put it online

It is a static site. Any static host works.

**GitHub Pages**

1. Push this folder to a GitHub repository.
2. In the repository, go to Settings → Pages.
3. Under "Build and deployment", choose "Deploy from a branch", pick the branch and the `/ (root)` folder, and save.
4. The site appears at `https://<user>.github.io/<repository>/` after a minute or two.

**Netlify**

1. Go to app.netlify.com → Add new site → Deploy manually.
2. Drag this folder onto the page.
3. Netlify gives you an `https` address straight away.

When you change a file, raise the cache name in `sw.js` (for example `steward-v2` → `steward-v3`) so phones that already installed the app pick up the new version.
