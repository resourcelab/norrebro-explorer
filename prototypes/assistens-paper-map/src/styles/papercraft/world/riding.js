/**
 * The walker on a bike (core/rides.js): while game.state.riding is set, the bike's paper model (pieces/bikes3d.js)
 * rides under him in his own popup, he sits on its saddle with his feet on the pedals and his hands on the bars, the
 * wheels roll as far as he goes, the pedals turn while he pedals (and stop while he freewheels), the front steers as
 * the bars do (hero.steer) and a town bike leans into its turns (hero.lean). Off the bike, he walks as before.
 *
 *   const riding = createRiding(H, game, { inner, doll: () => doll, stride: (fn) => ... });
 *   riding.update(dt)  every frame, after the game's step
 */
import { createBikes3d } from '../pieces/bikes3d.js';
import { scaleOf } from '../settings.js';

const S_WALKER = scaleOf('walker'); // units per model unit (the bikes are built in the walker's own units)

/**
 * @param H the harness
 * @param game from core/game.js
 * @param o { inner: the group inside his popup that holds his doll (leans with the bike), doll(): his doll now,
 *   setStride(fn | null): the stride the harness animates him by (null: his walk) }
 */
export function createRiding(H, game, { inner, doll, setStride }) {
  const models = new Map(); // bike kind -> its model, made the first time he rides one
  const make = createBikes3d(H);
  let on = null; // { kind, model, rolled }

  function getOn(kind) {
    if (!models.has(kind)) models.set(kind, make(kind));
    const model = models.get(kind);
    if (model.userData.stand) model.userData.stand.visible = false; // the kickstand up
    model.rotation.set(0, 0, 0);
    inner.add(model);
    on = { kind, model, rolled: game.state.hero.rolled };
    sit();
    setStride(pedal);
  }
  function getOff() {
    inner.remove(on.model);
    inner.rotation.z = 0;
    const d = doll();
    d.position.set(0, 0, 0);
    const limbs = d.userData.limbs;
    if (limbs) for (const l of [...limbs.legs, ...limbs.arms]) l.rotation.x = 0;
    on = null;
    setStride(null);
  }
  /** His hips on the saddle (the doll's hips are 0.95 of his size above its feet). */
  function sit() {
    const d = doll();
    const [sx, sy, sz] = on.model.userData.saddle;
    d.position.set(sx, sy - 0.95 * (d.userData.limbs?.size ?? 1), sz + 0.06);
  }
  /** His legs on the pedals, his hands on the bars. */
  function pedal() {
    if (!on) return;
    const limbs = doll().userData.limbs;
    if (!limbs) return;
    const c = on.model.userData.crank.rotation.x;
    limbs.legs[0].rotation.x = -0.62 + Math.sin(c) * 0.32;
    limbs.legs[1].rotation.x = -0.62 - Math.sin(c) * 0.32;
    limbs.arms[0].rotation.x = limbs.arms[1].rotation.x = -1.05;
    limbs.body.position.y = 0;
  }

  return {
    update(dt) {
      const want = game.state.riding?.bike ?? null;
      if ((on?.kind ?? null) !== want) {
        if (on) getOff();
        if (want) getOn(want);
      }
      if (!on) return;
      const h = game.state.hero;
      const u = on.model.userData;
      const moved = h.rolled - on.rolled;
      on.rolled = h.rolled;
      const roll = moved / S_WALKER; // model units
      for (const w of u.wheels) w.userData.spin.rotation.x += roll / w.userData.r;
      if (h.pedalling) u.crank.rotation.x += Math.max(roll * 0.45, dt * 2);
      u.steer.rotation.y = h.steer;
      inner.rotation.z = h.lean;
      pedal();
    },
    /** Someone else chosen while he rides: put the new doll on the saddle. */
    reseat() { if (on) { sit(); pedal(); } },
    get riding() { return on?.kind ?? null; },
  };
}
