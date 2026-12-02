// Plausible fake answers for rehearsing the big screen (demo mode only).
const NAMES = ['Anna', 'Mark', 'Sofia', 'Pieter', 'Lena', 'Raj', 'Claire', 'Tom', 'Yara', 'Daan', 'Ingrid', 'Omar'];
const TEXTS = [
  'someone owned it after the pilot.',
  'legal answered in days, not quarters.',
  'our data lived in one place.',
  'we stopped buying tools and started fixing one process.',
  'the vendor had to ship before we paid.',
  'the day job left us one free afternoon a week.',
  'IT said yes to read-only access.',
  'we measured anything before we started.',
];

function weighted(items, weightOf) {
  const total = items.reduce((a, it) => a + weightOf(it), 0);
  let r = Math.random() * total;
  for (const it of items) {
    r -= weightOf(it);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

export function simulate(quiz, categories, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    // each fake person has a few categories that really hurt
    const pain = Object.fromEntries(categories.map((c) => [c.id, Math.random() ** 2.2]));
    const maxPain = Math.max(...Object.values(pain));
    const optWeight = (o) => 0.15 + Object.entries(o.scores || {}).reduce((a, [c, p]) => a + p * (pain[c] || 0), 0);
    const answers = {};
    for (const q of quiz.questions) {
      if (q.context) {
        answers[q.id] = q.options[Math.floor(Math.random() * q.options.length)].id;
      } else if (q.type === 'single') {
        answers[q.id] = weighted(q.options, optWeight).id;
      } else if (q.type === 'multi' || q.type === 'rank') {
        const pool = [...q.options];
        const n = q.type === 'rank' ? q.max : 1 + Math.floor(Math.random() * q.max);
        const picked = [];
        while (picked.length < n && pool.length) {
          const o = weighted(pool, optWeight);
          picked.push(o.id);
          pool.splice(pool.indexOf(o), 1);
        }
        answers[q.id] = picked;
      } else if (q.type === 'likert' || q.type === 'scale') {
        let x = pain[q.category] / maxPain + (Math.random() - 0.5) * 0.4;
        if (q.highIsPain === false) x = 1 - x;
        x = Math.min(1, Math.max(0, x));
        answers[q.id] = q.type === 'likert' ? 1 + Math.round(x * 4) : Math.round(x * 10);
      } else if (q.type === 'text' && Math.random() < 0.6) {
        answers[q.id] = TEXTS[Math.floor(Math.random() * TEXTS.length)];
      }
    }
    const row = { q: quiz.id, d: `sim${Math.random().toString(36).slice(2, 10)}`, a: JSON.stringify(answers) };
    if (Math.random() < 0.5) row.n = NAMES[Math.floor(Math.random() * NAMES.length)];
    out.push(row);
  }
  return out;
}
