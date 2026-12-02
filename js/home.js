import { CATEGORIES, QUIZZES } from './quizzes.js';
import { DEMO, cleanRoom, newRoomCode, getMeta } from './store.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const demo = DEMO && new URLSearchParams(location.search).has('demo') ? '&demo' : '';
const quizzes = Object.values(QUIZZES);

document.getElementById('quiz-cards').innerHTML = quizzes
  .map(
    (q) => `<article class="card">
      <span class="meta">${q.minutes} min · ${q.questions.length} questions</span>
      <h3>${esc(q.title)}</h3>
      <p>${esc(q.subtitle)}</p>
      <div class="row"><a class="btn primary" href="play.html?q=${q.id}${demo}">Start</a><a class="btn" href="screen.html?r=OPEN&q=${q.id}${demo}">See everyone's results</a></div>
    </article>`,
  )
  .join('');

document.getElementById('host-cards').innerHTML = quizzes
  .map(
    (q) => `<article class="card">
      <span class="meta">${q.minutes} min for the audience</span>
      <h3>${esc(q.title)}</h3>
      <p>${q.id === 'short' ? 'One headline chart: the top blockers in the room. Ideal as an opener.' : q.id === 'medium' ? 'Adds roles, so the screen can show where the CFOs and the CIOs disagree.' : 'A full diagnosis with a slide per question, for workshops and longer sessions.'}</p>
      <div class="row"><button class="btn primary" data-host="${q.id}">Open the big screen</button></div>
    </article>`,
  )
  .join('');

document.getElementById('host-cards').addEventListener('click', (e) => {
  const b = e.target.closest('[data-host]');
  if (b) location.href = `screen.html?r=${newRoomCode()}&q=${b.dataset.host}${demo}`;
});
document.getElementById('rehearse').href = `screen.html?r=TEST&q=medium&demo`;

const maxCalls = Math.max(...CATEGORIES.map((c) => c.evidence.calls));
document.getElementById('cats').innerHTML = CATEGORIES.map((c, i) => {
  const e = c.evidence;
  const extra = [e.b.length ? `top-16 rank ${e.b.map((r) => `#${r}`).join(', ')}` : '', e.c ? `${e.c} practitioner ${e.c === 1 ? 'story' : 'stories'}` : '']
    .filter(Boolean)
    .join(' · ');
  return `<article class="cat">
      <span class="num">${String(i + 1).padStart(2, '0')}</span>
      <h3>${esc(c.name)}</h3>
      <p>${esc(c.definition)}</p>
      <p><b>First move:</b> ${esc(c.move)}</p>
      <div class="evidence">${e.examples.map(esc).join(' · ')}<div class="bar"><i style="width:${(100 * e.calls) / maxCalls}%"></i></div>${e.calls} call mentions${extra ? ` · ${extra}` : ''}</div>
    </article>`;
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
