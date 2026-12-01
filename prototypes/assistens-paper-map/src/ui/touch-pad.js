/**
 * Touch walking: a thumb pad at the bottom centre (a virtual joystick). Push the knob the way you want to go,
 * as seen on the screen (it turns with the camera); push it to the rim to run. Dragging anywhere else on the scene
 * still looks around. It is always there: on a touch screen for a thumb, on a computer to steer with the mouse
 * (hold the button down on the knob and drag), beside the arrow keys and WASD.
 * It feeds the same walking intent as the keyboard: game.input.setStick(x, z, run).
 */
import { createOverlay, isCaptureMode, detacher, NOTHING_TO_DETACH } from './overlay.js';
import { t, onLang } from './lang.js';

const RADIUS = 56; // px the knob can travel from the centre
const DEAD = 0.15; // share of the radius that is still standing
const RUN = 0.9; // pushed this far out: running

export function attachTouchPad(game) {
  if (isCaptureMode() || !game.input.setStick) return NOTHING_TO_DETACH;
  const pad = createOverlay('touch-pad');
  const knob = document.createElement('div');
  knob.className = 'knob';
  pad.appendChild(knob);
  const label = () => pad.setAttribute('aria-label', t('Gå: skub knappen', 'Walk: push the knob'));
  label();
  const offLang = onLang(label);
  // shown on every screen: a finger or the mouse can steer with it (the keys still work too)
  pad.classList.add('visible');
  document.body.classList.add('touch');

  let id = null;
  let push = [0, 0]; // the knob, as a share of RADIUS: x right, y down on the screen
  const centre = () => { const r = pad.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const move = (e) => {
    const [cx, cy] = centre();
    let [dx, dy] = [(e.clientX - cx) / RADIUS, (e.clientY - cy) / RADIUS];
    const L = Math.hypot(dx, dy);
    if (L > 1) [dx, dy] = [dx / L, dy / L];
    push = [dx, dy];
    knob.style.transform = `translate(${dx * RADIUS}px, ${dy * RADIUS}px)`;
  };
  const release = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    push = [0, 0];
    knob.style.transform = '';
    pad.classList.remove('held');
  };
  pad.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    id = e.pointerId;
    pad.setPointerCapture(id);
    pad.classList.add('held');
    move(e);
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);

  // every frame: the knob's screen direction turned into the world, by the camera's turn (screen up = the way it looks)
  const off = game.onFrame((state) => {
    const [dx, dy] = push;
    const L = Math.hypot(dx, dy);
    if (L < DEAD) { game.input.setStick(0, 0, false); return; }
    const yaw = ((state.view.yaw ?? 0) * Math.PI) / 180;
    const ahead = -dy;
    const right = dx;
    const x = -ahead * Math.sin(yaw) + right * Math.cos(yaw);
    const z = -ahead * Math.cos(yaw) - right * Math.sin(yaw);
    game.input.setStick(x, z, L >= RUN);
  });
  return detacher([pad], [off, offLang, () => game.input.setStick(0, 0, false)]);
}
