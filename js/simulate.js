// Simulated executives for rehearsing the big screen. Each one has a role, a company at one of the four AI
// levels, and a pain profile that follows from both, so the room tells a coherent story instead of noise:
// single-player companies struggle with access and permission, multiplayer ones with ownership, pilots and
// team skills; CEOs lean to payoff and vendors, CIOs to systems, data and security.
// No DOM here: the big screen and tools/simulate.mjs both use it.

// role key -> option label it should match in the role question, and its group
const ROLES = {
  ceo: { match: /^CEO/, group: 'biz' },
  cio: { match: /^CIO/, group: 'tech' },
  cfo: { match: /^CFO/, group: 'biz' },
  coo: { match: /^COO/, group: 'biz' },
  cdo: { match: /^CDO/, group: 'tech' },
  chro: { match: /^CHRO/, group: 'biz' },
  commercial: { match: /^Commercial/, group: 'biz' },
  cpto: { match: /^C\(P\)TO/, group: 'tech' },
  ai: { match: /^AI transformation/, group: 'ai' },
};
// Roles a quiz does not offer are skipped, so one mix serves every quiz.
export const DEFAULT_MIX = { ceo: 14, cfo: 6, cio: 14, cpto: 8, ai: 8, coo: 3, cdo: 3 };
const LEVELS = [0.08, 0.24, 0.38, 0.22, 0.08]; // not started, thought partner, assistant, teammates, system

// Typical pain (0..1) per category at each level. talent, bau and quality are the keynote quiz's own reasons:
// talent and BAU split "no builders, no time"; companies that barely use AI blame the output most.
const BY_LEVEL = [
  { platform: 0.8, adoption: 0.7, ownership: 0.7, capacity: 0.6, risk: 0.5, data: 0.4, systems: 0.3, pilot: 0.2, payoff: 0.4, vendors: 0.45, talent: 0.4, bau: 0.55, quality: 0.6 },
  { platform: 0.75, adoption: 0.6, ownership: 0.5, capacity: 0.5, risk: 0.6, data: 0.45, systems: 0.35, pilot: 0.35, payoff: 0.4, vendors: 0.45, talent: 0.45, bau: 0.5, quality: 0.5 },
  { platform: 0.6, adoption: 0.5, ownership: 0.45, capacity: 0.45, risk: 0.5, data: 0.5, systems: 0.45, pilot: 0.5, payoff: 0.55, vendors: 0.45, talent: 0.5, bau: 0.45, quality: 0.4 },
  { platform: 0.35, adoption: 0.3, ownership: 0.6, capacity: 0.6, risk: 0.45, data: 0.6, systems: 0.6, pilot: 0.65, payoff: 0.6, vendors: 0.45, talent: 0.6, bau: 0.55, quality: 0.4 },
  { platform: 0.2, adoption: 0.25, ownership: 0.5, capacity: 0.55, risk: 0.4, data: 0.55, systems: 0.55, pilot: 0.4, payoff: 0.45, vendors: 0.4, talent: 0.6, bau: 0.5, quality: 0.35 },
];
const BY_GROUP = {
  biz: { payoff: 0.15, vendors: 0.1, adoption: 0.1, capacity: 0.05, systems: -0.1, data: -0.05 },
  tech: { systems: 0.15, data: 0.1, risk: 0.1, platform: 0.05, payoff: -0.1, adoption: -0.05, talent: 0.1 },
  ai: { platform: 0.15, ownership: 0.1, pilot: 0.1, quality: -0.1, bau: 0.05 },
};

const NAMES = ['Anna', 'Mark', 'Sofia', 'Pieter', 'Lena', 'Raj', 'Claire', 'Tom', 'Yara', 'Daan', 'Ingrid', 'Omar', 'Elena', 'Jens', 'Priya', 'Lucas', 'Fatima', 'Henk', 'Marie', 'Sven', 'Aisha', 'Bram', 'Chloé', 'Mateo', 'Noor', 'Erik', 'Laura', 'Kenji', 'Sanne', 'David'];
const TEXTS = {
  platform: ['every employee had an approved assistant, one click away.', 'teams could build agents on one platform that security already signed off.', 'IT said yes to read-only access.'],
  adoption: ['someone senior admitted using it every day.', 'we stopped training and rebuilt one workflow per team.'],
  ownership: ['someone owned it after the pilot.', 'we picked three use cases and said no to the rest.'],
  risk: ['legal answered in days, not quarters.', 'we had a two-week fast lane for new tools.'],
  data: ['our data lived in one place.', 'three departments gave the same number.'],
  systems: ['our core systems had an API.', 'it could write back, not just read.'],
  pilot: ['we agreed what good enough means before the demo.', 'pilots came with a go-live date.'],
  payoff: ['we measured anything before we started.', 'the bill came with a forecast.'],
  capacity: ['the day job left us one free afternoon a week.', 'our one expert had a second.'],
  vendors: ['the vendor had to ship before we paid.', 'partners billed outcomes, not hours.'],
};

const pickWeighted = (items, weightOf, rand) => {
  const total = items.reduce((a, it) => a + Math.max(0, weightOf(it)), 0);
  let r = rand() * total;
  for (const it of items) {
    r -= Math.max(0, weightOf(it));
    if (r <= 0) return it;
  }
  return items[items.length - 1];
};
const clamp = (x) => Math.min(1, Math.max(0, x));
const touched = (q) => [...new Set(q.options.flatMap((o) => Object.keys(o.scores || {})))];

function persona(categories, role, rand) {
  const level = LEVELS.findIndex(((r) => (p) => (r -= p) <= 0)(rand()));
  const group = ROLES[role].group;
  const pain = {};
  for (const c of categories) {
    const base = (BY_LEVEL[level < 0 ? 2 : level][c.id] ?? 0.4) + (BY_GROUP[group][c.id] || 0) + (rand() - 0.5) * 0.4;
    pain[c.id] = clamp(base) ** 1.5; // sharpen, so each person has a few clear blockers
  }
  return { role, group, level: level < 0 ? 2 : level, pain };
}

function answer(q, p, rand) {
  if (q.context === 'role') return q.options.find((o) => ROLES[p.role].match.test(o.label))?.id ?? q.options[q.options.length - 1].id;
  if (q.context === 'mode') {
    // A quiz with fewer levels gets the nearest one it offers.
    return [...q.options].sort((a, b) => Math.abs(a.level - p.level) - Math.abs(b.level - p.level))[0].id;
  }
  if (q.context) return q.options[Math.floor(rand() * q.options.length)].id;
  if (q.type === 'likert' || q.type === 'scale') {
    let x = clamp(p.pain[q.category] / 0.85 + (rand() - 0.5) * 0.3);
    if (q.highIsPain === false) x = 1 - x;
    return q.type === 'likert' ? 1 + Math.round(x * 4) : Math.round(x * 10);
  }
  if (q.type === 'text') {
    if (rand() > 0.55) return undefined;
    const top = Object.entries(p.pain).sort((a, b) => b[1] - a[1])[0][0];
    const pool = TEXTS[top] || TEXTS.ownership;
    return pool[Math.floor(rand() * pool.length)];
  }
  const cats = touched(q);
  const calm = 1 - cats.reduce((a, c) => a + p.pain[c], 0) / Math.max(1, cats.length);
  // An option that names a pain is as likely as that pain is strong; the "no problem" option as likely as calm.
  const weight = (o) => {
    const s = Object.entries(o.scores || {});
    return s.length ? 0.04 + s.reduce((a, [c, pts]) => a + (pts / 3) * p.pain[c] ** 2, 0) : 0.04 + calm ** 2 * 1.4;
  };
  if (q.type === 'single') {
    // Each option signals some amount of pain: 0 for "no problem", up to 1 for the worst answer. People pick the
    // option whose signal is closest to the pain they feel, so a graded scale gets its middle answers too.
    const fit = (o) => {
      const s = Object.entries(o.scores || {});
      if (!s.length) return 0.03 + Math.exp(-((1 - calm) ** 2) / 0.08);
      const signal = Math.max(...s.map(([, pts]) => pts)) / 3;
      const felt = s.reduce((a, [c, pts]) => a + pts * p.pain[c], 0) / s.reduce((a, [, pts]) => a + pts, 0);
      return 0.03 + Math.exp(-((signal - felt) ** 2) / 0.08);
    };
    return pickWeighted(q.options, fit, rand).id;
  }
  const pool = q.options.filter((o) => Object.keys(o.scores || {}).length);
  const n = q.type === 'rank' ? q.max : 1 + Math.floor(rand() * q.max);
  const picked = [];
  while (picked.length < n && pool.length) {
    const o = pickWeighted(pool, weight, rand);
    picked.push(o.id);
    pool.splice(pool.indexOf(o), 1);
  }
  return picked;
}

// Returns database rows ({ q, d, a, n? }) for `count` simulated executives.
export function simulate(quiz, categories, count, { mix = DEFAULT_MIX, rand = Math.random } = {}) {
  const roleQ = quiz.questions.find((q) => q.context === 'role');
  const offered = (role) => !roleQ || roleQ.options.some((o) => ROLES[role]?.match.test(o.label));
  const roles = Object.entries(mix)
    .filter(([role]) => ROLES[role] && offered(role))
    .flatMap(([role, n]) => Array(n).fill(role));
  const rows = [];
  for (let i = 0; i < count; i++) {
    const role = roles.length ? roles[Math.floor(rand() * roles.length)] : 'ceo';
    const p = persona(categories, role, rand);
    const answers = {};
    for (const q of quiz.questions) {
      const a = answer(q, p, rand);
      if (a !== undefined) answers[q.id] = a;
    }
    const row = { q: quiz.id, d: `sim-${Math.floor(rand() * 2 ** 40).toString(36)}`, a: JSON.stringify(answers) };
    if (rand() < 0.55) row.n = NAMES[Math.floor(rand() * NAMES.length)];
    rows.push(row);
  }
  return rows;
}

// Arrival times in ms for a room filling up: quick at first, then tapering off.
export function arrivals(count, seconds, rand = Math.random) {
  return Array.from({ length: count }, () => Math.round(seconds * 1000 * rand() ** 1.5)).sort((a, b) => a - b);
}
