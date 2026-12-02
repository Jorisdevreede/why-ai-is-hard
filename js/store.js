// Where answers live. Live mode talks to a Firebase Realtime Database over plain REST and
// Server-Sent Events, so no SDK is loaded. Demo mode (no database configured, or ?demo in the URL)
// keeps everything in this browser and syncs open tabs, for rehearsals and offline testing.
import { DB_URL } from './config.js';

const params = new URLSearchParams(location.search);
export const DEMO = !DB_URL || params.has('demo');
export const QUIZ_IDS = ['short', 'medium', 'large'];

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('');
}
export function cleanRoom(raw) {
  const room = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z0-9]{4,8}$/.test(room) ? room : null;
}

export function deviceId() {
  let id = localStorage.getItem('wah:device');
  if (!id) {
    id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('wah:device', id);
  }
  return id;
}

// ---- demo storage --------------------------------------------------------------------------
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('wah') : null;
const demoKey = (room) => `wah:demo:${room}`;
function demoRead(room) {
  try {
    return JSON.parse(localStorage.getItem(demoKey(room))) || { meta: null, responses: {} };
  } catch {
    return { meta: null, responses: {} };
  }
}
const sameTab = new EventTarget(); // BroadcastChannel and 'storage' never reach the tab that wrote
function demoWrite(room, state) {
  localStorage.setItem(demoKey(room), JSON.stringify(state));
  channel?.postMessage(room);
  sameTab.dispatchEvent(new MessageEvent('message', { data: room }));
}
const localId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

// ---- live storage --------------------------------------------------------------------------
async function send(url, init, attempts = 4) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, init);
      if (res.ok) return res;
      if (res.status === 401 || res.status === 403) throw Object.assign(new Error('refused'), { final: true });
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      if (err.final) throw err;
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 600 * 2 ** i));
  }
  throw lastError;
}

const PENDING = 'wah:pending';
function queue(room, response) {
  const list = JSON.parse(localStorage.getItem(PENDING) || '[]');
  list.push({ room, response });
  localStorage.setItem(PENDING, JSON.stringify(list));
}
// Answers that failed to send (conference wifi) are kept on the phone and retried later.
export async function flushPending() {
  const list = JSON.parse(localStorage.getItem(PENDING) || '[]');
  if (!list.length || DEMO) return 0;
  const left = [];
  for (const item of list) {
    try {
      await postResponse(item.room, item.response, 1);
    } catch {
      left.push(item);
    }
  }
  localStorage.setItem(PENDING, JSON.stringify(left));
  return list.length - left.length;
}

function postResponse(room, response, attempts) {
  const body = JSON.stringify({ ...response, ts: { '.sv': 'timestamp' } });
  // No Content-Type header: keeps the request "simple", so the browser skips the CORS preflight.
  return send(`${DB_URL}/rooms/${room}/responses.json`, { method: 'POST', body }, attempts);
}

// response: { q, d, a (JSON string of answers), n (name, optional) }
export async function submit(room, response) {
  if (DEMO) {
    const state = demoRead(room);
    state.responses[localId()] = { ...response, ts: Date.now() };
    demoWrite(room, state);
    return { saved: true };
  }
  try {
    await postResponse(room, response, 4);
    return { saved: true };
  } catch (err) {
    if (err.final) throw err;
    queue(room, response);
    return { saved: false, queued: true };
  }
}

export async function getMeta(room) {
  if (DEMO) return demoRead(room).meta;
  try {
    const res = await send(`${DB_URL}/rooms/${room}/meta.json`, {}, 2);
    return await res.json();
  } catch {
    return null;
  }
}

// First writer wins: the database refuses to overwrite an existing room.
export async function createMeta(room, q) {
  if (DEMO) {
    const state = demoRead(room);
    if (!state.meta) {
      state.meta = { q, ts: Date.now() };
      demoWrite(room, state);
    }
    return;
  }
  if (await getMeta(room)) return;
  try {
    await send(`${DB_URL}/rooms/${room}/meta.json`, { method: 'PUT', body: JSON.stringify({ q, ts: { '.sv': 'timestamp' } }) }, 2);
  } catch {
    /* someone created it in the meantime */
  }
}

// Calls onData(responsesById) on every change and onStatus('live'|'reconnecting'|'polling'|'demo').
export function subscribe(room, onData, onStatus = () => {}) {
  if (DEMO) {
    const load = () => onData({ ...demoRead(room).responses });
    load();
    onStatus('demo');
    const onMsg = (e) => e.data === room && load();
    const onStorage = (e) => e.key === demoKey(room) && load();
    channel?.addEventListener('message', onMsg);
    sameTab.addEventListener('message', onMsg);
    window.addEventListener('storage', onStorage);
    return () => {
      channel?.removeEventListener('message', onMsg);
      sameTab.removeEventListener('message', onMsg);
      window.removeEventListener('storage', onStorage);
    };
  }

  const url = `${DB_URL}/rooms/${room}/responses.json`;
  let data = {};
  let source = null;
  let pollTimer = null;
  let gotFirst = false;

  const setAt = (path, value, merge) => {
    const keys = path.split('/').filter(Boolean);
    if (!keys.length) {
      data = merge ? { ...data, ...(value || {}) } : value || {};
      return;
    }
    let node = data;
    for (const k of keys.slice(0, -1)) node = node[k] = { ...(node[k] || {}) };
    const leaf = keys[keys.length - 1];
    if (value === null) delete node[leaf];
    else node[leaf] = merge ? { ...(node[leaf] || {}), ...value } : value;
  };

  const startPolling = () => {
    source?.close();
    if (pollTimer) return;
    onStatus('polling');
    const tick = async () => {
      try {
        const res = await fetch(url);
        if (res.ok) {
          data = (await res.json()) || {};
          onData({ ...data });
        }
      } catch {
        /* keep trying */
      }
    };
    tick();
    pollTimer = setInterval(tick, 3000);
  };

  if ('EventSource' in window) {
    source = new EventSource(url);
    const handle = (merge) => (e) => {
      const msg = JSON.parse(e.data);
      gotFirst = true;
      setAt(msg.path, msg.data, merge);
      onData({ ...data });
      onStatus('live');
    };
    source.addEventListener('put', handle(false));
    source.addEventListener('patch', handle(true));
    source.addEventListener('cancel', startPolling);
    source.onerror = () => !pollTimer && onStatus('reconnecting');
    setTimeout(() => !gotFirst && startPolling(), 8000);
  } else {
    startPolling();
  }

  return () => {
    source?.close();
    clearInterval(pollTimer);
  };
}

// Demo only: fills a room with plausible answers so the screen can be rehearsed.
export function demoInsert(room, responses) {
  const state = demoRead(room);
  for (const r of responses) state.responses[localId()] = { ...r, ts: Date.now() };
  demoWrite(room, state);
}

// One read of a room, for phones (they must not hold a live connection: the free database plan
// allows 100 at once, and the big screen needs one of them).
export async function fetchOnce(room) {
  if (DEMO) return { ...demoRead(room).responses };
  const res = await send(`${DB_URL}/rooms/${room}/responses.json`, {}, 2);
  return (await res.json()) || {};
}
