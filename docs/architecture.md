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
home places, characters, play places) ──► src/core/  the game, no graphics, tested in Node
                                         game.js: tiles stream round the walker, each tile planned into things,
                                         walking and collision, near/far, cyclists, "where am I",
                                         play places, swings and slides, other players' poses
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
  landmarks and far places to steer by, the places a child can pick as home, characters, grave texts, and the kinds of
  places to play (what each is called, what you do there, a "did you know", in Danish and English).
- **Play places** come from the map: `scripts/pack-world.mjs` writes the overview's `play` list (playgrounds, ball
  courts and named parks with their outlines; sports halls, pools, skate parks, outdoor gyms, table tennis, sledding
  hills, libraries and culture houses as points).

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
- **Play places** (`map/play-places.js`): every place in the play area where children play, merged (a point inside
  its own outline is one place), named (after their street when unnamed) and given a sign at the gate (`play-pin`
  things). `game.state.playPlace` is the one you are in; the overlays show a card at each new find and keep the finds
  (`finds.js`, on the device).
- **Activities** (`activities.js`): by a swing or a slide the game offers it (`state.canPlay`, `game.play()`, E or
  Space) and moves the walker along the kit's anchor points (`KIT_ANCHORS`), off the ground (`hero.y`), then steps him
  off. The motion is the game's, so every style shows it alike and a shared game sends it as a plain pose. More kit (a
  seesaw, a roundabout, a climbing frame) is one more entry and path.
- **Ways of getting about** (`config.js` `MOVE_MODES`, `game.setMode`, `hero.mode`): walking only so far. A bicycle is
  one more entry (its speed, acceleration, turning and radius, and which surfaces it may ride: `game.query.onRoad`),
  and a style drawing the walker on a bike when `hero.mode` is `'bike'`.
- **Players** (`players.js`): the world is the same for everyone in the same neighbourhood (every tile plans from its
  own seed), so a shared game needs only each player's pose. `game.snapshot()` is yours (plain JSON, under 200 bytes);
  `game.applyOther(id, snapshot)` puts a classmate's in `game.state.others` (checked, dropped after 8 s of quiet), which
  the styles draw as walkers and the minimap as blue dots. The transport is `src/net/room.js`: a same-origin
  WebSocket to the staging Worker (`worker/`, Durable Object `RoomDO`). GitHub Pages has no Worker, so the client
  stays solo. Only pose snapshots travel; a typed address never does.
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

The look is meant to be replaceable: papercraft is today's direction, not a dependency. `tests/style-contract.test.mjs`
checks every style returns the interface, imports from the rest of the game only settings, data and pure geometry
helpers (never the tiles, collision, the plan or the overlays), and writes nothing in `game.state` but its camera's
turn. Everything the game knows (where things stand, how tall they are as drawn: `config.js` `TOY`, the kit's anchor
points, the play places' colours and icons) is in the core or the data, so a new style starts from the `flat` one and
draws the same world.

## Overlays (`src/ui/`)

The minimap and compass, place label, street sign, zoom, sound and language buttons, the walking pad, the play places
(the card at a new find, the 🏅 badge and the list of finds), the have-a-go button, and the round's screens
(`ui/round/`). They read `game.state` and work over any style. Text is Danish first, English with the button
(`ui/lang.js`). Each `attach…()` returns a `detach()`. Only small choices are kept, in the browser's `localStorage`:
the place picked, level, character, language, sound, intro seen, season, the play places found. Never a typed address.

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
- **More game modes** on the same surface as the round: a discovery journal (the play places found are its start),
  guided routes with turn-by-turn hints in street names, kid missions (find three playgrounds), saves as a code.
- **A bicycle:** a `bike` entry in `MOVE_MODES`, riding on roads and cycle tracks, and a walker-on-a-bike piece.
- **Playing together:** a small relay (a WebSocket room per class, a code to join) that sends `game.snapshot()` a few
  times a second and calls `game.applyOther`; names chosen from a list, not typed, for children. A shared round (who
  gets home first) on top.
- **More to have a go on:** the seesaw, the roundabout and the climbing frame, and the kit moving with the walker (a
  swinging seat), which needs each style to animate its kit from `state.activity`.
- **More of Nørrebro**, grown neighbourhood by neighbourhood.
- **"Explore around an address" for travellers:** the import takes an area round an address (geocoded), and generic
  points of interest (cafés, parks, transport) stand in for hand-written landmarks.
