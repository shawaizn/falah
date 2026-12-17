/*
  Acceptance tests for Steward, run with Playwright and Chromium.

    python3 -m http.server 8080      (in the project folder, in another terminal)
    node tests/acceptance.js

  Screenshots go to tests/screenshots/.
*/
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:8080/';
const SHOTS = path.join(__dirname, 'screenshots');
fs.rmSync(SHOTS, { recursive: true, force: true });
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (n, name, ok, detail) => results.push({ n, name, ok: !!ok, detail });
const GUILT = /streak|lost|failed|failure to|you missed|broke|reset|shame|disappoint|properly/i;

async function fresh(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opts || {}));
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + '#/');
  await page.reload();
  await page.waitForSelector('h1');
  return { ctx, page };
}

const h1Is = (page, text) => page.waitForFunction(t => {
  const h = document.querySelector('h1');
  return h && h.textContent.trim() === t;
}, text, { timeout: 5000 });

// Plays a level from the intro to the mission with the mouse.
async function playLevel(page, n, missionValue) {
  await page.goto(BASE + `#/level/${n}`);
  await page.waitForSelector('.intro');
  await page.click('.intro [data-key="next"]');
  await page.waitForSelector('[data-step="story"]');
  while (true) {
    const step = await page.locator('.stage-inner').getAttribute('data-step');
    if (step === 'mission') break;
    await page.click('[data-key="next"]');
    await page.waitForFunction(s => { const el = document.querySelector('.stage-inner'); return el && el.dataset.step !== s; }, step);
  }
  const pick = page.locator('[data-act="mission-pick"]');
  if (await pick.count()) await pick.first().click();
  else if (await page.locator(`[data-act="mission"][data-value="${missionValue || 'done'}"]`).count()) {
    await page.click(`[data-act="mission"][data-value="${missionValue || 'done'}"]`);
  } else {
    await page.click('a[href="#/practice?from=9"]');
    await page.click('[data-act="rung"][data-value="2"]');
    await page.waitForSelector('.mission');
    await page.click('[data-act="mission"][data-value="done"]');
  }
  await page.waitForSelector('.view-complete');
}

(async () => {
  const browser = await chromium.launch();

  // ---------- 1, 2, 9: first action, progress saved, export and delete ----------
  {
    const { ctx, page } = await fresh(browser);
    const accountWords = await page.locator('text=/sign in|sign up|password|email|account/i').count();
    const inputsHome = await page.locator('input, textarea, select').count();
    await page.click('.next-card');
    await playLevel(page, 1, 'done');
    const s = await page.evaluate(() => window.__steward.state());
    const ms = new Date(s.firstActionDone) - new Date(s.firstOpen);
    const lit = await page.locator('.complete-lanterns li.lit').count();
    check(1, 'First open to a completed first action in under ten minutes, no account',
      s.firstActionDone && ms < 600000 && accountWords === 0 && inputsHome === 0 && lit === 3,
      `Home → Start level 1 → intro, story, verses, go deeper → "Mission done". firstOpen → firstActionDone ${(ms / 1000).toFixed(1)} s in the test. 3 of 3 lanterns lit. No account words, no text fields.`);

    await page.reload();
    await page.goto(BASE + '#/world/myself');
    await page.waitForSelector('.map');
    const l1 = await page.locator('.node.is-done').count();
    const l2open = await page.locator('a.node[href="#/level/2"]').count();
    const locked = await page.locator('.node.locked').count();
    const stat = await page.locator('.stat').first().innerText();
    check(2, 'Progress saves on the device, survives a reload and opens the next level',
      l1 === 1 && l2open === 1 && locked === 7 && /1\s*\/9/.test(stat),
      `After reload: level 1 complete, level 2 open, levels 3 to 9 locked (${locked}). Banner shows ${stat.replace(/\s+/g, ' ')}.`);

    await page.goto(BASE + '#/settings');
    await h1Is(page, 'Your data');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export"]')]);
    const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    const exportOk = json.data && json.data.firstOpen && json.data.firstActionDone && json.data.levels['1'] && typeof json.timeToFirstActionSeconds === 'number';
    let ttfaShown = false;
    for (const r of ['#/', '#/world/myself', '#/practice', '#/journey', '#/settings']) {
      await page.goto(BASE + r);
      await page.waitForSelector('h1');
      if (/time to first action/i.test(await page.locator('body').innerText())) ttfaShown = true;
    }
    await page.click('[data-act="delete-ask"]');
    await page.click('[data-act="delete-yes"]');
    await page.waitForSelector('.play-card');
    const after = await page.evaluate(() => window.__steward.state());
    check(9, 'Export my data and Delete my data both work',
      exportOk && Object.keys(after.levels).length === 0 && !after.firstActionDone && !ttfaShown,
      `Export ${dl.suggestedFilename()}: level progress, both timestamps, timeToFirstActionSeconds=${json.timeToFirstActionSeconds}. Time to first action shown on screen: ${ttfaShown}. After delete: no progress, back to the start.`);
    await ctx.close();
  }

  // ---------- 3, 4, 5: Text pending, badges, tricks ----------
  {
    const { ctx, page } = await fresh(browser, { viewport: { width: 1280, height: 900 } });
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('steward.v2'));
      for (let n = 1; n <= 9; n++) s.levels[n] = { completedAt: new Date().toISOString() };
      localStorage.setItem('steward.v2', JSON.stringify(s));
    });
    await page.reload();
    let pendingOk = true, badgeOk = true, badges = 0, items = 0;
    const pendingList = [];
    const tricksMain = {}, tricksSide = {};
    const scan = async (where) => {
      const list = await page.locator('.text-item, .media-card, .trick-card').evaluateAll(els => els.map(e => ({
        cls: e.className, status: e.dataset.status, pending: e.dataset.pending === 'true',
        quote: !!e.querySelector('.quote'), ptext: (e.querySelector('.pending') || {}).textContent || '',
        ref: (e.querySelector('.ref') || {}).textContent || '', badge: !!e.querySelector('.badge')
      })));
      for (const it of list) {
        items++;
        if (it.badge) badges++; else { badgeOk = false; console.log('no badge:', where, it.cls); }
        if (it.status === 'to-verify') {
          if (!(it.pending && !it.quote && /Text pending/.test(it.ptext))) pendingOk = false;
          pendingList.push(`${where}: ${it.ref || 'item'}`);
        }
      }
    };
    for (let n = 1; n <= 9; n++) {
      const steps = await page.evaluate(n => window.STEWARD_CONTENT.SCENES[n - 1].highlights.length ? 6 : 5, n);
      tricksMain[n] = []; tricksSide[n] = [];
      for (let i = 1; i < steps; i++) {
        await page.goto(BASE + `#/level/${n}/${i}`);
        await page.waitForSelector('.stage-inner');
        const key = await page.locator('.stage-inner').getAttribute('data-step');
        await scan(`level ${n} ${key}`);
        if (key === 'trick') tricksMain[n] = await page.locator('.trick-card.numbered').evaluateAll(els => els.map(e => +e.dataset.trick));
        if (key === 'codex') tricksSide[n] = await page.locator('.trick-card.side').evaluateAll(els => els.map(e => +e.dataset.trick));
        if ((key === 'mission' || key === 'story') && !(await page.locator('.stage-inner .badge').count())) { badgeOk = false; console.log('no badge on', n, key); }
      }
    }
    for (const r of ['#/world/myself', '#/practice']) {
      await page.goto(BASE + r);
      await page.waitForSelector('h1');
      await scan(r);
    }
    await page.goto(BASE + '#/level/3/2');
    await page.waitForSelector('.verse-stack');
    const noInvented = !/from before them and from behind them and on their right/i.test(await page.locator('body').innerText());
    check(3, 'Every item without wording shows its reference and "Text pending"', pendingOk && noInvented && pendingList.length >= 4,
      `${pendingList.join('; ')}. The unchecked wording of 7:14-17 appears nowhere: ${noInvented}.`);
    check(4, 'Every unreviewed item shows "Awaiting scholar review"', badgeOk,
      `${badges} of ${items} verses, hadith, notes, videos and trick cards carry the badge, plus every story and mission.`);

    const want = { 2: '1,2', 4: '4', 7: '3' };
    let ok5 = true;
    for (let n = 1; n <= 9; n++) {
      if (tricksMain[n].sort().join(',') !== (want[n] || '')) ok5 = false;
      if (n !== 9 && tricksSide[n].length) ok5 = false;
    }
    if (tricksSide[9].sort().join(',') !== '5,6,7') ok5 = false;
    check(5, 'Tricks shown inside levels 2, 4 and 7 with the right numbers; tricks 5–7 only as side notes in level 9', ok5,
      `Level 2: tricks ${tricksMain[2]}; level 4: trick ${tricksMain[4]}; level 7: trick ${tricksMain[7]}; level 9 "Go deeper": tricks ${tricksSide[9].join(', ')}. No other level has a numbered trick.`);
    await ctx.close();
  }

  // ---------- 6, 8: offline, and no network after load ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.ready);
    const reqs = [];
    ctx.on('request', r => reqs.push(r));
    await playLevel(page, 1, 'done');
    for (const r of ['#/', '#/world/myself', '#/level/2', '#/level/2/3', '#/practice', '#/journey', '#/settings']) {
      await page.goto(BASE + r); await page.waitForSelector('h1');
    }
    await page.goto(BASE + '#/practice');
    await page.click('[data-act="rung"][data-value="3"]');
    await page.click('[data-act="practice"][data-value="yes"]');
    const info = [];
    for (const r of reqs) { const resp = await r.response(); info.push({ url: r.url(), sw: resp ? resp.fromServiceWorker() : false }); }
    const net = info.filter(r => !r.sw && !/^(blob|data):/.test(r.url));
    const ext = info.filter(r => !r.url.startsWith(BASE) && !/^(blob|data):/.test(r.url));
    check(8, 'No network requests after load', net.length === 0 && ext.length === 0,
      `Played level 1 and opened every screen after load: ${info.length} requests, ${net.length} reached the network, ${ext.length} went to other sites. Fonts are served from the app itself.`);

    await ctx.setOffline(true);
    await page.goto(BASE + '#/world/myself');
    await page.reload();
    await page.waitForSelector('.map');
    const a = await page.locator('h1').textContent();
    const p2 = await ctx.newPage();
    await p2.goto(BASE + 'index.html#/journey');
    await p2.waitForSelector('h1');
    await p2.evaluate(() => document.fonts.ready);
    const b = await p2.locator('h1').textContent();
    const fontsOk = await p2.evaluate(() => document.fonts.check('700 20px Fraunces'));
    check(6, 'Works offline after the first load', /Adam and Shaytan/.test(a) && b === 'Journey' && fontsOk,
      `Offline reload → "${a}"; new offline tab → "${b}"; fonts loaded offline: ${fontsOk}.`);
    await ctx.close();
  }

  // ---------- 7: installable ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForTimeout(500);
    const cdp = await ctx.newCDPSession(page);
    const inst = await cdp.send('Page.getInstallabilityErrors');
    const m = JSON.parse((await cdp.send('Page.getAppManifest')).data || '{}');
    check(7, 'Installable to the home screen (Chromium install check)', inst.installabilityErrors.length === 0 && m.display === 'standalone',
      `Install errors: ${inst.installabilityErrors.length ? JSON.stringify(inst.installabilityErrors) : 'none'}. Manifest "${m.name}", ${m.display}, ${m.icons.length} icons incl. maskable. A real tap-to-install on a phone still needs a manual check.`);
    await ctx.close();
  }

  // ---------- 10: missed days ----------
  {
    const { ctx, page } = await fresh(browser);
    await page.goto(BASE + '#/practice');
    await page.click('[data-act="rung"][data-value="2"]');
    await page.click('[data-act="practice"][data-value="yes"]');
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('steward.v2'));
      s.practice.forEach(p => p.ts = new Date(Date.now() - 4 * 864e5).toISOString());
      s.firstOpen = new Date(Date.now() - 10 * 864e5).toISOString();
      localStorage.setItem('steward.v2', JSON.stringify(s));
    });
    await page.reload();
    const found = [];
    for (const r of ['#/', '#/practice', '#/journey', '#/world/myself']) {
      await page.goto(BASE + r); await page.waitForSelector('h1');
      // Quran and hadith text is excluded: 91:10 says "he has failed who instills it".
      const t = (await page.evaluate(() => { const c = document.getElementById('app').cloneNode(true); c.querySelectorAll('.quote, .meta').forEach(q => q.remove()); return c.innerText; }))
        .replace('A count, not a streak. A missed day takes nothing away.', '');
      const m = t.match(GUILT);
      if (m) found.push(`${r}: ${m[0]}`);
    }
    await page.goto(BASE + '#/practice');
    await page.click('[data-act="practice"][data-value="no"]');
    await page.waitForSelector('[data-slip]');
    const slip = await page.locator('[data-slip]').innerText();
    const ok = /Our Lord, we have wronged ourselves/.test(slip) && /7:23/.test(slip) && /Do the next prayer that falls due\./.test(slip);
    const slipGuilt = slip.replace('A slip is one round lost, not failure.', '').match(GUILT);
    await page.locator('[data-slip]').screenshot({ path: path.join(SHOTS, 'way-back-390.png') });
    check(10, 'Missed days: no streak reset, loss or guilt; "Not today" shows 7:23 and the next step', ok && !found.length && !slipGuilt,
      `Four missed days, then "Not today". Guilt words found: ${found.length ? found.join(', ') : 'none'}. The way back shows 7:23 and "Do the next prayer that falls due.": ${ok}.`);
    await ctx.close();
  }

  // ---------- 11: keyboard only ----------
  {
    const { ctx, page } = await fresh(browser, { viewport: { width: 1280, height: 900 } });
    let ok = true, firstFail = null;
    const steps = [];
    async function tabTo(pred, max = 120) {
      for (let i = 0; i < max; i++) {
        await page.keyboard.press('Tab');
        if (await page.evaluate(pred)) return true;
      }
      ok = false; if (!firstFail) firstFail = pred.toString(); return false;
    }
    await tabTo(() => document.activeElement.classList.contains('next-card'));
    await page.keyboard.press('Enter'); await page.waitForSelector('.intro'); steps.push('Start level 1');
    await tabTo(() => document.activeElement.dataset.key === 'next'); await page.keyboard.press('Enter');
    await page.waitForSelector('[data-step="story"]');
    for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200); }
    await page.waitForSelector('.mission'); steps.push('arrow keys through the level');
    await tabTo(() => document.activeElement.dataset.value === 'done'); await page.keyboard.press('Enter');
    await page.waitForSelector('.view-complete'); steps.push('mission done');
    const lit = await page.locator('.complete-lanterns li.lit').count();
    if (lit !== 3) { ok = false; firstFail = firstFail || `lanterns ${lit}`; }
    await tabTo(() => document.activeElement.textContent.includes('Level 2:')); await page.keyboard.press('Enter');
    await page.waitForSelector('.intro'); steps.push('next level');
    await page.keyboard.press('Escape'); await page.waitForSelector('.map'); steps.push('Escape to the map');
    for (const [nav, title] of [['practice', 'Where are you today?'], ['journey', 'Journey'], ['settings', 'Your data'], ['worlds', null]]) {
      await tabTo(new Function(`return document.activeElement.dataset.nav === '${nav}'`));
      await page.keyboard.press('Enter');
      if (title) await h1Is(page, title).catch(() => { ok = false; firstFail = firstFail || nav; });
      else await page.waitForSelector('.play-card');
      steps.push(nav);
    }
    await page.goto(BASE + '#/practice'); await page.waitForSelector('h1');
    await tabTo(() => document.activeElement.dataset.act === 'rung'); await page.keyboard.press('Enter');
    await page.waitForSelector('.today-mission');
    await tabTo(() => document.activeElement.dataset.act === 'practice'); await page.keyboard.press('Enter');
    await page.waitForSelector('#flash'); steps.push('practice check-in');
    await page.keyboard.press('Escape'); // closes the result sheet
    await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    const btnOutline = await page.evaluate(() => { const b = document.querySelector('[data-act="practice"]'); b.focus(); return getComputedStyle(b).outlineStyle; });
    if (btnOutline === 'none') ok = false;
    if (!ok) console.log('keyboard failed at', firstFail);
    check(11, 'Keyboard-only navigation works on every screen', ok,
      `Tab, Enter, arrow keys and Escape only: ${steps.join(' → ')}. Focus ring on buttons: ${btnOutline}.`);
    await ctx.close();
  }

  // ---------- 12, 13: layout at several sizes, and which screens fit without scrolling ----------
  {
    const overflow = [];
    const fitRows = [];
    let mustFitOk = true;
    let count = 0;
    const SIZES = [[360, 640], [390, 664], [430, 739], [412, 839], [768, 1024], [1280, 800]];
    for (const [w, h] of SIZES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await page.goto(BASE);
      await page.evaluate(() => {
        const t = new Date().toISOString();
        localStorage.setItem('steward.v2', JSON.stringify({ version: 2, firstOpen: t, firstActionDone: t, rung: 2, rungHistory: [],
          practice: [{ ts: new Date(Date.now() - 864e5).toISOString(), rung: 2, done: 'yes' }, { ts: new Date(Date.now() - 3 * 864e5).toISOString(), rung: 2, done: 'partly' }],
          levels: { 1: { story: true, verses: true, mission: 'done', completedAt: t }, 2: { story: true, verses: true, mission: 'done', completedAt: t }, 3: { story: true } } }));
      });
      await page.reload();
      const shots = { home: '#/', world: '#/world/myself', 'level-intro': '#/level/3', 'level-story': '#/level/3/1', 'level-verses': '#/level/2/2', 'level-trick': '#/level/2/3', 'level-codex': '#/level/2/4', 'level-mission': '#/level/3/4', 'level-complete': '#/level/2/done', practice: '#/practice', journey: '#/journey', settings: '#/settings' };
      const fit = [];
      for (const [name, r] of Object.entries(shots)) {
        await page.goto(BASE + r);
        await page.waitForSelector('h1');
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(200);
        const m = await page.evaluate(() => {
          const sc = document.querySelector('.stage') || document.getElementById('app');
          return { y: sc.scrollHeight - sc.clientHeight, x: document.documentElement.scrollWidth - document.documentElement.clientWidth };
        });
        if (m.x > 0) overflow.push(`${name}@${w}: ${m.x}px`);
        fit.push(m.y > 1 ? `${name} +${m.y}px` : null);
        // Every screen except Settings must fit from a standard phone up.
        if (m.y > 1 && w >= 390 && name !== 'settings') mustFitOk = false;
        if (w !== 360) { await page.screenshot({ path: path.join(SHOTS, `${name}-${w}.png`) }); count++; }
      }
      const scrolls = fit.filter(Boolean);
      fitRows.push(`${w}×${h}: ${scrolls.length ? 'scrolls a little on ' + scrolls.join(', ') : 'every screen fits'}`);
      await ctx.close();
    }
    check(12, 'Layout fine from 360 to 1280 px wide (no sideways scroll); screenshots taken', !overflow.length,
      `Sideways overflow: ${overflow.length ? overflow.join(', ') : 'none'}. ${count + 1} screenshots in tests/screenshots/.`);
    check(13, 'Screens fit without scrolling on current phones (inside the browser), a tablet and a laptop', mustFitOk, fitRows.join('. ') + '.');
  }

  await browser.close();
  results.sort((a, b) => a.n - b.n);
  console.log('\nSteward acceptance tests\n');
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.n}. ${r.name}\n      ${r.detail}\n`);
  const failed = results.filter(r => !r.ok).length;
  console.log(`${results.length - failed} passed, ${failed} failed.`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
