// Places a child can pick as "where I live" in the find-your-way-home game, and where a walk can start: well-known
// spots a child would recognise (their school, a church, a park, a bakery, the big playground). Each is a spot on the
// pavement, chosen with the game's own map so the walker can stand there (tests/round.test.mjs checks they all can,
// and that each can be walked to from the others).
// Positions are longitude and latitude (src/core/geo.js puts them in the frame). Picking one of these keeps a real
// home address out of the game altogether.
//   kind: school | church | park | bakery | playground (for the picker's icon)
export const HOME_PLACES = [
  { id: 'norrebro-park-skole', name: 'Ved Nørrebro Park Skole', en: 'by Nørrebro Park Skole', kind: 'school', lonLat: [12.545611, 55.690218] },
  { id: 'blaagaards-skole', name: 'Ved Blågårds Skole', en: 'by Blågårds Skole', kind: 'school', lonLat: [12.551277, 55.688164] },
  { id: 'stenurten', name: 'Ved børnehaven Stenurten', en: 'by Stenurten kindergarten', kind: 'school', lonLat: [12.545347, 55.687734] },
  { id: 'hellig-kors', name: 'Ved Hellig Kors Kirke', en: 'by Hellig Kors church', kind: 'church', lonLat: [12.551549, 55.687407] },
  { id: 'simeons', name: 'Ved Simeons Kirke', en: 'by Simeons church', kind: 'church', lonLat: [12.552981, 55.693502] },
  { id: 'brorsons', name: 'Ved Brorsons Kirke', en: 'by Brorsons church', kind: 'church', lonLat: [12.546142, 55.687352] },
  { id: 'runddel', name: 'Ved Nørrebros Runddel', en: 'by Nørrebros Runddel', kind: 'park', lonLat: [12.549129, 55.694317] },
  { id: 'folkets-park', name: 'Ved Folkets Park', en: 'by Folkets Park', kind: 'park', lonLat: [12.554577, 55.687656] },
  { id: 'hans-tavsens', name: 'Ved Hans Tavsens Park', en: 'by Hans Tavsens Park', kind: 'park', lonLat: [12.547167, 55.68923] },
  { id: 'lagkagehuset', name: 'Ved Lagkagehuset', en: 'by the Lagkagehuset bakery', kind: 'bakery', lonLat: [12.549314, 55.694146] },
  { id: 'meyers', name: 'Ved Meyers Bageri', en: 'by the Meyers bakery', kind: 'bakery', lonLat: [12.545041, 55.691848] },
  { id: 'andersen', name: 'Ved Andersen & Maillard', en: 'by the Andersen & Maillard bakery', kind: 'bakery', lonLat: [12.554894, 55.69044] },
  { id: 'legepladsen', name: 'Ved den store legeplads', en: 'by the big playground', kind: 'playground', lonLat: [12.55358, 55.692601] },
  // down Nørrebrogade to the lakes
  { id: 'blaagaards-plads', name: 'På Blågårds Plads', en: 'on Blågårds Plads', kind: 'park', lonLat: [12.557256, 55.686552] },
  { id: 'sankt-hans-torv', name: 'På Sankt Hans Torv', en: 'on Sankt Hans Torv', kind: 'park', lonLat: [12.56064, 55.690709] }, // south of Huset, der regner (the rain house at the square's middle)
  { id: 'dronning-louises-bro', name: 'På Dronning Louises Bro', en: 'on Dronning Louises Bro, by the lakes', kind: 'park', lonLat: [12.564054, 55.686533] },
  { id: 'blaagaards-bibliotek', name: 'Ved Blågårdens Bibliotek', en: 'by the Blågården library', kind: 'school', lonLat: [12.557144, 55.686027] },
  { id: 'korsgadehallen', name: 'Ved Korsgadehallen', en: 'by the Korsgade sports hall', kind: 'playground', lonLat: [12.555755, 55.685334] },
  { id: 'wesselsgade', name: 'Ved legepladsen i Wesselsgade', en: 'by the Wesselsgade playground', kind: 'playground', lonLat: [12.559503, 55.68591] },
  { id: 'kirkegaarden', name: 'Ved Assistens Kirkegårds port', en: 'by the cemetery gate', kind: 'park', lonLat: [12.552744, 55.688809] },
];
