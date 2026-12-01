/**
 * During a walk: the card in the corner (home's name, the stars still to win, the time, Peek, Arrow and Stop), the
 * arrow toward home, a first tip, and short nudges: cross at the zebra crossing, home is near. Stop asks first, and
 * says what it does.
 */
import { createOverlay, detacher } from '../overlay.js';
import { el, button, clock, stars } from './dom.js';
import { t, onLang } from '../lang.js';

const TIP_SECONDS = 6; // the first tip at the start of a walk
const NEAR_HOME = 8; // units: "almost home"

/** @param onStopped () after the walker has chosen to stop. @returns detach() */
export function attachHud(game, round, { onStopped }) {
  const hud = createOverlay('round-hud');
  const arrow = createOverlay('round-arrow');
  arrow.innerHTML = '<svg viewBox="0 0 100 60" width="110" height="66"><path d="M4 22 H62 V6 L96 30 L62 54 V38 H4 Z" fill="#d6452f" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>';
  const nudge = createOverlay('round-nudge');

  const homeLine = el('div', 'home');
  const starLine = el('div', 'stars');
  const timeLine = el('div', 'time');
  const peekBtn = button('', '', () => round.peek());
  const arrowBtn = button('', '', () => round.arrow());
  const stopBtn = button('quiet', '■ Stop', () => confirmStop(true));
  const buttons = el('div', 'buttons');
  buttons.append(peekBtn, arrowBtn, stopBtn);
  const ask = el('div', 'ask');
  ask.hidden = true;
  const askText = el('p');
  const keepGoing = button('', '', () => confirmStop(false));
  const askRow = el('div', 'buttons');
  askRow.append(keepGoing, button('stop', 'Stop', () => { confirmStop(false); round.stop(); onStopped(); }));
  ask.append(askText, askRow);
  const words = () => {
    askText.textContent = t('Stoppe turen? Du får ingen stjerner.', 'Stop this walk? You get no stars.');
    keepGoing.textContent = t('Fortsæt', 'Keep going');
  };
  words();
  const offLang = onLang(words);
  hud.append(homeLine, starLine, timeLine, buttons, ask);
  function confirmStop(on) { ask.hidden = !on; buttons.hidden = on; }

  let startedAt = null;
  const off = game.onFrame((state) => {
    const r = state.round;
    const walking = Boolean(r) && r.status === 'walking';
    hud.classList.toggle('visible', walking);
    document.body.classList.toggle('round-no-map', walking && !r.level.minimap);
    document.body.classList.toggle('round-on', walking); // the free zoom button gives way to Peek
    if (!walking) { arrow.classList.remove('visible'); nudge.classList.remove('visible'); startedAt = null; confirmStop(false); return; }
    startedAt ??= state.time;
    homeLine.textContent = `🏠 ${t(r.home.name, r.home.en)}`;
    starLine.textContent = `${stars(Math.max(1, 3 - r.peeksUsed - r.arrowsUsed))} ${t('at vinde', 'to win')}`;
    timeLine.textContent = `⏱ ${clock(r.time)}`;
    peekBtn.textContent = `🗺 ${t('Kig', 'Peek')} (${r.peeksLeft})`;
    peekBtn.title = t('Se kortet i 4 sekunder (koster en stjerne)', 'See the map for 4 seconds (costs a star)');
    peekBtn.disabled = r.peeksLeft <= 0;
    arrowBtn.textContent = `➜ ${t('Pil', 'Arrow')} (${r.arrowsLeft})`;
    arrowBtn.title = t('En pil peger hjem i 4 sekunder (koster en stjerne)', 'An arrow points home for 4 seconds (costs a star)');
    arrowBtn.disabled = r.arrowsLeft <= 0;
    arrowBtn.hidden = r.level.arrows === 0;

    // the arrow toward home, turned with the camera: screen up is the way the camera looks
    const on = state.time < r.arrowUntil;
    arrow.classList.toggle('visible', on);
    if (on) {
      const yaw = (state.view.yaw * Math.PI) / 180;
      const [dx, dz] = [r.home.x - state.hero.x, r.home.z - state.hero.z];
      const ahead = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
      const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      arrow.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(right, ahead) - Math.PI / 2}rad) translateX(95px)`;
    }

    // one nudge at a time: the first tip, crossing badly, almost home
    const near = Math.hypot(r.home.x - state.hero.x, r.home.z - state.hero.z) < NEAR_HOME;
    const text = state.time - r.lastJaywalk < 3.5 ? t('Gå over ved fodgængerovergangen', 'Cross at the zebra crossing')
      : state.time - startedAt < TIP_SECONDS ? `${r.home.address ? t('Gå hjem', 'Walk home') : `${t('Gå hjem til', 'Walk home to')} ${t(r.home.name, r.home.en)}`}${r.level.minimap ? t(': 🏠 er på kortet', ': 🏠 is on the map') : ''}`
        : near ? t('Du er næsten hjemme!', 'Almost home!') : '';
    if (text && nudge.textContent !== text) nudge.textContent = text;
    nudge.classList.toggle('visible', Boolean(text));
  });
  return detacher([hud, arrow, nudge], [off, offLang]);
}
