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
const RETRY_MS = 2500;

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

function wsUrl(room) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws/room/${encodeURIComponent(room)}`;
}

/** Apply one server message to the game. Exported for tests. */
export function applyRoomMessage(game, msg, selfId) {
  if (!msg || typeof msg !== 'object') return selfId;
  if (msg.t === 'welcome') {
    for (const p of msg.players ?? []) if (p.pose) game.applyOther(p.id, { ...p.pose, name: p.name, character: p.character });
    return msg.id ?? selfId;
  }
  if (msg.t === 'pose' && msg.id && msg.id !== selfId) {
    game.applyOther(msg.id, msg);
    return selfId;
  }
  if (msg.t === 'leave' && msg.id) {
    game.removeOther(msg.id);
    return selfId;
  }
  return selfId;
}

/**
 * Join a public room, or stay solo if the Worker isn't reachable.
 * @returns a session { online, room, count, id, name, setName, setSolo, sendPose, close, shareUrl }
 */
export async function connectRoom(game, { name, character, room = null, onChange = () => {}, fetchFn = fetch, WebSocketImpl = WebSocket } = {}) {
  const state = {
    online: false, solo: false, room: null, count: 0, id: null,
    name: cleanName(name, 'Walker'), character: character ?? 'local',
    ws: null, lastSend: 0, lastPose: '', retry: 0, closed: false,
  };

  const tell = () => onChange({ online: state.online, room: state.room, count: state.count, name: state.name, solo: state.solo });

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
      for (const o of game.state.others) game.removeOther(o.id);
    },
    close() {
      state.closed = true;
      if (state.retry) clearTimeout(state.retry);
      session.closeSocket();
    },
    async open() {
      if (state.closed || state.solo) return;
      if (typeof location === 'undefined' || location.protocol === 'file:') return;
      let picked;
      try {
        const q = room ? `?room=${encodeURIComponent(room)}` : '';
        const res = await fetchFn(`/api/join${q}`, { headers: { accept: 'application/json' } });
        if (!res.ok) return;
        picked = await res.json();
      } catch { return; }
      if (!picked?.room) return;
      state.room = picked.room;
      state.count = picked.count ?? 0;
      await new Promise((resolve) => {
        let settled = false;
        const done = () => { if (!settled) { settled = true; resolve(); } };
        let ws;
        try { ws = new WebSocketImpl(wsUrl(state.room)); } catch { done(); return; }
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
            state.count = msg.count ?? (msg.players?.length ?? 0) + 1;
            clearTimeout(timer);
            tell();
            done();
            return;
          }
          if (msg.t === 'join' || msg.t === 'leave') state.count = msg.count ?? state.count;
          applyRoomMessage(game, msg, state.id);
          tell();
        });
        ws.addEventListener('close', () => {
          clearTimeout(timer);
          const was = state.online;
          state.online = false;
          state.ws = null;
          if (was) tell();
          done();
          if (!state.closed && !state.solo) state.retry = setTimeout(() => session.open(), RETRY_MS);
        });
        ws.addEventListener('error', () => { try { ws.close(); } catch { /* */ } });
      });
    },
  };

  await session.open();
  tell();
  return session;
}
