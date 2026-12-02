// Scoring: every answer becomes a 0..1 "pain" contribution to one or more categories; a person's
// category score is the mean of the contributions of the questions that touch that category (0..100).
// The room's score is the mean of the people's scores.

const rankWeight = (pos, max) => (max - pos) / max; // 1st of 3 = 1, 2nd = .67, 3rd = .33

export function touchedCategories(q) {
  if (q.context || q.type === 'text') return [];
  if (q.type === 'likert' || q.type === 'scale') return [q.category];
  const cats = new Set();
  for (const o of q.options) for (const c of Object.keys(o.scores || {})) cats.add(c);
  return [...cats];
}

export function isAnswered(q, ans) {
  if (ans === undefined || ans === null || ans === '') return false;
  if (Array.isArray(ans)) return ans.length > 0;
  return true;
}

export function contribution(q, ans) {
  const out = {};
  if (q.context || q.type === 'text' || !isAnswered(q, ans)) return out;
  if (q.type === 'likert' || q.type === 'scale') {
    const v = Number(ans);
    const span = q.type === 'likert' ? [1, 5] : [0, 10];
    if (!Number.isFinite(v) || v < span[0] || v > span[1]) return out;
    const x = (v - span[0]) / (span[1] - span[0]);
    out[q.category] = q.highIsPain === false ? 1 - x : x;
    return out;
  }
  const byId = Object.fromEntries(q.options.map((o) => [o.id, o]));
  const picked = (Array.isArray(ans) ? ans : [ans]).filter((id) => byId[id]);
  for (const c of touchedCategories(q)) {
    let sum = 0;
    picked.forEach((id, pos) => {
      const pts = byId[id].scores?.[c] || 0;
      sum += q.type === 'rank' ? pts * rankWeight(pos, q.max || picked.length) : pts;
    });
    out[c] = Math.min(1, sum / 3);
  }
  return out;
}

// Not picking an option says less than picking one: choosing "stuck in legal" in a pick-one question
// is strong evidence about legal, but weak evidence that data is fine. Unpicked categories therefore
// count as a zero with a reduced weight. A ranked top three is an explicit comparison, so it keeps full weight.
const MISS_WEIGHT = { single: 0.3, multi: 0.5, rank: 1 };

// A person's raw pain per category, 0..1 (null when no answered question touches it).
export function rawScores(quiz, categories, answers) {
  const sums = {};
  const weights = {};
  for (const q of quiz.questions) {
    if (!isAnswered(q, answers[q.id])) continue;
    const contrib = contribution(q, answers[q.id]);
    for (const c of touchedCategories(q)) {
      const value = contrib[c] || 0;
      const w = value === 0 && q.type in MISS_WEIGHT ? (q.missWeight ?? MISS_WEIGHT[q.type]) : 1;
      sums[c] = (sums[c] || 0) + w * value;
      weights[c] = (weights[c] || 0) + w;
    }
  }
  return Object.fromEntries(categories.map((c) => [c.id, weights[c.id] ? sums[c.id] / weights[c.id] : null]));
}

// What a room answering at random would score per category on this quiz. Questions differ a lot: in a
// "how many clicks" question most options carry some platform pain, while in a "top three of ten" question most
// categories go unpicked. Uncorrected, whichever category a quiz asks about most directly tops every chart.
// So every score sits on one scale per category: 0 = no pain, 50 = what random answers give, 100 = all pain.
const chance = new WeakMap();
export function chanceProfile(quiz, categories) {
  if (chance.has(quiz)) return chance.get(quiz);
  let seed = 20261202;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pickN = (opts, n) => {
    const pool = [...opts];
    const out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0].id);
    return out;
  };
  const sums = {};
  const counts = {};
  for (let i = 0; i < 2000; i++) {
    const a = {};
    for (const q of quiz.questions) {
      if (q.context || q.type === 'text') continue;
      if (q.type === 'single') a[q.id] = q.options[Math.floor(rand() * q.options.length)].id;
      else if (q.type === 'rank') a[q.id] = pickN(q.options, q.max);
      else if (q.type === 'multi') a[q.id] = pickN(q.options, 1 + Math.floor(rand() * q.max));
      else if (q.type === 'likert') a[q.id] = 1 + Math.floor(rand() * 5);
      else if (q.type === 'scale') a[q.id] = Math.floor(rand() * 11);
    }
    const raw = rawScores(quiz, categories, a);
    for (const [c, v] of Object.entries(raw)) {
      if (v === null) continue;
      sums[c] = (sums[c] || 0) + v;
      counts[c] = (counts[c] || 0) + 1;
    }
  }
  const profile = Object.fromEntries(categories.map((c) => [c.id, counts[c.id] ? sums[c.id] / counts[c.id] : 0]));
  chance.set(quiz, profile);
  return profile;
}

// Linear from 0 to chance (0..50) and from chance to full pain (50..100): nothing is clipped.
const beyondChance = (raw, base) => {
  if (raw === null) return null;
  if (base <= 0) return Math.round(100 * raw);
  if (base >= 1) return Math.round(50 * raw);
  return Math.round(raw <= base ? (50 * raw) / base : 50 + (50 * (raw - base)) / (1 - base));
};

// One person's profile, 0..100 per category.
export function scoreAnswers(quiz, categories, answers) {
  const raw = rawScores(quiz, categories, answers);
  const base = chanceProfile(quiz, categories);
  return Object.fromEntries(categories.map((c) => [c.id, beyondChance(raw[c.id], base[c.id])]));
}

// A group's profile: average the raw scores first, then correct for chance, so nothing is lost to clipping.
export function groupProfile(quiz, categories, people) {
  const base = chanceProfile(quiz, categories);
  return Object.fromEntries(
    categories.map((c) => {
      const vals = people.map((p) => p.raw?.[c.id]).filter((v) => v !== null && v !== undefined);
      return [c.id, vals.length ? beyondChance(vals.reduce((a, b) => a + b, 0) / vals.length, base[c.id]) : null];
    }),
  );
}

// Raw database rows -> one parsed entry per device, latest wins, malformed rows dropped.
export function normalise(rows, quiz) {
  const latest = new Map();
  for (const [id, row] of Object.entries(rows || {})) {
    if (!row || row.q !== quiz.id || typeof row.a !== 'string') continue;
    let answers;
    try {
      answers = JSON.parse(row.a);
    } catch {
      continue;
    }
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) continue;
    const key = row.d || id;
    const prev = latest.get(key);
    if (!prev || (row.ts || 0) >= prev.ts) {
      latest.set(key, { id, name: typeof row.n === 'string' ? row.n.slice(0, 40) : '', ts: row.ts || 0, answers, sim: typeof row.d === 'string' && row.d.startsWith('sim-') });
    }
  }
  return [...latest.values()].sort((a, b) => a.ts - b.ts);
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function aggregate(quiz, categories, people) {
  const scored = people.map((p) => ({ ...p, raw: rawScores(quiz, categories, p.answers), scores: scoreAnswers(quiz, categories, p.answers) }));
  const catMeans = (group) => groupProfile(quiz, categories, group);

  const questions = {};
  for (const q of quiz.questions) {
    const answers = scored.map((p) => p.answers[q.id]).filter((a) => isAnswered(q, a));
    const t = { answered: answers.length };
    if (q.type === 'likert' || q.type === 'scale') {
      const [lo, hi] = q.type === 'likert' ? [1, 5] : [0, 10];
      t.dist = Array.from({ length: hi - lo + 1 }, () => 0);
      const vals = answers.map(Number).filter((v) => v >= lo && v <= hi);
      vals.forEach((v) => t.dist[v - lo]++);
      t.mean = mean(vals);
      const painful = vals.filter((v) => {
        const x = (v - lo) / (hi - lo);
        return (q.highIsPain === false ? 1 - x : x) >= 0.7;
      });
      t.agreePct = vals.length ? Math.round((100 * painful.length) / vals.length) : 0;
    } else if (q.type === 'text') {
      t.items = scored
        .filter((p) => typeof p.answers[q.id] === 'string' && p.answers[q.id].trim())
        .map((p) => ({ text: p.answers[q.id].trim().slice(0, 280), name: p.name, ts: p.ts }))
        .reverse();
    } else {
      t.options = q.options.map((o) => {
        let count = 0;
        let points = 0;
        let first = 0;
        for (const a of answers) {
          const list = Array.isArray(a) ? a : [a];
          const pos = list.indexOf(o.id);
          if (pos < 0) continue;
          count++;
          if (pos === 0) first++;
          points += q.type === 'rank' ? rankWeight(pos, q.max || list.length) : 1;
        }
        return { id: o.id, label: o.label, count, first, points, pct: answers.length ? Math.round((100 * count) / answers.length) : 0 };
      });
    }
    questions[q.id] = t;
  }

  const roleQ = quiz.questions.find((q) => q.context === 'role');
  let groups = null;
  if (roleQ) {
    const groupOf = Object.fromEntries(roleQ.options.map((o) => [o.id, o.group || 'other']));
    const biz = scored.filter((p) => groupOf[p.answers[roleQ.id]] === 'biz');
    const tech = scored.filter((p) => groupOf[p.answers[roleQ.id]] === 'tech');
    const bizMeans = catMeans(biz);
    const techMeans = catMeans(tech);
    let gap = null;
    if (biz.length >= 2 && tech.length >= 2) {
      for (const c of categories) {
        if (bizMeans[c.id] === null || techMeans[c.id] === null) continue;
        const d = techMeans[c.id] - bizMeans[c.id];
        if (!gap || Math.abs(d) > Math.abs(gap.diff)) gap = { cat: c.id, diff: d };
      }
    }
    groups = { biz: { n: biz.length, means: bizMeans }, tech: { n: tech.length, means: techMeans }, gap, roleQ: roleQ.id };
  }

  return { n: scored.length, people: scored, means: catMeans(scored), questions, groups };
}
