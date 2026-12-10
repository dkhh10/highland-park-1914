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
| R108 | p.19, leaf 40, "Assembling the Flywheel Magneto" | A | 541.0, 146.75, 4.34 | 24.7 / -2.9 | 55.8 | low-medium | rms 0.48 px, 14 residuals, 6 free parameters; roll free: -1.8 deg, rms 0.39 |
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
