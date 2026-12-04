import { QUIZZES, categoriesFor } from './quizzes.js';
import { DEMO, cleanRoom, deviceId, submit, getMeta, flushPending, fetchOnce } from './store.js';
import { scoreAnswers, normalise, aggregate, isAnswered } from './score.js';

const app = document.getElementById('app');
const live = document.getElementById('live');
const params = new URLSearchParams(location.search);
const room = cleanRoom(params.get('r')) || 'OPEN';
const cats = () => categoriesFor(quiz); // the reasons the current quiz scores against
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LIKERT = ['Not at all', 'A little', 'Somewhat', 'Mostly', 'Completely'];
const demoParam = DEMO && params.has('demo') ? '&demo' : '';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let quiz = null;
let state = null; // { step, answers, name, sent }
let refreshTimer = null;
let lastInput = 'pointer'; // question changes made from the keyboard do not animate

const progressKey = () => `wah:progress:${room}:${quiz.id}`;
const doneKey = () => `wah:done:${room}:${quiz.id}`;
const save = () => sessionStorage.setItem(progressKey(), JSON.stringify(state));
const announce = (text) => {
  live.textContent = text;
};

if (DEMO) document.body.insertAdjacentHTML('beforeend', '<div class="demo-flag">Demo mode</div>');
flushPending();
window.addEventListener('online', flushPending);
boot();

async function boot() {
  let id = QUIZZES[params.get('q')] ? params.get('q') : null;
  if (!id && room !== 'OPEN') {
    const meta = await getMeta(room);
    if (meta && QUIZZES[meta.q]) id = meta.q;
  }
  if (!id) return renderPicker();
  quiz = QUIZZES[id];
  document.title = `${quiz.title} · Why is AI hard here?`;
  const done = localStorage.getItem(doneKey());
  if (done) {
    state = JSON.parse(done);
    return renderResult(true);
  }
  state = JSON.parse(sessionStorage.getItem(progressKey()) || 'null') || { step: -1, answers: {}, name: localStorage.getItem('wah:name') || '' };
  render(0);
}

function renderPicker() {
  app.innerHTML = `
    <section class="intro">
      <p class="meta">${room === 'OPEN' ? 'Open quiz' : `Room ${esc(room)}`}</p>
      <h1>Why is AI hard at your company?</h1>
      <p class="lede">Pick how much time you have.</p>
      <div class="stack">
        ${Object.values(QUIZZES)
          .map((q) => `<a class="btn ${q.id === 'short' ? 'primary' : ''} block" href="?r=${room}&q=${q.id}${demoParam}">${esc(q.title)} · ${q.minutes} min</a>`)
          .join('')}
      </div>
    </section>`;
}

// dir: 1 forward, -1 back, 0 no movement
function render(dir) {
  window.scrollTo(0, 0);
  if (state.step < 0) return renderIntro();
  if (state.step >= quiz.questions.length) return finish();
  renderQuestion(quiz.questions[state.step], dir);
}

function renderIntro() {
  app.innerHTML = `
    <section class="intro">
      <p class="meta">${room === 'OPEN' ? 'Open quiz' : `Room ${esc(room)}`} · ${quiz.minutes} min · ${quiz.questions.length} questions</p>
      <h1>${esc(quiz.title)}</h1>
      <p class="lede">${esc(quiz.subtitle)}</p>
      <form id="start">
        <label class="field"><span>Your name or handle <em>(optional)</em></span>
          <input id="name" name="name" maxlength="40" autocomplete="nickname" autocorrect="off" enterkeyhint="go" placeholder="e.g. Anna, CFO" value="${esc(state.name)}">
        </label>
        <div class="stack"><button class="btn primary block" type="submit">Start</button></div>
        <p class="fine">Leave the name empty to stay anonymous. If you give one, it can appear on the big screen when you finish. Answers are combined with everyone in the room.</p>
      </form>
    </section>`;
  app.querySelector('#start').addEventListener('submit', (e) => {
    e.preventDefault();
    state.name = app.querySelector('#name').value.trim().slice(0, 40);
    localStorage.setItem('wah:name', state.name);
    go(0);
  });
}

function go(step) {
  const dir = Math.sign(step - state.step);
  state.step = step;
  save();
  render(dir);
}
const next = () => go(state.step + 1);

// The top bar stays mounted across questions so the progress bar can move.
function shell() {
  let host = app.querySelector('.stage-host');
  if (host) return host;
  app.innerHTML = `<div class="topbar">
      <button class="back" type="button">‹ Back</button>
      <div class="progress" role="progressbar" aria-label="Progress" aria-valuemin="0"><i></i></div>
      <span class="step"></span>
    </div>
    <div class="stage-host"></div>`;
  app.querySelector('.back').addEventListener('click', () => go(state.step - 1));
  return app.querySelector('.stage-host');
}

function renderQuestion(q, dir) {
  const host = shell();
  const i = state.step;
  const n = quiz.questions.length;
  const bar = app.querySelector('.progress');
  bar.setAttribute('aria-valuemax', n);
  bar.setAttribute('aria-valuenow', i);
  bar.querySelector('i').style.transform = `scaleX(${i / n})`;
  app.querySelector('.step').textContent = `${i + 1}/${n}`;

  const ans = state.answers[q.id];
  let body = '';
  let footer = '';
  if (q.type === 'single') {
    body = `<div class="options">${q.options.map((o) => optBtn(o, ans === o.id)).join('')}</div>`;
  } else if (q.type === 'multi' || q.type === 'rank') {
    body = `<div class="options">${q.options.map((o) => optBtn(o, false, false, q.type === 'rank' ? ' ' : '')).join('')}</div>`;
    footer = `<p class="pickhint"></p><button class="btn primary block" data-next>Next</button>`;
  } else if (q.type === 'likert') {
    body = `<div class="options likert">${LIKERT.map((label, k) => optBtn({ id: String(k + 1), label }, Number(ans) === k + 1, false, k + 1)).join('')}</div>`;
  } else if (q.type === 'scale') {
    body = `<div class="scale">${Array.from({ length: 11 }, (_, v) => `<button class="opt" type="button" data-id="${v}" aria-pressed="${isAnswered(q, ans) && Number(ans) === v}">${v}</button>`).join('')}</div>
      <div class="scale-labels"><span>0 · ${esc(q.lowLabel || 'not at all')}</span><span>10 · ${esc(q.highLabel || 'completely')}</span></div>`;
  } else if (q.type === 'text') {
    body = `<textarea id="txt" maxlength="280" enterkeyhint="done" placeholder="${esc(q.placeholder || 'One sentence is plenty')}">${esc(ans || '')}</textarea><div class="counter"><span id="cnt">${(ans || '').length}</span>/280</div>`;
    footer = `<button class="btn primary block" data-next>${i === n - 1 ? 'Finish' : 'Next'}</button><button class="link" data-skip type="button">Skip</button>`;
  }

  const tag = q.context ? 'About you' : q.type === 'likert' ? 'How true is this here?' : '';
  host.innerHTML = `<section class="question">
      ${tag ? `<span class="tag">${tag}</span>` : ''}
      <h2 tabindex="-1">${esc(q.prompt)}</h2>
      <p class="help">${esc(q.help || '')}</p>
      ${body}
      ${footer ? `<div class="actions">${footer}</div>` : '<div class="question-end"></div>'}
    </section>`;

  const section = host.querySelector('.question');
  if (dir && lastInput === 'pointer' && !reducedMotion.matches) {
    section.animate(
      [
        { opacity: 0, transform: `translateX(${dir * 8}px)`, filter: 'blur(2px)' },
        { opacity: 1, transform: 'none', filter: 'blur(0)' },
      ],
      { duration: 250, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
  }
  if (lastInput === 'keyboard') section.querySelector('h2').focus({ preventScroll: true });

  host.querySelectorAll('.opt').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (q.type === 'single') return pick(q, id);
      if (q.type === 'likert' || q.type === 'scale') return pick(q, Number(id));
      const list = [...(state.answers[q.id] || [])];
      const pos = list.indexOf(id);
      if (pos >= 0) list.splice(pos, 1);
      else if (list.length < q.max) list.push(id);
      state.answers[q.id] = list;
      save();
      updatePicks(q, host);
    }),
  );
  if (q.type === 'multi' || q.type === 'rank') updatePicks(q, host, true);

  host.querySelector('[data-next]')?.addEventListener('click', () => {
    if (q.type === 'text') state.answers[q.id] = host.querySelector('#txt').value.trim().slice(0, 280);
    next();
  });
  host.querySelector('[data-skip]')?.addEventListener('click', () => {
    delete state.answers[q.id];
    next();
  });
  const txt = host.querySelector('#txt');
  txt?.addEventListener('input', () => {
    host.querySelector('#cnt').textContent = txt.value.length;
    state.answers[q.id] = txt.value.slice(0, 280);
    save();
  });
}

// Multi and rank: change the buttons in place, so focus stays and the press feels immediate.
function updatePicks(q, host, quiet = false) {
  const picked = state.answers[q.id] || [];
  const full = picked.length >= q.max;
  for (const btn of host.querySelectorAll('.opt')) {
    const pos = picked.indexOf(btn.dataset.id);
    btn.setAttribute('aria-pressed', String(pos >= 0));
    btn.classList.toggle('dim', full && pos < 0);
    const badge = btn.querySelector('.badge');
    if (badge) badge.textContent = pos >= 0 ? pos + 1 : '';
  }
  const hint =
    q.type === 'rank'
      ? picked.length
        ? `${picked.length} of ${q.max} ranked. Tap again to remove.`
        : 'Tap in order, worst first.'
      : `${picked.length} of ${q.max} picked`;
  host.querySelector('.pickhint').textContent = hint;
  host.querySelector('[data-next]').disabled = !picked.length;
  if (!quiet) announce(hint);
}

function optBtn(o, pressed, dim = false, badge = '') {
  return `<button class="opt${dim ? ' dim' : ''}" type="button" data-id="${esc(o.id)}" aria-pressed="${pressed}">${badge !== '' ? `<span class="badge" aria-hidden="true">${String(badge).trim()}</span>` : ''}<span>${esc(o.label)}</span></button>`;
}

// One tap answers and moves on; the short pause lets the choice register.
function pick(q, value) {
  state.answers[q.id] = value;
  save();
  app.querySelectorAll('.opt').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === String(value))));
  setTimeout(next, 220);
}

async function finish() {
  app.innerHTML = `<section class="intro"><p class="meta">One moment</p><h1>Adding you to the room…</h1></section>`;
  const answers = Object.fromEntries(Object.entries(state.answers).filter(([id, a]) => isAnswered(quiz.questions.find((q) => q.id === id) || {}, a)));
  const response = { q: quiz.id, d: deviceId(), a: JSON.stringify(answers) };
  if (state.name) response.n = state.name;
  let result;
  try {
    result = await submit(room, response);
  } catch {
    result = { saved: false, refused: true };
  }
  state.sent = result;
  localStorage.setItem(doneKey(), JSON.stringify(state));
  sessionStorage.removeItem(progressKey());
  renderResult(false);
}

async function renderResult(returning) {
  window.scrollTo(0, 0);
  const mine = scoreAnswers(quiz, cats(), state.answers);
  const ranked = cats().filter((c) => mine[c.id] !== null).sort((a, b) => mine[b.id] - mine[a.id]);
  const top = (quiz.blockerFromRank && firstPick()) || ranked[0];
  const sent = state.sent || { saved: true };
  const others = Object.values(QUIZZES).filter((q) => q.id !== quiz.id);
  const animate = !returning && !reducedMotion.matches;

  app.innerHTML = `
    <section class="result${animate ? ' enter' : ''}">
      <p class="meta">${returning ? 'Your answers' : 'Done, thank you'}${state.name ? ` · ${esc(state.name)}` : ''}</p>
      <h1>Your AI friction profile</h1>
      ${sent.queued ? '<p class="notice">The connection dropped, so your answers are saved on this phone and will be sent automatically when you are back online.</p>' : ''}
      ${sent.refused ? '<p class="notice">The room did not accept the answers (it may be closed). Your profile below is still yours.</p>' : ''}
      ${
        top
          ? `<div class="top-card">
        <p class="meta">Your biggest blocker</p>
        <h2>${esc(top.name)}</h2>
        <p>${esc(top.definition)}</p>
        <p class="move"><b>A first move:</b> ${esc(top.move)}</p>
      </div>`
          : ''
      }
      ${modeCard()}
      ${statedVsRevealed()}
      <div class="legend"><span><i></i>You</span><span><i class="room"></i>The room</span><span id="roomn"></span></div>
      <div class="cmp" id="cmp">
        ${ranked
          .map(
            (c, k) => `<div class="cmp-row" data-cat="${c.id}" style="--i:${Math.min(k, 5)}">
          <div class="label">${esc(c.name)}<span><b>${mine[c.id]}</b><span class="rv"></span></span></div>
          <div class="track"><div class="you" style="--v:${mine[c.id]}%"></div><div class="roomline"><i></i></div></div>
        </div>`,
          )
          .join('')}
      </div>
      <p class="fine">Scores run from 0 (no pain) to 100 (all pain); 50 is where random answers would land, so every reason starts from the same line.</p>
      <div class="more">
        ${others.map((q) => `<a class="btn block" href="?r=${room}&q=${q.id}${demoParam}">Also try: ${esc(q.title)} · ${q.minutes} min</a>`).join('')}
        <button class="link" id="retake" type="button">Change my answers</button>
      </div>
    </section>`;

  app.querySelector('#retake').addEventListener('click', () => {
    localStorage.removeItem(doneKey());
    state = { step: 0, answers: state.answers, name: state.name };
    save();
    render(0);
  });

  const loadRoom = async () => {
    try {
      const rows = await fetchOnce(room);
      const agg = aggregate(quiz, cats(), normalise(rows, quiz));
      app.querySelector('#roomn').textContent = `${agg.n} ${agg.n === 1 ? 'answer' : 'answers'} so far`;
      for (const row of app.querySelectorAll('.cmp-row')) {
        const v = agg.means[row.dataset.cat];
        if (v === null || v === undefined) continue;
        const line = row.querySelector('.roomline');
        line.style.transform = `translateX(${v}%)`;
        line.style.opacity = 1;
        row.querySelector('.rv').textContent = `· room ${v}`;
      }
    } catch {
      app.querySelector('#roomn').textContent = 'Room results unavailable right now';
    }
  };
  loadRoom();
  clearInterval(refreshTimer);
  let ticks = 0;
  refreshTimer = setInterval(() => (++ticks > 40 ? clearInterval(refreshTimer) : loadRoom()), 15000);
}

// Single player or multiplayer, with the next move for that level (after John Cutler's AI action plan).
function modeCard() {
  const q = quiz.questions.find((x) => x.context === 'mode');
  const o = q && q.options.find((x) => x.id === state.answers[q.id]);
  if (!o) return '';
  const mode = { none: 'Not started', single: 'Single player', multi: 'Multiplayer' }[o.mode];
  const top = Math.max(...q.options.map((x) => x.level || 0));
  return `<div class="mode-card">
      <p class="meta">Your company · ${mode}${o.level ? ` · level ${o.level} of ${top}, ${esc(o.levelName.toLowerCase())}` : ''}</p>
      <p><b>Next move:</b> ${esc(o.next)}</p>
    </div>`;
}

// "You say X. Your answers say Y.": your first-ranked blocker against what the other questions point at.
function statedVsRevealed() {
  const rankQ = quiz.questions.find((q) => q.type === 'rank');
  const first = rankQ && (state.answers[rankQ.id] || [])[0];
  const opt = first && rankQ.options.find((o) => o.id === first);
  const statedId = opt && Object.keys(opt.scores)[0];
  if (!statedId || quiz.questions.length < 8) return '';
  const rest = { ...quiz, questions: quiz.questions.filter((q) => q !== rankQ) };
  const scores = scoreAnswers(rest, cats(), state.answers);
  const revealed = cats().filter((c) => scores[c.id] !== null).sort((a, b) => scores[b.id] - scores[a.id])[0];
  if (!revealed || revealed.id === statedId || scores[revealed.id] <= (scores[statedId] ?? 0)) return '';
  return `<p class="notice">You say <b>${esc(cats().find((c) => c.id === statedId).name)}</b>. Your other answers point at <b>${esc(revealed.name)}</b>.</p>`;
}

// The reason behind your first tap in the ranked question.
function firstPick() {
  const rankQ = quiz.questions.find((q) => q.type === 'rank');
  const opt = rankQ && rankQ.options.find((o) => o.id === (state.answers[rankQ.id] || [])[0]);
  const id = opt && Object.keys(opt.scores)[0];
  return id ? cats().find((c) => c.id === id) : null;
}

// Keyboard: number keys pick options on a laptop; Enter moves on.
document.addEventListener('pointerdown', () => (lastInput = 'pointer'), true);
document.addEventListener('keydown', (e) => {
  lastInput = 'keyboard';
  if (!quiz || !state || state.step < 0 || state.step >= quiz.questions.length) return;
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  const k = Number(e.key);
  const buttons = app.querySelectorAll('.opt');
  if (Number.isInteger(k) && k >= 1 && k <= buttons.length) buttons[k - 1].click();
  if (e.key === 'Enter' && !e.target.closest('button')) app.querySelector('[data-next]')?.click();
});
