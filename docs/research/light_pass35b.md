# Light pass 35b: the path-trace flash shortfall, and the joint re-bake on the facing-rule UV2

Branch `light-pass35b`. It carries env-pass-dado-uv2 (facing-rule UV2 on all 119 lightmap assets) and main up to
d79c7e58 (merge 7852533d: D176, haze along the ray and the load race). Before this pass, 54 bake hashes were stale
and the whole plant drew probe-lit. Rules held: D082 (no parameter tuned to a plate ratio), D087 (no geometry
change), no downloads, no edits to `scorer/`. Scripts are in `renders/dev/light/pass35b/scripts/`. Evidence is in
`renders/dev/light/pass35b/{flash,pairs_sel,sidecars,zoom,cmp,bytes}/` (full-size plates and raw crops not committed; JPEG copies of the pairs and zooms).

Commits: 855657e4 (flash fix), b335a24c (shop bake), 4e2d0cd9 (John R bake), bf7bb9fe (shop instance atlas at 256
samples), plus the final evidence and report commit.

## 1. The path-trace flash shortfall (pass 34: Cycles gave 0.75 to 0.82 of nominal)

### 1.1 Cause

At R111 the flash lamp sits 6.3 cm above a hung pipe, `env.shop.pipe_hung.20ft#AB2` (lamp at z 2.438 m, pipe top
at z 2.34 to 2.39). The pan rule (height 2.438 m, side −0.6 m) puts the lamp there. The Cycles lamp is a sphere light
of radius 0.15 m (`source_m` 0.3 / 2), so part of the emitting sphere is inside or against the pipe. Every
shadow ray that leaves the lower part of the sphere hits the pipe. The runtime flash is a three.js SpotLight whose
shadow camera has a 0.3 m near plane (`world/src/lit/lit.ts`, line 751), so the runtime never sees the pipe at all.

Diagnosis. The script is `flashdiag.py`, which renders the flash only (world strength 0). It compares Cycles
Diffuse Direct with the analytic I·cos/(π·d²) on a matte capsule and on the floor. Red channel; evidence in
`flash/fd*_R111.json`.

| variant (R111) | capsule ratio | note |
|---|---|---|
| base | 0.735 | the shortfall |
| no haze | 0.736 | the haze is not the cause |
| isolate (capsule only in the scene) | 0.992 | the scene occludes the lamp |
| isolate + haze | 0.989 | |
| no tree (light tree off) | 0.735 | sampling is not the cause |
| no soft falloff | 0.854 | it changes the near field only |
| white colour | 0.735, all channels | colour is not the cause |
| pipe hidden (fd4) | 0.989 (floor 0.999) | **the pipe is the cause** |
| isolate + pipe only | 0.736 | the pipe alone reproduces it |

Raycast (fd2): all rays from the lamp towards the lower hemisphere hit `env.shop.pipe_hung.20ft#AB2` at z 2.34 to
2.39. At R112 the same pipe is 0.144 m from the lamp. At R002, R003, R108 and R110 nothing is within 0.3 m.

### 1.2 Fix (`world/blender/light_pass.py`, commit 855657e4)

`flash_near_unblock()` copies the runtime's near plane into the reference. Every render-visible mesh whose surface
is within `FLASH_SHADOW_NEAR_M` = 0.3 m of the lamp (bounding-box prefilter, then `closest_point_on_mesh` on the
evaluated object) gets `visible_shadow = False` while the flash is on. Haze volumes are excluded. The function
logs what it changed and restores the objects from the previous call.

Cycles light linking (`light_linking.blocker_collection`) is the cleaner tool, but it had no effect here. I tried
an exclude-only collection and an include-all-others collection, and the capsule stayed at 0.735 on Metal (fd3,
fd5). I did not find out why.

Side effect: the near objects (at R111 and R112, the one pipe) also cast no shadow from the sky in that reference
render. I did not measure this. The pipe is thin and high, so the effect on the scored bands is probably small. It
is not proven.

Proof (fd6: the same views, base vs no-fix; `flash/flashdiag_*.json`):

| view, region | after fix | before fix |
|---|---|---|
| R111 capsule | 0.989 | 0.735 |
| R111 floor 2–6 m | 0.991 | 0.807 |
| R111 floor 6–15 m | 0.981 | 0.814 |
| R111 all lit pixels | 0.989 | 0.758 |
| R112 all lit pixels | 0.981 | 0.799 |
| R112 floor near | 0.990 | 0.906 |
| R002, R003, R108, R110 all lit | about 0.99 (unchanged; nothing within 0.3 m) | the same |

R003's far floor reads 0.64 in both because of real occlusion. That is not a shortfall. The remaining 1 % or so
comes from the sphere light and the haze.

**Placement question for the lead.** The pan rule puts the photographer's flash inside a hung pipe at R111 and
R112. The reference now copies the runtime, so the two agree. Physically, though, the flash is in an impossible
place. I changed no placement (D087).

### 1.3 Flash colour

Neither `flash_practice_r18.md` nor `sources.md` gives a sourced colour as a number. S320 p.257 says only "high
actinic power", which is qualitative. `magneto_B_work_content` says "magnesium, rich in blue and UV", with no
number and no source. The reference flash was (1.0, 0.97, 0.92), which was unsourced. It is now white (1, 1, 1)
in `light_pass.py`. The runtime was already white (0xffffff), so the runtime look does not change and no separate
commit was needed.

## 2. Bakes

Limits: one Cycles bake at a time (the shop and John R bakes ran one after the other, the diagnosis and path-trace
renders were not bakes), never more than 4 Blender processes, every process under 8 GB by its logged peak
footprint, mains power (battery 100 %, charged).

### 2.1 Shop (`bake_all.sh`, run shop1, 05:36–07:31; commit b335a24c)

| part | time (s) | peak footprint (GB) |
|---|---|---|
| floor (new mask) | 273.5 | 4.14 |
| shell | 102.1 | 3.44 |
| inst@A | 11.4 | 5.51 |
| inst@B | 12.8 | 5.51 |
| inst | 307.5 | 6.69 |
| instenc | 11.4 | 4.55 |
| bg | 2636 | 5.24 |
| probes | 187.1 | 2.69 |
| lineao | 16.5 | 2.88 |
| probes@A | 158.8 | 3.09 |
| probes@B | 160.9 | 3.04 |
| textures / finalize | – | 2.08 |

Background bake: 360 placements, 344 with a lightmap rect (main had 257), 36 bg assets. It includes the pass 32/33
benches and the pass 33 assets. At run time, probe-lit bg placements fall from 118 on main to 16 on the branch.

`mach.shafting.pulley.d24`: 7 bg placements, and the layout has 7. There are 503 env instances plus 56 dressing
instances, 559 in all, which matches the env report's corrected count. All env instances are linked occluders.

### 2.2 John R room (`bake_johnr.sh`, run johnr1; commit 4e2d0cd9)

| part | time (s) | peak footprint (GB) |
|---|---|---|
| floor | 157.3 | 1.92 |
| shell | 340.0 | 2.31 |
| inst | 2071.9 | 2.85 |
| probes | 83.2 | 1.93 |

### 2.3 Shop instance atlas again at 256 samples (run shop2, 08:00–08:39; commit bf7bb9fe)

The plates showed blotches and tone steps on `env.shop.tarpaulin_band` at R001 (section 3.2). The facing-rule UV2
gives that canvas 2.71 times main's texels per metre, so at 64 samples each texel was noisier. I raised
`bakeSettings.samples.instances` from 64 to 256 in `world/lighting/shop_se.json`, with the reason in
`samples_why`. This is a noise setting, chosen by looking at the baked texels, not at a plate ratio.

| part | time (s) | peak footprint (GB) |
|---|---|---|
| inst@A | 18.6 | 5.51 |
| inst@B | 26.5 | 5.69 |
| inst | 793.0 | 6.28 |
| instenc | 15.3 | 3.47 |

### 2.4 Hash checks

- The shop assets match 10 of 10, and the bg assets match 36 of 36.
- `world/test/johnRLight.test.ts` passes 5 of 5. The John R crop sidecar shows no "johnR lighting: room lightmaps
  not used, probes only" gap.
- In the branch plate sidecars, the bake status and the bg bake both read `verified`, and every asset reads
  `match`.
- The lighting tests (lightFinalize, lighting, lineProbes, lightmapEncoding, bgLate, runtime, johnRLight) pass
  72 of 72 after the 256-sample re-bake.

## 3. Plates and crops (main d79c7e58 build vs branch build)

### 3.1 Plate pairs (`pairs_sel/pixel_diff_main_vs_branch256.json`; D137 plates, photo1914 mode, t = 1800 s; render-to-render noise ≤ 1 level)

Branch with the 256-sample instance atlas:

| plate | % pixels > 10 levels | mean abs | max |
|---|---|---|---|
| R001 (A) | 8.66 | 4.78 | 163 |
| R002 (B) | 2.17 | 0.86 | 73 |
| R003 (B) | 0.53 | 0.83 | 78 |
| R004 (B) | 31.8 | 12.0 | 114 |
| R108 (A) | 6.87 | 2.11 | 88 |
| R110 (B) | 3.62 | 2.20 | 106 |
| R111 (B) | 2.11 | 1.21 | 95 |
| R112 (B) | 3.32 | 1.52 | 83 |

Between the 64-sample and 256-sample branch builds (`pairs_sel/pixel_diff_branch64_vs_branch256.json`), R001 changes most (2.4 % of pixels > 10
levels, mean 1.09). All other plates change by less than 0.4 % > 10 levels.

The exposures are the same except at R004: shadow meter 272.3 on main, 241.5 on the branch. R001 reads 437.1 on
main and 437.8 on the branch.

### 3.2 What is visible

- **R004 ceiling** (`zoom/R004_ceiling_pair.jpg`). On main the ceiling is patchy, with one bright blotch and
  lamp domes that read light. On the branch it is evenly banded: every bay strip is lit the same way, and the
  domes are dimmer. This looks like the end of cross-facing texel borrowing. However, the path trace says the
  branch ceiling is now too bright (section 4).
- **R001 tarpaulin band** (`zoom/R001_band_main_64_256.jpg`; top: main, middle: branch at 64 samples, bottom:
  branch at 256 samples). Main is smooth. At 64 samples the branch shows blotches and clear tone steps between
  UV islands. At 256 samples the blotches are mostly gone, but **tone steps at the island borders are still
  visible at this scored view**. The band is a folded canvas made of flat facets. Each facet now has its own
  texels, so the bake shows the facets (main hid them by sharing texels across facings). I read the remaining
  steps as faceting of the low-poly geometry. Smoothing them needs either geometry change (D087 forbids it in this
  pass) or smoothed normals in the bake.
- **Barrel** (`zoom/crop_barrel_bg_pair.jpg`). Main has dark diagonal smudges. The branch has one flat tone per
  stave, so the barrel looks faceted at about 3 to 4 m, which is walk-mode distance. The cause is the same as on
  the band: flat facets, each with its own texels.
- **Spoked pulleys, heaps, sort shelves, stock rack.** Main and branch look about the same. I saw no blockiness,
  bleeding or seams.
- **Pipe bench and slide.** Main has glossy streaks; the branch is matte and even.
- **Sashes.**
  - `env.johnR.sash.16x8_5_vent`, near view (`zoom/crop_sash_johnr_near_pair.jpg`), exposure 46.67 on both
    sides. On main the pier and lintel are blown white by borrowed texels. On the branch the pier is darker and
    slightly mottled, and the sash bars are darker.
  - `env.wall.sash.*` sashes in the scored plates show no seams or bleeding.
  - I dropped the walk-distance sash pose because the camera ended up inside geometry twice. That view is not
    covered.

Summary as asked:
- Blockiness: none seen.
- Bleeding: none seen. Main's white-blown John R pier and glossy pipe-bench streaks are gone.
- Seams: visible at a scored view (R001, the tarpaulin band, reduced but not removed at 256 samples). The barrel
  looks faceted at walk-mode distance.

## 4. Near floor and ceiling against the corrected path trace (cmp34.py)

The path traces were rendered with the fixed `light_pass.py` (pt1, pt2: 640 px, 128 samples, peak 3.3 GB each).
The runtime captures were made with rt34.ts. "Branch" uses the joint re-bake; R004, R001 and W02 were captured on the
256-sample instance atlas, R111 on the 64-sample one (the two differ by 0.12 levels mean on the R111 plate).
"Main" uses main d79c7e58 against the same new path trace. "Pass 34" is pass 34's figure against the old,
short-flash path trace. The values are the ratio of runtime to path trace, ortho-weighted linear.

### 4.1 R111

| band | term | pass 34 (old PT) | main vs new PT | branch vs new PT |
|---|---|---|---|---|
| floor near | flash | 1.48 | 1.15 | 1.15 |
| floor near | day | 1.67 | 1.68 | 1.66 |
| floor near | total | – | – | 1.29 |
| floor mid | flash | 1.22 | 0.91 | 0.91 |
| floor mid | day | – | 1.03 | 1.00 |
| floor far | flash | 0.63 | 0.62 | 0.64 |
| floor far | day | – | – | 0.94 |
| far wall | flash | 1.47 | 1.11 | 1.10 |
| far wall | day | 1.31 | 1.12 | **1.64** |
| ceiling | flash | 2.44 | 2.22 | 2.30 |
| ceiling | day | 0.71 | 0.67 | 0.87 |
| ceiling | total | – | – | 0.92 |

The flash fix explains most of the old flash excess on the near floor (1.48 → 1.15), the mid floor (1.22 → 0.91)
and the far wall (1.47 → 1.10). A flash excess of about 2.2 to 2.3 on the ceiling remains. The re-bake does not
change it.

The day term on the far wall rose from 1.12 to 1.64 with the re-bake. Pass 35a's open K2 item is settled: the
runtime shirt albedo (ortho, from the flash) is 0.566 against the palette's 0.570.

### 4.2 R004 (day only; no flash at this view)

| band | pass 34 | main vs new PT | branch (256) vs new PT | branch: day diffuse RT/PT, main → branch |
|---|---|---|---|---|
| floor near | 1.12 | 1.12 | 1.13 | 1.21 → 1.22 |
| floor mid | 1.39 | 1.40 | 1.40 | 1.59 → 1.57 |
| floor far | 1.09 | 1.10 | 1.10 | 1.79 → 1.80 |
| far wall | 0.85 | 0.89 | **1.33** | 2.49 → 3.74 |
| ceiling | 0.97 | 0.97 | **2.45** | 1.75 → 4.45 |

The floor does not change: the floor atlas and its mask are as before. **The ceiling and the far wall are now
brighter than the path trace.** The ceiling goes from 0.97 to 2.45 and the far wall from 0.89 to 1.33. Median
log2 runtime/path trace over the frame: +0.09 on main, +0.43 on the branch. The ratio maps are in
`cmp/ratio_R004_{main,branch,branch256}.jpg`: main's ceiling is blue in patches (too dark), the branch's ceiling
is red in regular stripes (too bright). This is a regression against the reference at a scored view. The
64-sample and 256-sample branch atlases give the same ratio (2.45), so it is not bake noise.

What I checked (`scripts/tile_facing.py`, `tris_dump.ts`, `inst_near.ts`). This is the decoded baked radiance per
material and facing, area-weighted, on the 33 sawtooth tiles and 32 girders within 20 to 30 m of the R004 camera,
main → branch (64-sample atlas):
- deck underside (`mat.env.deck_paint`, down, 33.7 m² per tile): 0.0054 → 0.0052, unchanged;
- roof steel facing −z (`mat.env.steel_roof_light`, 8.9 m² per tile): 0.0040 → 0.0301 (×7.6);
- deck faces facing +z and −z: 0.130 / 0.003 → 0.006 / 0.043 (the bright side swapped);
- girder webs (`env.shop.girder.20ft`, ±z, 2.8 m² each): 0.0001 → 0.0023 (×20);
- lod1 and lod2 of the tile give the same pattern.

In the runtime split (cmp34 `day_split`), the ceiling's lightmapped diffuse rises 2.5× (0.00055 → 0.00140), and its
probe specular rises 2.4× (4.3e-5 → 1.0e-4; the probes were re-baked too). The inst atlas has no mip chain (`lit.ts`, packed atlases sample a single level), so mip bleeding between islands
is ruled out. I did not determine which of these faces makes the bright stripes. I also did not determine whether
the branch's values are right (main's near-black girder webs and roof steel look like texels borrowed from occluded
faces) while something else is too bright. **Not determined. This needs an object-ID capture of R004 in the
runtime, or a per-object path-trace comparison.**

### 4.3 R001 and W02

Day only (no flash at either view). R001 is state A.

| view, band | pass 34 | main vs new PT | branch (256) vs new PT |
|---|---|---|---|
| R001 floor near | 1.62 | 1.62 | 1.61 |
| R001 floor mid | 1.09 | 1.14 | 1.11 |
| R001 floor far | 0.94 | 0.92 | 0.91 |
| R001 far wall | 1.07 | 0.97 | 1.17 |
| R001 ceiling | 0.60 | 0.58 | 0.64 |
| W02 floor near | – | 1.19 | 1.19 |
| W02 floor mid | – | 1.10 | 1.09 |
| W02 floor far | – | 1.03 | 1.03 |
| W02 far wall | – | 1.15 | **1.62** |
| W02 ceiling | – | 0.64 | 0.67 |

At R001 the near floor is unchanged at 1.6. The cause is still pass 34's finding: probe specular is 1.61 of the
path trace's glossy term, and lightmap diffuse is 2.3 of the path trace's diffuse. The ceiling moves slightly
towards the reference (0.58 → 0.64) and the far wall moves away from it (0.97 → 1.17). The R001 exposure moves
from 437.1 to 441.9 (shadow meter).

**Far walls are brighter at every view.** Runtime / path trace, day, main → branch:
- R111: 1.12 → 1.64;
- R004: 0.89 → 1.33;
- R001: 0.97 → 1.17;
- W02: 1.15 → 1.62.

The re-bake moves every far wall the same way, by +20 % to +50 %, and moves the floors by no more than 0.03. The
far-wall band holds brick, sash and whitewash at 20 to 40 m. Main sat closer to the path trace there. I did not
find out which of the shell, the sash instances or the probes causes this (section 7).

## 5. Bytes

### 5.1 Lightmap atlases (full resolution / low)

| atlas | main | branch | change |
|---|---|---|---|
| shop inst | 8,879,800 / 701,210 | 6,695,766 / 819,452 | −2,184,034 / +118,242 |
| shop shell | 1,121,796 / 39,698 | 1,566,288 / 45,866 | +444,492 / +6,168 |
| shop floor | 259,656 / 51,796 | 260,146 / 52,022 | +490 / +226 |
| shop bg | 2,882,844 / 212,902 | 2,566,448 / 291,450 | −316,396 / +78,548 |
| shop floor mask | 290,938 | 284,760 | −6,178 |
| John R floor | 414,388 | 414,558 | +170 |
| John R shell | 632,518 | 1,433,874 | +801,356 |
| John R inst | 1,907,916 | 1,595,034 | −312,882 |
| John R floor mask | 80,148 | 80,148 | 0 |

Totals:
- Shop at full resolution: 13,435,034 on main, 11,373,408 on the branch (−2,061,626).
- Shop low-resolution files: 1,005,606 on main, 1,208,790 on the branch (+203,184).
- John R: 3,034,970 on main, 3,523,614 on the branch (+488,644).

### 5.2 First-view bytes (scorer method, D151)

The method is `fv_bytes.ts` at 50 Mbit: the request list at "world built".

| build | bytes at world built | requests | of which lightmaps | of which glb |
|---|---|---|---|---|
| main d79c7e58 | 7,633,376 | 180 | 1,006,682 | 3,419,385 |
| branch, 64-sample inst | 7,876,783 | 178 | 1,209,564 | 3,465,201 |
| branch, 256-sample inst | 7,877,394 | 178 | 1,209,866 | 3,465,201 |

The branch is +244,018 bytes (+3.2 %), mostly the low-resolution lightmaps (+203,184) and the glbs with the new
UV2 (+45,816). **`char.worker.b1.glb` is excluded explicitly.** It is in neither request list at "world built":
both builds include D176's load-race fix. The 256-sample build reports bg bake `verified`, 344 placements, 16
probe-lit.

## 6. Checks

- typecheck: exit 0.
- tour:hash: 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04, unchanged.
- vitest: 1034 passed, 1 failed, in 93 files. The one failure is `scorer/test/scorer_v04.test.ts` check 7, the
  leakage scan (section 6.1).
- check:ui: check 5, 13 of 13 capabilities pass (webgpu). Console errors 0, page errors 0.
- check:photo: the curve passes 20 of 20. Fixed points: every R001, R003 and R004 point is ok; R108 fails as a
  "stale reference" (its camera hash differs from the one the points were picked on). Main d79c7e58 gives the same
  result (`check:photo` in a main worktree: the same R108 failure, every other point ok), so it is not a
  regression and re-rendering cannot fix it. The overall verdict prints FAIL because of R108, on main and on the
  branch.
  - The first run on the branch, against the old references, also failed R003 tarp_mid (2.70), R003 tarp_far
    (0.82) and R004 whitewash (1.86). The references `renders/dev/light/R00{1,3,4}_baked_color.png` and
    `R108_baked_color.png` were Blender previews of the old bake. As in light pass 33 step D, I re-rendered them on
    this bake with the committed command, one process per camera (`blender -b --factory-startup -P
    world/blender/light_pass.py -- --preview --only <id>`, `scripts/preview_run.sh`; unchanged camera files; peak
    4.20, 4.30, 4.27 and 4.98 GB). The `_baked_photo1914.png` files and `photo1914_exposure.json` are re-written
    by the same command.
  - After the re-render: R001 0.964 / 1.095 / 1.03 / 0.965; R003 0.961 / 1.024 / 1.013 / 0.995 / 1.033 / 1.025
    / 0.999 / 1.021; R004 0.999 / 1.096 / 1.01 / 1.015 / 1.036. `scorer/` and the fixed points are untouched.

### 6.1 Conflict: the leakage scan fails on SHA-256 hex in the new bake records (merge blocker)

The test `scorer/test/scorer_v04.test.ts` ("check 7: a failing leakage scan gates the check") fails. Check 7's
leakage scan finds the pattern "748" inside two new SHA-256 hashes:
- `assets/light/johnr_fa.lightmap.json` line 1594: `b80fec748bb8…` (`env.johnR.sash.16x8_5_vent`);
- `assets/light/shop_se.lightmap.json`: `c59d7837d2da1ba9…d748c628…` (`mach.bg.pipe_drop`).

These are random hex. The scanner's literal regex blocks only digit neighbours, so hex letters next to "748" do not
protect it. This is a false positive. I am not allowed to edit `scorer/`, where the allowlist and the regex live.
The hashes cannot change without changing the bytes they hash. **The lead or Dennis must decide.** Options:
- an allowlist entry for `sha256` fields;
- a regex that also treats hex letters as neighbours inside 64-character hex strings.

Until then, the branch cannot merge with a green vitest.

## 7. Not determined, or open

1. Why Cycles light linking had no effect on Metal (section 1.2). I used `visible_shadow` instead.
2. How much the near-object `visible_shadow = False` changes the sky light in the R111 and R112 references. Not
   measured.
3. **The R004 ceiling (section 4.2)** went from 0.97 to 2.45 of the path trace, and the cause is not determined.
   This is a regression at a scored view, and I recommend that the lead weigh it before merging.
4. **Far walls are 20 % to 50 % brighter at all four views** (section 4.3). Not explained. Next step: an
   object-ID runtime capture, or per-asset baked radiance against the path trace, over the far-wall and ceiling
   bands.
5. The R111 ceiling flash excess of about 2.2 to 2.3, from before this pass. Not explained.
6. The faceted look of the tarpaulin band and the barrel. These need smoothed bake normals or geometry; both are
   outside this pass.
7. The walk-distance sash crop (the pose was inside geometry).
8. The lamp-in-pipe placement at R111 and R112 (section 1.2).
9. Whether to merge. The flash fix (commit 855657e4) stands on its own. The bake removes the probes-only state
   and the borrowed-texel artefacts (the John R pier, the pipe-bench streaks, main's patchy R004 ceiling). But it
   brings the regressions of items 3 and 4, the R001 band steps, and the leakage-scan false positive of
   section 6.1. This is the lead's decision.
