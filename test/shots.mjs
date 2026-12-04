// Visual check: screenshots of every surface in demo mode, plus the landing page's big-screen image.
//   PW_CORE=/path/to/node_modules/playwright-core node test/shots.mjs http://127.0.0.1:8765 /tmp/wah-shots
// Run the preview server first (python3 test/serve.py 8765).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || 'playwright-core');
const base = (process.argv[2] || 'http://127.0.0.1:8765').replace(/\/$/, '');
const out = process.argv[3] || '/tmp/wah-shots';
const only = process.argv[4] || 'all';
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const errors = [];
async function page(width, height, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: opts.dpr || 1, colorScheme: opts.scheme || 'light', reducedMotion: 'reduce', isMobile: !!opts.mobile, hasTouch: !!opts.mobile });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${p.url()}: ${m.text()}`));
  return p;
}
const shot = (p, name, full = false) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86, fullPage: full });

// Fills a demo room with `tens` × 10 simulated executives at once (the simulator, without its trickle).
async function seed(p, room, quiz, tens) {
  await p.goto(`${base}/screen.html?r=${room}&q=${quiz}&demo&simsec=0&simn=${tens * 10}`);
  await p.evaluate((r) => localStorage.removeItem(`wah:demo:${r}`), room);
  await p.reload();
  await p.keyboard.press('s');
  await wait(1500);
}

if (only === 'all' || only === 'hero') {
  // The landing page's picture: the real screen with sample answers, its QR and address pointing at the public site.
  const p = await page(1600, 900, { dpr: 1 });
  await seed(p, 'OPEN', 'roi', 5);
  await p.evaluate(() => {
    const url = 'https://jorisdevreede.github.io/why-ai-is-hard/?r=OPEN&q=roi';
    const qr = window.qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    document.getElementById('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    document.getElementById('url').innerHTML = 'jorisdevreede.github.io/<wbr><span>why-ai-is-hard</span>';
    document.querySelector('.demo-bar')?.remove();
    document.getElementById('status').textContent = 'Live';
    document.getElementById('dot').className = 'dot live';
    const t = document.getElementById('ticker');
    t.innerHTML = '<b>Sofia</b> (CFO) just answered';
    t.style.opacity = 1;
  });
  await wait(600);
  await shot(p, 'big-screen');
}

if (only === 'all' || only === 'screen' || only === 'roi') {
  // the keynote default: 1 all answers, 2 top blockers, 3 single vs multi, 4 per question, 5 by role
  const r = await page(1600, 900);
  await seed(r, 'SHOTR', 'roi', 5);
  await shot(r, 'screen-roi-1-all');
  for (const [key, name] of [['2', 'screen-roi-2-top'], ['3', 'screen-roi-3-modes'], ['5', 'screen-roi-5-roles']]) {
    await r.keyboard.press(key);
    await wait(500);
    await shot(r, name);
  }
  await r.keyboard.press('1');
  await r.keyboard.press('l');
  await wait(400);
  await shot(r, 'screen-roi-light');
  // and on a phone: role, clicks, level, top three
  const m = await page(390, 844, { mobile: true, dpr: 2 });
  await m.goto(`${base}/?r=SHOTR&q=roi&demo`);
  await m.evaluate(() => {
    sessionStorage.clear();
    localStorage.removeItem('wah:done:SHOTR:roi');
  });
  await m.reload();
  await wait(300);
  await m.click('#start button');
  for (const i of [1, 2]) {
    await m.click(`.opt >> nth=${i}`); // CFO, several approvals
    await wait(450);
  }
  await shot(m, 'phone-roi-level');
  await m.click('.opt >> nth=2'); // an assistant
  await wait(450);
  for (const i of [8, 0, 9]) {
    await m.click(`.opt >> nth=${i}`);
    await wait(60);
  }
  await shot(m, 'phone-roi-rank');
  await m.click('[data-next]');
  await wait(1500);
  const width = await m.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  if (width[0] > width[1]) errors.push(`roi result scrolls sideways: ${width[0]}px content on a ${width[1]}px screen`);
  await shot(m, 'phone-roi-result', true);
}

if (only === 'all' || only === 'screen') {
  const p = await page(1600, 900);
  await seed(p, 'SHOT', 'medium', 5); // 50 simulated executives
  await shot(p, 'screen-1-top');
  // conference quiz views: 1 top, 2 single vs multi, 3 profile, 4 per question, 5 roles
  for (const [key, name] of [['2', 'screen-2-modes'], ['3', 'screen-3-profile'], ['5', 'screen-5-roles']]) {
    await p.keyboard.press(key);
    await wait(500);
    await shot(p, name);
  }
  await p.keyboard.press('4');
  for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight');
  await wait(400);
  await shot(p, 'screen-4-clicks');
  await p.keyboard.press('1');
  await p.keyboard.press('l');
  await wait(400);
  await shot(p, 'screen-light');
  // the long quiz has the agreement statements and free text
  const l = await page(1600, 900);
  await seed(l, 'SHOTL', 'large', 4);
  await l.keyboard.press('4');
  for (let i = 0; i < 15; i++) await l.keyboard.press('ArrowRight');
  await wait(400);
  await shot(l, 'screen-large-likert');
  await l.keyboard.press('6');
  await l.keyboard.press('v');
  await wait(400);
  await shot(l, 'screen-large-voices');
}

if (only === 'all' || only === 'home') {
  const d = await page(1280, 800);
  await d.goto(`${base}/`);
  await wait(400);
  await shot(d, 'home-desktop', true);
  await shot(d, 'home-desktop-fold');
  const m = await page(390, 844, { mobile: true, dpr: 2 });
  await m.goto(`${base}/`);
  await wait(400);
  await shot(m, 'home-mobile', true);
  await shot(m, 'home-mobile-fold');
}

if (only === 'all' || only === 'phone') {
  for (const scheme of ['light', 'dark']) {
    const m = await page(390, 844, { mobile: true, dpr: 2, scheme });
    await m.goto(`${base}/?r=SHOT&q=medium&demo`);
    await m.evaluate(() => {
      sessionStorage.clear();
      localStorage.removeItem('wah:done:SHOT:medium');
    });
    await m.reload();
    await wait(300);
    if (scheme === 'light') await shot(m, 'phone-1-intro');
    await m.fill('#name', 'Joris');
    await m.click('#start button');
    // medium, the conference quiz: role, level, top three, pilot, clicks, share, owner
    const tap = async (i, pause = 450) => {
      await m.click(`.opt >> nth=${i}`);
      await wait(pause);
    };
    await tap(3); // CIO / CTO
    if (scheme === 'light') await shot(m, 'phone-2-mode');
    await tap(2); // assistant: single player
    for (const i of [2, 5, 0]) await tap(i, 60);
    await shot(m, `phone-3-rank-${scheme}`);
    await m.click('[data-next]');
    await wait(300);
    await tap(5); // works for one person, not for the team
    await shot(m, `phone-4-clicks-${scheme}`);
    await tap(3); // no approved one
    await shot(m, `phone-5-share-${scheme}`);
    await tap(2); // stays on their laptop
    await tap(2); // everyone, so no one
    await wait(1500);
    const width = await m.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    if (width[0] > width[1]) errors.push(`result page scrolls sideways: ${width[0]}px content on a ${width[1]}px screen`);
    await shot(m, `phone-6-result-${scheme}`, true);
  }
}

await browser.close();
console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
console.log(`screenshots in ${out}`);
