// How the measured buildings look: their facade colour, trim and ground floor, by OpenStreetMap building id. Hand-kept
// data, no logic (the papercraft style draws them: styles/papercraft/pieces/townhouses.js). Their heights, roofs and
// storeys come from the building pipeline's records (tools/buildings, docs/building-data.md), not from here.
//
// The look follows the Copenhagen travel posters: warm, slightly muted colours (ochre, terracotta, salmon, sage, dusty
// blue, cream), white window frames with glazing bars, white cornices and floor bands, painted doors, shopfronts on the
// shopping streets, dormers in the mansards.
//
//   wall   facade colour; brick: true for bare brick (a brick pattern printed on it)
//   trim   window frames, cornices and bands (white by default)
//   door   front doors
//   shop   a ground floor of shopfronts (else front doors and windows)
//
// THE SAMPLE BLOCK, Rantzausgade by Brorsons Kirke: COLOURS ARE PALETTE PICKS, NOT YET READ FROM PHOTOS (the oblique
// photos need a Dataforsyningen token; a street walk would do). Built 1878 to 1932, 3 to 6 storeys, mostly mansards.

export const BUILDING_LOOKS = {
  w135251783: { address: 'Rantzausgade 45', wall: '#d9a547', door: '#2f5d50', shop: true },
  w102861640: { address: 'Jesper Brochmands Gade 10', wall: '#c0573f', door: '#2c3a5a' },
  w115912295: { address: 'Rantzausgade 56', wall: '#86a6b8', door: '#8a2f2a', shop: true },
  w102861641: { address: 'Rantzausgade 60A', wall: '#efe2c4', door: '#2f5d50', shop: true },
  w115912296: { address: 'Rantzausgade 52', wall: '#e2906f', door: '#2c3a5a', shop: true },
  w115912325: { address: 'Rantzausgade 50A', wall: '#a5b88f', door: '#8a2f2a', shop: true },
  w115912306: { address: 'Rantzausgade 48', wall: '#e8c25c', door: '#2f5d50', shop: true },
  w115912335: { address: 'Jesper Brochmands Gade 5', wall: '#a9503a', brick: true, door: '#2c3a5a' },
  w102861632: { address: 'Hans Egedes Gade 9', wall: '#e9dcc0', door: '#8a2f2a' },
  w102861633: { address: 'Hans Egedes Gade 7', wall: '#d6a24e', door: '#2c3a5a' },
  w102861631: { address: 'Rantzausgade 51 (by the church)', wall: '#a9503a', brick: true, door: '#4a2f22' },
};
