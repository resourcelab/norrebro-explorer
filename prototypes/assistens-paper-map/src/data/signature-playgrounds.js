/**
 * The neighbourhood's own playgrounds: the ones with something no other playground has, laid out by hand from photos,
 * so a child who knows them knows them in the game. Hand-kept data, no logic: core/plan/play.js puts each piece where
 * it says, instead of the filler equipment, inside the mapped playground that holds `near`; equipment OpenStreetMap
 * maps there still stands, unless a piece here stands on it.
 *
 * Positions in metres in the world frame (src/core/geo.js: from the imported area's north-west corner, x east,
 * z south), headings like the walker's (0 faces south, π/2 east: the way the model's front points). They are read off
 * photos against the mapped outline, so they are right to a few metres, not to the centimetre: correct them on site.
 *
 * Each: { id, name, near: [x, z], from (the photos), pieces: [{ kind, at: [x, z], heading }] }, kind being one of the
 * playground equipment kinds (core/solid.js SOLID.kit).
 */
export const SIGNATURE_PLAYGROUNDS = [
  {
    // Nørrebroparken's "Bermuda Triangle" (MONSTRUM): a plane that crashed in three pieces, which you climb into and
    // balance along, and a shipwrecked galleon with a slide down its back
    id: 'bermuda-triangle',
    name: ['Bermudatrekanten', 'The Bermuda Triangle'],
    near: [80, 205],
    from: 'Wikimedia Commons: PlaneplaygroundNørrebroparken.jpg; monstrum.dk/playground/bermuda-triangle',
    pieces: [
      { kind: 'plane-nose', at: [72, 186], heading: -2.0 },
      { kind: 'plane-wing', at: [88, 183], heading: 0.5 },
      { kind: 'plane-tail', at: [99, 197], heading: 2.3 },
      { kind: 'galleon', at: [81, 228], heading: 0.15 },
      { kind: 'slide', at: [76, 241], heading: 0.15 },
    ],
  },
  {
    // Guldberg Byplads: Sjællandsgade, closed to cars, by Guldberg Skole: low hills of sand-coloured rubber with round
    // holes on the asphalt (kept off the ball court in its middle), and a white tent
    id: 'guldberg-byplads',
    name: ['Guldberg Byplads', 'Guldberg Byplads'],
    near: [785, 420],
    from: 'Wikimedia Commons: Guldberg Byplads 01.jpg, Guldberg Byplads 02.jpg',
    pieces: [
      { kind: 'hill', at: [762, 396], heading: 0.85 },
      { kind: 'hill', at: [769, 407], heading: 0.85 },
      { kind: 'hill', at: [815, 431], heading: 0.85 },
      { kind: 'tent', at: [802, 440], heading: 0 },
    ],
  },
  {
    // the playground in Udbygade, off Sjællandsgade: a sand octagon with a red and blue playhouse, a tower with a
    // slide, a basket swing and a spring rider
    id: 'udbygade',
    name: ['Legepladsen i Udbygade', 'The Udbygade playground'],
    near: [756, 359],
    from: 'Wikimedia Commons: Legepladsen i Udbygade.jpg',
    pieces: [
      { kind: 'sandpit', at: [751, 362], heading: 0.3 },
      { kind: 'playhouse', at: [742, 370], heading: 0.3 },
      { kind: 'slide', at: [759, 353], heading: 0.3 },
      { kind: 'basketswing', at: [767, 347], heading: 0.3 },
      { kind: 'springy', at: [756, 365], heading: 0.3 },
    ],
  },
];
