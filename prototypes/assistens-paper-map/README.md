# Assistens Kirkegård — a paper walk

A walkable pop-up paper diorama of Assistens Kirkegård (Nørrebro, Copenhagen) on a November afternoon. Printed card
pieces fold up from a printed ground, seen through a tilt-shift lens. Walk the paths, and stop by a notable grave
(H.C. Andersen, Kierkegaard, Niels Bohr, Natasja…) to see who rests there. You start in the street, on the pavement
of Kapelvej by the cemetery's chapel gate, and walk the streets round the walls (Nørrebrogade, Jagtvej, Kapelvej,
Hans Tavsens Park and the playgrounds) or in through the gates, with a street sign naming the street you are on. The
play area is Indre Nørrebro, about 1.4 × 1 km: from Assistens and Nørrebrogade east past Blågårds Plads, Ravnsborggade,
Elmegade and Sankt Hans Torv, and south down to the lakes (Peblinge Sø and Sortedams Sø, with Dronning Louises Bro).

- **Play it online:** [resourcelab.github.io/norrebro-explorer/](https://resourcelab.github.io/norrebro-explorer/), published from `main`.
- **Offline:** [the single-file version](https://resourcelab.github.io/norrebro-explorer/assistens-kirkegaard-paper-walk.html)
  (save it, then double-click it: the whole area baked in, no server needed). It is built, not committed: `npm run
  build` makes it in `dist/`, and GitHub Pages builds it with the site.
- **Controls:** arrows / WASD walk · Shift run · Space (or the round Hop! button) jumps · E (or the button) has a go on a swing or slide or gets on a bike · Z (or the button) steps through the zooms: street, blocks, map ·
  drag to look around · click the scene to fold the world flat and back up · press the round map in the corner to open
  the whole neighbourhood: tap a spot, say yes, and a dotted route leads there along the streets (a flag at the end, a
  chip at the top with how far is left; ✕ stops it). *Find vej hjem* starts from that map too.
- **URL options:** `?style=flat` for the flat map style · `?mood=dusk` or `?mood=night` (papercraft) · `?zoom=map` opens
  on the map view · `?season=spring|summer|autumn|winter` draws that season · `?area=<id>` plays another neighbourhood (`src/data/neighbourhoods.js`; one so far) · `?capture`
  hides the overlays (for screenshots; `?capture&hud` keeps them) · `?debug` puts `__game`, `__style`, `__round`, `__guide` and `__bigMap` on
  `window` for the console (they are not there otherwise).
- **Seasons:** *Forår · Sommer · Efterår · Vinter* on the first screen (`src/season.js`; kept on this device, else
  the season it is now in Copenhagen). Only the look changes, and the world reloads in it. Spring: fresh greens, pink
  cherry and white fruit blossom, white chestnut candles, petals falling and on the grass, daisies. Summer: deep
  greens, red cherries and rowan berries, daisies, no falling things. Autumn: the late-November look the art was made
  in. Winter: bare broadleaf trees (trunk and branches, snow along the limbs), snow-dusted conifers, snow on the
  lawns, roofs and wall tops, cleared grey streets, falling snowflakes, a cool paper and a pale low sun. All of it is
  one table in `styles/papercraft/settings.js` (`SEASON_LOOKS`, `SEASON_MOODS`, `snowy()` for roofs). The flat style
  keeps one look. Captures default to autumn (`tools/capture.py --season winter`).
- **If it can't start** (no WebGL, the map didn't load), a paper card says so in Danish and English, with *Prøv igen ·
  Try again* (`src/index.html`: a plain script, so it shows even when the game's own code can't run).

## Find your way home

**Language:** Danish first; the *English / Dansk* button (top right, over the menus too) switches every text in the
game (`src/ui/lang.js`: `t(da, en)`, or `say('dansk · English')` for the data's paired names), kept on the device.
The first language is `?lang=en|da`, then the saved choice, then the hostname (`findvejhjem` → Danish,
`findyourwayhome` → English), else Danish. The page title and `<html lang>` follow it: *Find vej hjem · Nørrebro* /
*Find Your Way Home · Nørrebro*.

**Walking pad:** a pad at the bottom centre (`src/ui/touch-pad.js`), on every screen: push the knob with a finger or drag it
with the mouse the way you want to go on the screen, to the rim to run; dragging anywhere else still looks around.
The arrow keys and WASD work as before.

**Credits:** the map credit links to OpenStreetMap's copyright page and the ODbL licence.

The game opens on a short **first screen**, a paper card like the rest of the game: who you walk as (the local, a
girl, a boy, mum, dad, grandma or granddad, shown as paper portraits: `src/data/characters.js`, drawn in
`styles/papercraft/pieces/walker.js`; kept on the device), and two ways to play, *Find vej hjem* or *Gå på opdagelse ·
Explore*. How to play is folded away (open the first time), the keys in one line. Nothing else shows until you choose.
Every card and button in the game shares one paper look (`src/styles.css`, *Paper UI*). *Find vej hjem* (also the 🏠 button in the corner, any time) opens the setup card: **pick a place
you know** first (your school, a church, a park, a bakery, the big playground: `src/data/home-places.js`), or type
your own address, choose how hard, and the game drops you at another of those places a walk away. You walk home by
reading the streets: street signs, shops, steeples, the playground you pass.

**The rules**, said the same on the first screen and the setup card (`src/ui/round/rules.js`): you win when you reach
home 🏠; you get three stars, and each peek at the map or arrow costs one (you always keep one); crossing at the zebra
crossings earns the *Sikker fodgænger · Safe walker* badge; there is no time limit and you can't lose; *Stop* ends
the walk without stars (it asks first), so you can explore or try again. During the walk the card shows the stars
still to win, a tip at the start, and *Du er næsten hjemme · Almost home* when you are close.

- **Addresses:** the map knows the address points OpenStreetMap carries for the area (`world/addresses.json`, from
  `tools/import-osm.mjs`), so there is no geocoder and nothing is sent anywhere. Suggestions appear as you type; å/ø/æ
  or aa/oe/ae, any case, a postcode after a comma are all fine. Home is the pavement in front of the address, on its
  own street. A street beyond the play area says so; a few addresses whose street runs just past the map's edge ask
  for another (`src/core/address.js`, `homeAt` in `src/core/round.js`).

- **Levels:** *Lille · Little* starts 100–275 m from home with the corner map (home on it), 3 peeks and 3 arrows;
  *Mellem · Middle* 225–500 m, no corner map, 3 peeks, 2 arrows; *Stor · Big* 450 m and more, no map, 1 peek, no
  arrows (`LEVELS` in `src/core/round.js`).
- **Help:** a peek shows the map view for 4 seconds (Z, the zoom button and the minimap spend one too, while a round
  is on); an arrow beside the walker points home for 4 seconds. Each used costs a star: three stars for finding home
  alone.
- **Crossing roads:** stepping onto a road away from a zebra crossing shows a nudge to cross at the crossing; a walk
  home without one earns the *Sikker fodgænger · Safe walker* badge.
- **Home:** stars, the time, how far you walked against as the crow flies, and the route you took drawn on a map.
- **Privacy:** a typed address is never shown during the walk (home is just *Hjem · Home*), never stored, and not kept
  in the round: only the spot on the pavement is. Next time the address field opens empty. A place you picked, the
  level, the character, the language and whether you have seen the intro are kept only in the browser
  (`localStorage`); *Glem mit valg · Forget my choice* clears the choice. An address kept by an older version is wiped
  the next time the card opens. In a public room only each walker's pose (`game.snapshot()`) is sent; a shared round
  may name two preset landmark ids from `data/home-places.js`, never an address.

## Public rooms (staging)

On the Cloudflare Worker (`npm run worker:dev` from the repo root) anyone can walk the same neighbourhood. Visiting
players join `norrebro-1`, then `norrebro-2` when a room is full (20). `?room=<code>` joins that room. The chip at
the top left shows who is online, lets you walk solo, set a name, and copy a link. GitHub Pages and the offline file
have no Worker, so they stay solo. Custom domains are wired later.
- **Peek** shows the map for four seconds; the clock stops meanwhile.
- The game logic is `src/core/round.js` (headless, tested in `tests/round.test.mjs`); the screens are `src/ui/round/`.

## Places to play

Everywhere in the play area where children play is marked and can be found (`src/core/map/play-places.js`, texts in
`src/data/play-places.js`): about 50 places, from OpenStreetMap.

- **What counts:** playgrounds, ball courts, skate parks, sports halls (Korsgadehallen), the library (Blågårdens
  Bibliotek), culture houses (Kulturhus Støberiet) and parks. Swimming pools, sledding hills, outdoor gyms and
  table-tennis tables are supported too; the map has none of them in Indre Nørrebro yet, so another neighbourhood (or
  `EXTRA_PLAY_PLACES` in the data) brings them in. A place mapped twice (a point inside its own outline, two courts
  side by side) is one; an unnamed one is named after its street, *Legeplads ved Wesselsgade*, so finding it teaches
  the street too.
- **Marked:** a round sign in the kind's colour with a pictogram (a slide, a ball, a book…) stands just inside each
  place's edge on its street side, like a sign at its gate; the minimap shows each as a coloured badge, ringed gold
  once found.
- **Found:** walk into one and a card says what it is, what you do there, and a *Vidste du? · Did you know?* (Danish
  first, English with the button). Come back and only its name shows. The badge (🏅 3 / 50) opens the list, kind by
  kind. Finds are kept on this device. During a round the card is small and goes by itself.
- **Have a go:** by a swing or a slide the game offers it (*Gyng! · Rutsj ned!*, E or the button): he swings
  higher and higher on the seat, or climbs the ladder, crosses the deck and slides down, then steps off. The motion
  is the game's (`src/core/activities.js`, along the kit's anchor points), so every style shows it the same way.

## Bikes to ride

Town bikes, Christianias, long johns, short johns and e-bikes stand here and there on the pavements (one or two a
block, by the kerb, never on a road or a cycle lane). Walk up to one and the button offers it, "🚲 Cykl! (E)"; press E
or the button and he gets on.
The arrow keys (or the pad) say where he wants to go: the bike pedals off that way and steers toward it, sweeping
round corners rather than turning on the spot (slow, he walks it round); Shift pedals harder. A town bike leans into
its turns; a Christiania is slower, takes corners wide and never leans; a long john (a low wooden box between him
and a small front wheel, steered by a rod) is steady and wide in its turns, a short john (a crate over the front wheel)
a little nimbler, and the e-bike is the fast one. Space jumps on foot and bunny-hops a town bike (the front comes up
first); the cargo bikes and the e-bike stay on the ground. E again and he steps off: the bike stays where
he left it. The riding is the game's (`src/core/movement.js`, numbers in `MOVE_MODES`, `src/config.js`); the
papercraft style sits him on the bike's paper model with his feet on the pedals; other players
ride theirs the same way. The bell rings twice when he gets on, and the freewheel ticks quietly while he coasts (no
footsteps on a bike). On a phone or tablet: tap the button to get on, and steer with the pad.

Walking, he never stops dead at a trunk, a bench or a parked car: he steps round it, to the side he was already off
to, or the open side when a wall or the next car shuts his (`node tools/stuck-check.mjs` measures it, on foot or
`bike`). Trees the register lists closer than their crowns allow are thinned, biggest first
(`node tools/tree-crowding.mjs`). Two solid things either stand together or leave room to walk between them,
never a gap he could almost fit through.

## Benches, and the neighbourhood's own playgrounds

Every bench is the Copenhagen bench (Københavnerbænken, in Mogens Lillie's 1974 geometry) as a 3D paper model:
cast-iron ends whose armrests roll over into a scroll, four seat planks and two back boards, all in the city's bottle
green (`pieces/bench3d.js`). Copenhagen's register gives where a bench stands but not which way it faces, so the
facing comes from what is round it (`core/plan/benches.js`): its back to a facade, hedge or fence (and set back
against it), else facing the water, else square to the nearest way; the cemetery's benches face their path. A bench
is solid along its length.

The neighbourhood's own playgrounds are laid out by hand from photos (`src/data/signature-playgrounds.js`, with the
photos each is read from) instead of the filled-in equipment, and called by their names: the Bermuda Triangle in
Nørrebroparken (MONSTRUM's crashed plane in three pieces and a shipwrecked galleon with a slide; the play area now
reaches out to it), Guldberg Byplads (sand-coloured rubber hills with holes, a white tent) and the playground in
Udbygade (playhouse, tower with slide, basket swing, spring rider, sand). Positions are right to a few metres, read
off photos against the mapped outlines; correct them on site.

## The camera along the street

Down a street the camera turns to look along it (up to 45°, eased slowly), so the blocks stand either side of the
walker instead of between him and you; in parks and squares it eases back to north, and at the map view it stays
north. The arrow keys and the pad turn with it: up is always away from you. Parked cars are about two spaces in five,
so the kerbs breathe.

## The ground up close

The ground streams with the world's tiles, in three layers (`world/ground.js`). A soft base sheet from the overview
alone, printed at once, so there is never a hole. Over it, the full ground at about 2.5 pixels a metre, a 100 m chunk at
a time as the tiles round the walker load, dropped when he is far: nothing waits for tiles he is nowhere near, and the
play area can grow without one huge sheet. And round his feet it is printed once more, a 50 m square at a time and
about five times sharper (`world/ground-detail.js`, which prints the chunks too): the same streets, lawns and paint, drawn by the same layers with a kit that
tears and washes by where things are, so the squares meet without a seam (`world/ground-kit.js`), plus what only
shows up close: granite slabs in rows on the pavements with a strip of cobbles by the kerb and the kerbstone's grey
edge, grain in the asphalt, manhole covers and drains, pavers on footways and squares, grass in tufts (snow with
hollows in winter). Squares are printed nearest first, a few a frame, and dropped behind him; `?nodetail` leaves the
close-up out. The miniature lens blurs less than it did, so more of the street stays sharp.

## Finding your way

The settings live in `src/config.js` (`TOY`, `WALK`, `ZOOMS`, `NEARBY`), so they are easy to tune; each style's own
look (colours, camera, lens) lives in its `settings.js`.

- **True layout, quicker legs:** every street, block and path is where it really is (1 unit = 5 m). Walking is
  1.25 units/s, so crossing a 300 m chunk takes about 50 seconds; Shift runs 2.2× faster. A bike is the quick way
  across: about twice a walk, a Christiania a little less.
- **Toy scale:** what is built is true height: 3 m storeys over a 5 m shop floor, trees, sheds and walls as tall as
  real ones. People and what they use (benches, bike racks, signs, play kit, graves) are 2× life, so the walker
  (3.5 m) stands under the shop signs, between the doors. Streets are drawn 1.4× wider than mapped, landmarks 1.3×
  taller than life. All of it is `TOY` in `src/config.js`, in metres as drawn.
- **Where children play:** equipment OpenStreetMap maps in a playground stands where it is mapped; the rest is filled
  in by the playground's size (a 70 m² corner gets a spring rider and a sandpit, the 2,600 m² one by Nørrebroparken
  nine pieces: swings, basket swing, slide, climbing frame, seesaw, roundabout, playhouse...), off the pitches mapped
  inside it. Kindergarten yards are playgrounds for small children; school yards get a chalk hopscotch court, and
  every school and kindergarten a flagpole with the Danish flag. Pitches get goals, hoops, a table-tennis table or a
  skate ramp by their mapped sport, and white lines; mapped fences and hedges round all of these stand up.
- **Streets a child learns to read:** zebra crossings painted where they are mapped, traffic lights with a green man
  at the ones with signals, a blue crossing sign at the others, Copenhagen's yellow bus stops, and the benches, bike
  racks, bins, picnic tables and drinking taps OpenStreetMap maps. Streets are drawn wider than mapped, so something
  mapped on the kerb is moved straight out onto the pavement rather than dropped; things that crowd each other are
  nudged apart.
- **Never lost behind a block:** a building standing between the camera and the walker sinks into its own footprint
  while he is behind it (lying down it would cover the street); a wall or tree folds down, always away from him; both
  rise again when he walks out (papercraft).
- **Shops on the ground floors:** every named shop, café, bakery, school and library OpenStreetMap places in a block
  (about 130 in the play area) gets a shopfront on that block's street facade: a lit window, a door, an awning
  coloured by kind (food, shops, everyday, culture) and its name on the fascia. Stand in front of one and the label
  names it ("Lagkagehuset · Bageri · bakery").
- **Landmarks:** four churches stand whatever the distance, each built from its own shape
  (`src/data/building-shapes.js`, folded by `styles/papercraft/pieces/architecture.js`): volumes fitted to the mapped
  footprint, with the form each source describes. *Hellig Kors* (Storck, 1887–90): long nave and chancel in one, a
  three-sided chancel, transepts with a slender flèche over the crossing, and the tall tower toward Kapelvej with
  stepped corner buttresses, four pointed gables and an eight-sided copper spire. *Brorsons* (Th. Jørgensen,
  1898–1901): an equal-armed cross with a central tower the nave's width under a curved pyramid roof. *Simeons*
  (Magdahl Nielsen, 1914): a Greek cross, the chancel to the north-east, the tower to the south-west under a baroque
  spire with onion domes. *Anna* (Jensen-Klint, finished 1928): three wings round a courtyard open to Bjelkes Allé,
  stepped gables to the street, two roof lanterns. Red brick and red tile throughout (Brorsons' wall and tower-roof
  colours are this game's reading). **Heights are estimates**, drawn 1.3× life so you can steer by them. A test checks
  every shape against its footprint (`tests/shapes.test.mjs`). Flags mark Nørrebros Runddel, Folkets Park and Hans
  Tavsens Park, Blågårds Plads, Sankt Hans Torv and Dronning Louises Bro between the lakes. Fingerposts point to
  Superkilen, beyond the walkable area, with the distance.
- **Schools:** every building mapped as a school or kindergarten, or standing in a school's or kindergarten's grounds,
  has its look: Copenhagen's municipal school of the 1880s–1900s for schools (red brick, tall paired windows in white
  frames, light floor bands, a dark plinth, a slate roof, four tall floors unless mapped, the school's name on its
  longest wall: Nørrebro Park Skole, once Jagtvejens Skole of 1888; Blågård Skole's buildings of 1890 and 1903;
  Guldberg Skole), and a low, light house with coloured window frames for kindergartens. Academies and colleges keep
  the ordinary look. Generic for the type, not likenesses.
- **Street names:** printed along every named street (repeated along long ones), on corner signs where named streets
  meet, and on the sign in the bottom-left corner for the street you are on.
- **Minimap** (bottom right; top right on a narrow screen): north up, about 600 m across, "you are here" arrow, home (the
  round's home during a walk, otherwise the start), landmarks, the play places, an arrow on the rim to Superkilen, the edge of the walkable area dashed,
  and a compass (N Ø S V) turned the way the 3D view is turned.
- **Three zooms:** the street (~70 m across, 46° down: the shop signs read), the blocks round you (~185 m) and a map
  view (~475 m across, 72° down, less blur).
- **Near stands up, far lies flat:** pieces within 300 m of the walker stand; further ones fold flat and are hidden,
  and the ground shows them printed (roofs, streets, parks). Blocks are built the first time you come near, a few per
  frame, so the load stays quick and walking never stutters. Beyond the walkable area, a veiled ring of context
  (streets, roofs, the lakes) is printed so the map view never ends in bare paper.
- **Tiles load as you walk:** the map comes in 100 m tiles. Those within 400 m of the walker are loaded and planned,
  and those more than ~520 m away are dropped, with everything on them. The flat style streams this way now; papercraft
  still loads the whole play area up front, because its ground is printed as one sheet.

Status: v0.8 (Indre Nørrebro down to the lakes, play places to find, swings and slides to have a go on), 2026-12-02. The first slice of [Nørrebro Explorer](../../README.md).

![Nørrebrogade side](docs/2026-11-24-norrebrogade-side.png)
![Hans Tavsens Park](docs/2026-11-24-hans-tavsens-park.png)

## Develop

From the repo root run `npm install` once. Then, in this folder:

```sh
npm run dev        # pack the world, serve this folder, then open http://localhost:5173/src/
                   # ...and http://localhost:5173/src/workbench/ for every paper piece on its own (docs/assets.md)
npm test           # pack the world, then the core, map, wayfinding, shop and style tests (Node, no browser)
npm run build      # pack the world, then dist/index.html + dist/world/ (hosted) and the offline single file
                   # (dist/ and world/ are not committed)
npm run pack-world # ../../data/world (full detail) -> world/ (what the game loads); dev, test and build run it first
node ../../tools/import-kk.mjs ../../data/raw/2026-11-28-kk-street-data.json   # the city's register -> data/world/kk.json
node tools/audit.mjs # placement audit: anything in a building, on a road, in water, or on top of another thing
npm run build && python3 tools/speed-check.py dist   # speed checks: start-up, memory, draw calls per zoom, a walk and
                   # a jump, against budgets (exits non-zero over one); run before merging and after the map grows
npm run capture    # headless overview frames into docs/frames/ (needs Python + Playwright); any style:
                   # python3 tools/capture.py . overview "bakery:stand=104.2,53" --style flat
```

The dev page loads three.js from a CDN and needs a local server (ES modules and tiles don't load from `file://`).
`dist/index.html` needs a server too (it fetches its tiles); the offline file needs neither.

## How it works

The game and its look are apart. `src/core/` is the game with no graphics: the map, where everything stands, walking,
collision, near and far, where you are. It describes the world as a list of plain **things** (a tree here, a block
there, a church with its tower) and keeps a small **state** (the walker, the cyclists, the zoom). A **style** in
`src/styles/` draws the things and runs the frame loop. The overlays in `src/ui/` read the state and work over any
style. Switch styles with `?style=flat` (the default is papercraft); how to write one is in
[`src/styles/README.md`](src/styles/README.md).

```
              ┌──────────────── src/core (no graphics, tested in Node) ────────────────┐
  data/ ───►  │ map/ ──► plan/ ──► world.js (things) ──► game.js: input, walking,     │
              │                                          collision, near/far, traffic,│
              │                                          places ──► game.state        │
              └───────────────┬──────────────────────────────────────┬────────────────┘
                              │ things, near/far, zoom               │ state
                    ┌─────────┴──────────┐                  ┌────────┴─────────┐
                    │ src/styles/<name>  │  draws, runs     │ src/ui (overlays)│
                    │ papercraft · flat  │  the frame loop  │ minimap, labels  │
                    └────────────────────┘                  └──────────────────┘
```

`src/main.js` opens the world in the chosen neighbourhood (`?area=`), hands the game to the chosen style (the first
tiles load, then the style builds and starts the loop, calling `game.step(dt)` every frame), then attaches the
overlays and the round.

A **game mode** (today the round, `src/core/round.js`) talks to the game through a narrow surface: `game.state`,
`game.settings` (start, home, zooms), `game.onFrame`, `game.load` / `game.goTo`, `game.toggleZoom`, and `game.query`
for questions about the world (`blocked`, `inRegion`, `onRoad`, `onCarriageway`, `nearCrossing`, `streetsNamed`). It
never reaches into the collision or the tile store (`game.colliders`, `game.map.store` are for tests and tools), so
those can change without breaking a mode. Every hook returns its unsubscribe, every overlay's `attach…()` returns a
`detach()`, and `round.dispose()` takes the round off the game: what a second neighbourhood, or a new mode, needs to
swap things in and out.

### One frame, tiles, sites

- **One coordinate frame.** Everything is measured from the north-west corner of the imported area (12.536 E,
  55.7025 N), x east, z south: the world tiles, the Assistens plan, the start, the play area. Map data is in metres; the
  game works in units (metres × 0.2). `src/core/geo.js` is the only code that knows about longitude and latitude;
  hand-written places (flags, far places) are given as longitude and latitude and turned into the frame there.
- **Tiles.** `scripts/pack-world.mjs` packs the repo's world tiles (`../../data/world`, full detail) into what the game
  loads (`world/`): de-duplicated, simplified, cut into 100 m tiles with a 30 m margin, plus an overview of the whole
  area for minimaps and the far landscape. `core/world/store.js` loads tiles round the walker and drops far ones;
  `core/world/index.js` indexes what is loaded, so "is there a building here?" looks at a few features, not all.
- **Each tile plans itself.** The neighbourhood's rules (`core/plan/neighbourhood.js`: blocks, street trees,
  playgrounds, racks, benches, corner signs) read only the tile they plan, with the tile's own random stream, so a
  tile always comes out the same, whatever is loaded round it. A thing belongs to the tile it stands on.
- **Sites.** A place with a hand-kept plan in more detail than the tiles, laid over them: Assistens
  Kirkegård (`core/sites/assistens/`: walls with gates, path kinds, notable graves, the chapel) and Superkilen's Red
  Square (`core/sites/red-square/`: its surfaces, red trees, furniture and the kit from round the world, where the city's
  park register and OpenStreetMap put them). Most of Nørrebro needs no site; the tiles are enough.
- **Always there.** Churches, flags, fingerposts and the play places' signs are made from the overview, so they stand
  whatever is loaded.

```
src/
├── index.html, styles.css   dev page and overlay styles (the build inlines both)
├── main.js                  entry point
├── config.js                game settings for every style: scale, toy scale, walking, zooms, near/far, tile loading,
│                            and areaOf(id): a neighbourhood's play area and start in units
├── data/                    hand-kept data, no logic
│   ├── sites/assistens.js   the cemetery from OpenStreetMap: outline, paths, walls, gates, trees, benches, graves
│   ├── sites/red-square.js  Superkilen's Red Square (tools/sites/red-square.mjs): surfaces, trees, furniture, kit
│   ├── landmarks.js         churches, flags and far places to steer by (longitude, latitude); point playgrounds
│   ├── places.js            what to call shops and other places, by type (Danish · English)
│   ├── neighbourhoods.js    each neighbourhood's play area and start (metres); ?area=<id>
│   ├── home-places.js       the places a child can pick as home in Find vej hjem
│   ├── play-places.js       the kinds of places to play (names, what you do there, did you know, icon, colour)
│   └── notable-graves.js    who rests where (label text)
├── core/                    the game: no graphics, no style
│   ├── geo.js               the world frame: longitude/latitude ↔ metres ↔ units (the only place that projects)
│   ├── world/               tiles: store (load, unload), features (packed data → units), spatial index, loaders
│   ├── map/                 math, sides (offset lines, bands along a street), convex parts of footprints, landmarks,
│   │                        the walk rules, play-places (where children play, from the overview)
│   ├── plan/                where things stand (seeded), per tile: neighbourhood (trees, playgrounds, corner signs),
│   │                        play (equipment, schoolyards, pitches), barriers (every mapped fence, hedge and wall),
│   │                        street (furniture, crossings), parking, shops, walkway (keeps sidewalks and cycle
│   │                        tracks clear); and for the whole map, wayfinding (fingerposts, cycle routes)
│   ├── sites/               places with their own plan, laid over the tiles: assistens/ (map, plan, things),
│   │                        red-square/ (Superkilen's Red Square: map, and the plan and things in index.js)
│   ├── world.js             the world as things (the contract with the styles): per tile, per site, always there
│   ├── kinds.js             every kind of thing and its category (a style draws unknown kinds by category)
│   ├── solid.js             how close the walker may come to each kind of thing
│   ├── game.js              the game: world, streaming, step and state, attach(style), game.map for drawing,
│   │                        game.query for game modes; hooks (onFrame, onZoom, map.onTiles) return an unsubscribe
│   ├── input.js             keyboard → intent (and a scripted input for tests)
│   ├── movement.js          walking and riding: acceleration, turning, steering a bike; stepping round what is in
│   │                        the way (MOVE_MODES: on foot, bike, Christiania, long john, short john, e-bike; jump)
│   ├── rides.js             bikes to ride: where they are parked, what is offered, getting on and off
│   ├── plan/benches.js      which way a bench faces (its back to a wall, else water, else the nearest way)
│   ├── activities.js        swings and slides: what is offered where, the motion along the kit's anchor points
│   ├── players.js           your pose as a snapshot, other players' poses (the seam for a shared game)
│   └── (src/net/room.js)    the public-room WebSocket client; solo if the Worker isn't there
│   ├── finds.js             the play places a player has found
│   ├── colliders.js         collision: the map's rules plus solid things (round ones, and runs: fences, walls,
│   │                        parked cars), and which way is out of a thing
│   ├── round.js             Find vej hjem: homes, levels, the walk, peeks, arrows, stars (asks only game.query)
│   ├── address.js           addresses typed the way children type, found on the map
│   ├── nearby.js            which things are near the walker
│   ├── traffic.js           the cyclists
│   ├── places.js            which place and street you are at
│   └── random.js            seeded randomness
├── engine/                  our engine: the paper light and scene (engine.js), prints (print.js: 2D drawing to a
│                            printed card), cards (cards.js), motion, sound, paper life. Started from xikhar's
│                            papercraft kit (MIT, LICENSE-papercraft), maintained here as our own
├── assets/                  how things look, as plain data (README.md has the format): the Copenhagen bench, the
│                            play pieces, the bikes, the trees' looks through the seasons
├── styles/
│   ├── README.md            the style interface (each style also has kinds.js: the kinds it draws itself)
│   ├── index.js             the list of styles (?style=<name>)
│   ├── papercraft/          the pop-up paper diorama
│   │   ├── index.js         the style: the engine in drive mode, build, near/far, zoom
│   │   ├── settings.js      palette, camera and lens per zoom, build budget
│   │   ├── world/           printed ground (neighbourhood, streets, site), paper pieces per kind (build.js),
│   │   │                    presenter (near/far in paper), cut-away, trees and cars as instances, camera, popup,
│   │   │                    footsteps, bike sounds, paper-life, riding (walkers on bikes), the ground printed sharper round the
│   │                    walker (ground-detail, ground-kit)
│   │   └── pieces/          how each kind looks: trees, graves, walls, chapel, blocks, churches, signs…; model.js
│   │                        builds the 3D models in src/assets/ out of paper
│   └── flat/                the flat top-down map (2D canvas): index (the style), painter (canvas and projection),
│                            ground, things, labels, walker, colours
├── ui/                      overlays for every style: minimap + compass + home (a button: it opens big-map, the
│   │                        whole neighbourhood to pick a spot and see the way there), place label, street sign, zoom
│   │                        button, sound button, language button, walking pad, play places (the find card, the
│   │                        badge and list), the have-a-go button; each attach returns detach()
│   └── round/               Find vej hjem's screens: intro, setup, hud, finish, rules, saved choice
└── workbench/               the asset workbench: every paper piece on its own (catalogue, layout, 3D bench, prints),
                             and two bikes to ride there (ride.js: walk up to one, E to get on)
world/                       the packed world (generated by npm run pack-world, not committed)
tests/
├── helpers.mjs              the world from disk, a headless game with a null style
├── core.test.mjs            the core runs headless: things, collision, walking, near/far, tiles streaming, game runs
├── map.test.mjs             geometry, the world frame, the Assistens plan against the tiles, the index, reachability
├── wayfinding.test.mjs      landmarks, corner signs, fingerposts, cyclists, wider streets, the overview
├── shops.test.mjs           shopfronts on street facades, not overlapping; "where am I" names the shop; toy scale
├── styles.test.mjs          every style draws every kind (or falls back by category); the styles index
├── style-contract.test.mjs  every style has the interface, imports only what a style may, writes only view.yaw
├── play.test.mjs            play places (kinds, names, markers at the gate), finding one, swings and slides
├── players.test.mjs         snapshots and other players: plain, checked, dropped when quiet
├── placement.test.mjs       nothing in a building, on a road, in water or on another thing; kit by size and sport
├── walkway.test.mjs         sidewalks and cycle tracks exist, nothing closes them, every sidewalk can be reached
├── round.test.mjs           Find vej hjem: homes, addresses (not kept), walks, peeks (the clock stops), arrows, stars;
│                            the round asks only game.query; hooks unsubscribe
├── register.test.mjs        trees, benches and bins where the city's register has them
├── represented.test.mjs     every mapped thing is drawn and stands where it blocks
└── assets.test.mjs          every asset uses only parts, ops and colours the builders know; assets are plain data
tools/capture.py             headless review screenshots, any style (window.__capture)
tools/audit.mjs              placement audit (the same checks as placement.test.mjs, listed per kind)
scripts/
├── pack-world.mjs           ../../data/world → world/ (packed tiles + overview)
└── build.mjs                esbuild bundle → dist/ (hosted page + tiles, and the offline single file)
```

## Sidewalks, cycle tracks and a clear way

Every ordinary street (primary to residential) has a sidewalk on both sides unless OpenStreetMap says a side has none
(`sidewalk=*`); service roads, living streets (*sivegader*) and pedestrian streets are shared space and get none. Where
OpenStreetMap tags a cycle track (`cycleway=track`, as on Nørrebrogade and Jagtvej) it is drawn as the road's outer strip,
blue, kerbed off from the cars, with a white bike every few metres; painted cycle lanes get a strip and a white line.
Parked cars stand inside the track, as in Copenhagen.

After a tile's things are placed, `src/core/plan/walkway.js` keeps the way clear: nothing solid stands on a cycle
track, and every quarter unit along every sidewalk, where the map leaves a walker's width between the kerb and the house
fronts, there must be room for him to get past. Where there isn't, the smallest things give way first: a bike rack,
a bus stop, a sign or a tree moves to the kerb's edge of the sidewalk (nothing is put on the road; a bus stop or sign
may slide a little along the kerb), and a rack, bin or bench that still blocks the way is left out. Signs, traffic lights and bus stops are moved but never removed, because they help a child find the way.
`tests/walkway.test.mjs` checks all of it, and checks that every open sidewalk can be reached from the start.

## Keeping it smooth

The papercraft style keeps what it draws small, so walking stays smooth on an ordinary laptop:
- **Trees and parked cars are instances** (`src/styles/papercraft/world/trees.js`, `cars.js`): each species is grown in
  three variants at three levels of detail (the full tree near the walker, lighter ones further off) and each car colour
  is cut once, and drawn many times in one go.
- **Things stand only within reach** (`REACH` in `world/presenter.js`, wider at the higher zooms): a bench 150 m off
  isn't built; the printed ground shows the streets and cars beyond.
- **Far pieces are taken apart** after a few seconds out of reach and built again if you come back, so a long walk
  doesn't pile up hidden pieces; hidden pieces cost nothing per frame.
- **Cut cards are simpler than their prints**: the outline cut is simplified (the edge you see is printed), and
  identical cards share one geometry (`src/engine/cards.js`).
- **Buildings stand on their real outline**, one wall card per edge cut from facade prints shared across buildings,
  and walls and hedges are boxes cut from shared prints, each merged into a few draws.
- `window.__style.pieces()` in the console (open the game with `?debug`) lists what stands now, by kind.

## Notes on accuracy

- Placed from OpenStreetMap: the outline, the yellow wall and inner section walls (open at the 13 gates and where paths
  cross), ~75 paths, the chapel's footprint and angle, hedges, notable graves.
- Trees, benches, bins, bike racks and parked cars come from Copenhagen Municipality's street register (Københavns
  Kommune's open data; `tools/import-kk.mjs`), with OpenStreetMap's only where the register has none near:
  - **Trees** stand where they are, inside the cemetery too (about 2,900 in the play area), each drawn as its species
    (linden, chestnut, maple, birch, poplar, oak, fruit trees, pines and more: `src/core/trees.js`), sized from its
    registered crown. Where the register leaves the species blank, the nearest named tree's species is used (rows are
    planted alike), else a likely one for the spot; such trees are marked `named: false`. Trees closer than 3 m to
    another are left out so trunks don't stand in each other's crown.
  - **Benches, tables and bins** at their registered spots (a bin next to a bench moves to the bench's end, as the
    bench is drawn twice life size); cemetery benches face the nearest path, street benches the street.
  - **Bike racks** run along the kerb beside their spot, as long as their places need.
  - **Parked cars** along each registered parking stretch: the register's count of spaces, along the kerb or at its
    marked angle (45°, 60°, 75°, 90°), about four in five spaces taken, against the kerb on the stretch's side (or in
    a row down the middle where the register puts one on a wide street). Angled rows keep their marked angle; on a
    tight street their cars are drawn a little smaller so a lane stays free. None in junctions or on crossings.
    Where the house fronts stand close to the widened street, a car moves out from the kerb until the walker fits
    past it (or the space stays empty). Cars are a little over life size beside the walker (`TOY.car`), in five kinds
    (hatchback, estate, saloon, small car, van).
  - Measured against the register (`npm test`, tests/register.test.mjs): about 90 % of its trees and over 80 % of its
    benches and bins have their game piece within 5 m. Racks moved to the kerb's edge are a little further.
- Ordinary grave plots are still placed procedurally (a staggered grid between the real trees, benches and paths);
  only notable graves are at real spots. Play equipment is OpenStreetMap's (the register rarely says what a piece is).
- Compressed: 1 world unit = 5 m; paths are drawn wider than life so the toy-scale walker fits.
- The cemetery's chapel (Valdemar Ingemann, 1867–68, now a culture house), its office and Peter von Scholten's
  mausoleum (1811) are folded on their mapped footprints with the chapel's yellow walls; roofs, windows and heights
  are this game's reading.
- Round the walls (about 860 × 870 m): every street, building footprint, park, pitch and playground from OpenStreetMap.
  **Everything the walker can bump into stands up**: every building with walls is a block on its real footprint,
  folded in convex parts so L-shapes, U-shapes and courtyards keep their shape (`core/map/convex.js`); height from the
  mapped storeys, else guessed (outbuildings and footprints under 100 m² one storey, small untagged ones two, blocks
  5–6). Open roofs (carports) stay printed, and the walker goes under them. Every mapped fence, hedge and wall stands
  as a run and stops him, open where a street, sidewalk or path passes (that is where the gate is). Footways and
  cycleways mapped along a road are drawn by the road's own sidewalks and cycle tracks, not twice. Facades and colours
  are generic; playground equipment is a 3D model of its kind (swing, slide, climbing frame...), not the exact model
  installed there.

## Credits

Map data © OpenStreetMap contributors (ODbL). Trees, benches, bins, bike racks and parking: Københavns Kommune (open
data, KBH Kort).  Our engine (`src/engine/`) started from
[xikhar/papercraft](https://github.com/xikhar/papercraft) (MIT, `src/engine/LICENSE-papercraft`). three.js (MIT).
