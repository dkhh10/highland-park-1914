# Light pass 20: the shop floor's pattern, from the evidence

Branch `light-pass20` from `main` 7b27442 (D097). Brief: lay the floor pattern of hist_r18 sec. 3
(D096 C1/C5, D097 rulings 2 and 3) with the existing floor-mask terms, hold each room's mean
floor albedo (no rebake), boards 3 to 4 in and parallel to the line if the existing texture can do
it, nothing fitted to a plate (D082). No Cycles was run; Blender ran only `light_pass.py
--mask-only` (no Cycles; peak footprint 1.62 GB).

## 1. What changed

| File | Change |
|---|---|
| `world/blender/light_pass.py` | `floor_mask()`: new `line_footprint()` (legs and troughs of each state, by the same rules as `cause_grime`) and `line_pattern()` (flat dark band and worn aisle, below). The pass-5 soaked strip (0.55 x Gaussian 1 ft) and men's lane (3 ft off the axis, 0.9 / 0.35) are replaced by the band and the aisle; line litter, trough spill and the line's truck-track oil edges read the new parameters. Random draws unchanged in number and order (the regenerated mask without the change was bit-identical to the shipped one, checked). `build_slot_material`: Mapping scale (1/t, k/t) with slot `uvScaleAcross` k (mirror of the runtime). |
| `world/materials/library.json` | `grimeModel.floorMask.pattern` (band, aisle, litter, tracks, each with its source or estimate); slot `mat.env.wood_plank`: `uvScaleAcross` 1.73 and `src.pass20`. |
| `world/src/materials/library.ts`, `world/src/lit/lit.ts` | `uvScaleAcross` on the slot type; `tiledUVTransform(s, sV)`; `tiledUV` takes the v scale. Same multiply-add, a different constant. |
| `assets/light/shop_se.floor_mask.webp` | regenerated from the layout (1728 x 3072, lossless, exact round trip asserted); 315 838 -> 312 918 bytes. `shop_se.lightmap.json` floorMask.bytes updated. |
| `world/tools/floor_albedo.ts` | new: CPU copy of the runtime floor albedo chain (lit.ts fromSlot, floor mode, same order and constants), stratified Monte Carlo over each room; profile across the line. |
| `world/test/lightmapBinding.test.ts` | parity test for the v-only repeat. |

No shader term was added or removed. Texture fetches of the floor material (lit.ts fromSlot,
mode `floor`, plank slot): 16 explicit `texture()`/`decode()` reads (slot albedo, ORM, normal; floor
and shell lightmap; splash, top-grime, macro and large macro; floor mask; film; two stain; strands;
two litter) plus the line-AO and probe reads, **before and after the same**. No new texture file,
no new pass. The floor mask file is 2.9 kB smaller.

## 2. The pattern (all relative to the magneto line; both states share one floor)

Footprints from the layout (light_pass.py log): State A X 529.0-593.2 ft, from 1.75 ft south of the
axis (outer edge of the under-rail troughs) to 0.53 ft north (legs); State B X 529.0-591.0 ft, 1.46
ft each side (ledge troughs, standards); end stands and the B drive counted as their axis
position +-1 ft (estimate). 0.11 % of the mask's texels changed, all within about 7 ft of the line.

| Zone | Where (off the axis Y 151.5 ft, + north) | Channel, value |
|---|---|---|
| Dark band | footprint + 0.4 m on every side (also past the two ends): A -3.06 to +1.85 ft, B -2.78 to +2.78 ft; soft edge 0.15 m | oil (R) 0.55 flat; drips, soaked trough boards, leg rings, standing ovals of `cause` on top, unchanged |
| Worn aisle | 1.0 to 2.0 m off the axis (3.28 to 6.56 ft), both sides, starting no nearer than the band edge; soft edge 0.3 m | wear (G) 0.9 |
| Litter | along the line 0.3 x Gaussian 2.2 ft; round each open trough 0.4 x Gaussian 1.5 ft | litter density (B) |
| Track oil edges beside the line | dropped (0.3 -> 0) | oil (R) |

Expected albedo Y across the line (floor_albedo.ts profile, X 532-588 ft, plank texture sampled
at random places so the zone shows and not the board that happens to lie there):

| Zone | before | after |
|---|---|---|
| South aisle, 3.3 to 6.6 ft | 0.061 | 0.085 |
| South band, -3.06 to -1.75 ft | 0.069 | 0.042 |
| Under the line, -1.75 to +0.53 ft | 0.045 | 0.040 |
| North band, +0.53 to +2.78 ft | 0.056 | 0.041 |
| North aisle, 3.3 to 6.6 ft | 0.055 | 0.078 |
| Beyond, south 6.6 to 16 ft | 0.053 | 0.054 |
| Beyond, north 6.6 to 16 ft | 0.048 | 0.048 |

Before, the lightest floor near the line was a narrow lane centred 3 ft off the axis (it lay partly
in what the evidence calls the dark strip) and the band under the line faded out within 2 to 3 ft.
After: band under and beside the line, then the lighter aisle, then the general floor.

## 3. Mean albedo per room (D097 ruling 2)

Runtime floor albedo, luminance of linear RGB, all floor terms except AO grime and line AO (both
multiplicative and unchanged by a mask change), litter specks at their sharp-image value.
Stratified Monte Carlo, the same seed before and after (`world/tools/floor_albedo.ts`, about
3.1 M samples).

| Room | Floor | Area ft2 | Before | After (mask only) | After (mask + boards) | s.e. |
|---|---|---|---|---|---|---|
| South-east block | planks | 138 804 | 0.04780 | 0.04783 | 0.04784 | 0.00002 |
| West half | wood block | 130 380 | 0.16913 | 0.16913 | 0.16913 | 0.00005 |
| North-east block | wood block | 39 732 | 0.17167 | 0.17167 | 0.17167 | 0.00008 |
| Craneway No. 1 | concrete | 47 040 | 0.13685 | 0.13685 | 0.13685 | 0.00005 |
| Craneway No. 2 strip | concrete | 13 674 | 0.13123 | 0.13123 | 0.13123 | 0.00006 |

To 3 decimals: 0.048, 0.169, 0.172, 0.137, 0.131 before and after. The pattern lies on about
1 000 ft2 of a 138 800 ft2 room, so it cannot move the room mean; the other rooms' mask is
unchanged texel for texel.

## 4. Conflicts found

1. **The 0.05 to 0.20 range cannot hold everywhere with the mean held.** The south-east room's
   mean floor albedo after all floor terms is 0.048 (the texture's 0.054 is before the oil film,
   stains and dust), already below 0.05, and at 1 ft cells its median is 0.046 (p05 0.027, p95
   0.075) before this pass. A band darker than the aisle with the mean fixed must go below 0.05.
   hist_r18 sec. 3.3 itself places the aisle at "about 0.05 to 0.10" and "the strip beside the
   line below it". After the pass: aisle 0.078 to 0.085 (inside), general floor 0.048 to 0.054
   (at the bottom edge, as before), band 0.040 to 0.042 (below, as the strip under the line was
   before: 0.045). I held the mean (the rebake rule) and followed hist_r18 for the band; this is
   for the chief architect to rule on.
2. **Plank width.** `plant.json floor.lineFinish.plankWidth` still says 6 in (environment
   builder's file, outside this brief). The material now shows 3.5 in. One of the two should be
   changed to match; I did not touch plant.json.

3. **Pale floor is not an albedo problem I could fix here.** In the colour view the floor beside
   the line at R001, R108 and W01 still reads pale grey before and after; the worn aisle is now
   lighter than before (that is the evidence's pattern, made with the unchanged wearLighten).
   With the room mean fixed, albedo can only move the pattern, not the floor's overall level. D082
   already records the R001 floor printing far above the plate's level; that gap is unchanged by
   this pass. Whether the paleness is the skylight's sheen on the floor (wear and oil lower the
   roughness) or diffuse light I did not separate.

## 5. Renders and plate comparison (after the change only)

`renders/dev/light/pass20/before|after/` (colour and photo1914 at R001, R108, R002 and the
walking-height tour view W01, t = 1800 s, seed 1; before = the 7b27442 files of this branch),
side-by-side sheets `sheet_*.jpg`, box means `boxes.json` (mean linear luminance of the output
image, box placed by the floor's distance from the axis, projected from the camera files),
evaluator outputs in `data/` (`floor_profile_before.json` is the before profile comparable with
`floor_albedo_after*.json`; the profile inside `floor_albedo_before.json` sampled the texture at
its place and is noisy).

Box means, after / before (colour; 1914 mode in brackets):

| View | Band 0.5 to 0.75 m off the axis | Aisle or band edge | Further out |
|---|---|---|---|
| R001 (south side, all in view lies within 1 m) | 0.52 m: 0.81 (0.71) | 0.63 m: 0.71 (0.62) | 0.67 m: 0.67 (0.64) |
| R108 (south side) | 0.74 m: 0.68 (0.65) | 1.19 m: 1.13 (1.13) | 1.38 m: 1.16 (1.15) |
| R002 (west end) | south 0.74 m: 0.69 (0.66); north 0.48 m: 1.06 (0.95) | north 0.95 m: 1.10 (0.97) | - |
| W01 (south side, 5.2 ft eye) | 0.60 m: 0.77 (0.71) | 0.79 to 1.55 m: 1.31 (1.27) | 2.26 m: 1.13 (1.12) |

Part of each box change is the narrower boards (a box covers other boards now): a build with the
new mask and the old board width gave R001 0.52 m 0.88 of before, R108 0.74 m 0.70, W01 aisle
1.19 and W01 2.26 m 1.11 (colour), so the pattern itself darkens the band by 12 to 30 % and
lightens the aisle by 12 to 19 % in the render. At 2.26 m (W01) the floor is lighter because the
truck tracks' oil edges are gone.

What I see against the plates, looked at only after the values were set:
- **R001.** The plate's floor right of the troughs is the darkest floor, narrow boards along the
  line. The render's strip at the trough feet is now darker (1914 mode -29 to -38 % in the boxes)
  and the boards are narrower; it moved toward the plate in tone order. It still prints much
  lighter than the plate (D082's level gap is untouched). The plate's aisle box 1 to 2 m off the
  line is not in our frame (the frame's floor reaches about 1 m off the axis).
- **R108.** The historian's boxes give the aisle 66 and the trough foot 67, nearly equal under the
  flash. The render now has the trough foot at about 0.65 of before and the aisle at 1.13: a dark
  band the plate does not show at the trough foot. **R108 moved away from the plate** here. The
  plate's halftone may not resolve the band, or the band there is narrower than at R001; I did
  not change anything for it.
- **R002.** The plate's floor is "dark and mottled", one tone; the render's south side is darker,
  the north side at the west end barely changed (that end lies at the band's soft end). Neutral
  to slightly toward.
- **Board width.** 3.5-in boards read like the R001 plate's strip flooring; the 6-in boards did not.

## 6. Checks (this branch, final tree)

- `npm run typecheck`: exit 0.
- `npx vitest run`: `Test Files  68 passed (68)`, `Tests  698 passed | 4 skipped (702)`.
- `npm run score -- --skip-ui --no-write`: check 1 82.4 PASS, check 3 99.7 PASS, check 7 100.0
  PASS, leakage scan 0 hits PASS (4, 5, 6 not run in a scratch run, as always).
- `npm run tour:hash`: `5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04`.
- `npm run check:warm-hidden`: `"pass": true`, 0 failing samples.
- `npm run check:photo`: `curve PASS (20/20, backend webgpu)`; fixed points FAIL at R108 (stale
  reference, as before) **and now also at seven floor points**:

| Point | Where (off the axis) | Final | New mask, old boards | Cause |
|---|---|---|---|---|
| R001 floor_near | +2.86 ft, north band edge | 0.423 | 0.72 | pattern (old lane removed) and boards |
| R001 floor_line | under the axis | 0.824 | 1.136 (ok) | boards |
| R001 floor_far | +5.13 ft, north aisle | 1.456 | 1.536 | pattern (aisle) |
| R003 floor_near | -2.69 ft, south band | 0.563 | 0.481 | pattern (band) |
| R003 floor_far | +41 ft, unchanged mask | 0.777 | 1.010 (ok) | boards |
| R004 floor_line | under the axis | 2.570 | 0.930 (ok) | boards |
| R004 floor_near | +2.15 ft, north band | 0.955 (ok) | 0.587 | pattern; passes only by board chance |

  The ratio compares the runtime with the Blender reference renders
  (`renders/dev/light/R00x_baked_color.png`, light pass 7c), which carry the old mask and the
  6-in boards. A 9 x 9 px block on the floor sits on one board, and the plank texture's board-to-
  board tone spread (plankToneSpread 0.35, some boards near black) makes such a point swing by a
  factor of 2 when another board lies under it. **The Blender references need re-rendering**
  (`light_pass.py --preview --only R001,R003,R004`; a Cycles render, not run here) for the floor
  points to measure light again. I did not tune anything to these points and did not touch
  `scorer/`.

## 7. Not done, uncertain

- No Blender reference re-render (Cycles), so the floor fixed points at R001, R003 and R004 fail
  against stale references (above).
- No frame timing (brief). Cost by count: no fetch, pass or texture added.
- The bounce light is not rebaked (D097 ruling 2): a darker band under the line dims the men's
  undersides a little in reality; the bake does not show it. The room means are held.
- Benches and machine tools of the background keep their pass-1/5 grime (oil pools under
  machines, standing strips at benches); the evidence is about the magneto line, and I did not
  extend the band/aisle rule to them by analogy.
- The aisle is both sides at the same wear; only the south side is in any plate.
- The band below 0.05 (conflict 1) is open for a ruling.
- plant.json plank width (conflict 2) is open.
