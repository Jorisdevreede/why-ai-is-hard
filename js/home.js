import { CATEGORIES, QUIZZES, DEFAULT_QUIZ } from './quizzes.js';
import { DEMO, cleanRoom, newRoomCode, getMeta } from './store.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const demo = DEMO && new URLSearchParams(location.search).has('demo') ? '&demo' : '';
const HOST_NOTE = {
  roi: 'The keynote default. The big screen opens on one view with every answer.',
  short: 'One headline chart of the room’s top blockers. A strong opener.',
  medium: 'The conference format. Adds roles and levels, so the screen shows where CEOs and CIOs disagree and who plays multiplayer.',
  large: 'A full diagnosis with a slide per question, for workshops.',
};

// Headline words rise one after another, once. The text is already there without JS.
const headline = document.getElementById('headline');
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const words = headline.textContent.trim().split(/\s+/);
  headline.setAttribute('aria-label', headline.textContent.trim());
  headline.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true" style="--i:${i}">${esc(w)}</span>`).join(' ');
}

document.getElementById('quiz-rows').innerHTML = Object.values(QUIZZES)
  .map(
    (q) => `<li class="quiz-row">
      <p class="meta">${q.minutes} min · ${q.questions.length} questions</p>
      <div><h3>${esc(q.title)}</h3><p>${esc(q.subtitle)} <span class="muted">${esc(HOST_NOTE[q.id])}</span></p></div>
      <div class="actions-row">
        <a class="btn primary" href="play.html?q=${q.id}${demo}">Take it</a>
        <button class="btn" type="button" data-host="${q.id}">Host it</button>
        <a class="link" href="screen.html?r=OPEN&amp;q=${q.id}${demo}">Everyone’s results</a>
      </div>
    </li>`,
  )
  .join('');

// Each rehearsal gets a fresh room, so simulated answers never mix with a real session.
document.getElementById('rehearse').addEventListener('click', (e) => {
  e.preventDefault();
  location.href = `screen.html?r=${newRoomCode()}&q=${DEFAULT_QUIZ}&sim`;
});

// The top block: the default quiz in three moves. Hosting and simulating each open a fresh room;
// "Simulate it" starts the simulated executives by itself.
const main = QUIZZES[DEFAULT_QUIZ];
document.getElementById('start-title').textContent = main.title;
document.getElementById('start-meta').textContent = `Keynote quiz · ${main.questions.length} questions · ${main.minutes} minute${main.minutes === 1 ? '' : 's'}`;
document.getElementById('start-take').href = `play.html?q=${main.id}${demo}`;
for (const [id, extra] of [['start-host', ''], ['start-sim', '&sim=go']]) {
  document.getElementById(id).addEventListener('click', (e) => {
    e.preventDefault();
    location.href = `screen.html?r=${newRoomCode()}&q=${main.id}${extra}${demo}`;
  });
}

document.getElementById('quiz-rows').addEventListener('click', (e) => {
  const b = e.target.closest('[data-host]');
  if (b) location.href = `screen.html?r=${newRoomCode()}&q=${b.dataset.host}${demo}`;
});

const maxCalls = Math.max(...CATEGORIES.map((c) => c.evidence.calls));
document.getElementById('reason-rows').innerHTML = CATEGORIES.map((c, i) => {
  const e = c.evidence;
  const extra = [e.b.length ? `top-16 rank ${e.b.map((r) => `#${r}`).join(', ')}` : '', e.c ? `${e.c} practitioner ${e.c === 1 ? 'story' : 'stories'}` : '']
    .filter(Boolean)
    .join(' · ');
  return `<li class="reason">
      <span class="num">${String(i + 1).padStart(2, '0')}</span>
      <div><h3>${esc(c.name)}</h3><p class="def">${esc(c.definition)}</p></div>
      <p class="move"><b>First move</b>${esc(c.move)}</p>
      <div class="evidence">
        <p class="meta">${e.calls} call mentions</p>
        <div class="bar"><i style="transform:scaleX(${(e.calls / maxCalls).toFixed(3)})"></i></div>
        <p class="examples">${e.examples.map(esc).join(' · ')}${extra ? `<br>${extra}` : ''}</p>
      </div>
    </li>`;
}).join('');

document.getElementById('join').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('join-msg');
  const room = cleanRoom(document.getElementById('code').value);
  if (!room) {
    msg.textContent = 'Room codes have 4 to 8 letters or digits.';
    return;
  }
  msg.textContent = 'Finding the room…';
  const meta = await getMeta(room);
  location.href = `play.html?r=${room}${meta && QUIZZES[meta.q] ? `&q=${meta.q}` : ''}${demo}`;
});
