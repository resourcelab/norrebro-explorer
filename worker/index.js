/**
 * Staging Worker: serves the built game (prototypes/assistens-paper-map/dist/) and the public rooms.
 *   GET  /api/join?room=<code>   pick a room (the given one, or the first public norrebro-N with space)
 *   GET  /api/rooms              occupancy of the public rooms that currently have someone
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/join' || url.pathname === '/api/rooms') {
      if (url.pathname === '/api/rooms') {
        const rooms = [];
        for (let n = 1; n <= PUBLIC_MAX; n++) {
          const code = publicRoom(n);
          const count = await occupancy(env, code);
          if (count) rooms.push({ room: code, count, cap: CAP });
        }
        return Response.json({ rooms, cap: CAP });
      }
      const picked = await pickRoom(env, url.searchParams.get('room'));
      if (picked.error) return Response.json(picked, { status: picked.status });
      return Response.json(picked);
    }

    const ws = url.pathname.match(/^\/ws\/room\/([^/]+)$/);
    if (ws) {
      const code = cleanRoom(decodeURIComponent(ws[1]));
      if (!code) return new Response('bad room', { status: 400 });
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      return env.ROOMS.getByName(code).fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
