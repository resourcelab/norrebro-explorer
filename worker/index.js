/**
 * Staging Worker: serves the built game (prototypes/assistens-paper-map/dist/) and the public rooms.
 *   GET  /api/join?room=<code>   pick a room (the given one, or the first public norrebro-N with space)
 *   WS   /ws/room/:code          join that room (Durable Object RoomDO)
 * Custom domains are wired later; until then this is the workers.dev staging host.
 */
import { CAP, cleanRoom, publicRoom } from './protocol.js';
import { RoomDO } from './room.js';

export { RoomDO };

const PUBLIC_MAX = 40; // norrebro-1 … norrebro-40

async function occupancy(env, code) {
  const stub = env.ROOMS.getByName(code);
  return stub.count();
}

async function pickRoom(env, requested) {
  if (requested) {
    const code = cleanRoom(requested);
    if (!code) return { error: 'bad room', status: 400 };
    const count = await occupancy(env, code);
    if (count >= CAP) return { error: 'full', status: 409, room: code, count, cap: CAP };
    return { room: code, count, cap: CAP };
  }
  for (let n = 1; n <= PUBLIC_MAX; n++) {
    const code = publicRoom(n);
    const count = await occupancy(env, code);
    if (count < CAP) return { room: code, count, cap: CAP };
  }
  return { error: 'full', status: 503 };
}

const isWs = (request) => request.headers.get('Upgrade')?.toLowerCase() === 'websocket';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/join') {
      const picked = await pickRoom(env, url.searchParams.get('room'));
      if (picked.error) return Response.json(picked, { status: picked.status });
      return Response.json(picked);
    }
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return new Response('not found', { status: 404 });
    }

    const ws = url.pathname.match(/^\/ws\/room\/([^/]+)$/);
    if (ws) {
      let raw;
      try { raw = decodeURIComponent(ws[1]); } catch { return new Response('bad room', { status: 400 }); }
      const code = cleanRoom(raw);
      if (!code) return new Response('bad room', { status: 400 });
      if (!isWs(request)) return new Response('expected websocket', { status: 426 });
      return env.ROOMS.getByName(code).fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
