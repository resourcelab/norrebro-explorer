/**
 * A bike's sounds, quiet like the footsteps (world/footsteps.js), through the harness's sound engine (H.sound): two
 * rings of the bell when he gets on, and the soft ticking of the freewheel while he coasts (none while he pedals or
 * stands). Synthesised once, here: no sound files.
 */
const TICKS_PER_UNIT = 7; // freewheel clicks per unit rolled
const BELL_LEVEL = 0.05;
const TICK_LEVEL = 0.018;

/** A mono buffer of `seconds`, filled by fn(t) (seconds) -> sample. */
function synth(ctx, seconds, fn) {
  const n = Math.ceil(seconds * ctx.sampleRate);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / ctx.sampleRate);
  return out;
}

/** Two dings of a little handlebar bell: a few inharmonic partials, each dying away. */
function bellBuffer(ctx) {
  const partials = [[2380, 1, 7], [3540, 0.5, 11], [5930, 0.22, 16], [8120, 0.08, 24]];
  const ding = (t) => (t < 0 ? 0 : partials.reduce((s, [f, a, d]) => s + a * Math.sin(2 * Math.PI * f * t) * Math.exp(-d * t), 0) * Math.min(1, t * 900));
  return synth(ctx, 0.9, (t) => 0.4 * (ding(t) + 0.85 * ding(t - 0.17)));
}

/** One click of the freewheel's pawl: a few milliseconds of bright noise. */
function tickBuffer(ctx) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  let last = 0;
  return synth(ctx, 0.006, (t) => { const x = rnd(); const hp = x - last; last = x; return hp * Math.exp(-t * 900); });
}

/** @param on () -> whether sound is on (the sound button) */
export function createBikeSounds(H, game, on = () => true) {
  let bell = null;
  let tick = null;
  let riding = null;
  let rolled = 0;
  let clicks = 0;
  H.onStep(() => {
    const s = H.sound;
    const h = game.state.hero;
    const now = game.state.riding?.bike ?? null;
    const gotOn = now && now !== riding;
    riding = now;
    if (!s?.ctx || s.muted || s.ctx.state !== 'running' || !on()) { rolled = h.rolled ?? 0; return; }
    bell ??= bellBuffer(s.ctx);
    tick ??= tickBuffer(s.ctx);
    if (gotOn) s._play(bell, BELL_LEVEL, 0, s.ctx.currentTime + 0.01);
    const moved = (h.rolled ?? 0) - rolled;
    rolled = h.rolled ?? 0;
    if (!riding || h.pedalling || h.speed < 0.4) { clicks = 0; return; }
    clicks += moved * TICKS_PER_UNIT;
    // the clicks due this frame, spread over it
    for (let k = 0; clicks >= 1 && k < 6; k++, clicks--) s._play(tick, TICK_LEVEL, 0, s.ctx.currentTime + 0.004 + k * 0.012);
  });
}
