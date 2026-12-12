# Historian r11: eight reference plates re-read (date, hangings, camera, exposure) (2026-12-12)

Branch `hist-r11`. Plates read: R001, R002, R003, R004, R108, R110, R111, R112. Material used: the
NARA copy of R001 (`docs/reference/photos/NARA_1633486_magneto-line-1913.jpg`, 3916 x 2826), the
intern 300-ppi page scans of S001 leaves 40, 130, 132, 133 (`docs/reference/intern_2026-12-08/raw/zip1/`,
git-ignored, main checkout), the Google scan of leaf 128 (`docs/reference/photos/S001_leaf128_...`),
the S001 OCR and page images of pp.111-112, and the 20 Feb 1914 second-floor plan (S001 leaf 47,
intern 2x copy). Crops and shadow-lifted copies were made with ffmpeg in the worktree's ignored
`build/h11/` (nothing committed). No download, no web request. `eval_private/` not read.

**Blind to tone.** No render-to-plate brightness ratio was used to choose any reading below. I
looked at the diagnosis pair images (`renders/dev/light/diag1/pair_*.jpg`) only for scene content
(what objects stand where) for question 5, after questions 1 to 4 were answered from the plates.

Plant frame: feet, X east, Y north (`background_se.json` frame note). Headings below are compass
bearings in the plant frame (0 = plant north, 90 = plant east). `world/cameras/*.json` uses yaw
measured from +X toward +Y; I convert.

---

## 1. R001 and R108

### 1a. Same date? Same state of the line?

**Publication trail.**
- R001: National Archives NAID 1633486, 306-PSE-73-1534, RG 306 (USIA), caption "Workers on the
  first moving assembly line put together magnetos and flywheels for 1913 Ford autos"; The Henry Ford
  THF96001 dated "April 1913" (both per S107 and `photo_index.md`; not re-checked in this run, no web
  access used). Not printed in S001. Continuous-tone print.
- R108: S001 p.19 (leaf 40), chapter "The Genius of the Plant", caption read on the page image:
  "Assembling the Flywheel Magneto. A Characteristic Example of Team Work. The work is moving toward
  the back of the picture, approaching completion by successive operations as it passes from team
  to team." Undated. Halftone. Not identified in any archive record held here.

**Dating clues in the images** (both read on the plates):

| Clue | R001 | R108 |
|---|---|---|
| Line form | low line, two flat rails on pipe legs, men stooping over it | low line, two rails on pipe legs, men stooping |
| Height | low: matches S001 p.111 (page image): "this first Ford assembling rail-line was built 8 inches lower than it should have been. The correct height ... is 35 inches" (so about 27 in) | same |
| Men at the line | about 9-10 in the far-side row, none on the near side | 6-8 in the far-side row, none on the near side |
| Parts on the near side | separate open bins in the first three leg bays, then no bins | a long trough under the near rail, continuous over at least two bays as far as the scan resolves; white cloths or garments draped over its edge at mid-right and at the right edge |
| Stage of the nearest wheels | nearest wheel bare, next two with magnets laid in (receiving end) | nearest wheels already carry magnets and upright supports |
| Slides | none | none |
| Clothing | knitted wool cap, neckerchief, waistcoats, jackets, aprons: cold season | jackets, high-collared coat, caps: cold season |
| Electric lamps | pendant enamelled domes (one with two sockets) at the upper right | no dome visible in frame; a bright dashed horizontal line (see 1b) |
| Hangings | pale canvas sheet(s) at upper left | none identifiable (see 1b) |
| Overhead | girders with painted "X", knee braces, shafting, a light even field beyond | lattice trusses and sloping glazing at the top of the frame |

**Reading.**
- **Same state of the line: yes, both are the 1913 low line** (State A hardware). Confidence
  medium-high. The low line ran from about 1 May 1913 (S001 p.112, page image: "installed, ready for
  work, about May 1, 1913") to about 1 March 1914, when "A new high line with chain-drive was
  installed" (S001 p.114, leaf 137; I read the OCR only this run, verified on the page image in
  `magneto_location.md` T4). So both plates fall in May 1913 - Feb 1914.
- **Same date: not shown, and two details argue for a different moment or place.** (i) The R108
  camera stands further downstream than R001's (its nearest wheels are already loaded), although the
  registration solutions put R108 3.2 ft *behind* R001 (X 525.14 against 528.25; X is the weakest
  direction of the R108 solve, sigma 1.7 ft). (ii) Near-side parts containers differ (bins against
  a trough), which may be the downstream bays of the same line rather than a change. Confidence that
  they are different exposures on different occasions: low-medium; nothing dates either to a day.
- Clothing puts both in a cold month: April/May 1913 or October 1913 - February 1914. September 1913
  itself is not excluded but neither plate looks like a warm day.
- **Distance between the cameras.** The registrations put them 3.2 ft (about 1 m) apart, yaw 25.5
  and 22.9 deg from east, not 3 m as the brief says.

**Conflict (dating, minor).** THF dates R001 "April 1913"; S001 p.112 says the line was "ready for
work, about May 1, 1913". Either R001 shows the line during trials before 1 May, or the THF date is
nominal. Not resolved; it does not affect State A.

### 1b. What stands behind the men

**R001** (angles from the registration solve, pitch -7, frame top +7.9 deg):
- Left quarter (bearing about 39-46 deg, elevation 2-6 deg): two pale canvas sheets with a joint, a
  straight lower edge at the level of the cap of a man standing behind the line; below them, at head
  level, a dark zone (elevation -2.5 to +2 deg) whose material cannot be read. In front of it a
  second bench row with men working with their backs to the camera.
- Centre: a slender column with knee bracing and a dark box (switch box or motor) on it, about
  head height.
- Right half (bearing about 5-25 deg): no hanging. An open, deep shop: rows of line shafting with
  many pulleys at roughly 7-12 ft, belts, pendant domes, girders with a painted "X", and above them a
  light, even field; bright haze increases with distance; men at the far right blurred. Depth: tens
  of metres (the pulleys diminish to the limit of resolution).
- Heights and distances: the sheet's projection by the environment owner (plant.json
  `tarpaulins.extents.A.src`) gives a lower edge at 4.74-4.91 ft about 7 m away; I did not re-solve
  it.

**R108** (registration: pitch -2.5, hfov 52, frame top about +19 deg):
- Top (about +13 to +19 deg): sloping glazing on lattice trusses, mullions visible; its lower edge
  and a bright dashed horizontal line below it both run to the N-S vanishing point of the solve (I
  see both rise to the right while the line's rails recede to the right).
- Band from the glazing edge down to the men's heads (about +13 to 0 deg) across the whole width
  right of the near column: a dark field. With shadows lifted (`build/h11/r108_lift.jpg`) it shows
  faint vertical lines (belts or cords), machine-like outlines at the left, and the dashed line
  (pulley hubs, hangers or a light-painted pipe catching light). It shows **no** fold, seam, batten,
  lower edge or texture of a sheet.
- The white cloths on the trough (about 4-5 m) are brightly lit; the men at 2-4 m are lit; the dark
  field reads almost black. A canvas within that range would print at least mid-grey, as R003's
  sheets do at a similar distance under flash. So the field is either far beyond the flash's reach
  or very dark material.

**Reading** (both written out; the chief architect rules):
- **E1, exposure (favoured, medium-low):** R108 is a flash exposure short enough that only the
  glazing (sky behind glass) and the flash-lit near field registered; the daylit shop beyond went
  dark. R001 is a daylight time exposure (seconds) in which the same shop registered bright and hazy
  (section 3). Under E1 there is no hanging behind R108's men, and the R001/R108 difference is in the
  photographs, not in the room.
- **E2, a dark hanging or partition present at R108's date and absent at R001's (not excluded,
  low):** it would have to reach from the men's heads to the glazing edge with no visible feature.
  The single support is the darkness itself.
- The band difference at 0-8 deg elevation cannot be explained by the built screen
  `dress.screen01` in either reading: the environment owner's own note (dressing_se.json) shows both
  cameras' sight lines at those elevations pass under its 6.5-ft lower edge.

### 1c. The modelled hangings near the magneto line

| Item | State built | Plate support | Verdict | Confidence |
|---|---|---|---|---|
| `structure...tarpaulins` State A (X 531-551, pale, lower edge 4.8 ft) | A | R001 upper left: pale sheets with a joint, straight lower edge | **supported for State A** (presence); extent and plane low (one camera) | presence medium, extent low |
| `structure...tarpaulins` State B (X 522.7-562.4) | B | R003: two mid-grey sheets with a gap, straight top edge, lower edge just above the far men's heads, dark overhead above | **supported for State B** (presence); extent low | presence medium, extent low |
| `dress.hang01`, `dress.hang02` (env.shop.hanging_dark, X 553-583, 4.0-8.5 ft) | B | built from R108 (a 1913 plate) and R003's "darker overhead"; R003 under flash cannot tell a dark sheet from dark overhead; R108 is State A and its dark field is better read as exposure (1b) | **neither state supported** | low-medium |
| `dress.screen01` (N-S dark canvas screen, X 542.38, 6.5-9.75 ft) | A | built from R108's dark-field edge and dashed line; a single camera fixes only the direction of that edge: it fits a N-S line at X 542.4 / 9.7 ft as well as X 562.4 / about 15.8 ft (the edge is then the glazing sill of the next tooth). No plate shows a screen face | **not supported** (not refuted) | low-medium |
| `dress.screen01_pipe` (N-S pipe at 7.75 ft) | A | the dashed line is real and N-S; its depth and height are not fixed by R108 | element supported, position not | low |
| `dress.panel01` (pale panel 5.75-8.5 ft) | B | R004 shows a pale flat panel above and behind the men, left of the axis; a second pale, blurred area right of it is not modelled | **supported for State B** (presence) | low-medium |

## 2. Camera poses from plate features only: R112 and R002

### R112 (S001 p.107 lower, leaf 130; intern 300-ppi scan, crop 1525 x 1020 px)

Features measured on the plate (lifted copy `build/h11/r112_lift.jpg`, bench crop with grid):
- **Horizon:** heads of standing men in the middle distance at v about 260-300 (0.27 of height).
- **Bench top:** near corner at (570, 890). Left edge to (310, 770), slope +0.46; right edge to
  (760, 800), slope -0.47. The inclined work-slide on the bench runs from about (600, 580) to
  (890, 510), slope -0.24, which meets the right edge's vanishing point: so the right edge is the
  bench's long axis (S001 p.105, OCR only: "placing a short work-slide lengthwise of the
  assembling bench") and the left
  edge is the 4-ft end.
- **Vanishing points** on the horizon: long axis at u about 1877 (offset +1115 px), end at u about
  -766 (offset -1528 px). Requiring the two edges to be perpendicular gives f about 1286 px, **hfov
  about 61 deg**, and bearings: long axis 40.5 deg right of the view axis, end 49.5 deg left.
- **Pitch** from the horizon at 0.27: about **-10 deg**.
- **Distance to the near corner:** corner 26.5 +/- 2.5 deg below horizontal; for a lens 5.0-5.6 ft and
  bench top about 2.9-3.0 ft, **4 to 6.5 ft horizontally**; the corner lies about 8 deg left of the
  axis.
- Overhead and background content: a disc reflector seen from below at top centre, a light
  horizontal girder or duct underside across the top right, a round column with a painted sectional
  mark right of centre, many small highlights (pulleys, domes) in a dense background of men; no
  glazing in frame.
- No other features (column grid, floor boards, sawtooth glazing, shafting direction) are legible
  enough to measure.

**Which corner.** The long side recedes to the right and the end to the left, so the camera stands
off one end and one long side: either the south-west corner looking NE, or the north-east corner
looking SW. The caption of the companion plate R111 says "Looking from the southwest corner;
inspector at the left front"; R112 shows the inspector at the left, at the end; R110 ("South bench,
looking east; inspector at left front") also has the inspector at the west end. R111 and R112 show
the same men (cap-and-spectacles man behind the bench, white-shirted man with braces on the right).

| | Reading A (favoured, medium) | Reading B (low) |
|---|---|---|
| Position | about 3-4 ft west and 3-5 ft south of the SW corner of the north bench | the same offsets from the NE corner |
| Heading | **50 deg (NE), +/- 8** | 230 deg (SW), +/- 8 |
| Pitch | -10, +/- 2 | same |
| Lens height | 5.0-5.6 ft | same |
| hfov | 61, +/- 6 (sensitive to edge picks) | same |

**Against the current file** (`world/cameras/R112.json`; the renderer reads it unchanged,
`world/src/cameras.ts`): position (580.15, 124.35, 5.6 ft), heading 55 deg (yaw 35 from east), pitch
-9.0, hfov 60, matched to the modelled bench centred X 592.15 (SW corner 585.15, 129.5), i.e. 5.0 ft
west and 5.15 ft south of that corner, 7.2 ft away.
- Heading, pitch, hfov, lens height: **inside my uncertainty** (Reading A).
- Distance to the corner: 7.2 ft against 4-6.5 ft: **just outside**; the camera is probably 1-3 ft
  too far from the corner.
- **Which bench:** R111's file matches the bench centred X 572.3 (SW corner 565.3), R112's the bench
  centred X 592.15: 20 ft apart, although both captions name the same "North Bench" and the plates
  show the same men. Also, R110's "south bench" and these "north bench" cameras sit on the same
  modelled row (Y 131.5). **Conflict for the chief architect:** the model has no south/north bench
  pair matching the captions; the R111 and R112 cameras should stand at the same corner of one bench
  north of R110's.
- The diagnosis note (D065 finding 4) suspected the view direction. On the plate evidence the
  direction is most probably right; what differs is distance to the bench and the content within
  3-10 m (section 5).

What would decide A against B: the bench plan "Plan and Elevation of Piston-and-Rod-Assembling Bench
and Slide, Showing Dimensions" (S001 p.104, leaf 127) if read on the page image for the inspector's
end and shelves; any plan of the department with the benches; a third photograph of the pair.

### R002 (S001 p.109, leaf 132; intern scan crop 750 x 915 px, portrait)

Features: the first stand of the old pipe construction seen **end-on** (two legs at crop u about 155
and 280, X-bracing in the face plane, top ring at v about 330), carrying a tall vertical spindle
fixture with a lever; men on both sides facing each other across it; flywheel stacks on shelves at
the upper left; a large wheel standing on edge at the right edge; a thin round pipe (column) in the
left foreground whose foot stands higher in the frame than the stand's legs (so it is further away);
a box on the floor under the stand seen from above. No receding line, no overhead, no window.

- **Heading:** along the line axis, **90 deg (E) +/- 10**: the stand's end face is fronto-parallel;
  caption gives the west end. Confidence medium.
- **Lateral:** on the line axis within about +/- 1.5 ft (stand centre 3 deg left of the frame centre).
- **Lens height:** standing men's heads lie near the horizon at 11-16 % from the top, the stand top
  and the floor box are seen from above: **about 4-5.5 ft**. Low-medium.
- **Pitch:** the framing corresponds to about -13 to -19 deg for a centred lens, **but the verticals
  are parallel** (legs within about 0.6 deg; the left pipe diverges slightly downward). With a level
  camera back the image was framed by lens fall (view camera), not by tilting. The renderer has no
  lens shift, so a pitch reproduces the framing but converges the verticals by a few percent of the
  width at the frame bottom. Same observation applies with caution to other plates of view-camera
  type; R001's solve used a "verticals" vanishing point and found pitch -7.
- **hfov and distance:** not determinable from this plate alone (no second vanishing direction; stand
  width unsourced). With hfov 40, distance to the stand = 5.7 x stand width.
- **Against the current file** (524, 151.5, Z 4.2 ft; heading 90; pitch -14; hfov 40): heading,
  lateral position and pitch-equivalent **inside**; lens height at the low edge of my range; distance
  and hfov **not testable**. One reading only.

## 3. Exposure evidence per plate

Entered in `docs/sources.md` (amendments to S107 and S001, "Plate exposure readings, historian
r11"). Summary:

| Plate | Medium | Regime | Evidence | Crop | Conf. |
|---|---|---|---|---|---|
| R001 | continuous-tone print (NARA), no screen | **daylight time exposure**, no positive flash evidence | light from above (cap tops, flywheel tops bright, rims facing the lens mid-grey); soft shadows, none thrown behind figures; far field brighter than near and detailed in depth; blurred hands (brace man) and blurred far heads at the right end of the row; no window in frame | 1.39:1, consistent with a 5x7 plate, cropping unknown | medium |
| R108 | halftone (moire at 300 ppi) | **flash**, short | near man's face lit frontally against a dark field; steep fall-off along the row; white cloths at 4-5 m bright; only the glazing registered of the daylit room; near hand slightly blurred (burn time) | 1.26:1 (4x5/8x10 proportion) | medium |
| R002 | halftone | **flash** | white apron and shirt lit frontally, faces lit, black background, floor box lit, no daylight structure anywhere | portrait 0.82:1, strongly cropped (book inset) | medium-high |
| R003 | halftone | **flash with the shutter open** (open flash) | near and far-row men lit frontally, aprons graded with distance; near-side dark men at right blurred and partly ghosted | 1.87:1, strongly cropped from a taller plate | medium |
| R004 | halftone | **daylight time exposure**, flash not evident | even illumination through depth (figures at 30 ft as legible as near ones), light-painted beam grid overhead, one man at centre ghosted across the line frame (seconds); a dome at top centre may be lit | 1.90:1, strongly cropped | low-medium |
| R110 | halftone (Google scan only, screen not resolved) | **flash** | near man's sleeve and bench parts lit frontally, steep fall-off into a dark background | 1.51:1 | medium |
| R111 | halftone | **flash** | white shirts lit frontally near the lens, steep fall-off; a distant multi-pane window band at top right registers light grey with mullions (not blown) | 1.45:1 | medium |
| R112 | halftone | **flash, short** | frontal light on shirts and inspector; undersides of the disc reflector and of the overhead girder/duct lit from below (light from the lens); background reduced to small highlights | 1.50:1 | medium-high |

No retouching or masking was identified at these resolutions; it cannot be excluded (period
halftones were often worked up). For the strongly cropped plates (R002, R003, R004) the frame
centre need not be the optical centre: a camera solve that assumes a centred principal point can
be biased in pitch.

**Conflicts with the frozen flash charges (D052; stated, not resolved):** R001 charge 28 against no
positive flash evidence; R002 charge 0 against clear flash; R108 charge 3.25 against clear frontal
flash; R004 charge 0 consistent; R003 16, R110 3, R111 35, R112 20 all have flash in the plate (the
charge values are fits, not readings).

## 4. Overhead of the magneto bay: "opaque plane" or east-facing sawtooth glazing?

Evidence held:
- **Plan:** S001 leaf 47 (second-floor plan, 20 Feb 1914; caption "As of April, 1914"), re-read on
  the intern 2x copy: the south-east block (east of Craneway No. 1, south of Craneway No. 2) is drawn
  "SAW-TOOTH ROOF OVER MACHINE SHOP" with N-S strips; the west half and the block north of Craneway
  No. 2 with E-W strips. The strip symbol is symmetric (double line with rungs): **the plan does not
  show which side is glazed.** Ridge direction N-S: medium.
- **Sections:** none of the machine shop is held (only the foundry, S001 leaves 361-364).
- **Photographs:** R108 (looking downstream, ENE) shows glazing ahead and above with trusses whose
  lines run to the N-S vanishing point. Inside a sawtooth roof the glass is seen when looking the way
  it faces; looking against it one sees the opaque back slopes. So the glazing seen ahead faces
  roughly east. R004 (caption: east end; looking west) shows a light-painted beam and purlin grid and
  no glass: consistent with back slopes. R003 (looking across the line) shows dark overhead, no glass.
  R006 and R109 look up with no known direction.
- **R001:** its frame top is at +7.9 deg. With girders at about 10 ft and valleys at about 13 ft,
  glazing can enter the frame only beyond about 60 ft. The "plane" at the top right of R001
  (elevation 4.5-8 deg) is therefore 30-60 ft away at about 7-12 ft height: girders and lamps in front
  of a light, even field. Whether that field is distant glazing in haze or a light underside cannot be
  told from the plate. **"Opaque plane" in `magneto_location.md` §2.4 / §6 is a reading of the far top
  band, not of what is overhead; it is not supported as a statement about the roof.**

**Answer.** The plant.json reading (N-S ridges, glazing facing **east**) is the better supported one
for the magneto bay: ridge direction medium (plan), facing **low-medium** (R108 with R004; it rests
on R108 looking downstream, i.e. on the 1913 line flowing west to east like the 1914 line).
**Directly overhead at the R001 camera** (X 528.25, about 5.6 ft east of the column/valley line X
522.69): with east-facing glass the ridge of the tooth X 522.7-542.5 stands near its east valley, so
the camera is under **the low, western end of that tooth's opaque back slope**, not under glass; the
tooth's glazed face is about 12-14 ft ahead (east) and above the frame top. Confidence low-medium
(valley line positions are estimates). Nothing in R001's frame shows the overhead directly.

The two notes are not in conflict about what is overhead; the conflict is between
`magneto_location.md` (R001 looks "away from the glazing") and `plant.json` (R001 looks toward it).
The photographic evidence favours `plant.json`. `magneto_location.md` is not edited here.

Not checked: the 1977 NHL photographs (`docs/reference/restricted/S004_NHL_photos_1977_73000961.pdf`),
which might show the roof from outside if the block still stood.

## 5. Ten consequential things the plates show and the model lacks or has wrong

Positions as fractions of the plate frame (x from left, y from top). Read from the plates; the model
side from the content of the diagnosis pair images.

1. **Background depth (R004, R111, R112, R110, R003).** The plates are closed in at 3-10 m by men,
   benches, machines and hung objects across the middle third (y 15-55 %); the model opens long aisles
   and vistas (R004: a lit vista to the far end of the hall; R112, R111: an open bay with distant
   glazing). This is the largest content difference in the set.
2. **R112: bench corner and its load.** Corner 4-6.5 ft from the lens (model about 7 ft); bench top
   piled high with piston-and-rod assemblies (x 20-60 %, y 50-87 %); inspector at left front with
   the four sorting shelves (shelf at x 0-10 %, y 40-45 %) absent.
3. **R112: short-range overhead.** A disc reflector at top centre (x 29-42 %, y 1-5 %), a light
   horizontal girder or duct underside across the top right (x 60-100 %, y 2-8 %) and a round column
   with a painted sectional mark (x about 61 %, y 0-25 %), all within a few metres; the model shows
   distant roof and glazing there.
4. **R111/R112 bench identity.** The two cameras are matched to two different modelled benches 20 ft
   apart and to the same row as R110's "south bench"; the captions and the men put both on one "north
   bench" (section 2).
5. **R002: the line end.** An X-braced pipe stand with a vertical spindle fixture and lever, men on
   both sides, flywheel stacks on shelves (x 0-25 %, y 10-45 %), a large wheel on edge (x 83-100 %,
   y 40-75 %), a thin round pipe column (x 15-19 %), a box on the floor (x 37-50 %, y 91-99 %); the
   model shows a box-like gray-iron end, a receding loaded line and men on one side.
6. **R108: camera along the line.** The plate camera stands downstream of R001's, close to the first
   working man (he fills x 23-40 %); the model's men begin at mid-frame.
7. **R108: near-side trough and cloths.** A continuous trough under the near rail and white cloths or
   garments draped over it (x 69-76 %, y 60-75 %; x 93-100 %, y 60-70 %); the model has separate
   boxes. (R001 shows separate bins near the line start; both may be true at different bays.)
8. **R001 upper left.** The plate's sheet is a shallow pale band (y about 8-21 %) with a straight
   lower edge at the cap of the man behind and a dark zone beneath; in the model render a tall sheet
   with vertical folds hangs from above the frame to about y 40 %. Shape and extent differ (tone not
   considered).
9. **R001 upper centre.** A large spoked pulley at top centre (x 41-48 %, y 0-8 %) and dense receding
   rows of pulleys and belts (x 45-100 %, y 8-25 %); the model has fewer and more distant pulleys.
10. **R004 overhead and columns.** A low, light-painted beam and purlin grid directly ahead (x 0-60 %,
    y 0-35 %), a thin double round pipe column left (x 16-21 %) and a heavier column right
    (x 86-95 %); the model shows a high open truss roof with large overhead pulley and receding domes.

Also noted, outside the ten: R111's plate looks down more steeply (horizon near y 0.14, pitch
about -15 deg for hfov 60) than its file (-9.6 deg); R003's sheets are a shallow band (top edge
straight at about 8.4 ft with dark overhead above), while the model shows a dark field from the frame
top to the heads; `photo_index.md` R001 entry says rail top "about 35 in / 0.89 m", which contradicts
S001 p.111 (first line 8 in lower than 35 in); the model (`magneto_A.json`) already uses 27 in.

## 6. Conflicts for the chief architect (stated, not resolved)

1. R001 vs R108 top band: exposure (E1) against a hanging present only at R108's date (E2).
2. `dress.screen01`, `dress.hang01/02`: built from R108's dark field; no plate shows a sheet there.
3. THF "April 1913" (R001) against S001 p.112 "ready for work, about May 1, 1913".
4. R108 camera X (registration: 3 ft upstream of R001) against plate content (downstream of R001).
5. R111 and R112 matched to different benches; north/south bench pair not in the model.
6. Flash charges (D052) against plate evidence: R001, R002, R108.
7. `magneto_location.md` "R001 looks away from the glazing / opaque plane" against `plant.json`
   east glazing (photographs favour `plant.json`).
8. `photo_index.md` R001 "rail top 35 in" against S001 p.111 (about 27 in).

## 7. Not done, not verifiable

- No resection was run (no tool committed for it in this branch); R112 and R002 values are hand
  measurements on the plates with stated uncertainty.
- THF and NARA records not re-read (no web); R001's date rests on earlier entries.
- S001 p.104 bench plan not read on the page image (would decide R112 A/B).
- R110 read only on the low-resolution Google scan.
- Retouching cannot be judged at 300 ppi.
