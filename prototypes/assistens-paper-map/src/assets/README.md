# Our assets

How things look, as plain data: parts, sizes, colours, which parts move. No three.js, no engine, no style. A style
builds them its own way. The papercraft style builds models with `src/styles/papercraft/pieces/model.js` and prints
trees with `pieces/trees.js`. `tests/assets.test.mjs` checks every spec against this format.

| File | What it holds |
|---|---|
| `shapes.js` | Helpers for writing specs: `rect`, `circle`, `ellipse` outlines, and `mix` and `shade` for colours |
| `bench.js` | The Copenhagen bench (`COPENHAGEN_BENCH`, `HEIGHT`) |
| `playground.js` | Every play piece (`PLAYGROUND`, `PLAYGROUND_KINDS`), including the signature playgrounds' plane and galleon |
| `bikes.js` | The city bike, the Christiania, the long john, the short john and the e-bike (`BIKES`), and how you sit on them (`BIKE_RIDE`) |
| `tree-forms.js` | How a tree grows as a real 3D tree (`TREE_FORMS`): its crown's outline, the branches at each level, the leaf clusters, the fine twigs, the wind, the bark. Grown by `pieces/tree3d.js`; every species, broadleaf and conifer |
| `trees.js` | Each species' leaves through the seasons (`TREE_LOOK`, `TREE_SEASONS`), the shape groups' silhouettes (`TREE_SHAPES`), the bark (`TRUNK`) |

What a thing *is* stays with the game. A tree's species, height and crown live in `core/trees.js`. Where a bench
stands and which way it faces are worked out in `core/plan/benches.js`. An asset only says how the thing is drawn.

## A model spec

```js
{
  profile: { res, edge, thickness, K, hi, lo, poleWiden, poleShade, poleLength, thinPoles, merge },
  info: { ... },        // copied into the built model's userData (a bike's saddle height, its wheelbase...)
  parts: [part, ...],
}
```

Positions use the model's own units: `[x, y, z]`, with y up and the front towards +z.

**profile** says how the model is made. Every key is optional; the default is in brackets.

| Key | What it does |
|---|---|
| `res` (0.6) | Print resolution |
| `edge` (0.012), `thickness` (0.02) | The card's printed edge and its thickness |
| `K` (1) | Cut the cards K times larger, then scale them back down, so tiny parts still print crisply (the bench uses 10) |
| `hi` (0.18), `lo` (−0.04) | How far the print lightens and darkens |
| `poleWiden` (1), `poleShade` (−0.08), `poleLength` (4) | How bars are widened, shaded and divided |
| `thinPoles` (false) | Thinner cards for thin bars (ironwork) |
| `merge` (true) | Build once and copy. Set it to false for models with moving parts, like bikes, so each one is built fresh |

**Parts**

| Part | What it makes |
|---|---|
| `{ pole: [a, b], w, c }` | A bar between two points: two strips slotted through each other |
| `{ flat: pts, c, at, ry, tilt }` | A card laid flat, like a seat or a deck (`pts` in x and −z) |
| `{ panel: art, at, ry, sx }` | A standing card facing +z. `art` is a drawing (below) or `{ plain: pts, c }` |
| `{ quad: corners, c }` | A card through 3 or 4 points in space, like a fuselage face or a fin |
| `{ tube: rings, c, cap, shade }` | A tube along z through the rings `[[z, halfW, halfH, y?], ...]` |
| `{ wheel: r, art, at, list }` | A disc that turns about x. `userData[list]` gets `{ spin, r }` |
| `{ group: [parts], at, rotate, scale, name }` | Parts that move together |

A `name` on a part or a group puts it in the model's `userData`, which is how the riding code finds a bike's `crank`
and `steer`. A colour `c` is `'#rrggbb'`, or `{ c, paint: 'planks' }` for planks with their grain showing.

## A drawing

```js
{ name, w, h, ops: [op, ...] }
```

The ops run in order on a canvas, with y up from the card's foot:

| Op | What it does |
|---|---|
| `['fill', c, how]` | Sets the fill colour. With `how = 'print'` the colour is printed on the card instead of cut |
| `['stroke', c, width, how, cap]` | Sets the line colour, width and cap |
| `['rect', x, y, w, h, radius?]` | A rectangle |
| `['ell', x, y, rx, ry]` | An ellipse |
| `['poly', pts]` | A polygon |
| `['line', pts, closed?]` | A line through the points |
| `['arc', x, y, r, a0, a1]` | An arc |

## Adding one

1. Write the spec in a new file here, or next to its kind in an existing file. Import only other files from here.
2. Build it in the style. For the papercraft style, call `createModelBuilder(H)(spec)` in a small `pieces/*3d.js`
   wrapper, as `bench3d.js` does.
3. Look at it in the workbench (`npm run dev`, then `/src/workbench/`), then run `npm test`.
