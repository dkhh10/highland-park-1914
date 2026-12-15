# R004 camera re-solve, the R112 duct conflict, and the far end

Historian, 2026-12-15 (Opus 5.5), branch `hist-r004`. Work order: D138 and D140, open item 3.
Documents only. No camera file, geometry, code or scorer file was changed. I did not read any
KPI target, `eval_private/`, `docs/predictions/` or the July 1914 photographs. I needed no S001
leaf in the range 150-175.

**Plate.** R004 is S001 p.110 lower (leaf 133): "Eastern End of Flywheel-Magneto Assembling
Line, Showing Part of Chain Drive". Its sub-caption reads: "The chain is belt-driven to a worm
shaft with worm gear on the outside (rear) end of sprocket shaft." I read both lines on the
page image `docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg`. The crop
is the one in `world/cameras/R004.json` (`photoCrop` [142, 840, 678, 358]). All pixels below
are crop pixels: u to the right, v down, with x = u/678 and y = v/358. The plate is State B,
spring 1914.

**Rights.** S001 (Arnold and Faurote 1915) was published in the US in 1915. It is public domain
and may ship (PD-ship). R112 is an S001 plate with the same status. The renders I compared
against are internal and are not shipped.

**Scripts** (in `docs/research/r004_scripts/`):
- `measure_r004.mjs` prints every plate reading.
- `solve_r004.mjs` prints every solve, the Monte Carlo runs and the projections.
- Both are deterministic. They import only `world/cameras/tools/solve_camera.mjs` (`project`
  and `basis`) and `sharp`.

## Short answer

1. **Pose.** The current file is inside the measured uncertainty on X, Y, Z, yaw and pitch.
   - The only clear misfit: under the committed projector, the file places the right column
     (582.25, 161.5) at u ≈ 610. The plate shows it at u 619-625, a residual of 8-15 px.
   - The file's recorded rms of 0.84 px does not reproduce. Its own reading is "u 621".
   - The hfov-55 fit that removes this misfit moves the camera 0.8 ft west. It changes nothing
     visible at scale.
2. **W0 is not a camera-distance problem.** The column pair 20 ft apart fixes the image scale
   at k = f/D ≈ 25.3 px/ft for any field of view. Moving the camera closer, or narrowing the
   field, would spread the two columns apart, and the plate does not show that.
   - The column foot sits at y 0.82 in the file and at y 0.88 in the plate (if the brightness
     step there is the foot). Both of these can close that gap, and both are within the
     uncertainty:
     - a horizon about 10 px lower;
     - the camera standing about 4 ft south of the axis with yaw about 171.
   - Candidate pose for the owner, low confidence: `op55_nolean_foot` in section 3.
3. **The view direction itself is not settled by geometry.** This is the main finding.
   - No E-W line in the plate converges on the file's west vanishing point (330, 165). That
     point is a prior taken from the caption, not a measured feature.
   - The long overhead members converge on a point far to the right (u ≈ 1000-1400).
   - The edges of the low structure (W7) descend to the right. That fits neither E-W nor N-S
     lines under the file pose.
   - A diagonal view (members on the plant grid) fits worse with the modelled column pair: lens
     at 1.7 ft, or a 13° field.
   - So the "looking west along the axis" pose stands, with its overhead unexplained.
4. **Duct conflict (Part B).** Under the committed R112 and R004 cameras, every point on R112's
   rays to its overhead element, cut at 7-10 ft, projects inside R004's frame. It would show as
   a member 20-40 px thick, and R004 shows none.
   - So no position of the duct satisfies both cameras. The conflict is between the two camera
     placements (or the element's size), not just the duct's X and Y.
   - Recommended: R004 governs its frustum. Take `bg.r112_duct.01` out of the R004 frustum and
     keep the pass-8 duct at Y 136, which is outside R004's frame. Log R112's top-right element
     as unresolved until R112's bench identity is settled. Section 5.
5. **Far end (Part C).** No source on disk shows or describes what stood east of the line's
   east end in spring 1914.
   - If R004 looks west, as the file says, its closing panels stand west of the camera, over
     the line's east half (X ≈ 545-580). They are not east of the east end.
   - Nothing supports building a closure east of X 590 beyond the plan's departments. Section 6.

## 1. Inputs

| Input | Value | Source | Confidence |
|---|---|---|---|
| Column valley line | X 582.25 (483 + 5 × 19.85) | `plant.json` columnGrid; tooth pitch from S001 leaf 47 (Feb 1914 plan), `magneto_location.md` §2.1 | medium |
| Girder rows (column rows) | Y 141.5 and 161.5, pitch 20 ft | `plant.json` columnGrid.se: **estimate**, "40 ft possible" | low |
| Column | 8-in round pipe column | `plant.json` structure.column, read from R004 and R001 | low |
| Man's height (pale trousers) | 5.7 ± 0.25 ft, cap included | estimate (adult male, 1914, cap) | low-medium |
| Crop and principal point | crop centre, roll 0 | runtime renderer has neither lens shift nor roll (D138) | fixed |
| hfov | 55° (as in the file), swept 40-65° | not measured: see section 3.3 | - |

## 2. Readings (plate crop px)

All readings come from `measure_r004.mjs` unless marked "zoom". A zoom reading is taken by eye
on a 4x crop with a 0.02 grid (`build/r004/crop.mjs`, scratch, not committed), ±3 px.

| # | Feature | Reading | σ used | Notes |
|---|---|---|---|---|
| R1 | Left column axis (lit stripe centre) | u 113.8 (v 15), 113.6 (v 135), 112.4 (v 235), 112.0 (v 295) | 2.5 px per point | Stripe 8-11 px wide at half maximum. Silhouette about 22 px (u 103.5-125.5) at v 20-40. Lean −0.3° (bottom to the left). A pipe stands beside it at u 127.5 and 135.5, exactly vertical. |
| R2 | Right column axis | u 618.9 (v 35) to 624.6 (v 195) | 2.5 px per point | Half-maximum edges 611→616 and 626→633. Width 15.5-16.4 px. Lean +2.1° (bottom to the right). Hidden below v ≈ 230 by W7. |
| R3 | Left column foot | brightness step at v ≈ 315 (y 0.879) | 4 px | Shaft about 79 at v 312, 61 at v 317, background about 42. A fainter streak (53-65 on 41-46) continues to the bottom edge. It is a floor reflection or the column itself: **n.d.** |
| R4 | Man in pale trousers (x 0.33-0.37) | cap top v 157 ± 5; soles v 303 ± 4; image height 146 ± 6 px | 9 px on height | Eyes at v ≈ 166. |
| R5 | Long overhead members, upper left | A: v = 8.5 + 0.144 (u − 20) for u 20-100, and the same line again for u 145-329 (slope 0.140). B: v 64.8 at u 10, slope 0.077, then 0.090 for u 147-329. C to F: slopes 0.062-0.089 at v 79-121. | 0.8 px per segment end | Straight across about 310 px. Their common vanishing point is about u 1000-1250, v 150-180. None runs to (330, 165). For E-W members there, slopes of 20-45° would be needed; a Hough search found none. |
| R6 | Low structure W7, top edges (zoom) | upper edge (0.72, 0.665) → (0.90, 0.70): slope 0.11 (6°); lower edge (0.72, 0.715) → (0.95, 0.735): slope 0.05 (3°) | ±3 px | Both descend to the right. The two edges do not share one vanishing point, so they are not two parallel level edges. Not used in the fit. |
| R7 | E-W girder from the column tops toward (330, 165) | **not found** | - | The file pose predicts the underside of the Y 141.5 girder (10 ft) from about (115, 42) toward the vanishing point at a 30° slope. Nothing like it is in the plate. |
| R8 | Plate border | left edge leans 0.57°, right edge 0.2°, top edge bows 1.5 px | - | The scan is slightly skewed. The page is a verso, so the gutter is on the right. |

**What the two column leans mean.** The leans differ by 2.4°. No single pitch or roll produces
that: a pitch of 1° tilts the right column by only 0.44°. Readings: scan curl near the gutter,
or a right "column" that is not vertical. I therefore ran each solve twice:
- with the full axes (the lean is fitted);
- with one mean point per column (`NOLEAN`). This is the variant I trust.

**Correction to W0** (`check4_target_plate.md` §4). The plate's left column is about 22 px wide
(0.032 of the frame width), not 0.040 (27 px). The right column is 16 px (0.024). The file pose
projects an 8-in column at 26 ft as about 17-18 px. The foot step at y 0.879 is confirmed.

## 3. Solves

Each variant fits the column axes (R1 and R2), the man's height (R4) and the overhead members
(R5). R5 is fitted as one horizontal direction with a free bearing β. "foot" means R3 is fitted
as well. "widths" means the silhouette widths are fitted as well. The residuals for every
variant are in the script output.

### 3.1 Results

| Variant | X | Y | Z | yaw | pitch | horizon v | χ² / dof | Remarks |
|---|---|---|---|---|---|---|---|---|
| **file** (nothing fitted) | 608.57 | 149.85 | 5.20 | 178.70 | −1.43 | 163 | 130 (3 obs fitted in the file) | Right column residual −8 to −15 px; foot predicted at v 293 (y 0.820), 21.6 px above the step; man −7.9 px |
| op55 (lean fitted) | 607.74 | Y–yaw null direction | 4.40 ± 0.59 | null | +0.99 ± 1.17 | 190 | 6.9 / 12 | Foot (check) −9.8 px |
| **op55_nolean** | 607.78 | null | **5.08 ± 0.63** | null | **−0.53 ± 1.23** | 173 | 3.1 / 5 | Foot (check) −10.3 px; widths (check) −3.9 / +2.4 px |
| op55_foot (lean fitted) | 606.64 ± 1.25 | 145.66 ± 2.89 | 4.40 | 170.5 ± 6.1 | +0.99 | 190 | 6.9 / 13 | |
| **op55_nolean_foot** | **606.79 ± 1.18** | **145.92 ± 2.90** | **5.08 ± 0.63** | **171.1 ± 6.1** | **−0.53 ± 1.23** | 173 | 3.1 / 6 | Widths (check) −2.5 / +1.8 px |
| op55_nolean_foot_widths | 606.51 ± 1.17 | 145.27 ± 2.53 | 5.01 ± 0.62 | 169.7 ± 5.4 | −0.51 ± 1.24 | 173 | 3.7 / 8 | Every reading within 1σ |
| op55_foot_spacing (row pitch free) | 605.76 | null | 4.40 | null | +0.99 | 190 | 6.9 / 12 | Spacing 18.4 ft; degenerate with Y and yaw |
| roll_free | 607.65 | null | 3.81 | null | +2.14 | - | 4.8 / 11 | Roll −0.92 ± 0.63°, driven by the lean only |
| crop_cy_free | 606.99 | 146.57 | 5.07 | 172.5 | +2.64 | - | 4.8 / 12 | cy offset not constrained (σ 23 px) |
| f_free_foot_widths | 600.2 ± 8.6 | 147.1 ± 3.3 | 4.35 | 171.9 | +1.29 | 190 | 7.1 / 14 | hfov 70.8, σ(f) 241 px: **unconstrained** |

"null" means LM did not move along a direction of zero curvature. The value shown is the
starting value, so it is not a result.

### 3.2 Monte Carlo (400 draws)

Each draw perturbs every reading by its σ. Column offsets are shared within a column. The
man's foot and top are drawn independently.

| Variant | X p5 / p50 / p95 | Y | Z | yaw | pitch |
|---|---|---|---|---|---|
| op55 | 607.43 / 607.74 / 608.04 | (null direction; the spread is meaningless) | 3.74 / 4.36 / 4.95 | (null) | −0.08 / 1.01 / 2.21 |
| op55_foot | 604.45 / 606.49 / 607.83 | 142.0 / 145.4 / 151.1 | 3.74 / 4.36 / 4.95 | 162.2 / 169.8 / 181.4 | −0.08 / 1.01 / 2.21 |

These runs use the full-lean axes. The no-lean variants run in the same way with `--quick`
removed from a copy. I did not tabulate them: their 1σ values in 3.1 come from the covariance.

### 3.3 Degeneracies and what constrains what

- **f against distance.** The two columns fix only k = f/D ≈ 25.2-25.4 px/ft. The position
  along the line then follows the assumed hfov:

  | hfov | 40 | 45 | 50 | 55 | 60 | 65 |
  |---|---|---|---|---|---|---|
  | X | 618.8 | 614.3 | 610.7 | 607.7 | 605.2 | 603.1 |

  With widths, foot and man all fitted and f free, the field is still unconstrained (σ about
  20°). hfov 55 stays an assumption, as in the file.
- **Yaw against Y.** With both columns at one depth, 1 ft of Y equals about 2.2° of yaw. Only
  two things break this: the foot (R3) and the width ratio (22 against 16 px). Both pull the
  camera toward the left column, to Y ≈ 145-146 and yaw ≈ 170-171. Each rests on one reading
  that might be something else (section 2, R3; the left silhouette may include a shadow side).
- **Z against pitch.** The horizon has to come from the members' far vanishing point and the
  man. The man gives k × h, and the horizon gives Zc. The no-lean horizon, v 173 ± 14, contains
  the file's 163.
- **Spacing against everything.** If the row pitch is free (it is an estimate), the scale is
  free. The foot then asks for 18.4 ft, not 20 ft.
- **The man's height against the foot.** If R3 is the foot and the horizon is the file's, the
  man comes out 6.2-6.4 ft tall. With the horizon at 173, everything agrees within 1σ.

### 3.4 Verdict on `world/cameras/R004.json`

| Parameter | File | Best estimate (op55_nolean_foot) | File inside? |
|---|---|---|---|
| X | 608.57 | 606.8 ± 1.2 (at hfov 55); 603-619 over hfov 40-65 | yes (1.5σ; and hfov is not measured) |
| Y | 149.85 | 145.9 ± 2.9 (90 % MC 142.0-151.1) | yes (1.4σ) |
| Z | 5.20 | 5.08 ± 0.63 | yes |
| yaw | 178.70 | 171.1 ± 6.1 (90 % MC 162-181) | yes (1.2σ) |
| pitch | −1.43 | −0.53 ± 1.23 | yes |
| hfov | 55 | not constrained | assumption, same as the file |

**Verdict: the current file is within the uncertainty.** It is not the best fit:
- it misses the right column by about 10 px (scale 2.6 % small);
- it misses the foot step by 22 px.

Adopting `op55_nolean_foot` (X 606.79, Y 145.92, Z 5.08, yaw 171.1, pitch −0.53, hfov 55)
would:
- put the foot at the step;
- move the line's west vanishing point from u 324 to about u 220.

That second change is not checkable in this plate, because no E-W line is visible (R7). Two
other facts:
- The no-foot fit (`op55_nolean`) is nearly the file pose, only 0.8 ft west.
- Choosing between the two means deciding whether R3 is the foot.

Adoption is the owner's step. My recommendation is to **keep the file pose for now**. The
reason: the bigger uncertainty is the view direction (section 4), and no re-pose fixes that.

## 4. The view direction (open)

Under every H1 pose (looking west along the axis):
- the overhead members run at bearing β ≈ 116-129°, that is 50-60° off the plant grid;
- the W7 edges point to a vanishing point on the left;
- the modelled E-W girder on Y 141.5 (R7) and the shaft below it are not seen.

That is three independent features that do not sit on the model's grid in this view.

I tested two diagonal hypotheses (H2) with the same column pair, f free, and widths and foot
fitted:
- **H2a.** Members N-S, looking NW. Result: Z 1.68, yaw 152, hfov 41, χ² 17.4 / 15.
- **H2b.** Members E-W, looking SW. Result: hfov 12.7, X 693.

Both are implausible. An earlier pair enumeration, with other column identities under H2,
gave χ² 9-11, against 2.4 under H1. So H1 stays.

What H1 rests on:
- the caption ("Eastern End");
- the dark overhead, which fits looking away from the east-facing glazing (`far_hall_evidence.md` §3, inferred);
- the columns.

It does not rest on any measured E-W line. Two items would settle the view direction, and
neither is on disk:
- a sharper print of this plate (the July 1914 Engineering Magazine copy, under its protocol);
- any second view of the east end.

## 5. Part B: the R112 duct against R004 (for `docs/decisions.md`)

**What the twin has.** `bg.r112_duct.01` (`background_se.json`, machinery pass 13):
- asset `mach.bg.duct_ns`, a 14-in duct, 14 ft long, at 9.4 ft, running N-S over X 585.2 from Y 142 to 156;
- state AB, confidence low.

`make_background.ts` gives its basis: placed "through the R112 camera from u 0.80 (Y 142) to
u 0.53 (Y 156) at v 0.02-0.08", with X 585.2 chosen to clear the 24-in pulleys. The N-S
direction came from the brief. `far_hall_evidence.md` (R112 row) says: "Its direction cannot
be decided."

**What R112 shows** (S001 p.107 lower, leaf 130; flash; State B):
- a large horizontal cylinder across the top right, x 0.59-1.00, y 0.02-0.075, 20-28 px thick;
- `hist_r11.md` describes it as within a few metres, lit from below by the flash.

R112's camera is low confidence for three reasons:
- Reading A (NE) is favoured over Reading B (SW);
- R111 and R112 are matched to two modelled benches 20 ft apart;
- the bench row itself is an estimate (Y 131.5).

**Measured** (`solve_r004.mjs`, Part B block, committed cameras):

1. The duct as placed projects in R004 at x 0.15-0.78, y 0.10-0.14, about 33-35 px thick. This
   holds for the file pose and for both no-lean solves. At 26 ft, 33 px is about three times
   the halftone limit.
   - Across that band the plate shows the thin members A and B, sloping 4-8° (R5), and dark
     between them. It shows **no** horizontal band 33 px thick [seen].
2. The R112 rays were cut at 7, 8, 9.4 and 10 ft, at x 0.59, 0.80 and 1.00 and y 0.02 and
   0.075. Results:
   - Ranges are 9-36 ft from the R112 lens.
   - Every cut at 7, 8 and 9.4 ft lands **inside R004's frame**, at u 84-536 and v 10-140,
     except one (x 1.00, y 0.075, 9.4 ft). A 14-in body there would be 20-42 px thick.
   - The exceptions, three of the six cuts at 10 ft and the one at 9.4 ft, leave the frame
     only through its top edge.
   - So under the two committed cameras, **no position along R112's rays avoids R004's
     view.** Changing X or Y alone cannot resolve the conflict.
3. The pass-8 duct at Y 136, X 594-634 lies outside R004's frame under all poses: at X 594 it
   projects to u −314.

**Readings, with the evidence for each:**

| Reading | Evidence for | Evidence against | P (my estimate) |
|---|---|---|---|
| (1) Different bays: one of the two cameras is not where the model puts it | R112's camera is low confidence, with a Reading A/B split and a 20-ft bench conflict. R004's column identity is medium-low, and its view direction is open (section 4). The piston benches are "this same assembling department" (S001 p.111, leaf 134), not necessarily the same bay. | The model places both views a few feet apart; no source moves either | 0.45 |
| (2) The duct is misplaced or mis-sized in the twin: same cameras, but the element is a smaller pipe, runs another way, or hangs lower than 7 ft near R112's lens | The direction is not decided, and the 14-in size is scaled from a reading of "6 in at 8 ft". R004's oblique members A and B could be the same element seen from R004 if it is a 3-6 in pipe at bearing about 120°. A body below 7 ft and within about 9 ft of R112 would fall in R004's dark zone at u 100-220, v 128-140. | Nothing positive identifies R112's cylinder with R004's members | 0.25 |
| (3) The plates differ in date | none | S001 p.104 (leaf 127, clean OCR): the author writes of "three weeks of study and photograph-taking in preparation of this chapter". The R004 and R112 chapter plates sit on pp.105-111. Both plates are State B (chain line; piston benches "changed within the last two months", p.105, leaf 128). | 0.05 |
| (4) Cannot be decided between (1) and (2) | the rest | - | 0.25 |

What does not depend on the choice: the 14-in duct at (585.2, 142-156, 9.4) is contradicted by
R004 [seen absence] wherever R004 is posed within its uncertainty in this bay. Probability
about 0.8. The remaining 0.2 is the chance that R004 is not in this bay at all.

**Builder actions:**
- **Recommended under every reading:**
  - remove `bg.r112_duct.01` from the R004 frustum. The simplest form is to delete it; the
    pass-8 duct at Y 136 stays;
  - record R112's top-right element as unresolved;
  - accept the loss of that element in R112's render as a known regression. R112 is not the
    check-4 target, and its camera is the weaker of the two.
- **Under (1):** re-solve R112 first. The bench identity and Readings A/B come before any
  overhead is placed from R112.
- **Under (2):** if the chief wants R112's element kept, model it as a 3-6 in pipe at about 7
  ft, within about 9-13 ft of the R112 lens. Check it in R004's render against the dark zone
  at u 100-220, v 128-140 before merging.
- **Under (3):** no action; there is no source for a date difference.

**Corner pulleys in R004's frame** (W2 says the render shows large pulleys in both upper
corners). Projected through the file pose, and the same under both no-lean solves:

| Item | Source of placement | In R004 | Plate there |
|---|---|---|---|
| Shaft pulley d24 at (590.17, 141.5), 8.25 ft (procedural layout, `instances.ts` hash slots) | estimate | upper left, centre (16-51, 41-54), radius 36-41 px, face-on | straight members A and B cross this area; **no disc** [seen absence] |
| Shaft pulley d36 at (590.17, 161.5) | estimate | centre u 733, radius 53 px: just outside the right edge (inside it only if hfov is wider) | - |
| `bg.r001_pulleys` d24 at (584.5, 161.5) and (579, 161.5) | R001 through the R001 camera (low) | upper right, (637-657, 81-88) radius 27; (579-589, 96-104) radius 22 | dark field with the right column and a pipe; no disc resolved. **n.d.**: a dark pulley in a dark field might not show. |
| `bg.r001_pulleys` X 555.3-574.5 | same | (429-554, 105-137), radius 13-19 | dark field above the flywheel racks; nothing resolved, **n.d.** |
| E-W shaft and girder on Y 141.5 | `plant.json` (shafting under every girder row; estimate) | a line from the upper left toward (324, 163) | **not seen** (R7) |

Reading: the upper-left pulley is contradicted by the plate. It comes from the procedural slot
hash, not from a source, so it can move without loss: skip that slot for X 585-595 on Y 141.5.
For the right-hand pulleys the plate's darkness decides nothing. A clean resolution of either
corner depends on section 4: if the plate does not look along E-W girder rows, then the row
shafting in this view is itself in question. That is a layout decision, not a delete.

## 6. Part C: what stood beyond the line's east end in spring 1914

**First, a framing point.** The brief asks about "east of the magneto line's east end". If R004
looks west, as the file and every earlier pass assume, then:
- the camera stands east of the drive end;
- the closing dark mass and the two pale panels (W1) stand **west** of the camera, over the
  line's east half;
- at heights of 8.5 ft or less they lie at about X 545-580 for 30-65 ft of range (the
  `dress.panel01` derivation puts the first panel on X 562.38).

They are east of the east end only if the plate looks east, and nothing measured supports that
(section 4). Below I report the evidence for both places.

| # | Source | What it shows | Status |
|---|---|---|---|
| C1 | Ground plan, 20 Feb 1914 (S106 v.47 p.20; `magneto_location.md` §1.2; `architecture.md`) | The TRANSMISSION ASSEMBLY bay runs X 503-627 and Y 133-170. To the east are BLOCK TEST (X 627-691, Y 62-160) and DIFFERENTIAL GEARS (X 691-728, Y 106-206), then the John R building at X 741. No partition, screen or wall is drawn between the bay and Block Test. | seen (plan labels); scaled positions ±5 ft |
| C2 | S001 pp.104-112 text (leaves 127-135, OCR) | Piston-and-rod benches (pp.105-110), the magneto line's height and history (pp.111-112), and the chain drive on p.114 (leaf 137). No word on partitions, screens, stock piles or what lies beyond the line's end. | seen (absence in text). OCR is noisy. Leaves 127-137 were read in full and searched for partition, screen, canvas, curtain, tarpaulin, stock, pile, wall and rack: no hits. |
| C3 | R004 caption and sub-caption (leaf 133, page image) | The east end has the chain drive: belt to a worm shaft, worm gear on the rear end of the sprocket shaft. Nothing about surroundings. | seen |
| C4 | R004 plate | Stacked finished flywheels on the right; the low panelled structure W7 in the right foreground; the closing panels and dark mass in the distance. No wall, window or opening. | seen; identities n.d. |
| C5 | R003 (S001 p.110 upper, leaf 133), "Middle" | Dark overhead; sheets or tarpaulin above the far (north) side of the line. These are the sheets of D020 / `plant.json` tarpaulins (north side, 5.75-8.5 ft). | seen (per `magneto_location.md` and `far_hall_evidence.md`); not re-read here |
| C6 | R002 (S001 p.109, leaf 132), "West End" | The other end of the line, looking east down it from 6 ft west of its start (`matched_cameras_slice1.md`). Its far field is the line's own length, not beyond the east end. | inferred from the camera note |
| C7 | R110 (p.105, leaf 128), looking E from the south piston bench | Heads at 20-60+ ft, slides, and short horizontal highlights in racks on the right (south). No partition in frame; the overhead is outside the frame. | seen (per `far_hall_evidence.md` R110) |
| C8 | R111 (p.107 upper, leaf 130), looking ENE | Bright roof glazing over about X 597-635, Y 122-137, and overhead objects. Men beyond the bench. **No end wall or screen.** | seen (per `far_hall_evidence.md`); position low |
| C9 | `docs/sources.md` | No entry on partitions, screens or stock piles in this department. Searched: partition, screen, stock pile, tarpaulin. | seen (absence) |
| C10 | `dressing_se.json` `dress.panel01` (State B, from R004) | The pale panel built on X 562.38, Y 142.45-149.25, 5.75-8.5 ft, under the valley beam, from the R004 camera ray. Confidence low; "may be a board, not cloth". | model entry, not a source |

**What can be said**
- Nothing on disk shows a partition, screen or departmental wall at or east of the line's east
  end in spring 1914. [not found; searched C1-C10]
- The plan's next department east is Block Test at X 627, 37 ft beyond the modelled drive at
  X 590, with no drawn division. [seen]
- R111, looking roughly east over X 597-635, shows glazing and men, not a closure. [seen; its
  position is low confidence]
- R004's closure is objects at mid distance (panels and a dark mass). If the file pose is
  right, they stand over the line's east half. [inferred from the pose]

**What cannot be said**
- What the two pale panels are: sheets, boards or crate faces. [n.d.]
- Whether the dark mass is a hanging or unlit space. [n.d.]
- What stood between X 590 and 627. [n.d.]

**Recommendation.** Do not build a closure east of the east end: there is no source for one.
Close R004's vista where R004 itself puts it. That means along the camera rays at the ranges
the pose allows, on the existing `dress.panel01` line, plus a second pale panel for W1's
x 0.50-0.70 band. Both stay low confidence and State B. If the owner adopts
`op55_nolean_foot`, the rays move: about 4 ft south at the camera and 8° in yaw. The panels
would then have to be re-derived from that pose.

## 7. Not done, or not determinable

- **View direction (section 4).** Not settled. H1 is kept on the caption, the dark overhead and
  the column fit, not on any E-W line.
- **hfov.** Unconstrained by this plate. X depends on it (603-619 ft over 40-65°).
- **Foot (R3).** I could not decide whether the step at y 0.879 is the column foot.
- **Column leans.** I could not decide whether the 2.4° difference is scan curl.
- **File rms.** The file's recorded rms of 0.84 px is not reproduced with the committed
  projector. I did not find the cause; the scratch tool `resect.mjs` it cites is not committed.
- **Far columns.** No far columns (row X 562.4) were identified. The predicted ones are at
  u 169-207 and 458-494; the plate there shows only thin verticals.
- **R112.** I did not re-solve R112 or test Reading B. The Part B ray cuts use the committed
  R112 file only.
- **S001 p.114 date.** The OCR of the March date line ("191?") is illegible in the year digit.
  I relied on the existing State B dating and did not open that page image.
- **Not built, not changed.** No render was made for any candidate pose, and no camera file
  was changed (D138).
