/**
 * Small helpers shared by the on-screen overlays (styles in src/styles.css).
 * Overlays are left out in capture mode (?capture) so review screenshots show only the scene; ?capture&hud keeps them.
 */
export const isCaptureMode = () => { const q = new URLSearchParams(location.search); return q.has('capture') && !q.has('hud'); };
/**
 * The detach an overlay's attach function returns: unsubscribes its hooks (game.onFrame, onZoom, onLang... each returns
 * its unsubscribe) and takes its elements off the page. attachX() → detach(); detach() → as if never attached.
 */
export const detacher = (nodes, offs) => () => { for (const off of offs) off?.(); for (const n of nodes) n.remove(); };
export const NOTHING_TO_DETACH = () => {};

/** ?debug (or a capture): the game, style and round are put on window for the console (window.__game, __style, __round). */
export const isDebug = () => { const q = new URLSearchParams(location.search); return q.has('debug') || q.has('capture'); };

/** A fixed overlay element with this class, added to the page; toggle its `visible` class to fade it in and out. */
export function createOverlay(className) {
  const el = document.createElement('div');
  el.className = className;
  document.body.appendChild(el);
  return el;
}
