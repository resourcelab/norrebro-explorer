/**
 * Places for children to play and learn: what each kind is called, a line on what you do there, and a "did you know"
 * for the discovery card (Danish first, English second). Hand-kept: no logic. The places themselves come from the map
 * (scripts/pack-world.mjs → world/overview.json `play`); core/map/play-places.js reads these.
 *
 *   PLAY_KINDS   kind -> { name, about, tip: [da, en], icon (an emoji, for overlays), color (for markers) }
 *                Every kind here is supported, mapped near you or not: swimming pools and sledding hills have none in
 *                Indre Nørrebro yet, so another neighbourhood (or EXTRA_PLAY_PLACES) brings them in.
 *   PLAY_NOTES   a place's own line, by its mapped name
 *   EXTRA_PLAY_PLACES  places the map doesn't have (a known sledding hill...): { id, kind, name, lonLat }
 *
 * Kept to what is true of every such place, or of that place; keep it that way when adding.
 */
export const PLAY_KINDS = {
  playground: {
    name: ['Legeplads', 'Playground'], icon: '🛝', color: '#e0703a',
    about: ['Her kan du gynge, rutsje, klatre og grave i sandet.', 'Swing, slide, climb and dig in the sand.'],
    tip: ['Legepladser er for alle. Vent på din tur ved gyngen, og pas på de små.', 'Playgrounds are for everyone. Wait your turn at the swings, and look out for the little ones.'],
  },
  pitch: {
    name: ['Boldbane', 'Ball court'], icon: '⚽', color: '#3f8f4e',
    about: ['En bane til fodbold, basket eller andre boldspil.', 'A court for football, basketball or other ball games.'],
    tip: ['Mange baner er åbne for alle, når skolen eller klubben ikke bruger dem.', 'Many courts are open to everyone when the school or club isn\'t using them.'],
  },
  skate: {
    name: ['Skateanlæg', 'Skate park'], icon: '🛹', color: '#6b5fb5',
    about: ['Ramper og kanter til skateboard, løbehjul og BMX.', 'Ramps and ledges for skateboards, scooters and BMX bikes.'],
    tip: ['Brug hjelm, og kør én ad gangen på rampen.', 'Wear a helmet, and take the ramp one at a time.'],
  },
  'sports-hall': {
    name: ['Idrætshal', 'Sports hall'], icon: '🏸', color: '#2f78b5',
    about: ['En stor hal til badminton, håndbold, gymnastik og meget mere.', 'A big hall for badminton, handball, gymnastics and lots more.'],
    tip: ['Klubber og skoler bruger hallen. Spørg en voksen, hvilke hold der er for børn.', 'Clubs and schools use the hall. Ask a grown-up which teams are for kids.'],
  },
  swimming: {
    name: ['Svømmehal', 'Swimming pool'], icon: '🏊', color: '#1f9bbf',
    about: ['Et sted at svømme, lege i vandet og lære at svømme.', 'Somewhere to swim, splash about and learn to swim.'],
    tip: ['Gå altid i bad, før du hopper i, og bad kun, hvor der er en voksen eller en livredder.', 'Always shower before you jump in, and only swim where there is a grown-up or a lifeguard.'],
  },
  sledding: {
    name: ['Kælkebakke', 'Sledding hill'], icon: '🛷', color: '#5aa0c8',
    about: ['En bakke at kælke ned ad, når der ligger sne.', 'A hill to sled down when there is snow.'],
    tip: ['Gå op ad siden af bakken, ikke midt i kælkesporet, og kig dig for, før du kører.', 'Walk up the side of the hill, not in the sledding track, and look before you go.'],
  },
  fitness: {
    name: ['Udendørs træning', 'Outdoor gym'], icon: '💪', color: '#c1504a',
    about: ['Redskaber til at hænge, trække dig op, balancere og strække ud.', 'Bars and kit to hang, pull up, balance and stretch.'],
    tip: ['Varm op først, og hjælp hinanden med at holde balancen.', 'Warm up first, and help each other keep your balance.'],
  },
  'table-tennis': {
    name: ['Bordtennisbord', 'Table tennis table'], icon: '🏓', color: '#2f8f84',
    about: ['Et bordtennisbord ude i byen, som alle må spille ved.', 'A table tennis table out in the city that anyone may play at.'],
    tip: ['Tag bat og bold med, og spil "rundt om bordet", så alle kan være med.', 'Bring bats and a ball, and play round-the-table so everyone can join in.'],
  },
  library: {
    name: ['Bibliotek', 'Library'], icon: '📚', color: '#9a5b2e',
    about: ['Her kan du låne bøger, tegneserier, spil og film, og der er ofte et børnehjørne.', 'Borrow books, comics, games and films, and there is often a children\'s corner.'],
    tip: ['Det er gratis at låne på biblioteket med et lånerkort.', 'Borrowing from the library is free with a library card.'],
  },
  culture: {
    name: ['Kulturhus', 'Culture house'], icon: '🎭', color: '#b04a7a',
    about: ['Et hus med værksteder, koncerter, teater og aktiviteter for børn og voksne.', 'A house with workshops, concerts, plays and activities for children and grown-ups.'],
    tip: ['Kig på opslagstavlen ved indgangen: der står, hvad der sker i dag.', 'Look at the noticeboard by the door: it says what\'s on today.'],
  },
  park: {
    name: ['Park', 'Park'], icon: '🌳', color: '#5f9a46',
    about: ['Plads til at løbe, spille bold, holde picnic og kigge efter fugle.', 'Room to run, play ball, have a picnic and spot birds.'],
    tip: ['Parker er hjem for fugle og egern. Kan du finde et?', 'Parks are home to birds and squirrels. Can you spot one?'],
  },
};

/** The order a list of finds is shown in. */
export const PLAY_KIND_ORDER = Object.keys(PLAY_KINDS);

/** A place's own line, by the name it is mapped with ([da, en]). */
export const PLAY_NOTES = {
  'Den bemandede legeplads i Nørrebroparken': ['En bemandet legeplads: der er voksne legepladsfolk, som passer på stedet.', 'A staffed playground: there are grown-up playworkers who look after it.'],
  Korsgadehallen: ['Bydelens store idrætshal på Korsgade, tæt ved søerne.', 'The neighbourhood\'s big sports hall on Korsgade, close to the lakes.'],
  'Blågårdens Bibliotek': ['Bydelens bibliotek ved Blågårds Plads.', 'The neighbourhood library by Blågårds Plads.'],
  'Kulturhus Støberiet': ['Kulturhuset på Blågårds Plads. Navnet betyder "støberiet".', 'The culture house on Blågårds Plads. Its name means "the foundry".'],
  'Legepladsen Wesselsgade': ['En legeplads midt mellem husene i Wesselsgade.', 'A playground tucked between the houses on Wesselsgade.'],
};

/** Places the map doesn't have yet: { id, kind, name, lonLat }. None in Indre Nørrebro so far. */
export const EXTRA_PLAY_PLACES = [];
