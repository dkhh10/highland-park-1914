# Check 4: the target plate for a first fooled pick (task A of D137 ruling 5)

Historian, 2026-12-15, branch `hist-plates` (Opus 5.5). Documents only: no code, camera file,
geometry, scorer or checklist was changed. No web request, no download. Not read:
`eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md`,
`docs/research/d001_evidence.md`. The July 1914 Engineering Magazine magneto photographs
(`docs/research/protocol_em_july1914_photos.md`) were not opened; they are not on disk (file
names under `docs/reference/periodicals/engineering-magazine/raw/` are v.47 seq 0743-0753 only).

## 1. Inputs and method

- Picks and giveaways: `docs/qa/round-14.picks.md`, `round-14.visual.json`, `round-14.md` (N3, N4,
  N7); pair-to-photo mapping from `docs/qa/round-14.blindkey.json` (the round is closed and scored).
- Plates: the reference copies on disk, cropped exactly as the round-14 blind key crops them
  (`plan.photoRect`), and the round-14 renders cropped by `plan.renderRect`. Both were viewed
  side by side at 1000 px width and on gridded crops (lines every 5 %), in the session scratchpad
  only. No image was copied into the repository.
- Positions are given as **fractions of the plate crop**, x from the left edge, y from the top
  (x 0.50, y 0.50 = centre). For R004 the crop is `[142, 840, 678, 358]` px of
  `docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg`.
- Head height = cap or hair top to chin, as a fraction of the crop height, read on the grid,
  about +-0.02.
- "Near third": each person was classed by eye as foreground, middle ground or background (the
  depth thirds of the scene as the photograph shows it); the column counts the foreground.
- Area shares: by eye on the 10 % grid, rounded to 5 %; "overhead" = roof, girders, shafting,
  pipes and anything hung above head height; "machinery" = line, benches, racks, stands, columns,
  bins and parts.
- Tone: luminance percentiles of plate and render, both reduced to 300 px width, greyscale
  (`sharp`, scratch script, not committed). These are descriptions, **not targets**: D082 holds
  (nothing is moved toward a plate).

Evidence labels used below: **[seen]** in the plate or render; **[inferred]** from the plate
plus a source or the layout; **[n.d.]** not determinable from the plate at this resolution.

## 2. The eight scored plates

| Plate (pair) | State | Crop px | Nearest head, plate | Nearest head, render | Persons in the near third (plate) | Faces legible in the plate | Machinery | Floor | Overhead | People | Critic's giveaway (round 14, own words shortened) | Conf. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R001 (P02) | A | 3916 x 2826 | 0.19 (knit cap) | 0.25 | 4 | 6 or more | 35 % | 10 % | 15 % | 35 % | every man in the same broad cap, smooth faces, fold-free sleeve, clean square bins, pale plank floor | 0.99 |
| R002 (P01) | B | 321 x 397 | 0.07 (heads cut by the top edge, smeared by motion) | 0.07 | 2 | 0 to 1 | 30 % | 35 % | 5 % | 30 % | X-braced stand with a disc, one man in braces, clean floor, even empty room; plate: packed men at different heights, murky pipe stand | 0.90 |
| R003 (P07) | B | 684 x 366 | 0.12 (near-side man from behind) | 0.10 | 2 | 3 to 4, small | 15 % | 15 % | 30 % | 35 % | men from behind in identical crossed braces at a row of pale discs, tidy bench, even floor | 0.93 |
| **R004 (P08)** | **B** | **678 x 358** | **0.05** | **0.045** | **0** | **0** | **35 %** | **15 %** | **40 %** | **10 %** | **bright tidy aisle, regular row of domed lamps, evenly lit benches, clean lines; plate: dark posts, hanging clutter, irregular pale stacks, murk** | **0.90** |
| R108 (P04) | A | 774 x 614 | 0.10 | 0.11 | 2 | 2 to 3 | 25 % | 20 % | 35 % | 20 % | one cap shape, smooth faces, regular domed lamps, clean empty floor; plate: moustached faces, irregular clutter, hanging cloth | 0.93 |
| R110 (P06) | B | 754 x 498 | 0.22 (bowler, hands at work) | 0.12 | 3 | 3 | 40 % | 5 % | 0 % (background shop 10 %) | 45 % | smooth figures, tidy open box of parts, clean planks; plate: bowler hat, dense tangle of rods, faces with expression | 0.96 |
| R111 (P03) | B | 755 x 521 | 0.10 (cut by the left edge, back to camera) | 0.12 | 1 | 1 to 2, small | 25 % | 25 % | 30 % (dark background shop) | 20 % | near man in flat pale shirt with crossed braces and apron from behind, brightest smoothest shape; even plank floor | 0.96 |
| R112 (P05) | B | 754 x 506 | 0.11 | 0.14 | 3 | 3 | 30 % | 10 % | 25 % (background shop) | 35 % | same pale near man in braces from behind, sparse tidy bench, smooth figures; plate: dense tangle of parts | 0.96 |

All plate columns are [seen], read by eye; the render column is [seen] on the round-14 render.
Rubric means (round 14): R004 2.08 (the highest of the eight; the only one with materials 2),
R002 2.00, R108 2.00, R110 2.00, R001 1.92, R003 1.92, R112 1.92, R111 1.75.

Measured tone (plate / render, 8-bit luminance at 300 px width; "dark" = below half the
frame's own median, "bright" = above twice it):

| Plate | Median | 5th pct | 95th pct | Dark share | Bright share |
|---|---|---|---|---|---|
| R001 | 53 / 77 | 5 / 9 | 209 / 169 | 33.4 % / 26.4 % | 30.1 % / 7.9 % |
| R002 | 30 / 29 | 18 / 16 | 103 / 75 | 0.8 % / 2.0 % | 14.6 % / 7.1 % |
| R003 | 20 / 22 | 11 / 10 | 87 / 76 | 2.0 % / 5.2 % | 15.8 % / 10.5 % |
| **R004** | **35 / 35** | **21 / 12** | **95 / 73** | **0.7 % / 13.0 %** | **13.2 % / 5.6 %** |
| R108 | 46 / 31 | 18 / 16 | 108 / 121 | 9.8 % / 4.7 % | 6.8 % / 16.7 % |
| R110 | 32 / 36 | 21 / 18 | 120 / 80 | 0.4 % / 3.5 % | 20.6 % / 6.7 % |
| R111 | 12 / 26 | 8 / 5 | 75 / 122 | 0.8 % / 16.8 % | 17.1 % / 18.9 % |
| R112 | 19 / 20 | 12 / 5 | 114 / 121 | 1.3 % / 17.7 % | 23.3 % / 24.0 % |

The S001 halftones never print a true black (5th percentile 8 to 21 on the scan's page cast);
NARA R001 is a photographic print and does.

## 3. Recommendation: R004 is the target plate

**R004, S001 p.110 lower, leaf 133: "Eastern End of Flywheel-Magneto Assembling Line, Showing
Part of Chain Drive". Second caption line, read on the page image: "The chain is belt-driven to
a worm shaft with worm gear on the outside (rear) end of sprocket shaft."** State B (chain line
from about 1 March 1914; S001 p.111). Rights: S001, US publication 1915, public domain, PD-ship.
Camera: `world/cameras/R004.json`, confidence low (X 608.57, Y 149.85, Z 5.2, yaw 178.7,
hfov 55 fixed by assumption; rms 0.84 px on 3 observations; `matched_cameras_slice1.md` §2).

Reasons, each as measured or seen:
1. **People are smallest here and play the least part.** Nearest head 0.05 of the frame height
   [seen], against 0.07 to 0.22 on the other seven; no person in the foreground [seen]; no
   legible face anywhere in the plate [seen]; people about 10 % of the frame [seen]. At the
   blind pair's size (178 px high) a head is about 9 px.
2. **The critic's giveaway names no person.** It is the only one of eight without a word about
   caps, braces, faces or hands: "a bright tidy aisle with a regular row of domed lamps, evenly
   lit benches and clean lines; left: dark posts, hanging clutter, irregular pale stacks, murk"
   (`round-14.picks.md`, P08).
3. **The pick is already among the least certain:** 0.90, tied with R002 for the lowest
   confidence of the round; N7 names R002 and R004 as the cheapest route.
4. **Highest rubric mean of the eight (2.08)**, and the median tone already equals the plate's
   (35 / 35). The gap is in what is in the frame and how light is spread over it, which are
   build items, not face or hand modelling.
5. **The layout already agrees in its main masses** [seen]: left column at x 0.15-0.19 (render
   x 0.155-0.185), right column at x 0.90-0.94 (render 0.88-0.91), finished-work racks at right
   (plate x 0.66-0.88, render x 0.64-0.87), a low structure at right foreground (plate x
   0.62-0.97, render a box at x 0.67-0.87), the line end and drive in the middle, and men's
   heads at y 0.41-0.50 in both. Nothing has to move; things have to be added, dirtied, darkened
   or filled.

Why not the others:
- **R002** (also 0.90): the plate is the smallest (321 x 397 px) and murky, which helps, but its
  content is people first (30 % of the frame, two men within a few feet of the lens at the stand,
  one face at x 0.82-0.88, y 0.10-0.17) and its subject is the wrong object in the render (the
  plate's tall pipe stand with ladder-like cross bars against the render's X-braced timber stand
  with a disc). Second choice.
- **R003**: decided by identical crossed braces from behind; State B gets no stance variety
  (round 14 N6 a). People-led.
- **R110, R001, R108, R112**: close faces and hands at work (nearest heads 0.10 to 0.22, two to
  four men in the foreground). The opposite of what is asked.
- **R111**: its near man is a back, but the plate is 2.2 times darker than the render (median 12
  against 26) and the render's near man is the brightest shape (round 14 N7); a lighting and
  people problem at once.

What lowers confidence in R004 as the target:
- Its camera is the weakest solved pose of the eight (3 observations, hfov fixed). See W0 below.
- The plate is 678 x 358 px of a 1915 halftone; wear, clothing detail and the identity of several
  pale shapes are [n.d.].
- A better copy of the same negative is the July 1914 Engineering Magazine plate (S106, HathiTrust
  seq 581-583, "Eastern End ..."). It falls under `protocol_em_july1914_photos.md`, is not on
  disk, and must not be fetched or opened outside that protocol.

## 4. Work order for R004 (builders), most telling first

Order follows the critic's own words for P08 and the size of the area involved. "Plate" and
"render" positions are fractions of the crop. Each item says what to build; positions in the
plant frame are the builder's to derive from the camera ray, marked `estimate`, with no value
set from a plate ratio. Where a source exists it is named.

**W0 (not a build item: camera; for the historian or environment builder, before or alongside
W1).** The plate's left column runs as a bright shaft to about y 0.88 and fainter to the bottom
edge, so its foot is at or below the frame [seen]; in the render the same column's foot stands at
y 0.80 [seen]. The plate column is also wider, about 0.040 of the frame width against 0.030
[seen]. Either the camera stands too far from the column row X 582.25 or the fixed hfov of 55 is
too wide (the R004 note already says the solver collapses when hfov is free) [inferred]. This is
recorded, not fitted; a re-solve on more than three observations decides it. Builders should
place W1 to W9 relative to the line and the columns, not relative to frame positions, so that a
camera change does not strand them.

**W1. Close the vista (objects missing in the render; the largest giveaway).**
- Plate [seen]: no far end is visible. Behind the men's group the frame is closed by a dark mass
  and two pale flat panels: one at x 0.33-0.46, y 0.31-0.42 (rectangular, uniform, lighter than
  anything around it except the racks), one at x 0.50-0.70, y 0.24-0.37 (paler, partly hidden).
- Render [seen]: a long open hall to a bright far end at x 0.33-0.62, y 0.33-0.50, with a
  receding row of domed lamps at about x 0.44-0.58, y 0.18-0.40; a dark sheet at x 0.32-0.40,
  y 0.33-0.45 (dark where the plate's panel is pale).
- Build: hung pale sheets or boards across the view at the far side of the men's group, at
  roughly head height to girder height. What the panels are is [n.d.]: hung sheets of the kind
  D020 built for R001/R003 (pale sheets on the girder row about 5.75-8.5 ft), boarding, or crate
  faces. Whether the rest of the closure is objects or an unlit far hall is [n.d.]; D020 met the
  same doubt for R108's dark field. Do not remove the lamps: domed reflectors are sourced from
  R001; in R004 they are simply not visible [seen].

**W2. Overhead clutter (the "hanging clutter" and "clean lines").**
- Plate [seen]: the top 40 % is a dense lattice of thin horizontal members at many levels (left
  half at about y 0.02, 0.06, 0.15, 0.24, 0.30, 0.33), lit along their edges; vertical drop pipes
  at about x 0.36, 0.47, 0.52 and 0.85; a curved line (cable or belt) from x 0.70, y 0.00 down to
  x 0.60, y 0.43; small pale fittings at x 0.38-0.43, y 0.17-0.21 and x 0.40-0.44, y 0.08-0.10.
- Render [seen]: one heavy dark crossbeam at y 0.08-0.15 across x 0.15-0.73, large belt pulleys
  in both upper corners and at the top centre (x 0.43-0.50, y 0-0.04), otherwise clean.
- Build: pipe runs, hanger rods and drop pipes at several heights in this bay (pipe service
  identity [n.d.]: steam, air or water); keep the beam (structure), do not move shafting. The
  pulleys in the upper corners have no counterpart in the plate [seen]; whether the shafting
  should be there in this view is a layout question for the camera re-solve (W0), not a delete.

**W3. The finished-flywheel stacks (the "irregular pale stacks").**
- Plate [seen]: at x 0.66-0.88, y 0.38-0.62 at least four tall stacks of pale round parts, about
  six to seven parts high, packed edge to edge into an almost solid pale wall; one more at x
  0.96-1.00. They are the brightest things in the frame.
- Render [seen]: open post-and-shelf frames at x 0.64-0.87, y 0.37-0.70 with a few mid-grey
  parts per shelf and much see-through.
- Build: fill `magneto.B.prop.rack01` (`prop.rack.magneto_finished`) to the plate's density:
  stacked finished flywheels on every position, irregular in height and lean, pale finish.
  Layout reason already reads "stacks of light round parts, about 2-3 ft high, at least five";
  the count and fill are the build. Source: S001 p.110 lower plate (R004) [seen].

**W4. Floor in the foreground (the "evenly lit" floor).**
- Plate [seen]: the bottom band (y 0.85-1.00) and the lower left (x 0-0.30, y 0.65-1.00) are a
  uniform dark grey with no visible plank seams; two small white scraps lie at x 0.50-0.52,
  y 0.88-0.91 and x 0.65-0.69, y 0.93-0.97.
- Render [seen]: bright planks with clear seams at x 0-0.45, y 0.75-1.00.
- Build: a darker, oil-dirty floor in this bay with plank seams subdued at this distance; a few
  paper or rag scraps. Watch the R001 fault of round 14 (no square-edged pale patches).

**W5. The left of the frame (the "evenly lit benches").**
- Plate [seen]: x 0-0.15 is dark below y 0.40; one pale shape at x 0.10-0.15, y 0.45-0.65 (a man
  in light clothes from behind, or a pale object [n.d.]); x 0.20-0.33 is dark.
- Render [seen]: a lit bench with men in white shirts and parts at x 0-0.30, y 0.45-0.75.
- Build: nothing to remove by source; the bench is the background group. Make it read as the
  plate does: darker, more occluded (by W1 and W2 items in front of it), with clutter on it.
  Owner: machinery (clutter) with lighting (the area should not be lit evenly).

**W6. The men: clothing tone and grouping (people, but at 9 px heads).**
- Plate [seen]: about 8 to 10 men stand in one tight, overlapping group at x 0.25-0.62, heads at
  y 0.41-0.50; mostly dark coats and caps; one figure with pale trousers or apron at x 0.33-0.37,
  y 0.55-0.85; one shirt sleeve pale at x 0.40-0.45, y 0.53-0.57.
- Render [seen]: men spaced evenly along the line end, at least five in bright white shirts or
  white sleeves under vests (x 0.28-0.30, 0.36-0.38, 0.47-0.50, 0.56-0.58, 0.60-0.63), crisply
  separated.
- Build: for the stations and helpers in this view, dark work coats or dark shirts on most men;
  pale only for one apron and one sleeve; let the men at the drive end stand closer and overlap
  in depth (not through each other). Faces and hands do not need work for this plate.
  Clothing tone is [seen] in this plate only; it is a crowd-variety choice, not a sourced count.

**W7. The low panelled structure at the right foreground (F7 of `matched_cameras_slice1.md`).**
- Plate [seen]: a dark, low structure across x 0.62-0.97, top edge at about y 0.66-0.70 with a
  rail or lip running to the right edge; on its front a raised rectangular panel outline at x
  0.73-0.80, y 0.70-0.85.
- Render [seen]: a plain, smooth box at x 0.67-0.87, y 0.65-1.00.
- Build: panelled front (frame-and-panel or battened), a lip or rail along the top, worn dark
  finish, extending further right. What it is (stand, cabinet, truck) is [n.d.].

**W8. The drive belt (caption-sourced).**
- Caption: "The chain is belt-driven to a worm shaft with worm gear on the outside (rear) end of
  sprocket shaft" (S001 p.110, leaf 133, read on the page image).
- Plate [seen]: a pale band falling steeply from about x 0.53, y 0.60 to x 0.58, y 0.90, and the
  curved line from the top (W2); identifying them as the drive belt is [inferred].
- Render [seen]: the drive pulley at x 0.46-0.50, y 0.75-0.85; no belt rising from it is visible.
- Build: check that `magneto.B.prop.belt01` (layout: "belt from the overhead line shaft") draws
  in this view; a pale, worn leather belt rising to the shaft.

**W9. Columns and pipes on the columns.**
- Plate [seen]: the left column reads pale grey with a collar or flange at about y 0.30 and a
  thinner pipe alongside it at x 0.19-0.205 with fittings at y 0.31-0.37 (the R004 camera note
  already says "the left verticals carry fittings and may be pipes"); the right column is pale.
- Render [seen]: plain dark columns.
- Build: a service pipe with fittings beside the left column. Column tone (paint or light) is
  [n.d.].

**W10. Light: where the light sits (lighting owner; under D082).**
- Measured (section 2): same median (35 / 35); the plate has 13.2 % of pixels brighter than
  twice the median against 5.6 % in the render, and 0.7 % darker than half the median against
  13.0 %. Its 5th percentile is 21 against 12.
- Reading [inferred]: in the plate the light lives in many small pale things (stacks, panels,
  pipe edges, scraps, one apron) over an even murky middle; in the render it lives in broad lit
  fields (floor, far hall, bench) with deep black shadows between. W1 to W5 move most of this by
  content. The deep render blacks against the print's lifted black are a question for the
  1914 print mode, not for the scene; D082 forbids moving values toward a plate, so this is
  recorded for the lighting owner to judge, not a setting to copy.

**Wear.** Wear on columns, racks, structure and floor is [n.d.] at 678 x 358 px beyond the
general darkness of the floor (W4). No wear item is ordered from this plate.

## 5. What I did not determine

- The identity of the two pale panels (W1), the pale shape at left (W5), the low structure (W7),
  and whether the closure of the view is objects or unlit hall.
- Whether the plate's men stand on one or both sides of the line end.
- Any camera re-solve (W0): not attempted; no camera file was touched.
- Whether domed lamps hang in this bay at all; they are only not visible.
- Head heights and area shares are by eye (about +-0.02 and +-5 %), not measured by a tool.

## 6. Rights and handling

All eight plates: R001 NARA 1633486 (PD-ship); the other seven from S001 (1915, PD-ship).
Plates were viewed from `docs/reference/photos/` in place; crops were made in the session
scratchpad only. No image is added to the repository by this note.
