# Local patches to the vendored papercraft kit

Upstream: [xikhar/papercraft](https://github.com/xikhar/papercraft), `skills/papercraft/assets/`, commit `62aca0e`
(skill v0.5.0). Only two files are changed; the rest are byte-for-byte upstream.

| File | Upstream path | Diff |
|---|---|---|
| `harness.js` | `templates/popup-3d/harness.js` | [`patches/harness.js.diff`](patches/harness.js.diff) |
| `lib/paperkit-3d.js` | `lib/paperkit-3d.js` | [`patches/paperkit-3d.js.diff`](patches/paperkit-3d.js.diff) |

In the code, each change is marked with a `local change` comment.

## Updating to a newer upstream

```sh
# from a checkout of xikhar/papercraft at the new commit
cd skills/papercraft/assets
mkdir -p /tmp/pc/lib && cp templates/popup-3d/harness.js /tmp/pc/ && cp lib/*.js /tmp/pc/lib/
cd /tmp/pc
patch -p1 < <repo>/prototypes/assistens-paper-map/vendor/papercraft/patches/harness.js.diff
patch -p1 < <repo>/prototypes/assistens-paper-map/vendor/papercraft/patches/paperkit-3d.js.diff
# resolve any rejected hunks with the list below, copy the files in, then regenerate the diffs:
diff -u --label a/harness.js --label b/harness.js <upstream>/templates/popup-3d/harness.js harness.js > patches/harness.js.diff
diff -u --label a/lib/paperkit-3d.js --label b/lib/paperkit-3d.js <upstream>/lib/paperkit-3d.js lib/paperkit-3d.js > patches/paperkit-3d.js.diff
```

Then update the commit in this file and in `README.md`, and run `npm test` and a capture.

## `harness.js`

| Change | Why |
|---|---|
| `createHarness({ walkSpeed, runFactor })`; Shift runs | the game's walking speed in units/s, and running |
| `createHarness({ drive: true })`, `H.beforeStep(fn)`, `H.drive(pose)`, `H.placeHook` | the game moves and collides the walker (core/); the harness only animates and frames him. `pose.y` lifts him off the ground (a swing, a slide: core/activities.js). `beforeStep` hooks run before the harness's own step |
| a driven hero takes no keys | the game reads the input (core/input.js) |
| `H.drive(pose)` without `drive: true`; `H.walkMove(v, dx, dz)` | a walking hero can be driven for a while (riding a bike on the asset workbench, src/workbench/ride.js) and walks on his own again when `H.driven` is null; the ride moves through the same walk field the feet use |
| `H.post` | the zooms retune the lens (haze, blur) |
| `H.sound` | the game plays its own footsteps through the same sound engine |
| `flags.QUIET_FOLDS` | no card flap sound as pieces rise and fall (pieces come and go as you walk) |
| `flags.NO_CLICK_FOLD` | a click on the scene doesn't fold the whole world flat |
| `view.pitchMin` / `view.pitchMax` | the drag-to-look range changes with the zoom |
| `flags.ASSIST` (`yawMax`, `pitchMax`, `pitchCap`, ...) | the camera looks round a tall block before it folds |
| hidden hinges skipped in the per-frame update | pieces out of reach cost nothing per frame |
| `renderer` on `window.__papercraft` | draw-call and memory counts when profiling |

## `lib/paperkit-3d.js`

| Change | Why |
|---|---|
| `makeCard` cuts its geometry from a simplified outline (Douglas-Peucker, 0.4 % of its size) | fewer triangles; the print keeps every point, so the edge you see is unchanged |
| stamped cards (`materials`) share one geometry per outline and thickness | thousands of trees from ~100 geometries |
| `mesh.userData.ownMaterials` | the presenter may dispose a piece's own prints, not shared ones |
| `crossCard` memoises its cut halves | the same outline cut the same way gives the same array, so geometry sharing works |
| hinge `h.flat` settable | a piece can fold away from the walker instead of always backwards |
| hinge `h.squash` | a building sinks straight down rather than tipping over onto the street; clears itself once standing |
| hinge `h.grow` | always rise and sink by growing (buildings on their real outline) |
| depth-of-field shader skips NaN pixels (two lines) | a degenerate sliver can't bloom into a white disc |
