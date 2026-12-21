# mat-scanned: CC0 scanned surfaces for the six largest materials (D208 ruling 4, D209)

Branch `mat-scanned` from main 734e7216. Lighting and materials agent, 2026-12-20.

## 1. Inventory: what covers the screen

Measured with `tools/mat_screen_share.ts` (new, diagnostic only): each scored view opened exactly as
`scorer/ui/render.ts` opens it (state, seed 1, t 1800, tier high, matched camera), a 96 x 64 grid of rays
(`World.lightPoints` pick: first opaque surface of env, machinery, units and men), each glTF material name
resolved to its library slot as `library.ts resolveMaterial` does. "none" = not pickable: background layer
(far men and machines), dressing, transparent surfaces, sky. Main 734e7216.

Percent of the frame:

| slot | R001:A | R002:B | R003:B | R004:B | R108:A | R110:B | R111:B | R112:B | mean |
|---|---|---|---|---|---|---|---|---|---|
| mat.env.wood_plank | 12.0 | 35.0 | 33.2 | 22.3 | 16.3 | 50.7 | 25.2 | 10.9 | 25.7 |
| mat.env.steel_roof_light | 7.5 | 8.8 | 1.1 | 18.7 | 19.5 | 0.5 | 5.8 | 11.9 | 9.2 |
| mat.mach.sheet_steel | 19.3 | 3.1 | 5.7 | 1.1 | 10.7 | 0.6 | 6.7 | 7.5 | 6.8 |
| mat.mach.painted_pipe | 4.6 | 22.1 | 5.7 | 10.3 | 2.8 | 1.1 | 1.0 | 0.9 | 6.1 |
| mat.mach.cast_iron | 2.8 | 3.7 | 3.1 | 8.4 | 3.6 | 4.4 | 6.8 | 7.3 | 5.0 |
| mat.env.steel_dark | 3.7 | 2.9 | 2.5 | 7.7 | 4.5 | 3.8 | 4.6 | 4.9 | 4.3 |
| mat.env.canvas | 4.3 | 1.7 | 15.6 | 2.5 | 0.5 | 1.8 | 0.3 | 0.5 | 3.4 |
| mat.mach.oiled_wood (benches) | 2.5 | 2.8 | <0.3 | 4.1 | <0.6 | 1.3 | 3.3 | 3.1 | 2.1 |
| mat.env.glass_wired | <0.5 | 1.0 | <0.3 | <1.1 | 8.7 | 0.0 | 0.1 | 1.5 | 1.4 |
| mat.env.deck_paint | <0.5 | <0.4 | <0.3 | 7.6 | 0.0 | 0.0 | 0.0 | 0.0 | 0.9 |
| mat.env.belt_leather | <0.5 | <0.4 | 1.1 | 1.2 | 0.6 | 0.2 | 1.7 | 1.7 | 0.8 |
| mat.env.shaft_steel | 0.5 | <0.4 | 1.0 | 1.1 | 0.6 | 0.2 | 0.8 | 1.3 | 0.7 |
| mat.mach.machined_steel | 3.3 | <0.4 | <0.3 | <1.1 | 2.3 | 0.0 | 0.0 | 0.0 | 0.7 |
| mat.env.brick | <0.5 | <0.4 | <0.3 | <1.1 | 0.0 | 0.4 | 0.4 | 0.1 | 0.1 |
| mat.env.concrete | <0.5 | <0.4 | 0.3 | <1.1 | 0.2 | 0.5 | 0.5 | 0.1 | 0.2 |
| none | 37.1 | 16.1 | 29.2 | 10.4 | 27.3 | 32.1 | 39.7 | 45.6 | 29.7 |

For R001 to R004 only the 12 largest entries were logged (the first run was cut off by its own timeout
before writing its JSON); "<x" means below that view's 12th entry and is counted as 0 in the mean.
Median distance of the hits (same run): floor 2.6 to 8.7 m, painted_pipe 1.5 to 5.7 m, sheet_steel 2.4
to 8.1 m, cast_iron 8 to 19 m, steel_dark 9 to 28 m, steel_roof_light 14 to 23 m.

**Not measured:** the tour waypoints W04, W06, W08. The second run was stopped by me on the lead's
machine-overload pause (build/d171/LOCK) after R112; the JSON of R108 to R112 is in
`build/mat_share/main_b.json` (git-ignored).

Source and resolution on main, all six: **procedural** (`world/materials/gen_textures.py`, seeded numpy
noise; no image input), shipped as WebP (no KTX2 encoder on the machine, `world/tools/encode_ktx2.sh` has
never run; the runtime loads WebP).

| slot | recipe | tile | generated / shipped px | shipped px per m | aliases that land on it (examples) |
|---|---|---|---|---|---|
| mat.env.wood_plank | woodPlank | 4.0 m | 2048 / 1024 | 256 | floor of the SE block |
| mat.env.steel_roof_light | paint | 1.0 m | 1024 / 256 | 256 | roof steel, trusses |
| mat.mach.sheet_steel | metal | 0.5 m | 512 / 256 | 512 | mat.sheet_steel, mat.steel_dark, mat.steel_rolled |
| mat.mach.painted_pipe | paint | 0.5 m | 512 / 256 | 512 | mat.japan_black, mat.cast_iron_painted, mat.pipe_painted |
| mat.mach.cast_iron | castIron | 0.5 m | 512 / 512 | 1024 | mat.cast_iron, mat.cast_iron_raw, mat.mach.iron_cast |
| mat.env.steel_dark | paint | 1.0 m | 1024 / 512 | 512 | columns, girders |

The brief's list (plank floor, cast iron bodies, painted and worn steel, bench wood, belt leather, grime,
brick or concrete walls) against the measurement: bench wood (2.1 %), belt leather (0.8 %), brick and
concrete (under 0.5 %) are small in the scored views; the grime is not a material slot (it is the
`grimeModel` layer on every slot and stays as it is).

## 2. Choices

The top six by mean share are exactly the six scanned. Downloads: Poly Haven only (no ambientCG asset
was needed); details, URLs, sizes and hashes in `docs/sources.md` S376 to S378.

| slot | scan | why this physical material (period sources, not the plates) |
|---|---|---|
| wood_plank | Poly Haven *Old Wooden Floor 03* (S376), 1.2 m, worn hardwood strip | S001 p.23 "Floors in machine shop are of wood over tar rock or cinders"; plant.json `lineFinish.plankWidth` 3.5 in (hist_r18), i.e. strip flooring; maple strip the usual factory floor of the period (architecture.md: Woodward building upper floors 1-in maple). The scan's boards measure 3.6 in (seam pitch 157.5 px on its displacement map). *Wood Floor Worn* (knotty pine, 6-in boards) was fetched and rejected. |
| painted_pipe | Poly Haven *Green Metal Rust* (S377), 1.0 m | Japanned / painted iron and steel (aliases mat.japan_black, mat.cast_iron_painted): a paint film over metal with dents, scratches, pits. |
| steel_dark | same (S377) | S347 (DPL na007105, 1911): the SE block's structure is steel (columns, girders, lattice trusses), painted. |
| steel_roof_light | same (S377), lower detail | same structure, light paint, 14 to 23 m away. |
| sheet_steel | same (S377), hue not used | rolled and sheet steel guards, pans, line tables: the scratches and dents of handling wear. A scan of unpainted mill-scale steel without plate seams was not found on Poly Haven (*Metal Plate 02* has seams every 0.33 m: fetched and rejected). |
| cast_iron | Poly Haven *Rust Coarse 01* (S378), 2.2 m | grey-iron castings (S154 p.351: the flywheel "practically a thin cast-iron disk"); a sand-cast skin is pitted and scaled at the millimetre scale. The scan is more oxidised than a shop casting, so detail exponent 0.7 and 0.15 of its hue. Weakest match of the six. |

## 3. Integration

- `world/materials/scan_layer.py` (new) and a hook in `gen_textures.py gen_slot`; a slot opts in with a
  `scan` entry in `library.json` (asset, files, real size, placement and strengths, `src`).
- **Surface, not colour.** From a scan: relative luminance detail (mean 1), optional share of its own hue
  variation (`chroma` 0 to 0.25), its normal map (whiteout-blended over the recipe's normal), its roughness
  pattern (mixed into the slot's own roughness range), its displacement (into the cavity / ORM R only).
  The slot's colour, meanY and every chip, soot, oil, streak, dust, soiling, seam, nail, drip and wick term
  of the recipe stay, and so does every runtime grime term (`grimeModel`, floor mask, `grimeFlatten`,
  soak), which works on top of the textures as before.
- **Light budget unchanged.** Each scanned slot is renormalised to its meanY where it has one (floor
  0.0594, steel_dark 0.05, steel_roof_light 0.3, painted_pipe 0.035), else to the shipped mean luminance of
  its own recipe before the scan (cast_iron 0.0320, sheet_steel 0.0563). Generator log: every slot within
  0.0001 of its target.
- **Repetition.** No scan is tiled as itself. Floor: each board piece of the recipe's layout takes the
  interior of a random board of the scan (13 to choose from), at a random offset along the grain, laid end
  for end at random; layout, seams and butt joints stay the recipe's. Metals: texture bombing at generation
  time, four staggered cell grids (cells 0.125 or 0.25 m), random offset and quarter turn per cell, sin^2
  windows and a variance-preserving sum (Heitz and Neyret 2018) so the cell blend neither shows the scan's
  period nor blurs its contrast. Nothing extra is sampled at runtime.
- **Units.** Real size from each scan's record (1.199, 1.0, 2.2 m), resampled to the slot's px per metre
  with a box pre-filter; the runtime mapping (UV in metres, `tile_m`) is unchanged.
- **Floor boards at the plant width.** `params.plankWidth_m` 0.15385 -> 0.0889 m (plant.json's 3.5 in;
  45 boards per 4 m tile). The runtime's derived `uvScaleAcross` goes from 0.578 to 1.000, so the scanned
  grain is no longer squeezed across the boards (the procedural one was, unseen). `noiseGrain` 0: the
  procedural grain noise is replaced by the scan (still drawn, so every later random draw is unchanged).
- **painted_pipe tile 0.5 -> 1.0 m** at the same texel density (px 512 -> 1024, ship 256 -> 512): the
  repeat on large machine bodies is twice as far apart.
- **Floor soak flatten** recomputed by the same formula that reproduces the old value on the old file
  (mean of linear albedo x (0.5 ORM.R + 0.5)): 0.08504, 0.05452, 0.02959 -> 0.08285, 0.05341, 0.02938.
- **Normal convention.** Each scan's normal map is brought to the generator's convention by the sign of
  its correlation with the normal the generator's own formula takes from the scan's displacement (printed:
  green_metal_rust x +0.31, y -0.30; rust_coarse_01 x +0.67, y -0.83, i.e. OpenGL as labelled, Y flipped).
  The floor's displacement is too smooth to decide (r 0.00, 0.01): it falls back to the file's declared
  OpenGL convention (same flip). **Not verified in a lit render yet** (LOCK).
- **KTX2.** Not done: no KTX2/Basis encoder is installed (unchanged since 2026-12-09), and D209 approves
  only texture downloads. The new maps ship as WebP like every other slot texture. Conflict with the brief's
  "KTX2/Basis", reported, not worked around.
- `world/materials/tex_means.json` regenerated (first-view stand-in colours); `assets/tex/index.json`
  updated by the generator; `.gitignore` gains `.claude/downloads/`.

## 4. Sizes, memory, frame cost

- Shipped bytes of the 18 changed files: 488,966 -> 976,668 (+487,702 bytes, +0.47 MiB). Largest: floor
  albedo 22.9 -> 247.1 kB, floor ORM 40.6 -> 166.1 kB. Well under the +25 MB allowance. The floor albedo is
  a first-view file (normal and ORM wait for the first view, `tex` gate): about +224 kB before first view.
- GPU memory (WebP decodes to RGBA8, with mips about 1.33 x): only painted_pipe changed resolution
  (256 -> 512 px, 3 maps): +3.1 MB. All other slots keep their resolution: 0 MB.
- Draw calls: none added (same slots, same materials, no new mesh). Texture samples per material: unchanged
  (albedo, normal, ORM, plus the existing macro and floor-mask fetches); the scan is baked into the same
  three maps. D171 frame time: not expected to move from this pass (same shader, same fetches, one larger
  texture on a small share of pixels). Not measured (LOCK).

## 5. Bake

- Every scanned slot keeps its mean albedo (above), so the first-order bounce is unchanged; the lightmaps
  store light, not albedo, and the floor's board pattern is not in them. **No re-bake needed** for this pass.
  A future bake reads the new `build/tex/*.png` (the Blender material uses the same files), so it stays
  consistent.
- `npx tsx world/tools/check_bake_inputs.ts`: 91 of 91 match. Note: slot textures are not among the recorded
  bake inputs, so this check cannot see an albedo change; the meanY renormalisation is what keeps the
  bounce valid, not the check.

## 6. Evidence and reading (resumed 2026-12-21 under the lead's LOCK; branch merged with main fd863f42)

Renders, `npm run render`, 1600 px wide, photo1914, t 1800, seed 1, tier high (as round 19):
- `renders/dev/mat/scanned/main/<view>.png`, from a clean detached checkout of fd863f42 (sidecar commit
  fd863f42, treeClean true);
- `renders/dev/mat/scanned/branch/<view>.png`, from 20eb9657 (treeClean true);
- sidecars in `main/raw/`, `branch/raw/`. Views: R001_A, R002_B, R003_B, R004_B, R108_A, R110_B, R111_B,
  R112_B. Same name and size on both sides. Same sim state hash, same draw calls in every view
  (397, 497, 396, 472, 541, 519, 513, 534). Crowd record identical: only the load timings differ (D142).
- Tour (colour, 1920 px): `main/tour/`, `branch/tour/` W04_A, W06_B, W08_B.
- D137 pairs (main left, branch right): `pairs/*.jpg`. Material crops: `crops/*.jpg` (floor R001, R002,
  R110; painted stand R002; line sheet steel R001; machines R004, R111, R112; roof steel R004, R108; tour
  floor W04, W08).

Tour waypoint shares on main fd863f42 (same tool; `build/mat_share/main_tour_fd863f42.json`):
W04 floor 21.3, roof steel 17.6, deck paint 7.7, steel_dark 7.7, cast_iron 6.8, painted_pipe 6.2, bench
wood 4.6, sheet steel 3.9, none 15.3; W06 floor 31.7, roof steel 18.7, cast_iron 8.8, deck paint 7.3,
steel_dark 6.6, bench wood 5.4, painted_pipe 4.8, none 6.8; W08 floor 25.8, painted_pipe 17.5, roof steel
6.9, cast_iron 5.9, sheet steel 5.5, steel_dark 4.9, canvas belt 3.9, none 16.7 (percent).

**My reading (builder, not a blind score; D215 ruling 3 decides).**
- **Colour tour, floor: the clearest change.** On main the floor reads as clean, evenly ruled boards
  with a regular dotted line along the seams. On the branch it reads as a used hardwood floor: worn
  pale patches where the finish is gone, dents, scratches, uneven board tones. The dotted seam pattern is
  gone. Still synthetic: (1) thin bright lines on some seams in W08 (specular on the scan's seam bevel
  kept inside the board margin, or the floor normal's sign, which I could not measure: section 3);
  (2) the worn pale patches look sanded rather than oil-darkened in places: an oil-soaked shop floor
  would show fewer bright spots; (3) the oil blotches are still the same flat, sharp-edged decals
  (grime layer, not touched by this pass).
- **Photo mode, plates: the change is small.** The print step's softness and the dark floor tones absorb
  most of the new floor detail; in R002 and R110 the branch shows a little more board structure. I would
  not expect a blind critic to see a difference above ±0.2 from the floor alone.
- **Metals.** Machine bodies and posts (painted_pipe, steel_dark) gain scratches, pits and uneven paint:
  visible in the colour tour at under 3 m, nearly invisible in the plates. Raw castings (cast_iron, the
  rust scan) now read coarse and pitted at R111; plausible for a casting skin, but closer to rough stone
  than to iron in places. Roof steel at 14 to 23 m: no visible change, as expected.
- **Where it still looks synthetic, beyond this pass:** clean edges, uniform machine tone between units,
  flat decal oil stains, the regular line furniture. These are the D215 items 2 and 4 (clutter, wear
  paths), not surface texture.

## 7. Fix 1 after the dev critic (docs/qa/dev_mat_scanned.md: branch 1.99 vs main 1.97, no win)

Critic defects: (1) vises and raw castings print as granite speckle (R111, R112); (2) floor scuffs
repeat as faint rectangles (R111). Lead's note: bright seam lines in W08 (they predate the branch).

Changes (b55a391a code, 43fcd9c4 textures; library.json keeps the old values under `was`/`fix1`):
- cast_iron scan: detail 0.7 to 0.35, chroma 0.15 to 0, normalMix 1.0 to 0.35, height 0.5 to 0.2 mm,
  roughMix 0.6 to 0.3, new `smooth_m` 3 mm (drops the finest rust pits).
- floor scan: `highpass_m` 0.06 with `keepLow` 0.25 (the scan's large pale patches no longer survive as
  board-sized blocks), boardMargin 0.04 to 0.08.
- floor seams: oil wicked into the seams made them the glossiest texels (rough = lerp(r1, r0, oil)), on
  top of open 2 mm grooves. New `seamRough` 0.9 (applied after the scan) and `seamFill` 0.6 (dirt-packed
  seams, less groove depth).
- Regenerated (CPU, `-t 4 --only`): wood_plank albedo/normal/orm 257,030 / 47,320 / 256,760 bytes;
  cast_iron 10,912 / 97,304 / 107,338. Floor meanY 0.0594 kept; soak.flatten recomputed to
  [0.08161, 0.05271, 0.02907]; tex_means.json recomputed. No re-bake (means kept).

Re-render (branch 43fcd9c4, same commands, names and sizes as section 6): `branch/<view>.png`,
`branch/tour/`, pairs rebuilt in `pairs/` (main fd863f42 left). Same state hashes as main in all 8 views.
Draw calls equal in 6 views; R110 520 vs 519 and R111 514 vs 513, each with exactly +1 triangle. The
material change cannot add geometry, and the pre-fix branch matched main exactly, so I read this as a
one-triangle helper that differs between runs (not verified by a repeat run). Sidecars say
treeClean false only because the tracked render outputs were being overwritten; code tree = 43fcd9c4.
Crops (main left, branch right): `crops/R111_B_vise_fix1.jpg`, `crops/R112_B_vise_fix1.jpg`,
`crops/R111_B_floor_fix1.jpg`, `crops/W08_B_colour_seams_fix1.jpg`.

**My reading (builder; the blind critic decides).**
- **Vises (R111, R112): not fixed by this pass.** The jaw faces still print as fine salt-and-pepper
  speckle, and main shows the same speckle. So the speckle predates the scan. My unverified guess is the castIron
  recipe itself (normalStrength 2.5, fine dark flecks at print scale); I did not confirm which slot the
  vise mesh binds to; the scan's own share is
  now a soft mottle. Removing the scan (the fallback in `fix1`) would not remove it. Next step, not done:
  lower the recipe's fine-scale normal and fleck contrast for cast_iron (re-generate, CPU only).
- **Floor (R111): the block-shaped patches are gone; pale streaks remain.** The scuffs now run as pale
  streaks along single boards (board-length, not rectangles), clearly visible in the plate. They still
  read as sanded rather than oil-darkened. Possible next step: lower keepLow or clamp the scan's
  brightening (lum rel > 1) on the floor.
- **Seams (W08): the long bright dotted lines are gone**; seams now read as dark, filled joints. A few
  short bright ticks remain at board butt joints (end grain), mostly next to oil decals.
- Checks after fix 1: check:ui 13/13 (0 console, 0 page errors, 2 of 3391 frames > 100 ms incl. loads,
  0 excl.); score --skip-ui: check 1 82.4 PASS, 3 99.7 PASS, 7 100 PASS, leakage 0 hits (2
  allowlisted); 4, 5, 6 not run (scratch run). typecheck clean, vitest --maxWorkers=2 1146 pass /
  3 skipped, check_bake_inputs 91/91.
