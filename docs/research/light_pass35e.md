# Light pass 35e: pier seam, near floor per state, adaptive sampling off everywhere (D180)

Lighting agent, 2026-12-17. Branch `light-pass35e` (from `light-pass35d`, main merged at 06d03905 and again at
86b824e3 for D181). Judged against our own Cycles path trace (D165), non-adaptive (35d's `ptna2`, `ptna`, `ptfloor`;
the path-trace scene is unchanged since). No parameter was set from a plate (D082); no geometry moved (D087). Nothing
under `scorer/` was changed.

## 1. Pier seam (D180 ruling 3)

**Cause, proven.** The bright vertical line at the seam between two `env.wall.bay_4storey` instances in `sash_walk`
and the bright pier edge by the reveal are gutter texels of the instance atlas, read by the runtime's bilinear
filter at the island edge.

- Left instance, atlas rect 126 px at (3512, 2638). The pier island covers rows 2741 to 2743 (UV footprint 2741.82 to
  2743.69); the same-facing upper-storey sill strips (z 9.7 and 13.7 m, L about 0.30) are islands at rows 2737 to
  2739 and 2745 to 2747. One uncovered texel row lies between them on each side (gaps 1.97 and 2.09 texels).
- The covered texels are right: their baked positions lie on their own faces (the Blender bake rasterizer keeps a
  covered texel's sample on its face).
- The old dilation filled gutter row 2744 with the mean of its filled neighbours, i.e. of both islands: 0.152 in
  the shipped 35d atlas (pier interior 1.4e-4 to 3.8e-4). A bilinear read at the pier's upper UV edge (2743.69, between
  texel centres 2743.5 and 2744.5) takes about 19 % of row 2744: the pier edge read 2.9e-2, 100 to 200 times its
  interior. The 1-px "third rect code" at the seam in the rect-code capture is the MSAA blend of the debug output, not
  geometry.

**Fix (bake).** `world/blender/light_pass.py`: island-aware gutter. Per atlas the UV islands are labelled (loop
triangles, union-find over edges with identical vertex and UV), each texel within 2 texels of an island gets that
island's label (nearest by point-to-triangle distance), and the gutter is filled from same-label neighbours only
(`gutter_fill`, then the old 4-neighbour dilation for anything left). Applies to every surface bake (floor, shell,
inst, bg, state crops; the inst@S crops are merged by smaller distance). Synthetic test and a real-data test on the
bay footprint: `renders/dev/light/pass35e/scripts/test_gutter.py`, `bay_footprint.py` (both PASS).

Shipped atlas, row 2744 over the 13 pier columns (3575 to 3587), luminance: 35d 1.52e-1, 35e 1.9e-4 (the pier's own
value). Row 2740 (on the sill side of the gap, never read by the pier) now carries the sill's value.

Runtime baked light along the pier band of `sash_walk` (lmdiag debug L, max column median / median over the pier
band): main 2.1, 35d 55.1, 35e 1.7. The seam spike is gone.

**Pier against the path trace** (baked light E/pi, `sashL.py`, regions of the wall face nearest the camera; RT/PT):

East wall (`sash_walk`, pier columns 236 to 351 of 480, wall at 4.88 m):

| region | n | PT E/pi | main | 35d | 35e |
|---|---|---|---|---|---|
| dado 0.15-1.0 m, left third | 211 | 2.77e-4 | 0.04 | 0.55 | 0.46 |
| dado, middle third | 233 | 2.52e-4 | 0.04 | 2.26 | 0.78 |
| dado, right third | 162 | 3.09e-4 | 0.02 | 0.57 | 0.57 |
| dado beside the pier | 269 | 3.42e-4 | 102.7 | 2.60 | 0.53 |
| pier sill-2.5 m, left third | 1262 | 2.85e-4 | 1.01 | 3.22 | 1.00 |
| pier sill-2.5 m, middle third | 1106 | 3.01e-4 | 1.12 | 1.81 | 0.84 |
| pier sill-2.5 m, right third | 1621 | 2.67e-4 | 0.82 | 0.70 | 0.70 |
| pier 2.5-4.0 m, left third | 1159 | 7.10e-4 | 2.84 | 3.49 | 1.92 |
| pier 2.5-4.0 m, middle third | 990 | 5.91e-4 | 3.03 | 2.03 | 1.42 |
| pier 2.5-4.0 m, right third | 1001 | 6.19e-4 | 2.48 | 1.19 | 1.19 |

South wall (`sash_walk_s`, pier 15 px wide): every region 1.89 to 4.98 in both 35d and 35e (identical), main 33 to 49.

- East wall, below 2.5 m: the pier is now 0.70 to 1.00 of the path trace (35d 0.70 to 3.22). The excess in 35d was
  the gutter. The right third (0.70) is darker than the path trace by about as much as the left third of the dado.
- East wall, 2.5 to 4.0 m: still 1.19 to 1.92 (35d 1.19 to 3.49). Not a gutter effect (the gutter fill changed the
  edge texels only); not determined. Candidates: the instance bake at 256 samples is noisy on this dark face (raw
  texel noise 0.35 over the whole atlas, section 3), and the bay's upper pier is a thin island close to bright
  same-facing islands.
- South wall (`sash_walk_s`): 4.3 to 5.0, identical in 35d and 35e to two decimals. The instance bake is
  deterministic (same seed, same samples, non-adaptive in both), so only gutter texels could change, and these
  pixels read none. The pier is 15 px wide at 4.27 m in this view; the block average onto path-trace pixels may mix
  the reveal. Not resolved in this pass; reported as open, no change made for it.

## 2. Near floor baked per state (D180 ruling 2)

**Bake.** New bake parts `floorline@A`, `floorline@B` (`light_pass.py bake_floor_line`): the floor object itself with
a second, planar UV layer over the line rect X 500 to 620 ft, Y 130 to 175 ft (bakeSettings.atlases.floorLine,
1024 x 384, 28 px/m, 3.6 cm texels), baked with the floor part's scene plus that state's magneto line, its
state-tagged env instances and its state-tagged dressing. 1024 samples (section 3). Atlases
`assets/light/shop_se.floorLine_<S>.lm.webp` (A 44,648 B, B 48,020 B) and `.lm.low.webp` (A 11,560 B, B 12,718 B).
`light_finalize.py` merges them (optional parts) into `lightmap.json` (`floorLine.states`, `atlases.floorLine_<S>`
with `planar` rect).

The bake against the path trace, sampled at the path trace's own floor points (`flatpt.py`):

| view (state) | band | floor-line / floor atlas | PT full / floor-bake scene | floor-line / PT full |
|---|---|---|---|---|
| R111 (B) | near | 0.540 | 0.543 | 1.009 |
| R111 (B) | mid | 0.895 | 0.900 | 1.014 |
| R001 (A) | near | 0.552 | 0.544 | 1.032 |
| R001 (A) | mid | 0.864 | 0.857 | 1.026 |

**Runtime** (`world/src/lit/`): inside the rect the active state's floor-line atlas replaces the floor atlas, light
and AO; the per-state line AO is not applied anywhere (no line AO file is fetched when the bake has floor-line
atlases). It fades in over the rect's outer 2 ft (shop_se.json `edgeBlend_ft`; at the rect edge the floor-line bake
is 0.96 to 0.98 of the floor atlas). One binding is shared with the old line AO (the floor material is at WebGPU's
16-texture limit). Loading (`floorLine.ts floorLinePlan`, pure, tested): the active state's low file with the other
low atlases before the first view; its full file and the other state's low file with the full set after the first
view (`fulllm` gate); on a state switch the new state's low (already there) binds at once and its full file follows.

Two bugs found and fixed on the way:
1. `bindSharedImage` (`textureSwap.ts`): binding the full 1024 x 384 image into the texture that had held the
   256 x 96 low image wrote it into the old allocation (three's WebGPU backend allocates once), so the floor drew
   the full image's top-left corner. With the dispose on a size change the runtime floor-line light at R111's near
   floor is 0.521 of the floor atlas (bake 0.540). Before the fix it was 1.21 (wrong texels).
2. `ui/src/main.tsx`: on an A/B switch the world took `S.scenario.value.state` in `onLoaded`, which still held the
   old state (it is updated only after `driver.load` resolves). The dressing, tarpaulins, line AO, floor-line atlas
   and line probes all stayed in the old state after a switch (also on main). Now the state comes from the loaded
   scenario id. This is a frontend file; the change is one expression.

**Runtime baked floor light / path-trace diffuse light** (`floorL.py`, lmdiag debug L, cmp34 floor bands; main's
debug L is the floor atlas before its line AO):

| view | main near / mid / far | 35e near / mid / far |
|---|---|---|
| R111 | 1.85 / 1.14 / 1.04 | 1.01 / 1.01 / 1.01 |
| R001 | 1.94 / 1.17 / 1.03 | 1.03 / 1.02 / 1.02 |
| W02 | 1.32 / 1.13 / 1.06 | 1.02 / 1.02 / 1.05 |
| R004 | 1.04 / 1.23 / 1.17 | 0.98 / 1.01 / 1.02 |

Target 0.85 to 1.15: met for the baked light at all four views and all bands. The colour image (cmp34, section 4)
still has the near floor above the path trace at R111 and R001: there the remaining excess is the floor's diffuse
albedo and the probe specular, not the baked light.

**State switch test** (`switch35e.ts`, browser, dist of this tree, R111 pose, high tier): load in B, switch to A,
switch back to B, then a fresh load in A. Bound atlas: B full after load; right after the click A low (no B atlas in
A); A full after the switch; B full after switching back. Console errors: none. Decoded floor light on the lower
half (255,425 pixels stable between the two B captures): A switched / A fresh 1.0000 (100 % within 1 %), B back / B
first 1.0000 (100 %); A fresh / B first median 1.90 (p1 1.02, p99 8.4), so the two states differ and the switched
floor is not stale. A full atlas arrives 1.2 s after the click.

## 3. Adaptive sampling off everywhere (D180 ruling 1)

Every part now bakes with `use_adaptive_sampling` False (the log of every part says so; 35d had turned it off in
`light_pass.py`, but floor, shell and bg in 35d were still main's adaptive bakes). Re-baked: floor, shell, inst
(and inst@A, inst@B, instenc), bg, probes, probes@A, probes@B, lineao, floorline@A, floorline@B.

**Sample counts from texel noise** (`noise35e.py`): per texel the relative residual against its four neighbours,
robust sigma, on the raw bake; divided by the square root of the denoiser kernel's effective sample count (9.1) it
is the noise left per texel. Criterion 0.05. The EXR column is the same residual on the shipped (denoised) atlas,
which understates it (neighbours are correlated after the filter) but compares with 35d's numbers.

| part | samples | raw sigma | after (raw / sqrt 9.1) | EXR, shipped | before (35d tree, main's adaptive bake) EXR |
|---|---|---|---|---|---|
| floor | 128 | 0.388 | 0.091 | 0.0177 | 0.0212 |
| floor | **512** | 0.1885 | **0.044** | 0.0087 | |
| floor line A | 128 | 0.524 | 0.123 | 0.0246 | (new) |
| floor line A | **1024** | 0.180 | **0.042** | 0.0086 | |
| floor line B | **1024** | 0.189 | **0.044** | 0.0091 | |
| shell | 64 | 0.145 | 0.034 | 0.0090 | 0.0090 |
| bg | 96 | 0.736 | 0.173 | 0.0632 | 0.0670 |
| inst (AB) | 256 | 0.347 | about 0.12 | 0.108 | 0.120 (35d, already non-adaptive) |

Choices: floor 128 -> 512, floor line 1024, shell 64 kept. bg (0.17 after) and inst (0.35 raw at 256, about 0.12
after) miss the criterion; meeting it would need about 1150 samples for bg (about 7 h of bake) and about 3000 for the
instance atlas. Not run in this pass; open.

Shell new / old atlas: identical to 0.1 % (p5 0.999, p95 1.001): at 64 samples no shell texel reached the adaptive
threshold, so main's shell was effectively non-adaptive already. Floor 512 / main's adaptive floor: sum 1.0025,
median 1.007, p5 0.79, p95 1.33 (main's floor noise), by old-brightness quartile 1.084, 1.043, 0.963, 0.997. bg new
/ old: sum 1.0002, median 0.95, darkest quartile 0.87.

**Bake times** (GPU Metal, wall clock of the Cycles stages; each part also spends 4 to 7 min building its scene; two
bakes ran at a time, sometimes beside browser captures):

| part | samples | DIFFUSE | AO | part total | peak memory |
|---|---|---|---|---|---|
| floor (first, 128) | 128 | 685 s | 43 s | 735 s | 4.3 GB |
| floor | 512 | 1277 s | 28 s | 1314 s | 3.3 GB |
| floorline@A (first) | 128 | 52 s | 5 s | 58 s | 3.1 GB |
| floorline@A | 1024 | 250 s | 7 s | 258 s | 3.1 GB |
| floorline@B | 1024 | 234 s | 6 s | 241 s | 3.0 GB |
| shell | 64 | 122 s | 15 s | 142 s | 3.1 GB |
| bg | 96 | 2180 s | 1249 s | 3443 s (adaptive before: 2636 s) | 4.6 GB |
| inst@A | 4096 | 737 s | 6 s | 751 s | 5.8 GB |
| inst@B | 4096 | | | 494 s | 5.6 GB |
| inst | 256 | 692 s | 55 s | 812 s | 6.4 GB |
| instenc | | | | 75 s | 4.8 GB |
| probes | 1024 | | | 341 s | 2.7 GB |
| probes@A / @B | 1024 | 355 / 347 s | | 365 / 357 s | 3.2 / 3.1 GB |
| lineao | 64 | | | 21 s | 3.0 GB |

## 4. cmp34 against the non-adaptive path trace

Method check (materials agent's finding, mat_ceiling_albedo): cmp34 compares the runtime colour capture (photo-mode
exposure held, inverted through the colour curve; haze on, GTAO on) with the path trace's Combined pass of a scene
that holds the same haze volumes (`pt34.py`, light_pass.py add_haze). So both sides carry the haze, in-scatter and
transmittance alike; the Volume passes are inside Combined. The Diffuse Color pass (which carries the camera-ray
transmittance) enters only the diagnostic "day diffuse" split, not the ratios below. GTAO is on the runtime side only:
cmp34 reports it per band (x0.99 to x1.00 on every band here), so it does not move these figures. The band masks come
from the path trace's Position / Material Index passes, not from log-coded debug pixels, so (3) (MSAA-blended debug
codes) does not touch cmp34. It did touch `floorL.py`, `sashL.py`, `sashprof.py` and the new `cmp_switch.py`: they
now take only fully covered debug pixels (b == 255 and no 4-neighbour whose code differs by more than 6). On the
floor bands this moved main's figures by at most 0.02 (R111 near 1.85 both ways; R001 near 1.92 -> 1.94); the
line-hardware finding (floor bake vs full-scene path trace, both Cycles) is a path-trace-to-path-trace ratio and is
not affected (0.543 at R111 near, as 35d's 0.54).

Runtime / path trace, ortho-weighted linear, day (and flash / total at R111). main = current main (0df89b5c), 35d =
35d's captures, 35e = this branch:

| view | band | main | 35d | 35e |
|---|---|---|---|---|
| R111 (B) | floor near, day / flash / total | 1.59 / 1.14 / 1.26 | 1.57 / 1.14 / 1.26 | 1.26 / 1.15 / 1.18 |
| R111 | floor mid, day | 1.03 | 1.01 | 0.97 |
| R111 | floor far, day | 0.92 | 0.92 | 0.92 |
| R111 | far wall, day | 1.07 | 0.97 | 0.97 |
| R111 | ceiling, day | 0.66 | 0.65 | 0.65 |
| R004 (B) | floor near | 1.08 | 1.09 | 1.18 |
| R004 | floor mid | 1.34 | 1.34 | 1.26 |
| R004 | floor far | 1.05 | 1.06 | 1.00 |
| R004 | far wall | 0.88 | 0.93 | 0.92 |
| R004 | ceiling | 0.95 | 1.12 | 1.12 |
| R001 (A) | floor near | 1.54 | 1.54 | 1.47 |
| R001 | floor mid | 1.12 | 1.09 | 1.09 |
| R001 | floor far | 0.91 | 0.91 | 0.91 |
| R001 | far wall | 0.94 | 0.89 | 0.89 |
| R001 | ceiling | 0.58 | 0.55 | 0.55 |
| W02 (B) | floor near | 1.16 | 1.16 | 1.13 |
| W02 | floor mid | 1.08 | 1.06 | 1.07 |
| W02 | floor far | 1.02 | 1.01 | 1.02 |
| W02 | far wall | 1.10 | 1.06 | 1.06 |
| W02 | ceiling | 0.63 | 0.62 | 0.62 |

The near floor in colour is still above the path trace at R001 (1.47) and R111 (1.26 day), although the baked
light there is now 1.01 to 1.03 of the path trace (section 2). On these floor bands the path trace's light is mostly
glossy (glossy share 0.84 at R001 near, 0.76 at R111 near), and the runtime's probe specular is 1.53x (R001) and
1.18x (R111) the path trace's glossy. So the colour excess left on the near floor is the probe specular, not the
lightmap. Main's colour figures already carried its line AO (only its debug L did not), so the colour gain from
35e is smaller than the baked-light gain: R111 near day 1.59 -> 1.26, R001 1.54 -> 1.47, W02 1.16 -> 1.13; at R004
the near floor went 1.08 -> 1.18 and mid 1.34 -> 1.26 (the near band at R004 is 2,839 px at the bottom edge).
R001's 35e capture is `--bare-only` (the man pick passes were skipped; cmp34's bands use the bare captures only).

## 5. Plates and crops (main vs 35e)

Same pose, same sim time, photo mode, tone held per pose (`plates.sh`, `crops.sh`, `pairs.py`); "changed" is the share of
pixels whose grey moved by more than 2 % of full scale. Side-by-side files are in `build/p35e/pairs/` (scratch, not
committed).

| plate / crop | mean grey main -> 35e | changed |
|---|---|---|
| R001 | 0.294 -> 0.290 | 11.8 % |
| R002 | 0.128 -> 0.125 | 3.2 % |
| R003 | 0.112 -> 0.111 | 1.3 % |
| R004 | 0.144 -> 0.156 | 29.7 % |
| R108 | 0.154 -> 0.151 | 7.8 % |
| R110 | 0.162 -> 0.160 | 10.2 % |
| R111 | 0.139 -> 0.138 | 4.0 % |
| R112 | 0.120 -> 0.119 | 6.2 % |
| tarp_R001 | 0.266 -> 0.271 | 37.6 % |
| ceiling_R004 | 0.167 -> 0.193 | 53.2 % |
| farwall_R004 | 0.177 -> 0.199 | 25.8 % |
| nearfloor_R111 | 0.173 -> 0.171 | 2.2 % |
| nearfloor_R001 | 0.319 -> 0.314 | 3.9 % |
| sash_walk | 0.007 -> 0.001 | 10.2 % |
| sash_walk_s | 0.013 -> 0.009 | 4.4 % |

What I saw:

- **sash_walk** (east wall at walking distance, gain-matched x38 so the dark wall is readable): main has a bright,
  banded dado and a hard bright reveal edge; 35d has the bright seam line down the pier and the bright pier edge; 35e
  has neither: the dado is dark, the pier is an even dark face with a soft lighter patch at mid-height (the upper-pier
  excess of section 1), no line at the seam. In the debug-L view the 35d seam column stands 55x above the pier band;
  in 35e the brightest column is 1.7x the band median, which is the pier's own gradient toward the window.
- **sash_walk_s** (south wall): main shows a near-white reveal strip; 35e has no bright strip, the pier and dado are
  dark. The 4.3 to 5x excess of section 1 is not visible as a line or patch at the plate's tone.
- **nearfloor_R111**: the floor right of the bench is slightly darker next to the bench and the line hardware (the
  contact shadow the per-state bake carries); boards and grain read the same. **nearfloor_R001**: the floor next to the troughs is a little darker along the line
  (the troughs' and frames' contact shading), the floor beyond the line rail upper left darker too; the bright
  window streaks on the boards are unchanged. I did not find the line-rect edge in these crops; I did not look for it
  in a dedicated view, so a faint edge is not excluded.
- **ceiling_R004 / farwall_R004**: ceiling brighter and more even (the bright vertical patch left of centre in main
  is gone); the crate stacks on the right read brighter and cleaner. This is the non-adaptive shell/instance bake.
- **tarp_R001**: the hanging tarpaulin in main shows strong dark vertical streaks (adaptive-sampling noise); in 35e
  it is an even sheet with a few soft creases (the crease lines 35d reported, D087, not touched).
- Whole plates: no new artefact found; R003 and R002 almost unchanged; R004 the largest change (ceiling and stacks).

## 5a. R004 flywheel stacks (lead's check before merge)

The stacks on the right of R004 are `prop.bg.rack_flywheel` (bg atlas; rect 190 x 190 texels for the whole rack) with
`prop.bg.rack_flywheel_fill` (no lightmap, probe-lit; not in the figures below because the debug-L mask leaves it out).
The look change (main: dark bands; 35d and 35e: an even, pale stack) came in with 35d, not with this pass: 35d and 35e
are within 2 % of each other on every figure below. `world/tools/compare_glb_geometry.ts` on main's and this branch's
rack: positions, normals and UV0 identical on all LODs, UV2 changed (env pass dado-uv2, 4a3d2060, the facing rule).
Main's bake read the old UV2.

`stacks.py` (path-trace pixels on the stacks, X 176.3 to 178.6 m, above the pin bench, frame y < 0.60; fully covered
debug pixels on every side; classes from the path trace's positions, not its light: rims = within 1 cm of the column's
front-most stack surface, gaps = more than 3 cm behind it):

| class | n | main L/PT | main colour/PT | 35d L/PT | 35d colour/PT | 35e L/PT | 35e colour/PT |
|---|---|---|---|---|---|---|---|
| rims | 1262 | 0.44 | 0.60 | 0.89 | 1.28 | 0.90 | 1.30 |
| gaps | 1294 | 0.78 | 0.89 | 1.13 | 1.29 | 1.13 | 1.30 |

| rim / gap contrast | path trace | main | 35d | 35e |
|---|---|---|---|---|
| diffuse light | 1.55 | 0.88 | 1.22 | 1.24 |
| colour | 3.13 | 2.12 | 3.12 | 3.14 |

So 35e is right and main was wrong: main's rims are at 0.44 of the path trace and darker than its gaps (contrast
0.88, the path trace's 1.55): main's dark bands are dark rims, not inter-disc occlusion. In colour 35e matches the
path trace's rim/gap contrast (3.14 against 3.13). In baked light alone 35e keeps 1.24 of the 1.55 (the rack's
190-texel rect is coarse for 3 cm gaps). The colour level, 1.30, is the same excess as on other lightmapped surfaces
(probe specular and albedo), not this bake. Crop: `renders/dev/light/pass35e/stacks_R004_pt_main_35e.png` (path trace
Combined at 128 spp with a 2 x 2 box filter, main, 35e; each scaled to the same median). In it the main stack shows
dark discs; the path trace shows even discs with thin dark gaps, as 35e.

Seen while measuring, not investigated: below the pin bench's top (frame y > 0.62) the path-trace scene shows a low
pile of flywheels where the runtime draws the line's pin bench. A difference between the path-trace scene and the
runtime scene, or a camera detail; those rows are left out here. It may touch cmp34's R004 floor-mid band.

Other stacks (`stacks2.py`, footprint +-0.7 m of each stacked background placement):
- R111, rack_flywheel 01 (n 2016): L/PT main 1.04, 35e 1.06; colour main 1.09, 35e 1.48. tote_assemblies on the
  north benches: 35e L/PT 0.52 to 0.77, main 0.46 to 1.48. The footprint box takes in bench tops, so these are rough.
  Runtime albedo on the rack is 10 % higher on the branch than on main (debug albedo 0.209 against 0.188 at R111,
  0.327 against 0.297 at R004, same material factors in both files); not traced.
- R004, the tote stack bg.stock.09-11 (n 160): L/PT main 0.62, 35e 0.76; colour 0.85 -> 1.03.
- R001: only 294 path-trace pixels on one rack at distance, and no main capture: 35e L/PT 0.92. Not conclusive.
- R110: no path trace for this view; the plate pair shows no loss of banding on the tote stacks or the near crate.

No fix made: nothing in 35e is wrong here.

## 6. Bytes, density

First view, scorer method (`renders/dev/fe/d171/scripts/fv_bytes.ts`, 50 Mbit, transferred bytes when the world
is built), machine otherwise idle:

| tree | bytes | requests | built |
|---|---|---|---|
| main 0df89b5c (D181) | 4,313,097 | 92 | 1146 ms |
| 35e, two runs | 4,507,783 / 4,507,783 | 91 / 91 | 755 / 787 ms |

35e is 194,686 B over main and 7,783 B over 4.5 MB (decimal); the lead accepted this overage (4.5 MB was a working target). Where it comes from (per request, main -> 35e):
instance atlas low 701,480 -> 890,818 (+189,338; the non-adaptive instance bake, inherited from 35d, compresses
worse at the same quality); floorLine_B low +12,986 (new); lineAO_A and lineAO_B -12,964 (no longer fetched);
floor low 52,064 -> 44,962; floor mask 291,208 -> 285,030; shell low 39,966 -> 46,128. I did not lower the webp
quality of the instance atlas to meet a byte number: at quality 82, 80 and 75 it saves 27 to 74 KB but the
per-texel log2 error rises (p99 3.3 to 4.3 to 6.7 stops); that is a decision for the gate owner, not a light setting.
A third measurement made while a browser capture ran beside it gave 5,115,343 B / 125 requests (material textures
fetched before the built event); that one is load-dependent and not used.

The per-state floor-line atlas fits the D181 scheme: its low file (256 x 96, 11.6 / 12.7 KB) is one of the low
lightmaps before the first view; the full file (1024 x 384, 44.6 / 48.0 KB) and the other state's low file load
with the `fulllm` gate.

Atlas bytes (full / low): floor 259,656 / 51,796 -> 151,130 / 44,694; shell 1,121,796 / 39,698 -> 1,565,874 /
45,860; inst 8,879,800 / 701,210 -> 8,072,222 / 890,548; bg 2,882,844 / 212,902 -> 2,564,698 / 292,782;
floorLine_A 44,648 / 11,560 and floorLine_B 48,020 / 12,718 (new); lineAO_A/B files stay in the repo but are not
fetched while the bake has floor-line atlases.

Texel density: floor atlas 11.2 px/m (8.9 cm); floor-line atlas 28 px/m (3.6 cm), 2.5x the floor atlas over
120 x 45 ft; the low floor-line file is 7 px/m.

## 7. Checks

- typecheck: pass.
- vitest: 1066 passed, 2 failed (the standIn case is being fixed by a frontend agent on its own branch; not touched here). (1) `scorer/test/scorer_v04.test.ts`, the known "748 in a SHA-256" case, waiting for
  Dennis. Hashes containing "748" in shop_se.lightmap.json: 2 of 67 (ad6e6cef..., c59d7837...), the same two as
  before this pass's re-bakes (2 of 63); the new bakes added none and removed none. johnr 1 (unchanged). (2)
  `world/test/standIn.test.ts`, prop.bench.work: this branch's dado-uv2 asset (35d, commit 4a3d2060, not in main)
  shares one mesh between the lod0 and lod1 nodes; main's stand-in plugin (D181) counts one mesh per node, so the
  GLTFLoader names come out lod0_3 against lod0_1. Frontend code; not changed here.
- check:ui: 13/13 capabilities, 0 console errors, 0 page errors (after the binding fix).
- check:photo: every fixed point ok (R001 0.974 to 1.08, R003 0.939 to 1.055, R004 0.964 to 1.013); the only FAIL
  is R108 "stale reference" (camera file hash 40aaf32bd656 against 18e2228df035 recorded when its points were
  picked). It is the same on 35d and main; the camera file and points are scorer data I may not edit. The Blender
  references R001, R003, R004, R108 were re-rendered with the new bake (commit 7189caab).
- tour:hash: 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04, exit 0.
- State switch test in the browser: pass (section 2).

## 8. Open

1. Near floor in colour at R001 (1.47) and R111 (1.26 day): the probe specular on the floor is 1.53x / 1.18x the
   path trace's glossy. Next light pass or materials: the floor's specular from the line probes.
2. Upper pier (2.5 to 4.0 m) on the east wall 1.19 to 1.92 of the path trace; south wall pier 4.3 to 5.0, cause
   not determined (the measurement on a 15 px pier may be part of it).
3. bg atlas noise 0.17 after the denoiser at 96 samples (criterion 0.05, about 7 h of bake to meet); instance atlas
   about 0.12 at 256 samples.
4. First view 4,507,783 B (overage accepted by the lead; webp quality not lowered).
7. The path-trace scene against the runtime scene below the R004 pin bench (section 5a).
8. Runtime albedo on the flywheel rack 10 % higher on the branch than on main (section 5a).
5. R004 floor mid still 1.26 in colour (baked light 1.01): same probe-specular question as item 1.
6. The diagnosis hooks `floorLineDebug` / `floorLineW` (world.ts diag, `?diag=perf` only) are kept: they cost one
   uniform and were how the binding bug was found.
