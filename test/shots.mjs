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

async function seed(p, room, quiz, times) {
  await p.goto(`${base}/screen.html?r=${room}&q=${quiz}&demo`);
  await p.evaluate((r) => localStorage.removeItem(`wah:demo:${r}`), room);
  await p.reload();
  for (let i = 0; i < times; i++) {
    await p.keyboard.press('s');
    await wait(120);
  }
  await wait(1200);
}

if (only === 'all' || only === 'hero') {
  // The landing page's picture: the real screen with sample answers, its QR and address pointing at the public site.
  const p = await page(1600, 900, { dpr: 1 });
  await seed(p, 'OPEN', 'medium', 4);
  await p.evaluate(() => {
    const url = 'https://jorisdevreede.github.io/why-ai-is-hard/?r=OPEN&q=medium';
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

if (only === 'all' || only === 'screen') {
  const p = await page(1600, 900);
  await seed(p, 'SHOT', 'medium', 3);
  await shot(p, 'screen-1-top');
  // medium views: 1 top, 2 single vs multi, 3 profile, 4 per question, 5 roles, 6 voices
  for (const [key, name] of [['2', 'screen-2-modes'], ['3', 'screen-3-profile'], ['5', 'screen-5-roles']]) {
    await p.keyboard.press(key);
    await wait(500);
    await shot(p, name);
  }
  await p.keyboard.press('4');
  for (let i = 0; i < 7; i++) await p.keyboard.press('ArrowRight');
  await wait(400);
  await shot(p, 'screen-4-likert');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowRight');
  await wait(400);
  await shot(p, 'screen-4-multi');
  await p.keyboard.press('6');
  await p.keyboard.press('v');
  await wait(400);
  await shot(p, 'screen-5-voices');
  await p.keyboard.press('1');
  await p.keyboard.press('l');
  await wait(400);
  await shot(p, 'screen-light');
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
    // medium: role, mode, top three, pilot, owner, clicks, share, frozen, board savings, heard, if only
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
    await tap(2); // everyone, so no one
    await shot(m, `phone-4-clicks-${scheme}`);
    await tap(3); // no approved one
    await tap(2); // stays on their laptop
    await shot(m, `phone-5-likert-${scheme}`);
    await tap(3);
    await tap(1);
    await tap(4, 60);
    await tap(1, 60);
    await m.click('[data-next]');
    await wait(300);
    await m.fill('#txt', 'someone owned the data.');
    await m.click('[data-next]');
    await wait(1500);
    const width = await m.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    if (width[0] > width[1]) errors.push(`result page scrolls sideways: ${width[0]}px content on a ${width[1]}px screen`);
    await shot(m, `phone-6-result-${scheme}`, true);
  }
}

await browser.close();
console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
console.log(`screenshots in ${out}`);
