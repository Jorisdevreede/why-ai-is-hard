// Lists elements wider than a 390px phone screen: node test/overflow.mjs <base-url>
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || 'playwright-core');
const base = (process.argv[2] || 'http://127.0.0.1:8765').replace(/\/$/, '');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const p = await ctx.newPage();

const report = async (label) => {
  const found = await p.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.right > w + 1 && r.width > 0) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(r.right)} w=${Math.round(r.width)}`);
    }
    return { scrollWidth: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, out: out.slice(0, 8) };
  });
  console.log(label, JSON.stringify(found, null, 1));
};

await p.goto(`${base}/play.html?r=SHOT&q=medium&demo`);
await p.evaluate(() => {
  localStorage.setItem('wah:done:SHOT:medium', JSON.stringify({ step: 10, name: 'Joris', answers: { m1: 'd', m3: ['c', 'g', 'a'], m4: 'f', m5: 'c', m6: 7, m7: 4, m8: 2, m9: ['b', 'f'] }, sent: { saved: true } }));
});
await p.reload();
await new Promise((r) => setTimeout(r, 800));
await report('result');
await p.goto(`${base}/`);
await new Promise((r) => setTimeout(r, 500));
await report('home');
await browser.close();
