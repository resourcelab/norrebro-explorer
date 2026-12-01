# Architecture

The game is split so the logic is written once and the look can change. Today all of it lives in the prototype,
`prototypes/assistens-paper-map/`; when a second app needs the core it moves to the repo root unchanged. This page
says what exists now, then what is planned.

```
OpenStreetMap ──► tools/import-osm.mjs ──► data/world/ (100 m tiles, address points)
Københavns Kommune ──► tools/import-kk.mjs ──► data/world/kk.json (trees, benches, bins, racks, parking, play kit)
                                                │
                          scripts/pack-world.mjs ▼ (prototype)
                                          world/ (packed tiles + overview)
                                                │
src/data/ (neighbourhoods, sites, landmarks,    ▼
home places, characters) ──────────────► src/core/  the game, no graphics, tested in Node
                                         game.js: tiles stream round the walker, each tile planned into things,
                                         walking and collision, near/far, cyclists, "where am I"
                                                │ game.state · game.things · game.map · game.query · hooks
                         ┌──────────────────────┼──────────────────────────┐
                         ▼                      ▼                          ▼
             src/styles/<name>/          src/ui/ overlays           src/core/round.js (a game mode)
             papercraft (three.js) · flat minimap, signs, pad,      + src/ui/round/ (its screens)
             draws, runs the frame loop  language, buttons          Find vej hjem
```

## Data

- **World tiles** (`data/world/`, from `tools/import-osm.mjs`): the area cut into 100 m tiles, each listing its streets
  (with names, widths, sidewalks and cycle tracks), buildings (with levels when mapped), areas (parks, pitches,
  playgrounds, schoolyards, water…), barriers, trees, props and points of interest; plus the address points. Metres
  from the area's north-west corner, x east, z south: one frame for everything (`src/core/geo.js` is the only code that
  knows longitude and latitude).
- **The city's street register** (`data/world/kk.json`, from `tools/import-kk.mjs`): trees with species and crown,
  benches, bins, bike racks, parking stretches, play equipment, clipped hedges.
- **Packed world** (`prototypes/assistens-paper-map/world/`, from `scripts/pack-world.mjs`, not committed): what the
  game loads: simplified tiles with a 30 m margin and an overview of the whole area.
- **Hand-kept data** (`src/data/`, no logic): the neighbourhoods (play area and start), sites (the cemetery's plan),
  landmarks and far places to steer by, the places a child can pick as home, characters, grave texts.

## Core (`src/core/`, no graphics)

- `game.js` opens the world in one **neighbourhood** (`createGame({ area })`: its play area and start from
  `src/data/neighbourhoods.js` through `config.js` `areaOf`), streams tiles round the walker (loads within 400 m,
  drops beyond ~520 m), plans each tile into plain **things** with its own seed (`plan/`, `world.js`), and steps the
  walker (input, walking, collision), the cyclists, near/far and "where am I". Sites (today Assistens Kirkegård) lay a
  hand-kept plan over the tiles they cover.
- What the rest of the game sees:
  - `game.state`: the walker, the cyclists, the zoom, the camera turn, the place and street, the time, the round.
  - `game.things` and `game.map`: what to draw.
  - `game.settings`: walking, zooms, the neighbourhood's start and home.
  - `game.query`: questions about the world for game modes (`blocked`, `inRegion`, `onRoad`, `onCarriageway`,
    `nearCrossing`, `streetsNamed`). Modes don't touch `game.colliders` or `game.map.store`; those are for tests and
    tools.
  - Hooks: `onFrame`, `onZoom` and `map.onTiles` each return their unsubscribe.
- `round.js` is the first **game mode**, *Find vej hjem*: home is a place you know or the pavement in front of a typed
  address (the address itself is not kept), the walk starts at another known place a level's distance away, and peeks
  (the clock stops), arrows, jaywalks and stars are counted. `round.dispose()` takes it off the game.
- A test fails if the core imports a style or three.js.

## Styles (`src/styles/<name>/`)

A style draws the things and runs the frame loop (`build`, `start`, `near`, `zoom`, `add`, `remove`, and optional
`jumped`, `pins`, `capture`; see `src/styles/README.md`). Every thing has a category (`core/kinds.js`), so a style
draws unknown kinds plainly instead of breaking. Two styles exist: `papercraft` (the pop-up paper diorama on the
vendored papercraft kit, in "drive" mode so the core moves the walker; local changes to the kit are listed in
`vendor/papercraft/PATCHES.md`) and `flat` (a 2D top-down map), switched with `?style=`.

## Overlays (`src/ui/`)

The minimap and compass, place label, street sign, zoom, sound and language buttons, the walking pad, and the round's
screens (`ui/round/`). They read `game.state` and work over any style. Text is Danish first, English with the button
(`ui/lang.js`). Each `attach…()` returns a `detach()`. Only small choices are kept, in the browser's `localStorage`:
the place picked, level, character, language, sound, intro seen. Never a typed address.

## Adding a second neighbourhood

1. Make sure the packed world covers it (`tools/import-osm.mjs` with a wider area, then `npm run pack-world`).
2. Add an entry to `src/data/neighbourhoods.js`: its play area and a start on a pavement, outside any site.
3. Add home places for it (`src/data/home-places.js`) and, if it needs one, a site (`src/core/sites/`).
4. Open the game with `?area=<id>`. Nothing else reads the play area or start directly: the game, the style, the
   minimap and the round take them from the game.

Still to do before it is comfortable: the papercraft ground is printed as one sheet for the play area (it pins those
tiles), so a much bigger area needs the ground printed tile by tile; and home places are one list, not per
neighbourhood.

## Planned

- **Landmarks:** `data/landmarks/` with name, short text (kid and adult), category, position and sources, in Danish and
  English, checked against sources.
- **More game modes** on the same surface as the round: a discovery journal (which landmarks you found), guided routes
  with turn-by-turn hints in street names, kid missions (find three playgrounds), saves as a code.
- **More of Nørrebro**, grown neighbourhood by neighbourhood.
- **"Explore around an address" for travellers:** the import takes an area round an address (geocoded), and generic
  points of interest (cafés, parks, transport) stand in for hand-written landmarks.
