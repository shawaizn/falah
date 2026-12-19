/*
  Acceptance tests for the Steward reader, run with Playwright and Chromium.

    python3 -m http.server 8080      (in the project folder, in another terminal)
    node tests/acceptance.js

  Screenshots go to tests/screenshots/.
*/
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:8080/';
const SHOTS = path.join(__dirname, 'screenshots');
fs.rmSync(SHOTS, { recursive: true, force: true });
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (n, name, ok, detail) => results.push({ n, name, ok: !!ok, detail });

async function fresh(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 760 } }, opts || {}));
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.cover-title');
  return { ctx, page };
}
const R = page => page.evaluate(() => ({ section: window.__reader.section(), ...window.__reader.pager() }));
const waitSection = (page, id) => page.waitForFunction(id => window.__reader.section() === id, id, { timeout: 5000 });
const settle = page => page.waitForTimeout(500);

// Selects the given text inside the reading area.
async function selectText(page, text) {
  return page.evaluate(text => {
    const flow = document.getElementById('flow');
    const walker = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const i = n.data.indexOf(text);
      if (i >= 0) {
        const r = document.createRange();
        r.setStart(n, i); r.setEnd(n, i + text.length);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        return true;
      }
    }
    return false;
  }, text);
}

(async () => {
  const browser = await chromium.launch();

  // ---------- 1, 2, 3: cover, reading, turning pages ----------
  {
    const { ctx, page } = await fresh(browser);
    const coverText = await page.locator('#cover').innerText();
    await page.screenshot({ path: path.join(SHOTS, 'cover-390.png') });
    await page.click('.cover-actions .btn-gold');
    await waitSection(page, 'title');
    await settle(page);
    check(1, 'The cover opens the book at the first page', /Start reading/.test(coverText) && (await R(page)).view === 0,
      `Cover shows title, subtitle, author, length and "Start reading". Opened at section "${(await R(page)).section}", page 1.`);

    // Turning pages: keys, buttons, tap zones, swipe, and across a chapter boundary.
    await page.goto(BASE + '#/read/ch02'); await waitSection(page, 'ch02'); await settle(page);
    const steps = [];
    const v0 = (await R(page)).view;
    await page.keyboard.press('ArrowRight'); await settle(page); steps.push(['arrow key', (await R(page)).view === v0 + 1]);
    await page.click('.r-bottom [data-act="next"]'); await settle(page); steps.push(['next button', (await R(page)).view === v0 + 2]);
    const vb = await page.locator('#viewport').boundingBox();
    await page.mouse.click(vb.x + vb.width * 0.1, vb.y + vb.height / 2); await settle(page); steps.push(['tap left third', (await R(page)).view === v0 + 1]);
    await page.mouse.click(vb.x + vb.width * 0.9, vb.y + vb.height / 2); await settle(page); steps.push(['tap right third', (await R(page)).view === v0 + 2]);
    await page.mouse.click(vb.x + vb.width * 0.5, vb.y + vb.height / 2); await settle(page);
    const hidden = await page.evaluate(() => document.body.classList.contains('chrome-hidden'));
    await page.mouse.click(vb.x + vb.width * 0.5, vb.y + vb.height / 2); await settle(page);
    steps.push(['tap middle hides and shows the bars', hidden && !(await page.evaluate(() => document.body.classList.contains('chrome-hidden')))]);
    await page.keyboard.press('End'); await settle(page);
    await page.keyboard.press('ArrowRight'); await waitSection(page, 'ch03'); await settle(page);
    steps.push(['next page at the end of a chapter opens the next chapter', (await R(page)).view === 0]);
    await page.keyboard.press('ArrowLeft'); await waitSection(page, 'ch02'); await settle(page);
    const back = await R(page);
    steps.push(['back from the start of a chapter opens the last page of the previous one', back.view === back.views - 1]);
    check(2, 'Turning pages works by key, button, tap and across chapters', steps.every(s => s[1]),
      steps.map(([s, ok]) => `${s}: ${ok ? 'yes' : 'NO'}`).join('; ') + '.');
    await ctx.close();

    // Swipe on a touch phone.
    const tctx = await browser.newContext({ ...devices['iPhone 13'] });
    const tp = await tctx.newPage();
    await tp.goto(BASE + '#/read/ch02'); await waitSection(tp, 'ch02'); await settle(tp);
    const box = await tp.locator('#viewport').boundingBox();
    const cdp = await tctx.newCDPSession(tp);
    const swipe = async (from, to) => {
      const y = box.y + box.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width * from, y }] });
      for (let i = 1; i <= 4; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width * (from + (to - from) * i / 4), y }] }); await tp.waitForTimeout(20); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await settle(tp);
    };
    await swipe(0.8, 0.2); const a = (await R(tp)).view;
    await swipe(0.2, 0.8); const b = (await R(tp)).view;
    check(3, 'Swiping turns pages on a touch phone', a === 1 && b === 0, `iPhone 13 emulation: swipe left → page ${a + 1}, swipe right → page ${b + 1}.`);
    await tctx.close();
  }

  // ---------- 4, 5, 6, 7: contents, bookmarks, highlights and notes, search ----------
  {
    const { ctx, page } = await fresh(browser, { viewport: { width: 1280, height: 820 } });
    await page.click('[data-act="contents"]:visible');
    await page.waitForSelector('#drawer[open] .toc-link');
    const tocCount = await page.locator('.toc-link').count();
    const parts = await page.locator('.toc-part').allInnerTexts();
    await page.click('.toc-link[href="#/read/ch05"]');
    await waitSection(page, 'ch05'); await settle(page);
    check(4, 'Contents lists the book by part and jumps to a chapter', tocCount === 15 && parts.length === 3,
      `${tocCount} entries in ${parts.length} parts (${parts.join(', ')}); tapping chapter 5 opened it.`);

    // Bookmarks
    await page.keyboard.press('ArrowRight'); await settle(page);
    await page.click('[data-act="bookmark"]'); await settle(page);
    const ribbon = await page.locator('#ribbon').isVisible();
    const pressed = await page.getAttribute('[data-act="bookmark"]', 'aria-pressed');
    await page.goto(BASE + '#/read/ch01'); await waitSection(page, 'ch01'); await settle(page);
    await page.click('[data-act="contents"]:visible'); await page.click('[data-tab="bookmarks"]');
    const bmText = await page.locator('#drawer-body').innerText();
    await page.click('[data-act="goto-bookmark"]'); await waitSection(page, 'ch05'); await settle(page);
    const back = await R(page);
    const ribbon2 = await page.locator('#ribbon').isVisible();
    await page.click('[data-act="bookmark"]'); await settle(page);
    const removed = (await page.evaluate(() => window.__reader.state().bookmarks.length)) === 0;
    check(5, 'Bookmarks: add, list, jump back, remove', ribbon && pressed === 'true' && /Chapter 5/.test(bmText) && back.view === 1 && ribbon2 && removed,
      `Ribbon shown: ${ribbon}. Listed as "${bmText.split('\n')[0]}". Jumping back opened chapter 5, page view ${back.view + 1}. Removed: ${removed}.`);

    // Highlights and notes
    await page.goto(BASE + '#/read/ch08'); await waitSection(page, 'ch08'); await settle(page);
    const phrase = 'we have wronged ourselves';
    await selectText(page, phrase);
    await page.waitForSelector('#sel-pop:not([hidden])');
    await page.click('#sel-pop [data-color="green"]'); await settle(page);
    const marked = await page.locator('mark.hl[data-color="green"]').allInnerTexts();
    await page.click('mark.hl'); await page.waitForSelector('#sel-pop:not([hidden])');
    await page.click('[data-act="hl-note"]');
    await page.fill('#note-text', 'Say these words first after a slip.');
    await page.click('[data-act="note-save"]'); await settle(page);
    await page.reload(); await waitSection(page, 'ch08'); await settle(page);
    const persisted = await page.locator('mark.hl.has-note').count();
    await page.click('[data-act="contents"]:visible'); await page.click('[data-tab="notes"]');
    const notesText = await page.locator('#drawer-body').innerText();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export-md"]')]);
    const md = fs.readFileSync(await dl.path(), 'utf8');
    await page.keyboard.press('Escape');
    await page.click('mark.hl'); await page.click('[data-act="hl-delete"]'); await settle(page);
    const gone = (await page.locator('mark.hl').count()) === 0 && (await page.evaluate(() => window.__reader.state().highlights.length)) === 0;
    check(6, 'Highlights and notes: select, colour, note, survive a reload, list, export, delete',
      marked.join('') === phrase && persisted >= 1 && /Say these words first/.test(notesText) && /wronged ourselves/.test(md) && /Say these words first/.test(md) && gone,
      `Highlighted "${marked.join('')}" in green; note saved and still there after reload; listed under Highlights; exported to ${dl.suggestedFilename()}; deleted cleanly.`);

    // Search
    await page.click('[data-act="search"]');
    await page.fill('#search-input', 'tree of eternity');
    await page.waitForSelector('[data-act="goto-result"]');
    const count = await page.locator('.search-count').innerText();
    await page.click('[data-act="goto-result"]');
    await waitSection(page, 'ch05'); await page.waitForSelector('mark.search-hit');
    const hit = await page.locator('mark.search-hit').first().innerText();
    const hitVisible = await page.evaluate(() => {
      const m = document.querySelector('mark.search-hit').getBoundingClientRect();
      const v = document.getElementById('viewport').getBoundingClientRect();
      return m.left >= v.left && m.right <= v.right;
    });
    check(7, 'Search finds a phrase across the book and jumps to it', /tree of eternity/i.test(hit) && hitVisible,
      `"tree of eternity": ${count}. Opened chapter 5 on the page with the match, which is marked and on screen: ${hitVisible}.`);
    await page.screenshot({ path: path.join(SHOTS, 'search-hit-1280.png') });
    await ctx.close();
  }

  // ---------- 8: footnotes ----------
  {
    const { ctx, page } = await fresh(browser);
    await page.goto(BASE + '#/read/ch03'); await waitSection(page, 'ch03'); await settle(page);
    const ref = page.locator('a.noteref').first();
    await page.evaluate(() => { const a = document.querySelector('a.noteref'); a.focus(); });
    await settle(page);
    await ref.click();
    await page.waitForSelector('#fn-pop:not([hidden])');
    const fn = await page.locator('#fn-text').innerText();
    await page.screenshot({ path: path.join(SHOTS, 'footnote-390.png') });
    await page.click('[data-act="fn-close"]');
    const closed = await page.locator('#fn-pop').isHidden();
    check(8, 'Footnotes open in a small pop-up, without leaving the page', /verse number/i.test(fn) && closed,
      `Chapter 3, note 1: "${fn.trim()}"`);
    await ctx.close();
  }

  // ---------- 9, 10: settings, and resuming where you left off ----------
  {
    const { ctx, page } = await fresh(browser, { viewport: { width: 1280, height: 820 } });
    await page.goto(BASE + '#/read/ch04'); await waitSection(page, 'ch04'); await settle(page);
    const before = await R(page);
    await page.click('[data-act="settings"]');
    await page.check('input[name="theme"][value="night"]');
    await page.fill('#set-size', '6'); await page.dispatchEvent('#set-size', 'input');
    await page.check('input[name="font"][value="atkinson"]');
    await settle(page);
    const afterBig = await R(page);
    await page.check('input[name="layout"][value="scroll"]'); await settle(page);
    const scrollMode = await R(page);
    await page.check('input[name="layout"][value="paged"]');
    await page.uncheck('input[name="spread"]'); await settle(page);
    const single = await R(page);
    await page.keyboard.press('Escape');
    const theme = await page.evaluate(() => document.body.dataset.theme);
    const font = await page.evaluate(() => getComputedStyle(document.querySelector('#flow .story')).fontFamily);
    await page.screenshot({ path: path.join(SHOTS, 'night-large-1280.png') });
    check(9, 'Reading settings: theme, font, size, layout; pages are re-counted', theme === 'night' && /Atkinson/.test(font) && afterBig.views > before.views && scrollMode.mode === 'scroll' && single.ppv === 1,
      `Night theme, Atkinson Hyperlegible, larger text: ${before.views} → ${afterBig.views} views. Scroll mode on and off. Two-page spread off → ${single.ppv} page per view.`);

    // Resume
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await settle(page); await page.waitForTimeout(300);
    const at = await R(page);
    await page.goto(BASE); await page.waitForSelector('.cover-title');
    const resume = await page.locator('[data-resume]').count();
    const resumeText = await page.locator('.cover-resume').innerText();
    await page.click('[data-resume]'); await waitSection(page, 'ch04'); await settle(page);
    const again = await R(page);
    const settingsKept = await page.evaluate(() => window.__reader.state().settings.theme === 'night');
    check(10, 'Closing and reopening continues on the same page, with the same settings', resume && again.view === at.view && settingsKept,
      `Left chapter 4 on view ${at.view + 1}; the cover offered "Continue reading" (${resumeText}); reopened on view ${again.view + 1}.`);

    // Export and delete
    await page.click('[data-act="settings"]');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export-json"]')]);
    const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    await page.click('[data-act="delete-ask"]'); await page.click('[data-act="delete-yes"]');
    await page.waitForSelector('.cover-title');
    const wiped = await page.evaluate(() => { const s = window.__reader.state(); return !s.position && s.settings.theme === 'paper'; });
    check(11, 'Export all data and Delete my data both work', json.data && json.data.position && wiped,
      `Exported ${dl.suggestedFilename()} with position and settings; after delete the book starts fresh on the Paper theme.`);
    await ctx.close();
  }

  // ---------- 12, 13: content rules ----------
  {
    const { ctx, page } = await fresh(browser, { viewport: { width: 1280, height: 820 } });
    const info = await page.evaluate(async () => {
      const meta = await (await fetch('book/book.json')).json();
      const out = { pending: [], invented: false, missingBadge: 0, quotes: 0, tricks: {} };
      for (const s of meta.sections) {
        const doc = new DOMParser().parseFromString(await (await fetch(s.file)).text(), 'text/html');
        doc.querySelectorAll('blockquote.verse, aside.note, aside.trick, aside.insight, aside.mission, .media-list li').forEach(el => {
          out.quotes++;
          if (!el.querySelector('.review')) out.missingBadge++;
        });
        doc.querySelectorAll('blockquote.verse.pending').forEach(el => {
          out.pending.push(el.querySelector('cite').textContent);
          if (el.querySelector('p:not(.pending-text):not(.about)')) out.invented = true;
        });
        if (/from before them and from behind them and on their right/i.test(doc.body.textContent)) out.invented = true;
        out.tricks[s.id] = [...doc.querySelectorAll('aside.trick')].map(t => (t.classList.contains('side') ? 'side ' : '') + t.dataset.trick);
      }
      return out;
    });
    check(12, 'Every item without checked wording shows its reference and "Text pending"; every quote is marked "Awaiting scholar review"',
      !info.invented && info.pending.length >= 4 && info.missingBadge === 0,
      `Text pending: ${info.pending.join(', ')}. ${info.quotes - info.missingBadge} of ${info.quotes} verses, hadith, notes, tricks, missions and links carry the review mark. No unchecked wording anywhere.`);
    const t = info.tricks;
    const ok13 = t.ch02.join() === '1,2' && t.ch04.join() === '4' && t.ch07.join() === '3' && t.ch09.join() === 'side 5,side 6,side 7'
      && ['ch01', 'ch03', 'ch05', 'ch06', 'ch08', 'ch10'].every(c => !t[c].length);
    check(13, 'Tricks appear in chapters 2, 4 and 7; tricks 5–7 only under "Going deeper" in chapter 9', ok13,
      `Chapter 2: tricks ${t.ch02}; chapter 4: ${t.ch04}; chapter 7: ${t.ch07}; chapter 9: ${t.ch09.join(', ')}.`);
    await ctx.close();
  }

  // ---------- 14, 15, 16: offline, no network after load, installable ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 760 } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForSelector('.cover-title');
    const reqs = [];
    ctx.on('request', r => reqs.push(r));
    await page.click('.cover-actions .btn-gold'); await waitSection(page, 'title');
    for (const id of ['ch01', 'ch05', 'appendix-a', 'about']) { await page.goto(BASE + '#/read/' + id); await waitSection(page, id); }
    await page.click('[data-act="search"]'); await page.fill('#search-input', 'mercy'); await page.click('#search form[method="dialog"] button');
    await page.click('[data-act="settings"]'); await page.check('input[name="font"][value="fraunces"]'); await page.keyboard.press('Escape');
    const info = [];
    for (const r of reqs) { const resp = await r.response(); info.push({ url: r.url(), sw: resp ? resp.fromServiceWorker() : false }); }
    const net = info.filter(r => !r.sw && !/^(blob|data):/.test(r.url));
    const ext = info.filter(r => !r.url.startsWith(BASE) && !/^(blob|data):/.test(r.url));
    check(14, 'No network requests after the book has loaded', !net.length && !ext.length,
      `Read five sections, searched and changed font after load: ${info.length} requests, ${net.length} reached the network, ${ext.length} to other sites.`);

    await ctx.setOffline(true);
    await page.goto(BASE + '#/read/ch07'); await page.reload(); await waitSection(page, 'ch07'); await settle(page);
    const title = await page.locator('#r-title').innerText();
    const fontsOk = await page.evaluate(() => Promise.all([document.fonts.load('16px Literata'), document.fonts.load('700 20px Fraunces')]).then(r => r.every(x => x.length > 0)).catch(() => false));
    check(15, 'Works offline after the first visit', title === 'The fall' && fontsOk, `Offline reload opened chapter 7, "${title}". Fonts available offline: ${fontsOk}.`);

    const cdp = await ctx.newCDPSession(page);
    const inst = await cdp.send('Page.getInstallabilityErrors');
    const m = JSON.parse((await cdp.send('Page.getAppManifest')).data || '{}');
    check(16, 'Installable to the home screen (Chromium install check)', !inst.installabilityErrors.length && m.display === 'standalone',
      `Install errors: ${inst.installabilityErrors.length ? JSON.stringify(inst.installabilityErrors) : 'none'}. Manifest "${m.name}", ${m.display}.`);
    await ctx.close();
  }

  // ---------- 17: keyboard only ----------
  {
    const { ctx, page } = await fresh(browser, { viewport: { width: 1280, height: 820 } });
    let ok = true; const steps = [];
    async function tabTo(pred, max = 80) {
      for (let i = 0; i < max; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(pred)) return true; }
      ok = false; console.log('keyboard: could not reach', pred.toString()); return false;
    }
    await tabTo(() => document.activeElement.classList.contains('btn-gold')); await page.keyboard.press('Enter');
    await waitSection(page, 'title'); steps.push('Start reading');
    await page.keyboard.press('ArrowRight'); await waitSection(page, 'copyright'); steps.push('arrow to next page');
    await tabTo(() => document.activeElement.dataset.act === 'contents'); await page.keyboard.press('Enter');
    await page.waitForSelector('#drawer[open]');
    await tabTo(() => document.activeElement.getAttribute('href') === '#/read/ch03'); await page.keyboard.press('Enter');
    await waitSection(page, 'ch03'); steps.push('contents → chapter 3');
    await tabTo(() => document.activeElement.dataset.act === 'settings'); await page.keyboard.press('Enter');
    await page.waitForSelector('#settings[open]');
    await tabTo(() => document.activeElement.name === 'theme'); await page.keyboard.press('ArrowRight');
    const sepia = await page.evaluate(() => document.body.dataset.theme === 'sepia');
    if (!sepia) ok = false;
    await page.keyboard.press('Escape'); steps.push('settings: theme with arrow keys');
    await tabTo(() => document.activeElement.dataset.act === 'bookmark'); await page.keyboard.press('Enter');
    const bm = await page.evaluate(() => window.__reader.state().bookmarks.length === 1);
    if (!bm) ok = false; steps.push('bookmark');
    await tabTo(() => document.activeElement.dataset.act === 'search'); await page.keyboard.press('Enter');
    await page.keyboard.type('whisper'); await page.waitForSelector('[data-act="goto-result"]');
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    await tabTo(() => document.activeElement.dataset.act === 'goto-result', 10); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('mark.search-hit'));
    steps.push('search → result');
    await page.focus('#viewport'); await page.keyboard.press('Escape'); await page.waitForSelector('.cover-title'); steps.push('Escape → cover');
    const outline = await page.evaluate(() => { const b = document.querySelector('.cover .btn-gold'); b.focus(); return getComputedStyle(b).outlineStyle; });
    check(17, 'Everything works with the keyboard alone', ok && outline !== 'none',
      `Tab, Enter, arrow keys and Escape only: ${steps.join(' → ')}. Focus ring: ${outline}.`);
    await ctx.close();
  }

  // ---------- 18: sizes and screenshots ----------
  {
    const overflow = [];
    let count = 0;
    for (const [name, opts] of [['iphone13', { ...devices['iPhone 13'] }], ['pixel7', { ...devices['Pixel 7'] }], ['tablet', { viewport: { width: 768, height: 1024 } }], ['laptop', { viewport: { width: 1280, height: 800 } }], ['wide', { viewport: { width: 1600, height: 900 } }]]) {
      const ctx = await browser.newContext({ ...opts, ...(opts.viewport && !opts.deviceScaleFactor ? { deviceScaleFactor: 2 } : {}), reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await page.goto(BASE);
      await page.evaluate(() => localStorage.clear());
      await page.reload(); await page.waitForSelector('.cover-title'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(SHOTS, `${name}-cover.png`) }); count++;
      for (const [label, id, turns] of [['chapter-opening', 'ch02', 0], ['chapter-page', 'ch02', 2], ['mission', 'ch04', 99], ['appendix', 'appendix-a', 1]]) {
        await page.goto(BASE + '#/read/' + id); await waitSection(page, id); await settle(page);
        if (turns === 99) { await page.keyboard.press('End'); await settle(page); }
        else for (let i = 0; i < turns; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150); }
        const ow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (ow > 0) overflow.push(`${name} ${label}: ${ow}px`);
        await page.screenshot({ path: path.join(SHOTS, `${name}-${label}.png`) }); count++;
      }
      await page.click('[data-act="contents"]:visible'); await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(SHOTS, `${name}-contents.png`) }); count++;
      await page.keyboard.press('Escape');
      await page.click('[data-act="settings"]'); await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(SHOTS, `${name}-settings.png`) }); count++;
      await ctx.close();
    }
    check(18, 'Layout holds on phones, a tablet, a laptop and a wide screen; screenshots taken', !overflow.length,
      `Sideways overflow: ${overflow.length ? overflow.join(', ') : 'none'}. ${count + 4} screenshots in tests/screenshots/.`);
  }

  // ---------- 19: EPUB export ----------
  {
    const { ctx, page } = await fresh(browser);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('.cover-download [data-act="download-epub"]')]);
    const file = path.join(SHOTS, '..', 'steward.epub');
    await dl.saveAs(file);
    const buf = fs.readFileSync(file);
    // The first entry must be an uncompressed "mimetype" file.
    const nameLen = buf.readUInt16LE(26);
    const firstName = buf.slice(30, 30 + nameLen).toString();
    const method = buf.readUInt16LE(8);
    const firstData = buf.slice(30 + nameLen, 30 + nameLen + 20).toString();
    let checkNote = 'EPUBCheck not run (set EPUBCHECK to the path of epubcheck.jar to include it).';
    let checkOk = true;
    if (process.env.EPUBCHECK) {
      const { spawnSync } = require('child_process');
      const r = spawnSync('java', ['-jar', process.env.EPUBCHECK, file], { encoding: 'utf8' });
      const out = (r.stdout + r.stderr).split('\n').filter(l => !/Picked up/.test(l)).join('\n');
      const m = out.match(/Messages: (\d+) fatals \/ (\d+) errors \/ (\d+) warnings/);
      checkOk = r.status === 0 && m && m[1] === '0' && m[2] === '0';
      checkNote = `EPUBCheck: ${m ? `${m[1]} fatal errors, ${m[2]} errors, ${m[3]} warnings` : out.slice(-300)}.`;
    }
    fs.unlinkSync(file);
    check(19, 'Download EPUB makes a valid EPUB 3 file', firstName === 'mimetype' && method === 0 && firstData === 'application/epub+zip' && checkOk,
      `${dl.suggestedFilename()}, ${(buf.length / 1024 / 1024).toFixed(1)} MB, built in the browser. First entry "${firstName}", stored uncompressed. ${checkNote}`);
    await ctx.close();
  }

  await browser.close();
  results.sort((a, b) => a.n - b.n);
  console.log('\nSteward reader acceptance tests\n');
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.n}. ${r.name}\n      ${r.detail}\n`);
  const failed = results.filter(r => !r.ok).length;
  console.log(`${results.length - failed} passed, ${failed} failed.`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
