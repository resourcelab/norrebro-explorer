// The colours the town houses are painted in (styles/papercraft/pieces/townhouses.js), by kind of wall, after the
// Copenhagen travel posters: warm, slightly muted plaster colours, red and yellow brick, pale concrete. Hand-kept data,
// no logic: which building gets which (by its wall material, its year, and so its neighbours differ) is
// core/world/facades.js. Until the colours are read from photos, these are palette picks, not each building's own.
//
//   KINDS    the kinds of wall, in the order their codes are packed (world tiles: a building's `lk` [kind, slot])
//   PALETTE  kind -> colours (a building's slot picks one)
//   DOORS    front doors (by slot)
//   ROOF_LOOKS  for a building the pipeline hasn't measured: roofs to pick from

export const KINDS = ['plaster', 'brick', 'yellowBrick', 'concrete', 'wood', 'metal'];

export const PALETTE = {
  plaster: ['#d9a547', '#c0573f', '#7f9fb4', '#efe2c4', '#e2906f', '#9fb585', '#e8c25c', '#c98a6b', '#d68f8a', '#e0b07a', '#8fae9c', '#cf6b4e'],
  brick: ['#a9503a', '#9a4632', '#b25e44', '#8f4a36'],
  yellowBrick: ['#d8b26a', '#cfa55c', '#e0bf7d'],
  concrete: ['#d2c3a4', '#c9b79a', '#bfc3c2', '#d8cdb3'],
  wood: ['#8a3a2e', '#4a4540', '#6b5a46'],
  metal: ['#9aa7b0', '#7f8c94'],
};

export const DOORS = ['#2f5d50', '#2c3a5a', '#8a2f2a', '#3a3632', '#5b3f2a', '#2e4a6b'];

export const ROOF_LOOKS = ['grey', 'red-tile', 'black-felt', 'grey', 'red-tile'];
