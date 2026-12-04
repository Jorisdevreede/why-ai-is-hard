#!/usr/bin/env node
// Fill a live room with simulated executives, through the same database API the phones use.
//   node tools/simulate.mjs <ROOM> [--quiz roi] [--n 50] [--seconds 45] [--mix ceo:20,cio:20,cfo:4,coo:3,cdo:3]
// Open the big screen for the room first, then run this and watch it fill up.
import { DB_URL } from '../js/config.js';
import { QUIZZES, DEFAULT_QUIZ, categoriesFor } from '../js/quizzes.js';
import { simulate, arrivals, DEFAULT_MIX } from '../js/simulate.js';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const room = String(args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--')) || '')
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '');
const quiz = QUIZZES[flag('quiz', DEFAULT_QUIZ)];
const count = Math.min(500, Math.max(1, Number(flag('n', 50))));
const seconds = Math.max(0, Number(flag('seconds', 45)));
const mixArg = flag('mix', '');
const mix = mixArg ? Object.fromEntries(mixArg.split(',').map((kv) => kv.split(':')).map(([k, v]) => [k.trim(), Number(v)])) : DEFAULT_MIX;

if (!/^[A-Z0-9]{4,8}$/.test(room) || !quiz || !DB_URL) {
  console.error('usage: node tools/simulate.mjs <ROOM, 4-8 letters/digits> [--quiz roi|short|medium|large] [--n 50] [--seconds 45] [--mix ceo:20,cio:20]');
  process.exit(1);
}

const base = `${DB_URL}/rooms/${room}`;
const meta = await (await fetch(`${base}/meta.json`)).json();
if (!meta) await fetch(`${base}/meta.json`, { method: 'PUT', body: JSON.stringify({ q: quiz.id, ts: { '.sv': 'timestamp' } }) });
else if (meta.q !== quiz.id) console.warn(`note: room ${room} was opened for the ${meta.q} quiz; these answers are for ${quiz.id} and only show on that screen`);

console.log(`screen: https://jorisdevreede.github.io/why-ai-is-hard/screen.html?r=${room}&q=${quiz.id}`);
console.log(`simulating ${count} executives over ${seconds}s…`);

const roleQ = quiz.questions.find((q) => q.context === 'role');
const modeQ = quiz.questions.find((q) => q.context === 'mode');
const rows = simulate(quiz, categoriesFor(quiz), count, { mix });
const times = arrivals(count, seconds);
const start = Date.now();
let ok = 0;
for (let i = 0; i < rows.length; i++) {
  const wait = times[i] - (Date.now() - start);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const res = await fetch(`${base}/responses.json`, { method: 'POST', body: JSON.stringify({ ...rows[i], ts: { '.sv': 'timestamp' } }) });
  const answers = JSON.parse(rows[i].a);
  const role = roleQ ? roleQ.options.find((o) => o.id === answers[roleQ.id])?.label : '';
  const level = modeQ ? modeQ.options.find((o) => o.id === answers[modeQ.id])?.levelName : '';
  if (res.ok) ok++;
  console.log(`${String(i + 1).padStart(3)} ${res.ok ? 'ok ' : `ERR ${res.status}`} ${(rows[i].n || 'anonymous').padEnd(10)} ${role || ''}${level ? ` · ${level}` : ''}`);
}
console.log(`${ok}/${count} answers in room ${room}.`);
console.log(`remove them later: npx firebase-tools database:remove /rooms/${room} --project why-ai-is-hard-live --force`);
