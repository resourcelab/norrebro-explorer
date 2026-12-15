/**
 * Getting about: turns the player's intent (a direction, and whether to run) into movement, on foot or on a bike, and
 * slides along whatever blocks the way. A wall at an angle slows him, it does not stop him dead; a trunk, a bench or a
 * parked car he walks into head on, he steps round (to the side he was already a little off to), so a busy pavement
 * never traps him.
 *
 * On foot he turns to face the way he walks at once. On a bike (a mode with `rides`: config.js MOVE_MODES) he goes the
 * way the bike points: the keys say where he wants to go, the bars turn toward it (no further than the bike steers),
 * the heading follows by speed x tan(steering) over the wheelbase, so a bike sweeps round a corner and a Christiania
 * takes it wide. Slow, he can walk the bike round on the spot. A town bike leans into a turn (state.lean).
 *
 * Space jumps (jump()): on foot, or on a bike whose numbers have `jump` (a bunny hop). He leaves the ground at once and
 * comes down in the mode's jump.time, his feet jump.height up at the top (state.y, state.vy); he keeps going the way he
 * went meanwhile, and the same things block him in the air as on the ground. state.air: 0 on the ground, else how far
 * through the jump he is (0..1), for a style to pose him by.
 */
const MAX_SUBSTEP = 0.2; // units: long frames are cut into short moves so he never steps through a thin wall
const LOOK = 0.4; // units: how far round a thing he looks to see which side is open
const STEER_ROUND = 0.75; // when he walks into a small round thing, at least this share of his step goes round it
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a) => Math.max(-a, Math.min(a, v));

/**
 * @param walk { speed, runFactor, accel, turn } from config.js WALK
 * @param start [x, z]
 */
export function createMover(walk, start) {
  // y: how high his feet are (on a swing, up a slide's ladder); 0 when he walks. mode: the way he gets about (config.js
  // MOVE_MODES). On a bike: steer (the bars, radians, + to his left), lean (radians), pedalled (how far the wheels rolled)
  const s = { x: start[0], z: start[1], y: 0, heading: 0, vx: 0, vz: 0, speed: 0, maxSpeed: walk.speed, mode: 'walk', steer: 0, lean: 0, rolled: 0, pedalling: false, vy: 0, air: 0 };
  let side = 1; // which way he last stepped round something: kept, so head on he doesn't dither
  let held = 0; // sub-steps left to keep going round the way a wall turned him, so he doesn't bounce back into it

  /**
   * One short move by (dx, dz), sliding: free, he goes; against a small round thing he steps round it; against
   * anything else he keeps what runs along it (the part of the move that doesn't go into it).
   */
  function slide(dx, dz, blocked, solids) {
    const tx = s.x + dx;
    const tz = s.z + dz;
    if (!blocked(tx, tz)) { s.x = tx; s.z = tz; return; }
    const L = Math.hypot(dx, dz);
    const hit = solids && !solids.mapBlocks(tx, tz) ? solids.contact(tx, tz, [s.x, s.z]) : null;
    if (hit && L > 0) {
      const into = dx * hit.nx + dz * hit.nz;
      const ax = dx - into * hit.nx; // along the thing's edge
      const az = dz - into * hit.nz;
      const tries = [];
      if (hit.round && Math.hypot(ax, az) < STEER_ROUND * L) {
        // head on (or nearly): step round, to the side he is already off to, else the side he last went; if a wall or
        // another thing is that side, the other way
        const cross = dx * hit.nz - dz * hit.nx;
        if (held > 0) held--;
        else {
          if (Math.abs(cross) > 0.05 * L) side = -Math.sign(cross);
          // look a little way round each side: if his side is shut (a wall, a kerb, the next car) and the other open,
          // go the other way before he walks into the pocket
          const shut = (k) => { const [qx, qz] = solids.pushOut(s.x - hit.nz * k * LOOK + (dx / L) * 0.1, s.z + hit.nx * k * LOOK + (dz / L) * 0.1); return blocked(qx, qz); };
          if (shut(side) && !shut(-side)) { side = -side; held = 30; }
        }
        for (const k of [side, -side]) tries.push([-hit.nz * k * STEER_ROUND * L, hit.nx * k * STEER_ROUND * L, k]);
      }
      tries.push([ax, az, 0]);
      for (const [mx, mz, k] of tries) {
        const [cx, cz] = solids.pushOut(s.x + mx, s.z + mz);
        // only if that really took him on (not back the way he came) and he may stand there
        if (!blocked(cx, cz) && (cx - s.x) * dx + (cz - s.z) * dz > -0.25 * L * L) {
          s.x = cx;
          s.z = cz;
          if (k && k !== side) { side = k; held = 30; } // the near way was shut: keep to this way a while
          return;
        }
      }
    }
    // the map's walls (and what is left): each axis alone
    if (!blocked(s.x + dx, s.z)) s.x += dx;
    else if (!blocked(s.x, s.z + dz)) s.z += dz;
  }

  /** Move by the velocity for dt, in short sub-steps; returns how far he got. */
  function move(dt, blocked, solids) {
    const x0 = s.x;
    const z0 = s.z;
    let dx = s.vx * dt;
    let dz = s.vz * dt;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / MAX_SUBSTEP));
    dx /= n;
    dz /= n;
    for (let i = 0; i < n; i++) slide(dx, dz, blocked, solids);
    return Math.hypot(s.x - x0, s.z - z0);
  }

  /**
   * One step. intent: { x, z, run } with x, z a direction (any length; 0, 0 to stop). blocked(x, z): true where he
   * cannot stand. solids (optional, core/colliders.js): which way is out of a thing, so he slides round it. Returns
   * how far he moved.
   */
  function step(dt, intent, blocked, solids = null) {
    const moved = walk.rides ? ride(dt, intent, blocked, solids) : onFoot(dt, intent, blocked, solids);
    fly(dt);
    return moved;
  }

  /** Jump, if this way of getting about can and he is on the ground. Returns true if he left it. */
  function jump() {
    const J = walk.jump;
    if (!J || s.air > 0 || s.y > 0) return false;
    // up at v, down by g: at the top v²/2g = height, back down after 2v/g = time
    const g = (8 * J.height) / (J.time * J.time);
    s.vy = (g * J.time) / 2;
    s.air = 1e-6;
    return true;
  }

  /** In the air: up, then down, landing on the ground. */
  function fly(dt) {
    if (!s.air) return;
    const J = walk.jump;
    const g = J ? (8 * J.height) / (J.time * J.time) : 30;
    s.vy -= g * dt;
    s.y += s.vy * dt;
    s.air = J ? Math.min(1, s.air + dt / J.time) : 1;
    if (s.y <= 0) { s.y = 0; s.vy = 0; s.air = 0; }
  }

  function onFoot(dt, intent, blocked, solids) {
    const il = Math.hypot(intent.x, intent.z);
    const wx = il ? intent.x / il : 0;
    const wz = il ? intent.z / il : 0;
    s.maxSpeed = walk.speed * (intent.run ? walk.runFactor : 1);
    // velocity: a constant-rate approach to the wanted one
    const dvx = wx * s.maxSpeed - s.vx;
    const dvz = wz * s.maxSpeed - s.vz;
    const dvl = Math.hypot(dvx, dvz);
    const maxDv = walk.accel * dt;
    if (dvl <= maxDv) { s.vx = wx * s.maxSpeed; s.vz = wz * s.maxSpeed; } else { s.vx += (dvx / dvl) * maxDv; s.vz += (dvz / dvl) * maxDv; }
    // heading: toward the input (or the remaining velocity while coasting), smoothed
    const sp = Math.hypot(s.vx, s.vz);
    if (il || sp > 0.05) {
      const want = il ? Math.atan2(wx, wz) : Math.atan2(s.vx, s.vz);
      s.heading = wrap(s.heading + wrap(want - s.heading) * (1 - Math.exp(-walk.turn * dt)));
    }
    const moved = move(dt, blocked, solids);
    if (dt > 0 && moved < sp * dt * 0.98) {
      // keep only what was allowed, but not less than the push he gives: sliding round a trunk he keeps his pace
      const k = moved / (sp * dt || 1);
      s.vx *= Math.max(k, 0.6);
      s.vz *= Math.max(k, 0.6);
      if (moved < 1e-4) { s.vx = 0; s.vz = 0; }
    }
    s.speed = Math.hypot(s.vx, s.vz);
    return moved;
  }

  /** A bike: speed along the heading; the bars turn toward where he wants to go. */
  function ride(dt, intent, blocked, solids) {
    const R = walk;
    const il = Math.min(1, Math.hypot(intent.x, intent.z));
    s.maxSpeed = R.speed * (intent.run ? R.runFactor : 1);
    let v = s.speed;
    let wantSteer = 0;
    s.pedalling = false;
    if (il > 0.05) {
      const diff = wrap(Math.atan2(intent.x, intent.z) - s.heading);
      wantSteer = clamp(diff * 1.4, R.maxSteer);
      if (Math.abs(diff) < 2.3) {
        // pedal; easier into a sharp turn
        const target = s.maxSpeed * il * (1 - 0.45 * Math.min(1, Math.abs(diff) / 1.6));
        if (v < target) { v = Math.min(target, v + R.accel * dt); s.pedalling = true; } else v = Math.max(target, v - R.brake * 0.4 * dt);
      } else v = Math.max(0.6, v - R.brake * dt); // he wants to go back: brake hard, then round
      // slow, he walks the bike round where he wants to go
      if (v < 1.2) s.heading = wrap(s.heading + clamp(diff, R.slowTurn * dt * (1 - v / 1.2)));
    } else v = Math.max(0, v - R.brake * 0.5 * dt); // let go: he brakes to a stop
    s.steer += clamp(wantSteer - s.steer, R.steerRate * dt);
    s.heading = wrap(s.heading + (v * Math.tan(s.steer) / R.turnBase) * dt);
    s.vx = Math.sin(s.heading) * v;
    s.vz = Math.cos(s.heading) * v;
    const [x0, z0] = [s.x, s.z];
    const moved = move(dt, blocked, solids);
    if (dt > 0 && moved < v * dt * 0.98) {
      // turned aside (round a trunk, along a car): the bike points the way it went, and loses a little speed
      if (moved > 1e-4) {
        s.heading = wrap(s.heading + wrap(Math.atan2(s.x - x0, s.z - z0) - s.heading) * 0.6);
        v = Math.min(v, Math.max(moved / dt, v * 0.8));
      } else v = 0; // head on into a wall: stopped
    }
    s.speed = v;
    s.vx = Math.sin(s.heading) * v;
    s.vz = Math.cos(s.heading) * v;
    s.rolled += moved;
    const lean = R.leans ? -Math.atan((v * v * Math.tan(s.steer)) / (R.turnBase * 60)) : 0;
    s.lean += (clamp(lean, 0.22) - s.lean) * Math.min(1, dt * 5);
    return moved;
  }

  /** Put him at (x, z), standing still, on the ground. */
  function place(x, z, heading = s.heading) {
    Object.assign(s, { x, z, y: 0, vy: 0, air: 0, heading, vx: 0, vz: 0, speed: 0, steer: 0, lean: 0 });
  }

  /** Get about another way (config.js MOVE_MODES: its numbers), keeping where he is and the way he faces. */
  function setMode(id, numbers) {
    walk = numbers;
    s.mode = id;
    Object.assign(s, { y: 0, vy: 0, air: 0 });
    s.steer = 0;
    s.lean = 0;
    s.speed = 0;
    s.vx = 0;
    s.vz = 0;
  }

  /**
   * Put him in a pose the game works out (an activity: core/activities.js), keeping the velocity he shows, so a style
   * animates him as moving. { x, z, y, heading }.
   */
  function pose(p, dt) {
    if (dt > 0) { s.vx = (p.x - s.x) / dt; s.vz = (p.z - s.z) / dt; }
    Object.assign(s, { x: p.x, z: p.z, y: p.y, heading: p.heading, speed: Math.hypot(s.vx, s.vz) });
  }

  return { state: s, step, place, pose, setMode, jump };
}
