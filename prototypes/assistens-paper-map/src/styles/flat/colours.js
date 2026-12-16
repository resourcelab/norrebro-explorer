/** The flat style's colours: the map's areas, streets, things and the walker. */
export const COLOURS = {
  paper: '#f2ede1', veil: 'rgba(242,237,225,0.5)', lawn: '#cfd8ad', park: '#bfd39b', grass: '#c9d9a8', garden: '#bcd29c',
  pitch: '#a9cf92', playground: '#f0d58f', square: '#e6dfcd', schoolyard: '#e8dfc9', parking: '#ddd8cc', wood: '#a6c48b',
  scrub: '#b3c896', flowerbed: '#e3b9c3', cemetery: '#c6d6a2', forecourt: '#ddd2b8', water: '#9ccbe0', road: '#ffffff', casing: '#c9c0ad', sidewalk: '#ece5d5', cycle: '#a9c4d6',
  footway: '#f7f1e3', path: '#eadfc4', block: '#e0c1a3', blockEdge: '#b68b6a', far: '#e8d6c3', wall: '#d9a94a', hedge: '#6e8f55',
  // by species (core/trees.js): the broadleaves in their own greens, fruit trees warmer, conifers dark
  tree: {
    linden: '#9cbf5a', maple: '#b7c25a', chestnut: '#7fa84e', oak: '#86a34c', plane: '#9db45e', beech: '#8fae55', elm: '#95b856',
    ash: '#a8c46a', hornbeam: '#93b252', robinia: '#b9cc72', walnut: '#7f9c4a', willow: '#a9c27a', ginkgo: '#c9cf5a',
    poplar: '#a6b85e', birch: '#c2d27e', fruit: '#b4b866', cherry: '#d3a3a0', rowan: '#c09a5a', plum: '#7a3a44', redmaple: '#8c3a2c', copperbeech: '#8e4a36',
    pine: '#4f7a5a', spruce: '#3f6a4c', thuja: '#5f8048', yew: '#4f7a4f',
  },
  cars: ['#f1efe8', '#c9cbcc', '#8d9196', '#2f3236', '#2c4a6e', '#b33a2c', '#8fb3c9', '#4f6b4c', '#e8e2d0'],
  grave: '#a8a49b', notable: '#6d6a64', bench: '#7b5a3c', lamp: '#4a4a46', tap: '#4b8fb8', kit: '#e0703c', rack: '#5a6470',
  brick: '#b5523a', copper: '#5f9a86', chapel: '#c9694c', shed: '#b9a58e', ink: '#2e241c', hero: '#d6452f',
  shop: { food: '#b8432f', shop: '#2f6b62', everyday: '#2f4f7a', culture: '#6b3f6e' },
  /** Kinds this style doesn't know are drawn as a dot in their category's colour (core/kinds.js). */
  category: { building: '#c9a283', landmark: '#c4523a', barrier: '#d9a94a', tree: '#9cbf5a', monument: '#8c877d', prop: '#5a6470', animal: '#2f2d2e', sign: '#2e241c', place: '#d6452f' },
};
