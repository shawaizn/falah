# Steward

A quiet web app that installs on a phone. Module 1: the story of Adam and Shaytan (the skill of self-control).

Plain HTML, CSS and JavaScript. No framework, no build step, no backend, no accounts, no analytics. All data stays on the device in `localStorage`. After the first load it works offline and makes no network requests.

Status: draft content. Nothing has been reviewed by a scholar yet, and the app says so.

## Files

| File | What it is |
|---|---|
| `index.html` | The page shell and the four tabs |
| `styles.css` | All styles |
| `app.js` | The app: screens, plan cards, ladder, diary, partner messages, reminders, export and delete |
| `content.js` | `Steward content.md` turned into data. Every item keeps its status tag |
| `manifest.json`, `sw.js`, `icons/` | Install to home screen and offline use |
| `Steward content.md` | The source content file (v0.1) |
| `tests/acceptance.js` | The 12 acceptance tests (Playwright) |

To change religious content, edit `content.js`. An item shows "Awaiting scholar review" until it has `reviewed: true`. An item with status `to-verify`, or with no text, shows its reference and "Text pending".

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

When you change a file, bump the cache name in `sw.js` (`steward-v1` → `steward-v2`) so phones that already installed the app pick up the new version.
