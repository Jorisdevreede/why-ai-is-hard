// Sanity check of the quiz definitions and the scoring engine: `node test/check.mjs`
import { QUIZZES, DEFAULT_QUIZ, categoriesFor } from '../js/quizzes.js';
import { scoreAnswers, aggregate, normalise, touchedCategories } from '../js/score.js';
import { simulate } from '../js/simulate.js';

let problems = 0;
const fail = (...msg) => {
  console.log('FAIL', ...msg);
  problems++;
};
if (!QUIZZES[DEFAULT_QUIZ]) fail('default quiz does not exist', DEFAULT_QUIZ);

for (const quiz of Object.values(QUIZZES)) {
  const CATEGORIES = categoriesFor(quiz); // each quiz scores against its own reasons
  const cats = new Set(CATEGORIES.map((c) => c.id));
  for (const c of CATEGORIES) if (!c.name || !c.short || !c.definition || !c.move) fail('reason is missing text', quiz.id, c.id);
  const seen = new Set();
  const touch = {};
  for (const q of quiz.questions) {
    if (seen.has(q.id)) fail('duplicate id', quiz.id, q.id);
    seen.add(q.id);
    for (const c of touchedCategories(q)) {
      if (!cats.has(c)) fail('unknown category', quiz.id, q.id, c);
      touch[c] = (touch[c] || 0) + 1;
    }
    if (q.prompt.split(/\s+/).length > 15) console.log('note: long prompt', quiz.id, q.id, q.prompt.split(/\s+/).length, 'words');
    for (const o of q.options || []) if (o.label.split(/\s+/).length > 8) console.log('note: long label', quiz.id, q.id, o.label);
  }
  for (const c of cats) if (!touch[c]) fail('category never asked', quiz.id, c);
  for (const r of quiz.insights) if (!seen.has(r.q)) fail('insight points at missing question', quiz.id, r.q);
  console.log(`${quiz.id}: ${quiz.questions.length} questions, questions per category ${JSON.stringify(touch)}`);

  const rows = Object.fromEntries(simulate(quiz, CATEGORIES, 40).map((r, i) => [`id${i}`, { ...r, ts: i }]));
  const agg = aggregate(quiz, CATEGORIES, normalise(rows, quiz));
  if (agg.n !== 40) fail('expected 40 people, got', agg.n);
  for (const [c, v] of Object.entries(agg.means)) if (v === null || v < 0 || v > 100) fail('room mean out of range', quiz.id, c, v);
  console.log(`  40 simulated: ${JSON.stringify(agg.means)}`);

  // Someone with no pain at all must score 0 everywhere, someone in full pain 100 everywhere.
  const none = {};
  const all = {};
  for (const q of quiz.questions) {
    if (q.context || q.type === 'text') continue;
    if (q.type === 'likert') [none[q.id], all[q.id]] = q.highIsPain === false ? [5, 1] : [1, 5];
    if (q.type === 'scale') [none[q.id], all[q.id]] = q.highIsPain === false ? [10, 0] : [0, 10];
    if (q.type === 'single') none[q.id] = q.options.find((o) => !Object.keys(o.scores).length)?.id;
  }
  for (const [c, v] of Object.entries(scoreAnswers(quiz, CATEGORIES, none))) if (v !== null && v !== 0) fail('no-pain person scores', quiz.id, c, v);
  for (const [c, v] of Object.entries(scoreAnswers(quiz, CATEGORIES, all))) if (v !== null && v !== 100) fail('full-pain person scores', quiz.id, c, v, '(likert/scale only)');

  // Same device answering twice counts once, latest wins.
  const twice = normalise({ x: { q: quiz.id, d: 'dev', a: '{}', ts: 1 }, y: { q: quiz.id, d: 'dev', a: '{"z":1}', ts: 2 } }, quiz);
  if (twice.length !== 1 || twice[0].id !== 'y') fail('dedupe by device', quiz.id);
  // Malformed rows are ignored.
  if (normalise({ a: { q: quiz.id, a: 'not json' }, b: { q: quiz.id, a: '[1]' }, c: null }, quiz).length) fail('malformed rows kept', quiz.id);
}
// Fairness: a room that answers completely at random must not single out a category just because the quiz
// asks about it more directly. Category means should come out roughly flat.
for (const quiz of Object.values(QUIZZES)) {
  const CATEGORIES = categoriesFor(quiz);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pickN = (opts, n) => {
    const pool = [...opts];
    const out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0].id);
    return out;
  };
  const rows = {};
  for (let i = 0; i < 3000; i++) {
    const a = {};
    for (const q of quiz.questions) {
      if (q.type === 'text') continue;
      if (q.type === 'single') a[q.id] = q.options[Math.floor(rand() * q.options.length)].id;
      if (q.type === 'rank') a[q.id] = pickN(q.options, q.max);
      if (q.type === 'multi') a[q.id] = pickN(q.options, 1 + Math.floor(rand() * q.max));
      if (q.type === 'likert') a[q.id] = 1 + Math.floor(rand() * 5);
      if (q.type === 'scale') a[q.id] = Math.floor(rand() * 11);
    }
    rows[`r${i}`] = { q: quiz.id, d: `r${i}`, a: JSON.stringify(a), ts: i };
  }
  const means = aggregate(quiz, CATEGORIES, normalise(rows, quiz)).means;
  const vals = Object.values(means);
  const spread = Math.max(...vals) - Math.min(...vals);
  console.log(`${quiz.id}: random room profile ${JSON.stringify(means)} (spread ${spread})`);
  if (spread > 12) fail('random answers single out a category', quiz.id, JSON.stringify(means));
}

// The simulator must tell a coherent story on the conference quiz.
{
  const quiz = QUIZZES.medium;
  const CATEGORIES = categoriesFor(quiz);
  let seed = 42;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const rows = Object.fromEntries(simulate(quiz, CATEGORIES, 600, { rand }).map((r, i) => [`s${i}`, { ...r, ts: i }]));
  const people = aggregate(quiz, CATEGORIES, normalise(rows, quiz)).people;
  const modeQ = quiz.questions.find((q) => q.context === 'mode');
  const roleQ = quiz.questions.find((q) => q.context === 'role');
  const avg = (group, cat) => group.reduce((a, p) => a + p.scores[cat], 0) / group.length;
  const levelOf = (p) => modeQ.options.find((o) => o.id === p.answers[modeQ.id]).level;
  const single = people.filter((p) => [1, 2].includes(levelOf(p)));
  const multi = people.filter((p) => levelOf(p) >= 3);
  const ceo = people.filter((p) => p.answers[roleQ.id] === 'a');
  const cio = people.filter((p) => p.answers[roleQ.id] === 'd');
  const facts = [
    ['multiplayers feel less platform pain than single players', avg(multi, 'platform') < avg(single, 'platform')],
    ['multiplayers feel more pilot pain than single players', avg(multi, 'pilot') > avg(single, 'pilot')],
    ['CIOs feel more systems pain than CEOs', avg(cio, 'systems') > avg(ceo, 'systems')],
    ['CEOs feel more payoff pain than CIOs', avg(ceo, 'payoff') > avg(cio, 'payoff')],
    ['simulated device ids fit the database rule', Object.values(rows).every((r) => r.d.length <= 32 && r.d.startsWith('sim-'))],
  ];
  for (const [what, ok] of facts) if (!ok) fail('simulator:', what);
  console.log(`simulator: ${people.length} people, ${single.length} single player, ${multi.length} multiplayer, ${ceo.length} CEOs, ${cio.length} CIOs`);
}

// The keynote quiz: simulated answers use every role and level it offers, and only options it has.
{
  const quiz = QUIZZES.roi;
  const CATEGORIES = categoriesFor(quiz);
  let seed = 99;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const answers = simulate(quiz, CATEGORIES, 400, { rand }).map((r) => JSON.parse(r.a));
  const [roleQ, clicksQ, modeQ, rankQ] = quiz.questions;
  const ids = (q) => new Set(q.options.map((o) => o.id));
  const used = (q) => new Set(answers.map((a) => a[q.id]));
  const levelOf = (a) => modeQ.options.find((o) => o.id === a[modeQ.id]).level;
  const shareWith = (group, opt) => group.filter((a) => a[rankQ.id].includes(opt)).length / group.length;
  const platformOpt = rankQ.options.find((o) => o.scores.platform).id;
  const facts = [
    ['every role is used', used(roleQ).size === roleQ.options.length],
    ['every level is used', used(modeQ).size === modeQ.options.length],
    ['every clicks answer is used', used(clicksQ).size === clicksQ.options.length],
    ['answers only use offered options', answers.every((a) => [roleQ, clicksQ, modeQ].every((q) => ids(q).has(a[q.id])))],
    ['every top three has three different reasons', answers.every((a) => a[rankQ.id].length === 3 && new Set(a[rankQ.id]).size === 3 && a[rankQ.id].every((id) => ids(rankQ).has(id)))],
    ['teammates name "No shared AI platform" less than the rest', shareWith(answers.filter((a) => levelOf(a) === 3), platformOpt) < shareWith(answers.filter((a) => levelOf(a) < 3), platformOpt)],
  ];
  for (const [what, ok] of facts) if (!ok) fail('roi simulator:', what);
  console.log(`roi simulator: ${answers.length} people, roles ${[...used(roleQ)].sort().join('')}, levels ${[...used(modeQ)].sort().join('')}`);
}

console.log(problems ? `${problems} problem(s)` : 'all checks passed');
process.exit(problems ? 1 : 0);
