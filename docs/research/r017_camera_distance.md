# R017 camera: distance to the middle column row (D122 ruling 4)

Historian, 2026-12-15, branch `hist-r017-c7`. Desk work on files in the repository; no web
requests, no downloads. Nothing under `world/`, `sim/` or `scorer/` was edited; the camera file
`world/cameras/slice2/R017.json` is unchanged. This note is a proposal for the chief architect.
No chassis output figure was read or is used.

## 1. Question

D122 ruling 4 records that the R017 estimate (`R017.json`: X 809.0, Y 549.0, heading 315, lens
4.6 ft, HFOV 64; from `matched_cameras_slice2.md` 4.3) "probably sits 1 to 3 ft too close to the
middle column row". QA round 12 (N6) saw "a column against the lens" in a render at that pose.

## 2. Short answer

- Re-solved from the column grid alone (no wheel size), the camera stands at **X 809.6, Y 546.7,
  heading 316, HFOV 63** (focal length 1254 px on the 1536-px print).
- 90 % range (Monte Carlo over the readings and the principal point): **X 809.1-810.2,
  Y 546.0-547.4, heading 313-319, HFOV 61.4-64.9**. Systematic tests stay inside that range.
- Distance to the middle row (X 792.917): **16.7 ft (16.2-17.3)** against 16.1 ft in the file. Across
  the row the file is only **about 0.6 ft too close (0.1-1.2)**.
- The larger error is along the row: the file stands **about 2.3 ft too far north** (Y 549 against
  546.7). Hence the file is **about 2.0 ft too close (1.2-2.9) to the nearest column in view**,
  M1 at (792.917, 563.3): 21.5 ft in the file against 23.5 ft (22.7-24.4) solved. In that sense
  the "1 to 3 ft too close" in D122 holds. It holds for the nearest column in view, not for the
  row.
- The "column against the lens" in the QA round 12 render is not a grid column. From that pose
  the nearest grid column is 17 ft away and behind the camera (792.917, 543.3); the nearest in
  view is M1 at 21.5 ft. The object is the built line 2 drive casing (section 6, F2).
- Lens height is not re-derived here; 4.6 +-0.4 ft stands.
- Confidence: **medium** for the position relative to the column grid. Status stays **roughly
  placed**, not solved: the column centres are read by eye at 1-2 px per inch, and the principal
  point is assumed.

## 3. Inputs

| Input | Value | Kind | Source |
|---|---|---|---|
| Column pitch along the lines | 20 ft | sourced (D, high) | `chassis.B.column_grid.along`, S106 v.47 p.672 |
| Bay between middle and west rows | 25 ft | sourced (D, high) | `chassis.B.column_grid.across`, S106 p.672 |
| Middle row X, west row X | 792.917, 767.917 | derived from sourced strings | `plant.json` columnGrid.rowsX (east wall 818 - 25'1"; - 25 ft) |
| Column phase | Y 243.3 + 20k | sourced (S, medium relative to the rails) | `plant.json` columnGrid.phaseY |
| Plate | LoC print 755, 1536 x 1236 px | PD-ship | S303; `docs/reference/photos/LOC_cph3a20510_chassis-line-runoff-755.jpg` |
| Principal point | u0 = 768 (frame centre), varied +-68 px | estimate | print aspect 1.243, about that of an 8 x 10 in plate, so probably not cropped much; horizon 47 % from the top |
| Deck vanishing point | u about 1990 +-40 on the horizon v 585 | measured | Hough segments on the roller-deck side members (`world/cameras/tools/plate_edges.mjs`); individual segments give 1893-2049; two long deck edges meet at (2013, 576) |

The absolute X of both rows rests on the east wall line X 818, scaled +-5 ft from S106 p.20.
Everything below is relative to the column grid, which is what the built room uses.

## 4. Readings on the plate

Column centres are silhouette centres at v about 380-460 (near row) or capital centres at
v about 400-580 (far row). They were read from row edge profiles (7-px vertical average) and
gridded 2-3x crops (`world/cameras/tools/plate_grid.mjs`).

| Id | Row (identification) | u (px) | sigma | Basis |
|---|---|---|---|---|
| M1 | middle, Y 563.3 | 739 | 3 | shaft 686-792: grey left face 686-699, lit face 699-792; capital symmetric about 740 |
| M2 | middle, Y 583.3 | 1209 | 3 | shaft 1177-1241, a dark pipe down its middle |
| M3 | middle, Y 603.3 | 1418 | 4 | shaft 1394-1443 (left edge faint; 1424 if it starts at 1405) |
| W1 | west, Y 583.3 | 659 | 4 | flared capital 635-680 at v 400, 645-675 at v 460 |
| W2 | west, Y 603.3 | 938 | 6 | narrow light flare at 930-947, v 445-510 (weakest reading) |
| W3 | west, Y 623.3 | 1117 | 4 | capital 1095-1140 at v 450-490, partly behind a steering wheel |
| W5 | west, Y 663.3 | 1331 | 3 | shaft 1322-1340, v 500-580 |

Projective check before any solve. Against a vanishing point at u 1957, the inverse distances
1/(u_vp - u) step evenly:
- middle row: 0.000516 and 0.000518 per bay;
- west row: 0.000210, 0.000210 and 0.000204 per bay (W3 to W5 counted as two bays).

So each set is one row at equal pitch. The ratio of the two steps (2.49) is the ratio of the two
rows' lateral distances from the camera, which gives about 25 / 1.49 = 16.8 ft to the middle row.
This needs neither the focal length nor a wheel size.

## 5. Solve

Script: `docs/research/r017_scripts/solve_r017_plan.mjs` (no dependencies, deterministic). It is
a plan resection: unknowns X, Y, heading and f; u0 fixed; residuals weighted by sigma.

| Case | X | to middle row | Y | heading | HFOV | chi2 |
|---|---|---|---|---|---|---|
| **Base** (identification above, u0 768) | **809.63** | **16.71** | **546.73** | **316.1** | **63.0** | 3.2 (8 obs, 4 unknowns) |
| W1 one bay south (Y 563.3) | 809.82 | 16.91 | 557.80 | 289.4 | 106.9 | 424, rejected |
| W1 one bay north (Y 603.3) | 809.12 | 16.20 | 534.47 | 331.4 | 35.4 | 47, rejected |
| u0 700 / 836 | 809.50 / 809.78 | 16.58 / 16.87 | 546.9 / 546.6 | 312.9 / 319.1 | 64.5 / 61.8 | 10.5 / 2.0 |
| middle row +-4 px | 809.40-809.86 | 16.48-16.94 | 546.7-546.8 | 316 | 63 | 2.7-3.8 |
| west row +-5 px | 809.36-809.90 | 16.45-16.98 | 546.7-546.8 | 315.7-316.5 | 63 | 2.6-4.3 |
| M1 lit face only (745.5) | 809.83 | 16.92 | 546.24 | 316.3 | 62.5 | 3.4 |
| without the deck vanishing point | 809.60 | 16.68 | 546.77 | 316.1 | 63.0 | 3.1 |
| deck VP 1957 / 2030 (+-20) | 809.49 / 809.97 | 16.57 / 17.05 | 546.9 / 546.3 | 316 | 63 | 3.7 / 8.9 |
| middle row and VP only (no redundancy) | 809.61 | 16.69 | 547.83 | 314.2 | 66.4 | 0.3 |
| Monte Carlo, 2000 draws (p5-p95) | 809.09-810.19 | 16.2-17.3 | 546.0-547.4 | 312.9-319.1 | 61.4-64.9 | - |

Checks on the base solution:
- The two hidden west-row columns are predicted at u 1238 (W4, at M2's right edge 1241) and
  u 1405 (W6, behind M3). Neither is seen as a separate column; that is consistent.
- The fourth middle column is predicted at u 1540, just outside the frame (1536). The plate shows
  three middle-row columns. That is consistent.
- Residuals of the current file pose against the same readings: M1 +43 px, M3 -17 px, W5 -16 px.
  The file's error is mainly in Y and heading.

## 6. Cross-checks and findings

**F1. Wheels (estimate) against the plan's line offsets (C6).** The near-side hubs B, C, D
(`slice2_inputs.md` 1.2 readings) were back-projected into the solved camera:
- with 30-in tyres (estimate): line 2 axis at X 798.6;
- scaled so that C-D equals the 100-in wheelbase (sourced, S001 p.20): line 2 axis at X 799.9.
  This scale implies about 25.6-in tyres, which is not physical. The tyre-height readings and the
  wheelbase do not agree at this focal length (C-D 117 in with 30-in tyres).
- The plan's two dimension chains put the line 2 axis at X 800.33 (east chain: 5' + 12'8" from the
  wall) or X 799.25 (west chain: 20'2" + 11'2" from the west row). This is the 13-in mismatch
  noted in `chassis.B.line_spacing.1_2`.
- Row to axis, then: 5.7-7.0 ft from the plate, 6.3-7.4 ft from the plan. **C6 (5.5 against
  7.4 ft) narrows to an overlap.** It is no longer a clear conflict.
- Where the "1 to 3 ft" figure could have come from: the earlier hub distance (10.6 ft to the
  axis) plus the east-chain 7.4 ft would put the row 18 ft away, 1.9 ft further than the file.
  The columns do not support that. Their scale comes from the sourced 20 x 25 ft grid, and the
  wheel scale is internally inconsistent.

**F2. Drive casing and rails' end (new, finding only).**
- With the solved camera, the built line 2 drive casing head (X 803.3, Y 554:
  `chassisLayout.ts` DRIVE_PULLEY_EAST_FT, rails 327 ft from Y 227) projects at u about 830.
  That is the frame centre, in front of M1. This is the object the QA round 12 render shows
  against the lens.
- In the plate, the casings stand only at the left (u about 30-480). A casing on the line 2 axis
  would appear there if it stood at about Y 551.
- Hub A (rear axle of chassis 1, still over the rail end) back-projects to Y about 550.5-551.1.
  So the plate puts the north end of the rails and the casing **about 3 ft further south,
  relative to the column grid, than built** (Y about 551 against 554).
- This is within the plan's drafting drift (about 2 ft over 280 ft, `plant.json` phaseY) plus
  reading error, and the drive-end placement is itself an estimate (`chassis_B.json`
  rails.driveEnd).
- Not resolved. No geometry was moved.
- Alternative not excluded: the left casings are line 3's (head projects at u 140-220) and
  line 2's is hidden. Then the built line 2 casing would still stand in the view where the plate
  shows open space and M1.

**F3.** The identification stands: line 2, with the middle row beyond it and the west row behind
that. The resection uses only the columns; the hubs land on line 2 independently (F1).

## 7. Proposal (for the chief architect's ruling; not applied)

1. Replace the R017 estimate with X 809.6, Y 546.7, heading 316, HFOV 63. Lens 4.6 ft is
   unchanged; the target is recomputed along the new heading. Keep it marked unsolved, medium
   relative to the grid. Error range: X +-0.6, Y +-0.7, heading +-3 deg, HFOV +-1.8 deg.
   The pose is physically possible: it stands 9.3 ft east of the line 2 axis and about 3.4 ft
   west of the line 1 axis (X 813), about 10 ft from the built line 1 and line 2 casing heads.
2. Before matching renders at R017, settle F2: the casing and rails' end relative to the grid.
   With the built casing where it is, any pose that fits the plate's columns puts the casing in
   front of M1.
3. C6 can be downgraded (F1). Final ruling on the plan's 13-in chain mismatch is the chief's.

## 8. Not done, uncertain

- No full 3-D solve: lens height, pitch and roll were not re-fitted.
- Hub readings were taken from `slice2_inputs.md`, not re-measured.
- The principal point is assumed to be near the frame centre. A shift of about 70 px moves X by
  about 0.15 ft and the heading by about 3 deg (table, u0 rows).
- W2 is a weak reading. Dropping it changes nothing (X 809.65).
- No render was made at the proposed pose. The scratch crops and profiles are in the session
  scratchpad, not in the repository; the readings above are the record.
- Rights: plate S303, LoC print 755, no known restrictions, PD-ship. It was referenced in place
  and not copied.
