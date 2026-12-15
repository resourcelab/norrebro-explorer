/**
 * Walkers on bikes (core/rides.js). A seat puts a bike's paper model (pieces/bikes3d.js) under a walker in his own
 * popup: he sits on its saddle with his feet on the pedals and his hands on the bars, the wheels roll as far as he
 * goes, the pedals turn while he pedals (and stop while he freewheels), the front steers and a town bike leans into
 * its turns. Off the bike, he walks as before.
 *
 *   createSeat(make, { inner, doll, setStride })   any walker: yours, or another player's
 *   createRiding(H, game, { inner, doll, setStride })   yours, from game.state (riding, and the hero's steer, lean,
 *                                                       how far the wheels rolled, whether he pedals)
 */
import { createBikes3d } from '../pieces/bikes3d.js';
import { scaleOf } from '../settings.js';

const S_WALKER = scaleOf('walker'); // units per model unit (the bikes are built in the walker's own units)

/**
 * A seat on a bike for one walker.
 * @param make createBikes3d(H): kind -> a new model
 * @param o { inner: the group inside his popup that holds his doll (leans with the bike), doll(): his doll now,
 *   setStride(fn | null): the stride the harness animates him by (null: his walk; omit for a walker you pose yourself) }
 */
export function createSeat(make, { inner, doll, setStride = () => {} }) {
  const models = new Map(); // bike kind -> its model, made the first time he rides one
  let on = null; // { kind, model }

  function getOn(kind) {
    if (!models.has(kind)) models.set(kind, make(kind));
    const model = models.get(kind);
    if (model.userData.stand) model.userData.stand.visible = false; // the kickstand up
    model.rotation.set(0, 0, 0);
    inner.add(model);
    on = { kind, model };
    sit();
    setStride(pedal);
  }
  function getOff() {
    inner.remove(on.model);
    inner.rotation.z = 0;
    inner.rotation.x = 0;
    inner.position.y = 0;
    const d = doll();
    d.position.set(0, 0, 0);
    const limbs = d.userData.limbs;
    if (d.userData.rest) d.userData.rest();
    else if (limbs) for (const l of [...limbs.legs, ...limbs.arms]) l.rotation.x = 0;
    on = null;
    setStride(null);
  }
  /** His hips on the saddle (the paper doll's hips are 0.95 of his size above its feet; a 3D one says: limbs.seat). */
  function sit() {
    const d = doll();
    const [sx, sy, sz] = on.model.userData.saddle;
    const L = d.userData.limbs;
    d.position.set(sx, sy - (L?.seat ?? 0.95) * (L?.size ?? 1), sz + 0.06);
  }
  /** His legs on the pedals, his hands on the bars. */
  function pedal() {
    if (!on) return;
    const d = doll();
    const limbs = d.userData.limbs;
    if (!limbs) return;
    const c = on.model.userData.crank.rotation.x;
    if (d.userData.ride) { d.userData.ride(c); return; } // a 3D person sits and pedals in his own way
    limbs.legs[0].rotation.x = -0.62 + Math.sin(c) * 0.32;
    limbs.legs[1].rotation.x = -0.62 - Math.sin(c) * 0.32;
    limbs.arms[0].rotation.x = limbs.arms[1].rotation.x = -1.05;
    limbs.body.position.y = 0;
  }

  return {
    /** On a bike of this kind (src/assets/bikes.js BIKES), or off (null). */
    set(kind) {
      if ((on?.kind ?? null) === kind) return;
      if (on) getOff();
      if (kind) getOn(kind);
    },
    /**
     * One frame on the bike: { moved (units), pedalling, steer, lean (radians), dt, air }. air (0..1 through a hop, 0
     * on the ground): the front comes up first and the bike levels out to land on both wheels.
     */
    ride({ moved, pedalling, steer, lean, dt, air = 0 }) {
      if (!on) return;
      const u = on.model.userData;
      const roll = moved / S_WALKER; // model units
      for (const w of u.wheels) w.userData.spin.rotation.x += roll / w.userData.r;
      if (pedalling) u.crank.rotation.x += Math.max(roll * 0.45, dt * 2);
      u.steer.rotation.y = steer;
      if (u.handlebar) u.handlebar.rotation.y = steer; // a long john's bars, linked to the fork by its rod
      inner.rotation.z = lean;
      // the nose up about the back wheel (raised as it turns, so the back tyre stays where it was)
      const pitch = air > 0 ? 0.32 * Math.sin(Math.PI * Math.min(1, air * 1.5)) * (1 - air * 0.5) : 0;
      inner.rotation.x = -pitch;
      inner.position.y = Math.sin(pitch) * ((u.wheelbase ?? 1.5) / 2);
      pedal();
    },
    /** Someone else chosen while he rides: put the new doll on the saddle. */
    reseat() { if (on) { sit(); pedal(); } },
    get kind() { return on?.kind ?? null; },
  };
}

/** Your walker's seat, kept in step with game.state every frame. */
export function createRiding(H, game, o) {
  const seat = createSeat(createBikes3d(H), o);
  let rolled = game.state.hero.rolled;
  return {
    update(dt) {
      seat.set(game.state.riding?.bike ?? null);
      const h = game.state.hero;
      const moved = h.rolled - rolled;
      rolled = h.rolled;
      seat.ride({ moved, pedalling: h.pedalling, steer: h.steer, lean: h.lean, dt, air: h.air });
    },
    reseat: () => seat.reseat(),
    get riding() { return seat.kind; },
  };
}
