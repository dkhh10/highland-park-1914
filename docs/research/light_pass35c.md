# Light pass 35c: the three regressions of 35b against the corrected path trace

Branch `light-pass35c` (from `light-pass35b`, main merged with D178 at 355254d1). All figures are as measured.
Machine limits held: at most 2 Cycles jobs at once (inst bake + one path trace), at most 4 Blender
processes, every process under 8 GB by its logged peak, mains power (battery 100 %, charged).

## 1. Causes

### 1.1 The lead's hypothesis (lower LODs read UV2 islands of another facing) is refuted

A diagnosis hook in `world/src/world.ts` (`diag({ envLod })`, forces every environment set to one LOD) and
`scripts/lmdiag.ts` + `lmattr.py` (runtime baked L / path-trace diffuse light, per band and per asset).

| view | band | auto | lod0 | lod1 | lod2 |
|---|---|---|---|---|---|
| R004 | ceiling | 3.09 | 2.95 | 2.66 | 2.74 |
| R004 | far wall | 1.60 | 1.50 | 1.54 | 1.57 |
| R111 | far wall | 1.56 | 1.56 | – | – |
| R001 | far wall | 0.94 | 0.90 | – | – |
| W02 | far wall | 1.11 | 1.01 | – | – |

Forcing lod0 changes little. Also ruled out, with measurements:
- runtime UV / lightmapST: `pixcheck.py` maps each path-traced pixel to its lod0 triangle and expected atlas texel;
  runtime/expected = 0.92 on purlins, 0.92 to 1.04 on walls;
- bake-time UV2 = shipped UV2 (`uv1_match.ts`): max 0.01 texel on sawtooth_tile, bay_4storey, girder,
  tarpaulin_band, all LODs; no instance with a negative determinant;
- haze in the close-up renders: changes the purlin value by 1 % (0.01755 vs 0.01779).

### 1.2 The cause: sub-texel islands of one facing cluster packed side by side (R004 ceiling, far walls)

The excess sits in two assets at every LOD: `env.shop.sawtooth_tile` (ratio about 4 at R004, 5.35 in R111's far
wall; its vertical faces 4.6x) and `env.wall.bay_4storey` (22 to 28 at R111, R001, W02; front-facing interior
concrete and brick faces about 200x). Girders read 0.8 to 0.85.

The 35b facing-rule packer puts all islands of one facing cluster in one block with `LM_GAP_SAME_PX = 0`. The ten
purlin faces of the tile that face local -z are strips 0.12 m tall: at 3.28 px/m that is 0.4 to 0.7 texel. They lie
side by side in the block. Most own no texel centre; the rest share the Gaussian (sigma 1.2) with their neighbours.
But those neighbours are different purlins with very different light: the one under the glazing receives 0.26, the
shaded ones 0.006 to 0.035 (E/pi). Same facing is not the same light.

Evidence, instance 441 (`closeup.py`, 1024 spp close-up renders; `--bake-inst` single-instance bake without the
atlas, the blur or the encode):

| purlin -z face (local z) | close-up render | single-instance bake | 35b atlas | 35c atlas |
|---|---|---|---|---|
| -2.278 | 0.0178 | 0.0164 | 0.0527 | 0.0176 |
| -3.299 | 0.0227 | 0.0254 | 0.0970 | 0.0227 |
| -5.381 (under glazing) | – | 0.258 | 0.152 | 0.249 |
| -4.320 | – | 0.035 | no texel | 0.0334 |
| -0.213 | – | 0.0061 | 0.0630 | 0.0070 |

The 35b atlas makes shaded purlins 3 to 10 times too bright and the bright one too dark: light of the glazed purlin
spread across its block. The bake itself (per face, where a face owns a texel centre) agrees with the render. My
earlier per-group mean (0.075 on all -z purlins) mixed the purlins and pointed at the bake; that was wrong. The
bay_4storey walls have the same pattern: sills 0.11 m tall (0.38 texel) next to faces of the same facing on the
other side of the wall.

Main hid this because those faces borrowed texels of other facings (the fault D169 fixed).

### 1.3 Tarpaulin band (R001)

The canvas is flat-shaded (build_env sets `use_smooth = False` on every face; lod0 has 130 of 138 positions with
more than one normal). With 35b's UV2 every facet owns its texels, so each facet's own cosine shows. This is not
fixed by 35c (section 4).

## 2. Fixes

1. `world/blender/build_env.py`: `LM_MIN_THICK_PX = 1.0`. An island of the shop instance atlas is at least one baked
   texel across its short side (stretched across that side only), so it owns a row of texel centres. Only the shop
   instance-atlas assets; shell, background and John R layouts unchanged (verified: only those GLBs changed).
2. `world/blender/light_pass.py`: surface-aware denoiser for the instance atlas (`surface_weights_blur`). The inst
   parts also bake POSITION and NORMAL (1 sample each). A neighbour counts in the Gaussian only if its normal is
   within about 25 deg (`LM_BILATERAL_COS 0.9`) and its world distance is at most 1.5 x pixel distance x the texel's
   own size in metres. On a synthetic test it leaks 0.02 -> 0.025 next to a 0.26 strip (plain Gaussian: about 0.08).
3. `light_pass.py`: bake-only smooth normals for `env.shop.tarpaulin_band` (`BAKE_SMOOTH_ASSETS`, smooth below 40
   deg). The asset keeps its normals (D087).

Constants are fixed by geometry and texel arithmetic, not by a plate or ratio (D082). Rejected variant: a
3-texel gap between islands of one cluster plus 1.5-texel minimum. It cut sawtooth_tile density 3.28 -> 0.73 px/m.

Packing density cost (px/m, lod0, main of 35b -> 35c): sawtooth_tile 3.28 -> 2.05; girder.20ft 3.84 -> 2.05;
craneway.bay 3.66 -> 3.05; bay_2storey 3.72 -> 3.65; column 5.41 -> 5.10; tarpaulin_band 67.92 -> 64.42;
bay_4storey 3.71 -> 3.71.

Geometry: `compare_glb_geometry.ts` against main on the 8 changed GLBs: `geometryAndUV0Identical: true` for all
(positions, UV0, normals, triangle counts, bounds). `check_uv2_facing`: 119 assets, 0 asset LODs share texels across
facings. `check_lod_uv2`: 119 assets, 0 LODs fail. GLB bytes (35b -> 35c): shop_se 1317724 -> 1311564,
craneway.bay 46388 -> 46088, column 11856 -> 11804, girder 11492 -> 11408, sawtooth_tile 40824 -> 41084,
tarpaulin_band 29496 -> 25988, bay_2storey 18608 -> 16184, bay_4storey 19096 -> 19084.

## 3. Bakes (shop instance atlas only; nothing else is stale: UV2 of other atlases unchanged)

| part | time (s) | peak footprint (GB) |
|---|---|---|
| inst@A | 21.4 | 5.93 |
| inst@B | 18.6 | 6.13 |
| inst (DIFFUSE 285 s, AO 44, POSITION 20, NORMAL 24) | 373.4 | 7.22 |
| instenc (surface-aware denoiser) | 56.0 | 5.07 |

A first attempt failed at once (`Mesh.shade_smooth()` takes no keyword in Blender 5.3); fixed, re-run.
Path trace (pt34.py, 640 px, 128 spp, R111 and R112, day and full): 4 renders of 44 to 48 s, peak 3.99 GB.

D178 confirmation from the path-trace log:
- `flash R111: lamp moved by the clearance rule from (170.791, 42.427, 2.438) to (170.76, 42.137, 2.438) (clearance 0.063 -> 0.316 m, runtime)`
- `flash R112: lamp moved by the clearance rule from (170.948, 42.319, 2.438) to (170.968, 42.14, 2.438) (clearance 0.144 -> 0.313 m, runtime)`
- both views: `flash near-plane mirror: 0 object(s) within 0.3 m of the lamp cast no flash shadow: []`

## 4. cmp34 against the corrected path trace

Path trace: R111 new (D178 lamp, this run); R004, R001, W02 day from 35b's run (day scene unchanged by D178).
Main: R111 re-captured on main 9245011a (D178 lamp); R004/R001/W02 main d79c7e58 (only D178 changed lighting since).
35b: R004/R001/W02 on its 256-sample atlas; R111 on its 64-sample atlas with the **old** lamp. Its R111 flash
column is therefore not like for like and is left out. Runtime / path trace, ortho-weighted linear.

### R111 (flash ratios at the D178 lamp position, main and 35c)

| band | term | main | 35b | 35c |
|---|---|---|---|---|
| floor near | day | 1.65 | 1.64 | 1.64 |
| floor near | flash | 1.14 | (old lamp) | 1.14 |
| floor near | total | 1.28 | – | 1.27 |
| floor mid | flash | 0.97 | – | 0.96 |
| floor far | flash | 0.78 | – | 0.79 |
| far wall | day | 1.12 | 1.64 | **1.11** |
| far wall | flash | 1.12 | – | 1.15 |
| ceiling | day | 0.67 | 0.87 | 0.66 |
| ceiling | flash | 2.05 | – | 2.21 |
| ceiling | total | 0.72 | 0.92 | 0.72 |

### Day views

| view | band | main | 35b | 35c |
|---|---|---|---|---|
| R004 | floor near | 1.12 | 1.13 | 1.13 |
| R004 | far wall | 0.89 | 1.33 | **0.96** |
| R004 | ceiling | 0.97 | 2.45 | **1.15** |
| R001 | floor near | 1.62 | 1.61 | 1.61 |
| R001 | far wall | 0.97 | 1.17 | **0.93** |
| R001 | ceiling | 0.58 | 0.64 | 0.55 |
| W02 | floor near | 1.19 | 1.19 | 1.19 |
| W02 | far wall | 1.15 | 1.62 | **1.22** |
| W02 | ceiling | 0.64 | 0.67 | 0.62 |

Far walls are back to within 0.07 of main at all four views. The R004 ceiling falls from 2.45 to 1.15: 0.18 above
main, but main's 0.97 came from faces reading texels of other facings. The R111 ceiling flash rises 2.05 -> 2.21
(it was 2.30 on 35b with the old lamp); not determined why. The near floor (1.6 at R111 and R001) is unchanged: it
is not lightmap work (floor atlas untouched).

## 5. Plates (main 9245011a vs 35c, photo1914, high tier, t 1800 s)

Mean grey, main -> 35c, and share of pixels changed by more than 0.02:
R001 0.294 -> 0.297 (10 %), R002 0.128 -> 0.127 (2.5 %), R003 0.112 -> 0.111 (1.3 %), R004 0.145 -> 0.158 (28 %),
R108 0.154 -> 0.151 (7.8 %), R110 0.162 -> 0.160 (9.6 %), R111 0.139 -> 0.139 (4 %), R112 0.120 -> 0.120 (6 %).
Side-by-side files: `build/p35c/pairs/<cam>.jpg` (git-ignored). Opened and described: R004 and R001. The other six
I checked only by the numbers above, not by eye.

- R004: the ceiling has fine bright lines along the purlins and girder flanges. Main has darker, patchier ceiling
  bays. The ceiling is brighter in the plate, as the 1.15 says. The far end and the stacked parts are slightly
  brighter. No blotches or stripes like 35b's.
- R001: people, line and floor are the same. **The tarpaulin band (top left) is still blotchy, with tone steps
  between facets, and now more mottled than main.** The panel left of it is mottled too.

Crops (`build/p35c/crops/`): tarpaulin (R001), R004 ceiling, R004 far wall. The bake-only smoothing did **not** fix
the tarpaulin. Not determined whether the cause is noise that the surface-aware denoiser no longer averages across
facets, or the smoothing not reaching the state-A band (the log shows it was applied to `tarpaulin_band@A`). My
recommendation stands: smooth normals in the asset (build_env, an environment-builder change that alters the normal
hash, so a D087 decision for the lead).

Walk-distance sash crops (`scripts/poses.txt`, rendered with `crops.sh`, photo1914; `build/p35c/crops/sash_walk*.jpg`).
At the east wall (X 725 ft, 4.9 m from the sash), main shows the brick panel under the sill bright white and the
pier between the sashes dark. 35c shows the panel under the sill dark, the sill top bright and **a bright vertical
strip down the middle of the pier**. 91 % of pixels change by more than 0.02 (mean 0.235 -> 0.218). I have no path
trace of this view, so I cannot tell which is right. The strip looks like a pier face lit through the sash, but
it is not verified. At the south-wall pose (`sash_walk_s`), 44 % of pixels change (0.134 -> 0.127); I did not
inspect it by eye. No seams or bleeding at the sash glazing bars in either.

## 6. Bytes

| atlas | main | 35b | 35c |
|---|---|---|---|
| shop_se.inst.lm.webp | 8,879,800 | 6,695,766 | 8,188,414 |
| shop_se.inst.lm.low.webp | 701,210 | 819,452 | 817,224 |
| other atlases | – | – | unchanged from 35b |

The inst atlas grows 1.49 MB over 35b (less blur, so more detail to code), but stays 0.69 MB under main.
First-view bytes (fv_bytes.ts, 50 Mbit, scorer method): main 7,637,072 B (180 requests, ready 2829 ms);
35c 7,872,956 B (178 requests, ready 3207 ms), +235,884 B.

## 7. Checks

- typecheck: 0 errors.
- vitest: 1037 pass, 3 skipped, 1 fail: `scorer/test/scorer_v04.test.ts` "a stale allowlist entry fails check 7..."
  (the leakage "748" false positive, not mine). Hashes containing 748 changed against main:
  `assets/light/shop_se.lightmap.json` sha256 of `mach.bg.pipe_drop` (`c59d7837…d748c628…`, from 35b's bg bake) and
  `assets/light/johnr_fa.lightmap.json` sha256 of `env.johnR.sash.16x8_5_vent` (`b80fec748bb8…`, from 35b's John R
  bake). scorer/ not edited.
- check:ui: 13/13, 0 console errors.
- check:photo: the first run failed R001 whitewash 0.588, R003 whitewash 1.654, tarp_mid 0.764, tarp_far 1.221 and
  R004 whitewash 1.557 against the Blender previews of the 35b bake. I re-rendered the references on this bake
  with the committed command (`scripts/preview_run.sh`, `light_pass.py -- --preview --only <id>`; peaks 4.89, 4.40,
  4.19 and 5.03 GB). The other atlases' sources (`build/light/*.lm.png/exr`) were copied from 35b's build, because
  those atlases are unchanged. After that, every R001/R003/R004 point passes (0.962 to 1.100). The only fail left is
  R108's stale reference (camera hash), the same as on main and 35b. scorer/ and the fixed points are untouched.
- tour:hash: 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04 (unchanged).

## 8. Files

`world/blender/build_env.py`, `world/blender/light_pass.py`, `world/src/world.ts` (diag envLod hook), the 8 GLBs
and `assets/manifest.json`, `assets/light/shop_se.inst.lm{,.low}.webp`, `assets/light/shop_se.lightmap.json`,
`renders/dev/light/pass35c/scripts/*`, `renders/dev/light/R00{1,3,4}_baked_*.png`, `R108_baked_*.png`,
`renders/dev/light/photo1914_exposure.json` (re-rendered references).
