/**
 * The neighbourhoods you can play in: each one's play area and where the walker starts, in metres in the world frame
 * (src/core/geo.js: from the imported area's north-west corner, x east, z south). Hand-kept data, no logic; config.js
 * turns an entry into units (areaOf). The packed world (npm run pack-world) must cover a neighbourhood's play area.
 *
 * To add a neighbourhood: an entry here (its play area inside the packed world, a start on a pavement outside any site
 * like the cemetery), then open the game with ?area=<id>.
 */
// playArea: { x0, z0, x1, z1, without? } in metres: a rectangle, less any rectangles in `without`
export const NEIGHBOURHOODS = {
  assistens: {
    id: 'assistens',
    name: 'Indre Nørrebro',
    en: 'Inner Nørrebro',
    // Assistens Kirkegård and the streets round it, south-east down Nørrebrogade to the lakes (Peblinge Sø, Sortedams
    // Sø, Dronning Louises Bro): Blågårds Plads, Ravnsborggade, Elmegade, Sankt Hans Torv; and north-west the whole of
    // Nørrebroparken and Den Grønne Sti up through Superkilen past its octopus playground. About 1780 × 1870 m: the
    // packed world less a margin all round (its edge streets reached only from outside)
    playArea: { x0: 60, z0: 60, x1: 1843.7, z1: 1928.4 },
    // the pavement on Kapelvej by the cemetery's chapel gate: a street, not inside the cemetery
    start: [1071.7, 1451.4],
    startName: { da: 'Kapelvej', en: 'Kapelvej' },
  },
};

export const DEFAULT_NEIGHBOURHOOD = 'assistens';
