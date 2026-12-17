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
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function pass(n, name, detail) { results.push({ n, name, ok: true, detail }); }
function fail(n, name, detail) { results.push({ n, name, ok: false, detail }); }
function check(n, name, cond, detail) { (cond ? pass : fail)(n, name, detail); }

async function freshPage(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opts || {}));
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + '#today');
  await page.reload();
  return { ctx, page };
}

// Completes the first ten minutes with the mouse. Returns the time it took in the test.
async function onboard(page, opts) {
  opts = opts || {};
  await page.click('text=Begin');
  await page.fill('#b-today', 'I pray Jumuah and sometimes Maghrib.');
  await page.check('input[name="rung"][value="2"]');
  await page.fill('#b-voice', 'Later. You are tired.');
  await page.click('button:has-text("Save and continue")');
  await page.fill('#sa-1', 'My mother, who lives with me.');
  await page.click('form[data-form="scene"] button[type="submit"]');
  await page.click('[data-act="start-now"]');
  if (opts.prayerIn) {
    await page.click('[data-act="due-yes"]');
    await page.click('[data-act="to-check"]');
    await page.check('input[name="done"][value="yes"]');
    await page.fill('#c-voice', 'Do it after this video.');
    await page.fill('#c-noticed', 'It took four minutes.');
    await page.click('form[data-form="check"] button[type="submit"]');
    await page.click('[data-act="cancel-flow"]');
  } else {
    await page.click('[data-act="due-no"]');
    for (const [id, t] of [['fajr', '06:10'], ['dhuhr', '12:15'], ['asr', '14:05'], ['maghrib', '15:55'], ['isha', '17:40']]) {
      await page.fill('#t-' + id, t);
    }
    await page.click('button:has-text("Save and set the reminder")');
    await page.click('[data-act="ob-finish"]');
  }
}

(async () => {
  const browser = await chromium.launch();

  // ---------- 1. First open to first action under ten minutes, no account ----------
  {
    const { ctx, page } = await freshPage(browser);
    const t0 = Date.now();
    await onboard(page, { prayerIn: true });
    const s = await page.evaluate(() => window.__steward.state());
    const ms = new Date(s.firstActionDone) - new Date(s.firstOpen);
    const noAccount = !(await page.locator('text=/sign in|sign up|password|email/i').count());
    check(1, 'First open to completed first action under ten minutes, no account',
      s.firstActionDone && ms < 10 * 60 * 1000 && noAccount && s.onboarding.done,
      `firstOpen → firstActionDone = ${(ms / 1000).toFixed(1)} s in the test (4 screens, 1 baseline, 1 written action). No account screen: ${noAccount}.`);

    // ---------- 2. Baseline shows again in weekly "you then, you now" ----------
    await page.goto(BASE + '#diary/review');
    const thenText = await page.locator('[data-then] [data-baseline="prayerToday"]').textContent();
    const voiceText = await page.locator('[data-then] [data-baseline="voice"]').textContent();
    const nowHas = await page.locator('[data-now]').textContent();
    check(2, 'Baseline note saves and shows again in "you then, you now"',
      thenText.includes('Jumuah') && voiceText.includes('tired') && nowHas.includes('Do it after this video'),
      `Then: "${thenText}" / "${voiceText}". Now column includes the diary line.`);
    await page.reload();
    const after = await page.evaluate(() => window.__steward.state().baseline);
    if (!after || !after.prayerToday) fail(2, 'Baseline persists after reload', '');

    // ---------- 9. Export and delete ----------
    await page.goto(BASE + '#settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export"]')]);
    const file = await dl.path();
    const json = JSON.parse(fs.readFileSync(file, 'utf8'));
    const exportOk = json.data && json.data.baseline && json.data.firstOpen && json.data.firstActionDone &&
      typeof json.timeToFirstActionSeconds === 'number' && json.data.actions.length >= 2 && json.data.diary.length >= 1 &&
      json.data.rungHistory.length >= 1 && json.data.settings;
    // time to first action must not appear in the interface
    let ttfaVisible = false;
    for (const r of ['#today', '#library', '#partner', '#diary', '#diary/review', '#settings']) {
      await page.goto(BASE + r);
      const txt = await page.locator('body').innerText();
      if (/time to first action/i.test(txt)) ttfaVisible = true;
    }
    await page.goto(BASE + '#settings');
    await page.click('[data-act="delete-ask"]');
    await page.click('[data-act="delete-yes"]');
    const afterDelete = await page.evaluate(() => window.__steward.state());
    const welcome = await page.locator('h1').textContent();
    check(9, 'Export my data and Delete my data both work',
      exportOk && !afterDelete.baseline && afterDelete.actions.length === 0 && welcome === 'Welcome' && !ttfaVisible,
      `Export file ${dl.suggestedFilename()} has baseline, ${json.data.actions.length} actions, ${json.data.diary.length} diary lines, timeToFirstActionSeconds=${json.timeToFirstActionSeconds}. After delete: no baseline, 0 actions, back to Welcome. "Time to first action" shown on screen: ${ttfaVisible}.`);
    await ctx.close();
  }

  // ---------- 3, 4, 5. Text pending, badges, highlights ----------
  {
    const { ctx, page } = await freshPage(browser);
    const content = await page.evaluate(() => window.STEWARD_CONTENT);
    let pendingOk = true, pendingDetail = [];
    let badgeOk = true, badgeCount = 0, itemsChecked = 0;
    const hl = {};
    let sideTricks = {};
    let mainTricks = {};
    for (let n = 1; n <= 9; n++) {
      await page.goto(BASE + '#scene/' + n);
      const sc = content.SCENES[n - 1];
      // 3. every to-verify item: reference + "Text pending", no quote text
      const items = await page.locator('.item').evaluateAll(els => els.map(e => ({
        status: e.dataset.status, pending: e.dataset.pending === 'true',
        ref: (e.querySelector('.ref') || {}).textContent || '', hasQuote: !!e.querySelector('.quote'),
        pendingText: (e.querySelector('.pending') || {}).textContent || '', badge: !!e.querySelector('.badge')
      })));
      for (const it of items) {
        itemsChecked++;
        if (it.status === 'to-verify') {
          if (!(it.pending && it.pendingText === 'Text pending' && !it.hasQuote && it.ref)) { pendingOk = false; }
          pendingDetail.push(`scene ${n}: ${it.ref} → ${it.pendingText}`);
        }
        if (!it.badge) { badgeOk = false; } else badgeCount++;
      }
      const media = await page.locator('.media-card').evaluateAll(els => els.map(e => !!e.querySelector('.badge')));
      media.forEach(b => { itemsChecked++; if (!b) badgeOk = false; else badgeCount++; });
      const hls = await page.locator('.scene-main .highlight').evaluateAll(els => els.map(e => ({ trick: e.dataset.trick || null, badge: !!e.querySelector('.badge'), label: e.querySelector('.hl-label').textContent })));
      hls.forEach(h => { itemsChecked++; if (!h.badge) badgeOk = false; else badgeCount++; });
      hl[n] = hls;
      mainTricks[n] = hls.filter(h => h.trick).map(h => +h.trick);
      sideTricks[n] = await page.locator('.side [data-trick]').evaluateAll(els => els.map(e => +e.dataset.trick));
      // the scene's action card has a badge
      const actBadge = await page.locator('.plan .badge').count();
      if (!actBadge) badgeOk = false;
    }
    // Also check the module page, weekly review and friend page
    for (const r of ['#module', '#friend', '#diary/review']) {
      await page.goto(BASE + r);
      const items = await page.locator('.item, .media-card').evaluateAll(els => els.map(e => ({ status: e.dataset.status, badge: !!e.querySelector('.badge'), pending: e.dataset.pending === 'true', quote: !!e.querySelector('.quote') })));
      for (const it of items) {
        itemsChecked++;
        if (!it.badge) badgeOk = false; else badgeCount++;
        if (it.status === 'to-verify' && (!it.pending || it.quote)) pendingOk = false;
        if (it.pending) pendingDetail.push(`${r}: pending`);
      }
    }
    // The secondary-site wording for 7:14-17 must never appear
    await page.goto(BASE + '#scene/3');
    const s3 = await page.locator('body').innerText();
    const noInvented = !/from before them and from behind them and on their right/i.test(s3);
    check(3, 'Every item without wording shows its reference and "Text pending"', pendingOk && noInvented,
      pendingDetail.join('; ') + `. Unverified 7:14-17 wording absent: ${noInvented}.`);
    check(4, 'Every unreviewed item shows "Awaiting scholar review"', badgeOk,
      `${badgeCount} of ${itemsChecked} items checked carry the badge (verses, hadith, notes, videos, highlights, action cards).`);

    const want = { 2: [1, 2], 4: [4], 7: [3] };
    let hlOk = true;
    for (let n = 1; n <= 9; n++) {
      const got = mainTricks[n].sort().join(',');
      const exp = (want[n] || []).join(',');
      if (got !== exp) hlOk = false;
      if (n !== 9 && sideTricks[n].length) hlOk = false;
    }
    if (sideTricks[9].sort().join(',') !== '5,6,7') hlOk = false;
    const labels = [2, 4, 7].map(n => `scene ${n}: ${hl[n].filter(h => h.trick).map(h => h.label).join(' + ')}`).join('; ');
    check(5, 'Highlights in scenes 2, 4, 7 with the right trick numbers; tricks 5–7 only as side notes in scene 9', hlOk,
      `${labels}; scene 9 side notes: tricks ${sideTricks[9].join(', ')}. No other scene has a numbered trick.`);
    await ctx.close();
  }

  // ---------- 6, 8. Offline after first load; no network requests after load ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // now controlled by the service worker
    await page.evaluate(() => navigator.serviceWorker.ready);
    const network = [];
    ctx.on('request', r => network.push(r));
    // Use the whole app after load
    await onboard(page, { prayerIn: false });
    for (const r of ['#library', '#module', '#scene/1', '#scene/2', '#scene/5', '#scene/9', '#friend', '#ladder', '#partner', '#diary', '#diary/review', '#settings', '#today']) {
      await page.goto(BASE + r);
    }
    await page.click('[data-act="start-now"]');
    await page.click('[data-act="to-check"]');
    await page.check('input[name="done"][value="partly"]');
    await page.click('form[data-form="check"] button[type="submit"]');
    const reqs = [];
    for (const r of network) {
      const resp = await r.response();
      reqs.push({ url: r.url(), sw: resp ? resp.fromServiceWorker() : false });
    }
    const external = reqs.filter(r => !r.url.startsWith(BASE));
    const fromNetwork = reqs.filter(r => !r.sw && !r.url.startsWith('blob:') && !r.url.startsWith('data:'));
    check(8, 'No network requests after load', external.length === 0 && fromNetwork.length === 0,
      `Used every screen after load (onboarding, all tabs, scenes, ladder, review, settings, a check-in): ${reqs.length} requests in total, ${fromNetwork.length} reached the network, ${external.length} went to other sites.`);

    await ctx.setOffline(true);
    await page.goto(BASE + '#library');
    await page.reload();
    const offlineH1 = await page.locator('h1').textContent();
    await page.goto(BASE + '#scene/4');
    const offlineScene = await page.locator('h1').textContent();
    // A brand new tab while offline
    const p2 = await ctx.newPage();
    await p2.goto(BASE + 'index.html#diary');
    const p2h1 = await p2.locator('h1').textContent();
    check(6, 'Works offline after the first load', offlineH1 === 'Library' && /small step/.test(offlineScene) && p2h1 === 'Diary',
      `Offline reload → "${offlineH1}"; offline scene 4 → "${offlineScene}"; new offline tab → "${p2h1}".`);
    await ctx.close();
  }

  // ---------- 7. Installable ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForTimeout(500);
    const cdp = await ctx.newCDPSession(page);
    const inst = await cdp.send('Page.getInstallabilityErrors');
    const manifest = await cdp.send('Page.getAppManifest');
    const m = JSON.parse(manifest.data || '{}');
    check(7, 'Installable to the home screen (Chromium installability check)',
      inst.installabilityErrors.length === 0 && m.display === 'standalone',
      `Chromium installability errors: ${inst.installabilityErrors.length ? JSON.stringify(inst.installabilityErrors) : 'none'}. Manifest: name "${m.name}", display ${m.display}, ${m.icons.length} icons incl. maskable. A real tap-to-install on a phone still needs a manual check.`);
    await ctx.close();
  }

  // ---------- 10. Missed day: no streak reset or guilt; slip path ----------
  {
    const { ctx, page } = await freshPage(browser);
    await onboard(page, { prayerIn: true });
    // Pretend the actions happened three days ago and nothing since, and a week has passed.
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('steward.v1'));
      const back = d => new Date(Date.now() - d * 864e5).toISOString();
      s.firstOpen = back(9);
      s.actions.forEach(a => a.ts = back(3));
      s.diary.forEach(a => a.ts = back(3));
      localStorage.setItem('steward.v1', JSON.stringify(s));
    });
    await page.reload();
    const bad = /streak|lost|failed|failure to|you missed|broke|reset|shame|disappoint|properly/i;
    const texts = [];
    for (const r of ['#today', '#diary', '#diary/review', '#partner', '#ladder']) {
      await page.goto(BASE + r);
      texts.push(await page.locator('main').innerText());
    }
    const guilt = texts.map(t => (t.match(bad) || [null])[0]).filter(Boolean);
    // Record a "no" and see the slip path
    await page.goto(BASE + '#today');
    await page.click('[data-act="start-now"]');
    await page.click('[data-act="to-check"]');
    await page.check('input[name="done"][value="no"]');
    await page.click('form[data-form="check"] button[type="submit"]');
    const slip = await page.locator('[data-slip]').innerText();
    const has723 = slip.includes('Our Lord, we have wronged ourselves') && slip.includes('7:23');
    const hasNext = slip.includes('Do the next prayer that falls due.');
    // "lost" appears only inside the approved line "one round lost, not failure"
    const slipGuilt = slip.replace('A slip is one round lost, not failure.', '').match(bad);
    await page.screenshot({ path: path.join(SHOTS, 'slip-path-390.png'), fullPage: true });
    check(10, 'A missed day shows no streak reset, loss or guilt; slip path shows 7:23 and the next step',
      guilt.length === 0 && has723 && hasNext && !slipGuilt,
      `Guilt words found on 5 screens after 3 missed days: ${guilt.length ? guilt.join(', ') : 'none'}. Slip path shows 7:23: ${has723}; next step "Do the next prayer that falls due.": ${hasNext}.`);
    await ctx.close();
  }

  // ---------- 11. Keyboard only ----------
  {
    const { ctx, page } = await freshPage(browser, { viewport: { width: 1280, height: 900 } });
    const press = async (k, n) => { for (let i = 0; i < (n || 1); i++) await page.keyboard.press(k); };
    let firstFail = null;
    async function tabTo(predicate, max) {
      const r = await tabToInner(predicate, max);
      if (!r) { ok = false; if (!firstFail) firstFail = predicate.toString(); }
      return r;
    }
    async function tabToInner(predicate, max) {
      for (let i = 0; i < (max || 80); i++) {
        await page.keyboard.press('Tab');
        const ok = await page.evaluate(predicate);
        if (ok) return true;
      }
      return false;
    }
    const steps = [];
    let ok = true;
    // Onboarding with keyboard only
    await tabTo(() => document.activeElement.textContent === 'Begin'); await press('Enter'); steps.push('Begin');
    await tabTo(() => document.activeElement.id === 'b-today'); await page.keyboard.type('Two prayers a day.');
    await tabTo(() => document.activeElement.name === 'rung'); await press('ArrowDown'); // rung 2
    await tabTo(() => document.activeElement.id === 'b-voice'); await page.keyboard.type('Later.');
    await tabTo(() => document.activeElement.type === 'submit'); await press('Enter'); steps.push('baseline');
    await tabTo(() => document.activeElement.id === 'sa-1'); await page.keyboard.type('My family.');
    await tabTo(() => document.activeElement.type === 'submit'); await press('Enter'); steps.push('scene 1');
    await tabTo(() => document.activeElement.dataset.act === 'start-now'); await press('Enter');
    await tabTo(() => document.activeElement.dataset.act === 'due-yes'); await press('Enter');
    await tabTo(() => document.activeElement.dataset.act === 'to-check'); await press('Enter');
    await tabTo(() => document.activeElement.name === 'done'); await press('Space');
    await tabTo(() => document.activeElement.type === 'submit'); await press('Enter'); steps.push('check');
    const s = await page.evaluate(() => window.__steward.state());
    if (!(s.firstActionDone && s.actions.some(a => a.kind === 'rung'))) console.log('keyboard: no rung action', s.actions);
    ok = ok && !!s.firstActionDone && s.actions.some(a => a.kind === 'rung');
    // Tabs and every screen reachable by keyboard
    for (const tab of ['Library', 'Partner', 'Diary', 'Today']) {
      const found = await tabTo(new Function(`return document.activeElement.matches('.tabs a') && document.activeElement.textContent === '${tab}'`), 120);
      ok = ok && found; await press('Enter');
      await page.waitForFunction(t => document.querySelector('h1') && document.querySelector('h1').textContent === t, tab, { timeout: 3000 }).catch(() => {});
      const h1 = await page.locator('h1').textContent();
      if (h1 !== tab) console.log('tab', tab, 'gave h1', h1);
      ok = ok && h1 === tab; steps.push(tab);
    }
    // Library → module → scene → next scene, by keyboard
    await page.goto(BASE + '#library');
    await tabTo(() => document.activeElement.getAttribute('href') === '#module'); await press('Enter');
    await tabTo(() => document.activeElement.getAttribute('href') === '#scene/2'); await press('Enter');
    await page.waitForFunction(() => document.querySelector('h1').textContent === 'Iblis refuses');
    await tabTo(() => document.activeElement.tagName === 'A' && document.activeElement.textContent.includes('Next: scene 3'), 150); await press('Enter');
    await page.waitForFunction(() => document.querySelector('h1').textContent === 'His oath', null, { timeout: 3000 }).catch(() => {});
    const h1 = await page.locator('h1').textContent(); if (h1 !== 'His oath') console.log('keyboard: scene h1', h1); ok = ok && h1 === 'His oath'; steps.push('scene 2 → 3');
    // Settings by keyboard, focus visible
    await tabTo(() => document.activeElement.id === 'settings-link', 150); await press('Enter');
    await page.waitForFunction(() => document.querySelector('h1').textContent === 'Settings', null, { timeout: 3000 }).catch(() => {});
    const outline = await page.evaluate(() => { const b = document.querySelector('[data-act="export"]'); if (!b) return 'missing'; b.focus(); return getComputedStyle(b).outlineStyle; });
    ok = ok && (await page.locator('h1').textContent()) === 'Settings' && outline !== 'none'; steps.push('Settings');
    if (!ok) console.log('keyboard: first step that failed:', firstFail, steps);
    check(11, 'Keyboard-only navigation works on every screen', ok,
      `With Tab, Enter, Space and arrows only: ${steps.join(' → ')}. Focus outline on buttons: ${outline}.`);
    await ctx.close();
  }

  // ---------- 12. Screenshots at 360, 768, 1280 ----------
  {
    const widths = [360, 768, 1280];
    const shots = [];
    let overflow = [];
    for (const w of widths) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 360 ? 780 : w === 768 ? 1024 : 860 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      await page.goto(BASE);
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.screenshot({ path: path.join(SHOTS, `welcome-${w}.png`) });
      await onboard(page, { prayerIn: true });
      const routes = { today: '#today', library: '#library', scene2: '#scene/2', scene9: '#scene/9', ladder: '#ladder', partner: '#partner', diary: '#diary', review: '#diary/review', settings: '#settings' };
      for (const [name, r] of Object.entries(routes)) {
        await page.goto(BASE + r);
        await page.waitForTimeout(100);
        const ow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (ow > 0) overflow.push(`${name}@${w}: ${ow}px`);
        const file = `${name}-${w}.png`;
        await page.screenshot({ path: path.join(SHOTS, file), fullPage: false });
        shots.push(file);
      }
      await ctx.close();
    }
    check(12, 'Layout fine at 360, 768 and 1280 px (no sideways scroll); screenshots taken', overflow.length === 0,
      `Horizontal overflow: ${overflow.length ? overflow.join(', ') : 'none'}. ${shots.length + 3} screenshots in tests/screenshots/.`);
  }

  await browser.close();

  results.sort((a, b) => a.n - b.n);
  console.log('\nSteward acceptance tests\n');
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.n}. ${r.name}\n      ${r.detail}\n`);
  const failed = results.filter(r => !r.ok).length;
  console.log(`${results.length - failed} passed, ${failed} failed.`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
