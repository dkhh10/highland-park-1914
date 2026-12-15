# R112 camera re-solve, the R112 overhead element, and the R004 conflict

Historian, 2026-12-15 (Opus 5.5), branch `hist-r112`. Work order: D144 ruling 2. Documents only.
No camera file, geometry, layout, code or scorer file was changed. I did not read any KPI target,
`eval_private/`, `docs/predictions/`, `kpi_evidence_chassis.md`, `d001_evidence.md` or the July 1914
photographs. No S001 leaf in 150-175 was opened. No downloads, no web requests.

**Plates and pages used** (all S001, Arnold and Faurote 1915, US publication: public domain, PD-ship):
- R112: S001 p.107 lower, leaf 130, page image `docs/reference/photos/S001_leaf130_piston-rod-north-bench-two-views.jpg`
  (970 x 1452; the Internet Archive jp2 of this leaf has the same size, so no sharper copy is on disk).
  Crop as in `world/cameras/R112.json` (`photoCrop` [98, 751, 754, 506]). All pixels below are crop
  pixels: u right, v down, x = u/754, y = v/506. Caption, read on the page image: "Another View of the
  North Bench for Piston and Rod Assembling" / "Showing four assembling shelves at the left; the
  inspector, also at the left, is trying the stiffness of the rod movement".
- R111, same leaf, upper plate. Caption on the page image: "North Bench for Piston and Rod Assembling" /
  "Looking from the southwest corner; inspector at the left front".
- The bench drawing: S001 p.104, leaf 127 (Internet Archive jp2 index 0126, extracted to scratch
  `build/r112/`, not committed). Caption on the page image: "Plan and Elevation of Piston-and-Rod-Assembling
  Bench and Slide, Showing Dimensions". hist_r11 §7 listed this drawing as not read; it is read here.
- p.105 (leaf 128), page image: "placing a short work-slide lengthwise of the assembling bench".
- R004: S001 p.110 lower, leaf 133 (only to measure members A and B, section 5).
- S142 (Colvin, American Machinist 8 May 1913, p.760; public domain), as recorded in
  `docs/research/periodicals.md` §(vi): heating "by overhead hot-air ducts in the old part". I did not
  re-read the page.

**Scripts** (`docs/research/r112_scripts/`, deterministic, the same method as `r004_scripts/`):
- `measure_r112.mjs` prints every plate reading (edges located on brightness profiles; no tone is fitted).
- `solve_r112.mjs` prints the relative solves, the Monte Carlo, every plant-frame hypothesis, the
  element under each, its projection into R004 and the two-camera triangulation.
- Both import only `world/cameras/tools/solve_camera.mjs` (`project`, `basis`) and `sharp`.

## Short answer

1. **Pose (A).** Relative to its bench, the file pose holds:
   - The solved heading to the bench is 42.3 ± 1.2° (file 40). Pitch is −11.0 ± 0.8 (file −10) and
     hfov 65.4 ± 3.0 (file 61).
   - The near corner is 4.4 ft away (90 % range 3.3-5.4; file 4.85).
   - The south-west reading (camera at the north-east corner, looking SW) is contradicted:
     - the bench drawing, R111's caption and R112's caption together put the inspector's end at the
       near left, which is the west end;
     - for the file bench, Reading B would also stand the camera inside the magneto line's strip.
   - What R112 cannot fix is where the bench stands in the plant. The plate's only plan-tied feature
     is the post under the element. Under the file pose the post is not a grid column: the
     column the file names is 9 px wide in projection, against the 17-19 px in the plate.
   - If the post is a grid column, the bench stands about 11 ft further south.
   - **Probabilities:**

     | Claim | P |
     |---|---|
     | The relative pose holds | 0.85 |
     | Reading A over Reading B | 0.93 |
     | Bench within 5 ft of where the model puts it | 0.45 |
     | Whole file pose holds in the plant frame | about 0.35 |
2. **Element (B).** It is a straight, level member about 0.94-1.29 times the post's width, which is
   7.5-10.4 in if the post is 8 in.
   - Under the file pose it hangs at about 9.0-9.2 ft, about 23-25 ft from the lens, and runs NW-SE
     on bearing 121-124° (90 % range 112-133°), not N-S.
   - Its left end stops on top of the post.
   - Nature (round pipe, box duct or light beam): not determinable.
   - The built `bg.r112_duct.01` disagrees with R112's own plate in three ways:
     - direction: its projection is tilted about 5° against the plate's band;
     - extent: it runs 77 px past the band's end;
     - size: 26-38 px against 16-22.
   - **The 14 in size is not supported.**
     - The "6 in at 8 ft" reading is in `far_hall_evidence.md`. It is a size-to-range ratio taken
       under the old camera, not a size.
     - The 14 in itself was carried over from machinery pass 8 ("about 2 deg thick").
3. **R004 (B).** At 9.5 ft or lower near the file position, every surviving case lands inside R004's
   frame.
   - It lands as a band 14-28 px thick, exactly where R004 shows its thin light members A and B
     (5-12 px).
   - The planes of R112's band and R004's member A meet in a level line: 9.4-9.6 ft, bearing
     125-126°, about 25 ft from R112 and 23 ft from R004, with 7 ft of common seen length.
   - That range matches the post's (8 in).
   - So **R112's element may be R004's member A, seen under flash in R112 and in daylight in R004**.
     The two plates then disagree only on its apparent thickness, by 2-4 times. Whether daylight hides
     part of the silhouette cannot be determined.
   - The element leaves R004's frame only if it hangs at 10 ft or higher (at least 10-13 in, 29 ft or
     more from R112), or if R112 stands a valley further east.
4. **Recommendation (C).** Remove `bg.r112_duct.01` as built: wrong direction, wrong size, and it
   extends beyond the plate.
   - Rebuild one element on the line where both plates put it: R112's band and R004's member A,
     bearing about 125°, underside about 9.3 ft, from the post at about (583, 151) south-east past
     (588, 142).
   - Its diameter is a decision between the plates: R112 supports about 8 in, R004 about 3-4 in.
     Details in section 6.

## 1. Inputs

| Input | Value | Source | Confidence |
|---|---|---|---|
| Bench top | 14 ft 0 in x 4 ft 0 in | S001 p.104, leaf 127, drawing ("14'-0"", "4'-0""), page image | high |
| Slide | 14 ft, high end 18 in above the top and 18 in beyond the end away from the inspector's block G; it falls toward G | same drawing (plan and "SIDE" elevation; labels "V - VISE", "G - INSPECTOR'S BLOCK", "I - INSPECTOR") | high (layout), medium (about 6° slope scaled from the elevation, ±2°) |
| Bench orientation | E-W (long axis) | captions "North Bench" / "South bench, looking east" (R110: OCR of leaf 128 and `R110.json`; not re-read on the page image) | medium |
| Bench-top height | 2.917 ft (35 in) | model value (`prop.bg.bench_flat`); **not in the drawing**: an estimate. Varied ±0.15 ft in the Monte Carlo | low |
| Lens height | prior 5.3 ± 0.3 ft | not measured (hist_r11: 5.0-5.6). It fixes the scale | estimate |
| Horizon | v 135 ± 12 | eyes of standing men in the middle distance, v 122-155 (my zoom reading) | medium-low |
| Grid columns | valleys X = 483 + 19.85 n; rows Y = 41.5 + 20 m | `world/layout/plant.json` columnGrid (X medium; Y an estimate tied to the line) | as cited |
| Column | 8 in (6-10) round pipe | `plant.json` structure.column; R004 silhouettes 7.6 and 10.4 in (`r004_camera_resolve.md` §2) | low |
| Girders | E-W on the rows, underside 10 ft (8-12), 18 in deep; valley beams N-S, about 11.5 ft | `plant.json` girder, valleyBeam (estimates) | low |
| Principal point, roll | crop centre, roll 0 | runtime renderer (D138) | fixed |

## 2. Readings (plate crop px; `measure_r112.mjs`)

| # | Feature | Reading | σ used | Notes |
|---|---|---|---|---|
| P1 | Bench top, near long edge (lit) | (286, 434.3) to (372, 393.3), slope −0.477, rms 0.73 | 1.5 px per point | Matches the file's check (−0.47). |
| P2 | Bench top, end edge (lit) | (204, 403.9) to (270, 439.9), slope +0.546, rms 0.85, 25/48 points kept | 1.5 px | hist_r11 read +0.46. The left part is crowded by parts and the inspector's arm. |
| P3 | Near corner (P1 ∩ P2) | (272.0, 441.0) | follows from P1, P2 | The file uses (282, 442), from hist_r11's slope. |
| P4 | Work-slide | (300, 286.8) to (426, 248.2), slope −0.307, rms 0.74 | 1 px (VP) | Lengthwise (p.105). It must rise or fall along the long axis. |
| P5 | Horizon | v 135 ± 12 | 12 px | Eyes of standing men at v 122 (far), 140 (man with moustache behind the bench) and 155 (cap man, possibly leaning). |
| P6 | Overhead band, centre line | v = 40.70 − 0.0272 u (u 470-700), rms 1.2 | slope 0.005 + roll ±1° (MC) | At x 0.62-1.00. It rises 1.0-1.6° to the right. Lower edge: v = 43.13 − 0.0175 u, rms 2.0. |
| P7 | Band thickness | FWHM 14-19 px (u 510-690, no trend beyond the 3 px scatter). Extent to the soft top 22 ± 3. Last 30-40 px at the left end narrower (5-13) | ±2 / ±3 | Lower edge sharp (about 100 to 20 within 2-3 px); upper edge soft (8-10 px). At u 700-754 the profile splits into two stripes (v 12-17, v 22-28): n.d. |
| P8 | Band's left end | body (v 22-30) ends at u ≈ 466 (66 at u 466 → 13 at u 446). A short bright block at v 30-35 spans u 444-472, directly over the post | ±4 px | Does not continue left of the post. |
| P9 | The post | silhouette u 450-469 (19 px; 17 after about 2 px of halftone blur). Lit field v 48-121 with a dark mark at v 87-93. Vertical within 1 px over 70 px | width ±3 | The lit field ends sharply at v 121 (74 → 11). Below it only a thin line drifts left (u 456 → 450 over v 130-160). Two readings: a column with a light painted field (hist_r13: "mid-dark with a lighter painted field"), or a vertical drop from the band. **n.d.** |
| P10 | Other verticals above the heads (v 40-118) | u 128 (8 px, v 0-110, slope 0 ± 0.02); u 258 (thin rod under the disc reflector); u 724 (a bright angular object at v 52-95, dark above and below: not a column) | - | Under pitch −11 a true vertical at u 128 should lean about 6 px over 90 px. It does not, so u 128 is not certainly vertical. |
| P11 | Disc reflector | rim 87-93 px wide at v 12-19, centre u ≈ 268 | - | Not used. |

## 3. Re-solve of R112

### 3.1 Relative to the bench

The plant position of the bench is itself an estimate. I therefore first solve the camera in a
bench frame: origin at the near corner of the top, x along the long axis, y along the end, z up.
Free parameters: x, y, Z, yaw, pitch, f and the slide's slope s. Fitted: P1, P2, P4, P5, a lens-height
prior and the slide-slope prior from the drawing.

| Variant | x | y | Z | yaw (to bench axis) | pitch | hfov | slide | χ² / dof |
|---|---|---|---|---|---|---|---|---|
| **file**, nothing fitted (SW corner (565.3, 141.0)) | −3.18 | −3.66 | 5.30 | 40.0 | −10.0 | 61.0 | (6) | 66.8 / - |
| **rel_full** | **−2.64 ± 0.37** | **−3.55 ± 0.48** | 5.30 ± 0.30 (prior) | **42.3 ± 1.2** | **−11.0 ± 0.8** | **65.4** (f 590 ± 34) | 3.3 ± 0.9 | 2.25 / 3 |
| rel_f61 (hfov fixed 61) | −2.82 | −3.72 | 5.30 | 42.7 | −11.2 | 61 | 3.4 | 4.4 / 4 (horizon −8.4 px) |
| rel_noslide | −2.62 | −3.47 | 5.30 | 41.9 | −11.4 | 65.5 | (6) | slide check 4.9 px |
| rel_nohorizon | −2.66 | −3.67 | 5.30 | 40.4 | −5.8 ± 3.5 | 79.8 | (6) | horizon check +72 px |

File residuals: long edge +5.1 to +5.5 px, end edge ±3 px, slide 4.6 px, horizon +5.1 px. The file's
corner is at (282, 442), against my reading (272, 441).

**Monte Carlo** (400 draws; readings, horizon, lens height and bench height perturbed), p5 / p50 / p95:

| x | y | Z | yaw | pitch | hfov | slide | corner distance |
|---|---|---|---|---|---|---|---|
| −3.24 / −2.62 / −1.99 | −4.37 / −3.52 / −2.68 | 4.82 / 5.30 / 5.80 | 41.3 / 42.3 / 43.2 | −12.2 / −11.0 / −9.8 | 61.4 / 65.3 / 69.1 | 2.5 / 3.4 / 4.2 | 3.3 / 4.4 / 5.4 |

**Which parameters trade off:**
- **Scale.** x, y and Z correlate at 0.89-0.94. The scale is set by the lens height (not measured)
  over the bench-top height (an estimate). The drawing gives the top's length and width, but neither
  far corner is visible: the inspector hides the NW corner, men hide the far end.
- **Pitch and focal length.** The two bench edges alone leave pitch and f degenerate
  (rel_nohorizon: corr −0.95; pitch −5.8 ± 3.5, hfov 80, horizon 72 px off). Pitch and hfov rest on
  the men's eye line.
- **Heading.** The heading to the bench axis is well fixed: its MC range is ±1°. The systematic
  risk is the end-edge reading (P2).

**Slide check (drawing).** The slide falls toward the inspector's block G. In R112 the slide rises
toward the far end (MC 2.5-4.2°, never negative). So the near end is the inspector's end, consistent
with the caption ("the inspector, also at the left"). The measured 3.3° is lower than the 6° scaled
from the elevation. The elevation is not to scale in height, and its legs are broken off.

### 3.2 Alternative readings

**(a) R112 looks south-west (Reading B).**
- The geometry allows it: long axis receding right and end receding left fit either the SW corner
  looking NE or the NE corner looking SW.
- Evidence against B:
  - R111 is the same North Bench and the same men (hist_r11 §2). Its caption says "Looking from the
    southwest corner; inspector at the left front", so that bench's inspector end is the west end.
  - R112's caption puts the inspector "also at the left". The slide (above) confirms that the near
    left end is the inspector's end. Looking NE from the SW corner, the near left end is the west end.
  - Under B the near left end is the east end. This needs the inspector at the east end, against R111.
- Plant consequence: for the file bench, B puts the lens at (581.9, 148.6), 2.9 ft from the line axis
  Y 151.5 at the line's east end. That is in the line's working strip.
- B also predicts a column (562.4, 141.5) at u 624, 20 px wide, 21 ft away. Nothing column-like is
  there; the plate shows men.
- **P(B) ≈ 0.05.**

**(b) A different bench than the model assigns.** R112's bench-relative pose does not depend on
which bench it is; only the plan position changes. The one plan-tied feature in the plate is the post
(P9). The table shows where the grid columns would have to fall:

| Bench (SW corner) | Post = grid column? | Columns predicted in frame (8 in) | Remarks |
|---|---|---|---|
| file (565.3, 141.0); also the re-solved pose | **no**. The post's ray meets valley X 582.25 at Y 150.4, mid-bay on the line axis. The column pass 12 names, (602.08, 161.5) at 46.7 ft, projects at u 478 but **9.2 px wide**, against 17-19 seen | (582.25, 141.5) u 727-731, 22 px, from floor to top of frame: not seen; (582.25, 161.5) u 260-287, 13 px: only a thin lamp rod there | the post must then be a non-grid post (a drop) or a 16-18 in member |
| ≈ (565.9, 132.0) (bench centre ≈ (572.9, 134.0), next to the model's south row Y 131.5): post = column (582.25, 141.5) at 23 ft | **yes, by construction** | (582.25, 161.5) u 184, 11 px; (602.1, 141.5) u 639, 10 px: neither seen | it moves the camera 9 ft south of the file; the post would then be R004's left column |
| R110's row, bench (572.3, 131.5) or (592.15, 131.5) | no (nearest column 42 px off in u) | several, not seen | - |
| file bench ± one valley, one row south | no | the same pattern, shifted | nothing in the plate tells these apart |

Column absence is weak evidence: the columns are dark-painted (`plant.json`), and hist_r13 says
R112's column "prints mid-dark".

**(c) A different bay.** One valley west, one valley east or one row south gives the same relative
picture. The plate holds no second plan-tied feature to tell them apart (no floor boards, no
glazing, no legible line).

**What the overhead says about every pose.**
- Under every pose tested, the plan's on-grid overhead should cross R112's upper frame as several
  long members, descending steeply to the right or left:
  - E-W girders, 18 in deep at 10 ft, up to 43 px thick;
  - N-S valley beams at 11.5 ft.
- Example under the file pose: a girder on Y 161.5 from (26, 1) to (658, 99), and valley X 602.1 from
  (752, 21) to (91, 90).
- **None is in the plate.** The only long member is the band, which is nearly level and diagonal to
  the grid. This does not separate the poses. It repeats R004's finding R7 (no E-W girder) and is
  logged as a conflict in section 7.

### 3.3 Verdict on `world/cameras/R112.json`

| Parameter | File | Re-solve (rel_full; Reading A, file bench) | File inside? |
|---|---|---|---|
| Corner offset W / S | 3.18 / 3.66 ft | 2.64 ± 0.37 / 3.55 ± 0.48 | yes (1.5σ, 0.2σ) |
| Lens height | 5.30 | prior 5.3 ± 0.3 | not measured |
| Yaw (plant) | 40.0 | 42.3 ± 1.2 (MC 41.3-43.2) | marginal (1.9σ) |
| Pitch | −10.0 | −11.0 ± 0.8 | yes (1.3σ) |
| hfov | 61 | 65.4 ± 3.0 | yes (1.5σ) |
| Plant X, Y | (562.12, 137.34) | (562.66, 137.45) | yes, **given the bench placement** |

**Verdict.** As a pose relative to its bench, the file holds (P ≈ 0.85). The bench is identified
correctly as the North Bench, seen from the SW corner looking NE (P ≈ 0.93 against Reading B).

The file's plant position is only as good as the bench placement, which no source fixes:
- it holds within ±5 ft with P ≈ 0.45;
- the main rival, the bench about 11 ft south with the post as grid column (582.25, 141.5), has
  P ≈ 0.25;
- other placements, 0.30.

Overall I put **P ≈ 0.35** on the file pose being right in the plant frame within 5 ft and 3°.

One point favours the file placement over the southern rival: only under the file pose does R112's
band triangulate cleanly with an R004 member (section 5).

The file's own check, "a column (602.08, 161.5, 47 ft) projects at u 0.635 where the plate shows a
round column", fails on width: 9 px predicted, 17-19 px seen.

Recommended file change: none now. If the owner wants the best-fit relative pose, it is yaw +2.3,
pitch −1.0, hfov 65 and 0.5 ft east (rel_full). It changes nothing at the scale of the conflict.

## 4. The overhead element in R112

**What it is in the plate** (P6-P9):
- **Shape.** A straight band across x 0.62-1.00 at y 0.04-0.07. It is nearly level, rising 1.0-1.6°
  to the right, and keeps a constant thickness: FWHM about 16 px, about 22 px to its soft top.
- **No taper.** Over u 510-690 the FWHM varies 14-19 px with no trend. In a perspective image a
  member's thickness is proportional to its image distance from its vanishing point, so the band
  runs nearly parallel to the image plane.
- **Left end.** It stops over the post at u ≈ 466. A short block wider than the post (u 444-472) sits
  between them, read as a flange, elbow or bearing block: n.d.
- **Right end.** Beyond u 700 the profile splits into two stripes. What happens there is not
  determinable.
- **Profile.** The lower edge is sharp, the upper soft. A round pipe lit by a flash at the lens
  should give a near-symmetric profile. The asymmetry fits better a flat face lit head-on, with a
  darker or receding part above. Halftone and possible retouching rule out a firm call.
- **Nature: not determinable** (round pipe, box duct, or light beam).
- **Not a girder.** A girder of `plant.json` (18 in deep) at the post's range would be about twice
  the post's width; the band is 0.94-1.29 times it.
- **Hangers.** Not resolved. Light patches at v 0-10 over u 480-570 and u 640-754 are unidentified.

**Direction in plan.**
- Bearing (undirected) by pose:

  | Pose | Bearing |
  |---|---|
  | File | 120.8° |
  | Re-solved Reading A | 123.7° |
  | Reading B | 123.7° (B is a 180° turn) |

- Monte Carlo (pose draws, band slope ±0.005, roll ±1°): p5 / p50 / p95 = **112.3 / 122.8 / 132.6°**.
- A N-S member (90°) would converge on u ≈ −270 to −390 with a slope of about −0.11 to −0.12. The
  plate's slope is −0.027 ± 0.02. **N-S is contradicted** under every E-W bench pose; E-W is
  contradicted too.
- R004's long members run at 116-129° under R004's file pose (`r004_camera_resolve.md` §4). Two
  independently posed plates thus show long level members at the same diagonal bearing.

**Size and height.**
- **Ratio method** (independent of focal length and pose): band / post = 0.94 (FWHM) to 1.29 (extent).
  With the post 8 in, the band is **7.5-10.4 in**.
- **Range and height**, if the band meets the post:

  | Pose | Post | Range | Underside |
  |---|---|---|---|
  | File | 8 in | 25.1 ft | 9.16 ft |
  | Re-solved | 8 in | 23.0 ft | 9.04 ft |
  | File | 6 in | 18.8 ft | 8.2 ft |
  | File | 10 in | 31.4 ft | 10.1 ft |

  Monte Carlo (post 8 ± 1 in, width ±3 px): range 15.7 / 23.4 / 34.4 ft, underside 7.75 / 9.09 / 11.21 ft.
- **Seen run.** About 10 ft (8 in case): from about (583.3, 150.8) at the post to (588.4, 142.3) at
  R112's right frame edge (file pose).

**Where "14 in" and "6 in at 8 ft" come from** (searched: `docs/sources.md`, `docs/decisions.md`,
`docs/research/*`, `world/layout/*`, `world/tools/make_background.ts`, `world/blender/build_background.py`,
git history of these files):
- "6 in at 8 ft": `docs/research/far_hall_evidence.md`, R112 row. "If it is about 8 ft high, it is
  about 14 ft away and about 6 in thick". This is a conditional reading under the old camera (lens
  5.6, yaw 35, before pass 12).
  - Under the committed pose, a point on the band at 8 ft lies 16.7-17.4 ft away and is 5.0-7.2 in:
    the same kind of answer.
  - It reached D144 through `r004_camera_resolve.md` §5 (introduced in commit 2f3e0829).
- "14 in": `world/layout/dressing_se.json` dimensions.duct (machinery pass 8). There R112's member is
  "about 2 deg thick" and placed at 10.6 ft on Y 136.
  - Pass 13 reused it unchanged. `make_background.ts` §17 and `build_background.py` say "Same section
    as the pass-8 duct (14 in)".
  - No reading gives 14 in as a size. Both readings are size-to-range ratios.
- Is 14 in supported? **No.**
  - At the pass-13 placement (X 585.2, Y 142-156, centre 9.4 ft) the committed camera puts the duct at
    19.7-28.5 ft. A 14 in body there is 26-38 px thick; the plate band is 16-22.
  - For the band to be 14 in it would have to hang 37-41 ft away, underside 11.4-11.6 ft (in the
    girder and valley-beam zone). It could then not end on the post unless the post were about 13 in.
- The built element through the committed R112 pose runs from (744, 5) at Y 142 to (389, 47) at Y 156.
  - Its slope is −0.118 against the plate's −0.027, a tilt of about 5°.
  - It continues 77 px left of the band's end over the post, where the plate shows nothing.
  - Pass 13's note, "from u 0.80 (Y 142) to u 0.53 (Y 156)", does not reproduce: I get u 0.99 to 0.52.

**Period support for a duct here.** S142 (Colvin, 8 May 1913, p.760, as recorded in
`periodicals.md`): the old shop was heated "by overhead hot-air ducts in the old part".
- That supports an overhead duct in this shop in kind. It gives no size, height or route. [cited,
  not re-read]
- The vertical post ending at its own lit field (v 121), directly under the band's end, is what a
  duct turning down into a drop would look like. A column with a painted field looks the same. n.d.

## 5. Projection into R004 (file pose), case by case

R004's plate in the zone the old duct hit (x 0.15-0.78, y 0.10-0.14) shows the long light members A
and B and dark between them.
- Measured half-maximum thickness: **A 5-9 px, B 4-12 px** (`measure_r112.mjs` §7).
- R004 is a daylight time exposure (hist_r11 §3); R112 is a short flash.

| # | R112 pose | Element (size from the ratio) | In R004 | Does R004 contradict? |
|---|---|---|---|---|
| 1 | file | built: 14 in N-S at 9.4 ft, X 585.2 | x 0.15-0.78, y 0.10-0.14, 33-35 px (R004 doc) | **yes** [seen absence]. R112 contradicts it too (section 4). |
| 2 | file / re-solved A | 7.5-10.4 in at 9.0-9.2 ft, 23-25 ft out (post 8 in) | inside: x 0.11-0.51, y 0.09-0.19, 21-28 px | **yes as a separate member.** Compatible only if it is member A: the triangulation below gives the same line. The thickness then differs by 2.5-4 times. |
| 3 | file / re-solved A | 5.6-7.8 in at 8.1-8.2 ft (post 6 in) | inside: x 0.16-0.40, y 0.25-0.29, 13-16 px | yes as a separate member. It lies where B and F run, at 1.5-3 times their thickness. |
| 4 | file / re-solved A | 9.4-12.9 in at 10.0-10.1 ft (post 10 in) | file: 1 of 21 samples inside (top edge); re-solved: 9 of 21, x 0.46-0.64, y 0.00-0.06, 32-37 px | file: no (outside the frame); re-solved: yes at the top edge. The post would then be a 10 in non-grid post. |
| 5 | file / re-solved A | 14 in band (post about 13 in) at 11.4-11.6 ft, 37-41 ft out | outside | no. But R112 then needs a 13 in post, and the duct sits in the girder zone. |
| 6 | bench 11 ft south (post = column (582.25, 141.5)) | 7.5-10.4 in at 9.0 ft, from the column SE to (587.8, 133.2) | 9 of 21 samples inside: x 0.00-0.16, y 0.16-0.18, 22-24 px | partly. At R004's left edge, where B's left part runs at 11-12 px, about 8 px lower. No R004 member triangulates with it (A: 0 ft overlap, range 28 vs 23 ft). |
| 7 | bench 11 ft south, post 10 in | 9.4-12.9 in at 10.0 ft | 7 of 21 inside: x 0.01-0.16, y 0.09-0.12, 27-30 px | partly (left edge) |
| 8 | R110's row (572.3, 131.5), Reading A | 8 in case | 4 of 21 inside, x 0.02-0.08 | barely (left edge) |
| 9 | one valley east, or a bench at X 592.15 on row Y 131.5 | any size | outside | no. No source supports these placements. |
| 10 | Reading B (file bench) | 8 in at 9.0 ft, SW of the lens | inside: x 0.18-0.36, y 0.30-0.32, 11-12 px | where R004's E and F run (thin). But B itself has P ≈ 0.05. |

**Triangulation under the file poses of both cameras** (plane of R112's band ∩ plane of each R004
member):

| R004 member | Common line | Height over R112's span | Range R112 / R004 | Common seen length |
|---|---|---|---|---|
| **A** | bearing 125.2°, slope 0.7° | **9.5-9.4 ft** | 26.2 / 23.0 ft | **7.1 ft** |
| B | 124.5°, 0.6° | 8.7-8.6 | 20.9 / 27.9 | 6.3 ft |
| C, D | 127°, about 1° | 8.0-8.3 | 17-18 / 30-31 | none (1.2-1.4 ft apart) |
| E, F | 122-127° | 7.7-8.1 | 15-18 / 31-33 | 4.1-5.4 ft |

With the re-solved R112 pose, member A gives 9.5-9.6 ft, 25.3 / 23.4 ft and 7.3 ft of common length.

Two facts are independent of each other:
- the A-line passes 25-26 ft from R112 at 9.4-9.6 ft;
- the post, read as 8 in, puts the band's left end at 23-25 ft and 9.0-9.2 ft.

They agree within about 1-2 ft and 0.5 ft. Caveats:
- The level slope is mostly a consequence of the shared bearing, so it is not extra evidence.
- With six R004 members to choose from, a chance match is not unlikely.
- The thickness does not agree. A at 23 ft is 5-9 px in R004 (about 2-4 in). The same element is
  16-22 px in R112 at 26 ft (about 8-11 in).
- A daylight exposure lighting a pale pipe from above may register only its lit part, while R112's
  flash lights the whole face toward the lens. That is an inference; it is not measured.

**P(R112's element is R004's member A) ≈ 0.4. P(a separate member) ≈ 0.45**, in which case R004
contradicts it wherever it hangs below about 10 ft near the file position. Remaining 0.15: R112 is not
where the model puts it, and neither reading applies.

## 6. Recommendation (for `docs/decisions.md`)

**`bg.r112_duct.01`: remove as built.** Confidence about 0.9 that the as-built element is wrong.
- Direction: R112's plate puts the member on bearing about 123° (90 % 112-133°), not N-S, under the
  file pose and under every pose in which the bench runs E-W.
- Extent: the plate band ends over the post at u 466; the built duct runs 77 px further left.
- Size: 14 in is supported by no reading. The plate supports 0.94-1.29 times the post: 7.5-10.4 in
  for an 8 in post.
- R004 shows no 33 px band where the built duct falls.
- This is not the D087 move (removing what one plate shows to please another). The removal follows
  from R112's own plate.

**Replace with one element where both plates put it.** Low confidence.
- A straight level member, underside about 9.3 ft (9.0-9.6), on bearing about 125° (NW-SE).
- It runs from the top of R112's post, at about (583.3, 150.8) under the file pose, south-east past
  R112's right frame edge at about (588.4, 142.3), and on along R004's member A as far as R004 shows it.
- At its NW end it ends on the post. The post is either a vertical drop of the same section or a
  column with a light painted field: **n.d.** If it is modelled as a drop, it ends at about 6.0 ft
  (the lower end of the lit field).
- Colour: pale. Section: round or box, **n.d.** A round sheet-metal duct agrees with S142's "overhead
  hot-air ducts", in kind only.
- Re-derive the line if either camera file changes. It is the intersection of two pose-dependent
  planes.

**Diameter: a decision between the plates (guardrail 3). Both readings:**
- R112 (flash, silhouette lit): **about 8 in (6-10)**, from the band/post ratio.
- R004 (daylight time exposure, the target plate of check 4): member A **5-9 px at 23 ft, about 2-4
  in**. In R004's render an 8 in member there would be about 19 px.
- My lean: 8 in, because a flash silhouette is the more direct reading of size. Accept that R004's
  render will show the member heavier than its plate, and say so in the next QA round. The
  alternative is 4 in, which favours R004 and makes R112's band about half as thick as its plate.

**Builder check before merge.**
- In R112's render the member must lie on v = 40.7 − 0.027 u from u 466 to the right edge and end
  over the post.
- In R004's render it must lie on member A's line (u 20-100, v 8.5-20 and u 145-329, v 25.6-51.4)
  and nowhere else.

**What stays undetermined.**
- R112's plant position (which bench, which bay); see 3.2.
- Whether the post is a column or a drop.
- The element's section and true diameter.
- Its full length beyond both frames; whether it is a duct, pipe or light beam.
- Whether R004's members C-F are its parallel companions.
- Why neither plate shows the plan's on-grid girders.

## 7. Conflicts for the chief architect (stated, not resolved)

1. **Overhead grid against both plates.**
   - `plant.json` puts 18 in E-W girders at 10 ft on the rows and N-S valley beams at 11.5 ft. Under
     every pose tested, R112 should show several of them crossing its upper frame, up to 43 px thick.
   - R112 shows none. R004 likewise shows no E-W girder (R004 doc R7).
   - Both plates show long level members at a common diagonal bearing (R112 121-124°, R004 116-129°).
   - Readings: the girders are higher, darker or otherwise unlike the model; or the members seen are
     diagonal pipes or ducts and the girders print dark. Not decidable from these two plates. It
     touches every overhead built from either.
2. **R112 post identity.**
   - `R112.json` pass 12 identifies it as column (602.08, 161.5) at 47 ft. The width says 23-25 ft
     for an 8 in column.
   - Either the post is not a grid column, or R112 stands about 9 ft south of the file, with the post
     as (582.25, 141.5), the same column as R004's left column.
3. **Size of the element: R112 (flash) about 8 in against R004 (daylight) about 2-4 in**, if they
   are the same member (section 6).
4. **The end-edge reading.** I read slope +0.546 where hist_r11 read +0.46, which moves the near
   corner 10 px (272 against 282). The heading to the bench changes by about 2°.
5. **Pass 13's projection note** (u 0.80 to 0.53) does not reproduce under the committed camera
   (u 0.99 to 0.52).

## 8. Not done, or not determinable

- **Scale.** Lens height not measured (prior 5.3 ± 0.3); bench-top height not in the drawing (35 in
  model value). Distances scale with both.
- **Bench placement in the plant.** No source fixes it; R112 cannot.
- **R110's caption.** Taken from OCR and `R110.json`; not re-read on the page image.
- **Not re-run.** No R111 solve. Not checked: R111's "glazed panel" against the element's line.
- **Not done:**
  - No Monte Carlo of the triangulation; it uses both file poses only.
  - Not tested: R004's alternative pose (`op55_nolean_foot`, yaw 171). It would turn the A-plane by
    about 8° and move the common line.
  - Not resolved: the band's right end (two stripes at u 700-754) and the patches above it.
  - No render was made for any candidate. No camera or layout file was changed.
- **Tone.** Brightness was used only to locate edges; nothing was fitted to a tone.
