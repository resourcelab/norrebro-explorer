/**
 * Input: the keyboard (arrows or WASD to walk, Shift to run, Z to switch zoom, E to have a go on a swing or slide or get on a bike, Space to jump) turned into an intent the game reads
 * each step: { x, z, run } with x east and z south. Physical keys (any layout); all released when the page loses focus.
 * The keys are as seen on the screen: up walks away from the camera, however the style has turned it (yaw).
 * Touch controls (ui/touch-pad.js) feed the same intent through setStick.
 */
const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

/** @param o { onZoom, onAction, onJump, yaw: () => the camera's turn in degrees (game.state.view.yaw) } */
export function createKeyboard({ onZoom, onAction, onJump, yaw = () => 0 } = {}) {
  const down = new Set();
  let run = false;
  let stick = { x: 0, z: 0, run: false }; // a thumb pad's push, already in world directions
  addEventListener('keydown', (e) => {
    run = e.shiftKey;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'KeyZ' && !e.repeat) onZoom?.();
    // E acts, Space jumps (unless a button has the focus: Space presses it), but never while typing (the round's address field)
    const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
    if (!e.repeat && !typing && e.code === 'KeyE') { onAction?.(); e.preventDefault(); }
    if (!typing && e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') { if (!e.repeat) onJump?.(); e.preventDefault(); }
    if (!KEYS[e.code]) return;
    down.add(e.code);
    e.preventDefault();
  });
  addEventListener('keyup', (e) => { run = e.shiftKey; down.delete(e.code); });
  addEventListener('blur', () => down.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) down.clear(); });

  return {
    /** The current intent: { x, z, run }. */
    read() {
      let x = 0;
      let z = 0;
      for (const c of down) { x += KEYS[c][0]; z += KEYS[c][1]; }
      if (!x && !z) return { x: stick.x, z: stick.z, run: stick.run };
      const a = ((yaw() ?? 0) * Math.PI) / 180; // up the screen: the way the camera looks
      return { x: x * Math.cos(a) + z * Math.sin(a), z: -x * Math.sin(a) + z * Math.cos(a), run };
    },
    /** A touch pad's push (x east, z south, any length up to 1) and whether it is pushed to run. */
    setStick(x, z, running = false) { stick = { x, z, run: running }; },
    clear() { down.clear(); stick = { x: 0, z: 0, run: false }; },
  };
}

/** For tests and scripted walks: an intent you set by hand. */
export function createScriptedInput() {
  let intent = { x: 0, z: 0, run: false };
  return { read: () => intent, set: (x, z, run = false) => { intent = { x, z, run }; }, clear() { intent = { x: 0, z: 0, run: false }; } };
}
