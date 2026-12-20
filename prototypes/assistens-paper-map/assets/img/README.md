# Optional image slots

Drop `.webp` or `.png` files here to override the matching procedural textures on **build/deploy**. Empty slots keep
the code-drawn art. `npm run build` copies present files to `dist/img/` and writes `dist/img/manifest.json`. The
offline single-file build falls back to procedural art when that manifest cannot be fetched.

If both `slot.webp` and `slot.png` exist, **`.webp` wins**. Names must match a slot below; any other file is ignored.

## How to add art

1. Export from Gemini / Nano Banana 3 (or any editor) as `.webp` or `.png`.
2. Name the file after the slot, e.g. `facade-brick.webp`.
3. `npm run build` (or the GitHub Pages build). Reload the hosted `dist/`.

Dev (`npm run dev`) serves source files and does not copy this folder; use a build to see overrides.

## Art rules

- **Flat light.** No baked sunlight, no drop shadows, no vignette. The game lights the paper itself.
- **Near-white multiply tiles** for ground (`ground-*`): mid-grey to white grain. Dark paint would crush the sheet.
- **Hard alpha** on cut-outs and leaf clusters: opaque subject, fully transparent surround. Soft fringe below
  `alphaTest` 0.42 disappears on leaves.
- **Seamless tiles** for facades, church brick/copper, bark, and ground: left edge matches right; facades also match
  top to bottom if the tile is shorter than the wall (the print repeats the image at wall height).
- **Shop overlays** are transparent RGBA. Leave the fascia band empty or faint: the shop's OSM name is drawn on top
  in code so it stays crisp.

## Slots

| Slot | Used for | Recommended size |
|---|---|---|
| `facade-brick` | Town-house walls with `look.brick` (red and yellow brick) | 512×1024 |
| `facade-plaster` | Town-house walls without brick (plaster, concrete, wood, metal) | 512×1024 |
| `shop-food` | Food shopfront overlay | 1024×512 RGBA |
| `shop-shop` | General shop overlay | 1024×512 RGBA |
| `shop-everyday` | Everyday shop overlay | 1024×512 RGBA |
| `shop-culture` | Culture shop overlay | 1024×512 RGBA |
| `shop-school` | School / kindergarten overlay | 1024×512 RGBA |
| `church-brick` | Church nave and tower walls | 512×1024 |
| `church-copper` | Church copper spire | 512×512 |
| `leaf-linden` | Linden leaf cluster | 256×256 RGBA |
| `leaf-chestnut` | Horse-chestnut leaf cluster | 256×256 RGBA |
| `leaf-beech` | Beech leaf cluster | 256×256 RGBA |
| `leaf-maple` | Maple leaf cluster | 256×256 RGBA |
| `leaf-poplar` | Poplar leaf cluster | 256×256 RGBA |
| `leaf-yew` | Yew needle cluster | 256×256 RGBA |
| `bark` | All 3D tree trunks and branches | 128×256 |
| `walker-1` | The local (default printed walker; replaces the 3D paper model) | 512×1024 RGBA |
| `walker-2` | Girl | 512×1024 RGBA |
| `walker-3` | Boy | 512×1024 RGBA |
| `walker-4` | School kid | 512×1024 RGBA |
| `walker-5` | Mum | 512×1024 RGBA |
| `walker-6` | Dad | 512×1024 RGBA |
| `walker-7` | Grandma; granddad uses this slot too when it is present | 512×1024 RGBA |
| `bench` | Printed bench cut-out (also used when a bench has a facing) | 1024×512 RGBA |
| `grave` | Ordinary grave plot | 1024×768 RGBA |
| `notable-grave` | Notable grave | 768×1024 RGBA |
| `critter-crow` | Crow | 512×512 RGBA |
| `critter-squirrel` | Squirrel | 512×512 RGBA |
| `ground-asphalt` | Close-up asphalt grain | 256×256 near-white |
| `ground-pavers` | Close-up pavers | 128×128 near-white |
| `ground-cobbles` | Kerb cobbles | 64×64 near-white |
| `ground-lawn` | Lawn tufts | 256×256 near-white |
| `ground-grit` | Yard / playground grit | 128×128 near-white |

Species without a `leaf-*` slot (oak, birch, pine, …) keep their procedural leaf shape. Other bark patterns stay
procedural unless `bark` is present, in which case every tree uses that one tile.
