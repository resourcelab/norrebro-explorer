// Public-room protocol: names, poses, rate limits, and that a typed address never travels (worker/protocol.js).
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, cleanRoom, cleanPose, cleanRound, parseMessage, poseAllowed, nameAllowed, roundAllowed, publicRoom, CAP } from '../../../worker/protocol.js';

test('names are stripped of HTML and control characters, capped, and given a fallback', () => {
  assert.equal(cleanName('  Ida  '), 'Ida');
  assert.equal(cleanName('<b>Noor</b>'), 'Noor');
  assert.equal(cleanName('A\u0000B'), 'AB');
  assert.equal(cleanName(''), 'Walker');
  assert.equal(cleanName('x'.repeat(40)).length, 24);
});

test('room codes are lowercase letters, digits and hyphens', () => {
  assert.equal(cleanRoom('Norrebro-1'), 'norrebro-1');
  assert.equal(cleanRoom('bad room'), null);
  assert.equal(cleanRoom('../x'), null);
  assert.equal(publicRoom(2), 'norrebro-2');
  assert.equal(CAP, 20);
});

test('a pose keeps only snapshot fields; an address on the message is dropped', () => {
  const pose = cleanPose({ x: 1, z: 2, y: 0, heading: 0.5, speed: 1, mode: 'walk', activity: null, character: 'girl', address: 'Blågårdsgade 12', home: { x: 9, z: 9 } });
  assert.equal(pose.x, 1);
  assert.equal(pose.character, 'girl');
  assert.equal(pose.address, undefined);
  assert.equal(pose.home, undefined);
  assert.equal(cleanPose({ x: 'far', z: 0, y: 0, heading: 0, speed: 0 }), null);
});

test('parseMessage accepts join, pose, name, ping and a landmark-only round', () => {
  assert.deepEqual(parseMessage(JSON.stringify({ t: 'join', name: '<i>Bo</i>', character: 'boy' })), { t: 'join', name: 'Bo', character: 'boy' });
  const pose = parseMessage(JSON.stringify({ t: 'pose', x: 1, z: 2, y: 0, heading: 0, speed: 0, address: 'somewhere 1' }));
  assert.equal(pose.t, 'pose');
  assert.equal(pose.address, undefined);
  assert.deepEqual(parseMessage(JSON.stringify({ t: 'name', name: '<b>Ida</b>' })), { t: 'name', name: 'Ida' });
  assert.equal(parseMessage(JSON.stringify({ t: 'round', homeId: 'hellig-kors', fromId: 'runddel' })).homeId, 'hellig-kors');
  assert.equal(parseMessage(JSON.stringify({ t: 'round', homeId: 'hellig-kors', fromId: 'runddel', address: 'Gade 1' })), null);
  assert.equal(cleanRound({ homeId: 'not-a-place', fromId: 'runddel' }), null);
  assert.equal(parseMessage('not json'), null);
  assert.equal(parseMessage(JSON.stringify({ t: 'chat', text: 'hi' })), null);
});

test('poses faster than ~10 Hz are refused', () => {
  assert.equal(poseAllowed(1000, 0), true);
  assert.equal(poseAllowed(1050, 1000), false);
  assert.equal(poseAllowed(1080, 1000), true);
});

test('renames and shared rounds are limited to once a second', () => {
  assert.equal(nameAllowed(1000, 0), true);
  assert.equal(nameAllowed(1500, 1000), false);
  assert.equal(nameAllowed(2000, 1000), true);
  assert.equal(roundAllowed(1000, 0), true);
  assert.equal(roundAllowed(1500, 1000), false);
  assert.equal(roundAllowed(2000, 1000), true);
});
