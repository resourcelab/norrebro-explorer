# Street data: getting a neighbourhood's streets right

The game world is built from map data, in layers. Each layer is used for what it is best at, and a later, more exact
source wins where it has something.

| Layer | Source | What it gives | Accuracy |
|---|---|---|---|
| 1. Outline | OpenStreetMap (`tools/import-osm.mjs`) | buildings, street centre lines and kinds, areas (parks, playgrounds, water), fences, shops, what is mapped where | metres; street widths guessed |
| 2. Survey | Københavns Kommune, KBH Kort WFS (`tools/import-kk.mjs`, `tools/import-kk-streets.mjs`) | kerb lines, every painted road marking, cycle tracks with widths, traffic islands, and the street furniture where it stands: trees (species, planting year), benches, bins (by model), bike racks, bollards, lamp posts, signs, bus stops, signals, parking | centimetres (surveyed) |
| 3. Imagery | GeoDanmark spring orthophotos, Dataforsyningen WMS (`orto_foraar`, about 10 to 12.5 cm a pixel) | what neither has: checking the layers above, markings and surfaces the register lacks, the look of a place | as the photo |

Layer 2 is the one that makes a street look like itself: where the kerbs really run, where the bike symbols, stop
lines, give-way teeth, arrows, crossings and blue cycle crossings are painted, and where each bench and bin stands.
Copenhagen publishes all of it as open data (CC BY 4.0), in the city's own register, so nothing has to be guessed from
pictures for the streets it covers.

## Layer 2, step by step

1. **Fetch.** The WFS (`https://wfs-kbhkort.kk.dk/k101/ows`, no key) serves each layer as GeoJSON for a bounding box:
   `?service=WFS&version=1.0.0&request=GetFeature&typeName=k101:<layer>&outputFormat=json&SRSNAME=EPSG:4326&BBOX=<w,s,e,n>,EPSG:4326`.
   Our build machines can't reach the host, so the fetch runs in a browser (the Claude desktop app's browser pane, or
   any browser's console on that host): it fetches the layers below for the map's box plus a margin, keeps only the
   properties the game uses, rounds coordinates to about a centimetre, and saves one bundle,
   `<date>-kk-<area>-streets.json`, into `data/raw/`.
2. **Import.** `node tools/import-kk-streets.mjs data/raw/<bundle>.json` projects it into the world frame (the OSM
   import's: metres from the map's north-west corner) and writes `data/world/kk-streets.json`.
3. **Pack.** `npm run pack-world` (in the prototype) puts it into the game's tiles. It also **fits every road to its
   kerbs**: walking each street's centre line, it measures on both sides how far the carriageway's kerb and the cycle
   track's outer kerb really are, and stores those widths with the street (`fit`). The game then draws that road at its
   real widths instead of OpenStreetMap's guess, which is what lets the register's furniture stand exactly where the
   city has it.
   A road whose kerb the register has on one side only (the municipal border runs down Åboulevard's middle) is
   measured on that side and mirrored; 349 of the 412 roads fit. The rest are Frederiksberg's (outside the city's
   register: GeoDanmark covers them) and short stubs, drawn at OpenStreetMap's guessed width.
4. **Play.** The ground prints the kerbstones and every marking where they are; the kerbs stand up as low granite
   strips; benches, bins, racks, street trees, lamp posts (`mast`) and road signs (`skilte_total`, the Danish codes
   drawn as the plates a child knows: bans, orders, warnings, give way, stop, P) keep their spots (stepping at most
   1.5 m aside where two drawn larger than life would stand in each other); bollards (`pullert`) stand exactly where
   they are, on the road too, where a row of them closes a street; a rack the city stands in a parking lane stands
   there, and no car parks on it. Beside a road still at its guessed width, a register spot can fall on the drawn road
   and the thing moves out onto the pavement.

The layers in the bundle: `vejkant` (kerbs, typed: carriageway, cycle track, path, driveway), `afmaerkning_total`
(all road markings, typed), `cykelsti` (cycle tracks, with width), `blaa_cykelfelt`, `fodgaengerfelt`, `helle`
(islands), `chikane`, `baenke_borde_puma` (benches and tables, by model), `affaldskurve_puma` (bins, by model),
`cykelstativ`, `pullert`, `gadetraer`, `mast`, `skilte_total`, `stoppesteder_movia`, `trafiksignal_oversigt`,
`p_pladser`, `dp_byinventar_p`, `dp_lege_aktivitetselementer_p`, `legeplads`, `dp_belaegninger`, `rist`. The service
has about 180 more (pavements' materials, hedges, playground equipment, park furniture...).

## Layer 3, the imagery (next)

GeoDanmark's orthophotos are free with a free Dataforsyningen user and token (keep the token out of the repo: an
environment variable on the machine that fetches). Planned uses, in order of value:

- **A check:** each tile's photo under the packed data, side by side (`tools/preview.py` grows an `--ortho` mode),
  so a misplaced bench or a missing crossing shows at a glance.
- **What the register lacks:** in other municipalities, or on private ground (courtyards, school yards). White road
  paint on asphalt separates well in a 10 cm photo: thresholding inside the road surface, then thinning to lines,
  finds lane lines, stop lines and crossings; a person (or Claude, looking at the tile) confirms them before they join
  the data. Kerb lines show as the edge between two surfaces.
- **The look:** the colour of a pavement, a square's paving pattern, the trees' crowns as they are.

Imagery is a check and a filler, not the source: a register surveyed to the centimetre beats anything traced from a
photo, and photos lag, shade and hide things under trees and cars.

## Another neighbourhood

The same steps, with the new area's box: OpenStreetMap first, then the municipality's register if it has one (most
Danish municipalities publish through GeoFA and GeoDanmark: kerbs are `Vejkant` in GeoDanmark everywhere in Denmark,
with Dataforsyningen's free token), then imagery for the rest.
