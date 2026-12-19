/**
 * Public rooms: the game client talks to the Worker on the same origin (ws/wss, /api/join, /ws/room/:code). Snapshots
 * travel as game.snapshot() — never a typed address. If the Worker isn't there (GitHub Pages, file://, the static
 * dev server), connect() resolves to a solo session and the walk goes on offline.
 *
 *   const net = await connectRoom(game, { name, character, room, onChange });
 *   net.sendPose();          // call from the frame loop; ~10 Hz when moving, a heartbeat when idle
 *   net.setSolo(true);       // leave the room, keep walking
 *   net.close();
 */
const NAME_KEY = 'norrebro-explorer.player-name';
const POSE_MS = 100; // ~10 Hz
const HEART_MS = 2000; // idle heartbeat, under the room's stale timeout
const RETRY_MIN = 2000;
const RETRY_MAX = 30_000;

export function savedName() {
  try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; }
}
export function saveName(name) {
  try { localStorage.setItem(NAME_KEY, name); } catch { /* not remembered */ }
}

function stripControls(s) {
  let out = '';
  for (const ch of s) { const c = ch.charCodeAt(0); if (c >= 32 && c !== 127) out += ch; }
  return out;
}

export function cleanName(raw, fallback = 'Walker') {
  const s = stripControls(String(raw ?? ''))
    .replace(/<[^>]*>/g, '')
    .replace(/[<>&"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  return s || fallback;
}

export function roomFromSearch(search = typeof location !== 'undefined' ? location.search : '') {
  const raw = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('room');
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  return /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(s) ? s : null;
}

/** Capped exponential backoff with jitter: attempt 0 ≈ 2 s, then 4, 8, … up to 30 s. */
export function retryDelay(attempt, rand = Math.random) {
  const base = Math.min(RETRY_MAX, RETRY_MIN * (2 ** Math.max(0, attempt)));
  return Math.round(base / 2 + rand() * (base / 2));
}

function wsUrl(room) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws/room/${encodeURIComponent(room)}`;
}

function clearOthers(game) {
  for (const o of [...game.state.others]) game.removeOther(o.id);
  posesOf(game).clear();
}

const poseCache = new WeakMap();
const posesOf = (game) => poseCache.get(game) ?? poseCache.set(game, new Map()).get(game);

function remember(game, id, snap) {
  posesOf(game).set(id, snap);
  return game.applyOther(id, snap);
}

/** Apply one server message to the game. Exported for tests. */
export function applyRoomMessage(game, msg, selfId) {
  if (!msg || typeof msg !== 'object') return selfId;
  if (msg.t === 'welcome') {
    for (const p of msg.players ?? []) if (p.pose) remember(game, p.id, { ...p.pose, name: p.name, character: p.character });
    return msg.id ?? selfId;
  }
  if (msg.t === 'pose' && msg.id && msg.id !== selfId) {
    remember(game, msg.id, msg);
    return selfId;
  }
  if (msg.t === 'name' && msg.id && msg.id !== selfId) {
    const cur = posesOf(game).get(msg.id) ?? game.state.others.find((o) => o.id === msg.id);
    if (cur) remember(game, msg.id, { ...cur, name: msg.name });
    return selfId;
  }
  if (msg.t === 'leave' && msg.id) {
    posesOf(game).delete(msg.id);
    game.removeOther(msg.id);
    return selfId;
  }
  return selfId;
}

/**
 * Join a public room, or stay solo if the Worker isn't reachable.
 * @returns a session { online, room, count, id, name, setName, setSolo, sendPose, close, shareUrl }
 */
export async function connectRoom(game, { name, character, room = null, onChange = () => {}, fetchFn = fetch, WebSocketImpl = WebSocket, rand = Math.random } = {}) {
  const state = {
    online: false, solo: false, hosted: false, opening: false, room: null, count: 0, id: null,
    name: cleanName(name, 'Walker'), character: character ?? 'local',
    ws: null, lastSend: 0, lastPose: '', retry: 0, attempt: 0, closed: false,
  };

  const tell = () => onChange({ online: state.online, room: state.room, count: state.count, name: state.name, solo: state.solo });

  const scheduleRetry = () => {
    if (state.closed || state.solo || state.retry) return;
    const wait = retryDelay(state.attempt, rand);
    state.attempt += 1;
    state.retry = setTimeout(() => { state.retry = 0; session.open(); }, wait);
  };

  const session = {
    get online() { return state.online; },
    get room() { return state.room; },
    get count() { return state.count; },
    get id() { return state.id; },
    get name() { return state.name; },
    get solo() { return state.solo; },
    shareUrl() {
      if (!state.room || typeof location === 'undefined') return '';
      const u = new URL(location.href);
      u.searchParams.set('room', state.room);
      return u.toString();
    },
    setName(next) {
      state.name = cleanName(next, 'Walker');
      saveName(state.name);
      if (state.online && state.ws?.readyState === 1) {
        try { state.ws.send(JSON.stringify({ t: 'name', name: state.name })); } catch { /* closed */ }
      }
      tell();
    },
    async setSolo(on) {
      state.solo = Boolean(on);
      if (state.solo) session.closeSocket();
      else if (!state.closed) await session.open();
      tell();
    },
    sendPose(now = Date.now()) {
      if (!state.online || !state.ws || state.ws.readyState !== 1) return;
      const snap = game.snapshot(state.name);
      const packed = JSON.stringify(snap);
      const moving = packed !== state.lastPose;
      const wait = moving ? POSE_MS : HEART_MS;
      if (now - state.lastSend < wait) return;
      state.lastSend = now;
      state.lastPose = packed;
      try { state.ws.send(JSON.stringify({ t: 'pose', ...snap })); } catch { /* closed */ }
    },
    closeSocket() {
      state.online = false;
      state.count = 0;
      if (state.ws) {
        try { state.ws.close(); } catch { /* already closed */ }
        state.ws = null;
      }
      clearOthers(game);
    },
    close() {
      state.closed = true;
      if (state.retry) clearTimeout(state.retry);
      state.retry = 0;
      session.closeSocket();
    },
    async open() {
      if (state.closed || state.solo || state.opening) return;
      if (state.ws && (state.ws.readyState === 0 || state.ws.readyState === 1)) return;
      if (typeof location === 'undefined' || location.protocol === 'file:') return;
      state.opening = true;
      let picked;
      let status = 0;
      try {
        const q = room ? `?room=${encodeURIComponent(room)}` : '';
        const res = await fetchFn(`/api/join${q}`, { headers: { accept: 'application/json' } });
        status = res.status;
        if (!res.ok) {
          if (state.hosted) scheduleRetry();
          return;
        }
        picked = await res.json();
      } catch {
        if (state.hosted) scheduleRetry();
        return;
      } finally {
        if (!picked?.room) state.opening = false;
      }
      if (!picked?.room) {
        if (state.hosted) scheduleRetry();
        return;
      }
      if (status === 404 && !state.hosted) return;
      state.hosted = true;
      state.room = picked.room;
      state.count = picked.count ?? 0;
      await new Promise((resolve) => {
        let settled = false;
        const done = () => { if (!settled) { settled = true; resolve(); } };
        let ws;
        try { ws = new WebSocketImpl(wsUrl(state.room)); } catch {
          state.opening = false;
          scheduleRetry();
          done();
          return;
        }
        state.ws = ws;
        const timer = setTimeout(() => { try { ws.close(); } catch { /* */ } done(); }, 20000);
        ws.addEventListener('open', () => {
          try { ws.send(JSON.stringify({ t: 'join', name: state.name, character: state.character })); } catch { /* */ }
        });
        ws.addEventListener('message', (ev) => {
          let msg;
          try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ''); } catch { return; }
          if (msg.t === 'welcome') {
            state.id = applyRoomMessage(game, msg, state.id);
            state.online = true;
            state.attempt = 0;
            state.count = msg.count ?? (msg.players?.length ?? 0) + 1;
            clearTimeout(timer);
            tell();
            done();
            return;
          }
          if (msg.t === 'join' || msg.t === 'leave') {
            state.count = msg.count ?? state.count;
            applyRoomMessage(game, msg, state.id);
            tell();
            return;
          }
          if (msg.t === 'name') {
            applyRoomMessage(game, msg, state.id);
            return;
          }
          applyRoomMessage(game, msg, state.id);
        });
        ws.addEventListener('close', () => {
          clearTimeout(timer);
          const was = state.online;
          state.online = false;
          state.ws = null;
          clearOthers(game);
          if (was || state.hosted) tell();
          done();
          if (!state.closed && !state.solo && state.hosted) scheduleRetry();
        });
        ws.addEventListener('error', () => { try { ws.close(); } catch { /* */ } });
      });
      state.opening = false;
    },
  };

  await session.open();
  tell();
  return session;
}
