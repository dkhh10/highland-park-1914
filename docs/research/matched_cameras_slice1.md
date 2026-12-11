# Matched cameras for slice 1 (check 4): re-derivation, new cameras, honest count

Historian, 2026-12-10 (Opus 5.5). Input for a ruling by the chief architect. Plant frame in feet
(X east, Y north, Z up). Pixel values are in plate pixels of the camera file's `photoCrop`.
No modelled geometry was moved. Blind to KPI targets (no `scorer/targets*`, no `eval_private/`).

## 1. Method

1. **Plate-only crops.** The plate border of each page image was found from the luminance profile
   (dark plate inside a light page; the printed frame line excluded). R003 and R004 crops were
   tightened by 1 to 9 px (they reached into the page margin); R108's crop was already inside.
2. **Resection** (R108, R003, R004): Nelder-Mead over camera X, Y, Z, yaw (degrees from +X toward
   +Y), pitch, and optionally roll and hfov, minimising image residuals of modelled features:
   points, points on 3D lines, verticals and vanishing points. Feature positions come from the
   layouts and the asset bounds (`magneto_A.json`, `magneto_B.json`, `plant.json`, the glb
   bounds). The camera file stores the target 40 ft along the optical axis.
3. **Visual fit** (R002, R110, R111, R112): too few unambiguous modelled features for a point
   resection (small dark plate, or a non-simulated background bench). The pose was set from the
   vanishing point, the head level of standing men and the extent of the subject, then checked by
   render. Residuals are read off the side-by-side image and are rougher.
4. **Verification:** one runtime render per camera
   (`npm run render -- --camera <id> --state <A|B> --t 1800 --mode photo1914 --out renders/dev/cam/`,
   rebuilt so the bundled camera file is current), viewed beside the crop and as a 50 % blend
   with a grid. Every sidecar reports `cameraPoseVerified: true`. The renders are working files
   in `renders/dev/cam/` and are not committed.
5. **Roll:** camera files have no roll field; roll is applied as 0 everywhere. Where it was
   solved, the value is in the file's `match.rollDeg`.

Each camera file now carries a `match` record (method, features used, residuals, roll, render
check, remaining misfit, rights). The loader (`world/src/cameras.ts`) and the scorer ignore it.

## 2. Cameras

| Id | Photograph (S001 page, leaf) | State | Position X, Y, Z | Yaw / pitch (deg) | hfov | Confidence | Residual |
|---|---|---|---|---|---|---|---|
| R108 | p.19, leaf 40, "Assembling the Flywheel Magneto" | A | **pass 2: 525.14, 146.76, 4.31** (pass 1: 541.0, 146.75, 4.34) | 22.7 / -2.5 (pass 1: 24.7 / -2.9) | 51.8 (pass 1: 55.8) | medium | pass 2: rms 0.54 px, 24 residuals, dof 18, column check within 2 px (section 7); pass 1: rms 0.48 px, 14 residuals |
| R001 | NARA 1633486 (S107), magneto line 1913, full frame | A | **pass 2: 528.34, 147.38, 4.14** (12-09: 527, 148, 4.9) | 25.5 / -7.0 | 40.5 (12-09: 57) | low-medium | pass 2: rms 13.65 px of 3916 px width, 29 residuals, dof 23 (section 7); 12-09: by eye |
| R003 | p.110 upper, leaf 133, "Middle of ... Line" | B | 559.5, 135.44, 5.2 | 111.1 / -6.8 | 55 (fixed) | low-medium (relative), low (direction, X) | rail line -0.3, -1.2, 0.6 px; assumed-height lines 6-17 px; rms 10.3 |
| R004 | p.110 lower, leaf 133, "Eastern End ..." | B | 608.57, 149.85, 5.2 | 178.7 / -1.4 | 55 (fixed) | low | rms 0.84 px on 3 observations (nearly determined) |
| R002 | p.109, leaf 132, "West End of Flywheel-Magneto Assembling Line" | B (A pipe hardware at W end) | 524.0, 151.5, 4.2 | 0 / -14 | 40 | low | visual: stand top 35 px low (9 % of height), stand width within 15 % |
| R110 | p.105, leaf 128, piston-and-rod "South bench, looking east" | B | 540.7, 132.1, 7.0 | 4 / -19 | 60 | low | visual: slide VP within 15 px; bench 40 % narrower in frame |
| R111 | p.107 upper, leaf 130, "North Bench ... from the southwest corner" | B | 558.9, 124.45, 6.0 | 25 / -9.5 | 60 | low | visual: bench edge within 30 px; head level 15-20 px low |
| R112 | p.107 lower, leaf 130, "Another View of the North Bench" | B | 580.15, 124.35, 5.6 | 35 / -9 | 60 | low | visual: bench extent within 40 px; head level within 15 px |

Rights: all seven photographs are from S001 (Arnold and Faurote, *Ford Methods and the Ford
Shops*, Engineering Magazine Co., 1915), a US publication before 1930: public domain, PD-ship.
They come from the local scan in `docs/reference/photos/`.

### R108 (State A)

- **Features:**
  - rail outer top edge, 5 points (line Y 150.833, Z 2.25);
  - trough outer rim, 4 points (line Y 149.687, Z 1.917);
  - both end corners of one trough (X 546.122 and 549.878);
  - the nearest flywheel on the axis.
- **Rejected alternative:** reading the first line as the edge pipe (Y 150.717, Z 1.983) gives
  rms 12.2 px.
- **Side:** the camera is south of the line, 4.75 ft from the axis, looking ENE downstream. The
  caption says "the work is moving toward the back of the picture". The troughs are near, the
  men far, which matches the State A layout (troughs south, men north).
- **Why the old camera duplicated R001:** it stood about 15 ft further west, before the start of
  the line.
- **Uncertainty:** the along-line position is fixed only up to the choice of trough bay.
- **Render:** rail edge, trough rim, near flywheel and vanishing direction agree within a few px.

### R003 (State B)

- **Features:**
  - the line's top edges in the plate are nearly horizontal (streaks at v 182-198);
  - the far-side heads are about 30 px;
  - the hung sheets have their lower edge at about v 85.
- **Geometry:** the camera looks almost across the line (about 70 degrees to it), about 16 ft
  south of the axis.
- **Fixed values:** X 559.5, Z 5.2 ft and hfov 55 were fixed. At X 562.5, model column
  (562.4, 141.5) stands 6 ft before the lens, which the plate does not show. At X 559.5,
  column (542.55, 161.5) projects at u 201-206, near a vertical in the plate at u about 225.
- **Sensitivity to hfov:** 45 degrees gives Y 131.8; 65 degrees gives Y 138.2.
- **Render:** the line crosses mid-frame at v 185-195, as in the plate, and the far-side row
  faces the camera.

### R004 (State B)

- **Features:**
  - the round columns of row X 582.25 (Y 141.5 at u 118, Y 161.5 at u 621);
  - the vanishing point of the west direction at about (330, 165), weight 0.5.
- **Fixed values:** hfov 55 and Z 5.2. With hfov free, the solver collapses to a 2.5-degree
  field.
- **Identity hypotheses:** the left verticals carry fittings and may be pipes, not columns.
  Every column-identity hypothesis tried gave the same rms (4.63 px) before the horizon was
  added, so the along-line position is weak. At hfov 50 the solution is X 611.6.
- **Model check:** the model's columns at X 582.25 stand 26 ft from the lens, level with model
  man s14 at 23 ft. The round-06 remark "columns far behind" is therefore not borne out by the
  geometry.

### R002 (State B, new)

- **Caption (S001 p.109, leaf 132):** "This is the first of the Ford sliding assembly lines, and
  at this end the old pipe construction yet remains in place."
- **Pose:** end-on view down the line from 6 ft west of the line start, set from three heights in
  the plate (stand top, a lower cross bar, the floor) and the head level.
- **Tries:** three poses. The two low ones looked up at the rail, while the plate looks down onto
  the stand.

### R110, R111, R112 (State B, new; subject non-simulated)

- **Subject:** the piston-and-rod benches of "this same assembling department" (S001 p.111,
  leaf 134). They exist in the world only as the D014 background group `piston_bench`, at an
  estimated position: one row at Y 131.5, four 14 ft benches with X centres 532.6, 552.5, 572.3
  and 592.2.
- **What the cameras match:** the modelled bench. The plant-frame position is no better than
  that estimate, so confidence is low.
- **Directions:**
  - R110 uses the caption ("looking east").
  - R111 uses the caption ("from the southwest corner").
  - R112's direction is not given; NE was chosen to fit the modelled bench.
- **R110 tilt:** the work-slide vanishing point gives about 19 degrees, not the 30 degrees in
  the index entry.
- **R110 adjustments:** two were needed, because the first had the yaw sign wrong.

## 3. The R003 side question (resolved)

The question had three possible answers. The evidence gives this:

- **Is the scan mirrored?** No. The plate has no lettering to test against. R004, on the same
  leaf, agrees with its own caption ("eastern end", drive end, looking west). Nothing indicates
  a reversed block.
- **Is the model's working side wrong for State B?** Not by this photograph:
  - The main working row stands on the far side and faces the camera.
  - With the camera south of the line looking NNW, the far side is north, which is the modelled
    side (`magneto_B.json`, men at Y 153.5).
  - Independent support: hung sheets appear behind the working row in R001, R108 and R003. The
    model's tarpaulins are on the north side.
- **Is the camera on the wrong side?** No. The camera is south, as before.
- **Cause of the round-06 mismatch:** the camera direction and distance. The old file looked
  along the line at 13 degrees, which squeezed the line into the right third of the frame. The
  plate looks almost across the line.

Two content mismatches remain, not side errors:

- two dark figures on the near (south) side, with their backs to the camera, are not modelled;
- the plate shows more men along the visible stretch of line than the model has (see finding F3).

## 4. Findings for the chief architect

Findings about the model; no geometry was changed.

- **F1 Hanging (R108, also R001 and R003).** A large dark hanging runs across the frame behind the
  working row, from about girder height down to about head height. The model shows an open hall
  and bright glazing in that part of R108's frame. Either the north-side tarpaulins are too short,
  or they do not extend over the line's length. Evidence: R108 crop, v 0-150.
- **F2 Column grid (R108).** A dark full-height vertical at u about 135 in the upper left of R108
  has no modelled counterpart. The nearest modelled column, (562.4, 161.5), projects at u about
  260. Either the grid spacing or offset differs, or this is a pipe or hanger. This needs a
  second photograph before any change.
- **F3 Operator density (R003).** About 9 to 10 men stand within roughly 20 to 25 ft of line in
  the plate. The model's 14 zones at about 47 in would place about 5 to 6 there. Low confidence:
  the distance rests on hfov. This is an observation about staffing layout, not a KPI target.
- **F4 Near-side men (R003, R002, R004).**
  - R003: two figures on the south side.
  - R002: a man on the right, i.e. the south side, at the west-end stand.
  - R004: the visible men stand left of the line end, i.e. south, looking west.
  - The model has all State B men on the north side. These south-side men may be helpers, stock
    men or aisle traffic, not line operators. Three plates agree that the south side was not
    empty.
- **F5 Clear floor south of the line (R003).** The R003 camera needs about 16 ft of open floor
  south of the line axis. The estimated piston-bench row stands there (Y 131.5, men at
  Y 134.75). Either the bench row is further south, or R003's hfov is wider than 55 (65 degrees
  gives 13 ft).
- **F6 Two piston benches, one row (R110 to R112).** S001 names a "south bench" (p.105) and a
  "north bench" (p.107). The background layer has one row of four benches. The three cameras
  match a bench of that row, so they cannot distinguish the two.
- **F7 R004 right foreground.** A low transverse panelled structure (u 450-690, v 240-340), with
  stacked flywheel racks behind it, is not modelled in that form.
- **F8 R006 is circular.** Its subject (the chain elevator) was placed relative to the R006
  camera itself (background group `r006_elevator`). A match there proves nothing about the
  model. It is also post-B (mid/late 1914). I recommend that it not be counted toward check 4
  for slice 1.
- **F9 R002 right edge.** A large wheel or drum stands at the right edge of the plate; it is not
  modelled.

## 5. Honest count

**Slice 1 can honestly have 8 matched cameras at most. Only 5 of them are cameras on the
simulated subject.**

| Group | Ids | Count |
|---|---|---|
| Magneto line itself, State A | R001 (existing, not re-derived here), R108 | 2 |
| Magneto line itself, State B | R002, R003, R004 | 3 |
| Same department, non-simulated background benches, estimated position, State B | R110, R111, R112 | 3 |
| Not countable | R006 (circular, post-B), R109 (Aug 1914, post-B; chute not built) | 0 |

- **Duplicates:** none among these. The intern copies in `docs/reference/intern_2026-12-08/` are
  upsampled from the same scan and add no independent evidence. R003 and R004 share a page but
  are different photographs of different parts of the line.
- **The gate:** 20 photographs cannot be met within slice 1. The S001 photographs of the
  magneto line are exhausted at R002 to R004 and R108. Further photographs of the line itself
  are not known in the index.

**Later slices.** These are candidates in `photo_index.md`. They have not been vetted here for
in-state date, independence or camera feasibility, and no cameras were made for them.

| Slice | Candidates in the index | Count |
|---|---|---|
| 2 chassis assembly | section B: R007 to R027, R057 | 22 |
| 3 engine and transmission lines and their feeders | section C: R028 to R033; section K: R113 to R116; section D (axle, radiator, other sub-assembly): R034 to R037 | 6 + 4 + 4 = 14 |
| 3 or 4 magneto feeders (field coils), rooms not in this shop | R005, R119, R120 | 3 |
| 4 machine shops and material flow | section E: R038 to R040; section F: R041 to R044; section K: R117, R118; R070 (Factory Facts, post-B) | 3 + 4 + 2 + 1 = 10 |
| 5 exteriors, power house, site | section G: R045 to R052 | 8 |

- **Factory Facts, section J (R058 to R107, 50 entries, c.1915-16):** mostly post-B. They would
  need a ruling on whether post-B photographs can stand for State B.
- **When the gate becomes reachable:** at the earliest during slice 2, if at least 12 of the 22
  chassis candidates prove in-state and independent. This is not verified.

## 6. What is uncertain

- **Scale on every line camera:** the hfov is fixed by assumption (S001 does not state lenses).
  The distance to the subject scales with it.
- **X along the line for R108 and R004:** fixed only up to a repeating feature (trough bay or
  column row).
- **R002 and R110 to R112:** visual fits; no least-squares residual exists.
- **Bench cameras:** the plant position of every bench camera inherits the estimate of the
  background bench row.

## 7. Camera pass 2 (2026-12-10): explicit correspondences, least squares

Historian, Opus 5.5. This pass answers the environment builder's report on snapshot 17:
R108 men about 1.5 times too large, with a "rising" dashed member; R001 "internally
inconsistent"; and R002 and R003 framed differently from their plates. No geometry was moved.
Blind to KPI targets.

### 7.1 Tools (committed)

| Tool | What it does |
|---|---|
| `world/cameras/tools/solve_camera.mjs` | Pinhole Levenberg-Marquardt resection with a numeric Jacobian. Free set: X, Y, Z, yaw, pitch, roll, f, cx, cy, plus nuisance parameters (for example the wheel position or radius). |
| `world/cameras/tools/plate_edges.mjs` | Edge map (blur, Sobel, non-maximum suppression) and Hough segments of a plate crop. |
| `world/cameras/tools/overlay.mjs` | Writes `_edges` (plate edges in red over the render, with fitted correspondences), `_pair` (plate above the render on the same grid) and `_blend`. |
| `world/cameras/tools/plate_grid.mjs` | Zoom of a plate area with a labelled grid, for reading pixels. |
| `world/cameras/tools/pose_arg.mjs` | Turns a solution into camera-file fields. |

**Observation types in the solver:**
- points;
- 3D lines against image points;
- vanishing directions against image segments;
- horizontal circles (flywheel rims);
- checks, which are reported but not fitted.

**Reported per solve:**
- the residual per point in pixels;
- a 1-sigma per parameter (pseudo-inverse covariance, scaled by the variance factor);
- correlations above 0.9;
- the weakest parameter direction.

**Variants per camera:**
- `operative`: roll 0 and a centred principal point. This is what the runtime renders, since a camera file has no roll field and no lens shift.
- roll free.
- principal point free: the crop test. A principal point off-centre means the plate is a crop of a larger negative.
- alternative feature identifications.

**Correspondence files:** `world/cameras/registration/<id>.corr.json`. Every observation carries its source. Solutions are in `<id>.solution.json`.

**Roll sign:** positive roll turns the image content clockwise on screen. I checked this numerically and corrected the tool's comment.

**Renders and overlays:** `renders/dev/cameras/pass2/`. Only the `_pair` and `_edges` overlays are committed, as evidence. The full renders are working files. `R002.corr.json` and `R003.corr.json` are skeletons (plate and crop only) for the overlay tool.

### 7.2 R108 (State A, S001 p.19, leaf 40): re-solved, moved 16 ft west

**The dashed member is not a roll error.**
- The upper "rising" dashed member and four glazing edges, ten segments in all, meet in one vanishing point at about (-1424, 261) crop px, left of the frame at the horizon. All segments pass within 1 degree of it.
- The E-W edges meet at about (727, 266).
- So the horizon is level. The rising member is a north-south member seen in perspective, consistent with the north-south sawtooth ridges of the south-east block (`plant.json`; S001 leaf 47).
- Roll solved free: 0.14 +- 1.27 deg. Applied: 0.

**Correspondences** (24 residuals):
- E-W direction: 4 segments.
- N-S direction: 10 segments.
- One vertical, the plate column at u 134.
- Rail outer top edge: 3 points on the 3D line Y 150.833, Z 2.25. The rail top of 27 in is `magneto.A.line.height`, from S001 p.111, leaf 134, confidence medium.
- Trough outer rim: 5 points on Y 149.708, Z 1.917 (`build_magneto.py`, estimate).
- The first man at station st01, as a weak vertical (sigma 30 px).

**Operative result:**

| | X | Y | Z | yaw | pitch | hfov |
|---|---|---|---|---|---|---|
| value | 525.14 | 146.76 | 4.31 | 22.7 | -2.5 | 51.8 |
| 1-sigma | 0.99 | 0.12 | 0.11 | 1.5 | 1.0 | f +- 32 px |

**Fit:**
- rms 0.54 px on 24 residuals, dof 18.
- Rail: -0.17, -0.01, 0.25 px.
- Trough rim: 0.01, 1.59, -0.92, -0.61, -0.37 px.
- Correlations: Y~Z -0.945, Z~pitch -0.977.

**Before:** pass 1 had rms 0.48 px on 14 residuals at X 541.0, with hfov 55.8.

**What moved:** X moved 16 ft west, hfov from 55.8 to 51.8, and yaw from 24.7 to 22.7. Y and Z did not change.

**Independent check:**
- Model column (542.55, 161.5) now lands within 2 px of the plate column at u 134. Pass 1 put it at about u 260.
- This check is independent of the man used for X.
- The "1.5 times too large" men came from the X error, not from scale. In the new render the first man's head is about 50 px in both plate and render.

**Weakly constrained:**
- **X:** rests on the first man and on the column check.
- **Z:** depends on which plate edge is the rail top.
  - The edge pipe gives X 526.5, Y 147.6, Z 3.62 at the same rms.
  - I kept the rail top because the lens then sits at the eye level of the stooping first man: the horizon is at v 272.6, his eyes at about v 265.

**Crop test:** not determinable. cx and cy have no finite sigma, and pitch~cy is -0.993. The plate is a halftone crop of a book page.

**Overlay** (`R108_v1_edges.png`, `R108_v1_pair.png`), viewed: the rail, trough rim, column and first man align.

### 7.3 R001 (State A, NARA 1633486 = S107, full frame 3916 x 2826): re-solved, scale weak

**Robust measurements:**
- The E-W vanishing direction, from 16 long segments. Fit residuals are within +-3.6 px.
- The outline of the bare flywheel:
  - 10 rim-top points: at Z 2.396 (rail 27 in + rim 1.75 in, S107 low), OD 16 in (S135 low);
  - 3 side-band points on the rail.

**Fixing X:** the wheel is placed at station st01 (X 534.917, estimate). Without that, X is undetermined, because it trades 1:1 with the wheel position.

**Operative result:**

| | X | Y | Z | yaw | pitch | hfov |
|---|---|---|---|---|---|---|
| value | 528.34 | 147.38 | 4.14 | 25.5 | -7.0 | 40.5 |
| 1-sigma | 0.79 | 0.12 | 0.07 | 2.3 | 0.7 | f +- 555 px, about +-4 deg |

**Fit:** rms 13.65 px on 29 residuals, dof 23 (plate width 3916 px).

**Before:** the 12-09 pose (527, 148, 4.9; hfov 57; pitch about -13) was set by eye. It has no residuals.

**What moved:**

| | 12-09 (by eye) | pass 2 |
|---|---|---|
| Z (ft) | 4.9 | 4.14 |
| pitch (deg) | about -13 | -7 |
| hfov (deg) | 57 | 40.5 |

**Focal length is the weak parameter:**
- yaw~f -0.994, X~f -0.974.
- With f fixed at hfov 51 instead: X 530.07, yaw 31.4, pitch -9.0, rms 16.25 px.

**Roll:** free gives -0.25 +- 0.43 deg.

**Crop test:**
- cy came out at 902 +- 221 against the centre at 1413, which is 2.3 sigma.
- pitch~cy is -0.995, and the rms improves only from 13.65 to 12.92 px.
- So the crop is not determined.
- The aspect of 1.386 is close to a 5 x 7 in plate, so this is probably a near-full-frame print and not a halftone.

**Why the 12-09 pose was inconsistent:**
- No pose satisfies the flywheel, the floor flanges and the plate's long lower edges L6 and L0 together under the current cross-section.
- I report the flanges and edges as checks rather than bending the camera to them:
  - floor flanges A (3068, 2540) and B (3470, 2082): miss by 248 and 207 px;
  - L6 and L0 read as rail top or edge pipe: miss by 75 to 280 px.

**Overlay** (`R001_v2_edges.png`, `R001_v2_pair.png`), viewed:
- The line direction and the near flywheel roughly agree.
- The troughs, rails and flanges do not.

### 7.4 R002 and R003 (State B): checked, not changed

I rendered both at their current poses and paired them with the plates (`R002_v0_pair.png`, `R003_v0_pair.png`).

**R002 (leaf 132):**
- The plate is a cramped close-up. Men stand on both sides of the end stand, with heads at v 40 to 70. A large wheel or drum stands at the right edge.
- The render looks down an open, clean line. It has men only on the north side.
- The rigid features are the stand top, legs, cross bar and floor. They are all one object of unsourced dimensions, so a resection from at least 6 independent points is not possible on this plate. I did not change the pose.
- The framing mismatch is mainly content: the missing south-side men and the drum. It is not shown to be the camera.

**R003 (leaf 133):**
- The line band is near-horizontal at v about 190 to 230 in both plate and render.
- The plate men are about 1.5 times taller in frame than the render's.
- The two left plate men show white aprons unbroken from chest to knee (crop u 120 to 300, v 100 to 300). So they stand either on the camera side of the line or beyond the end of the bench, whose dark band ends at about crop u 270. The plate does not decide which.
- Man size alone cannot separate distance from focal length: the hfov is assumed at 55, and at hfov 40 the current distance would fit.
- No column bases, rail ends or other rigid points are legible in the dark plate. I did not change the pose.

### 7.5 Model errors found (evidence; for the chief architect, not fixed here)

1. **Man spacing on the State A line (R108).**
   - The plate heads, back-projected to Y 152.8, sit at X 534.9, 538.3, 541.2, 544.8 and 550.9. That is 2.8 to 3.6 ft apart, mean about 3.3 ft.
   - The model has 22 in (`station.spacing`, S107, low).
   - With the camera fixed by the rail, trough and column, model men 2 to 5 land 40, 49, 63 and 88 px to the right of the plate heads.
   - Caveat: the plate may hide men.
2. **Column grid or hanging (R108).**
   - Model columns (562.4, 161.5), (582.25, 161.5), (562.4, 181.5) and (582.25, 181.5) project inside the frame, at (402,158), (502,194), (90,177) and (265,204).
   - The plate shows a dark hanging there and no column.
   - Either the hanging is south of the column row, or columns stand only at every other valley line.
   - Only (542.55, 161.5) is visible and matches.
   - The faint vertical at plate u about 745 has no possible model column.
3. **Line west end (R108).** The plate rail edge continues to u about 20, which is X about 528.9, west of the modelled start at X 530. Either the line starts at least 1 to 2 ft further west, or the first man stands more than 4 ft from the start.
4. **Background brightness (R108).** The render shows bright benches and glazing at u 0 to 250, v 200 to 450, and lamps at the right. The plate is dark there.
5. **Trough supports or cross-section (R001).**
   - The two floor flanges back-project to (540.2, 150.2) and (545.1, 150.1). That is about 16 in south of the axis and 4.8 ft apart, under the trough centre line (15.5 in south).
   - The model has no support there. Its pipe legs stand 7 in south on a 4 ft bay.
   - The plate's near trough also looks larger and deeper than the render's.
6. **Flywheel diameter (R001, D013).**
   - No 16 in circle fits the bare wheel better than about 14 px rms at any focal length tried.
   - With the radius free (f fixed at 4920 px), OD comes out at 19.8 +- 0.8 in, rms 7.63 px.
   - This depends on the 27 in rail and on f. It is a hint toward the 18 in sensitivity case or beyond it, not a measurement.
7. **State B crowd sides (R002, R003).** Both plates show men on the south (camera) side of the line or at its ends. The model places men only north. This is consistent with the R002 finding of pass 1.

### 7.6 Cameras changed (fixed points and tour hash)

- **Changed:** `world/cameras/R108.json` and `world/cameras/R001.json` (pose, hfov, notes, `match`). Their fixed points need re-picking by the scorer owner.
- **Not changed:** R002, R003 and the other camera files. `world/cameras/tour.json` and `scorer/` were not touched.

## 8. Camera pass 3 (2026-12-10): after the flywheel diameter correction (D023)

Historian, Opus 5.5. This pass answers the lighting owner's report: R002 and its plate show different views, R003's men are smaller in the render, and R001's line sits right of the plate's. D023 changed the flywheel outside diameter to 14.63 in. While the machinery builder rebuilds the line, only correspondences that do not move with that rebuild are used: no flywheel outline. Blind to KPI targets.

New tool use: leave-one-out (LOO). Each fitted unit (one point of a line observation, one segment of a vanishing-direction observation, one point observation) is removed in turn. The camera is re-solved, and the removed unit's residual is reported. The driver is a throw-away script that imports `solve_camera.mjs`; the tool itself is unchanged.

### 8.1 Camera table

| Id | Pass 2 pose (X, Y, Z; yaw / pitch; hfov) | Pass 3 pose | rms fit | LOO | Points dropped | Status |
|---|---|---|---|---|---|---|
| R001 | 528.342, 147.383, 4.143; 25.5 / -7.0; 40.51 | **528.252, 147.308, 4.083; 25.48 / -7.03; 40.48 (f fixed)** | 19.43 px on 37 residuals (dof 32); rigid features only 1.92 px | rigid units (30): rms 2.15 px, max 5.0 px; with the 6 head-prior units: rms 24.3 px, max 87 px | flywheel_rim_16in (10 points), flywheel_bottom_near (3), flywheel_rim_free_r (10, a check) | re-solved; f not determined |
| R002 | 524.0, 151.5, 4.2; 0 / -14; 40 (visual fit) | unchanged | none | none | none (no point resection existed) | not re-solved: fewer than 8 rigid points of known position |
| R003 | 559.5, 135.44, 5.2; 111.1 / -6.8; 55 (X, Z and hfov fixed) | unchanged | none | none | none | not re-solved: fewer than 8 rigid points; distance and lens not separable |
| R108 | checked only | unchanged | | | | its pass-2 fit uses no flywheel feature |

How the pose moved:
- **R001:** under 0.1 ft in position and 0.03 deg in direction.
- **R002, R003:** no change.

### 8.2 R001 (State A, NARA 1633486 = S107)

**Fitted** (`world/cameras/registration/R001.corr.json`, operative variant; the file's `droppedPass3` field lists the drops):
- the E-W vanishing direction, 16 segments, as in pass 2;
- the 5 verticals, moved from check to fit;
- the near rail top: 9 points, u 300-2600. They are the centre of the bright narrow band the wheels rest on, read from luminance profiles (half-maximum edges, ±1.5 px). The band runs unbroken under and beyond every wheel. World: Z 2.25 (27 in rail, S001 p.111, medium) at Y 150.917 (estimate, ±1 in);
- far-row heads M2, M3 and M5 to M8: a weak prior (Z 4.55 ft at Y 152.8, sigma 60 px). These are men stooping over the rail, as back-projected in R108;
- an along-line anchor: the centre of the bare wheel's rim ellipse, on a vertical line at station st01 (X 534.917). This uses the wheel's place, not its outline or size.

**Result.**
- Every fitted feature except the anchor is an E-W line or a direction. So the anchor alone sets X and moves nothing else.
- **The focal length is not determined without the wheel outline.** With f free, the solver gives f an infinite sigma. Its optimum is at hfov 19.7 (rms 19.30 px), against 19.43 px at hfov 40.5. Every hfov from 35 to 57 fits within 0.6 px rms.
- The operative variant therefore fixes f at the pass-2 value (5310 px, hfov 40.5). The table below shows what moves with that choice:

| hfov fixed | X | Y | Z | yaw | pitch | rms px |
|---|---|---|---|---|---|---|
| 35 | 526.78 | 147.19 | 4.09 | 22.2 | -6.0 | 19.36 |
| **40.5 (operative)** | **528.25** | **147.31** | **4.08** | **25.5** | **-7.0** | **19.43** |
| 45 | 529.22 | 147.42 | 4.08 | 28.1 | -7.9 | 19.51 |
| 51 | 530.27 | 147.57 | 4.07 | 31.5 | -9.0 | 19.69 |
| 57 | 531.13 | 147.74 | 4.06 | 34.8 | -10.2 | 19.96 |

- **True-size wheel, information only** (variant `wheel14_63_info`). The 14.63 in rim is fitted at the rail top plus the 1.06 in rim width from S311. It gives hfov 40.0 and almost the same pose (528.37, 147.41, 4.02).
  - The rim outline still fits poorly: residuals 6-70 px.
  - As a check at the operative pose, residuals are 9-104 px.
  - So the bare wheel's outline is not a reliable scale either. The pass-2 hfov 40.5 came from the wheel's shape together with the rail and wheel place, more than from its 16 in size.
- **Render check** (`renders/dev/cameras/pass3/R001_v3_edges.png`, `_pair.png`, through the runtime): the modelled rail lies on the plate's rail band along its whole length. The model's men and trough supports differ, and the wheels drawn are still the 16 in ones until the rebuild.

**Why the pass-2 render put the line to the right.** Pass 2 fitted the wheel outline but not the rail. The rail lies within 5 ft of the lens, so a shift of under an inch in Y or Z moves it by tens of pixels. The rail points now carry the fit; the pass-2 check residual on the same rail edge was 75-92 px.

**Checks** (at the operative lens):
- Floor flanges A, B and C back-project to (540.05, 150.09), (544.83, 150.00) and (550.05, 150.00). That is a row of supports 18 in south of the axis, 4.8 and 5.2 ft apart; the spacing scales with the assumed lens. The model has no supports there.
- Edge L0, read as the edge-pipe top, misses by 92-177 px. The modelled cross-section below the rail does not match the plate.
- Men's spacing read from this plate in inches scales with the assumed lens: 17.5 to 26 in for hfov 57 to 35, and 22.9 in at the operative value. See `flywheel_diameter_followups.md` a.

### 8.3 R002 (S001 p.109, leaf 132, "West End of Flywheel-Magneto Assembling Line"): not re-solved

**What the plate shows** (crop px, read on a contrast-stretched 2.4x zoom):
- **The first stand of the old pipe construction**, which the caption names ("at this end the old pipe construction yet remains in place"):
  - two front pipe legs at u about 97 and 178, running from the stand top (v about 145) past the bottom of the frame;
  - shelves or cross members at v about 240 and 275, and a low cross bar at v about 300;
  - diagonal braces in the lower bay.
- **On the stand top**, a round work piece (a flywheel, seen nearly edge-on) under a tall vertical spindle tool (u 160-180, v 75-140).
- **Men pressed round the stand:**
  - left: a man in a light jacket bent over the work, facing right;
  - right: a man in dark clothes with a long light apron, facing left, hands at the work;
  - a third man beyond the stand facing the camera;
  - a dim figure at the right edge.
- **Behind and to the left:** stacked pale round objects, probably flywheels (u 0-40, v 30-150). Tall thin vertical pipes at u about 20 and 50; the one at u 50 has a floor foot at v about 325.
- **At the right edge:** a large spoked wheel or drum (u 270 to past 321, v 150-285), not modelled.
- **No receding rails, wheels or line structure** can be read anywhere beyond the stand. The men's bodies fill the space where they would be.

**Where it was taken.**
- The two working men face each other across the stand. A camera looking along the line would show exactly that, with the two men on its north and south sides.
- A side view would show the line running across the frame at the stand-top height (v about 145). There is no such band on either side; the left side holds the flywheel stacks and the right the drum.
- So the plate is taken on or near the line's axis, west of the first stand, looking east. This is the direction the camera file has.
- The lens is somewhat above the stand top, looking down: the stand top is below the frame centre, and the heads of standing men are at the top edge.
- Distance and lens cannot be separated.
  - The stand's dimensions are not sourced.
  - The work piece on the stand, if it is a 14.63 in flywheel about 65 px wide, puts the stand about 6 ft away at hfov 55 or 8 ft at hfov 40.
  - That is a reading on the true diameter, not a fitted correspondence.

**Why the render differs.** The current camera (6 ft west of the line start, on the axis, lens 4.2 ft, pitch -14, hfov 40) frames the same direction and roughly the same distance. The model's west end, though, differs from the plate:
- the render shows the full-width line frame with a long row of wheels receding to a vanishing point near v 70, and men on the north side only;
- the plate shows a narrow, tall stand carrying a spindle tool, with men on both sides who hide the line.

So the difference is content (the end stand, the spindle tool, the south-side man, the drum, the flywheel stacks), not a different camera position.

**Why no resection.** The rigid features are one stand of unsourced dimensions and two pipes of unknown position. That is fewer than 8 independent points of known plant position, so a fit would be forced. The pose stays as a visual fit, confidence low.

### 8.4 R003 (S001 p.110 upper, leaf 133, "Middle"): not re-solved

**What is legible.**
- In a contrast-stretched 3x zoom of the line area (crop u 250-650, v 150-270), only faint near-horizontal streaks at v about 185-200 remain: the line's top band.
- Elsewhere: one vertical member at u about 225 (v 0-80), two drop cords at u 450-470, and the lower edge of the hung sheets at v about 85. The sheets are modelled from these plates, so they are not independent.
- There is no column base, rail end, leg or floor joint.
- That is at most 3 to 4 rigid constraints, not 8.

**Man size against the render.**
- The plate's left apron men stand about 260-270 px tall, head top to apron hem and feet. The far-side men's heads sit about 85 px above the line band.
- For 5.5-5.7 ft men and a 35 in line (S001 p.111), this puts the far-side row about 15 ft from the lens at hfov 55, or about 21 ft at hfov 40.
- The current camera (hfov 55, 16 ft south of the axis) has the far-side row at about 19 ft. That is why the render's men are smaller, by about 1.3x.
- Either reading reproduces the plate's man size:
  - move the camera about 4-5 ft closer at hfov 55; or
  - keep the position and narrow the lens to about hfov 42.
- The plate does not decide between them. The near-to-far size ratio would, but the men's positions across the line are themselves the open State B side question (D022 item 2).
- No change was made. If the chief architect wants a working pose for renders, the second option changes only one number (hfov 42) and leaves the plant-frame position, already low, where it is. That choice is a framing choice, not a measurement.

### 8.5 R108: does its fit use the wheel?

No. The pass-2 correspondences are:
- E-W and N-S directions;
- one vertical;
- the rail outer top edge;
- the trough outer rim;
- a weak along-line prior on the first man at station st01 (X 534.917).

None is a flywheel feature. St01 depends on the station spacing: 21.2 in instead of 22 in would move it by 0.03 ft, which is well inside the prior's sigma (30 px, about 0.4 ft). Not re-solved.

### 8.6 Tour approval

`npm run tour:hash` after this pass prints `6efbec30186203d5892ebae29a4f662e6bf44b8604d59f882485e25c722a05b2` for the 10 waypoints, and "Approval by chief architect (Claude Fable 5.2), 2026-12-10, ... covers these waypoints". The waypoints are free poses in `world/cameras/tour.json`; they do not read the matched-camera files, which is why this pass leaves them, and their approval, unchanged.

### 8.7 Files

- **Changed:**
  - `world/cameras/R001.json` (pose, notes, `match`);
  - `world/cameras/registration/R001.corr.json`;
  - `world/cameras/registration/R001.solution.json`;
  - `world/cameras/R002.json` and `R003.json` (`match.pass3` note only, pose unchanged).
- **Evidence:** `renders/dev/cameras/pass3/R001_v3_pair.png` and `_edges.png`.
- **R001's fixed points** (if the scorer owner keeps any for R001) need re-picking: the pose moved by under 0.1 ft.

## 9. Environment pass 8 (2026-12-11): R003 re-aimed, R108 pose kept

### 9.1 R003 (State B): moved 3.06 ft north

**Why.**
- At Y 135.44 the lens stood inside the 1914 piston bench group of the background layer. The bench `bg.piston_bench.08` stands at Y 131.5, and its men's row at Y 134.75. Man `bg.man.piston_bench.09` was 1.3 ft from the lens, and a piston rod 2.3 ft. The plate shows open floor at the photographer.
- The bench rests on three other plates (R110 to R112), so it stays and the camera moves.
- The plate's far-side heads (about 30 px, section 8.4) put the far row about 16.4 ft from the lens at hfov 55. The old pose put it at 19.3 ft.

**Method.** This is a closed-form re-aim, not a least-squares resection: the plate has 3 to 4 rigid features (section 8.4).

| Kept fixed | Solved | Constraint |
|---|---|---|
| X 559.5, Z 5.2, hfov 55 | Y 138.5 | far row (Y 153.5) at 16.7 ft |
| | yaw 116.29 | column (542.55, 161.5) on the plate vertical at crop u 225 (the old pose put it at u 201 to 206) |
| | pitch -8.81 | line top band (Y 150.83, Z 2.917) at crop v 190 at the image centre (plate streaks at v 182 to 198) |

- Calculation: `world/cameras/R003.json`, fields `notes` and `match.pass8`.
- Check: the column lands at u 223.

**Against the move.**
- A head centre at 5.5 ft on the far row now sits 121 px above the line band. The plate measures about 85 px, and the old pose gave about 101 px.
- The head-size and band-separation readings cannot both hold with the modelled line and row positions. Either the plate's band is not the near top edge, or the far row stands further back.
- So the move rests on head size and on the bench clash; it is low confidence.
- The hfov trade-off of section 8.4 still applies: hfov 42 at the old position would also fit the head size, but not the bench clash.

### 9.2 R108 (State A): pose kept

Section 7.2 solved the pose with the glazing edges themselves: 10 N-S segments, rms 0.54 px. The excess glazing in the render is therefore content, not pose.

**What the plate shows.**
- The dark field above the men, its upper edge and the bright dashed line across it all run to the N-S vanishing point (-1424, 261).
- The upper edge runs from (167, 83) to (744, 25); the dashed line from (167, 150) to (739, 111).
- So the dark field is a plane running N-S, and the column at u 134 stands in front of it.

**Where that plane sits.** With f 797 px:
- The upper edge's elevation over distance is 0.311 per ft of X; the dashed line's is 0.2035.
- On the valley line X 542.38 the upper edge is at 9.7 ft and the dashed line at 7.8 ft.
- Built as `dress.screen01` and `dress.screen01_pipe` (`world/layout/dressing_se.json`).
