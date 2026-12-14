// The shapes of the buildings you steer by: the churches, and the buildings in Assistens Kirkegård. Hand-kept data,
// no logic (the papercraft style folds them: styles/papercraft/pieces/architecture.js).
//
// Each building is a few volumes fitted to its OpenStreetMap footprint (© OpenStreetMap contributors, ODbL), in metres
// in the building's own frame: `at` is the footprint's centroid [longitude, latitude], `axis` the bearing of the
// frame's u axis in degrees (0 = east, 90 = south: the world frame's x and z), v at right angles (u turned 90°
// clockwise seen from above). Plans were read off the footprints; what each building is (its form, walls, roofs,
// tower) is from the sources given. HEIGHTS ARE ESTIMATED from the form and the storeys unless a source gives them.
//
// A volume:
//   hall   rect [u0, u1, v0, v1], wall (eaves height), roof { along: 'u' | 'v', h (ridge above the eaves),
//          ends: 'plain' | 'stepped' (stepped gables) | 'hip', lean: 'v+' | 'v-' (a lean-to, high on that side) },
//          from (base height, default 0); for a measured building also: sides / endSides (the long walls' and the
//          ends' windows: { windows: 'round' | 'pointed' | 'oculus' | 'none', bays, band: [from, to] metres above the
//          base, frieze, niche }), sideFrom (the long walls start this high: a clerestory over aisles), fronts { u0, u1 }
//          (an end and its gable as one front: { portal, rose, side, cross: its height in metres })
//   apse   pts [[u, v], ...] (open polyline: its ends meet a hall's end wall), wall, roof up to `ridge` [u, v, height]
//   tower  rect, wall (top of the masonry), buttresses (stepped corner piers up to this height), top: a list stacked
//          from the masonry up: { kind: 'gables', h } (a pointed gable on each face), { kind: 'spire', h, sides }
//          (a pointed spire), { kind: 'bell', h } (a curved pyramid roof), { kind: 'onion', h, r } (a baroque onion),
//          { kind: 'lantern', h, r } (an open lantern drum), { kind: 'needle', h }
//   fleche at [u, v], base (height it rises from), h, r: a slender spire on the roof ridge (a tagrytter)
//   turret at [u, v], base, size, h: a small square roof lantern with a pointed roof
//   poly   pts [[u, v], ...] (closed), wall, roof { kind: 'pyramid', h }
// Looks: walls 'red-brick' | 'yellow' | 'white'; windows 'pointed' | 'round' | 'none'; roofs 'red-tile' | 'slate' |
// 'copper' | 'black-felt'; spires and onions 'copper'.
// `source` marks a shape checked against the city's building data and photos (tools/buildings, docs/building-data.md).

export const BUILDING_SHAPES = {
  // Hermann Baagøe Storck, 1887-90 (lex.dk "Hellig Kors Kirke"): a cross church with a long nave and chancel in one,
  // a three-sided chancel, transepts with a tall slender flèche over the crossing, and a tall tower with stepped corner
  // buttresses, four pointed gables and an eight-sided copper spire; entrance in the tower toward Kapelvej. Red brick,
  // red tile roofs, tall pointed windows, round rose windows.
  'hellig-kors': {
    name: 'Hellig Kors Kirke', at: [12.5515393, 55.6876452], axis: 34,
    walls: 'red-brick', windows: 'pointed', roof: 'red-tile', rose: true,
    volumes: [
      { type: 'hall', rect: [-20, 20.2, -5.8, 5.9], wall: 12, roof: { along: 'u', h: 9 } },
      { type: 'apse', pts: [[-20, -5.8], [-23.4, -3.0], [-23.4, 3.0], [-20, 5.9]], wall: 12, ridge: [-20, 0, 21] },
      { type: 'hall', rect: [-9.6, 1.2, -13.6, 13.9], wall: 12, roof: { along: 'v', h: 9 } },
      { type: 'fleche', at: [-4.2, 0], base: 20, h: 16, r: 1.1 },
      {
        type: 'tower', rect: [20.2, 27.7, -4.0, 4.5], wall: 31, buttresses: 26,
        top: [{ kind: 'gables', h: 5 }, { kind: 'spire', h: 22, sides: 8 }],
      },
    ],
  },
  // Thorvald Jørgensen, 1898-1901 (lex.dk "Brorsons Kirke"): an equal-armed cross church with a central tower over the
  // crossing, the full width of the nave, under a curved pyramid roof; raised above the street on a crypt.
  // Walls and the tower roof's copper are this game's reading, not confirmed by the source.
  brorsons: {
    name: 'Brorsons Kirke', at: [12.5461064, 55.6875311], axis: 164,
    walls: 'red-brick', windows: 'round', roof: 'red-tile',
    volumes: [
      { type: 'hall', rect: [-12.2, 12.9, -6.9, 7.2], wall: 13, roof: { along: 'u', h: 8 } },
      { type: 'hall', rect: [-4.5, 5.0, -10.8, 11.2], wall: 13, roof: { along: 'v', h: 8 } },
      { type: 'hall', rect: [-14.3, -12.2, -3.0, 4.8], wall: 7, roof: { along: 'u', h: 4 } },
      { type: 'tower', rect: [-4.5, 5.0, -5.0, 5.3], wall: 27, top: [{ kind: 'bell', h: 9 }] },
    ],
  },
  // Johannes Magdahl Nielsen, 1914 (lex.dk "Simeons Kirke"): a Greek cross with equal arms, the chancel to the north-
  // east, the tower with the entrance to the south-west, under a baroque spire with onion domes. Red brick, red tile
  // roofs. The parish house it is built together with (to the south-east) is a separate building on the map.
  simeons: {
    name: 'Simeons Kirke', at: [12.5535057, 55.6936963], axis: 46,
    walls: 'red-brick', windows: 'round', roof: 'red-tile',
    volumes: [
      { type: 'hall', rect: [-5.9, 5.6, -9.0, 10.4], wall: 12, roof: { along: 'v', h: 8 } },
      { type: 'hall', rect: [-12.9, 12.9, -5.6, 7.6], wall: 12, roof: { along: 'u', h: 8 } },
      { type: 'hall', rect: [-3.0, 4.2, -16.3, -9.0], wall: 10, roof: { along: 'v', h: 6, ends: 'hip' } },
      {
        type: 'tower', rect: [-3.6, 1.8, 10.2, 15.6], wall: 25,
        top: [{ kind: 'onion', h: 5, r: 3.4 }, { kind: 'lantern', h: 3, r: 1.5 }, { kind: 'onion', h: 2.6, r: 1.8 }, { kind: 'needle', h: 3.5 }],
      },
    ],
  },
  // P.V. Jensen-Klint, built in stages, finished 1928 (lex.dk "Anna Kirke"): three wings round a courtyard open to
  // Bjelkes Allé: the two cross wings show stepped gables to the street, the church hall runs between them parallel to
  // the street. Red brick, red tile roofs, two roof lanterns.
  anna: {
    name: 'Anna Kirke', at: [12.5442259, 55.6929783], axis: 231,
    walls: 'red-brick', windows: 'round', roof: 'red-tile',
    volumes: [
      { type: 'hall', rect: [-8.9, 6.9, -7.0, 3.4], wall: 11, roof: { along: 'u', h: 8 } },
      { type: 'hall', rect: [-14.2, -8.9, -9.7, 11.9], wall: 9, roof: { along: 'v', h: 6, ends: 'stepped' } },
      { type: 'hall', rect: [6.9, 13.7, -9.7, 11.9], wall: 9, roof: { along: 'v', h: 6, ends: 'stepped' } },
      { type: 'turret', at: [-4, -1.8], base: 18, size: 1.6, h: 4 },
      { type: 'turret', at: [3, -1.8], base: 18, size: 1.6, h: 4 },
    ],
  },
  // Assistens Kirkegård's chapel (Kapellet, Kapelvej 4), 1867-68, Valdemar Ingemann; now a culture house. SAVE 2 (high
  // preservation value). A basilica in red brick: a tall nave with a round window in every bay of its clerestory, two
  // lower aisles under lean-to roofs, corbelled brick friezes under the eaves, a front toward Kapelvej with a rose window
  // in a deep round arch over a stepped portal and a stone cross on the gable; a dark felt roof.
  // MEASURED (docs/building-data.md, data/world/buildings): plan and heights from the city's footprint, which carries
  // its roof edges' heights (KBH Kort `bygning`, fetched 2026-12-14): aisles' gutters 5.6 m, the nave's walls 10.4 m above
  // the ground; roof felt, walls brick, 1862 in BBR. ESTIMATED: the nave's ridge (3.1 m over its walls, read off photos of
  // the front), the aisles' roof rise, window counts. Look from photos on Wikimedia Commons (Category: Assistens
  // Kirkegårds kapel (København): Chris06, Richard G., Liberaler Humanist).
  'assistens-chapel': {
    name: 'Kapellet', at: [12.5521912, 55.6896812], axis: 34.5,
    walls: 'red-brick', windows: 'round', roof: 'black-felt',
    source: { data: 'kk-bygning 2026-12-14', photos: 'commons: Assistens Kirkegårds kapel (København)', checked: '2026-12-14' },
    volumes: [
      {
        type: 'hall', rect: [-14.06, 14.06, -4.05, 4.04], wall: 10.4, sideFrom: 6.8, roof: { along: 'u', h: 3.1 },
        sides: { windows: 'oculus', bays: 8, band: [7.2, 10.0], frieze: true },
        fronts: { u1: { portal: true, rose: true, cross: 1.6 }, u0: { rose: true, cross: 1.6 } },
      },
      {
        type: 'hall', rect: [-13.1, 13.3, 4.02, 9.08], wall: 5.6, roof: { along: 'u', h: 1.2, lean: 'v-' },
        sides: { windows: 'oculus', bays: 6, band: [0.9, 5.1], frieze: true, niche: true }, endSides: { windows: 'oculus', bays: 1, band: [1.6, 4.6] },
      },
      {
        type: 'hall', rect: [-13.1, 13.3, -9.08, -4.05], wall: 5.6, roof: { along: 'u', h: 1.2, lean: 'v+' },
        sides: { windows: 'oculus', bays: 6, band: [0.9, 5.1], frieze: true, niche: true }, endSides: { windows: 'oculus', bays: 1, band: [1.6, 4.6] },
      },
    ],
  },
  // The cemetery office by the chapel (OpenStreetMap: a government building, Kapelvej 2). Two storeys estimated; its
  // look is generic, matched to the chapel.
  'assistens-office': {
    name: 'Kirkegårdskontoret', at: [12.5529157, 55.6894224], axis: 35,
    walls: 'yellow', windows: 'round', roof: 'red-tile',
    volumes: [{ type: 'hall', rect: [-7.8, 7.9, -4.8, 4.9], wall: 6.5, roof: { along: 'u', h: 4.5 } }],
  },
  // Peter von Scholten's mausoleum, 1811: the cemetery's first and only mausoleum (kk.dk, Assistens Kirkegård
  // brochure). Footprint from OpenStreetMap; a plain rendered classical tomb house here, not a likeness.
  'von-scholten': {
    name: 'Peter von Scholtens mausoleum', at: [12.5492919, 55.6909422], axis: 0,
    walls: 'white', windows: 'none', roof: 'slate',
    volumes: [{ type: 'poly', pts: [[-4.9, 0.5], [-1.8, -2.2], [2.9, -2.6], [3.4, 2.4], [-1.9, 2.5]], wall: 4.5, roof: { kind: 'pyramid', h: 2.2 } }],
  },
};
