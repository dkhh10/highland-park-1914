# Light pass 39: haze west of the probe grid, the path trace's haze absorption, R001 near floor, R111 flash

Branch `light-pass39` from main 168690e6. The reference is a Cycles path trace (PT) of our own scene (D165), R111,
R004, R001 and W02 at 128 spp, 640 px, `P36_NOFLOW=1`, the D185 haze box (`build/p39/pt_old`, `pt_fix`). Bands and
glass reconstruction are cmp37's (pass 37), runtime captures by rt37.ts (`rtone.sh`). Scripts are in
`renders/dev/light/pass39/scripts/`. No atlas was re-baked; check:photo references are unchanged.

## Summary

| item | cause | fix | before -> after (day RT/PT) |
|---|---|---|---|
| 1 R004 far-wall haze | the runtime's haze source comes from the coarse probe grid, which covers only the south-east block (X 493-713 ft). West of it the texture clamps to the grid's edge. R004 looks west through the block's west wall into Craneway No. 1 (X 427-483, "nearly 100 per cent ribbed wire glass" roof, S001 p.24) and the west half: 75 % of the PT's far-wall in-scatter comes from points west of X 483. In the craneway the PT's haze source (sphere-mean radiance) is 3.3-6.8 x the clamped edge value; in the west half 0.5-1.3 x | `assets/light/shop_se.hazeFar.json`: the haze source of Craneway No. 1 and the west half, per probe level, from 72 path-traced panoramas (`hazefar39.py`). `hazeFogNode` keeps the grid's term only for its optical weight east of X 483 and adds each region's single scattering over the ray's exact segment in its X slab. ALU only, no fetch, no binding | R004 far wall 0.71 -> **0.95** (in-scatter 0.45 -> 0.98 of the PT), ceiling 0.96 -> 1.04. R001, R111, W02 unchanged (their rays stay in the block) |
| PT reference | Cycles' Volume Absorption takes density x (1 - Color), and `add_haze` left Color at the node default 0.8: the PT haze absorbed 0.2 x what shop_se.json gives (extinction 0.575 sigma, effective albedo 0.83) | `add_haze` sets the absorption colour to black (`light_pass.py`; renders only, no bake has haze). `HP_DIAG_HAZE_ABS_COLOUR=0.8` reproduces the old reference | every band 3-9 % higher against the corrected PT (table 5). Not used to accept anything in this pass; see "Reference" |
| 2 R001 near floor 1.19 | not the table alone. The excess sits in one strip, Y 150-155 ft, the floor under the magneto line's slide bays and parts troughs (trough at Y 150.2, 0.59 m up). There the PT's glossy light is half of the open floor's; the runtime's probe specular is not reduced at all: the pass-22 specular occlusion is baked L / probeCube, and over the line probeCube blends in the line grid, which is baked with the line present and is as occluded as the bake there (ratio about 1). The floor table adds about +9 % at N.V 0.2-0.3, correctly in the open floor (Y 145-150: 0.93 -> 1.00) | **not fixed**. Two variants measured and rejected (section 2) | R001 near stays 1.19 |
| 3 R111 flash far floor 0.55 | the reference, not the runtime. (a) The PT flash term was full - day of two 128-spp renders: 88 % of the far band's flash sum sat in its top 1 % of pixels. (b) The PT's haze is lit by flash light bounced off surfaces (Volume Indirect; the lamp's own volume-scatter visibility is off): 34 % of the far-floor flash in a clean flash-only PT. The runtime leaves the flash out of the haze by rule | none in the runtime. A flash-only PT option (`P39_FLASHONLY=1`, world colour black, 512 spp) | flash-only PT: near 0.95, mid 0.94, far 0.64; surface flash only (PT volume part removed): far **0.96** |
| 4 W02 pane cluster (581,102,16) | not attempted | - | - |

## 1. R004 far-wall haze

### Diagnosis (`haze39.py`)

Per pixel of cmp37's band mask: PT in-scatter Lin = Volume Direct + Indirect, PT surface = (day - Lin) / T_pt (T along
the camera ray through the PT's haze layers); runtime surface = bare_f0_nohaze, runtime in-scatter = bare_f0 - T_rt x
surface, T_rt by the runtime's own 6-step march. R004 far wall, main against the pass 38 reference:

- total 0.709 (reproduces pass 38's 0.71), surface 1.017, transmittance PT 0.898 / RT 0.832, **in-scatter 0.450**.
- Ruled out: the surfaces (1.02); the step count and extinction (the in-scatter deficit is the same with the extinction
  matched, see "Reference": 0.49); the haze box extent (the runtime has no extent; the PT box covers all blocks).
- By the end point's X (corrected PT; share of the band's PT in-scatter in brackets):

| end point X ft | runtime / PT in-scatter, main | after |
|---|---|---|
| 493-600 (in the grid) | 0.75-0.83 (17 %) | 0.89-1.14 |
| 483-493 | 0.60-0.72 (8 %) | 0.88-1.27 |
| 427-483 (Craneway No. 1) | 0.19-0.41 (8 %) | 0.77-1.14 |
| 268-427 (west half) | 0.39-0.49 (58 %) | 0.98-1.17 |

("after" is the exact form, 386b1ac9.)
| < 268 | 0.48-0.49 (9 %) | 1.16-1.35 |

Panoramas (`pano_run.sh panofar`, 128 x 64, 128 spp, state B; `panohaze39.py`) against what hazeSourceSH reads at
the same points:
- At the grid's edge (X 493, Y 140/160, 5/15 ft) PT / runtime c0 1.00-1.02: method and probes agree.
- Craneway No. 1 (X 455, Y 60-500): c0 0.028-0.039 against the clamped 0.005-0.009 (x 3.3-6.8), band-1 moment
  0.93-1.0 vertical (the glazed roof).
- West half (X 290-410): x 0.5-1.3 at 1-5 ft (rising eastward), x 0.8-1.1 at 11-15 ft. The Y 150 row at 15 ft sits in a
  glazing cavity (c0 20 x); the file takes the median over the twelve positions.

### Fix

`assets/light/shop_se.hazeFar.json` (1.5 kB, bundled with the code): per region (Craneway No. 1 X 427-483 from
plant.json `bldg.craneway1`, west half X 268-427 from the shop's `west` block) and probe level (1, 5, 11, 15 ft), c0
(rgb) and the vertical band-1 moment bUp. `gridFrom_ft` 483 is the south-east block's west wall.

`lit.ts hazeFogNode` (shop materials with the along-ray source):
1. the grid's term is scaled by its optical weight east of X 483, (1 - e^-tau s_g) or (e^-tau s_g - e^-tau) over
   (1 - e^-tau), as for a uniform haze;
2. each region adds sigma(y_m) x albedo x length x e^-tau s_m x c0(y_m) HG(g gs(y_m), up . view) over the ray's
   segment in its X slab, at the segment's midpoint; gs = bUp / (3 c0) per level, folded to constants. This sum is
   taken per vertex and passed as a varying (`vertexStage`); it is piecewise linear in the end point, so it errs
   only on triangles that straddle a slab edge. Against the per-fragment form: R004 0.30 % of plate pixels differ by
   more than 0.02, no visible edge at 2x (`build/p39/pairs/R004_ef_crop.png`).

Frame time decided the form. The first version (commit 386b1ac9) took each step's exact share east of the line and
each region's optical depth from the steps; a second (78da5f72) put that in a branch taken only by rays that reach
west of X 483. Both cost about 1.8-2.1 ms on the D171 run (every round), the branch no less than the straight code:
the cost follows the shader's size and live values, not the work done. A branch-free per-fragment form with
uniform depth (931a67bd) still cost +1.3 / +2.0 ms (the two orders). A screening run (3 rounds, `p39_scr`) split it:
the grid weight alone costs nothing (mean 12.81 against main 13.10), the region terms alone about +0.7 ms, mostly as
spikes (p99 44-47 ms against 30-34). The shipped form (9ce7742f) takes the region terms per vertex. Accuracy is the
same throughout: R004 far wall 0.95 (exact form 0.94), in-scatter 0.97 (0.95), ceiling 1.03.

Approximations: the field's mean direction is taken as vertical (the craneway's band-1 moment is 0.93-1.0 vertical; the
west half's 0.5-0.6); one source per region and level (no Y variation; the craneway's six positions vary by 10 %).
Not covered: Craneway No. 2 (Y 568-621) north of the grid, and anything east of X 713 (no view in the set reaches it).

Plates: only R004 (4.1 % of pixels changed by more than 0.02) and R003 (1.4 %) change; the far end of R004's
sightline is veiled grey, without an edge (`build/p39/pairs/crop_R004_haze.png`).

## 2. R001 near floor (not fixed)

`near39.py`, `ybin39.py`: PT glossy / runtime probe specular by plan Y (main against the pass 38 reference; the floor's
PT light in this band is 89 % glossy):

| Y ft | n | main | no table | specular occlusion off |
|---|---|---|---|---|
| 145-150 | 16029 | 1.00 | 0.93 | 1.00 |
| 150-152.5 | 7761 | **2.13** | 1.98 | 2.13 |
| 152.5-155 | 2618 | 1.36 | 1.23 | 1.36 |
| 155-157.5 | 1711 | 1.01 | 0.74 | 1.53 |
| 157.5-160 | 2017 | 1.30 | 1.11 | 1.30 |
| all | 30736 | 1.23 | 1.13 | 1.26 |

At Y 150-152.5 the runtime's floor AO is 0.70 and its baked L 0.0029 (open floor 0.0063), but the specular occlusion
is 1 (identical with it off): L / probeCube, and probeCube there blends in the line grid (2 ft, baked with the line),
which is as dark as the bake under the troughs. The PT glossy light halves from Y 145-150 to 150-155 at equal N.V.

Variants measured (day RT/PT, floor near; R001 / R111 / W02 / R004):
- a: occlusion denominator = the coarse SH alone (the field the reflection reads): 0.74 / 0.71 / 0.77 / 0.97. The
  trough strip comes right (0.75) but the open floor near the line falls to 0.67: the bake is 0.67 x the coarse field
  there. Rejected.
- b: an extra factor, the line grid's cube along the reflection over the coarse field's cube along it: 0.53 / 0.71 /
  0.64 / 0.97. Rejected: the line grid also holds the bake's proxy men, and a cosine cube along a grazing direction is
  mostly its horizontal faces.

What would fix it: the reflection's visibility at sub-probe scale under the line (a per-state reflection-occlusion
term at the floor-line atlas's resolution, or the floor table's line factor on the 2 ft line grid instead of the 20 ft
coarse grid). Both need a bake; not done in this pass.

## 3. R111 flash far floor (`flash39.py`, `flash39b.py`)

Full - day (pass 38 method), floor far band: PT 4.4e-5, runtime 2.2e-5. Trimmed means (top 1 % of PT pixels dropped)
swing from 9.8 to -0.36 per 5 m bin; 88 % of the band's PT flash is in its top 1 % of pixels. A capture with flash
scale 1 instead of 0.1 gives the same runtime value (0.50), so the runtime capture is not quantised.

Flash-only PT (`P39_FLASHONLY=1`: world colour black, lamps off by day, 512 spp; `build/p39/pt_flash`):

| band | PT flash | of it: diffuse, glossy, volume | runtime | RT/PT | RT/PT surface |
|---|---|---|---|---|---|
| near 2-6 m | 1.05e-3 | 6.8e-4, 3.6e-4, 1.2e-5 | 9.9e-4 | 0.95 | 0.96 |
| mid 6-15 m | 1.89e-4 | 9.9e-5, 7.8e-5, 1.2e-5 | 1.77e-4 | 0.94 | 1.00 |
| far 15-40 m | 3.51e-5 | 1.1e-5, 1.2e-5, 1.2e-5 | 2.24e-5 | 0.64 | 0.96 |

The PT's volume part is flash light bounced off surfaces and scattered by the haze (the lamp object's volume-scatter
visibility is off, so not direct). The runtime leaves the flash out of the haze by rule (shop_se.json haze.source). If
the rule is to hold for the reference too, the PT should exclude the bounced share as well; that is a decision, not
made here. No runtime change.

## Reference: the PT haze absorption

`voltest.py`: a 10 m box of Volume Absorption, density 0.1, colour 0.8 gives T 0.811 (exp(-0.2) = 0.819); colour 0
gives 0.354 (exp(-1) = 0.368). `add_haze` never set the colour, so every PT with haze since pass 2 had absorption 0.2 x
(1 - albedo) sigma. Fixed in `add_haze` (renders only). Bands against both references, day RT/PT, floor near / mid /
far / far wall / ceiling:

| view | main, PT old | 39, PT old | main, PT fixed | 39, PT fixed |
|---|---|---|---|---|
| R111 | 0.93 / 0.85 / 0.93 / 1.01 / 1.04 | same | 0.97 / 0.88 / 0.98 / 1.09 / 1.10 | same |
| R004 | 1.01 / 1.01 / 0.87 / **0.71** / 0.96 | 1.01 / 1.01 / 0.87 / **0.95** / 1.04 | 1.04 / 1.05 / 0.92 / 0.79 / 1.04 | 1.04 / 1.05 / 0.92 / 1.04 / 1.12 (exact form) |
| R001 | **1.19** / 1.06 / 0.92 / 0.99 / 1.02 | same | 1.23 / 1.10 / 0.97 / 1.07 / 1.10 | same |
| W02 | 0.87 / 0.92 / 0.95 / 1.02 / 1.11 | same | 0.90 / 0.97 / 1.00 / 1.11 / 1.19 | same |

Why everything rises against the fixed PT: the PT's haze now absorbs as specified, so less light reaches every surface,
while no bake has haze (`hazeInBake` is empty). The runtime's surfaces are lit by a haze-free bake, so they are 3-9 %
brighter than the corrected PT. That is a model inconsistency (haze absent from the bake), not a reference error. I
kept the old reference for every acceptance figure in this pass so that the numbers stay comparable with pass 38, and
give the corrected one beside it. For the lead: adopting the corrected PT moves R001 near to 1.23 and W02 ceiling to
1.19, and raises the question whether the bake should carry the haze's extinction (pass 4 rejected haze in the bake
for another reason, hazeInBake_why).

The in-grid in-scatter also differs by view direction: east-looking views (R001, R111, W02, towards the glazing) have
runtime / PT in-scatter 1.12-1.15 on the far wall and 1.3-2.0 on the ceiling; west-looking R004 0.75-0.83 inside the
grid. That points at the phase model (HG of the field's band 0-1 fit, g gs), not at the source level. Open.

## Frame time (D171)

`uncapped_abc.sh 4`, BASEPORT 5710, high tier uncapped, WebGPU 2560 x 1440, M = 168690e6, L = 9ce7742f. Machine not
quiet (load 6-13, thermal 1-2, other apps running): main itself measured 13.54-13.82, above its 13.29 reference.

| order | main mean | 39 mean | delta | per round (39 - main) | medians main / 39 |
|---|---|---|---|---|---|
| M then L (`p39_d171f`) | 13.82 | 13.93 | +0.11 | +0.15, +0.10, +0.11, +0.33 | 12.95 / 12.30 |
| L then M (`p39_d171f_rev`) | 13.54 | 13.90 | +0.36 | +0.44, +0.44, +0.34, +0.02 | 12.65 / 12.35 |

Mean of the two orders +0.24 ms, against about 0.2 ms headroom (13.29 -> 13.5): **at the limit, possibly just over**.
Medians are lower for 39 in both orders. Earlier forms, for the record: 386b1ac9 +2.0 (one order), 78da5f72 +1.8 (one
order), 931a67bd +1.3 / +2.0.

### Cost cut after review (main 11e3f81c merged)

The lead's quiet runs (`p39_quiet*`, 16 paired rounds, b52eb0a0) gave +0.4 ms mean. Where it came from:
- Not compile hitches. Frames over 25 ms are spread evenly over each 12 s run (every quartile), not front-loaded.
- They come every 3-4 frames, each followed by a 0-1 ms frame: presentation pacing, not single slow frames.
- The ordinary frames (<= 25 ms) cost the same: mean 10.36 (39) against 10.43 (main) over the 16 rounds.
- The difference is in how many frames fall into the pacing spikes (e.g. 150/140/139/184 against 129/110/179/115).
  A small extra GPU time per frame moves frames over the cadence.
- The extra GPU time is the far-field work per vertex (every camera-pass vertex) and its vec3 varying, which a
  tile-based GPU stores per vertex.

Two cuts, output-identical or near:
1. 327721a7: the vertex sum is skipped (branch) unless the vertex or the camera is west of X 483. The branch is
   coherent per object, so all geometry of the south-east block skips it. Output pixel-identical to 9ce7742f.
2. 74ebaa17: the grid's share east of the line also moves into the gated vertex stage, and the varying shrinks to
   one vec2 (the regions' luminance, the share); the regions' colour is one tint, the mean of their 5 ft tints
   (1.076 0.994 0.838). Fragment work is a multiply-add. R004 plate max difference 3/255 against 9ce7742f; bands
   R004 1.01 / 1.01 / 0.87 / **0.93** / 1.03, R001, R111, W02 unchanged from main.

D171, `uncapped_abc.sh 4` with BASEPORT 5710, main 11e3f81c run twice per round (M and N, the M-against-M control),
AC power throughout (`pmset` before, between and after), each order started only after the 1-minute load fell below 4
(load at the round starts 3.8-11.4: other agents' Blender jobs and the system's media analysis).

| run | L - M per round | N - M per round (control) | L mean | M mean |
|---|---|---|---|---|
| 327721a7 (gate only), `p39_gate2` | +0.28, -0.18, +0.16, +0.11 | +0.04, +1.24, +0.07, +0.01 | 13.36 | 13.27 |
| 327721a7, `p39_gate2_rev` | -0.18, -0.72, +0.32, -2.11 | +0.10, -0.88, -0.04, -2.42 | 13.53 | 14.21 |
| **74ebaa17** (gate + vec2), `p39_h` | -0.60, -0.09, +0.17, +0.38 | -0.71, -0.05, -0.19, +1.28 | 13.45 | 13.48 |
| **74ebaa17**, `p39_h_rev` | -0.16, -0.06, 0.00, +0.28 | -0.04, -0.09, -0.23, 0.00 | 13.55 | 13.54 |

74ebaa17 over both orders: L - M mean **-0.01 ms** (median -0.03), L - mean(M, N) -0.01; the control N - M mean
-0.004 with a per-round spread up to 1.3 ms (forward) and 0.23 ms (reverse). In the cleaner reverse order L - M is
+0.015 and L - N +0.10. Within the noise of this window the cost is not distinguishable from zero and is under the
+0.15 ms limit on both baselines; the absolute 13.5 ms figure is the lead's to judge on a quiet machine (main itself
read 13.48-13.54 here against 13.18 in QA round 18).

Ordinary frames (<= 25 ms) in the same runs: L 10.81-12.51, M 10.58-12.59, N 10.46-11.97 (no consistent
difference).

## Checks (at 9ce7742f; repeated at 74ebaa17 below)

- `npm run typecheck` 0; `npm test` 100 files, 1069 passed, 6 skipped (new: `world/test/hazeFar.test.ts`, 4).
- `npm run check:ui` 13/13, 0 console errors.
- `npm run check:photo` FAIL on one item only: "R108 stale reference" (camera file hash 40aaf32bd656 against
  18e2228df035 in `scorer/ui/fixed_points.json`). The R108 camera file is unchanged on this branch; the failure comes
  from main. The other 37 points are ok, R004 whitewash 0.999 and floor_far 1.009 among them.
- `npm run tour:hash` 5e1760b2...7e04, unchanged.
- `npm run score -- --skip-ui`: leakage 0 hits, 2 allowlisted.
- First-view bytes 4,523,464 B (main 4,522,398; +1,066 B, the haze file).
- No atlas re-baked; no glb changed; check:photo references unchanged.
- Plates main | 39: `build/p39/pairs_f/*_pair.png`. Changed (> 0.02): R004 4.07 %, R003 1.45 %; the rest 0.00-0.03 %
  (crowd motion). Crops `build/p39/pairs_f/crop_R004.png`, `crop_R003.png`.

### Checks at 74ebaa17 (main 11e3f81c merged)

- typecheck 0; `npm test` 100 files, 1069 passed, 6 skipped; check:ui 13/13, 0 console errors.
- check:photo: the same single failure as main (R108 stale camera hash), 37 points ok.
- tour:hash 5e1760b2...7e04; score `--skip-ui` leakage 0 hits, 2 allowlisted.
- First-view bytes 4,523,578 B (main 4,522,398; +1,180 B).
- Bands (pass 38 reference): R004 1.01 / 1.01 / 0.87 / 0.93 / 1.03; R001 1.19 / 1.06 / 0.92 / 0.99 / 1.02; R111 day
  0.93 / 0.85 / 0.93 / 1.01 / 1.04; W02 0.87 / 0.92 / 0.95 / 1.02 / 1.11 (all but R004's far wall as main).
- Plates against the reviewed b52eb0a0: max 3/255 in every view, 0.000 % of pixels over 0.02. Pairs main | 39 in
  `build/p39/pairs_h/`.

## Open

1. R001 near floor 1.19 (section 2): needs a sub-probe reflection occlusion under the line; a bake.
2. Which PT reference to adopt (section "Reference"); and whether the bake should carry the haze's extinction.
3. Haze phase: in-grid in-scatter 1.12-1.15 (east-looking far wall), 1.3-2.0 (ceilings), 0.75-0.83 (R004).
4. Flash in the PT's haze via bounced light (section 3): exclude it from the reference or not.
5. Craneway No. 2 and the regions east of the grid have no haze source of their own.
6. W02 pane cluster (581,102,16) at 4.07: not attempted.
7. D171: 74ebaa17 measures -0.01 ms against main (both orders, with control); the absolute figure needs a quiet machine.
8. check:photo R108 stale camera hash (from main).
