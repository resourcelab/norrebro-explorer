# How the assets are made

Everything in the papercraft style is **paper drawn in code**. There are no image files or 3D models. Each piece is
a small JavaScript function that draws on a 2D canvas, and our engine (`src/engine/`) turns that drawing into a thin
card in the 3D scene. The newer pieces are plain data in `src/assets/` (the Copenhagen bench, the play pieces, the
bikes, the trees' looks): parts, sizes and colours that `pieces/model.js` builds out of paper. `src/assets/README.md`
has the format, and new pieces should be written that way.

To work on one, open the **asset workbench**: `npm run dev`, then go to <http://localhost:5173/src/workbench/>. It
shows every piece on its own sheet, made by the game's own code, under the game's light. Click a group or a piece in
the side panel to see it alone, close up. Edit its file, reload, and you see the change. WASD walks the character
among them for scale; Z zooms; drag looks round; `?mood=dusk` or `?mood=night` tries the other lights. The **print
sheet** (`?prints`, or the link in the panel) shows the flat artwork of every piece drawn as one card, sharp, which is
the easiest way to work on a drawing.

## The path from code to screen

1. **Data says what and where.** The game core (`src/core/`) decides that there is, say, a bench at (31.1, 74.1),
   turned 0.3 rad. It knows nothing about drawing. The things come from OpenStreetMap and Københavns Kommune's
   register (trees with species, benches, bins, racks, parking).
2. **The style picks a maker.** `src/styles/papercraft/world/build.js` has one maker per kind (`bench`, `tree`,
   `block`, ...). It calls the piece's drawing code from `pieces/`.
3. **A piece is drawn in 2D.** Most pieces use `P2.drawnPiece((g, ink) => { ... })`: you draw shapes on a canvas
   with `g` (rectangles, circles, paths) and ask `ink('#colour')` for each part's colour. From one drawing the engine
   makes two things: the **cut** (the outline, traced from everything you drew) and the **print** (the coloured
   picture on the card, with a paper lip and a soft shadow round each part, so it looks like layered cut paper).
4. **The print becomes a card.** `makeCard` extrudes the outline into a thin card (0.08 units) with a paper
   texture, a kraft-paper back and a printed edge.
5. **The card stands on a hinge.** `popup(...)` puts the card on a hinge at its spot, so it can fold up from the
   page and down again. That is the rise you see when you walk into a street, and the fold when something is in
   your way.
6. **Size comes from one table.** `settings.js` `BASE` says how tall each drawing is at scale 1, and `config.js`
   `TOY.heights` says how tall it should stand in the game. `scaleOf(kind)` makes the one fit the other. If you make
   a drawing taller or shorter, update its `BASE` number (the workbench, or `window.__style.heights()` in the game,
   measures it).

## The kinds of piece

| Piece | Made as | File |
|---|---|---|
| **The characters** | Seven people to walk as (`LOOKS` in walker.js, names in `data/characters.js`): the local, a girl, a boy, mum, dad, grandma, granddad. One model, dressed by a look: coat colour and length, hair (short, long, pigtails, bun), hat (beanie, bobble, cap, flat cap, beret), scarf, beard, glasses, and what they carry (tote, backpack, handbag, walking stick). Children are the same model smaller, with shorter steps. A small 3D model: every body part is a front card with a profile card behind it, so he reads from every side. Arms and legs swing on pivots as he walks. Colours in `COLOURS`. | `pieces/walker.js` |
| **Cyclists** | One flat drawn card each (`drawnPiece`): an upright rider on a Copenhagen city bike with mudguards, spoked wheels, chain guard, dynamo lamp and leather saddle. The seed picks the look: bike colour, step-through or crossbar, basket, pannier or child seat, coat, scarf, helmet, knitted hat or bare hair. Flipped to face the way they ride. | `pieces/street.js` (`cyclist`) |
| **Trees** | A **slotted cross**: two cards through each other, so a tree has volume from any angle. The silhouette comes from the tree drawing (`pieces/tree-art.js`), tuned per shape group in `TREE_SHAPES` (round, broad, column, slender, small) and coloured in `TREE_LOOK` (leaf, trunk, berries), both in `src/assets/trees.js`. Species and heights are in `core/trees.js`. Each species is printed in 5 variants, and all the trees in the game are drawn together as instances, so 200 trees cost a few dozen draw calls. In winter the broadleaves are a bare outline (a trunk forking into limbs and twigs: `bareTree`) with snow along the limbs; spring and summer leaves come from `TREE_SEASONS` in `src/assets/trees.js`. | `pieces/trees.js`, `world/trees.js` |
| **Trees, the new 3D ones (being tried in the tree lab)** | Real 3D trees, not paper: grown from a seed by `growTree` (a stem through the crown, limbs, branches and twigs filling the crown's outline), the branches as tapered tubes with bark, the leaves as clumps of crossed leaf cards, each clump shaded as one mass. Spring, summer, autumn (thinning, with leaves on the ground) and winter (bare, with fine twigs). They sway in the wind. The form is data: `TREE_FORMS` in `src/assets/tree-forms.js`. How tall each one stands comes from the register: its crown width, else its planting year (`treeSize` in `core/trees.js`, a growth curve per species), else a typical tree's size. See them in the workbench's tree lab (`dist/tree-lab.html`, or `?only=tree-lab`). | `pieces/tree3d.js` |
| **Bench, lamp, tap** | Drawn cards. The bench (`parkBench`) is a Copenhagen park bench: dark green cast-iron ends with scrolled armrests, hardwood slats with grain and screws. | `pieces/props.js` |
| **Bin, bus stop, traffic light, picnic table, flagpole, crossing sign** | Drawn cards (`drawnPiece`). | `pieces/kids.js` |
| **Bike rack** | A drawn card: a galvanised steel rack with four parked city bikes in a staggered row, each its own colour, some with a basket or a pannier. The bikes are the cyclists' bike (`drawBike`), drawn at rack scale with bolder frames. | `pieces/street.js` (`bikeRack`, `drawBike`) |
| **Signs** | Drawn cards with real lettering: corner signs with street names, fingerposts with distances, landmark flags. | `pieces/signs.js`, `pieces/landmarks.js`, `pieces/lettering.js` |
| **Parked cars** | The only pieces built as small boxes: two side cards, a bonnet and a roof per car. Five kinds (`SHAPES`: hatchback, estate, saloon, small car, van with a livery stripe) in the common colours; the kind comes from the parking spot, so the 3D car and its print on the street agree. Side details: wheel arches, hub caps, door seams, handles, bumpers, a mirror. One template per kind and colour, made when first needed, drawn as instances. Far off they are printed flat on the street. | `pieces/cars.js`, `world/cars.js` |
| **Playground equipment** | Small 3D paper models, so a child knows them from any side: swing set on A-frames with two seats on chains, basket swing, slide with tower, ladder, roof and a chute with sides, climbing frame, sandpit with wooden edge, bucket and spade, spring-rider horse, seesaw, roundabout, playhouse. Poles are two slotted strips, seats and decks are flat cards; each model is built once and copied. Placed where OpenStreetMap maps equipment, filled in by playground size. | `src/assets/playground.js`, built by `pieces/model.js` |
| **Sport** | Drawn cards: goals, hoops, table tennis, ramp. | `pieces/kids.js` |
| **Graves** | Drawn headstones in 14 variants; notable graves are taller, with a name. | `pieces/graves.js` |
| **Walls, hedges, fences** | A **prism fold**: a long low box made of folding panels (`placeRun`), painted brick, hedge or railings. Every fence, hedge and wall OpenStreetMap maps stands this way (`core/plan/barriers.js`). | `pieces/walls.js`, `fencePaint` in `pieces/kids.js` |
| **Buildings** | Prism folds on the building's real footprint, cut into convex parts (`core/map/convex.js`) so L-shapes and courtyards keep their shape, as tall as its storeys. Blocks get a printed facade (windows, ground floor, lit windows: `facadePaint`); outbuildings a storey high get a brick or render wall with a door (`lowPaint`). | `pieces/buildings.js` |
| **Shopfronts** | A drawn card on the facade with the shop's real name, coloured by type (food, shop, school, culture, everyday). Each shop's look comes from its name: frame colour, one to three panes, the door left or right with a fanlight and house number, a striped or scalloped awning or a hanging sign, goods in the window by type (bread, books, children's drawings, shelves, clothes), and sometimes an A-board or a plant pot. | `pieces/shopfront.js` |
| **Churches, the chapel, the cemetery office, the mausoleum** | Built from hand-kept shapes fitted to their footprints (`src/data/building-shapes.js`): halls with gabled, hipped or stepped-gable roofs, three-sided chancels, towers with corner buttresses, pointed gables, spires, curved pyramid roofs, onions and lanterns, flèches and roof lanterns. Every face is a card cut from a print shared by faces of the same look and size, merged into a few draws, rising on one hinge. Buildings without a shape fall back to the old prism folds. | `pieces/architecture.js` (`landmarks.js`, `chapel.js`, `props.js` for the fallbacks and sheds) |
| **Schools and kindergartens** | The block on its outline with a school's facade (red brick, paired tall windows, floor bands, the name on the longest wall, a slate roof) or a kindergarten's (light render, coloured window frames). | `pieces/buildings.js` |
| **Crows, squirrels** | Drawn cards, animated by the engine's paper life (`src/engine/life.js`) (pecking, darting). | `pieces/critters.js` |
| **The ground** | Not pieces: one big printed sheet with streets, sidewalks, cycle tracks, parks, flat roofs and names, painted once. | `world/ground-*.js` |

## Where to start improving

- **The look of one kind:** edit its drawing in `pieces/` and check it in the workbench (`?only=bench`).
- **A new tree species or a different autumn colour:** `SPECIES` in `core/trees.js` (height, crown, shape) and
  `TREE_LOOK` / `TREE_SEASONS` / `TREE_SHAPES` in `src/assets/trees.js`.
- **A new 3D model:** a spec in `src/assets/` (format in its README), built by `pieces/model.js`.
- **Sizes:** `TOY.heights` in `config.js` for every style at once, `BASE` in `settings.js` when a drawing changes.
- **The shared palette:** `PALETTE` in `settings.js`.
- **The paper itself** (texture, edges, fold, shadows) is our engine in `src/engine/`; change it with care, since
  every piece uses it.

The flat style (`?style=flat`) draws the same things as simple 2D symbols in `src/styles/flat/things.js`, if a piece
also needs a flat version.
