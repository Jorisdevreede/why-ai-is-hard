import { CATEGORIES, QUIZZES } from './quizzes.js';
import { DEMO, cleanRoom, deviceId, submit, getMeta, flushPending, fetchOnce } from './store.js';
import { scoreAnswers, normalise, aggregate, isAnswered } from './score.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const room = cleanRoom(params.get('r')) || 'OPEN';
const catById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LIKERT = ['Not true here', 'A little', 'Somewhat', 'Very true', 'Painfully true'];

let quiz = null;
let state = null; // { step, answers, name }
let refreshTimer = null;

const progressKey = () => `wah:progress:${room}:${quiz.id}`;
const doneKey = () => `wah:done:${room}:${quiz.id}`;
const save = () => sessionStorage.setItem(progressKey(), JSON.stringify(state));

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
  render();
}

function renderPicker() {
  app.innerHTML = `
    <section class="intro">
      <p class="eyebrow">${room === 'OPEN' ? 'Open quiz' : `Room ${esc(room)}`}</p>
      <h1>Why is AI hard at your company?</h1>
      <p class="lede">Pick how much time you have.</p>
      <div class="stack">
        ${Object.values(QUIZZES)
          .map((q) => `<a class="btn ${q.id === 'short' ? 'primary' : ''} block" href="?r=${room}&q=${q.id}${DEMO && params.has('demo') ? '&demo' : ''}">${esc(q.title)} · ${q.minutes} min</a>`)
          .join('')}
      </div>
    </section>`;
}

function render() {
  window.scrollTo(0, 0);
  if (state.step < 0) return renderIntro();
  if (state.step >= quiz.questions.length) return finish();
  renderQuestion(quiz.questions[state.step]);
}

function renderIntro() {
  app.innerHTML = `
    <section class="intro">
      <p class="eyebrow">${room === 'OPEN' ? 'Open quiz' : `Room ${esc(room)}`} · ${quiz.minutes} min · ${quiz.questions.length} questions</p>
      <h1>${esc(quiz.title)}</h1>
      <p class="lede">${esc(quiz.subtitle)}</p>
      <form id="start">
        <label class="field"><span>Your name or handle <em>(optional)</em></span>
          <input id="name" name="name" maxlength="40" autocomplete="nickname" placeholder="e.g. Anna, CFO" value="${esc(state.name)}">
        </label>
        <div class="stack">
          <button class="btn primary block" type="submit">Start</button>
        </div>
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
  state.step = step;
  save();
  render();
}
const next = () => go(state.step + 1);

function topbar(i) {
  const n = quiz.questions.length;
  return `<div class="topbar">
    <button class="back" type="button" aria-label="Back">‹ Back</button>
    <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i}"><i style="width:${(100 * i) / n}%"></i></div>
    <span class="step">${i + 1}/${n}</span>
  </div>`;
}

function renderQuestion(q) {
  const i = state.step;
  const ans = state.answers[q.id];
  let body = '';
  let footer = '';
  if (q.type === 'single') {
    body = `<div class="options">${q.options.map((o) => optBtn(o, ans === o.id)).join('')}</div>`;
  } else if (q.type === 'multi') {
    const picked = ans || [];
    body = `<div class="options">${q.options.map((o) => optBtn(o, picked.includes(o.id), picked.length >= q.max && !picked.includes(o.id))).join('')}</div>`;
    footer = `<p class="pickhint">${picked.length} of ${q.max} picked</p><button class="btn primary block" data-next ${picked.length ? '' : 'disabled'}>Next</button>`;
  } else if (q.type === 'rank') {
    const picked = ans || [];
    body = `<div class="options">${q.options
      .map((o) => {
        const pos = picked.indexOf(o.id);
        return optBtn(o, pos >= 0, picked.length >= q.max && pos < 0, pos >= 0 ? pos + 1 : '');
      })
      .join('')}</div>`;
    footer = `<p class="pickhint">${picked.length ? `Tap again to remove. ${picked.length} of ${q.max} ranked` : `Tap in order: worst first`}</p><button class="btn primary block" data-next ${picked.length ? '' : 'disabled'}>Next</button>`;
  } else if (q.type === 'likert') {
    body = `<div class="options likert">${LIKERT.map((label, k) => optBtn({ id: String(k + 1), label }, Number(ans) === k + 1, false, k + 1)).join('')}</div>`;
  } else if (q.type === 'scale') {
    body = `<div class="scale">${Array.from({ length: 11 }, (_, v) => `<button class="opt" type="button" data-id="${v}" aria-pressed="${Number(ans) === v && isAnswered(q, ans)}">${v}</button>`).join('')}</div>
      <div class="scale-labels"><span>0 · ${esc(q.lowLabel || 'Not at all')}</span><span>10 · ${esc(q.highLabel || 'Completely')}</span></div>`;
  } else if (q.type === 'text') {
    body = `<textarea id="txt" maxlength="280" placeholder="${esc(q.placeholder || 'One sentence is plenty')}">${esc(ans || '')}</textarea><div class="counter"><span id="cnt">${(ans || '').length}</span>/280</div>`;
    footer = `<button class="btn primary block" data-next>${i === quiz.questions.length - 1 ? 'Finish' : 'Next'}</button><button class="link" data-skip type="button">Skip</button>`;
  }

  const tag = q.context ? 'About you' : q.type === 'likert' ? 'How true is this?' : '';
  app.innerHTML = `${topbar(i)}
    <section class="question">
      ${tag ? `<span class="tag">${tag}</span>` : ''}
      <h2>${esc(q.prompt)}</h2>
      ${q.help ? `<p class="help">${esc(q.help)}</p>` : '<p class="help"></p>'}
      ${body}
      ${footer ? `<div class="actions">${footer}</div>` : ''}
    </section>`;

  const back = app.querySelector('.back');
  back.addEventListener('click', () => go(state.step - 1));

  app.querySelectorAll('.opt').forEach((btn) =>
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
      renderQuestion(q);
    }),
  );
  app.querySelector('[data-next]')?.addEventListener('click', () => {
    if (q.type === 'text') {
      state.answers[q.id] = app.querySelector('#txt').value.trim().slice(0, 280);
    }
    next();
  });
  app.querySelector('[data-skip]')?.addEventListener('click', () => {
    delete state.answers[q.id];
    next();
  });
  const txt = app.querySelector('#txt');
  txt?.addEventListener('input', () => {
    app.querySelector('#cnt').textContent = txt.value.length;
    state.answers[q.id] = txt.value.slice(0, 280);
    save();
  });
}

function optBtn(o, pressed, dim = false, badge = '') {
  return `<button class="opt${dim ? ' dim' : ''}" type="button" data-id="${esc(o.id)}" aria-pressed="${pressed}">${badge !== '' ? `<span class="badge">${badge}</span>` : ''}<span>${esc(o.label)}</span></button>`;
}

function pick(q, value) {
  state.answers[q.id] = value;
  save();
  app.querySelectorAll('.opt').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === String(value))));
  setTimeout(next, 220);
}

async function finish() {
  app.innerHTML = `<section class="intro"><p class="eyebrow">One moment</p><h1>Adding you to the room…</h1></section>`;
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
  const mine = scoreAnswers(quiz, CATEGORIES, state.answers);
  const ranked = CATEGORIES.filter((c) => mine[c.id] !== null).sort((a, b) => mine[b.id] - mine[a.id]);
  const top = ranked[0];
  const sent = state.sent || { saved: true };
  const others = Object.values(QUIZZES).filter((q) => q.id !== quiz.id);
  const demoParam = DEMO && params.has('demo') ? '&demo' : '';

  app.innerHTML = `
    <section class="result">
      <p class="eyebrow">${returning ? 'Your answers' : 'Done, thank you'}${state.name ? ` · ${esc(state.name)}` : ''}</p>
      <h1>Your AI friction profile</h1>
      ${sent.queued ? '<p class="notice">The connection dropped, so your answers are saved on this phone and will be sent automatically when you are back online.</p>' : ''}
      ${sent.refused ? '<p class="notice">The room did not accept the answers (it may be closed). Your profile below is still yours.</p>' : ''}
      ${
        top
          ? `<div class="top-card">
        <p class="eyebrow">Your biggest blocker</p>
        <h2>${esc(top.name)}</h2>
        <p>${esc(top.definition)}</p>
        <p class="move"><b>A first move:</b> ${esc(top.move)}</p>
      </div>`
          : ''
      }
      ${statedVsRevealed()}
      <div class="legend"><span><i></i>You</span><span><i class="room"></i>The room</span><span id="roomn"></span></div>
      <div class="cmp" id="cmp">
        ${ranked
          .map(
            (c) => `<div class="cmp-row" data-cat="${c.id}">
          <div class="label">${esc(c.name)}<span><b>${mine[c.id]}</b><span class="rv"></span></span></div>
          <div class="track"><div class="you" style="width:${mine[c.id]}%"></div><div class="roommark" style="left:0;opacity:0"></div></div>
        </div>`,
          )
          .join('')}
      </div>
      <div class="more">
        ${others.map((q) => `<a class="btn block" href="?r=${room}&q=${q.id}${demoParam}">Also try: ${esc(q.title)} · ${q.minutes} min</a>`).join('')}
        <button class="link" id="retake" type="button">Change my answers</button>
      </div>
    </section>`;

  app.querySelector('#retake').addEventListener('click', () => {
    localStorage.removeItem(doneKey());
    state = { step: 0, answers: state.answers, name: state.name };
    save();
    render();
  });

  const loadRoom = async () => {
    try {
      const rows = await fetchOnce(room);
      const agg = aggregate(quiz, CATEGORIES, normalise(rows, quiz));
      app.querySelector('#roomn').textContent = `${agg.n} ${agg.n === 1 ? 'answer' : 'answers'} so far`;
      for (const row of app.querySelectorAll('.cmp-row')) {
        const v = agg.means[row.dataset.cat];
        if (v === null || v === undefined) continue;
        const mark = row.querySelector('.roommark');
        mark.style.left = `${v}%`;
        mark.style.opacity = 1;
        row.querySelector('.rv').textContent = ` · room ${v}`;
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

// "You say X. Your answers say Y.": your first-ranked blocker against what the other questions point at.
function statedVsRevealed() {
  const rankQ = quiz.questions.find((q) => q.type === 'rank');
  const first = rankQ && (state.answers[rankQ.id] || [])[0];
  const opt = first && rankQ.options.find((o) => o.id === first);
  const statedId = opt && Object.keys(opt.scores)[0];
  if (!statedId || quiz.questions.length < 8) return '';
  const rest = { ...quiz, questions: quiz.questions.filter((q) => q !== rankQ) };
  const scores = scoreAnswers(rest, CATEGORIES, state.answers);
  const revealed = CATEGORIES.filter((c) => scores[c.id] !== null).sort((a, b) => scores[b.id] - scores[a.id])[0];
  if (!revealed || revealed.id === statedId || scores[revealed.id] <= (scores[statedId] ?? 0)) return '';
  return `<p class="notice">You say <b>${esc(catById[statedId].name)}</b>. Your other answers point at <b>${esc(revealed.name)}</b>.</p>`;
}

// Keyboard: number keys pick options on a laptop.
document.addEventListener('keydown', (e) => {
  if (!quiz || !state || state.step < 0 || state.step >= quiz.questions.length) return;
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  const k = Number(e.key);
  const buttons = app.querySelectorAll('.opt');
  if (Number.isInteger(k) && k >= 1 && k <= buttons.length) buttons[k - 1].click();
  if (e.key === 'Enter') app.querySelector('[data-next]')?.click();
});
