# vendor/papercraft

Plumbing from the papercraft agent skill, copied in so the project builds without the skill installed.

- Source: https://github.com/xikhar/papercraft (`skills/papercraft/assets/`), commit `62aca0e`, skill v0.5.0
- License: MIT (see `LICENSE`)

| File | From |
|---|---|
| `harness.js` | `templates/popup-3d/harness.js` (renderer, light, lens, hinges, walking, camera) |
| `lib/*.js` | `lib/` (paper kit 2D/3D, motion, life, sound) |
| `examples/countryside.js` | `examples/countryside.js` (tree / pine / wood prints reused for the trees and benches) |

Two files differ from upstream, `harness.js` and `lib/paperkit-3d.js`; every other file is as copied. Each change is
listed, with why, in [`PATCHES.md`](PATCHES.md), and `patches/` holds the exact diffs against upstream `62aca0e`, so
the changes can be re-applied to a newer copy of the skill. Edit a vendored file only together with its patch and
`PATCHES.md`.
