# Light pass 18: the flash lamp's position and dose in the matched flash plates

Run date 2026-12-13, branch `light-pass18` from `main` a3343b0. Rulings implemented: D091 items
2 and 3, D092 items 1 and 2. No bake, no Blender run, no web request, no download. Not read:
`eval_private/`, the July 1914 magneto photos. Plates were used only after the fact (section 6);
no number below was chosen from a plate ratio (D082). Scripts and raw captures: `build/pass18/`
(git-ignored). Renders: `renders/dev/light/pass18/before/` (main code), `after/` (this branch),
`sheet_<id>.jpg` (1914 mode: plate | before | after, all eight), `sheet_<id>_colour.jpg` (colour:
plate | before | after, the six flash plates).

**Which plates are flash plates.** The frozen rule (`shop_se.json flash.perCamera`, untouched)
has SIX: R002, R003, R108, R110, R111, R112. The brief and D092 speak of five (R003 is not in
hist_r17's reading). All six are measured below; R003 is marked.

## 1. Estimates, written before any render (commit 786feac)

The estimates were committed as the stub of this file at 786feac, before the first render of the
pass; they are unchanged here (full text: `git show 786feac:docs/research/light_pass18.md`).

| item | value | range | basis |
|---|---|---|---|
| lamp height above the floor | 2.438 m (8 ft) | 2.06 to 2.44 m | S321 vol. VI par. 523-524 (as high as possible, "not closer than two feet to the ceiling"), 536-538 (larger interior, higher); S320 p.258 (at least 1 ft over the heads, the higher the better), p.256 (lamp on a jointed rod on a stand); ceiling = girder underside 10 ft (`plant.json #magloc_heights`, itself an estimate 8-12 ft). Lower end: cap 1.75 m + 1 ft. Information point above the range: 3.05 m. |
| side | camera's LEFT at all six | - | plate readings (R003, R108, R110, R112 low to medium; R002 weak, hist_r17); R111 has no reading: left, as R112 (same bench, page, apparatus) - estimate |
| lateral offset | 0.6 m | 0.3 to 1.2 m | `estimate`. S321 par. 523 "on one side of the camera, quite near it", par. 482 "only a trifle to the side". A lamp 2.4 m up is on its own stand (feet clear of the tripod's: 0.6-1.0 m) or held aloft by an assistant beside the camera (0.4-0.7 m). 0.3 = pass-14 value; 1.2 = a stand well clear. Geometric middle. |
| fore-aft offset | 0.0 m | -0.5 to +0.3 m | `estimate`. +0.3: S320 p.258 portraits, lamp "slightly nearer than the camera to the figure"; -0.5: held up by a man behind the camera. |
| charge distance | from the LAMP to the subject point | - | S320 p.257 (Crabtree: "distance of main object"; the table assumes the lamp at the camera, so the two coincide; the light reaching the object falls with the lamp's distance). |
| subject point | `subject_m` along the camera's horizontal forward line, 1.4 m above the floor | 1.0 to 1.6 m | `subject_m` unchanged (working row, D092 item 1); height `estimate`: chest to face of a standing man. |
| white at the subject | x = 2.000 (end of the straight line) | 1.7 to 2.0 | S332 pp.65-66 (subject on the straight line) bounds it at x <= L; period practice erred to full exposure (S335 p.49, S320 about p.329), so the largest dose that keeps the whites on the line. 1.7 from S333 II's worked example. |

## 2. Changes

1. **Lamp position** (`world/lighting/shop_se.json flash.pan`): `height_m` 2.438 above the floor
   (replaces `up_m` 0.5 above the lens), `fore_m` 0.0, `side_m` -0.6 (was -0.3; every
   `perCamera.side_m` -0.3 -> -0.6, the readings' sign unchanged). Each with its `_src`.
   Lamp heights before -> after: R002 1.78 -> 2.44, R003 2.08 -> 2.44, R108 1.81 -> 2.44,
   R110 2.63 -> 2.44 (the high camera: the ceiling rule LOWERS its lamp), R111 2.33 -> 2.44,
   R112 2.12 -> 2.44 m.
2. **Charge from the lamp** (`flash.rule.distanceFrom` "lamp", `subjectHeight_m` 1.4): runtime
   `lit.ts setFlash` places the lamp, then sets the charge s = k d_L^2 with d_L the lamp-to-subject
   distance (k = 0.5602 unchanged); `flashSubjectE` = I / d_L^2 = 9 k eDay, the same illuminance
   at the subject as before. The stored `perCamera.charge` (k x subject_m^2, lens distance) is
   removed. Charges before -> after: R002 4.81 -> 5.61, R003 12.75 -> 13.55, R108 10.02 -> 10.83,
   R110 9.98 -> 10.78, R111 19.37 -> 20.17, R112 9.56 -> 10.36 (`build/pass18/geom.md`).
   The flash's shadow spot is aimed from the lamp at the lens-axis point at the subject distance,
   its cone widened by the tilt (as in the withdrawn pass-17 trial). Mirrored in
   `world/blender/light_pass.py camera_setup` (not run). New diagnosis keys `World.diag`
   `flashHeight`, `flashFore` (used only for the sensitivity captures).
3. **Dose to the straight line** (`photo1914.params.json exposure.flash.subjectWhite_x`, src):
   the exposure of a flash frame is threshold x 10^x_w x pi / E_f. **Old x_w = 2.531** (the dose
   chain: 19,200 c-s/grain x 0.185 gr/ft^2 / (4 x 11^2) / 0.2324 c.m.s. = 340 x the inertia).
   **New x_w = 2.000** = log10(straightLineRatio), the end of the 1 : 100 straight line. The
   exposure scale falls by 10^0.531 = 3.40 (R111 234.9 -> 69.1). The dose chain is kept as
   `doseChainPlacementLog10()` for the record and no longer sets the exposure. Test updated
   (`world/test/lighting.test.ts`: placement = log10 of the straight-line ratio, below the chain).
   Basis S332 pp.65-66; "estimate" because where on the line (end, not 0.3 below it) is my reading.
4. **Shoulder / D max: not changed.** The curve's form (soft toe, straight line, shoulder to a
   ceiling at gamma x L = 1.6) is sourced only qualitatively: S320 p.167 and p.481 name four
   periods (toe, straight line, over-exposure, reversal) with no number for the shoulder's length
   or the maximum density; S334's charts would give it but were not legible (hist_r14). S332 p.43
   ("perhaps 2" for the blackest part of a negative) describes the densest part of a typical
   correctly exposed negative, which on our chain is D(L) = 1.49 at gamma 0.8 plus fog (not
   modelled) and 1.86 at the top of the gamma range (1.0): it is consistent with the present
   curve and is not evidence for a higher maximum or a longer shoulder. Physically a plate keeps
   gaining density past its straight line (the model's hard ceiling at gamma x L is a modelling
   choice that probably overstates blocking), but without a sourced number I leave it. Open item
   for the historian: S334 charts or Mees's figures for the shoulder of a 1913 commercial plate.

Not touched: the flash rule (which plates), k, `subject_m`, haze, sky, electric lamp values,
bake, materials, cameras, layout, characters, scorer, sim, the decision and status files.

## 3. Method (as light pass 17)

`build/pass18/capture.ts`: per flash camera (1600 px, high tier, t 1800 s, seed 1, frozen render,
`?diag=perf`) the live 1914 frame, `lighting().photo`, and nine exposures (live x 10^-2 ... 10^+2
in 0.5 log steps) through the frozen chain with grain and print stage off (`photoTest`).
`build/pass18/analyse.ts` inverts the frozen curve on the red channel at the bracket nearest
mid-scale (Y = E_b / e_b) and gives x = log10(exposure x Y / threshold) and D = negativeDensity.
Check: the chain recomputed on the CPU at the live exposure and print fit reproduces the live
frame to a mean absolute 0.0073 to 0.0084 (display value; grain is the difference), every capture
before and after. Regions: boxes picked by eye on the before renders (`build/pass18/regions.json`),
medians; "row white" boxes hold thin white cloth on dark coats (apron bands), so their 90th
percentile is reported. Halation is inside x. "Blocked" = share of frame pixels with x > L = 2.0.

## 4. Stage tables, before (main a3343b0) and after (this branch)

x = log10(E / threshold) (straight line 0 to 2.0); D = negative density above fog (D(L) 1.489,
D max 1.600). Before -> after.

**R111** (exposure 234.9 -> 69.1; blocked 10.3 % -> 7.3 %)

| region | x | D |
|---|---|---|
| frame median | 1.16 -> 0.60 | 0.923 -> 0.484 |
| nearest man, shirt (back to lens, 1.5 m) | 3.13 -> 2.59 | 1.599 -> 1.592 |
| near face (second man, vest) | 1.58 -> 1.08 | 1.244 -> 0.861 |
| row white (apron band, p90) | 1.98 -> 1.45 | 1.479 -> 1.147 |
| near floor | 1.29 -> 0.75 | 1.027 -> 0.600 |

**R112** (exposure 246.2 -> 72.4; blocked 12.0 % -> 8.4 %)

| region | x | D |
|---|---|---|
| frame median | 1.01 -> 0.43 | 0.811 -> 0.359 |
| nearest man, coat (back to lens, 1.3 m) | 2.98 -> 2.36 | 1.599 -> 1.576 |
| nearest man, cheek and ear | 2.16 -> 1.20 | 1.540 -> 0.955 |
| row white (apron band, p90) | 1.46 -> 0.94 | 1.155 -> 0.750 |
| bench front (facing lens) | 1.16 -> 0.32 | 0.923 -> 0.287 |

**R110** (exposure 220.6 -> 64.9; blocked 1.1 % -> 0.1 %)

| region | x | D |
|---|---|---|
| frame median | 1.07 -> 0.54 | 0.854 -> 0.443 |
| nearest man, coat | 1.30 -> 0.80 | 1.035 -> 0.642 |
| nearest man, face | 1.49 -> 1.04 | 1.177 -> 0.833 |
| row white (towel and apron, p90) | 2.31 -> 1.82 | 1.569 -> 1.403 |
| near floor | 1.10 -> 0.60 | 0.875 -> 0.484 |

**R108** (exposure 243.6 -> 71.7; blocked 13.0 % -> 7.8 %; daylight glazing in frame)

| region | x | D |
|---|---|---|
| frame median | 1.15 -> 0.57 | 0.916 -> 0.464 |
| nearest men, coats (left heap) | 1.44 -> 0.63 | 1.140 -> 0.511 |
| first man's face | 1.48 -> 0.95 | 1.169 -> 0.758 |
| row white (shirt along the line, p90) | 2.21 -> 1.69 | 1.551 -> 1.321 |
| near trough | 1.19 -> 0.58 | 0.949 -> 0.471 |

**R002** (exposure 236.3 -> 69.5; blocked 4.1 % -> 1.4 %)

| region | x | D |
|---|---|---|
| frame median | 1.15 -> 0.57 | 0.916 -> 0.464 |
| nearest man, white shirt (he is also the row) | 2.14 -> 1.52 | 1.535 -> 1.204 |
| nearest man, face | 1.51 -> 0.86 | 1.197 -> 0.693 |
| row white (man across the line, p90) | 1.58 -> 1.10 | 1.244 -> 0.875 |
| near floor | 1.27 -> 0.74 | 1.009 -> 0.594 |

**R003** (flash by the frozen rule, not in D092's five; exposure 244.3 -> 71.9; blocked 2.4 % -> 0.2 %)

| region | x | D |
|---|---|---|
| frame median | 0.99 -> 0.46 | 0.788 -> 0.380 |
| nearest man, shirt (back to lens) | 1.48 -> 0.92 | 1.169 -> 0.734 |
| face (centre man) | 1.31 -> 0.77 | 1.044 -> 0.616 |
| row white (white coat, p90) | 2.27 -> 1.72 | 1.562 -> 1.342 |
| near floor | 1.18 -> 0.67 | 0.942 -> 0.543 |

Reading: the dose change moves everything down by 0.53 log; the lamp move adds a further fall on
what is near and low (R112 bench front -0.84 in all, R108 near coats -0.81, R112 cheek -0.96)
and little on the row. **The nearest men at R111 and R112 are still past the straight line**
(x 2.59 and 2.36, D 1.59 and 1.58: in the shoulder) and the frame still has 7 to 8 % blocked
there and at R108 (R108's blocked share is mostly daylight glazing). The near man is 1.3 to
1.5 m from the lens against a row at 4 to 6 m; neither a high lamp nor the straight-line dose
removes that factor (geometry, `build/pass18/geom.md`: near chest / subject illuminance R111
11.1 -> 9.8, R112 6.2 -> 5.0).

## 5. Sensitivity across the stated ranges (after code; World.diag; nothing changed in the data)

The exposure does not move with the lamp (the subject illuminance is fixed by the charge rule).
x per region; full table `build/pass18/sens_table.md`.

| plate | variant | blocked % | frame | nearest clothing | near face | row white | near low |
|---|---|---|---|---|---|---|---|
| R111 | as set (0.6 left, 0, 2.44) | 7.3 | 0.60 | 2.59 | 1.08 | 1.45 | 0.75 |
| R111 | side 0.3 / 1.2 | 7.3 / 6.7 | 0.62 / 0.53 | 2.58 / 2.51 | 1.04 / 1.10 | 1.46 / 1.42 | 0.77 / 0.71 |
| R111 | fore -0.5 / +0.3 | 7.2 / 7.2 | 0.60 / 0.60 | 2.53 / 2.60 | 1.04 / 1.10 | 1.45 / 1.46 | 0.73 / 0.76 |
| R111 | height 2.06 / 3.05 | 7.6 / 6.2 | 0.60 / 0.60 | 2.74 / 2.32 | 1.14 / 0.95 | 1.46 / 1.45 | 0.74 / 0.75 |
| R112 | as set | 8.4 | 0.43 | 2.36 | 1.20 | 0.94 | 0.32 |
| R112 | side 0.3 / 1.2 | 8.6 / 7.5 | 0.48 / 0.38 | 2.33 / 2.31 | 1.45 / 0.29 | 0.94 / 0.94 | 0.55 / -0.18 |
| R112 | fore -0.5 / +0.3 | 8.5 / 8.2 | 0.45 / 0.41 | 2.31 / 2.35 | 1.31 / 0.99 | 0.96 / 0.93 | 0.46 / 0.29 |
| R112 | height 2.06 / 3.05 | 9.3 / 5.7 | 0.44 / 0.42 | 2.50 / 2.10 | 1.44 / 0.74 | 0.94 / 0.94 | 0.42 / 0.28 |
| R110 | as set | 0.1 | 0.54 | 0.80 | 1.04 | 1.82 | 0.60 |
| R110 | side 0.3 / 1.2 | 0.0 / 0.0 | 0.55 / 0.53 | 0.83 / 0.73 | 1.07 / 0.98 | 1.85 / 1.74 | 0.58 / 0.63 |
| R110 | height 2.06 / 3.05 | 0.2 / 0.0 | 0.53 / 0.54 | 0.85 / 0.71 | 1.15 / 0.81 | 1.89 / 1.72 | 0.59 / 0.60 |
| R108 | as set | 7.8 | 0.57 | 0.63 | 0.95 | 1.69 | 0.58 |
| R108 | side 0.3 / 1.2 | 7.8 / 7.8 | 0.59 / 0.53 | 0.81 / -0.19 | 0.96 / 0.90 | 1.69 / 1.69 | 0.59 / 0.57 |
| R108 | height 2.06 / 3.05 | 7.8 / 7.8 | 0.59 / 0.55 | 0.65 / 0.45 | 0.95 / 0.94 | 1.68 / 1.69 | 0.63 / 0.51 |
| R002 | as set | 1.4 | 0.57 | 1.52 | 0.86 | 1.10 | 0.74 |
| R002 | side 0.3 / 1.2 | 1.4 / 1.4 | 0.59 / 0.54 | 1.56 / 1.45 | 0.85 / 0.86 | 1.09 / 1.12 | 0.73 / 0.75 |
| R002 | height 2.06 / 3.05 | 1.4 / 1.4 | 0.59 / 0.55 | 1.56 / 1.47 | 0.95 / 0.68 | 1.08 / 1.13 | 0.75 / 0.73 |
| R003 | side 0.3 / 1.2 | 0.2 / 0.2 | 0.46 / 0.46 | 0.94 / 0.88 | 0.78 / 0.77 | 1.73 / 1.69 | 0.66 / 0.69 |

Reading: across the offset ranges the frame and the row move by 0.1 log or less. What moves is
local shadowing: R108's near coats (0.81 to -0.19, the heap shades itself with the lamp 1.2 m
left), R112's cheek (1.45 to 0.29) and bench front (0.55 to -0.18). Height is the strongest lever
on the nearest man (R112 2.50 to 2.10, R111 2.74 to 2.32 between 2.06 and 3.05 m), but even at
3.05 m (above the sourced range) he stays past the straight line.

Dose placement at the low end of its range (x_w 1.7, a uniform -0.3 shift, offline): blocked
R111 5.8 %, R112 4.3 %, R108 4.3 %; nearest man R111 x 2.29, R112 2.06; frame medians 0.13 to
0.30.

## 6. Plates afterwards (comparison only; nothing was set from these)

Median Rec. 709 luma render / plate (frame, top half, bottom half); clip = share within 0.02 of
the image's white (render: print-stage paper white x tone; plate: its own 99.5th percentile).
`build/pass18/ratios.ts`. The before column equals pass 17's "after" to two decimals.

| plate | frame before | after | top before | after | bottom before | after | clip render before | after | clip plate |
|---|---|---|---|---|---|---|---|---|---|
| R001 | 1.43 | 1.43 | 0.69 | 0.69 | 3.42 | 3.42 | 0.5 % | 0.5 % | 1.3 % |
| R002 | 2.10 | 1.14 | 1.97 | 1.08 | 2.30 | 1.24 | 2.5 % | 0.9 % | 1.2 % |
| R003 | 2.06 | 1.35 | 1.82 | 1.22 | 2.09 | 1.36 | 0.6 % | 0.5 % | 0.9 % |
| R004 | 0.98 | 0.98 | 1.03 | 1.03 | 0.95 | 0.95 | 0.9 % | 0.9 % | 1.0 % |
| R108 | 1.35 | 0.72 | 1.24 | 0.69 | 1.42 | 0.75 | 10.8 % | 5.2 % | 1.2 % |
| R110 | 1.69 | 1.25 | 1.49 | 1.08 | 1.82 | 1.39 | 0.6 % | 0.7 % | 1.7 % |
| R111 | 5.14 | 2.43 | 4.18 | 1.91 | 6.30 | 3.03 | 8.2 % | 5.8 % | 1.3 % |
| R112 | 2.66 | 1.11 | 2.65 | 1.16 | 2.94 | 1.16 | 10.4 % | 4.9 % | 1.4 % |

Mean |log2(render / plate)| over the frame: 0.95 before, 0.42 after. R108 moved past its plate
(1.35 -> 0.72, now too dark). R001 and R004 (daylight) are pixel-identical in the 1914 mode.

**What the after sheets show.** The flash plates are now dark rooms with lit figures, much nearer
the plates' character: R112's near man is modelled (suspenders, arm and cap shading, light from
upper left), the bench front and the room fall to near black, the row reads mid-grey. R002 and
R110 sit close to their plates in level. What still reads wrong:
- R111 and R112: the nearest man is still the brightest thing and flat-white on the shirt (in the
  shoulder, section 4); in the plates he shares the top tone with the row. The row in our scene
  wears dark coats with white apron bands where the plates show white shirts, so our "row white"
  is a thin band (a scene and costume difference, not the lamp).
- R111: the floor at right and the far room are still mid-grey (bottom half 3.0 x the plate);
  the plate is black there.
- R108: now darker than its plate (0.72); the heap of near men prints as dark masses with white
  hands (the hands are a crowd skin and pose issue already known), and the first man's face is
  mid-grey where the plate holds it light. Its glazing is the blocked share.
- R001: unchanged, faces dark against a light floor (D082 / D087 conflict).

## 7. Colour view

- Non-flash views unchanged: R001 and R004 colour, tour W01 and W02 colour (1600 px), before vs
  after. R001 differed in 48 of 5,539,200 values (max 2 levels, all in one 160 x 32 px patch over
  the workers' hands). A rebuild of main's code (the eight changed files checked out from a3343b0
  in this worktree, then restored) renders R001 identical to the after build (0 values) and
  differs from the original before render by the same 48 values, so that render was the odd one;
  the change does not touch it. R004: 2 values by 1 level (repeat of the after build against
  itself: 3 values by 1 level). W01 31 values, W02 13 values, 1 level each (run-to-run level).
  The 1914 mode at R001 and R004: 0 values differ.
- Flash plates change in colour by design (D091 item 2): mean absolute difference 2.7 (R110) to
  15.2 (R002) levels, max 147 to 237 (shadow edges). To the eye (`sheet_*_colour.jpg`): near low
  surfaces (stand tops, bench fronts, floor right under the camera) darker, shadows fall to the
  lower right of figures; the row is unchanged.

## 8. Checks (final tree)

On the code tree 80e675a (this file and the renders are the only later changes):
`npm run typecheck` 0 errors; `npx vitest run` 66 files, 690 passed, 4 skipped;
`npm run score -- --skip-ui --no-write` check 1 82.4, check 3 99.7, check 7 100, leakage 0 hits
(checks 4 to 6 not run in that mode); `npm run check:photo` curve PASS 20 of 20 (webgpu), fixed
points FAIL at R108 only (stale reference, as on `main`; the fixed points run in the baked-preview
configuration without flash, so the lamp move does not reach them), R001, R003, R004 pass;
`npm run check:ui` 13 of 13 capabilities, 0 console and page errors, 8 of 3207 frames over 100 ms
including loads (2 excluding), max 150.1 ms (machine shared with other agents; not a performance
measurement). Render provenance: the before renders were built from 786feac (clean; later
sidecars record treeClean false because I edited sources after the bundle was built, the bundle
was not rebuilt); the after renders were built from the working tree committed unchanged as
80e675a.

## 9. Open items

1. The nearest man at R111 and R112 remains in the shoulder. Sourced levers are spent (lamp
   height, dose). Left: the shoulder's form (section 2 item 4; needs a source), and the costume of
   the row (white shirts in the plates).
2. R108 now prints darker than its plate; its near heap of men is the crowd problem (penetration,
   hands) rather than light.
3. R111's floor and room beyond the row are lit by daylight and lamps, not flash: a daylight
   level question (haze, sky, lamps were out of scope).
4. Lateral offset and fore-aft remain estimates; the plates cannot read them (hist_r17).
