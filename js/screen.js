import { QUIZZES, DEFAULT_QUIZ, categoriesFor } from './quizzes.js';
import { DEMO, cleanRoom, subscribe, createMeta, demoInsert, submit } from './store.js';
import { normalise, aggregate, groupProfile } from './score.js';
import { simulate, arrivals } from './simulate.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const params = new URLSearchParams(location.search);
const room = cleanRoom(params.get('r')) || 'OPEN';
const quiz = QUIZZES[params.get('q')] || QUIZZES[DEFAULT_QUIZ];
const CATS = categoriesFor(quiz); // the reasons this quiz scores against
const MIN = Math.max(1, Number(params.get('min')) || 3); // privacy floor before results show
const site = new URL('./', location.href);
const joinUrl = `${site.href}?r=${room}&q=${quiz.id}${DEMO && params.has('demo') ? '&demo' : ''}`;
const catById = Object.fromEntries(CATS.map((c) => [c.id, c]));

const rankQ = quiz.questions.find((q) => q.type === 'rank');
const roleQ = quiz.questions.find((q) => q.context === 'role');
const modeQ = quiz.questions.find((q) => q.context === 'mode');
const textQ = quiz.questions.find((q) => q.type === 'text');
const carousel = quiz.questions.filter((q) => q.type !== 'text');

const VIEWS = [
  quiz.overview && { id: 'all', label: 'All answers' },
  rankQ && { id: 'top', label: 'Top blockers' },
  modeQ && { id: 'modes', label: 'Single vs multi' },
  quiz.profile !== false && { id: 'profile', label: 'Pain profile' },
  { id: 'questions', label: 'Per question' },
  roleQ && { id: 'roles', label: 'By role' },
  textQ && { id: 'voices', label: 'Voices' },
].filter(Boolean);

const ui = {
  view: VIEWS.some((v) => v.id === params.get('view')) ? params.get('view') : VIEWS[0].id,
  qi: 0,
  paused: false,
  names: true,
  reveal: false,
  auto: false,
  idle: 0,
};
let rows = {};
let agg = aggregate(quiz, CATS, []);
let seen = null;
let insights = [];
let insightIdx = 0;
let wasWaiting = true;

// ---------- join panel ----------
const screen = $('screen');
// Break the address only after the host, never inside a word.
$('url').innerHTML = `${esc(site.host)}/<wbr><span>${esc(site.pathname.replace(/^\/|\/$/g, ''))}</span>`;
$('code').textContent = room;
$('quiz-name').textContent = `${quiz.title} · ${quiz.minutes} min`;
document.title = `${room} · ${quiz.title} · live`;
const qr = window.qrcode(0, 'M');
qr.addData(joinUrl);
qr.make();
$('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
$('qr').title = joinUrl;

// Compact presenter tabs: numbers, with the label shown only on the current view.
$('tabs').innerHTML = VIEWS.map((v, i) => `<button data-view="${v.id}" title="${esc(v.label)}">${i + 1}<span> ${esc(v.label)}</span></button>`).join('');
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-view]');
  if (b) setView(b.dataset.view);
});

// Rehearsal: ?sim (or demo mode) adds a button that fills the room with simulated executives.
// In live mode they go through the real database, exactly like phones; ?simsec sets how long it takes.
const SIM = DEMO || params.has('sim');
const SIM_COUNT = Math.min(200, Math.max(1, Number(params.get('simn')) || 50));
const SIM_SECONDS = Math.max(0, Number(params.get('simsec') ?? 45));
let simRun = null;
if (SIM) {
  screen.classList.add('has-sim');
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class="demo-bar"><button id="sim">Simulate ${SIM_COUNT} executives (S)</button>${DEMO ? '<button id="sim-reset">Empty room</button>' : ''}</div>`,
  );
  $('sim').addEventListener('click', runSimulation);
  // ?sim=go (the landing page's "Simulate it") starts by itself, once the room turns out to be empty.
  if (params.get('sim') === 'go') setTimeout(() => !agg.n && !simRun && runSimulation(), 2500);
  $('sim-reset')?.addEventListener('click', () => {
    localStorage.removeItem(`wah:demo:${room}`);
    location.reload();
  });
}

async function runSimulation() {
  if (simRun) {
    simRun.stop = true;
    return;
  }
  const run = (simRun = { stop: false, done: 0 });
  const button = $('sim');
  const label = () => (button.textContent = simRun ? `Simulating ${run.done}/${SIM_COUNT} · stop` : `Simulate ${SIM_COUNT} executives (S)`);
  const batch = simulate(quiz, CATS, SIM_COUNT);
  if (DEMO && SIM_SECONDS === 0) {
    demoInsert(room, batch);
    run.done = batch.length;
  } else {
    const times = arrivals(batch.length, SIM_SECONDS);
    const start = performance.now();
    label();
    for (let i = 0; i < batch.length && !run.stop; i++) {
      const wait = times[i] - (performance.now() - start);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (run.stop) break;
      if (DEMO) demoInsert(room, [batch[i]]);
      else submit(room, batch[i]).catch(() => {});
      run.done = i + 1;
      label();
    }
  }
  simRun = null;
  label();
}

let liveStatus = DEMO ? 'demo' : 'Connecting';
function setStatus(s) {
  liveStatus = s;
  const text = { live: 'Live', reconnecting: 'Reconnecting', polling: 'Live (polling)', demo: 'Demo (this browser)' }[s] || s;
  const simulated = agg.people.filter((p) => p.sim).length;
  $('status').textContent = simulated ? `${text} · ${simulated} simulated` : text;
  $('dot').className = `dot ${s}`;
}

function recompute() {
  const people = normalise(rows, quiz);
  if (seen) people.filter((p) => !seen.has(p.id)).forEach(announce);
  seen = new Set(people.map((p) => p.id));
  agg = aggregate(quiz, CATS, people);
  $('count').textContent = agg.n;
  $('count-label').textContent = agg.n === 1 ? 'answer' : 'answers';
  setStatus(liveStatus);
  insights = buildInsights();
  // While waiting, keep the count line current; once results show, swap it out at once.
  if (agg.n < MIN || wasWaiting || !$('insight').textContent) {
    insightIdx = -1;
    rotateInsight();
  }
  wasWaiting = agg.n < MIN;
  scheduleRender();
}

// ---------- ticker ----------
const tickerQueue = [];
let tickerBusy = false;
function announce(p) {
  const role = roleQ && roleQ.options.find((o) => o.id === p.answers[roleQ.id]);
  const who = ui.names && p.name ? `<b>${esc(p.name)}</b>` : '<b>Someone</b>';
  tickerQueue.push(`${who}${role ? ` (${esc(role.label)})` : ''} just answered`);
  if (tickerQueue.length > 4) tickerQueue.splice(0, tickerQueue.length - 4);
  if (!tickerBusy) nextTicker();
}
function nextTicker() {
  const el = $('ticker');
  const msg = tickerQueue.shift();
  if (!msg) {
    tickerBusy = false;
    el.style.opacity = 0;
    return;
  }
  tickerBusy = true;
  el.innerHTML = msg;
  el.style.opacity = 1;
  setTimeout(nextTicker, 2600);
}

// ---------- rendering ----------
let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  setTimeout(() => {
    renderQueued = false;
    if (!ui.paused) render();
  }, 250);
}

function setView(id) {
  if (!VIEWS.some((v) => v.id === id)) return;
  ui.view = id;
  ui.idle = 0;
  $('view').innerHTML = '';
  render();
}

function render() {
  for (const b of $('tabs').querySelectorAll('button')) b.classList.toggle('on', b.dataset.view === ui.view);
  $('paused').hidden = !ui.paused;
  ({ all: renderAll, top: renderTop, modes: renderModes, profile: renderProfile, questions: renderQuestion, roles: renderRoles, voices: renderVoices })[ui.view]();
}

function heading(title, sub) {
  $('view-title').textContent = title;
  $('view-sub').textContent = sub || '';
}

function waiting(view) {
  if (agg.n >= MIN) {
    view.querySelector('.waiting')?.remove();
    return false;
  }
  view.innerHTML = `<div class="waiting"><b>${agg.n ? `${agg.n} in, ${MIN - agg.n} to go` : 'Waiting for the first answer'}</b>Results appear after ${MIN} answers, so nobody's answers stand alone.</div>`;
  return true;
}

// Sorted horizontal bars that animate into their new order on every update.
// sort: false keeps the given order (an ordered scale); an item's own `hot` overrides the top-N highlight.
function bars(container, key, items, { max = 100, unit = '%', hot = 3, compact = false, sort = true, reference = false } = {}) {
  let list = container.querySelector(`.bars[data-key="${key}"]`);
  if (!list) {
    container.innerHTML = '';
    list = document.createElement('div');
    list.className = `bars${compact ? ' compact' : ''}${reference ? ' reference' : ''}`;
    list.dataset.key = key;
    container.appendChild(list);
  }
  const sorted = sort ? [...items].sort((a, b) => b.value - a.value || (b.tie || 0) - (a.tie || 0) || a.order - b.order) : items;
  const rowH = list.clientHeight / Math.max(items.length, 1);
  sorted.forEach((it, idx) => {
    let row = list.querySelector(`[data-id="${CSS.escape(it.id)}"]`);
    const fresh = !row;
    if (fresh) {
      row = document.createElement('div');
      row.className = 'bar-row';
      row.dataset.id = it.id;
      row.innerHTML = `<div class="name"></div><div class="track"><div class="fill"></div></div><div class="val"></div>`;
      list.appendChild(row);
    }
    // A view that just opened shows its values at once; only later changes in the data animate.
    const fill = row.querySelector('.fill');
    if (fresh) row.style.transition = fill.style.transition = 'none';
    row.style.height = `${rowH}px`;
    row.style.transform = `translateY(${idx * rowH}px)`;
    row.classList.toggle('hot', (it.hot ?? idx < hot) && it.value > 0);
    row.querySelector('.name').textContent = it.label;
    fill.style.clipPath = `inset(0 ${100 - Math.min(100, (100 * it.value) / max)}% 0 0 round 0.5vw)`;
    if (fresh) {
      row.getBoundingClientRect();
      row.style.transition = fill.style.transition = '';
    }
    row.querySelector('.val').innerHTML = `${Math.round(it.value)}${unit}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}`;
  });
}

function optionLabel(o) {
  const cats = Object.keys(o.scores || {});
  return cats.length === 1 && o.scores[cats[0]] === 3 && catById[cats[0]] ? catById[cats[0]].name : o.label;
}

function renderTop() {
  const view = $('view');
  const t = agg.questions[rankQ.id];
  const opts = t.options.map((o, i) => ({ ...o, order: i, label: optionLabel(rankQ.options[i]) }));
  const best = [...opts].sort((a, b) => b.pct - a.pct || b.first - a.first)[0];
  if (agg.n >= MIN && best && best.pct > 0) {
    heading(`#1 in this room: ${best.label}`, `${best.pct}% put it in their top three. Bars show the share of the room that picked each one.`);
  } else {
    heading('What really slows AI down here?', 'Share of the room that puts each blocker in its top three.');
  }
  if (waiting(view)) return;
  bars(
    view,
    'top',
    opts.map((o) => ({ id: o.id, label: o.label, value: o.pct, tie: o.first, order: o.order, sub: t.answered ? `${Math.round((100 * o.first) / t.answered)}% first` : '' })),
  );
}

// Every question on one screen: the ranked question large on the left, the others stacked on the right.
function renderAll() {
  const view = $('view');
  const others = carousel.filter((q) => q !== rankQ);
  const t = rankQ && agg.questions[rankQ.id];
  const best = t && t.options.map((o, i) => ({ ...o, label: optionLabel(rankQ.options[i]) })).sort((a, b) => b.pct - a.pct || b.first - a.first)[0];
  const summary = (quiz.insights || [])
    .filter((r) => r.summary)
    .map((r) => {
      const pct = pctOf(agg.questions[r.q], quiz.questions.find((q) => q.id === r.q), r);
      return pct === null ? '' : r.text.replace('{pct}', pct);
    })
    .filter(Boolean);
  if (agg.n >= MIN && best?.pct) heading(`#1 brake on ROI: ${best.label}`, [`${agg.n} answers.`, ...summary].join(' '));
  else heading(quiz.title, 'Every answer in one view, live.');
  if (waiting(view)) return;
  if (!view.querySelector('.overview')) {
    const panel = (q, cls = '') =>
      `<section class="ov-panel ${cls}" data-q="${q.id}" style="--rows:${q.options.length}"><p class="ov-title">${esc(q.title || q.prompt)}</p><div class="ov-bars"></div></section>`;
    view.innerHTML = `<div class="overview${rankQ ? '' : ' no-main'}">${rankQ ? panel(rankQ, 'ov-main') : ''}<div class="ov-side">${others.map((q) => panel(q)).join('')}</div></div>`;
  }
  if (rankQ) {
    bars(
      view.querySelector(`[data-q="${rankQ.id}"] .ov-bars`),
      'ov-rank',
      t.options.map((o, i) => ({ id: o.id, label: optionLabel(rankQ.options[i]), value: o.pct, tie: o.first, order: i })),
      { compact: true },
    );
  }
  for (const q of others) {
    const tq = agg.questions[q.id];
    const top = Math.max(...tq.options.map((o) => o.pct));
    bars(
      view.querySelector(`[data-q="${q.id}"] .ov-bars`),
      `ov-${q.id}`,
      tq.options.map((o, i) => {
        const opt = q.options[i];
        // Ordered scales keep their order: the level question lights up teamwork, the others their most common answer.
        const hot = q.context === 'mode' ? opt.mode === 'multi' : q.context === 'role' ? false : o.pct === top;
        const label = q.context === 'mode' ? opt.levelName : q.context === 'role' ? opt.label : opt.short || opt.label;
        return { id: o.id, label, value: o.pct, order: i, hot };
      }),
      { compact: true, sort: q.context === 'role' },
    );
  }
}

function renderProfile() {
  const view = $('view');
  const items = CATS.map((c, i) => ({ id: c.id, label: c.name, value: agg.means[c.id] ?? 0, order: i }));
  const best = [...items].sort((a, b) => b.value - a.value)[0];
  heading(
    agg.n >= MIN ? `Hottest spot: ${best.label}` : "The room's pain profile",
    'Pain per reason on one scale: 0 = none, 50 = where random answers land (the line), 100 = everyone in full pain.',
  );
  if (waiting(view)) return;
  bars(view, 'profile', items, { unit: '', reference: true });
}

function renderQuestion() {
  const view = $('view');
  const q = carousel[ui.qi % carousel.length];
  const t = agg.questions[q.id];
  heading(`Question ${(ui.qi % carousel.length) + 1} of ${carousel.length}`, '');
  if (waiting(view)) return;
  let host = view.querySelector(`.q-view[data-q="${q.id}"]`);
  if (!host) {
    view.innerHTML = `<div class="q-view" data-q="${q.id}"><div><p class="q-meta"></p><h2>${esc(q.prompt)}</h2></div><div class="q-body"></div></div>`;
    host = view.querySelector('.q-view');
  }
  host.querySelector('.q-meta').textContent = `${t.answered} answered${q.context ? ' · about the room' : ''}`;
  const body = host.querySelector('.q-body');
  if (q.type === 'likert') {
    const labels = ['Not at all', 'A little', 'Somewhat', 'Mostly', 'Completely'];
    const colours = ['#7f8796', '#a7adb8', '#d7d3cb', '#ffb08a', '#ff6a45'];
    const total = t.dist.reduce((a, b) => a + b, 0) || 1;
    const agree = Math.round((100 * (t.dist[3] + t.dist[4])) / total);
    body.innerHTML = `<div class="big-stat"><b>${agree}%</b><span>say this is mostly or completely true here</span></div>
      <div class="stack-bar">${t.dist.map((v, k) => `<div style="flex-grow:${v};background:${colours[k]}">${v ? `${Math.round((100 * v) / total)}%` : ''}</div>`).join('')}</div>
      <div class="stack-legend">${labels.map((l) => `<span>${l}</span>`).join('')}</div>`;
  } else if (q.type === 'scale') {
    const peak = Math.max(...t.dist, 1);
    body.innerHTML = `<div class="big-stat"><b>${t.mean === null ? '–' : t.mean.toFixed(1)}</b><span>out of 10, room average${q.lowLabel ? ` (0 = ${esc(q.lowLabel)}, 10 = ${esc(q.highLabel)})` : ''}</span></div>
      <div class="histo">${t.dist.map((v, k) => `<div class="${(q.highIsPain === false ? k <= 3 : k >= 7) ? 'hot' : ''}" style="height:${(100 * v) / peak}%"></div>`).join('')}</div>
      <div class="histo-labels">${t.dist.map((_, k) => `<span>${k}</span>`).join('')}</div>`;
  } else {
    body.style.height = '100%';
    const items = t.options.map((o, i) => ({
      id: o.id,
      label: q.options[i].label,
      value: o.pct,
      tie: o.first,
      order: i,
      sub: q.type === 'rank' && t.answered ? `${Math.round((100 * o.first) / t.answered)}% first` : '',
    }));
    bars(body, q.id, items, { hot: q.context ? 0 : q.type === 'single' ? 1 : 3, compact: true });
  }
}

function roleRows() {
  if (!roleQ) return [];
  return roleQ.options
    .map((o) => {
      const group = agg.people.filter((p) => p.answers[roleQ.id] === o.id);
      return { opt: o, n: group.length, means: groupProfile(quiz, CATS, group) };
    })
    .filter((r) => r.n >= MIN);
}

function renderRoles() {
  const view = $('view');
  const gap = agg.groups?.gap;
  heading(
    'Where each seat at the table feels it',
    gap ? gapSentence(gap) : 'Pain per reason for each role: 50 = where random answers land; colour shows pain above that.',
  );
  if (waiting(view)) return;
  const rr = roleRows();
  const cell = (v, isMax) =>
    v === null
      ? '<td></td>'
      : // only pain above chance (50) gets colour; at or below chance the cell stays neutral
        `<td class="${isMax ? 'max' : ''}" style="background:color-mix(in srgb, var(--s-hot) ${Math.max(0, Math.min(100, Math.round((v - 50) * 2.4)))}%, var(--s-track));color:${v > 72 ? '#111' : 'var(--s-ink)'}">${v}</td>`;
  const row = (label, n, means, cls = '') => {
    const top = Math.max(...CATS.map((c) => means[c.id] ?? -1));
    return `<tr class="${cls}"><th class="rowh">${esc(label)}<small>${n} ${n === 1 ? 'answer' : 'answers'}</small></th>${CATS.map((c) => cell(means[c.id], means[c.id] === top && top > 0)).join('')}</tr>`;
  };
  view.innerHTML = `<table class="heat">
      <thead><tr><th class="rowh"></th>${CATS.map((c) => `<th>${esc(c.short)}</th>`).join('')}</tr></thead>
      <tbody>${row('Whole room', agg.n, agg.means, 'room')}${rr.map((r) => row(r.opt.short || r.opt.label, r.n, r.means)).join('')}</tbody>
    </table>
    <p class="note">${rr.length ? '' : 'No role has enough answers yet. '}Roles with fewer than ${MIN} answers stay hidden to keep everyone anonymous.</p>`;
}

function gapSentence(gap) {
  const c = catById[gap.cat];
  if (!c || Math.abs(gap.diff) < 8) return 'Business and technology leaders broadly agree on what hurts.';
  return gap.diff > 0
    ? `Biggest gap: technology leaders feel "${c.name}" ${gap.diff} points more than business leaders.`
    : `Biggest gap: business leaders feel "${c.name}" ${-gap.diff} points more than technology leaders.`;
}

function renderVoices() {
  const view = $('view');
  const items = agg.questions[textQ.id].items || [];
  heading(textQ.prompt, `${items.length} ${items.length === 1 ? 'answer' : 'answers'} so far`);
  if (!ui.reveal) {
    view.innerHTML = `<div class="veil"><b>${items.length} ${items.length === 1 ? 'answer' : 'answers'} waiting</b>Press V to show them on screen.</div>`;
    return;
  }
  view.innerHTML = `<div class="voices">${items
    .slice(0, 9)
    .map((it) => `<div class="voice"><p>“${esc(it.text)}”</p><span>${ui.names && it.name ? esc(it.name) : 'Anonymous'}</span></div>`)
    .join('')}</div>`;
}

// ---------- insights ----------
function pctOf(t, q, rule) {
  if (!t || !t.answered) return null;
  if (rule.opts) {
    const count = t.options.filter((o) => rule.opts.includes(o.id)).reduce((a, o) => a + o.count, 0);
    return Math.round((100 * count) / t.answered);
  }
  if (rule.agree || rule.disagree) {
    const total = t.dist.reduce((a, b) => a + b, 0);
    if (!total) return null;
    const hi = q.type === 'likert' ? [3, 4] : [7, 8, 9, 10];
    const lo = q.type === 'likert' ? [0, 1] : [0, 1, 2, 3];
    const idx = rule.agree ? hi : lo;
    return Math.round((100 * idx.reduce((a, i) => a + t.dist[i], 0)) / total);
  }
  return null;
}

function buildInsights() {
  if (agg.n < MIN) return [`${agg.n} ${agg.n === 1 ? 'answer' : 'answers'} in. Scan the code and add yours.`];
  const out = [];
  if (rankQ) {
    const t = agg.questions[rankQ.id];
    const sorted = t.options.map((o, i) => ({ ...o, label: optionLabel(rankQ.options[i]) })).sort((a, b) => b.pct - a.pct || b.first - a.first);
    if (sorted[0].pct) out.push(`${sorted[0].pct}% of this room put “${sorted[0].label}” in their top three.`);
    const last = sorted[sorted.length - 1];
    out.push(`Least named: “${last.label}”. Solved, or not noticed yet?`);
  }
  for (const rule of quiz.insights || []) {
    const q = quiz.questions.find((x) => x.id === rule.q);
    const t = agg.questions[rule.q];
    if (!q || !t || !t.answered) continue;
    if (rule.mean) {
      if (t.mean !== null) out.push(rule.text.replace('{avg}', t.mean.toFixed(1)));
      continue;
    }
    const pct = pctOf(t, q, rule);
    if (pct !== null) out.push(rule.text.replace('{pct}', pct));
  }
  // most divisive category: widest spread of individual scores
  let spread = null;
  for (const c of CATS) {
    const vals = agg.people.map((p) => p.scores[c.id]).filter((v) => v !== null);
    if (vals.length < MIN) continue;
    const m = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, v) => a + (v - m) ** 2, 0) / vals.length);
    if (!spread || sd > spread.sd) spread = { c, sd };
  }
  if (spread && spread.sd > 25) out.push(`Most divisive: “${spread.c.name}”. Some live it daily, others barely see it.`);
  const rr = roleRows();
  if (rr.length >= 2) {
    const tops = rr
      .sort((a, b) => b.n - a.n)
      .slice(0, 2)
      .map((r) => ({ r, cat: CATS.reduce((best, c) => ((r.means[c.id] ?? -1) > (r.means[best.id] ?? -1) ? c : best), CATS[0]) }));
    if (tops[0].cat.id !== tops[1].cat.id) {
      out.push(`${tops[0].r.opt.short} blame “${tops[0].cat.name}”. ${tops[1].r.opt.short} blame “${tops[1].cat.name}”. Lunch should be interesting.`);
    }
  }
  if (agg.groups?.gap) {
    const s = gapSentence(agg.groups.gap);
    if (s.startsWith('Biggest')) out.push(s);
  }
  if (modeQ) {
    const m = modeSplit();
    if (m.answered) out.push(`${m.multiPct}% of this room plays AI multiplayer. ${m.singlePct}% still play solo, ${m.nonePct}% have not started.`);
    if (m.single.top && m.multi.top && m.single.top[0].c.id !== m.multi.top[0].c.id) {
      out.push(`Single players struggle more with “${m.single.top[0].c.name}”. Multiplayers with “${m.multi.top[0].c.name}”.`);
    }
  }
  return out;
}

// Single player (thought partner, assistant) against multiplayer (teammates, system); "not started" is neither.
function modeSplit() {
  const modeOf = (p) => modeQ.options.find((o) => o.id === p.answers[modeQ.id]);
  const answered = agg.people.filter(modeOf);
  const group = (fn) => {
    const people = answered.filter((p) => fn(modeOf(p)));
    if (people.length < MIN) return { n: people.length, top: null };
    // What this group feels more than the room does. Comparing against the room cancels out categories that
    // score high for everyone simply because the quiz asks about them more directly.
    const means = groupProfile(quiz, CATS, people);
    const top = CATS.map((c) => {
      const m = means[c.id];
      return { c, m: m === null || agg.means[c.id] === null ? -Infinity : m - agg.means[c.id] };
    })
      .sort((a, b) => b.m - a.m)
      .filter((x) => x.m > 0)
      .slice(0, 3);
    return { n: people.length, top: top.length ? top : null };
  };
  const single = group((o) => o.mode === 'single');
  const multi = group((o) => o.mode === 'multi');
  const pct = (n) => (answered.length ? Math.round((100 * n) / answered.length) : 0);
  return {
    answered: answered.length,
    singlePct: pct(single.n),
    multiPct: pct(multi.n),
    nonePct: pct(answered.length - single.n - multi.n),
    single,
    multi,
  };
}

function renderModes() {
  const view = $('view');
  const m = modeSplit();
  heading(
    agg.n >= MIN && m.answered
      ? m.multiPct < 50
        ? `Only ${m.multiPct}% of this room plays AI multiplayer`
        : `${m.multiPct}% of this room already plays AI multiplayer`
      : 'Single player or multiplayer?',
    'Single player: people use AI on their own. Multiplayer: teams share agents and AI runs workflows. Levels after John Hurley and John Cutler.',
  );
  if (waiting(view)) return;
  let host = view.querySelector('.modes');
  if (!host) {
    view.innerHTML = `<div class="modes"><div class="mode-bars"></div><div class="mode-split"></div></div>`;
    host = view.querySelector('.modes');
  }
  // The comparison goes in first, so the bars measure the height that is left for them.
  const col = (title, g) => `<div class="mode-col"><p class="meta">${title} · ${g.n} ${g.n === 1 ? 'answer' : 'answers'}</p>${
    g.top
      ? `<ol>${g.top.map((x) => `<li><span>${esc(x.c.name)}</span><b>+${x.m}</b></li>`).join('')}</ol>`
      : `<p class="mode-empty">${g.n < MIN ? `Shown from ${MIN} answers` : 'Nothing stands out yet'}</p>`
  }</div>`;
  host.querySelector('.mode-split').innerHTML =
    col('Single players feel more than the room', m.single) + col('Multiplayers feel more than the room', m.multi);
  const t = agg.questions[modeQ.id];
  bars(
    host.querySelector('.mode-bars'),
    'modes',
    t.options.map((o, i) => {
      const opt = modeQ.options[i];
      return { id: o.id, label: `${opt.level ? `${opt.level} · ` : ''}${opt.levelName}`, value: o.pct, order: i, hot: opt.mode === 'multi' };
    }),
    { sort: false, compact: true },
  );
}

function rotateInsight() {
  const el = $('insight');
  if (!insights.length) return;
  el.classList.add('out');
  setTimeout(() => {
    insightIdx = (insightIdx + 1) % insights.length;
    el.textContent = insights[insightIdx];
    el.classList.remove('out');
  }, 450);
}
setInterval(rotateInsight, 9000);

// ---------- presenter controls ----------
setInterval(() => {
  ui.idle++;
  if (ui.paused) return;
  if (ui.view === 'questions' && ui.idle >= 12) {
    ui.qi = (ui.qi + 1) % carousel.length;
    ui.idle = 0;
    render();
  } else if (ui.auto && ui.idle >= 20) {
    step(1);
  }
}, 1000);

function step(dir) {
  ui.idle = 0;
  if (ui.view === 'questions') {
    const next = ui.qi + dir;
    if (next >= 0 && next < carousel.length) {
      ui.qi = next;
      return render();
    }
  }
  const i = VIEWS.findIndex((v) => v.id === ui.view);
  const target = VIEWS[(i + dir + VIEWS.length) % VIEWS.length];
  if (target.id === 'questions') ui.qi = dir > 0 ? 0 : carousel.length - 1;
  setView(target.id);
}

let helpEl = null;
function toggleHelp() {
  if (helpEl) {
    helpEl.remove();
    helpEl = null;
    return;
  }
  helpEl = document.createElement('div');
  helpEl.className = 'help';
  helpEl.innerHTML = [
    ['→ / Space', 'next (clicker works)'],
    ['←', 'previous'],
    [`1–${VIEWS.length}`, VIEWS.map((v) => v.label).join(', ')],
    ['P', 'pause updates while you talk'],
    ['Q', 'hide or show the QR panel'],
    ['V', 'reveal free-text answers'],
    ['N', 'names on or off'],
    ['A', 'auto-rotate views'],
    ['L', 'light or dark screen'],
    ['F', 'full screen'],
    ['E', 'download answers (CSV)'],
    ...(SIM ? [['S', `simulate ${SIM_COUNT} executives (again to stop)`]] : []),
  ]
    .map(([k, v]) => `<div><kbd>${k}</kbd>${esc(v)}</div>`)
    .join('');
  document.body.appendChild(helpEl);
}

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (['arrowright', 'pagedown', ' '].includes(k)) {
    e.preventDefault();
    step(1);
  } else if (['arrowleft', 'pageup'].includes(k)) {
    e.preventDefault();
    step(-1);
  } else if (/^[1-9]$/.test(k) && VIEWS[Number(k) - 1]) setView(VIEWS[Number(k) - 1].id);
  else if (k === 'p') {
    ui.paused = !ui.paused;
    render();
  } else if (k === 'q') screen.classList.toggle('noqr');
  else if (k === 'v') {
    ui.reveal = !ui.reveal;
    render();
  } else if (k === 'n') {
    ui.names = !ui.names;
    render();
  } else if (k === 'a') ui.auto = !ui.auto;
  else if (k === 'l') screen.classList.toggle('light');
  else if (k === 'f') (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  else if (k === 'e') exportCsv();
  else if (k === 's' && SIM) runSimulation();
  else if (k === 'h' || k === '?') toggleHelp();
  else return;
  ui.idle = 0;
});

window.addEventListener('resize', () => {
  $('view').innerHTML = '';
  render();
});


function exportCsv() {
  const head = ['time', 'name', ...(roleQ ? ['role'] : []), ...CATS.map((c) => c.id), 'answers'];
  const cellOf = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = agg.people.map((p) =>
    [
      new Date(p.ts).toISOString(),
      p.name,
      ...(roleQ ? [roleQ.options.find((o) => o.id === p.answers[roleQ.id])?.label || ''] : []),
      ...CATS.map((c) => p.scores[c.id]),
      JSON.stringify(p.answers),
    ]
      .map(cellOf)
      .join(','),
  );
  const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `why-ai-is-hard-${room}-${quiz.id}.csv`;
  a.click();
}

render();

// Start listening last: demo mode delivers data synchronously.
if (room !== 'OPEN') createMeta(room, quiz.id);
subscribe(
  room,
  (data) => {
    rows = data;
    recompute();
  },
  setStatus,
);
