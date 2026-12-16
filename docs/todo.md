# To do: the data pipelines

Short list of the pipelines that bring the real Nørrebro into the game. Tick them off as they land.

## Buildings (docs/building-data.md)
- [x] Import KK's buildings, match them to the OSM footprints, write records (heights, roofs, storeys) and the notable list
- [x] Sample landmark: Assistens Kirkegård chapel
- [x] Sample block: Rantzausgade by Brorsons Kirke, in the poster style
- [ ] Real colours: read each facade's colour from street or oblique aerial photos (needs a Dataforsyningen token or the browser)
- [x] Roll the poster style out to every building: colours by wall material and age (core/world/facades.js), neighbours
  differing; heights guessed from storeys where the city has none
- [ ] Measure ridges from the national height model (DHM) instead of guessing them from the roof pitch
- [ ] Notable buildings (15 listed, 270 SAVE 1–3): a checked shape each, as the chapel has
- [ ] Frederiksberg: its buildings aren't in KK's data (about 700 footprints unmatched, drawn from a guess); find a source

## Graves (the graves pipeline doc)
- [ ] Get the cemetery's section plan and the famous graves' positions (KK's cemetery data)
- [ ] Place the rows and plots from the plan instead of scattering them
- [ ] The notable graves (H.C. Andersen, Kierkegaard, Bohr …) on their real spots, with their own stones

## Streets (docs/street-data.md)
- [x] Roads, cycle tracks, parking lanes and painted bays; register trees, lamps, bollards and signs
- [ ] Fit the streets still without measured widths
- [x] Expand the map north-west: Nørrebroparken whole and Den Grønne Sti up to Superkilen's octopus playground
- [ ] Expand further: run every pipeline on the next tiles out

## Places in detail (sites: prototypes/assistens-paper-map/src/core/sites/)
- [x] Superkilen's Red Square: real surfaces (four-shade red clinker in herringbone), its red-leaved trees, benches,
  bins, racks, the boxing ring, swings, elephant slide, climbing frame, outdoor gym, sound system and neon signs
- [ ] Superkilen's Black Market and Green Park
- [ ] Nørrebrohallen beside the Red Square lies flat in the far views: check why it doesn't stand

## Speed
- [x] Load the map in pieces; start-up from 6.5 s to about 3.4 s
- [ ] Re-run tools/speed-check.py after each pipeline lands
