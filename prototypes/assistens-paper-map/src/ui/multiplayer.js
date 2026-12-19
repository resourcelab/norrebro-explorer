/**
 * A small paper chip for public rooms: how many are walking, which room, solo / online, a name, and a link to share.
 * Hidden in capture mode. Fits a 390 px phone: the chip stays one line; the panel opens under it.
 */
import { createOverlay, isCaptureMode, detacher, NOTHING_TO_DETACH } from './overlay.js';
import { t, onLang } from './lang.js';
import { savedName, cleanName } from '../net/room.js';

export function attachMultiplayer(session, roomUi = null) {
  if (isCaptureMode() || !session) return NOTHING_TO_DETACH;
  const wrap = createOverlay('mp-chip visible');
  wrap.setAttribute('role', 'group');
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'mp-chip-btn';
  const panel = document.createElement('div');
  panel.className = 'mp-panel';
  panel.hidden = true;

  const name = document.createElement('input');
  name.type = 'text';
  name.maxLength = 24;
  name.autocomplete = 'nickname';
  name.value = savedName();
  const solo = document.createElement('button');
  solo.type = 'button';
  const share = document.createElement('button');
  share.type = 'button';
  const roomLine = document.createElement('p');
  roomLine.className = 'mp-room';

  const stop = (e) => e.stopPropagation();
  wrap.addEventListener('pointerdown', stop);
  wrap.addEventListener('click', stop);

  const paint = () => {
    const n = session.online ? session.count : 0;
    if (session.solo || !session.online) chip.textContent = t('Alene', 'Solo');
    else chip.textContent = t(`${n} ude`, `${n} online`);
    chip.title = session.room ? t(`Rum ${session.room}`, `Room ${session.room}`) : t('Alene', 'Solo');
    roomLine.textContent = session.room
      ? t(`Rum ${session.room} · ${session.count} spillere`, `Room ${session.room} · ${session.count} players`)
      : t('Ingen forbindelse · du går alene', 'No connection · walking solo');
    solo.textContent = session.solo || !session.online ? t('Gå online', 'Go online') : t('Gå alene', 'Walk solo');
    share.textContent = t('Kopiér link', 'Copy link');
    share.disabled = !session.room;
    name.placeholder = t('Dit navn', 'Your name');
    name.setAttribute('aria-label', t('Dit navn', 'Your name'));
  };

  chip.addEventListener('click', () => { panel.hidden = !panel.hidden; });
  name.addEventListener('change', () => session.setName(cleanName(name.value, t('Vandrer', 'Walker'))));
  solo.addEventListener('click', () => session.setSolo(!(session.solo || !session.online)));
  share.addEventListener('click', async () => {
    const url = session.shareUrl();
    if (!url) return;
    try { await navigator.clipboard.writeText(url); share.textContent = t('Kopieret', 'Copied'); } catch { prompt(t('Link til rummet', 'Room link'), url); }
  });

  panel.append(roomLine, name, solo, share);
  wrap.append(chip, panel);
  const offLang = onLang(paint);
  paint();
  if (roomUi) roomUi.paint = paint;
  return detacher([wrap], [offLang]);
}
