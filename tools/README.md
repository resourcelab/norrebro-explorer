# tools

Scripts that turn OpenStreetMap into the game's world data. Run them from the repo root.

## import-osm.mjs: OpenStreetMap extract → world tiles

```sh
node tools/import-osm.mjs data/raw/2026-11-23-inner-norrebro-osm.json data/world --tile=100
# or: npm run import-osm -- data/raw/<extract>.json data/world
```

Input: an OpenStreetMap API `map.json` (or Overpass JSON) export. Output: `data/world/` (format in `data/README.md`).
It works for any area: point it at a different extract to build a different neighbourhood.

### Getting an extract

The OpenStreetMap API returns at most 50 000 nodes per request, so fetch a larger area in pieces and merge them:

```
https://api.openstreetmap.org/api/0.6/map.json?bbox=<west>,<south>,<east>,<north>
```

Nørrebro (12.536, 55.6835 → 12.566, 55.7025: inner Nørrebro, Nørrebroparken and Superkilen) was fetched as twelve
pieces (3 × 4). Merge the quarters' `elements` (drop
duplicate `type`+`id`), set `bbox: [west, south, east, north]` on the merged object and save it to
`data/raw/<date>-<area>-osm.json`.

## preview.py: a top-down picture of the tiles

```sh
python3 tools/preview.py data/world docs/world-preview.png 0.6    # 0.6 pixels per metre
```

Needs Pillow (`pip install -r requirements-dev.txt`). Useful to check an import by eye.

## Prototype tools

The papercraft prototype has its own, in `prototypes/assistens-paper-map/`: `scripts/pack-world.mjs` (packs
`data/world/` into the tiles the game loads: simplified, with a margin, plus an overview) and `tools/capture.py`
(headless screenshots).

## buildings/: the city's buildings → heights, roofs and the notable buildings' worklist

```sh
node tools/buildings/import.mjs data/raw/<date>-kk-buildings.json && node tools/buildings/match.mjs \
  && node tools/buildings/records.mjs && node tools/buildings/notable.mjs
```

Four steps, each writing one file in `data/world/buildings/`: the city's buildings in the world frame, matched to the
game's footprints, a record per footprint (gutter and ridge heights, roof, storeys, materials, preservation tier), and
the worklist of notable buildings. How to fetch the input, and what comes next: `docs/building-data.md`.

## sites/red-square.mjs: Superkilen's Red Square → site data

```sh
node tools/sites/red-square.mjs data/raw/2026-12-16-red-square-kk.json data/raw/2026-12-16-red-square-osm.json
```

Reads the two extracts cut to Den Røde Plads (the city's park register from KBH Kort's WFS: surfaces, grass and beds,
trees, benches, bins, bollards, posts, bike racks, play and fitness pieces; and OpenStreetMap: the outline, the boxing
ring, the skate area, the swings, the round bench, the cycle path) and writes
`prototypes/assistens-paper-map/src/data/sites/red-square.js`, all as longitude and latitude, so moving the map frame
needs no rerun. Trees the register lists twice are kept once. What no map has (the neon signs, the sound system) is
placed by hand in the game's site, `core/sites/red-square/map.js`.
