/**
 * The neighbourhoods you can play in: each one's play area and where the walker starts, in metres in the world frame
 * (src/core/geo.js: from the imported area's north-west corner, x east, z south). Hand-kept data, no logic; config.js
 * turns an entry into units (areaOf). The packed world (npm run pack-world) must cover a neighbourhood's play area.
 *
 * To add a neighbourhood: an entry here (its play area inside the packed world, a start on a pavement outside any site
 * like the cemetery), then open the game with ?area=<id>.
 */
export const NEIGHBOURHOODS = {
  assistens: {
    id: 'assistens',
    name: 'Indre Nørrebro',
    en: 'Inner Nørrebro',
    // Assistens Kirkegård and the streets round it, south-east down Nørrebrogade to the lakes (Peblinge Sø, Sortedams
    // Sø, Dronning Louises Bro): Blågårds Plads, Ravnsborggade, Elmegade, Sankt Hans Torv. About 1390 × 1050 m
    playArea: { x0: 138, z0: 213, x1: 1530, z1: 1265 },
    // the pavement on Kapelvej by the cemetery's chapel gate: a street, not inside the cemetery
    start: [759.2, 788.3],
    startName: { da: 'Kapelvej', en: 'Kapelvej' },
  },
};

export const DEFAULT_NEIGHBOURHOOD = 'assistens';
