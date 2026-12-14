# Building data: true sizes, roofs and facades

How the game's buildings get their real heights, roofs and looks. The plan is in the doc *Nørrebro buildings: pipeline
for true sizes, roofs and facades*; this file is the working recipe. Every step is a tool in `tools/buildings/` that
reads the step before and writes one file in `data/world/buildings/`, so any step can be run again on its own.

## Run it

```sh
node tools/buildings/import.mjs data/raw/2026-12-14-kk-buildings.json   # 1. the city's buildings -> kk-buildings.json
node tools/buildings/match.mjs                                          # 2. matched to the game's footprints -> match.json
node tools/buildings/records.mjs                                        # 3. a record per footprint -> records.json
node tools/buildings/notable.mjs                                        # 4. the notable buildings' worklist -> notable.json
```

Results on 2026-12-14: 2,877 of the city's buildings in the map's box; 1,614 of the game's 1,936 footprints matched (the
rest are mostly in Frederiksberg, a separate municipality outside the city's data); roofs 298 flat, 759 pitched, 556
mansard; 286 notable buildings (15 listed, 270 rated SAVE 1 to 3), 1 checked so far (the chapel).

## Where the data comes from

**Copenhagen's map service** (Københavns Kommune, KBH Kort WFS, `https://wfs-kbhkort.kk.dk/k101/ows`, no key, CC BY
4.0). The container and the Mac can't reach it, so it is fetched in the built-in browser, like the street data
(`docs/street-data.md`):

1. Open `https://wfs-kbhkort.kk.dk/k101/ows?service=WFS&version=1.0.0&request=GetCapabilities` in the built-in browser.
2. In the page, fetch `k101:bygning` and `k101:fredede_bygninger_save` for the map's box as GeoJSON in EPSG:4326
   (`&outputFormat=json&srsName=EPSG:4326&maxFeatures=10000&bbox=12.541,55.6835,12.566,55.6965,EPSG:4326`), keep the
   fields `import.mjs` reads, and save one bundle `{ source, fetched, bboxLonLat, buildings: [{ p, g }], save: [...] }`
   through a download link. Save it into the project and move it to `data/raw/<date>-kk-buildings.json`.

What the layers hold:

| Layer | What it gives |
| --- | --- |
| `bygning` | GeoDanmark footprints measured at the roof's edge, each corner with its height above sea level (`metode_3d: Tag`), joined to the building register BBR: storeys, year built, roof material, wall material, use, and the city's estimate of the gutter's height above the ground (`tagrendehoejde_estimat`) |
| `fredede_bygninger_save` | the national register of listed and preserved buildings (FBB): SAVE value 1 (highest) to 9, and whether it is listed (`fredet`) |
| `kulturarv_bevaringsvaerdige_bygninger_kp24` | the municipal plan's preserved buildings (SAVE 1 to 3, built up to 1990): the list that lasts when FBB closes at the end of 2026 |
| `bygning_bbr_kbh`, `bygning_kk`, `tmf_bygning` | the same buildings with other register fields (owner, use), not needed yet |

**What the heights mean.** A footprint's lowest corners are its gutters; the ground is the lowest corner less the city's
gutter estimate. Corners that stand higher are gables or taller parts: up to 7 m over the gutter they are taken as the
ridge (or a gable's top), higher than that as a tower or a taller wing (`tall`). Where nothing climbs, the ridge is
estimated from the roof's material (tiles 45°, slate 40°, sheeting 35°, felt 30°) and the building's depth (`ridgeFrom:
'pitch'`).

## What is still to come

- **Ridges measured, not estimated:** Danmarks Højdemodel's point cloud (8 points a m² since 2018) through Dataforsyningen
  needs a free account and token. With it, a step between 2 and 3 reads each roof's ridge and shape from the points.
- **Facade colours and windows:** the oblique aerial photos (Skråfoto, Dataforsyningen, same token) seen straight on per
  wall: wall colour, window rows and columns, doors and shopfronts. Brick in the register is often rendered, so the
  colour has to come from the photos.
- **Into the game for every building:** `pack-world.mjs` now carries each footprint's record into the tiles (`rec`), and a
  block with a look in `src/data/building-looks.js` is drawn by `pieces/townhouses.js`: walls to the measured gutter, a row
  of windows per storey, the roof hipped round the real outline (or a mansard with dormers) up to the ridge, chimneys, in
  the travel-poster style (warm muted colours, white frames and cornices, painted doors, shopfronts). The sample is the
  block round Brorsons Kirke on Rantzausgade (11 buildings); its colours are palette picks until photos confirm them.
  Every other block is drawn as before until it has a look; the next step gives every recorded block a look from its
  register material and the photos.
- **Notable buildings:** work down `notable.json`, listed first. Each gets a checked shape in
  `prototypes/assistens-paper-map/src/data/building-shapes.js`, as the chapel has.

## A notable building, step by step (the chapel as the example)

1. Find it on the worklist (`notable.json`): Kapelvej 4, 1862 in BBR, SAVE 2, matched to the game's footprint `w27147844`.
2. Read its plan off the city's footprint in the building's own frame (the long axis, 34.5° here): 28.1 × 8.1 m nave
   projecting 0.8 m at both ends, two 5.1 m aisles. Read the heights off its corners: gutters 5.6 m (the aisles), the
   nave's walls 10.4 m.
3. Look at photos from every side (Wikimedia Commons has free ones for most landmarks; the oblique photos once there is
   a token): what it is built of, its roof, its windows, its front.
4. Write the shape in `building-shapes.js` with the measured numbers, the estimated ones named as such in the comment,
   and `source` (data date, photos, checked date). `tests/buildings.test.mjs` keeps a checked shape's lowest gutter and
   highest wall within 0.6 m of the record.
5. Look at it in the workbench (`dist/workbench.html?only=landmarks`) and in the game beside the photos.

Sources: Københavns Kommune, KBH Kort (CC BY 4.0); BBR and FBB through the city's layers; photos of the chapel on
Wikimedia Commons (Category: Assistens Kirkegårds kapel (København): Chris06 CC BY-SA 4.0, Richard G. CC BY-SA 2.0,
Liberaler Humanist CC BY-SA 3.0), used to read the building, not copied into the game.
