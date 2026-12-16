/**
 * Riding on the workbench: walk the walker to a bike, press E to get on, ride it (↑ pedal, ↓ brake, ← → steer, Space
 * hop), E to get off. The bikes are the paper models of pieces/bikes3d.js, parked as pieces; getting on moves the model into the
 * walker's own popup, under him, and the ride drives the harness (H.drive) until he gets off and walks on his own again.
 *
 * The ride is a bicycle's: the heading turns by speed × tan(steering) over the wheelbase; the town bike leans into the
 * turn, the Christiania (three wheels) never does and steers by turning its whole box. It moves through the harness's
 * walk field (H.walkMove), so it slides along what blocks the walker, and slows when it hits something.
 */
import { BIKE_RIDE } from '../styles/papercraft/pieces/bikes3d.js';
import { WALK } from '../config.js';

const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const REACH = 1.1; // units: how near a bike he must stand to get on
const KMH = 5 / WALK.speed;
const HOP = { height: 0.16, time: 0.45 }; // a bunny hop: units up, seconds in the air (the game's bike: config MOVE_MODES) // km/h per unit/s: walking speed is about 5 km/h

/**
 * @param H the harness
 * @param rider { rig, inner, doll, scale }: the walker's popup node (rig: the harness turns and tips it), the group
 *   inside it that leans with a bike (inner), his doll, and the popup scale (units per model unit)
 * @param bikes [{ kind, hinge, model }]: the parked bikes (their popups and models)
 */
export function attachRide(H, rider, bikes) {
  const { inner, doll, scale } = rider;
  const limbs = doll.userData.limbs;
  const walkStride = doll.userData.stride;
  const keys = new Set();
  let on = null; // { bike, v, steer, roll, x, z, heading }
  let alight = null; // where he steps off to (one more driven step, then he walks)

  const hint = document.createElement('div');
  Object.assign(hint.style, {
    position: 'fixed', left: '50%', bottom: '18px', transform: 'translateX(-50%)', padding: '8px 16px 9px', zIndex: 5,
    background: '#f3ead6', color: '#2e241c', font: '15px/1.35 Georgia, serif', textAlign: 'center', borderRadius: '3px',
    boxShadow: '0 2px 0 #b99f74, 0 6px 14px rgba(60, 30, 10, .25)', transition: 'opacity .3s', opacity: 0, pointerEvents: 'none',
  });
  document.body.append(hint);
  const say = (html) => { hint.innerHTML = html; hint.style.opacity = html ? 1 : 0; };

  const heroAt = () => H.hero.group.position;
  const nearest = () => {
    const p = heroAt();
    let best = null;
    for (const b of bikes) {
      const d = Math.hypot(b.hinge.group.position.x - p.x, b.hinge.group.position.z - p.z);
      if (d < REACH && (!best || d < best.d)) best = { b, d };
    }
    return best?.b ?? null;
  };

  function mount(b) {
    const g = b.hinge.group;
    on = { bike: b, v: 0, steer: 0, roll: 0, hop: -1, x: g.position.x, z: g.position.z, heading: g.rotation.y };
    // the bike goes under him, in his own popup (already at the walker's scale: the model's own popup scale is put by)
    b.parked = { parent: b.model.parent, position: b.model.position.clone(), rotation: b.model.rotation.clone(), scale: b.model.scale.clone() };
    inner.add(b.model);
    b.model.position.set(0, 0, 0);
    b.model.rotation.set(0, 0, 0);
    b.model.scale.setScalar(1);
    g.visible = false;
    if (b.model.userData.stand) b.model.userData.stand.visible = false;
    const [sx, sy, sz] = b.model.userData.saddle;
    doll.position.set(sx, sy - (limbs.seat ?? 0.95) * limbs.size, sz + 0.06);
    H.setHero(H.hero, { stride: pedal });
    H.drive({ x: on.x, z: on.z, heading: on.heading, maxSpeed: BIKE_RIDE[b.kind].speed });
  }
  function dismount() {
    const b = on.bike;
    const g = b.hinge.group;
    const k = b.parked; // back into its own popup, parked where it stopped
    k.parent.add(b.model);
    b.model.position.copy(k.position);
    b.model.rotation.copy(k.rotation);
    b.model.scale.copy(k.scale);
    g.position.set(on.x, g.position.y, on.z);
    g.rotation.y = on.heading;
    g.visible = true;
    if (b.model.userData.stand) b.model.userData.stand.visible = true;
    b.model.userData.steer.rotation.y = 0;
    if (b.model.userData.handlebar) b.model.userData.handlebar.rotation.y = 0;
    inner.rotation.z = 0;
    inner.rotation.x = 0;
    inner.position.y = 0;
    doll.position.set(0, 0, 0);
    if (doll.userData.rest) doll.userData.rest();
    else for (const l of [...limbs.legs, ...limbs.arms]) l.rotation.x = 0;
    H.setHero(H.hero, { stride: walkStride });
    // step off to the bike's left, then walk on his own
    const h = on.heading;
    alight = { x: on.x + Math.cos(h) * 0.55, z: on.z - Math.sin(h) * 0.55, heading: h };
    on = null;
  }
  /** His legs on the pedals, his hands on the bars. */
  function pedal() {
    if (!on) return;
    const c = on.bike.model.userData.crank.rotation.x;
    if (doll.userData.ride) { doll.userData.ride(c); return; }
    limbs.legs[0].rotation.x = -0.62 + Math.sin(c) * 0.32;
    limbs.legs[1].rotation.x = -0.62 - Math.sin(c) * 0.32;
    limbs.arms[0].rotation.x = limbs.arms[1].rotation.x = -1.05;
    limbs.body.position.y = 0;
  }

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'KeyE' && !e.repeat) {
      if (on) dismount();
      else { const b = nearest(); if (b) mount(b); else say('Walk up to a bike, then press <b>E</b>'); }
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (on && on.hop < 0) on.hop = 0; // up he goes, bike and all
      return;
    }
    if (KEYS[e.code]) keys.add(KEYS[e.code]);
  });
  addEventListener('keyup', (e) => { if (KEYS[e.code]) keys.delete(KEYS[e.code]); });
  addEventListener('blur', () => keys.clear());

  const v3 = H.hero.group.position.clone();
  H.beforeStep((time, dt) => {
    // getting off takes two steps: one driven step to the bike's side, then he walks on his own
    if (alight === 'done') { H.driven = null; alight = null; }
    else if (alight) { H.drive(alight); alight = 'done'; return; }
    if (!on) {
      const b = nearest();
      say(b ? `Press <b>E</b> to get on the ${BIKE_RIDE[b.kind].name[1].toLowerCase()}` : '');
      return;
    }
    const R = BIKE_RIDE[on.bike.kind];
    const u = on.bike.model.userData;
    const fwd = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0);
    const turn = (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0);
    // steering: less at speed, eased toward where the keys hold it
    const want = turn * R.maxSteer * (1 - Math.min(0.6, (Math.abs(on.v) / R.speed) * 0.6));
    on.steer += Math.max(-R.steerRate * dt, Math.min(R.steerRate * dt, want - on.steer));
    if (fwd > 0) on.v = Math.min(R.speed, on.v + R.accel * dt);
    else if (fwd < 0) on.v = on.v > 0 ? Math.max(0, on.v - R.brake * dt) : Math.max(-0.8, on.v - dt);
    else on.v *= Math.pow(0.6, dt);
    if (Math.abs(on.v) < 0.02 && !fwd) on.v = 0;
    on.heading += (on.v * Math.tan(on.steer) / R.turnBase) * dt;
    // move through the walk field; blocked, he slows to what it let through
    v3.set(on.x, 0, on.z);
    const dx = Math.sin(on.heading) * on.v * dt;
    const dz = Math.cos(on.heading) * on.v * dt;
    H.walkMove(v3, dx, dz);
    const moved = Math.hypot(v3.x - on.x, v3.z - on.z);
    if (dt > 0 && moved < Math.hypot(dx, dz) * 0.6) on.v *= 0.5;
    on.x = v3.x;
    on.z = v3.z;
    // the wheels roll, the pedals turn (freewheeling when he coasts), the front steers, a bike leans
    const roll = (moved * Math.sign(on.v || 1)) / scale;
    for (const w of u.wheels) w.userData.spin.rotation.x += roll / w.userData.r;
    if (fwd > 0) u.crank.rotation.x += Math.max(roll * 0.45, dt * 2);
    u.steer.rotation.y = on.steer;
    if (u.handlebar) u.handlebar.rotation.y = on.steer;
    const lean = u.leans ? -Math.atan((on.v * on.v * Math.tan(on.steer)) / (R.turnBase * 30)) : 0;
    on.roll += (Math.max(-0.4, Math.min(0.4, lean)) - on.roll) * Math.min(1, dt * 5);
    inner.rotation.z = on.roll;
    // a hop: up and down in a parabola, the front wheel lifting first and landing last
    if (on.hop >= 0) {
      on.hop += dt / HOP.time;
      const k = Math.min(1, on.hop);
      inner.position.y = (4 * HOP.height * k * (1 - k)) / scale;
      inner.rotation.x = -0.28 * Math.sin(Math.PI * Math.min(1, k * 1.4));
      if (on.hop >= 1) { on.hop = -1; inner.position.y = 0; inner.rotation.x = 0; }
    }
    H.drive({ x: on.x, z: on.z, heading: on.heading, maxSpeed: R.speed });
    say(`<b>${R.name[1]}</b> · <i>${R.name[0]}</i> &nbsp; ${Math.round(Math.abs(on.v) * KMH)} km/h<br>↑ pedal · ↓ brake · ← → steer · <b>Space</b> hop · <b>E</b> get off`);
  });
  return { get riding() { return on?.bike.kind ?? null; } };
}
