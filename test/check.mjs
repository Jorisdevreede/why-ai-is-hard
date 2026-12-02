// Sanity check of the quiz definitions and the scoring engine: `node test/check.mjs`
import { CATEGORIES, QUIZZES } from '../js/quizzes.js';
import { scoreAnswers, aggregate, normalise, touchedCategories } from '../js/score.js';
import { simulate } from '../js/simulate.js';

const cats = new Set(CATEGORIES.map((c) => c.id));
let problems = 0;
const fail = (...msg) => {
  console.log('FAIL', ...msg);
  problems++;
};

for (const quiz of Object.values(QUIZZES)) {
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
console.log(problems ? `${problems} problem(s)` : 'all checks passed');
process.exit(problems ? 1 : 0);
