// Client multiplayer: incoming room messages feed game.applyOther / removeOther; junk is ignored.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyRoomMessage, cleanName, roomFromSearch, connectRoom } from '../src/net/room.js';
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
