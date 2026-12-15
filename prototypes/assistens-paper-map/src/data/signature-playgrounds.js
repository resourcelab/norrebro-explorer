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
    near: [393.7, 868.4],
    from: 'Wikimedia Commons: PlaneplaygroundNørrebroparken.jpg; monstrum.dk/playground/bermuda-triangle',
    pieces: [
      { kind: 'plane-nose', at: [385.7, 849.4], heading: -2.0 },
      { kind: 'plane-wing', at: [401.7, 846.4], heading: 0.5 },
      { kind: 'plane-tail', at: [412.7, 860.4], heading: 2.3 },
      { kind: 'galleon', at: [394.7, 891.4], heading: 0.15 },
      { kind: 'slide', at: [389.7, 904.4], heading: 0.15 },
    ],
  },
  {
    // Guldberg Byplads: Sjællandsgade, closed to cars, by Guldberg Skole: low hills of sand-coloured rubber with round
    // holes on the asphalt (kept off the ball court in its middle), and a white tent
    id: 'guldberg-byplads',
    name: ['Guldberg Byplads', 'Guldberg Byplads'],
    near: [1098.7, 1083.4],
    from: 'Wikimedia Commons: Guldberg Byplads 01.jpg, Guldberg Byplads 02.jpg',
    pieces: [
      { kind: 'hill', at: [1075.7, 1059.4], heading: 0.85 },
      { kind: 'hill', at: [1082.7, 1070.4], heading: 0.85 },
      { kind: 'hill', at: [1128.7, 1094.4], heading: 0.85 },
      { kind: 'tent', at: [1115.7, 1103.4], heading: 0 },
    ],
  },
  {
    // the playground in Udbygade, off Sjællandsgade: a sand octagon with a red and blue playhouse, a tower with a
    // slide, a basket swing and a spring rider
    id: 'udbygade',
    name: ['Legepladsen i Udbygade', 'The Udbygade playground'],
    near: [1069.7, 1022.4],
    from: 'Wikimedia Commons: Legepladsen i Udbygade.jpg',
    pieces: [
      { kind: 'sandpit', at: [1064.7, 1025.4], heading: 0.3 },
      { kind: 'playhouse', at: [1055.7, 1033.4], heading: 0.3 },
      { kind: 'slide', at: [1072.7, 1016.4], heading: 0.3 },
      { kind: 'basketswing', at: [1080.7, 1010.4], heading: 0.3 },
      { kind: 'springy', at: [1069.7, 1028.4], heading: 0.3 },
    ],
  },
];
