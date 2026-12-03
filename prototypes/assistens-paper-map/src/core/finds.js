/**
 * The play places a player has found (core/map/play-places.js): a set of place ids. Pure: the overlay that shows the
 * finds keeps them on the device (ui/play-places.js), and a shared game could keep one per player.
 *
 *   const finds = createFinds(savedIds);
 *   finds.add(id)        true the first time (a new find), false after
 *   finds.has(id), finds.ids (an array, for saving), finds.count(places, kind?)  how many of these places are found
 */
export function createFinds(ids = []) {
  const found = new Set(ids.filter((id) => typeof id === 'string'));
  return {
    add(id) { if (found.has(id)) return false; found.add(id); return true; },
    has: (id) => found.has(id),
    get ids() { return [...found]; },
    count: (places, kind = null) => places.filter((p) => (!kind || p.kind === kind) && found.has(p.id)).length,
  };
}
