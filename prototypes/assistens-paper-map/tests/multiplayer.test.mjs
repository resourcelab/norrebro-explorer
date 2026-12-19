// Client multiplayer: incoming room messages feed game.applyOther / removeOther; junk is ignored.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyRoomMessage, cleanName, roomFromSearch, connectRoom, retryDelay } from '../src/net/room.js';
import { headlessGame, run } from './helpers.mjs';

const { game } = await headlessGame();

test('welcome and pose messages put other players in game.state.others', async () => {
  const me = game.snapshot('Me');
  const id = applyRoomMessage(game, {
    t: 'welcome', id: 'me', count: 2,
    players: [{ id: 'p2', name: 'Noor', character: 'girl', pose: { ...me, x: me.x + 3, character: 'girl' } }],
  }, null);
  assert.equal(id, 'me');
  await run(game, 0.05);
  assert.equal(game.state.others.length, 1);
  assert.equal(game.state.others[0].id, 'p2');
  assert.equal(game.state.others[0].name, 'Noor');

  applyRoomMessage(game, { t: 'pose', id: 'p2', ...me, x: me.x + 4, name: 'Noor', character: 'girl' }, 'me');
  await run(game, 0.05);
  assert.equal(game.state.others[0].x, me.x + 4);

  applyRoomMessage(game, { t: 'pose', id: 'me', ...me, x: me.x + 9 }, 'me'); // our own pose is ignored
  await run(game, 0.05);
  assert.equal(game.state.others.length, 1);

  applyRoomMessage(game, { t: 'leave', id: 'p2' }, 'me');
  await run(game, 0.05);
  assert.equal(game.state.others.length, 0);
});

test('a live rename updates the other player without a new pose', async () => {
  const me = game.snapshot('Me');
  applyRoomMessage(game, {
    t: 'welcome', id: 'me', count: 2,
    players: [{ id: 'p2', name: 'Noor', character: 'girl', pose: { ...me, x: me.x + 3, character: 'girl' } }],
  }, 'me');
  applyRoomMessage(game, { t: 'name', id: 'p2', name: 'Ida' }, 'me');
  await run(game, 0.05);
  assert.equal(game.state.others[0].name, 'Ida');
  applyRoomMessage(game, { t: 'leave', id: 'p2' }, 'me');
});

test('the client stays solo when /api/join is missing', async () => {
  const session = await connectRoom(game, {
    name: 'Ida',
    fetchFn: async () => { throw new Error('offline'); },
    WebSocketImpl: class { constructor() { throw new Error('no socket'); } },
  });
  assert.equal(session.online, false);
  session.close();
});

test('room codes and names on the client match the protocol', () => {
  assert.equal(roomFromSearch('?room=Norrebro-1'), 'norrebro-1');
  assert.equal(roomFromSearch('?room=bad room'), null);
  assert.equal(cleanName('<b>Ida</b>'), 'Ida');
});

test('retry delay grows with jitter and caps at 30 s', () => {
  assert.equal(retryDelay(0, () => 0), 1000);
  assert.equal(retryDelay(0, () => 1), 2000);
  assert.ok(retryDelay(8, () => 1) <= 30_000);
  assert.ok(retryDelay(8, () => 0) >= 15_000);
});

test('pose messages do not repaint the HUD; join, leave and rename do not either for pose', async () => {
  const prev = globalThis.location;
  globalThis.location = { protocol: 'http:', host: 'localhost', href: 'http://localhost/', search: '' };
  const listeners = { message: [], close: [], open: [] };
  class FakeWS {
    constructor() {
      this.readyState = 1;
      queueMicrotask(() => { for (const fn of listeners.open) fn(); this._open?.(); });
    }
    addEventListener(type, fn) {
      if (type === 'open') this._open = fn;
      if (type === 'message') this._message = fn;
      if (type === 'close') this._close = fn;
    }
    send(raw) {
      const msg = JSON.parse(raw);
      if (msg.t === 'join') this._message?.({ data: JSON.stringify({ t: 'welcome', id: 'me', players: [], count: 1 }) });
    }
    close() { this.readyState = 3; this._close?.(); }
    push(msg) { this._message?.({ data: JSON.stringify(msg) }); }
  }
  let paints = 0;
  let sock;
  const session = await connectRoom(game, {
    name: 'Ida',
    fetchFn: async () => ({ ok: true, status: 200, json: async () => ({ room: 'norrebro-1', count: 0 }) }),
    WebSocketImpl: class extends FakeWS { constructor() { super(); sock = this; } },
    onChange: () => { paints++; },
  });
  const afterWelcome = paints;
  sock.push({ t: 'pose', id: 'p2', ...game.snapshot(), name: 'Noor' });
  sock.push({ t: 'pose', id: 'p2', ...game.snapshot(), x: 1, name: 'Noor' });
  assert.equal(paints, afterWelcome, 'poses must not repaint the HUD');
  sock.push({ t: 'join', id: 'p3', name: 'Bo', count: 2 });
  assert.ok(paints > afterWelcome);
  session.close();
  globalThis.location = prev;
});
